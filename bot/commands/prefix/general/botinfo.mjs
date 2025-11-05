import {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  MediaGalleryBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";
export default {
  name: "botinfo",
  description: "Show comprehensive information about tohka",
  aliases: ["info", "bot", "about"],
  category: "general",
  cooldown: 10,
  async execute( message, args) {
    const { guild, client } = message;
    const sent = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [
        new ContainerBuilder()
          .setAccentColor(color)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${emoji.clouds} **Tohka is gathering system information...**`
            )
          ),
      ],
      allowedMentions: { repliedUser:false },
    });
    const uptime = Date.now() - client.readyTimestamp;
    const memoryUsage = process.memoryUsage();
    const totalGuilds = client.guilds.cache.size;
    const totalUsers = client.users.cache.size;
    const totalChannels = client.channels.cache.size;
    const totalCommands = client.commandHandler?.prefixCommands?.size || 0;
    const totalSlashCommands = client.commandHandler?.slashCommands?.size || 0;
    const nodeVersion = process.version;
    const platform = process.platform;
    const arch = process.arch;
    const pid = process.pid;
    const uptimeString = formatUptime(uptime);
    const helpImage = image.main;
    const thumbnailImage = image.thumbnail;
    const themeImage = new MediaGalleryBuilder().addItems([
      {
        media: { url: helpImage },
        title: `${emoji.title} Tohka System Information`,
        subtitle: "Advanced Discord Checkbot",
      },
    ]);
    const container = buildBotInfoContainer(client, {
      uptimeString,
      memoryUsage,
      totalGuilds,
      totalUsers,
      totalChannels,
      totalCommands,
      totalSlashCommands,
      nodeVersion,
      platform,
      arch,
      pid,
      themeImage,
      thumbnailImage
    });
    await sent.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser:false },
    });
  },
};
function buildBotInfoContainer(client, data) {
  const {
    uptimeString,
    memoryUsage,
    totalGuilds,
    totalUsers,
    totalChannels,
    totalCommands,
    totalSlashCommands,
    nodeVersion,
    platform,
    arch,
    pid,
    themeImage,
    thumbnailImage
  } = data;
  return new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# __${emoji.title} Tohka Information__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__System Statistics__**\n` +
              `> ${emoji.arrow} **Servers:** \`${totalGuilds}\`\n` +
              `> ${emoji.arrow} **Users:** \`${totalUsers}\`\n` +
              `> ${emoji.arrow} **Channels:** \`${totalChannels}\`\n` +
              `> ${emoji.arrow} **Commands:** \`${totalCommands + totalSlashCommands}\`\n` +
              `> ${emoji.arrow} **Uptime:** \`${uptimeString}\`\n` +
              `> ${emoji.arrow} **Memory:** \`${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
        )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__System Details__**\n\n` +
          `\`\`\`ansi\n` +
          `${getSystemDetails(client.ws.ping, nodeVersion, platform, arch, pid)}\n` +
          `\`\`\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Tohka's Capabilities__**\n` +
          `> ${emoji.dot} **Guild Information Fetching**\n` +
          `> ${emoji.dot} **User Information Display**\n` +
          `> ${emoji.dot} **Server Statistics Analysis**\n` +
          `> ${emoji.dot} **Performance Monitoring**\n` +
          `> ${emoji.dot} **Interactive Components**\n` +
          `> ${emoji.dot} **Real-time Data Processing**\n` +
          `> ${emoji.dot} **Presence Tracking**`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Invite Bot")
          .setStyle(ButtonStyle.Link)
          .setURL(
            "https://discord.com/api/oauth2/authorize?client_id=" +
              client.user.id +
              "&permissions=8&scope=bot%20applications.commands"
          ),
        new ButtonBuilder()
          .setLabel("Support Server")
          .setStyle(ButtonStyle.Link)
          .setURL("https://discord.gg/746Xm6XV")
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `> ${emoji.tohka} *Tohka is ready to serve ${totalGuilds} servers and ${totalUsers} users*`
      )
    );
}
function getSystemDetails(ping, nodeVersion, platform, arch, pid) {
  return [
    `\u001b[45mSystem Information\u001b[0m`,
    `\u001b[45mPing        = ${ping}ms;\u001b[0m`,
    `\u001b[45mNode.js     = "${nodeVersion}";\u001b[0m`,
    `\u001b[45mPlatform    = "${platform} ${arch}";\u001b[0m`
  ].join('\n');
}
function formatUptime(uptime) {
  const days = Math.floor(uptime / 86400000);
  const hours = Math.floor((uptime % 86400000) / 3600000);
  const minutes = Math.floor((uptime % 3600000) / 60000);
  const seconds = Math.floor((uptime % 60000) / 1000);
  if (days > 0) return `${days}d ${hours}h ${minutes}m ${seconds}s`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
