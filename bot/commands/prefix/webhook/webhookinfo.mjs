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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Loading webhook info...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "webhookinfo",
  description: "Get detailed information about a webhook",
  category: "webhook",
  usage: "webhookinfo <webhook_url | webhook_id>",
  aliases: ["winfo", "webhookdetails"],
  examples: ["webhookinfo https://discord.com/api/webhooks/...", "webhookinfo 123456789"],
  cooldown: 3,

  async execute(message, args) {
    const client = message.client;

    if (!args[0]) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Missing Argument", "Please provide a webhook URL or ID!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const result = await this.fetchWebhookInfo(client, args[0]);
    await sleep(1000);
    
    if (!result.success) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Webhook Not Found", result.error)],
        allowedMentions: { repliedUser: false },
      });
    }

    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildWebhookInfoContainer(result)],
      allowedMentions: { repliedUser: false },
    });
  },

  async fetchWebhookInfo(client, webhookInput) {
    let webhookId = null;
    let webhookToken = null;

    const urlMatch = webhookInput.match(/discord\.com\/api\/webhooks\/(\d+)\/([^\/\s]+)/);
    if (urlMatch) {
      webhookId = urlMatch[1];
      webhookToken = urlMatch[2];
    } else if (/^\d+$/.test(webhookInput)) {
      webhookId = webhookInput;
    }

    if (!webhookId) {
      return { success: false, error: "Invalid webhook URL or ID!" };
    }

    let webhook;
    
    if (webhookToken) {
      webhook = await client.fetchWebhook(webhookId, webhookToken);
    } else {
      const allGuilds = Array.from(client.guilds.cache.values());
      
      if (client.tokenHandler?.tokenManager) {
        const tokenManager = client.tokenHandler.tokenManager;
        const availableClients = tokenManager.getAvailableClients();
        
        if (availableClients.length > 0) {
          const largestToken = availableClients.reduce((prev, current) => 
            current.guilds.cache.size > prev.guilds.cache.size ? current : prev
          );
          
          largestToken.guilds.cache.forEach(g => {
            if (!allGuilds.find(existing => existing.id === g.id)) {
              allGuilds.push(g);
            }
          });
        }
      }

      for (const searchGuild of allGuilds) {
        const webhooks = await searchGuild.fetchWebhooks().catch(() => null);
        if (webhooks) {
          webhook = webhooks.get(webhookId);
          if (webhook) break;
        }
      }
    }

    if (!webhook) {
      return { success: false, error: "Could not find that webhook!" };
    }

    const channel = webhook.channelId ? await client.channels.fetch(webhook.channelId).catch(() => null) : null;
    const guild = webhook.guildId ? client.guilds.cache.get(webhook.guildId) : null;

    return {
      success: true,
      webhook: {
        id: webhook.id,
        name: webhook.name,
        avatar: webhook.avatarURL?.({ size: 4096 }) || null,
        channelId: webhook.channelId,
        channelName: channel ? channel.name : 'Unknown',
        guildId: webhook.guildId,
        guildName: guild ? guild.name : 'Unknown',
        owner: webhook.owner ? {
          id: webhook.owner.id,
          username: webhook.owner.username,
          discriminator: webhook.owner.discriminator,
          avatar: webhook.owner.displayAvatarURL?.({ size: 4096 }) || null,
        } : null,
        url: webhook.url,
        token: webhook.token || null,
        createdAt: webhook.createdAt,
        type: webhook.type,
        applicationId: webhook.applicationId || null,
      }
    };
  },

  async buildWebhookInfoContainer(result) {
    const { webhook } = result;

    const buildBasicInfo = () => {
      const lines = [];
      
      lines.push(`> ${emoji.arrow} **Name:** \`${webhook.name}\``);
      lines.push(`> ${emoji.arrow} **ID:** \`${webhook.id}\``);
      lines.push(`> ${emoji.arrow} **Type:** \`${webhook.type === 1 ? 'Incoming' : 'Channel Follower'}\``);
      lines.push(`> ${emoji.arrow} **Created:** <t:${Math.floor(webhook.createdAt.getTime() / 1000)}:R>`);
      lines.push(`> ${emoji.arrow} **Avatar:** ${webhook.avatar ? 'Yes ✓' : 'None'}`);
      
      if (webhook.applicationId) {
        lines.push(`> ${emoji.arrow} **Application ID:** \`${webhook.applicationId}\``);
      }
      
      if (webhook.token) {
        lines.push(`> ${emoji.arrow} **Has Token:** Yes ✓`);
      }
      
      return `## ${emoji.clouds} **__Basic Information__**\n\n` + lines.join('\n');
    };

    const buildLocationInfo = () =>
      `## ${emoji.clouds} **__Location Information__**\n\n` +
      `> ${emoji.arrow} **Server:** \`${webhook.guildName}\`\n` +
      `> ${emoji.arrow} **Server ID:** \`${webhook.guildId}\`\n` +
      `> ${emoji.arrow} **Channel:** \`#${webhook.channelName}\`\n` +
      `> ${emoji.arrow} **Channel ID:** \`${webhook.channelId}\``;

    const buildOwnerInfo = () => {
      if (!webhook.owner) {
        return `## ${emoji.clouds} **__Owner Information__**\n\n> ${emoji.arrow} **Owner:** Unknown`;
      }
      
      return `## ${emoji.clouds} **__Owner Information__**\n\n` +
        `> ${emoji.arrow} **Username:** \`${webhook.owner.username}#${webhook.owner.discriminator}\`\n` +
        `> ${emoji.arrow} **User ID:** \`${webhook.owner.id}\``;
    };

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __Webhook${emoji.title} Information__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: webhook.name 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBasicInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(webhook.avatar || image.thumbnail)
              .setDescription(`${webhook.name} Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildOwnerInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(webhook.owner?.avatar || webhook.avatar || image.thumbnail)
              .setDescription(webhook.owner ? `${webhook.owner.username}'s Avatar` : 'Webhook Icon')
          )
      )
      .addSeparatorComponents(new SeparatorBuilder());
    
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${webhook.name}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m#${webhook.channelName}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${webhook.guildName}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    if (webhook.owner) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `\`\`\`ansi\n\u001b[2;45m${webhook.owner.username}\u001b[0m\n\`\`\``
      ));
      container.addSeparatorComponents(new SeparatorBuilder());
    }

    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Webhook Info Complete' })
    );

    return container;
  }
};
