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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} detecting user devices...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("userdevice")
    .setDescription("tohka user device detection and platform tracking")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to check device information for")
        .setRequired(true)
    ),
  category: "user",
  cooldown: 3,
  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.id === interaction.user.id) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Cannot Check Yourself", "You cannot get device info about yourself")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const deviceInfo = await this.gatherDeviceInfo(interaction.client, targetUser, interaction.guild);
    
    await sleep(1000);
    const resultContainer = await this.buildDeviceContainer(deviceInfo, targetUser, interaction.guild);
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false }
    });
  },

  async gatherDeviceInfo(client, targetUser, guild) {
    const deviceInfo = {
      basic: {
        id: targetUser.id,
        username: targetUser.username,
        tag: targetUser.tag,
        avatar: targetUser.displayAvatarURL({ dynamic: true, size: 4096 })
      },
      devices: {
        desktop: 'offline',
        mobile: 'offline',
        web: 'offline'
      }
    };

    await client.users.fetch(targetUser.id, { force: true }).catch(() => null);
    const freshUser = client.users.cache.get(targetUser.id);
    
    if (freshUser) {
      deviceInfo.basic = {
        ...deviceInfo.basic,
        username: freshUser.username,
        tag: freshUser.tag,
        avatar: freshUser.displayAvatarURL({ dynamic: true, size: 4096 })
      };
    }

    if (guild) {
      const member = await guild.members.fetch(targetUser.id, { force: true }).catch(() => null);
      
      if (member && member.presence && member.presence.clientStatus) {
        deviceInfo.devices = {
          desktop: member.presence.clientStatus.desktop || 'offline',
          mobile: member.presence.clientStatus.mobile || 'offline',
          web: member.presence.clientStatus.web || 'offline'
        };
      }
    }

    return deviceInfo;
  },

  async buildDeviceContainer(deviceInfo, targetUser, guild) {
    const { basic, devices } = deviceInfo;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Tohka Device Analysis__` 
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.main },
              title: `${emoji.title} Tohka Device Scanner`,
              subtitle: "Advanced User Device & Platform System"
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
          `## ${emoji.clouds} **__Device Information__**\n\n` +
          `${this.getActiveDevicesDisplay(devices)}`
        )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            {
              media: { url: image.line },
              title: `Device Analysis Complete`
            }
          )
      );
  },

  getActiveDevicesDisplay(devices) {
    const activeDevices = [];
    
    if (devices.desktop !== 'offline') {
      activeDevices.push(this.getDeviceLine(devices.desktop, 'Desktop'));
    }
    
    if (devices.mobile !== 'offline') {
      activeDevices.push(this.getDeviceLine(devices.mobile, 'Mobile'));
    }
    
    if (devices.web !== 'offline') {
      activeDevices.push(this.getDeviceLine(devices.web, 'Web'));
    }
    
    if (activeDevices.length === 0) {
      return '```ansi\n\u001b[45mNo devices\u001b[0m\n```';
    }
    
    return `\`\`\`ansi\n${activeDevices.join('\n')}\n\`\`\``;
  },

  getDeviceLine(status, deviceType) {
    return `\u001b[45m${deviceType}\u001b[0m`;
  }
};
