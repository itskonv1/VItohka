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

export default {
  name: "userdevice",
  description: "tohka user device detection and platform tracking",
  category: "user",
  usage: "userdevice <user>",
  aliases: ["device", "platform", "udevice"],
  examples: [
    "userdevice @user",
    "userdevice 123456789",
    "userdevice username"
  ],
  cooldown: 3,

  async execute(message, args) {
    if (args.length === 0) {
      return await this.showUsage(message);
    }

    const targetUser = await this.findUser(message.client, args[0]);
    if (!targetUser) {
      return await this.showError(message, "User Not Found", `Could not find user: \`${args[0]}\``);
    }

    if (targetUser.id === message.author.id) {
      return await this.showError(message, "Cannot Check Yourself", `You cannot get device info about yourself`);
    }

    const loadingContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.title} detecting user devices...`
        )
      );

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [loadingContainer],
      allowedMentions: { repliedUser: false },
    });

    const deviceInfo = await this.gatherDeviceInfo(message.client, targetUser, message.guild);
    
    await new Promise(r => setTimeout(r, 1000));
    const resultContainer = await this.buildDeviceContainer(deviceInfo, targetUser, message.guild);
    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [resultContainer],
      allowedMentions: { repliedUser: false },
    });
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
              `# ${emoji.title} **Tohka UserDevice**\n\n` +
              `> ${emoji.arrow} **Usage:** \`${prefix}userdevice <user>\`\n` +
              `> ${emoji.arrow} **Aliases:** \`${prefix}device\`, \`${prefix}platform\`, \`${prefix}udevice\`\n` +
              `> ${emoji.arrow} **Examples:**\n` +
              `> \`${prefix}userdevice @YSX\`\n` +
              `> \`${prefix}userdevice 1116331098801180722\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(image.thumbnail)
              .setDescription("Tohka UserDevice System")
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(
            { media: { url: image.line }, title: "Tohka UserDevice" }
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
