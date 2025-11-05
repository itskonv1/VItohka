  import {
    TextDisplayBuilder,
    ContainerBuilder,
    MessageFlags,
    SeparatorBuilder,
    MediaGalleryBuilder,
    ThumbnailBuilder,
    SectionBuilder,
  } from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

  const createErrorContainer = (title, content) => new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

  const createLoadingContainer = () => new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server features...`));

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  export default {
    name: "serverfeatures",
    description: "Comprehensive server features and capabilities analysis",
    category: "server",
    usage: "serverfeatures",
    aliases: ["features", "serverinfo", "capabilities", "perms"],
    examples: ["serverfeatures"],
    cooldown: 3,

    async execute(message, args) {
      if (!message.guild) {
        return await message.reply({
          flags: MessageFlags.IsComponentsV2,
          components: [createErrorContainer("No Server", "This command can only be used in a server!")],
          allowedMentions: { repliedUser: false },
        });
      }

      const loadingMsg = await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createLoadingContainer()],
        allowedMentions: { repliedUser: false },
      });

      const features = await this.analyzeServerFeatures(message.guild);
      await sleep(1000);
      
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [await this.buildFeaturesContainer(features, message.guild)],
        allowedMentions: { repliedUser: false },
      });
    },

  async analyzeServerFeatures(guild) {
    

    const features = guild.features || [];
    const channels = guild.channels.cache;
    const emojis = guild.emojis.cache;
    const stickers = guild.stickers.cache;

    const allFeatures = new Set();
    
    features.forEach(feature => {
      if (feature && typeof feature === 'string' && feature.trim().length > 0) {
        allFeatures.add(feature.trim());
      }
    });

    if (!features.includes('RAID_ALERTS_DISABLED')) allFeatures.add('Raid Alerts');
    if (guild.verificationLevel > 0) allFeatures.add('Verification Levels');
    if (guild.mfaLevel > 0) allFeatures.add('MFA Requirements');
    if (guild.explicitContentFilter > 0) allFeatures.add('Content Filtering');
    if (guild.systemChannelId) allFeatures.add('System Messages');
    if (guild.rulesChannelId) allFeatures.add('Rules Channel');
    if (guild.publicUpdatesChannelId) allFeatures.add('Public Updates');

    const channelTypes = [0, 2, 5, 13, 15, 16];
    
    channelTypes.forEach(type => {
      if (channels.filter(ch => ch.type === type).size > 0) allFeatures.add(`Channel Type ${type}`);
    });

    if (channels.filter(ch => ch.isThread()).size > 0) allFeatures.add('Threads');
    if (emojis.size > 0) allFeatures.add('Custom Emojis');
    if (emojis.filter(emoji => emoji.animated).size > 0) allFeatures.add('Animated Emojis');
    if (stickers.size > 0) allFeatures.add('Custom Stickers');

    const basic = this.analyzeBasicFeatures(guild);
    
    return {
      basic,
      allFeatures: Array.from(allFeatures)
    };
  },

    analyzeBasicFeatures(guild) {
      const features = {
        serverBoosting: guild.premiumTier > 0,
        boostLevel: guild.premiumTier,
        boostCount: guild.premiumSubscriptionCount,
        memberCount: guild.memberCount,
        channelCount: guild.channels.cache.size,
        roleCount: guild.roles.cache.size,
        emojiCount: guild.emojis.cache.size,
        stickerCount: guild.stickers.cache.size,
        verificationLevel: guild.verificationLevel,
        mfaLevel: guild.mfaLevel,
        explicitContentFilter: guild.explicitContentFilter,
        defaultNotifications: guild.defaultMessageNotifications,
        systemChannel: !!guild.systemChannelId,
        rulesChannel: !!guild.rulesChannelId,
        publicUpdatesChannel: !!guild.publicUpdatesChannelId,
        afkChannel: !!guild.afkChannelId,
        afkTimeout: guild.afkTimeout
      };

      return {
        ...features,
        boostStatus: features.serverBoosting ? `Level ${features.boostLevel} (${features.boostCount} boosts)` : 'Not boosted',
        verificationStatus: this.getVerificationLevel(guild.verificationLevel),
        mfaStatus: this.getMFALevel(guild.mfaLevel),
        contentFilterStatus: this.getContentFilter(guild.explicitContentFilter)
      };
    },


  async buildFeaturesContainer(features, guild) {
    const { basic, allFeatures } = features;

    const buildBasicFeatures = () =>
      `## ${emoji.clouds} **__Basic Features__**\n\n` +
      `> ${emoji.arrow} **Server Boost:** \`${basic.boostStatus}\`\n` +
      `> ${emoji.arrow} **Members:** \`${basic.memberCount}\`\n` +
      `> ${emoji.arrow} **Channels:** \`${basic.channelCount}\`\n` +
      `> ${emoji.arrow} **Roles:** \`${basic.roleCount}\`\n` +
      `> ${emoji.arrow} **Emojis:** \`${basic.emojiCount}\`\n` +
      `> ${emoji.arrow} **Stickers:** \`${basic.stickerCount}\`\n` +
      `> ${emoji.arrow} **Verification:** \`${basic.verificationStatus}\`\n`;

    const buildAllFeatures = () => {
      return `# ${emoji.clouds} **__${allFeatures.length} features__**\n\n` +
        allFeatures.map(feature => `> ${emoji.dot} \`${feature}\``).join('\n');
    };

      return new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Server Features & Capabilities__`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.main }, title: guild.name }))
        .addSeparatorComponents(new SeparatorBuilder())
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBasicFeatures()))
            .setThumbnailAccessory(
              new ThumbnailBuilder()
                .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
                .setDescription(`${guild.name}'s Server Icon`)
            )
        )
        .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildAllFeatures()))
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Features Analysis Complete' })
        );
    },

    getVerificationLevel: (level) => ({ 0: 'None', 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Very High' })[level] || 'Unknown',
    getMFALevel: (level) => ({ 0: 'None', 1: 'Elevated' })[level] || 'Unknown',
    getContentFilter: (level) => ({ 0: 'Disabled', 1: 'Members without roles', 2: 'All members' })[level] || 'Unknown'
  };
