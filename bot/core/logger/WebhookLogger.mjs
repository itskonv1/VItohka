import { EmbedBuilder, WebhookClient } from "discord.js";
import config from '../../config/config.mjs';
import colors from './Logger.mjs';
import { image, color } from '../../helpers/theme.mjs';

class WebhookLogger {
  constructor(client) {
    this.client = client;
    this.webhook = null;
    this.initializeWebhook();
  }

  initializeWebhook() {
    if (!config.webhook.url) {
      console.warn(colors.yellow(`${colors.symbols.exclamation} [WEBHOOK] No webhook URL configured`));
      return;
    }
    try {
      const webhookId = config.webhook.url.split('/').slice(-2)[0];
      const webhookToken = config.webhook.url.split('/').slice(-1)[0];
      if (!webhookId || !webhookToken) {
        console.warn(colors.yellow(`${colors.symbols.exclamation} [WEBHOOK] Invalid webhook URL format`));
        return;
      }
      this.webhook = new WebhookClient({ id: webhookId, token: webhookToken });
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} [WEBHOOK] Failed to initialize webhook:`), error.message);
    }
  }
  async logError(type, error, guildId, additionalInfo = {}) {
    console.error(colors.error(`${colors.symbols.cross} [${type}] ${error.message}`));
    if (!this.webhook) return;
    try {
      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`Bot Error Log`)
        .setThumbnail(image.thumbnail || null)
        .setImage(image.main || null)
        .addFields(
          { name: `Error Type`, value: type, inline: false },
          { name: `Guild ID`, value: guildId || 'N/A', inline: false },
          { name: `Time`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false },
          { name: `Error Message`, value: `\`\`\`${error.message}\`\`\``, inline: false }
        )
        .setTimestamp();
      if (error.stack) {
        embed.addFields(
          { name: `Stack Trace`, value: `\`\`\`${error.stack.slice(0, 1000)}\`\`\``, inline: false }
        );
      }
      if (Object.keys(additionalInfo).length > 0) {
        embed.addFields(
          { name: `Additional Info`, value: `\`\`\`json\n${JSON.stringify(additionalInfo, null, 2)}\`\`\``, inline: false }
        );
      }
      await this.webhook.send({ embeds: [embed] });
    } catch (webhookError) {
      console.log(colors.error(`${colors.symbols.cross} [WEBHOOK] Failed to send error log: ${webhookError.message}`));
    }
  }
  async logInfo(title, description, guildId, additionalInfo = {}) {
    if (!this.webhook) {
      console.log(colors.cyan(`${colors.symbols.arrow} [INFO] ${title}: ${description}`));
      return;
    }
    try {
      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(title)
        .setDescription(description)
        .setThumbnail(image.thumbnail || null)
        .setImage(image.main || null)
        .addFields(
          { name: `Guild ID`, value: guildId || 'N/A', inline: false },
          { name: `Time`, value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
        )
        .setTimestamp();
      if (Object.keys(additionalInfo).length > 0) {
        embed.addFields(
          { name: `Additional Info`, value: `\`\`\`json\n${JSON.stringify(additionalInfo, null, 2)}\`\`\``, inline: false }
        );
      }
      await this.webhook.send({ embeds: [embed] });
    } catch (webhookError) {
      console.log(colors.cyan(`${colors.symbols.arrow} [INFO] ${title}: ${description}`));
    }
  }
  async logGuildEvent(eventType, guild, additionalInfo = {}) {
    if (!this.webhook) {
      console.log(colors.blue(`${colors.symbols.server} [GUILD ${eventType.toUpperCase()}] ${guild.name} (${guild.id})`));
      return;
    }
    try {
      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`Guild ${eventType}`)
        .setDescription(`**Guild:** \`${guild.name}\` (\`${guild.id}\`)\n**Members:** \`${guild.memberCount}\`\n**Owner:** <@${guild.ownerId}>`)
        .setThumbnail(image.thumbnail || guild.iconURL() || null)
        .setImage(image.main || null)
        .addFields(
          { name: `Guild ID`, value: guild.id, inline: false },
          { name: `Member Count`, value: guild.memberCount.toString(), inline: false },
          { name: `Event Type`, value: eventType, inline: false }
        )
        .setTimestamp();
      if (Object.keys(additionalInfo).length > 0) {
        embed.addFields(
          { name: `Additional Info`, value: `\`\`\`json\n${JSON.stringify(additionalInfo, null, 2)}\`\`\``, inline: false }
        );
      }
      await this.webhook.send({ embeds: [embed] });
    } catch (webhookError) {
      console.log(colors.error(`${colors.symbols.cross} [WEBHOOK] Failed to send guild event log: ${webhookError.message}`));
    }
  }
  async logCommandUsage(commandName, user, guild, success = true) {
    const title = `Command ${success ? 'Success' : 'Failed'}`;
    const description = `**Command:** \`${commandName}\`\n**User:** \`${user.tag}\` (\`${user.id}\`)\n**Guild:** \`${guild.name}\` (\`${guild.id}\`)`;
    await this.logInfo(title, description, guild.id, { success });
  }
  async logVoiceEvent(eventType, guild, channel, user, additionalInfo = {}) {
    const title = `Voice ${eventType}`;
    const description = `**User:** \`${user?.tag || 'Unknown'}\` (\`${user?.id || 'Unknown'}\`)\n**Channel:** \`${channel?.name || 'Unknown'}\` (\`${channel?.id || 'Unknown'}\`)\n**Guild:** \`${guild?.name || 'Unknown'}\` (\`${guild?.id || 'Unknown'}\`)`;
    await this.logInfo(title, description, guild?.id, additionalInfo);
  }
  async logSystemEvent(eventType, description, additionalInfo = {}) {
    const title = `System ${eventType}`;
    await this.logInfo(title, description, null, additionalInfo);
  }
  async sendToLogChannel(client, title, description, thumbnail = null) {
    await this.logInfo(title, description, null, { thumbnail });
  }
}
export default WebhookLogger;
