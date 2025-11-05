import { EmbedBuilder } from "discord.js";
import { color, image } from '../../helpers/theme.mjs';
import config from '../../config/config.mjs';

export default class GuildLogger {
  constructor(client) {
    this.client = client;
  }

  async logGuildJoin(guild) {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle('Guild Join Log')
      .setDescription(`**${guild.name}** has been added to the bot`)
      .setThumbnail(image.thumbnail)
      .setImage(image.main)
      .addFields(
        { 
          name: '**__Server Information__**', 
          value: `**Name:** \`${guild.name}\`\n**ID:** \`${guild.id}\`\n**Owner:** <@${guild.ownerId}>`, 
          inline: false 
        },
        { 
          name: '**__Statistics__**', 
          value: `**Members:** \`${guild.memberCount}\`\n**Channels:** \`${guild.channels.cache.size}\`\n**Roles:** \`${guild.roles.cache.size}\``, 
          inline: false 
        },
        { 
          name: '**__Features__**', 
          value: `**Emojis:** \`${guild.emojis.cache.size}\`\n**Boost Level:** \`${guild.premiumTier}\`\n**Boosts:** \`${guild.premiumSubscriptionCount || 0}\``, 
          inline: false 
        },
        { 
          name: '**__Bot Status__**', 
          value: `**Total Guilds:** \`${this.client.guilds.cache.size}\`\n**Joined:** <t:${Math.floor(Date.now() / 1000)}:R>\n**Created:** <t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, 
          inline: false 
        }
      )
      .setFooter({ text: `Bot is now in ${this.client.guilds.cache.size} servers`, iconURL: this.client.user.displayAvatarURL() })
      .setTimestamp();

    await this.sendToWebhook(embed);
  }

  async logGuildLeave(guild) {
    const embed = new EmbedBuilder()
      .setColor('#FF0000')
      .setTitle('Guild Leave Log')
      .setDescription(`**${guild.name}** removed the bot`)
      .addFields(
        { name: 'Server ID', value: `\`${guild.id}\``, inline: true },
        { name: 'Remaining Guilds', value: `\`${this.client.guilds.cache.size}\``, inline: true }
      )
      .setTimestamp();

    await this.sendToWebhook(embed);
  }

  async sendToWebhook(embed) {
    if (!config.webhook?.url) return;

    try {
      const webhookId = config.webhook.url.split('/').slice(-2)[0];
      const webhookToken = config.webhook.url.split('/').slice(-1)[0];
      
      if (webhookId && webhookToken) {
        const webhook = await this.client.fetchWebhook(webhookId, webhookToken);
        await webhook.send({ embeds: [embed] });
      }
    } catch (error) {
      console.error('Failed to send webhook log:', error);
    }
  }
}

