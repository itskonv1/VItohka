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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} analyzing user presence...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("userstatus")
    .setDescription("tohka user status system and presence tracking")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to check status for")
        .setRequired(true)
    ),
  category: "user",
  cooldown: 3,
  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.id === interaction.user.id) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Cannot Check Yourself", "You cannot get status about yourself")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const statusInfo = await this.gatherStatusInfo(interaction.client, targetUser, interaction.guild);
    
    await sleep(1000);
    const resultContainer = await this.buildStatusContainer(statusInfo, targetUser, interaction.guild);
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false }
    });
  },

  async gatherStatusInfo(client, targetUser, guild) {
    const statusInfo = {
      basic: {
        id: targetUser.id,
        username: targetUser.username,
        tag: targetUser.tag,
        avatar: targetUser.displayAvatarURL({ dynamic: true, size: 4096 }),
        bot: targetUser.bot,
        system: targetUser.system
      },
      presence: {
        status: 'offline',
        activities: [],
        customStatus: null
      }
    };

    await client.users.fetch(targetUser.id, { force: true }).catch(() => null);
    const freshUser = client.users.cache.get(targetUser.id);
    
    if (freshUser) {
      statusInfo.basic = {
        ...statusInfo.basic,
        username: freshUser.username,
        tag: freshUser.tag,
        avatar: freshUser.displayAvatarURL({ dynamic: true, size: 4096 })
      };
    }

    if (guild) {
      const member = await guild.members.fetch(targetUser.id, { force: true }).catch(() => null);
      
      if (member && member.presence) {
        statusInfo.presence = {
          status: member.presence.status || 'offline',
          activities: member.presence.activities || [],
          customStatus: this.getCustomStatus(member.presence.activities)
        };
      } else {
        const cachedMember = guild.members.cache.get(targetUser.id);
        if (cachedMember && cachedMember.presence) {
          statusInfo.presence = {
            status: cachedMember.presence.status || 'offline',
            activities: cachedMember.presence.activities || [],
            customStatus: this.getCustomStatus(cachedMember.presence.activities)
          };
        }
      }
    }

    return statusInfo;
  },

  async buildStatusContainer(statusInfo, targetUser, guild) {
    const { basic, presence } = statusInfo;
    
    const activityInfo = this.getActivityInfo(presence.activities);
    const customStatus = presence.customStatus;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Tohka Presence Analysis__` 
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.main },
              title: `${emoji.title} Tohka Presence Scanner`,
              subtitle: "Advanced User Status & Presence System"
            }
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__User Information__**\n\n` +
              `> ${emoji.arrow} **User:** <@${basic.id}>\n` +
              `> ${emoji.arrow} **Username:** \`${basic.username}\`\n` +
              `> ${emoji.arrow} **Tag:** \`${basic.tag}\`\n`
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.avatar)
              .setDescription(`${basic.username}'s Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Presence Information__**\n\n` +
          `> **${emoji.stars} __Status:__** \n${this.getColoredStatusText(presence.status)}\n` +
          `> **${emoji.stars} __Custom Status:__** \n${this.getColoredCustomStatus(customStatus)}\n` +
          `> **${emoji.stars} __Activities:__** \n${this.getColoredActivities(activityInfo)}`
        )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.line },
              title: `Presence Analysis Complete`
            }
          )
      );
  },

  getColoredStatusText(status) {
    const statusColors = {
      'online': '```Diff\n+ Online\n```',
      'idle': '```ansi\n\u001b[33mIdle\u001b[0m\n```',
      'dnd': '```Diff\n- Do Not Disturb\n```',
      'offline': '```ansi\n\u001b[46mOffline\u001b[0m\n```'
    };
    return statusColors[status];
  },

  getColoredCustomStatus(customStatus) {
    if (!customStatus) {
      return '```ansi\n\u001b[45mNone\u001b[0m\n```';
    }
    const statusText = customStatus.replace(/`/g, '');
    return `\`\`\`ansi\n\u001b[45m${statusText}\u001b[0m\n\`\`\``;
  },

  getColoredActivities(activityInfo) {
    if (activityInfo === '`No activities`') {
      return '```ansi\n\u001b[45mNo activities\u001b[0m\n```';
    }
    
    const activities = activityInfo.split('\n> ');
    const coloredActivities = activities.map(activity => {
      return `\u001b[45m${activity}\u001b[0m`;
    });
    
    return `\`\`\`ansi\n${coloredActivities.join('\n')}\n\`\`\``;
  },

  getCustomStatus(activities) {
    if (!activities || activities.length === 0) {
      return null;
    }

    const customActivity = activities.find(activity => activity.type === 4);
    if (customActivity && customActivity.state) {
      return `\`${customActivity.state}\``;
    }

    return null;
  },

  getActivityInfo(activities) {
    if (!activities || activities.length === 0) {
      return `\`No activities\``;
    }

    const activityTypes = {
      0: 'Playing',
      1: 'Streaming',
      2: 'Listening to',
      3: 'Watching',
      4: 'Custom Status'
    };

    const activityList = activities
      .filter(activity => activity.type !== 4)
      .map(activity => {
        const type = activityTypes[activity.type] || 'Playing';
        const name = activity.name || 'Unknown';
        const details = activity.details ? ` - ${activity.details}` : '';
        const state = activity.state ? ` (${activity.state})` : '';
        
        return `${type} "${name}"${details}${state}`;
      });

    return activityList.length > 0 ? activityList.join('\n> ') : '`No activities`';
  }
};
