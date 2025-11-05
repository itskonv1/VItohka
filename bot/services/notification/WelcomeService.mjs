import {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  MediaGalleryBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} from "discord.js";
import config from '../../config/config.mjs';
import { emoji, image, color } from '../../helpers/theme.mjs';

export default class WelcomeService {
  constructor(client) {
    this.client = client;
  }

  async sendGuildOwnerWelcome(guild) {
    try {
      const owner = await guild.fetchOwner();
      if (!owner) return { success: false, reason: 'Owner not found' };

      const message = this.buildWelcomeMessage();
      
      await owner.send(message);
      return { success: true };
    } catch (error) {
      console.error('Failed to send welcome DM:', error);
      return { success: false, error: error.message };
    }
  }

  buildWelcomeMessage() {
    const gallery = new MediaGalleryBuilder()
      .addItems(item => item
        .setDescription("Tohka - Advanced Check Bot")
        .setURL(image.main)
      );

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emoji.title} __Welcome to Tohka__`)
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(gallery)
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# ${emoji.stars} __About Tohka__\n` +
              `> ${emoji.heart} **Tohka** is a powerful check bot designed to help you gather information and check other servers/members to protect you from threats and malicious users`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.stars} __Key Features__\n` +
          `> ${emoji.dot} **__Spy Operations__** *Gather intel from other servers*\n` +
          `> ${emoji.dot} **__Member Intel__** *Check member backgrounds and history*\n` +
          `> ${emoji.dot} **__Server Recon__** *Analyze other server structures*\n` +
          `> ${emoji.dot} **__Threat Detection__** *Identify malicious users*\n` +
          `> ${emoji.dot} **__Protection Tools__** *Keep your server safe*\n` +
          `> ${emoji.dot} **__Intel Reports__** *Detailed information gathering*`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.stars} __Quick Start__\n` +
          `> ${emoji.arrow} **Prefix:** \`${config.bot.prefix}\`\n` +
          `> ${emoji.arrow} **botinfo:** \`${config.bot.prefix}botinfo\`\n` +
          `> ${emoji.arrow} **Help:** \`${config.bot.prefix}help\`\n` +
          `> ${emoji.arrow} **checkvc:** \`${config.bot.prefix}checkvc\``
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `> ${emoji.heart} *Thank you for choosing Tohka! Start with \`${config.bot.prefix}help\` to get started*`
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setLabel("Invite Bot")
              .setStyle(ButtonStyle.Link)
              .setURL(`https://discord.com/api/oauth2/authorize?client_id=${config.bot.clientId}&permissions=8&scope=bot%20applications.commands`)
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems(item => item
            .setDescription("Tohka - Advanced Check & AI Bot")
            .setURL(image.line)
          )
      );

    return {
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] }
    };
  }
}

