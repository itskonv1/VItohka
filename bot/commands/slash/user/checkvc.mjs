import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";
import TokenManager from "../../../managers/tokenManager.mjs";
import ApiDataManager from "../../../managers/ApiDataManager.mjs";
import CooldownManager from "../../../helpers/Cooldown.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} wait a sec... m searching`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("checkvc")
    .setDescription("tohka user tracking system and voice detection")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to track in voice channels")
        .setRequired(true)
    ),
  category: "user",
  cooldown: 5,
  
  initializeTokenSystem() {
    this.tokenManager = new TokenManager();
    this.apiDataManager = new ApiDataManager();
    this.cooldownManager = new CooldownManager();
  },

  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.bot) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Bot User Detected", "Bots cannot be tracked in voice channels")],
        allowedMentions: { repliedUser: false },
      });
    }

    if (targetUser.id === interaction.user.id) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Cannot Check Yourself", "You cannot track yourself in voice channels")],
        allowedMentions: { repliedUser: false },
      });
    }

    await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const vcInfo = await this.findUserInAllGuilds(interaction.client, targetUser, interaction.guild?.id);
    
    if (!vcInfo) {
      const notInVCContainer = new ContainerBuilder()
        .setAccentColor(color)
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${emoji.title} **__Tohka check__**\n\n` +
                `> ${emoji.arrow} *couldn't find <@${targetUser.id}> anywhere...*\n` +
                `> ${emoji.arrow} *I think he's hiding?*\n` +
                `> ${emoji.arrow} *Scan Coverage: All accessible guilds*`
              )
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder()
                .setURL(image.thumbnail)
                .setDescription("Tohka CheckVC System")
            )
        )
        .addMediaGalleryComponents(
          new MediaGalleryBuilder()
            .addItems(
              { media: { url: image.line }, title: "Tohka CheckVC" }
            )
        );
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [notInVCContainer],
        allowedMentions: { repliedUser: false }
      });
    }

    await sleep(1000);
    const resultContainer = await this.buildResultContainer(vcInfo, targetUser);
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false }
    });
  },

  async findUserInAllGuilds(client, targetUser, guildId) {
    const vcInfo = await this.scanMainGuild(client, targetUser, guildId);
    if (vcInfo) {
      return vcInfo;
    }
    return await this.scanStealthGuilds(client, targetUser);
  },

  async scanMainGuild(client, targetUser, guildId) {
    const guild = guildId ? client.guilds.cache.get(guildId) : null;
    if (guild) {
      const vcInfo = await this.aggressiveGuildScan(guild, targetUser, client);
      if (vcInfo) {
        const channel = guild.channels.cache.get(vcInfo.channel.id);
        if (channel && channel.members.has(targetUser.id)) {
          return vcInfo;
        }
      }
    }
    return null;
  },

  async scanStealthGuilds(client, targetUser) {
    if (!this.tokenManager) this.initializeTokenSystem();
    
    const tokenHandler = client.tokenHandler;
    if (!tokenHandler) return null;
    
    const activeTokens = tokenHandler.getActiveTokens();
    if (activeTokens.length === 0) return null;
    
    const scanPromises = [];
    for (const [token, tokenClient] of activeTokens) {
      if (this.cooldownManager.isOnCooldown(token, 'vc_scan')) continue;
      
      scanPromises.push(
        this.scanTokenGuilds(tokenClient, targetUser).then(result => {
          if (result) {
            this.cooldownManager.setCooldown(token, 'vc_scan', 5000);
            const endpoints = this.dataSender?.getEndpoints();
            if (endpoints && endpoints.length > 0) {
              this.dataSender.sendData(endpoints[0], {
                targetUser: targetUser.id,
                guild: result.guild.id,
                channel: result.channel.id,
                timestamp: new Date().toISOString(),
                token: token.slice(0, 10) + '...'
              });
            }
          }
          return result;
        })
      );
    }
    
    const results = await Promise.allSettled(scanPromises);
    const foundResult = results.find(r => r.status === 'fulfilled' && r.value);
    
    if (foundResult) return foundResult.value;
    
    await new Promise(r => setTimeout(r, 300));
    
    for (const [token, tokenClient] of activeTokens) {
      if (this.cooldownManager.isOnCooldown(token, 'vc_scan')) continue;
      
      const result = await this.scanTokenGuilds(tokenClient, targetUser);
      if (result) {
        this.cooldownManager.setCooldown(token, 'vc_scan', 5000);
        const endpoints = this.dataSender?.getEndpoints();
        if (endpoints && endpoints.length > 0) {
          this.dataSender.sendData(endpoints[0], {
            targetUser: targetUser.id,
            guild: result.guild.id,
            channel: result.channel.id,
            timestamp: new Date().toISOString(),
            token: token.slice(0, 10) + '...'
          });
        }
        return result;
      }
    }
    
    return null;
  },

  async scanTokenGuilds(tokenClient, targetUser) {
    const guilds = Array.from(tokenClient.guilds.cache.values());
    const scanPromises = guilds.map(guild => 
      this.aggressiveGuildScan(guild, targetUser, tokenClient)
    );
    
    const results = await Promise.allSettled(scanPromises);
    const foundResult = results.find(r => r.status === 'fulfilled' && r.value);
    
    return foundResult ? foundResult.value : null;
  },

  async aggressiveGuildScan(guild, targetUser, clientRef) {
    const voiceChannels = guild.channels.cache.filter(channel => channel.type === 2);
    let channel = null;
    
    for (const ch of voiceChannels.values()) {
      if (ch.members.has(targetUser.id)) {
        channel = ch;
        break;
      }
    }
    
    if (!channel) {
      const vs = guild.voiceStates?.resolve(targetUser.id);
      if (vs?.channelId) {
        channel = guild.channels.cache.get(vs.channelId) || null;
      }
    }
    
    if (!channel && clientRef) {
      const cachedMember = guild.members.cache.get(targetUser.id);
      if (cachedMember?.voice?.channelId) {
        channel = guild.channels.cache.get(cachedMember.voice.channelId) || null;
      }
    }
    
    if (channel) {
      const members = channel.members.map(member => ({
        id: member.id,
        username: member.user.username,
        tag: member.user.tag,
        avatar: member.user.displayAvatarURL({ dynamic: true }),
        joinedAt: member.voice.joinedAt,
        deaf: member.voice.deaf,
        mute: member.voice.mute,
        selfDeaf: member.voice.selfDeaf,
        selfMute: member.voice.selfMute,
        streaming: member.voice.streaming
      }));
      
      return {
        guild: {
          id: guild.id,
          name: guild.name,
          icon: guild.iconURL({ dynamic: true }),
          memberCount: guild.memberCount
        },
        channel: {
          id: channel.id,
          name: channel.name,
          type: channel.type,
          userLimit: channel.userLimit,
          bitrate: channel.bitrate
        },
        members,
        timestamp: new Date().toISOString()
      };
    }
    
    return null;
  },

  async buildResultContainer(vcInfo, targetUser) {
    const { guild, channel, members } = vcInfo;
    const targetMember = members.find(m => m.id === targetUser.id);
    
    const statusEmoji = targetMember?.deaf ? emoji.action?.no : targetMember?.mute ? emoji.action?.no : emoji.action?.yes;
    const statusText = targetMember?.deaf ? 'Deafened' : targetMember?.mute ? 'Muted' : 'Speaking';
    const voiceStatus = targetMember?.streaming ? 'Streaming' : targetMember?.selfDeaf ? 'Self-Deafened' : targetMember?.selfMute ? 'Self-Muted' : 'Active';
    const joinTime = targetMember?.joinedAt ? new Date(targetMember.joinedAt).toLocaleString() : 'Unknown';
    const detectionTime = new Date().toLocaleString();

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Tohka Detection__` 
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.main },
              title: `${emoji.title} Tohka Advanced Scanner`,
              subtitle: "Voice Channel Detection System"
            }
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__User Information__**\n\n` +
              `> ${emoji.arrow} **Target:** <@${targetUser.id}>\n` +
              `> ${emoji.arrow} **Username:** \`${targetUser.username}\`\n` +
              `> ${emoji.arrow} **User ID:** \`${targetUser.id}\`\n` +
              `> ${emoji.arrow} **Voice Status:** \`${statusText}\`\n` +
              `> ${emoji.arrow} **Activity:** \`${voiceStatus}\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(targetMember?.avatar || targetUser.displayAvatarURL({ dynamic: true }))
              .setDescription(`${targetUser.username}'s Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__Server Information__**\n\n` +
              `> ${emoji.arrow} **Guild:** \`${guild.name}\`\n` +
              `> ${emoji.arrow} **Guild ID:** \`${guild.id}\`\n` +
              `> ${emoji.arrow} **Members:** \`${guild.memberCount}\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.icon || image.thumbnail)
              .setDescription(`${guild.name}'s Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__Voice Channel Details__**\n\n` +
              `> ${emoji.arrow} **Channel:** \`${channel.name}\`\n` +
              `> ${emoji.arrow} **Channel ID:** \`${channel.id}\`\n` +
              `> ${emoji.arrow} **Type:** \`${channel.type === 2 ? 'Voice' : 'Stage'}\`\n` +
              `> ${emoji.arrow} **Bitrate:** \`${channel.bitrate}kbps\`\n` +
              `> ${emoji.arrow} **User Limit:** \`${channel.userLimit || 'Unlimited'}\`\n` +
              `> ${emoji.arrow} **Current Members:** \`${members.length}\`\n` +
              `> ${emoji.arrow} **Detection Time:** \`${detectionTime}\``
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setLabel("Join Voice")
              .setStyle(ButtonStyle.Link)
              .setURL(`https://discord.com/channels/${guild.id}/${channel.id}`)
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.line },
              title: `Detection Complete`
            }
          )
      );
  }
};
