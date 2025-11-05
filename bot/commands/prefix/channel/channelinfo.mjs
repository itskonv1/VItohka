import {
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  ButtonBuilder,
  AttachmentBuilder,
  ChannelType,
  ButtonStyle
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Fetching channel info...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const CHANNEL_TYPE_LABELS = {
  [ChannelType.GuildText]: "Text Channel",
  [ChannelType.GuildAnnouncement]: "Announcement Channel",
  [ChannelType.PublicThread]: "Public Thread",
  [ChannelType.PrivateThread]: "Private Thread",
  [ChannelType.AnnouncementThread]: "Announcement Thread",
  [ChannelType.GuildStageVoice]: "Stage Channel",
  [ChannelType.GuildForum]: "Forum Channel",
  [ChannelType.GuildVoice]: "Voice Channel"
};

const formatChannelType = (channel) => CHANNEL_TYPE_LABELS[channel.type] || "Unknown";

const formatTopic = (topic) => {
  if (!topic) return "None";
  if (topic.length <= 200) return topic;
  return `${topic.slice(0, 197)}...`;
};

const buildMessageSummary = (messages) => {
  const stats = {
    total: messages.size,
    authors: new Set(),
    bots: 0,
    attachments: 0,
    embeds: 0
  };

  messages.forEach(msg => {
    stats.authors.add(msg.author.id);
    if (msg.author.bot) stats.bots += 1;
    stats.attachments += msg.attachments.size;
    stats.embeds += msg.embeds.length;
  });

  const latestMessage = messages.first();
  const preview = latestMessage ? `> ${emoji.arrow} **Latest:** ${latestMessage.author.tag}: ${latestMessage.content ? latestMessage.content.slice(0, 120) || "(no content)" : "(no content)"}` : `> ${emoji.arrow} **Latest:** No recent messages`;

  return {
    description: `> ${emoji.arrow} **Fetched:** ${stats.total} messages\n` +
      `> ${emoji.arrow} **Unique Authors:** ${stats.authors.size}\n` +
      `> ${emoji.arrow} **Bot Messages:** ${stats.bots}\n` +
      `> ${emoji.arrow} **Attachments:** ${stats.attachments}\n` +
      `> ${emoji.arrow} **Embeds:** ${stats.embeds}`,
    preview
  };
};

const toArray = (collection) => {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (typeof collection.values === 'function') return Array.from(collection.values());
  return [];
};

const serializeMessages = (channel, messages) => {
  const payload = {
    channel: {
      id: channel.id,
      name: channel.name,
      type: channel.type,
      guildId: channel.guildId
    },
    fetchedAt: new Date().toISOString(),
    messages: []
  };

  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp).forEach(msg => {
    const users = toArray(msg.mentions?.users).map(u => ({ id: u.id, tag: u.tag }));
    const roles = toArray(msg.mentions?.roles).map(r => ({ id: r.id, name: r.name }));
    const channels = toArray(msg.mentions?.channels).map(c => ({ id: c.id, name: c.name }));
    const attachments = toArray(msg.attachments).map(att => ({
      id: att.id,
      url: att.url,
      name: att.name,
      size: att.size,
      contentType: att.contentType || null
    }));
    const embeds = Array.isArray(msg.embeds) ? msg.embeds.map(embed => embed.toJSON()) : [];
    const componentRows = Array.isArray(msg.components) ? msg.components : [];

    payload.messages.push({
      id: msg.id,
      author: {
        id: msg.author.id,
        tag: msg.author.tag,
        bot: msg.author.bot
      },
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
      mentions: {
        users,
        roles,
        channels
      },
      attachments,
      embeds,
      components: componentRows.map(row => ({
        type: row.type,
        components: Array.isArray(row.components) ? row.components.map(component => component.toJSON()) : []
      }))
    });
  });

  return payload;
};

export default {
  name: "channelinfo",
  description: "Show detailed information about a text channel",
  category: "channel",
  usage: "channelinfo [#channel | channel_id]",
  aliases: ["cinfo", "channelstats"],
  examples: ["channelinfo", "channelinfo #general", "channelinfo 123456789"],
  cooldown: 5,

  async execute(message, args) {
    if (!message.guild) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false }
      });
    }

    const mentionedChannel = message.mentions.channels.first();
    const channelId = args[0] && !mentionedChannel ? args[0] : null;
    let missingAccessError = null;

    const tryResolveChannel = async (client, id) => {
      if (!client?.channels || !id) return null;

      const cached = client.channels.cache?.get?.(id);
      if (cached) {
        return { channel: cached, client };
      }

      if (typeof client.channels.fetch === 'function') {
        const fetched = await client.channels.fetch(id).catch(error => {
          missingAccessError = error;
          return null;
        });
        if (fetched) {
          return { channel: fetched, client };
        }
      }

      return null;
    };

    const fallbackChannel = message.channel;
    let resolved = mentionedChannel
      ? { channel: mentionedChannel, client: mentionedChannel.client }
      : (channelId ? null : { channel: fallbackChannel, client: fallbackChannel.client });

    if (!resolved && channelId) {
      resolved = await tryResolveChannel(message.client, channelId);

      if (!resolved && message.client.tokenHandler?.tokenManager) {
        const tokenManager = message.client.tokenHandler.tokenManager;
        for (const tokenClient of tokenManager.getAvailableClients()) {
          resolved = await tryResolveChannel(tokenClient, channelId);
          if (resolved) break;
        }
      }
    }

    if (!resolved) {
      let reason = "I couldn't locate that channel!";

      if (missingAccessError) {
        if (missingAccessError.code === 50001) {
          reason = "I don't have permission to view that channel.";
        } else if (missingAccessError.code === 10003) {
          reason = "That channel ID doesn't exist.";
        }
      }

      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Channel Not Found", reason)],
        allowedMentions: { repliedUser: false }
      });
    }

    const { channel: targetChannel } = resolved;

    if (targetChannel.type !== ChannelType.GuildText) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Invalid Channel", "Please choose a standard text channel!")],
        allowedMentions: { repliedUser: false }
      });
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false }
    });

    let fetchError = null;
    const messages = await targetChannel.messages.fetch({ limit: 100 }).catch(error => {
      fetchError = error;
      return null;
    });

    if (!messages) {
      await loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Error", `Unable to fetch channel info: ${fetchError?.message || 'Unknown error'}`)],
        allowedMentions: { repliedUser: false }
      });
      return;
    }

    await sleep(500);

    const messageSummary = buildMessageSummary(messages);
    const serialized = serializeMessages(targetChannel, messages.clone());

    const statsContent = `## ${emoji.clouds} **__Message Summary__**\n\n${messageSummary.description}`;

    const basicInfoLines = [
      `## ${emoji.clouds} **__Basic Information__**`,
      '',
      `> ${emoji.arrow} **Name:** \`${targetChannel.name}\``,
      `> ${emoji.arrow} **ID:** \`${targetChannel.id}\``,
      `> ${emoji.arrow} **Type:** \`${formatChannelType(targetChannel)}\``,
      `> ${emoji.arrow} **Created:** <t:${Math.floor(targetChannel.createdTimestamp / 1000)}:R>`,
      `> ${emoji.arrow} **NSFW:** ${targetChannel.nsfw ? 'Yes ✓' : 'No'}`
    ];

    if ('rateLimitPerUser' in targetChannel) {
      basicInfoLines.push(`> ${emoji.arrow} **Slowmode:** ${targetChannel.rateLimitPerUser ? `${targetChannel.rateLimitPerUser}s` : 'Off'}`);
    }

    if ('topic' in targetChannel) {
      basicInfoLines.push(`> ${emoji.arrow} **Topic:** ${formatTopic(targetChannel.topic)}`);
    }

    const basicInfoSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(basicInfoLines.join('\n')))
      .setThumbnailAccessory(
        new ThumbnailBuilder()
          .setURL(image.thumbnail)
          .setDescription(`${targetChannel.guild.name} Icon`)
      );

    const locationInfo = `## ${emoji.clouds} **__Location Information__**\n\n` +
      `> ${emoji.arrow} **Server:** \`${targetChannel.guild.name}\`\n` +
      `> ${emoji.arrow} **Server ID:** \`${targetChannel.guild.id}\`\n` +
      `> ${emoji.arrow} **Category:** ${targetChannel.parent ? `\`${targetChannel.parent.name}\`` : 'None'}\n` +
      `> ${emoji.arrow} **Category ID:** ${targetChannel.parent ? `\`${targetChannel.parent.id}\`` : 'None'}\n` +
      `> ${emoji.arrow} **Position:** ${targetChannel.rawPosition}`
      + '\n'
      + `\`\`\`ansi\n\u001b[2;45m#${targetChannel.name}\u001b[0m\n\`\`\``;

    const downloadButton = serialized ? new ButtonBuilder()
      .setCustomId('download_channel_messages')
      .setLabel('Download Messages')
      .setStyle(ButtonStyle.Secondary) : null;

    const statsSection = downloadButton
      ? new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(statsContent))
        .setButtonAccessory(downloadButton)
      : null;

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Channel Information__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
        media: { url: image.main },
        title: `${targetChannel.name} - Channel Info`
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(basicInfoSection)
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(locationInfo));

    if (statsSection) {
      container
        .addSeparatorComponents(new SeparatorBuilder())
        .addSectionComponents(statsSection);
    } else {
      container
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(statsContent));
    }

    container
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Channel Info Complete' }));

    await loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === message.author.id
    });

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();

      if (interaction.customId === 'download_channel_messages') {
        const buffer = Buffer.from(JSON.stringify(serialized, null, 2));
        const attachment = new AttachmentBuilder(buffer, { name: `${targetChannel.name}-messages.json` });

        await interaction.followUp({
          content: `${emoji.arrow} Downloading the last ${serialized.messages.length} messages for \`#${targetChannel.name}\`.`,
          files: [attachment],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { repliedUser: false }
        });
      }
    });

    collector.on('end', () => {});
  }
};
