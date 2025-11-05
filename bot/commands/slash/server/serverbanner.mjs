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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Loading server banner...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("serverbanner")
    .setDescription("Display server banner"),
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

    const bannerData = await this.analyzeServerBanner(interaction.guild);
    await sleep(1000);
    
    if (!bannerData.basic.hasBanner) {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Banner", "This server has no banner set")],
        allowedMentions: { repliedUser: false }
      });
    }
    
    return interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildBannerContainer(bannerData, interaction.guild)],
      allowedMentions: { repliedUser: false }
    });
  },

  async analyzeServerBanner(guild) {
    

    const banner = guild.bannerURL({ dynamic: true, size: 4096 });
    
    const basic = {
      hasBanner: !!banner,
      bannerURL: banner,
      animated: banner?.includes('.gif'),
      serverName: guild.name,
      serverID: guild.id
    };

    return { basic };
  },

  async buildBannerContainer(bannerData, guild) {
    const { basic } = bannerData;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: basic.bannerURL || image.thumbnail }, 
        title: basic.hasBanner ? `${basic.serverName}'s Banner` : 'No Banner'
      }));
  }
};

