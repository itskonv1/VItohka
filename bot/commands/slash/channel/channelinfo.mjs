import {
  SlashCommandBuilder,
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
  data: new SlashCommandBuilder()
    .setName("channelinfo")
    .setDescription("Show detailed information about a text channel")
    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("The text channel to get information about")
        .setRequired(false)
    ),
  category: "channel",
  cooldown: 5,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const targetChannel = interaction.options.getChannel("channel") || interaction.channel;

    if (targetChannel.type !== ChannelType.GuildText) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Invalid Channel", "Please choose a standard text channel!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    let fetchError = null;
    const messages = await targetChannel.messages.fetch({ limit: 100 }).catch(error => {
      fetchError = error;
      return null;
    });

    if (!messages) {
      await interaction.editReply({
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

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });

    collector.on('collect', async (interaction) => {
      if (interaction.customId === 'download_channel_messages') {
        const buffer = Buffer.from(JSON.stringify(serialized, null, 2));
        const attachment = new AttachmentBuilder(buffer, { name: `${targetChannel.name}-messages.json` });

        await interaction.reply({
          content: `${emoji.arrow} Downloading the last ${serialized.messages.length} messages for \`#${targetChannel.name}\`.`,
          files: [attachment],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { repliedUser: false }
        });
      } else {
        await interaction.deferUpdate();
      }
    });

    collector.on('end', () => {});
  }
};


