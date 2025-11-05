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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server data...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("Basic server information"),
  category: "server",
  cooldown: 3,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const serverData = await this.analyzeServerData(interaction.guild);
    await sleep(1000);
    
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildServerContainer(serverData, interaction.guild)],
      allowedMentions: { repliedUser: false }
    });
  },

  async analyzeServerData(guild) {
    await guild.fetch().catch(() => null);
    
    const owner = await guild.fetchOwner().catch(() => null);
    
    const basic = {
      id: guild.id,
      name: guild.name,
      description: guild.description,
      owner: owner,
      createdTimestamp: guild.createdTimestamp,
      joinedTimestamp: guild.joinedTimestamp,
      icon: guild.iconURL({ dynamic: true, size: 4096 }),
      banner: guild.bannerURL({ dynamic: true, size: 4096 }),
      splash: guild.splashURL({ dynamic: true, size: 4096 }),
      discoverySplash: guild.discoverySplashURL({ dynamic: true, size: 4096 })
    };

    const stats = {
      memberCount: guild.memberCount,
      channelCount: guild.channels.cache.size,
      roleCount: guild.roles.cache.size,
      emojiCount: guild.emojis.cache.size,
      stickerCount: guild.stickers.cache.size,
      boostLevel: guild.premiumTier,
      boostCount: guild.premiumSubscriptionCount
    };

    return {
      basic,
      stats
    };
  },

  async buildServerContainer(serverData, guild) {
    const { basic, stats } = serverData;

    const buildBasicInfo = () =>
      `## ${emoji.clouds} **__Server Overview__**\n\n` +
      `> ${emoji.arrow} **ID:** \`${basic.id}\`\n` +
      `> ${emoji.arrow} **Created:** <t:${Math.floor(basic.createdTimestamp / 1000)}:F>\n` +
      `> ${emoji.arrow} **Owner:** ${basic.owner || 'Unknown'}\n` +
       `\`\`\`ansi\n` +
      `\u001b[45m${basic.name}\u001b[0m\n` +
      `\`\`\`\n` +
      `\`\`\`ansi\n` +
      `\u001b[45m${basic.description || 'None'}\u001b[0m\n` +
      `\`\`\`\n`;

    const buildStats = () =>
      `## ${emoji.clouds} **__Basic Statistics__**\n\n` +
      `> ${emoji.arrow} **Members:** \`${stats.memberCount}\`\n` +
      `> ${emoji.arrow} **Channels:** \`${stats.channelCount}\`\n` +
      `> ${emoji.arrow} **Roles:** \`${stats.roleCount}\`\n` +
      `> ${emoji.arrow} **Emojis:** \`${stats.emojiCount}\`\n` +
      `> ${emoji.arrow} **Stickers:** \`${stats.stickerCount}\`\n` +
      `> ${emoji.arrow} **Boost Level:** \`${stats.boostLevel}\` (${stats.boostCount} boosts)`;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Server Information__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.main }, title: basic.name }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.icon || image.thumbnail)
              .setDescription(`${basic.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBasicInfo()))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Server Analysis Complete' })
      );
  }
};
