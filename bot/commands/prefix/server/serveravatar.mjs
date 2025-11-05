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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Loading server avatar...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "serveravatar",
  description: "Display server avatar",
  category: "server",
  usage: "serveravatar",
  aliases: ["savatar", "servericon", "sicon"],
  examples: ["serveravatar"],
  cooldown: 3,

  async execute(message, args) {
    if (!message.guild) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const avatarData = await this.analyzeServerAvatar(message.guild);
    await sleep(1000);
    
    if (!avatarData.basic.hasAvatar) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Avatar", "This server has no avatar set")],
        allowedMentions: { repliedUser: false },
      });
    }
    
    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildAvatarContainer(avatarData, message.guild)],
      allowedMentions: { repliedUser: false },
    });
  },

  async analyzeServerAvatar(guild) {
    

    const avatar = guild.iconURL({ dynamic: true, size: 4096 });
    
    const basic = {
      hasAvatar: !!avatar,
      avatarURL: avatar,
      animated: avatar?.includes('.gif'),
      serverName: guild.name,
      serverID: guild.id
    };

    return { basic };
  },

  async buildAvatarContainer(avatarData, guild) {
    const { basic } = avatarData;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: basic.avatarURL || image.thumbnail }, 
        title: basic.hasAvatar ? `${basic.serverName}'s Avatar` : 'No Avatar'
      }));
  }
};
