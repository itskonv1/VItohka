import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

export default {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Display user's avatar with interactive buttons")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("The user whose avatar you want to see")
        .setRequired(false)
    ),
  category: "general",
  cooldown: 5,
  async execute(interaction) {
    const { client } = interaction;
    const user = interaction.options.getUser("user") || interaction.user;
    
    if (!user) {
      const errorContainer = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **User not found. Did they hide from us? Try a valid user.**`
          )
        );
      return interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [errorContainer],
        allowedMentions: { repliedUser: false },
      });
    }

    const serverMember = interaction.guild?.members.cache.get(user.id);
    const serverAvatar = serverMember?.displayAvatarURL({
      size: 4096,
      dynamic: true,
    });
    const globalAvatar = user.displayAvatarURL({
      size: 4096,
      dynamic: true,
    });
    const hasServerAvatar = serverAvatar && serverAvatar !== globalAvatar;
    let currentAvatar = hasServerAvatar ? serverAvatar : globalAvatar;
    let currentType = hasServerAvatar ? "server" : "global";

    const createAvatarContainer = (type, avatarUrl) => {
      const globalButton = new ButtonBuilder()
        .setCustomId("global_avatar")
        .setLabel("Global Avatar")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(type === "global");
      const serverButton = new ButtonBuilder()
        .setCustomId("server_avatar")
        .setLabel("Server Avatar")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(type === "server" || !hasServerAvatar);
      const row = new ActionRowBuilder().addComponents(
        globalButton,
        serverButton
      );
      const avatarContainer = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# __${emoji.title} ${user.username}'s Avatar__`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems([
            {
              media: {
                url: avatarUrl,
                altText: `${user.username}'s ${type} avatar`,
              },
            },
          ])
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__${user.username}'s ${type} avatar__**`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addActionRowComponents(row);
      return {
        flags: MessageFlags.IsComponentsV2,
        components: [avatarContainer],
        allowedMentions: { repliedUser: false },
      };
    };

    const sent = await interaction.reply({
      ...createAvatarContainer(currentType, currentAvatar),
    });

    const response = await sent.fetch();
    const collector = response.createMessageComponentCollector({
      time: 120000,
      filter: (i) => i.user.id === interaction.user.id,
    });

    collector.on("collect", async (interaction) => {
      const { customId } = interaction;
      if (customId === "global_avatar") {
        currentAvatar = globalAvatar;
        currentType = "global";
      } else if (customId === "server_avatar") {
        currentAvatar = serverAvatar;
        currentType = "server";
      }
      await interaction.update(
        createAvatarContainer(currentType, currentAvatar)
      );
    });

    collector.on("end", async (collected, reason) => {
      const disabledButtons = [
        new ButtonBuilder()
          .setCustomId("global_avatar")
          .setLabel("Global Avatar")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId("server_avatar")
          .setLabel("Server Avatar")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
      ];
      const row = new ActionRowBuilder().addComponents(disabledButtons);
      const avatarContainer = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# __${emoji.title} ${user.username}'s Avatar__`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems([
            {
              media: {
                url: currentAvatar,
                altText: `${user.username}'s ${currentType} avatar`,
              },
            },
          ])
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__${user.username}'s ${currentType} avatar (Expired)__**`
          )
        )
        .addSeparatorComponents(new SeparatorBuilder())
        .addActionRowComponents(row);
      const payload = {
        flags: MessageFlags.IsComponentsV2,
        components: [avatarContainer],
        allowedMentions: { repliedUser: false },
      };
      await sent.edit(payload);
    });
  },
};
