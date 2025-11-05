import {
  TextDisplayBuilder,
  ContainerBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";
import TokenManager from "../../../managers/tokenManager.mjs";
import ApiDataManager from "../../../managers/ApiDataManager.mjs";
import CooldownManager from "../../../helpers/Cooldown.mjs";

export default {
  name: "checkvc",
  description: "tohka user tracking system and voice detection",
  category: "user",
  usage: "checkvc <user>",
  aliases: ["findvc","trackvc","cv"],
  examples: [
    "checkvc @YSX",
    "checkvc 1116331098801180722",
    "checkvc YSX"
  ],
  cooldown: 5,
  
  initializeTokenSystem() {
    this.tokenManager = new TokenManager();
    this.apiDataManager = new ApiDataManager();
    this.cooldownManager = new CooldownManager();
  },

  async execute(message, args) {
    if (args.length === 0) {
      return await this.showUsage(message);
    }


    const inputValidation = this.validateUserInput(args[0]);
    if (!inputValidation.valid) {
      return await this.showError(message, "Invalid Input", `Please use: \`@user\`, \`userid\`, or \`username\``);
    }

    const targetUser = await this.findUser(message.client, args[0]);
    if (!targetUser) {
      return await this.showError(message, "User Not Found", `Could not find user: \`${args[0]}\``);
    }

    if (targetUser.bot) {
      return await this.showError(message, "Bot User Detected", `Bots cannot be tracked in voice channels`);
    }

    if (targetUser.id === message.author.id) {
      return await this.showError(message, "Cannot Check Yourself", `You cannot track yourself in voice channels`);
    }

    const loadingContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.title} wait a sec... m searching`
        )
      );

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [loadingContainer],
      allowedMentions: { repliedUser: false },
    });

    const vcInfo = await this.findUserInAllGuilds(message.client, targetUser, message.guild?.id);
    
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
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [notInVCContainer],
        allowedMentions: { repliedUser: false },
      });
    }

    await new Promise(r => setTimeout(r, 1000));
    const resultContainer = await this.buildResultContainer(vcInfo, targetUser);
    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false },
    });
  },

  validateUserInput(input) {
    if (!input || input.trim().length === 0) {
      return { valid: false, reason: 'empty_input' };
    }

    if (input.startsWith('<@') && input.endsWith('>')) {
      const userId = input.slice(2, -1).replace('!', '');
      if (!/^\d{17,19}$/.test(userId)) {
        return { valid: false, reason: 'invalid_mention' };
      }
      return { valid: true };
    }

    if (/^\d+$/.test(input)) {
      if (input.length < 17 || input.length > 19) {
        return { valid: false, reason: 'invalid_id_length' };
      }
      return { valid: true };
    }

    if (input.length < 2 || input.length > 32) {
      return { valid: false, reason: 'invalid_username_length' };
    }

    if (/[<>@#!&]/.test(input)) {
      return { valid: false, reason: 'invalid_characters' };
    }

    return { valid: true };
  },

  async findUser(client, userInput) {
    
  },

  async showUsage(message) {
    const prefix = message.client.config?.bot?.prefix || "-";
    const usageContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# ${emoji.title} **__Tohka CheckVC__**\n` +
              `> ${emoji.arrow} **Usage:** \`${prefix}checkvc <user>\`\n` +
              `> ${emoji.arrow} **Aliases:** \`${prefix}findvc\`, \`${prefix}trackvc\`\n` +
              `# ${emoji.title} **__Tohka Examples:__**\n` +
              `> ${emoji.arrow} \`${prefix}checkvc @YSX\`\n` +
              `> ${emoji.arrow} \`${prefix}checkvc 1116331098801180722\``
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
    return message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [usageContainer],
      allowedMentions: { repliedUser: false },
    });
  },

  async showError(message, title, content) {
    const errorContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.title} **${title}**\n\n` +
          `> ${emoji.arrow} ${content}`
        )
      );
    return message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [errorContainer],
      allowedMentions: { repliedUser: false },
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
            const endpoints = this.dataSender.getEndpoints();
            if (endpoints.length > 0) {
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
        const endpoints = this.dataSender.getEndpoints();
        if (endpoints.length > 0) {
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
