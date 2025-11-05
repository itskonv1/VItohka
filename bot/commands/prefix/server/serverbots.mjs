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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server bots...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "serverbots",
  description: "List all bots in the server with basic information",
  category: "server",
  usage: "serverbots",
  aliases: ["bots", "botlist", "serverbotlist"],
  examples: ["serverbots"],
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

    const botData = await this.analyzeServerBots(message.guild);
    await sleep(1000);
    
    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildBotsContainer(botData, message.guild)],
      allowedMentions: { repliedUser: false },
    });
  },

  async analyzeServerBots(guild) {
    

    const members = guild.members.cache;
    const bots = members.filter(member => member.user.bot);
    
    const botList = bots.map(bot => ({
      id: bot.id,
      user: bot.user,
      username: bot.user.username,
      displayName: bot.displayName,
      tag: bot.user.tag,
      avatar: bot.user.displayAvatarURL({ dynamic: true, size: 4096 }),
      created: bot.user.createdAt,
      joined: bot.joinedAt,
      roles: bot.roles.cache.filter(role => role.id !== guild.id),
      permissions: bot.permissions.toArray(),
      status: bot.presence?.status || 'offline',
      activities: bot.presence?.activities || []
    }));

    const basic = {
      totalBots: bots.size,
      onlineBots: bots.filter(bot => bot.presence?.status === 'online' || bot.presence?.status === 'idle' || bot.presence?.status === 'dnd').size,
      offlineBots: bots.filter(bot => !bot.presence || bot.presence?.status === 'offline').size,
      verifiedBots: bots.filter(bot => bot.user.verified).size,
      systemBots: bots.filter(bot => bot.user.system).size,
      botRoles: [...new Set(bots.flatMap(bot => bot.roles.cache.filter(role => role.id !== guild.id).map(role => role.name)))],
      totalRoles: [...new Set(bots.flatMap(bot => bot.roles.cache.filter(role => role.id !== guild.id).map(role => role.name)))].length
    };

    return {
      basic,
      botList
    };
  },

  async buildBotsContainer(botData, guild) {
    const { basic, botList } = botData;

    const buildBasicInfo = () =>
      `## ${emoji.clouds} **__Bot Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Bots:** \`${basic.totalBots}\`\n` +
      `> ${emoji.arrow} **Online:** \`${basic.onlineBots}\`\n` +
      `> ${emoji.arrow} **Offline:** \`${basic.offlineBots}\`\n` +
      `> ${emoji.arrow} **Verified:** \`${basic.verifiedBots}\`\n` +
      `> ${emoji.arrow} **System:** \`${basic.systemBots}\``;

    const buildBotList = () => {
      if (botList.length === 0) {
        return `# ${emoji.clouds} **__No Bots Found__**\n\n> ${emoji.arrow} This server has no bots.`;
      }

      return `# ${emoji.clouds} **__${botList.length} Bots__**\n\n` +
        botList.map((bot) => 
          `> ${emoji.dot} ${bot.user}`
        ).join('\n');
    };

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Server Bots Analysis__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: image.main }, title: guild.name }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBasicInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBotList()))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Bot Analysis Complete' })
      );
  }
};
