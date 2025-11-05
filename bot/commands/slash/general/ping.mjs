import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  MediaGalleryBuilder,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

export default {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Show Tohka's performance and connection status"),
  category: "general",
  cooldown: 5,
  async execute(interaction) {
    const { client } = interaction;
    const sent = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [
        new ContainerBuilder()
        .setAccentColor(color)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Tohka is analyzing connection...__**`
            )
          ),
      ],
      allowedMentions: { repliedUser: false },
    });
    const response = await sent.fetch();
    const latency = Math.max(response.createdTimestamp - interaction.createdTimestamp, 1);
    const apiLatency = Math.round(client.ws.ping);
    const uptime = formatUptime(client.uptime);
    const helpImage = image.main;
    const thumbnailImage = image.thumbnail;
    const themeImage = new MediaGalleryBuilder().addItems([
      {
        media: { url: helpImage },
        title: `${emoji.title} Tohka Performance`,
        subtitle: "Advanced Discord Checkbot",
      },
    ]);
    const container = buildPingContainer(client, latency, apiLatency, uptime, themeImage, thumbnailImage);
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false },
    });
    const collector = response.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });
    collector.on("collect", async (interaction) => {
      if (interaction.isButton() && interaction.customId === "ping_refresh") {
        const refreshStart = Date.now();
        const newApiLatency = Math.round(client.ws.ping);
        const newUptime = formatUptime(client.uptime);
        const processingTime = Date.now() - refreshStart;
        const newLatency = Math.max(processingTime, 1);
        const refreshContainer = buildPingContainer(client, newLatency, newApiLatency, newUptime, themeImage, thumbnailImage);
        await interaction.update({
          flags: MessageFlags.IsComponentsV2,
          components: [refreshContainer],
          allowedMentions: { repliedUser: false },
        });
      }
    });
  },
};
function buildPingContainer(client, latency, apiLatency, uptime, themeImage, thumbnailImage) {
  return new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# __${emoji.title} Tohka Performance__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Performance Metrics__**\n` +
              `> ${emoji.arrow} **Response Speed:** \`${latency}ms\`\n` +
              `> ${emoji.arrow} **Discord API:** \`${apiLatency}ms\`\n` +
              `> ${emoji.arrow} **Uptime:** \`${uptime}\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
        )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.tohka} **__Tohka's Status__**\n\n` +
          `\`\`\`ansi\n` +
          `${getTsStatus(latency, apiLatency, uptime)}\n` +
          `\`\`\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `> ${emoji.tohkacomment} *Tohka is ready to serve*`
          )
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setLabel("Refresh")
            .setStyle(ButtonStyle.Secondary)
            .setCustomId("ping_refresh")
        )
    );
}
function getTsStatus(latency, apiLatency, uptime) {
  return [
    `\u001b[45mStatus\u001b[0m`,
    `\u001b[45mStatus     = "${apiLatency < 200 ? 'Optimal' : apiLatency < 400 ? 'Stable' : 'Slow'}";\u001b[0m`,
    `\u001b[45mLatency    = ${apiLatency}ms;\u001b[0m`,
    ``,
    `\u001b[45mPerformance\u001b[0m`,
    `\u001b[45mStatus     = "${latency < 100 ? 'Peak Performance' : latency < 200 ? 'Good Response' : 'Needs Attention'}";\u001b[0m`,
    `\u001b[45mLatency    = ${latency}ms;\u001b[0m`,
    `\u001b[45mUptime     = "${uptime}";\u001b[0m`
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
