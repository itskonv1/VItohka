import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  AttachmentBuilder
} from "discord.js";
import { emoji, color, image } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Fetching voice channel info...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const formatDevices = (member) => {
  const status = member.presence?.clientStatus;
  if (!status) return "unknown";
  return Object.keys(status).join(", ");
};

const formatVoiceState = (member) => {
  const voice = member.voice;
  if (!voice?.channelId) return "Not connected";
  const flags = [];
  if (voice.mute || voice.selfMute) flags.push("muted");
  if (voice.deaf || voice.selfDeaf) flags.push("deafened");
  if (voice.selfVideo) flags.push("video");
  if (voice.streaming) flags.push("streaming");
  if (!flags.length) flags.push("speaking");
  return flags.join(" • ");
};

const summarizeMessages = (messages) => {
  const stats = {
    count: messages.size,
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

  const latest = messages.first();
  const preview = latest
    ? `${latest.author.tag}: ${latest.content?.slice(0, 120) || '(no content)'} (${latest.createdAt.toLocaleString()})`
    : "No recent messages.";

  return {
    description: `> ${emoji.arrow} **Fetched:** ${stats.count}\n` +
      `> ${emoji.arrow} **Unique Authors:** ${stats.authors.size}\n` +
      `> ${emoji.arrow} **Bot Messages:** ${stats.bots}\n` +
      `> ${emoji.arrow} **Attachments:** ${stats.attachments}\n` +
      `> ${emoji.arrow} **Embeds:** ${stats.embeds}`,
    preview
  };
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
    payload.messages.push({
      id: msg.id,
      author: {
        id: msg.author.id,
        tag: msg.author.tag,
        bot: msg.author.bot
      },
      content: msg.content
    });
  });

  return payload;
};

const chunkArray = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

export default {
  data: new SlashCommandBuilder()
    .setName("vcinfo")
    .setDescription("Show detailed information about a voice channel")
    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("The voice channel to get information about")
        .setRequired(false)
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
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

    const mentioned = interaction.options.getChannel("channel");
    const targetChannel = mentioned
      || (interaction.member?.voice?.channel);

    if (!targetChannel || (targetChannel.type !== ChannelType.GuildVoice && targetChannel.type !== ChannelType.GuildStageVoice)) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Invalid Channel", "Provide a voice channel or join one!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    await sleep(500);

    const members = Array.from(targetChannel.members.values());
    let fetchError = null;
    const messages = await targetChannel.messages.fetch({ limit: 100 })
      .catch(error => {
        fetchError = error;
        return null;
      });

    if (fetchError && !messages) {
      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Error", `Unable to fetch voice messages: ${fetchError.message}`)],
        allowedMentions: { repliedUser: false }
      });
      return;
    }

    const messageSummary = messages ? summarizeMessages(messages) : null;
    const serialized = messages ? serializeMessages(targetChannel, messages.clone()) : null;

    const basicInfoSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Basic Information__**\n\n` +
        `> ${emoji.arrow} **Name:** \`${targetChannel.name}\`\n` +
        `> ${emoji.arrow} **ID:** \`${targetChannel.id}\`\n` +
        `> ${emoji.arrow} **Type:** ${targetChannel.type === ChannelType.GuildStageVoice ? 'Stage Channel' : 'Voice Channel'}\n` +
        `> ${emoji.arrow} **Created:** <t:${Math.floor(targetChannel.createdTimestamp / 1000)}:R>\n` +
        `> ${emoji.arrow} **Bitrate:** ${targetChannel.bitrate / 1000} kbps\n` +
        `> ${emoji.arrow} **User Limit:** ${targetChannel.userLimit || 'Unlimited'}\n` +
        `> ${emoji.arrow} **Region:** ${targetChannel.rtcRegion || 'Auto'}`
      ))
      .setThumbnailAccessory(
        new ThumbnailBuilder()
          .setURL(targetChannel.guild.iconURL({ dynamic: true, size: 1024 }) || image.thumbnail)
          .setDescription(`${targetChannel.guild.name} Icon`)
      );

    const locationInfo = `## ${emoji.clouds} **__Location Information__**\n\n` +
      `> ${emoji.arrow} **Server:** \`${targetChannel.guild.name}\`\n` +
      `> ${emoji.arrow} **Server ID:** \`${targetChannel.guild.id}\`\n` +
      `> ${emoji.arrow} **Category:** ${targetChannel.parent ? `\`${targetChannel.parent.name}\`` : 'None'}\n` +
      `> ${emoji.arrow} **Category ID:** ${targetChannel.parent ? `\`${targetChannel.parent.id}\`` : 'None'}\n` +
      `> ${emoji.arrow} **Position:** ${targetChannel.rawPosition}\n` +
      `> ${emoji.arrow} **Connected Members:** ${members.length}\n` +
      `\`\`\`ansi\n\u001b[2;45m#${targetChannel.name}\u001b[0m\n\`\`\``;

    const MAX_MEMBERS_DISPLAY = 20;
    const memberLines = members.map(member => {
      const presence = member.presence?.status || "offline";
      const devices = formatDevices(member);
      const voiceState = formatVoiceState(member);
      const joined = member.voice?.channelId === targetChannel.id && member.voice.suppress === false && member.voice.sessionId
        ? `<t:${Math.floor(member.voice.requestToSpeakTimestamp ? member.voice.requestToSpeakTimestamp / 1000 : Date.now() / 1000)}:R>`
        : 'Unknown';

      return `> ${emoji.arrow} **<@${member.id}>${member.user.bot ? ' (bot)' : ''}**\n` +
             `> ${emoji.arrow} **ID:** \`${member.id}\`\n` +
             `> ${emoji.arrow} **Status:** \`${presence}/${devices}\`\n` +
             `> ${emoji.arrow} **Voice:** \`${voiceState}\`\n` +
             `> ${emoji.arrow} **Joined:** ${joined}`;
    });

    const MEMBERS_PER_PAGE = 6;
    const memberPages = memberLines.length ? chunkArray(memberLines, MEMBERS_PER_PAGE) : [[]];
    let currentMemberPage = 0;

    const buildMemberSectionContent = (page) => {
      const totalPages = memberPages.length;
      const safePage = Math.min(Math.max(0, page), totalPages - 1);
      const pageMembers = memberPages[safePage];

      if (!pageMembers.length) {
        return {
          safePage,
          totalPages,
          header: `## ${emoji.clouds} **__Members__**\n\n> ${emoji.arrow} No one is connected.`
        };
      }

      const header = `## ${emoji.clouds} **__Members (${pageMembers.length}/${members.length})__** • Page ${safePage + 1}/${totalPages}\n\n${pageMembers.join('\n\n')}`;
      return { safePage, totalPages, header };
    };

    const buildMemberActions = (safePage, totalPages) => {
      if (totalPages <= 1) return null;

      return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('vc_members_prev')
          .setLabel('Previous Members')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(safePage === 0),
        new ButtonBuilder()
          .setCustomId('vc_members_next')
          .setLabel('Next Members')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(safePage >= totalPages - 1)
      );
    };

    const buildContainer = (page) => {
      const { safePage, totalPages, header } = buildMemberSectionContent(page);
      const memberActions = buildMemberActions(safePage, totalPages);

      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Voice Channel Information__`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
          media: { url: image.main },
          title: `${targetChannel.name} - Voice Info`
        }))
        .addSeparatorComponents(new SeparatorBuilder())
        .addSectionComponents(basicInfoSection)
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(locationInfo))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(header));

      if (memberActions) {
        container.addActionRowComponents(memberActions);
      }

      return container;
    };

    let downloadButton = null;
    if (serialized) {
      downloadButton = new ButtonBuilder()
        .setCustomId('download_vc_messages')
        .setLabel('Download')
        .setStyle(ButtonStyle.Secondary);
    }

    const appendOptionalSections = (container) => {
      if (messageSummary) {
        const messageSection = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Voice Channel Messages__**\n\n${messageSummary.description}`
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(targetChannel.guild.iconURL({ dynamic: true, size: 1024 }) || image.thumbnail)
              .setDescription(`${targetChannel.name} Messages`)
          );

        if (downloadButton) {
          messageSection.setButtonAccessory(downloadButton);
        }

        container
          .addSeparatorComponents(new SeparatorBuilder())
          .addSectionComponents(messageSection);
      }

      container
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Voice Info Complete' }));

      return container;
    };

    let container = appendOptionalSections(buildContainer(currentMemberPage));

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });

    const expirationTimer = setTimeout(() => {
      collector.stop('expired');
      if (!loadingMsg.deleted) {
        loadingMsg.delete().catch(() => {});
      }
    }, 300000);

    collector.on('collect', async (interaction) => {
      if (interaction.customId === 'download_vc_messages' && serialized) {
        const buffer = Buffer.from(JSON.stringify(serialized, null, 2));
        const attachment = new AttachmentBuilder(buffer, { name: `${targetChannel.name}-vc-messages.json` });

        await interaction.reply({
          content: `${emoji.arrow} Downloading the last ${serialized.messages.length} messages for \`${targetChannel.name}\`.`,
          files: [attachment],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { repliedUser: false }
        });
        return;
      }

      await interaction.deferUpdate();

      if (interaction.customId === 'vc_members_prev') {
        currentMemberPage = Math.max(0, currentMemberPage - 1);
      } else if (interaction.customId === 'vc_members_next') {
        currentMemberPage = Math.min(memberPages.length - 1, currentMemberPage + 1);
      } else {
        return;
      }

      const updatedContainer = appendOptionalSections(buildContainer(currentMemberPage));

      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [updatedContainer]
      });
    });

    collector.on('end', () => {
      clearTimeout(expirationTimer);
      if (!loadingMsg.deleted) {
        loadingMsg.delete().catch(() => {});
      }
    });
  }
};


