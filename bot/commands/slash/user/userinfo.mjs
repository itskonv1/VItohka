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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} wait a sec... gathering user data`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("tohka user information system and detailed user data")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to get information about")
        .setRequired(true)
    ),
  category: "user",
  cooldown: 3,
  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.id === interaction.user.id) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Cannot Check Yourself", "You cannot get info about yourself")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const userInfo = await this.gatherUserInfo(interaction.client, targetUser, interaction.guild);
    
    await sleep(1000);
    const resultContainer = await this.buildUserInfoContainer(userInfo, targetUser, interaction.guild);
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false }
    });
  },

  async gatherUserInfo(client, targetUser, guild) {
    const userInfo = {
      basic: {
        id: targetUser.id,
        username: targetUser.username,
        discriminator: targetUser.discriminator,
        tag: targetUser.tag,
        bot: targetUser.bot,
        system: targetUser.system,
        avatar: targetUser.displayAvatarURL({ dynamic: true, size: 4096 }),
        createdTimestamp: targetUser.createdTimestamp,
        createdAt: targetUser.createdAt
      },
      member: null
    };

    await client.users.fetch(targetUser.id, { force: true }).catch(() => null);
    const freshUser = client.users.cache.get(targetUser.id);
    
    if (freshUser) {
      userInfo.basic = {
        ...userInfo.basic,
        username: freshUser.username,
        tag: freshUser.tag,
        avatar: freshUser.displayAvatarURL({ dynamic: true, size: 4096 })
      };
    }

    if (guild) {
      const member = await guild.members.fetch(targetUser.id, { force: true }).catch(() => null);
      
      if (member) {
        userInfo.member = {
          id: member.id,
          nickname: member.nickname,
          joinedTimestamp: member.joinedTimestamp,
          joinedAt: member.joinedAt,
          premiumSince: member.premiumSince,
          roles: member.roles.cache.map(role => ({
            id: role.id,
            name: role.name,
            color: role.hexColor,
            position: role.position,
            permissions: role.permissions.toArray()
          }))
        };
      }
    }

    return userInfo;
  },

  async buildUserInfoContainer(userInfo, targetUser, guild) {
    const { basic, member } = userInfo;
    const createdDate = basic.createdTimestamp ? new Date(basic.createdTimestamp).toLocaleString() : 'Unknown';
    const joinedDate = member?.joinedTimestamp ? new Date(member.joinedTimestamp).toLocaleString() : 'Not in this server';

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Tohka User Analysis__` 
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.main },
              title: `${emoji.title} Tohka User Scanner`,
              subtitle: "Advanced User Information System"
            }
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__Basic Information__**\n\n` +
              `> ${emoji.arrow} **User:** <@${basic.id}>\n` +
              `> ${emoji.arrow} **Username:** \`${basic.username}\`\n` +
              `> ${emoji.arrow} **Tag:** \`${basic.tag}\`\n` +
              `> ${emoji.arrow} **User ID:** \`${basic.id}\`\n` +
              `> ${emoji.arrow} **Account Type:** \`${basic.bot ? 'Bot' : basic.system ? 'System' : 'User'}\`\n` +
              `> ${emoji.arrow} **Created:** \`${createdDate}\`\n` +
              `> ${emoji.arrow} **Account Age:** \`${basic.createdTimestamp ? this.getAccountAge(basic.createdTimestamp) : 'Unknown'}\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.avatar)
              .setDescription(`${basic.username}'s Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${emoji.clouds} **__Server Information__**\n\n` +
              `> ${emoji.arrow} **Nickname:** \`${member?.nickname || 'None'}\`\n` +
              `> ${emoji.arrow} **Display Name:** \`${member?.displayName || basic?.username || 'Unknown'}\`\n` +
              `> ${emoji.arrow} **Joined Server:** \`${joinedDate}\`\n` +
              `> ${emoji.arrow} **Roles Count:** \`${member?.roles || 0}\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild?.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild?.name || 'Server'}'s Icon`)
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.line },
              title: `User Analysis Complete`
            }
          )
      );
  },

  getAccountAge(timestamp) {
    const now = Date.now();
    const age = now - timestamp;
    const days = Math.floor(age / (1000 * 60 * 60 * 24));
    const years = Math.floor(days / 365);
    const months = Math.floor((days % 365) / 30);
    const remainingDays = days % 30;
    
    if (years > 0) {
      return `${years}y ${months}m ${remainingDays}d`;
    } else if (months > 0) {
      return `${months}m ${remainingDays}d`;
    } else {
      return `${remainingDays}d`;
    }
  }
};
