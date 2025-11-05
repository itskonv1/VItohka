import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  PermissionFlagsBits,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Stealing webhook...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("stealwebhook")
    .setDescription("Steal a webhook from another channel (name, avatar, channel)")
    .addStringOption(option =>
      option
        .setName("webhook")
        .setDescription("Webhook URL or ID to steal")
        .setRequired(true)
    )
    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("Channel to create the webhook in (optional)")
        .setRequired(false)
    ),
  category: "webhook",
  cooldown: 5,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageWebhooks)) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Permission", "You need Manage Webhooks permission!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const webhookInput = interaction.options.getString("webhook");
    const targetChannel = interaction.options.getChannel("channel") || interaction.channel;

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const result = await this.findWebhook(interaction, webhookInput, targetChannel);
    await sleep(1000);
    
    if (!result.success) {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Webhook Not Found", result.error)],
        allowedMentions: { repliedUser: false }
      });
    }

    const previewContainer = await this.buildPreviewContainer(result, interaction.guild);
    
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [previewContainer],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();
      
      if (interaction.customId === 'create_webhook') {
        const createResult = await this.createWebhook(result, interaction.guild, interaction.user);
        
        if (!createResult.success) {
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [createErrorContainer("Creation Failed", createResult.error)]
          });
          return;
        }
        
        const successContainer = await this.buildSuccessContainer(createResult, interaction.guild);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [successContainer]
        });
      }
    });

    collector.on('end', () => {});
  },

  async findWebhook(interaction, webhookInput, targetChannel) {
    const client = interaction.client;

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
      const allGuilds = [interaction.guild];
      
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

      return {
        success: true,
        targetChannel,
        sourceWebhook: {
          id: webhook.id,
          name: webhook.name,
          avatar: webhook.avatarURL?.({ size: 4096 }) || null,
          channelId: webhook.channelId,
          guildId: webhook.guildId,
          url: webhook.url,
          owner: webhook.owner ? `${webhook.owner.username}` : 'Unknown',
        }
      };
  },

  async createWebhook(result, targetGuild, author) {
    const { sourceWebhook, targetChannel } = result;
    
    const newWebhook = await targetChannel.createWebhook({
      name: sourceWebhook.name,
      avatar: sourceWebhook.avatar,
      reason: `Webhook stolen by ${author.tag}`
    }).catch(error => ({ success: false, error: `Failed to create webhook: ${error.message}` }));

    if (newWebhook.success === false) return newWebhook;

    return {
      success: true,
      sourceWebhook: result.sourceWebhook,
      newWebhook: {
        id: newWebhook.id,
        name: newWebhook.name,
        avatar: newWebhook.avatarURL?.({ size: 4096 }) || null,
        channelId: newWebhook.channelId,
        url: newWebhook.url,
      }
    };
  },

  async buildPreviewContainer(result, guild) {
    const { sourceWebhook, targetChannel } = result;

    const buildWebhookInfo = () =>
      `## ${emoji.clouds} **__Webhook Information__**\n\n` +
      `> ${emoji.arrow} **Name:** \`${sourceWebhook.name}\`\n` +
      `> ${emoji.arrow} **Owner:** \`${sourceWebhook.owner}\`\n` +
      `> ${emoji.arrow} **Channel ID:** \`${sourceWebhook.channelId}\`\n` +
      `> ${emoji.arrow} **Avatar:** ${sourceWebhook.avatar ? 'Yes ✓' : 'None'}\n` +
      `> ${emoji.arrow} **Target:** <#${targetChannel.id}>`;

    const createButton = new ButtonBuilder()
      .setCustomId('create_webhook')
      .setLabel('Create Webhook')
      .setStyle(ButtonStyle.Secondary);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Webhook Preview__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${sourceWebhook.name} - Preview` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildWebhookInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(sourceWebhook.avatar || image.thumbnail)
              .setDescription(`${sourceWebhook.name} Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${sourceWebhook.name}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${sourceWebhook.owner}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m#${targetChannel.name}\u001b[0m\n\`\`\``
    ));

    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *ready to steal this webhook?*`))
          .setButtonAccessory(createButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Webhook Preview' })
      );

    return container;
  },

  async buildSuccessContainer(result, guild) {
    const { sourceWebhook, newWebhook } = result;

    const buildSourceInfo = () => {
      const ansiContent = `\`\`\`ansi\n\u001b[2;45m${sourceWebhook.name}\u001b[0m\n\`\`\``;
      
      return `## ${emoji.clouds} **__Source Webhook__**\n\n${ansiContent}`;
    };

    const buildNewWebhookInfo = () => {
      const ansiContent = `\`\`\`ansi\n\u001b[2;45m${newWebhook.name}\u001b[0m\n\`\`\``;
      
      return `## ${emoji.clouds} **__New Webhook Created__**\n` +
        `> ${emoji.arrow} **Name:** \`${newWebhook.name}\`\n` +
        `> ${emoji.arrow} **Webhook ID:** \`${newWebhook.id}\`\n` +
        `> ${emoji.arrow} **Channel:** <#${newWebhook.channelId}>`;
    };

    const buildStats = () =>
      `## ${emoji.clouds} **__Steal Summary__**\n\n` +
      `> ${emoji.arrow} **Copied:** Name, Avatar\n` +
      `> ${emoji.arrow} **Avatar:** ${sourceWebhook.avatar ? 'Copied ✓' : 'None'}\n` +
      `> ${emoji.arrow} **Status:** Successfully created!`;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Webhook Stolen Successfully!__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${newWebhook.name} - Stolen` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(newWebhook.avatar || sourceWebhook.avatar || image.thumbnail)
              .setDescription(`${newWebhook.name} Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildSourceInfo()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildNewWebhookInfo()))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Webhook Steal Complete' })
      );
  }
};


