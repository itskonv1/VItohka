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
  ChannelType
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = (guildName) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `## ${emoji.title} **Gathering voice channels${guildName ? ` for __${guildName}__` : ''}...**`
  ));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const formatMemberLine = (member) => {
  const presence = member.presence?.status || "offline";
  const devices = member.presence?.clientStatus ? Object.keys(member.presence.clientStatus).join(", ") : "unknown";
  const voice = member.voice;

  return `${member.user.tag}${member.user.bot ? " (bot)" : ""} ${presence}${voice?.mute ? " • muted" : ""}${voice?.deaf ? " • deafened" : ""} • devices: ${devices}`;
};

const buildVoiceStats = (voiceChannels) => {
  const stats = {
    channels: voiceChannels.length,
    members: 0,
    bots: 0,
    full: 0
  };

  voiceChannels.forEach((vc) => {
    stats.members += vc.members.size;
    vc.members.forEach((member) => {
      if (member.user.bot) stats.bots += 1;
    });
    if (vc.userLimit && vc.members.size >= vc.userLimit) stats.full += 1;
  });

  return stats;
};

const buildVoiceListContainer = (guild, voiceChannels, page = 0) => {
  const perPage = 4;
  const totalPages = Math.max(1, Math.ceil(voiceChannels.length / perPage));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const start = safePage * perPage;
  const current = voiceChannels.slice(start, start + perPage);

  const stats = buildVoiceStats(voiceChannels);

  const mainButtons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`prev_page:${safePage}`)
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === 0),
    new ButtonBuilder()
      .setCustomId('refresh_page')
      .setLabel('Refresh')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`next_page:${safePage}`)
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage >= totalPages - 1)
  );

  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Voice Channels Overview__`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
      media: { url: image.main },
      title: `${guild.name} - Voice Channels`
    }))
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Server Voice Overview__**\n\n` +
          `> ${emoji.arrow} **Voice Channels:** ${stats.channels}\n` +
          `> ${emoji.arrow} **Connected Members:** ${stats.members}\n` +
          `> ${emoji.arrow} **Bots:** ${stats.bots}\n` +
          `> ${emoji.arrow} **Page:** ${safePage + 1}/${totalPages}`
        ))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(guild.iconURL({ dynamic: true, size: 2048 }) || image.thumbnail)
            .setDescription(`${guild.name} Icon`)
        )
    )
    .addSeparatorComponents(new SeparatorBuilder());

  current.forEach((channel, idx) => {
    const memberLines = channel.members.map(formatMemberLine);
    const preview = memberLines.slice(0, 8).join('\n') + (memberLines.length > 8 ? `\n...and ${memberLines.length - 8} more` : '');

    const memberButton = new ButtonBuilder()
      .setCustomId(`vc_members:${channel.id}`)
      .setLabel(`View ${channel.members.size} Members`)
      .setStyle(ButtonStyle.Secondary);

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__${channel.name}__**\n\n` +
          `> ${emoji.arrow} **ID:** \`${channel.id}\`\n` +
          `> ${emoji.arrow} **Members:** ${channel.members.size}${channel.userLimit ? `/${channel.userLimit}` : ''}\n` +
          `> ${emoji.arrow} **Bitrate:** ${channel.bitrate / 1000} kbps\n` +
          `> ${emoji.arrow} **Region:** ${channel.rtcRegion || 'Auto'}`
        ))
        .setButtonAccessory(memberButton)
    );

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m#${channel.name}\u001b[0m\n\`\`\``
    ));

    if (idx < current.length - 1) {
      container.addSeparatorComponents(new SeparatorBuilder());
    }
  });

  container
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(mainButtons)
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Voice Overview Complete' }));

  return { container, page: safePage, totalPages };
};

export default {
  data: new SlashCommandBuilder()
    .setName("servervc")
    .setDescription("List all voice channels with member summaries")
    .addStringOption(option =>
      option
        .setName("server_id")
        .setDescription("The server ID to check voice channels for")
        .setRequired(false)
    ),
  category: "channel",
  cooldown: 5,
  async execute(interaction) {
    const requestedServerId = interaction.options.getString("server_id");

    if (!interaction.guild && !requestedServerId) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "Provide a server ID when using this command outside a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const targetGuild = requestedServerId
      ? interaction.client.guilds.cache.get(requestedServerId)
      : interaction.guild;

    if (!targetGuild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Server Unavailable", "I can't access that server. Double-check the ID and make sure I'm in it!")],
        allowedMentions: { repliedUser: false },
      });
    }

    if (!targetGuild.available) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Server Offline", "That server is currently unavailable. Try again shortly!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const fetchStatus = await targetGuild.channels.fetch()
      .then(() => true)
      .catch(async (error) => {
        await interaction.reply({
          flags: MessageFlags.IsComponentsV2,
          components: [createErrorContainer("Fetch Failed", `Couldn't load channels for that server: ${error.message}`)],
          allowedMentions: { repliedUser: false },
        });
        return false;
      });

    if (!fetchStatus) {
      return;
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer(targetGuild.name)],
      allowedMentions: { repliedUser: false },
    });

    await sleep(500);

    const allVoiceChannels = targetGuild.channels.cache
      .filter(channel => channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice)
      .sort((a, b) => a.rawPosition - b.rawPosition)
      .map(channel => channel);

    const voiceChannels = allVoiceChannels.filter(channel => channel.members.size > 0);

    if (!voiceChannels.length) {
      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Active Channels", `No one is currently connected to voice channels in **${targetGuild.name}**.`)],
        allowedMentions: { repliedUser: false }
      });
      return;
    }

    let currentPage = 0;
    const { container } = buildVoiceListContainer(targetGuild, voiceChannels, currentPage);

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
      await interaction.deferUpdate();

      if (interaction.customId.startsWith('prev_page')) {
        currentPage = Math.max(0, currentPage - 1);
      } else if (interaction.customId.startsWith('next_page')) {
        currentPage = Math.min(Math.ceil(voiceChannels.length / 4) - 1, currentPage + 1);
      } else if (interaction.customId === 'refresh_page') {
        await sleep(500);
        voiceChannels.forEach((channel, index) => {
          const refreshed = targetGuild.channels.cache.get(channel.id);
          if (refreshed && 'members' in refreshed) {
            voiceChannels[index] = refreshed;
          }
        });
      } else if (interaction.customId.startsWith('vc_members:')) {
        const channelId = interaction.customId.split(':')[1];
        const targetChannel = voiceChannels.find(vc => vc.id === channelId);

        if (!targetChannel) {
          await interaction.followUp({
            content: `${emoji.arrow} That voice channel is no longer available.`,
            allowedMentions: { repliedUser: false }
          });
          return;
        }

        const members = Array.from(targetChannel.members.values());

        if (!members.length) {
          await interaction.followUp({
            content: `${emoji.arrow} No members are currently connected to <#${targetChannel.id}>.`,
            allowedMentions: { repliedUser: false }
          });
          return;
        }

        const memberDetails = members.map((member, index) => {
          const devices = member.presence?.clientStatus ? Object.keys(member.presence.clientStatus).join(', ') : 'unknown';
          const voiceState = member.voice;
          const flags = [];
          if (voiceState?.mute || voiceState?.selfMute) flags.push('muted');
          if (voiceState?.deaf || voiceState?.selfDeaf) flags.push('deafened');
          if (voiceState?.streaming) flags.push('streaming');
          if (voiceState?.selfVideo) flags.push('video');

          const status = member.presence?.status || 'offline';

          return [
            `> ${emoji.arrow} <@${member.id}>`,
            `> ${emoji.arrow} **Status:** \`${status}${member.user.bot ? ' (bot)' : ''}\``,
            `> ${emoji.arrow} **Devices:** \`${devices}\``,
            `> ${emoji.arrow} **Voice:** \`${flags.length ? flags.join(' • ') : 'speaking'}\``
          ].join('\n');
        }).join('\n\n');

        const backButton = new ButtonBuilder()
          .setCustomId('vc_back')
          .setLabel('Main Overview')
          .setStyle(ButtonStyle.Secondary);
        const thumbnail = new ThumbnailBuilder()
          .setURL(image.thumbnail)
          .setDescription("tohka thumbnail");
        const detailSection = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.clouds} Members in ${targetChannel.name}\n\n${memberDetails}`))
          .setThumbnailAccessory(thumbnail);
        const footer = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} u wanna go back to main overview?`))
          .setButtonAccessory(backButton);
          

        const detailContainer = new ContainerBuilder()
          .setAccentColor(color)
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title}Members__`))
          .addSeparatorComponents(new SeparatorBuilder())
          .addSectionComponents(detailSection)
          .addSeparatorComponents(new SeparatorBuilder())
          .addSectionComponents(footer)
          .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
            media: { url: image.line },
            title: `tbn mok`
          }));
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [detailContainer]
        });
        return;
      } else if (interaction.customId === 'vc_back') {
        const { container: newContainer } = buildVoiceListContainer(targetGuild, voiceChannels, currentPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [newContainer]
        });
        return;
      }

      const { container: newContainer } = buildVoiceListContainer(targetGuild, voiceChannels, currentPage);
      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [newContainer]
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


