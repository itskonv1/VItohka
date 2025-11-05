import {
  ContainerBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  TextDisplayBuilder,
  SeparatorBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  ActionRowBuilder,
  MessageFlags,
  MediaGalleryBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import colors from "../../../core/logger/Logger.mjs";
import { emoji, image, color } from "../../../helpers/theme.mjs";

export default {
  name: "guilds",
  description: "View and manage bot guilds",
  category: "dev",
  devOnly: true,
  aliases: ["servers", "guildlist"],
  usage: "guilds",
  examples: ["guilds"],
  cooldown: 10,
  async execute(message, args, client) {
    const devIds = Array.isArray(client.config?.bot?.devIds) ? client.config.bot.devIds : [];
    if (devIds.length === 0 || !devIds.includes(message.author.id)) {
      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${emoji.title} __Developer Only Command__`)
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${emoji.no} This command is restricted to the bot developer.\n` +
            `${emoji.arrow} Developer${devIds.length > 1 ? 's' : ''}: ${devIds.length > 0 ? devIds.map(id => `<@${id}>`).join(' • ') : '\`Not set in config\`'}`
          )
        );
      return message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [container],
        allowedMentions: { repliedUser:false },
      });
    }
    const guilds = client.guilds.cache;
      const totalGuilds = guilds.size;
      const totalMembers = guilds.reduce(
        (acc, guild) => acc + guild.memberCount,
        0
      );
      const totalChannels = guilds.reduce(
        (acc, guild) => acc + guild.channels.cache.size,
        0
      );
      const guildStats = {
        large: guilds.filter((g) => g.memberCount > 1000).size,
        medium: guilds.filter(
          (g) => g.memberCount > 100 && g.memberCount <= 1000
        ).size,
        small: guilds.filter((g) => g.memberCount <= 100).size,
        verified: guilds.filter((g) => g.verified).size,
        partnered: guilds.filter((g) => g.partnered).size,
        boosted: guilds.filter((g) => g.premiumSubscriptionCount > 0).size,
      };
      const topGuilds = guilds
        .sort((a, b) => b.memberCount - a.memberCount)
        .first(5)
        .map(
          (guild) =>
            `${emoji.dot} **${guild.name}** - \`${guild.memberCount} members\``
        )
        .join("\n");
      const mediaGallery = new MediaGalleryBuilder().addItems([
        {
          media: {
            url: image.main || image.thumbnail,
            altText: "Tohka Guild Management",
          },
          title: "Tohka Guild Management",
          subtitle: `${totalGuilds} guilds • ${totalMembers.toLocaleString()} members`,
        },
      ]);
      const guildSelect = new StringSelectMenuBuilder()
        .setCustomId("guild_select")
        .setPlaceholder("Select a guild to view details")
        .addOptions(
          guilds.map((guild) => {
            return new StringSelectMenuOptionBuilder()
              .setLabel(
                guild.name.length > 25
                  ? guild.name.substring(0, 22) + "..."
                  : guild.name
              )
              .setDescription(
                `${guild.memberCount} members • ${guild.channels.cache.size} channels`
              )
              .setValue(guild.id);
          })
        );
      const actionRow = new ActionRowBuilder().addComponents(guildSelect);
      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${emoji.title} __Tohka Guild Management__`)
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(mediaGallery)
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Guild Statistics__**\n` +
              `> ${emoji.arrow} **Total Guilds:** \`${totalGuilds}\`\n` +
              `> ${emoji.arrow} **Total Members:** \`${totalMembers.toLocaleString()}\`\n` +
              `> ${emoji.arrow} **Total Channels:** \`${totalChannels.toLocaleString()}\`\n` +
              `> ${emoji.arrow} **Average Members:** \`${Math.round(totalMembers / totalGuilds)}\``
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Guild Categories__**\n` +
              `> ${emoji.arrow} **Large Guilds (>1K):** \`${guildStats.large}\`\n` +
              `> ${emoji.arrow} **Medium Guilds (100-1K):** \`${guildStats.medium}\`\n` +
              `> ${emoji.arrow} **Small Guilds (<100):** \`${guildStats.small}\`\n` +
              `> ${emoji.arrow} **Verified Guilds:** \`${guildStats.verified}\`\n` +
              `> ${emoji.arrow} **Partnered Guilds:** \`${guildStats.partnered}\`\n` +
              `> ${emoji.arrow} **Boosted Guilds:** \`${guildStats.boosted}\``
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Top 5 Largest Guilds__**\n${topGuilds}`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Guild Management__**\n` +
              `-# Select a guild from the menu below to view detailed information` 
            )
          )
          .addActionRowComponents(actionRow)
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems([
            {
              media: {
                url: image.line,
                altText: "Guild Management",
              },
            },
          ])
        )
      const sentMessage = await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [container],
        allowedMentions: { repliedUser:false },
      });
      const collector = sentMessage.createMessageComponentCollector({
        filter: (i) => i.user.id === message.author.id,
        time: 300000,
      });
      collector.on("collect", async (interaction) => {
          if (interaction.customId === "guild_select") {
            const guildId = interaction.values[0];
            const guild = client.guilds.cache.get(guildId);
            if (!guild) {
              await interaction.reply({
                content: `${emoji.no} Guild not found.`,
                flags: MessageFlags.Ephemeral,
              });
              return;
            }
            const owner = guild.ownerId ? `<@${guild.ownerId}>` : "Unknown";
            const createdAt = `<t:${Math.floor(
              guild.createdTimestamp / 1000
            )}:F>`;
            const joinedAt = `<t:${Math.floor(
              guild.joinedTimestamp / 1000
            )}:F>`;
            const channels = {
              text: guild.channels.cache.filter((c) => c.type === 0).size,
              voice: guild.channels.cache.filter((c) => c.type === 2).size,
              categories: guild.channels.cache.filter((c) => c.type === 4).size,
              announcements: guild.channels.cache.filter((c) => c.type === 5)
                .size,
              stages: guild.channels.cache.filter((c) => c.type === 13).size,
              forums: guild.channels.cache.filter((c) => c.type === 15).size,
            };
            const roles = guild.roles.cache.size;
            const emojis = guild.emojis.cache.size;
            const boosts = guild.premiumSubscriptionCount || 0;
            const boostLevel = guild.premiumTier;
            const guildMediaGallery = new MediaGalleryBuilder().addItems([
              {
                media: {
                  url: image.main,
                  altText: `tohka guild management`,
                },
                title: `${emoji.title} Tohka Guild Management`,
              },
            ]);
            const backButton = new ButtonBuilder()
              .setCustomId("back_to_guilds")
              .setLabel("Back to Guilds")
              .setStyle(ButtonStyle.Secondary);
            const leaveButton = new ButtonBuilder()
              .setCustomId(`leave_guild_${guild.id}`)
              .setLabel("Leave Guild")
              .setStyle(ButtonStyle.Secondary);
            const guildContainer = new ContainerBuilder()
              .setAccentColor(color)
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `# ${emoji.title} __Guild Information__`
                )
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addMediaGalleryComponents(guildMediaGallery)
              .addSeparatorComponents(new SeparatorBuilder())
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                      `## ${emoji.clouds} **__Basic Information__**\n` +
                        `> ${emoji.arrow} **Name:** \`${guild.name}\`\n` +
                        `> ${emoji.arrow} **ID:** \`${guild.id}\`\n` +
                        `> ${emoji.arrow} **Owner:** ${owner}\n` +
                        `> ${emoji.arrow} **Created:** ${createdAt}\n` +
                        `> ${emoji.arrow} **Joined:** ${joinedAt}`
                    )
                  )
                  .setThumbnailAccessory(
                    new ThumbnailBuilder()
                      .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
                      .setDescription(`${guild.name}'s Server Icon`)
                  )
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${emoji.clouds} **__Member Statistics__**\n` +
                    `> ${emoji.arrow} **Total Members:** \`${guild.memberCount}\`\n` +
                    `> ${emoji.arrow} **Online Members:** \`${
                      guild.members.cache.filter(
                        (m) => m.presence?.status !== "offline"
                      ).size
                    }\`\n` +
                    `> ${emoji.arrow} **Bots:** \`${
                      guild.members.cache.filter((m) => m.user.bot).size
                    }\`\n` +
                    `> ${emoji.arrow} **Humans:** \`${
                      guild.members.cache.filter((m) => !m.user.bot).size
                    }\``
                )
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${emoji.clouds} **__Channel Breakdown__**\n` +
                    `> ${emoji.arrow} **Text Channels:** \`${channels.text}\`\n` +
                    `> ${emoji.arrow} **Voice Channels:** \`${channels.voice}\`\n` +
                    `> ${emoji.arrow} **Categories:** \`${channels.categories}\`\n` +
                    `> ${emoji.arrow} **Announcements:** \`${channels.announcements}\`\n` +
                    `> ${emoji.arrow} **Stage Channels:** \`${channels.stages}\`\n` +
                    `> ${emoji.arrow} **Forum Channels:** \`${channels.forums}\``
                )
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${emoji.clouds} **__Server Features__**\n` +
                    `> ${emoji.arrow} **Roles:** \`${roles}\`\n` +
                    `> ${emoji.arrow} **Emojis:** \`${emojis}\`\n` +
                    `> ${emoji.arrow} **Boost Level:** \`${boostLevel}\`\n` +
                    `> ${emoji.arrow} **Boosts:** \`${boosts}\`\n` +
                    `> ${emoji.arrow} **Verification:** \`${guild.verificationLevel}\`\n` +
                    `> ${emoji.arrow} **Content Filter:** \`${guild.explicitContentFilter}\`\n` +
                    `> ${emoji.arrow} **MFA Level:** \`${guild.mfaLevel}\``
                )
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addSectionComponents(
                new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${emoji.clouds} **__Guild Status__**\n` +
                    `> ${emoji.arrow} **Verified:** \`${guild.verified ? "Yes" : "No"}\`\n` +
                    `> ${emoji.arrow} **Partnered:** \`${guild.partnered ? "Yes" : "No"}\`\n` +
                    `> ${emoji.arrow} **Large:** \`${guild.large ? "Yes" : "No"}\`\n` +
                    `> ${emoji.arrow} **Widget Enabled:** \`${
                      guild.widgetEnabled ? "Yes" : "No"
                    }\`\n` +
                    `> ${emoji.arrow} **Discovery:** \`${guild.discoverable ? "Yes" : "No"}\``
                )
              )
              .setButtonAccessory(leaveButton)
              )
              .addSeparatorComponents(new SeparatorBuilder())
              .addSectionComponents(
                new SectionBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                      `${emoji.heart} *u wanna goo back to the guilds list?*` 
                    )
                  )
                  .setButtonAccessory(backButton)
              )
              .addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems([
                  {
                    media: {
                      url: image.line,
                      altText: "Guild Management",
                    },
                  },
                ])
              )
            await interaction.update({
              flags: MessageFlags.IsComponentsV2,
              components: [guildContainer],
              allowedMentions: { repliedUser:false },
            });
          } else if (interaction.customId === "back_to_guilds") {
            await interaction.update({
              flags: MessageFlags.IsComponentsV2,
              components: [container],
              allowedMentions: { repliedUser:false },
            });
          } else if (interaction.customId.startsWith("leave_guild_")) {
            const guildId = interaction.customId.replace("leave_guild_", "");
            const guild = client.guilds.cache.get(guildId);
            if (!guild) {
              await interaction.reply({
                content: `${emoji.no} Guild not found.`,
                flags: MessageFlags.Ephemeral,
              });
              return;
            }
            await guild.leave();
            await interaction.reply({
              content: `${emoji.yes} Successfully left **${guild.name}** (${guild.id})`,
              flags: MessageFlags.Ephemeral,
            });
          }
      });
      collector.on("end", () => {
        console.log(colors.info(`${colors.symbols.arrow} Guilds command collector ended`));
      });
  },
};
