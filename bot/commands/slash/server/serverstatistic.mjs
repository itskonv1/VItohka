import {
  SlashCommandBuilder,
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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server statistics...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("serverstatistic")
    .setDescription("Advanced server statistics and analytics with detailed metrics"),
  category: "server",
  cooldown: 3,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const serverStats = await this.gatherServerStatistics(interaction.guild);
    await sleep(1000);
    
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildStatisticsContainer(serverStats, interaction.guild)],
      allowedMentions: { repliedUser: false }
    });
  },

  async gatherServerStatistics(guild) {
    await guild.fetch().catch(() => null);

    const analyzers = [
      'analyzeMemberStatistics',
      'analyzeChannelStatistics', 
      'analyzeRoleStatistics',
      'analyzeActivityStatistics',
      'analyzeGrowthStatistics',
      'analyzeEngagementStatistics',
      'analyzeModerationStatistics',
      'analyzeVoiceStatistics',
      'analyzeContentStatistics'
    ];

    const [members, channels, roles, activity, growth, engagement, moderation, voice, content] = 
      await Promise.all(analyzers.map(analyzer => this[analyzer](guild)));

    return {
      basic: {
        id: guild.id,
        name: guild.name,
        memberCount: guild.memberCount || 0,
        createdTimestamp: guild.createdTimestamp,
        joinedTimestamp: guild.joinedTimestamp
      },
      members, channels, roles, activity, growth, engagement, moderation, voice, content
    };
  },

  analyzeMemberStatistics(guild) {
    const members = guild.members.cache;
    if (!members || members.size === 0) {
      return {
        total: guild.memberCount || 0,
        cached: 0,
        online: 0,
        bots: 0,
        humans: 0,
        premium: 0,
        pending: 0,
        onlineRate: 0,
        botRate: 0,
        statusCounts: { online: 0, idle: 0, dnd: 0, offline: 0 }
      };
    }

    const memberArray = Array.from(members.values());
    const statusGroups = ['online', 'idle', 'dnd', 'offline'];
    const memberGroups = {
      online: memberArray.filter(m => m.presence?.status !== 'offline'),
      bots: memberArray.filter(m => m.user?.bot),
      humans: memberArray.filter(m => !m.user?.bot),
      premium: memberArray.filter(m => m.premiumSince),
      pending: memberArray.filter(m => m.pending)
    };

    const statusCounts = Object.fromEntries(
      statusGroups.map(status => [
        status, 
        memberArray.filter(m => m.presence?.status === status).length
      ])
    );

    const calculateRate = (count) => 
      guild.memberCount > 0 ? ((count / guild.memberCount) * 100).toFixed(1) : 0;

    return {
      total: guild.memberCount || 0,
      cached: members.size,
      online: memberGroups.online.length,
      bots: memberGroups.bots.length,
      humans: memberGroups.humans.length,
      premium: memberGroups.premium.length,
      pending: memberGroups.pending.length,
      onlineRate: calculateRate(memberGroups.online.length),
      botRate: calculateRate(memberGroups.bots.length),
      statusCounts
    };
  },

  analyzeChannelStatistics(guild) {
    const channels = guild.channels.cache;
    const channelTypes = {
      categories: 4, text: 0, voice: 2, announcements: 5, 
      stages: 13, forums: 15, media: 16
    };

    const channelCounts = Object.fromEntries(
      Object.entries(channelTypes).map(([name, type]) => [
        name, 
        channels.filter(ch => ch.type === type).size
      ])
    );

    const threads = channels.filter(ch => ch.isThread()).size;
    const organizationRate = channelCounts.categories > 0 
      ? ((channelCounts.categories / channels.size) * 100).toFixed(1) 
      : 0;

    return {
      total: channels.size,
      threads,
      organizationRate,
      ...channelCounts
    };
  },

  analyzeRoleStatistics(guild) {
    const roles = guild.roles.cache.filter(role => role.name !== '@everyone');
    const roleGroups = {
      colored: roles.filter(role => role.color !== 0),
      hoisted: roles.filter(role => role.hoist),
      mentionable: roles.filter(role => role.mentionable),
      managed: roles.filter(role => role.managed)
    };

    const calculateRate = (count) => 
      roles.size > 0 ? ((count / roles.size) * 100).toFixed(1) : 0;

    return {
      total: roles.size,
      colored: roleGroups.colored.size,
      hoisted: roleGroups.hoisted.size,
      mentionable: roleGroups.mentionable.size,
      managed: roleGroups.managed.size,
      colorRate: calculateRate(roleGroups.colored.size),
      hoistRate: calculateRate(roleGroups.hoisted.size)
    };
  },

  analyzeActivityStatistics(guild) {
    const members = guild.members.cache;
    if (!members || members.size === 0) {
      return {
        totalActivities: 0,
        activeUsers: 0,
        activityTypes: { playing: 0, streaming: 0, listening: 0, watching: 0, custom: 0 },
        activityRate: 0
      };
    }

    const activities = Array.from(members.values()).flatMap(member => 
      member.presence?.activities || []
    );
    
    const activityTypes = Object.fromEntries(
      ['playing', 'streaming', 'listening', 'watching', 'custom'].map((name, index) => [
        name, 
        activities.filter(a => a.type === index).length
      ])
    );

    const activeUsers = Array.from(members.values()).filter(m => 
      m.presence?.activities?.length > 0
    ).length;
    
    const activityRate = guild.memberCount > 0 
      ? ((activeUsers / guild.memberCount) * 100).toFixed(1) 
      : 0;

    return {
      totalActivities: activities.length,
      activeUsers,
      activityTypes,
      activityRate
    };
  },

  analyzeGrowthStatistics(guild) {
    const now = Date.now();
    const timeframes = {
      week: 7 * 24 * 60 * 60 * 1000,
      month: 30 * 24 * 60 * 60 * 1000,
      day: 24 * 60 * 60 * 1000
    };

    const members = guild.members.cache;
    if (!members || members.size === 0) {
      return {
        serverAge: Math.floor((now - guild.createdTimestamp) / timeframes.day),
        recentJoins: 0,
        monthlyJoins: 0,
        growthRate: 0
      };
    }

    const memberArray = Array.from(members.values());
    const memberJoins = {
      recent: memberArray.filter(m => 
        m.joinedTimestamp && m.joinedTimestamp > now - timeframes.week
      ),
      monthly: memberArray.filter(m => 
        m.joinedTimestamp && m.joinedTimestamp > now - timeframes.month
      )
    };

    const serverAge = Math.floor((now - guild.createdTimestamp) / timeframes.day);
    const growthRate = guild.memberCount > 0 
      ? ((memberJoins.recent.length / guild.memberCount) * 100).toFixed(1) 
      : 0;

    return {
      serverAge,
      recentJoins: memberJoins.recent.length,
      monthlyJoins: memberJoins.monthly.length,
      growthRate
    };
  },

  analyzeEngagementStatistics(guild) {
    const members = guild.members.cache;
    if (!members || members.size === 0) {
      return {
        onlineRate: 0,
        activityRate: 0,
        premiumRate: 0,
        boostLevel: guild.premiumTier || 0,
        boostCount: guild.premiumSubscriptionCount || 0
      };
    }

    const memberArray = Array.from(members.values());
    const engagementGroups = {
      online: memberArray.filter(m => m.presence?.status !== 'offline'),
      active: memberArray.filter(m => m.presence?.activities?.length > 0),
      premium: memberArray.filter(m => m.premiumSince)
    };

    const calculateRate = (count) => 
      guild.memberCount > 0 ? ((count / guild.memberCount) * 100).toFixed(1) : 0;

    return {
      onlineRate: calculateRate(engagementGroups.online.length),
      activityRate: calculateRate(engagementGroups.active.length),
      premiumRate: calculateRate(engagementGroups.premium.length),
      boostLevel: guild.premiumTier || 0,
      boostCount: guild.premiumSubscriptionCount || 0
    };
  },

  analyzeModerationStatistics(guild) {
    const roles = guild.roles.cache.filter(role => role.name !== '@everyone');
    const moderationGroups = {
      managed: roles.filter(role => role.managed),
      bot: roles.filter(role => role.tags?.botId)
    };

    return {
      totalRoles: roles.size,
      managedRoles: moderationGroups.managed.size,
      botRoles: moderationGroups.bot.size,
      verificationLevel: guild.verificationLevel,
      mfaLevel: guild.mfaLevel,
      contentFilter: guild.explicitContentFilter
    };
  },

  analyzeVoiceStatistics(guild) {
    const channels = guild.channels.cache;
    const members = guild.members.cache;
    
    if (!channels || channels.size === 0) {
      return {
        voiceChannels: 0,
        stageChannels: 0,
        connectedMembers: 0,
        totalCapacity: 0,
        averageCapacity: 0
      };
    }

    const channelArray = Array.from(channels.values());
    const voiceChannels = channelArray.filter(ch => ch.type === 2);
    const stageChannels = channelArray.filter(ch => ch.type === 13);
    const voiceMembers = members ? Array.from(members.values()).filter(member => member.voice?.channel) : [];
    
    const totalCapacity = voiceChannels.reduce((total, ch) => total + (ch.userLimit || 0), 0);
    const averageCapacity = voiceChannels.length > 0 
      ? (totalCapacity / voiceChannels.length).toFixed(1) 
      : 0;

    return {
      voiceChannels: voiceChannels.length,
      stageChannels: stageChannels.length,
      connectedMembers: voiceMembers.length,
      totalCapacity,
      averageCapacity
    };
  },

  analyzeContentStatistics(guild) {
    const emojis = guild.emojis.cache;
    const stickers = guild.stickers.cache;
    
    if (!emojis || emojis.size === 0) {
      return {
        emojis: 0,
        stickers: stickers ? stickers.size : 0,
        totalContent: stickers ? stickers.size : 0,
        animatedEmojis: 0,
        staticEmojis: 0
      };
    }

    const emojiArray = Array.from(emojis.values());
    const emojiGroups = {
      animated: emojiArray.filter(emoji => emoji.animated),
      static: emojiArray.filter(emoji => !emoji.animated)
    };

    return {
      emojis: emojis.size,
      stickers: stickers ? stickers.size : 0,
      totalContent: emojis.size + (stickers ? stickers.size : 0),
      animatedEmojis: emojiGroups.animated.length,
      staticEmojis: emojiGroups.static.length
    };
  },

  async buildStatisticsContainer(serverStats, guild) {
    const { basic, members, channels, roles, activity, growth, engagement, moderation, voice, content } = serverStats;

    const buildChannelStats = () => 
      `## ${emoji.clouds} **__Channel Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Channels:** \`${channels.total}\`\n` +
      `> ${emoji.arrow} **Text Channels:** \`${channels.text}\`\n` +
      `> ${emoji.arrow} **Voice Channels:** \`${channels.voice}\`\n` +
      `> ${emoji.arrow} **Categories:** \`${channels.categories}\`\n` +
      `> ${emoji.arrow} **Announcements:** \`${channels.announcements}\`\n` +
      `> ${emoji.arrow} **Stages:** \`${channels.stages}\`\n` +
      `> ${emoji.arrow} **Forums:** \`${channels.forums}\`\n` +
      `> ${emoji.arrow} **Media Channels:** \`${channels.media}\`\n` +
      `> ${emoji.arrow} **Threads:** \`${channels.threads}\`\n` +
      `> ${emoji.arrow} **Organization Rate:** \`${channels.organizationRate}%\``;

    const buildVoiceStats = () =>
      `## ${emoji.clouds} **__Voice Statistics__**\n\n` +
      `> ${emoji.arrow} **Voice Channels:** \`${voice.voiceChannels}\`\n` +
      `> ${emoji.arrow} **Stage Channels:** \`${voice.stageChannels}\`\n` +
      `> ${emoji.arrow} **Connected Members:** \`${voice.connectedMembers}\`\n` +
      `> ${emoji.arrow} **Total Capacity:** \`${voice.totalCapacity}\`\n` +
      `> ${emoji.arrow} **Average Capacity:** \`${voice.averageCapacity}\``;

    const buildMemberStats = () =>
      `## ${emoji.clouds} **__Member Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Members:** \`${members.total}\`\n` +
      `> ${emoji.arrow} **Online Members:** \`${members.online}\` (${members.onlineRate}%)\n` +
      `> ${emoji.arrow} **Bots:** \`${members.bots}\` (${members.botRate}%)\n` +
      `> ${emoji.arrow} **Humans:** \`${members.humans}\`\n` +
      `> ${emoji.arrow} **Premium Members:** \`${members.premium}\`\n` +
      `> ${emoji.arrow} **Pending Verification:** \`${members.pending}\`\n` +
      `\`\`\`ansi\n` +
      `\u001b[45mOnline:${members.statusCounts.online}\u001b[0m \n` +
      `\u001b[45mIdle:${members.statusCounts.idle}\u001b[0m \n` +
      `\u001b[45mDo Not Disturb:${members.statusCounts.dnd}\u001b[0m \n` +
      `\u001b[45mOffline:${members.statusCounts.offline}\u001b[0m \n` +
      `\`\`\``;

    const buildActivityStats = () =>
      `## ${emoji.clouds} **__Activity Statistics__**\n\n` +
      `> ${emoji.arrow} **Active Users:** \`${activity.activeUsers}\` (${activity.activityRate}%)\n` +
      `> ${emoji.arrow} **Total Activities:** \`${activity.totalActivities}\`\n` +
      `\`\`\`ansi\n` +
      `\u001b[45mPlaying:${activity.activityTypes.playing}\u001b[0m \n` +
      `\u001b[45mStreaming:${activity.activityTypes.streaming}\u001b[0m \n` +
      `\u001b[45mListening:${activity.activityTypes.listening}\u001b[0m \n` +
      `\u001b[45mWatching:${activity.activityTypes.watching}\u001b[0m \n` +
      `\u001b[45mCustom Status:${activity.activityTypes.custom}\u001b[0m \n` +
      `\`\`\``;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Server Statistics & Analytics__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.main }, title: basic.name }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildChannelStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${basic.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildVoiceStats()))
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription('Voice Statistics'))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildMemberStats()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildActivityStats()))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Statistics Analysis Complete' })
      );
  },

  getVerificationLevel: (level) => ({ 0: 'None', 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Very High' })[level] || 'Unknown',
  getMFALevel: (level) => ({ 0: 'None', 1: 'Elevated' })[level] || 'Unknown',
  getContentFilter: (level) => ({ 0: 'Disabled', 1: 'Members without roles', 2: 'All members' })[level] || 'Unknown'
};
