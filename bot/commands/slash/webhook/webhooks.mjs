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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Loading webhooks...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("webhooks")
    .setDescription("List all webhooks in a channel or server")
    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("Channel to list webhooks for (optional)")
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName("server_id")
        .setDescription("Server ID to check (optional)")
        .setRequired(false)
    ),
  category: "webhook",
  cooldown: 3,
  async execute(interaction) {
    const client = interaction.client;
    let targetGuild = interaction.guild;
    let targetChannel = interaction.options.getChannel("channel");
    const serverId = interaction.options.getString("server_id");

    if (serverId && /^\d+$/.test(serverId)) {
      targetGuild = client.guilds.cache.get(serverId);
      
      if (!targetGuild && client.tokenHandler?.tokenManager) {
        const tokenManager = client.tokenHandler.tokenManager;
        const availableClients = tokenManager.getAvailableClients();
        const largestToken = availableClients.reduce((prev, current) => 
          current.guilds.cache.size > prev.guilds.cache.size ? current : prev
        );
        
        if (largestToken) {
          targetGuild = largestToken.guilds.cache.get(serverId);
        }
      }
      
      if (!targetGuild) {
        return await interaction.reply({
          flags: MessageFlags.IsComponentsV2,
          components: [createErrorContainer("Server Not Found", "Could not find that server!")],
          allowedMentions: { repliedUser: false },
        });
      }
    }

    if (!targetGuild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server or provide a server ID!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const webhookData = await this.fetchWebhooks(targetGuild, targetChannel);
    await sleep(1000);
    
    if (!webhookData.success) {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Fetch Failed", webhookData.error)],
        allowedMentions: { repliedUser: false }
      });
    }

    const container = await this.buildWebhooksContainer(webhookData, targetGuild, targetChannel);
    
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });

    let currentPage = 0;

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();
      
      if (interaction.customId === 'next_page') {
        currentPage++;
        const newContainer = this.buildWebhookListContainer(webhookData, targetGuild, targetChannel, currentPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [newContainer]
        });
      }
      
      if (interaction.customId === 'prev_page') {
        currentPage--;
        const newContainer = this.buildWebhookListContainer(webhookData, targetGuild, targetChannel, currentPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [newContainer]
        });
      }

      if (interaction.customId === 'back_to_main') {
        currentPage = 0;
        const mainContainer = await this.buildWebhooksContainer(webhookData, targetGuild, targetChannel);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [mainContainer]
        });
      }

      if (interaction.customId === 'view_list') {
        currentPage = 0;
        const listContainer = this.buildWebhookListContainer(webhookData, targetGuild, targetChannel, currentPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [listContainer]
        });
      }
    });

    collector.on('end', () => {});
  },

  async fetchWebhooks(guild, channel) {
    let webhooks;
    
    if (channel) {
      webhooks = await channel.fetchWebhooks().catch(() => new Map());
    } else {
      webhooks = await guild.fetchWebhooks().catch(() => new Map());
    }

      const webhookList = Array.from(webhooks.values()).map(webhook => ({
        id: webhook.id,
        name: webhook.name,
        avatar: webhook.avatarURL?.({ size: 4096 }) || null,
        channelId: webhook.channelId,
        owner: webhook.owner ? `${webhook.owner.username}` : 'Unknown',
        url: webhook.url,
        createdAt: webhook.createdAt,
      }));

      const stats = {
        total: webhookList.length,
        withAvatar: webhookList.filter(w => w.avatar).length,
        withoutAvatar: webhookList.filter(w => !w.avatar).length,
      };

    return {
      success: true,
      webhooks: webhookList,
      stats,
      isChannel: !!channel,
    };
  },

  async buildWebhooksContainer(webhookData, guild, channel) {
    const { webhooks, stats, isChannel } = webhookData;

    const buildStats = () =>
      `## ${emoji.clouds} **__Webhook Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Webhooks:** \`${stats.total}\`\n` +
      `> ${emoji.arrow} **With Avatar:** \`${stats.withAvatar}\`\n` +
      `> ${emoji.arrow} **Without Avatar:** \`${stats.withoutAvatar}\`\n` +
      `> ${emoji.arrow} **Scope:** ${isChannel ? `<#${channel.id}>` : 'Entire Server'}`;

    const buildTopWebhooks = () => {
      if (webhooks.length === 0) {
        return `## ${emoji.clouds} **__No Webhooks Found__**\n\n> ${emoji.arrow} This ${isChannel ? 'channel' : 'server'} has no webhooks.`;
      }
      
      const topWebhooks = webhooks.slice(0, 10);
      return `## ${emoji.clouds} **__Top ${topWebhooks.length} Webhooks__**\n\n` +
        topWebhooks.map((webhook, index) => 
          `> ${emoji.dot} **${index + 1}.** ${webhook.name} - <#${webhook.channelId}>`
        ).join('\n') +
        (webhooks.length > 10 ? `\n\n> ${emoji.arrow} *And ${webhooks.length - 10} more webhooks...*` : '');
    };

    const viewListButton = new ButtonBuilder()
      .setCustomId('view_list')
      .setLabel(`View All ${stats.total} Webhooks`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(stats.total === 0);

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Webhooks Overview__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: guild.name 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildTopWebhooks()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *wanna see all webhooks?*`))
          .setButtonAccessory(viewListButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Webhooks Overview' })
      );
  },

  buildWebhookListContainer(webhookData, guild, channel, page = 0) {
    const { webhooks, stats, isChannel } = webhookData;
    const webhooksPerPage = 5;
    const totalPages = Math.ceil(webhooks.length / webhooksPerPage);
    const start = page * webhooksPerPage;
    const end = start + webhooksPerPage;
    const currentWebhooks = webhooks.slice(start, end);

    const mainButton = new ButtonBuilder()
      .setCustomId('back_to_main')
      .setLabel('Main')
      .setStyle(ButtonStyle.Secondary);

    const prevButton = new ButtonBuilder()
      .setCustomId('prev_page')
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0);

    const nextButton = new ButtonBuilder()
      .setCustomId('next_page')
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1);

    const buttonRow = new ActionRowBuilder().addComponents(prevButton, mainButton, nextButton);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} All Webhooks__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${guild.name} - Webhooks` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Webhook List Summary__**\n\n` +
            `> ${emoji.arrow} **Total Webhooks:** \`${stats.total}\`\n` +
            `> ${emoji.arrow} **Page:** \`${page + 1}\` / \`${totalPages}\`\n` +
            `> ${emoji.arrow} **Showing:** \`${start + 1}\` - \`${Math.min(end, webhooks.length)}\``
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder());

    currentWebhooks.forEach((webhook, index) => {
      const ansiContent = `\`\`\`ansi\n\u001b[2;45m${webhook.name}\u001b[0m\n\`\`\``;
      
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `> ${emoji.arrow} **Owner:** \`${webhook.owner}\`\n> ${emoji.arrow} **Channel:** <#${webhook.channelId}>\n> ${emoji.arrow} **ID:** \`${webhook.id}\`\n${ansiContent}`
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(webhook.avatar || image.thumbnail)
              .setDescription(`${webhook.name} Icon`)
          )
      );
      
      if (index < currentWebhooks.length - 1) {
        container.addSeparatorComponents(new SeparatorBuilder());
      }
    });

    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Webhook List' })
      );

    return container;
  }
};


