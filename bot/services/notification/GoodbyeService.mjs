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
import WebhookLogger from '../../core/logger/WebhookLogger.mjs';

export default class GoodbyeService {
  constructor(client) {
    this.client = client;
    this.webhookLogger = new WebhookLogger(client);
  }

  async sendGoodbyeMessage(guild) {
    try {
      const owner = await guild.fetchOwner();
      if (!owner) return { success: false, reason: 'Owner not found' };

      const message = this.buildGoodbyeMessage();
      
      await owner.send(message);
      
      return { success: true };
    } catch (error) {
      console.error('Failed to send goodbye message:', error);
      return { success: false, error: error.message };
    }
  }

  buildGoodbyeMessage() {
    const gallery = new MediaGalleryBuilder()
      .addItems(item => item
        .setDescription("Tohka - Advanced Check & AI Bot")
        .setURL(image.main)
      );

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emoji.title} __Goodbye from Tohka__`)
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(gallery)
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# ${emoji.stars} __Thank You for Using Tohka!__\n` +
              `> ${emoji.heart} We're sorry to see you go! Tohka has been removed from your server or mybe kicked out by someone i would love to see you back soon\n\n` +
              `# ${emoji.stars} __What you'll miss:__\n` +
              `> ${emoji.arrow} **__Advanced Check Operations__** *Gather intel from other servers*\n` +
              `> ${emoji.arrow} **__Member Intelligence__** *Check member backgrounds and history*\n` +
              `> ${emoji.arrow} **__Server Reconnaissance__** *Analyze other server structures*\n` +
              `> ${emoji.arrow} **__AI-Powered Features__** *Smart conversation and emotion detection*\n` +
              `> ${emoji.arrow} **__Threat Detection__** *Identify malicious users and activities*\n` +
              `> ${emoji.arrow} **__unique Features__** *Unique features that make Tohka stand out*\n\n`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emoji.stars} __We Hope You Enjoyed Your Experience__\n` +
          `> ${emoji.heart} **Thank you for choosing Tohka**\n` +
          `> ${emoji.heart} **Support:** [Join our community](${config.bot.support})`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `> ${emoji.heart} *Thank you for using Tohka! If you change your mind, you can always invite Tohka back!*`
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setLabel('Re-invite Tohka')
              .setStyle(ButtonStyle.Link)
              .setURL(`https://discord.com/api/oauth2/authorize?client_id=${config.bot.clientId}&permissions=8&scope=bot%20applications.commands`)
          )
      );

    return {
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] }
    };
  }

  async handleGuildRemoval(guild) {
    try {
      const result = await this.sendGoodbyeMessage(guild);
      
      await this.webhookLogger.logInfo(
        'Guild Removal',
        `Tohka has been removed from ${guild.name}`,
        guild.id,
        {
          guildName: guild.name,
          guildId: guild.id,
          memberCount: guild.memberCount,
          ownerId: guild.ownerId,
          goodbyeSent: result.success
        }
      );

      return result;
    } catch (error) {
      console.error('Failed to handle guild removal:', error);
      
      await this.webhookLogger.logError('GoodbyeService', error, guild?.id, {
        method: 'handleGuildRemoval',
        guildName: guild?.name,
        guildId: guild?.id
      });
      
      return { success: false, error: error.message };
    }
  }
}
