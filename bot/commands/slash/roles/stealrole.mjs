import {
  SlashCommandBuilder,
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Stealing role data...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("stealrole")
    .setDescription("Steal a role from another server (icon, name, color, permissions)")
    .addStringOption(option =>
      option
        .setName("role")
        .setDescription("Role ID, mention, or name to steal")
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("server_id")
        .setDescription("Server ID where the role is located (optional)")
        .setRequired(false)
    ),
  category: "roles",
  cooldown: 5,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const roleInput = interaction.options.getString("role");
    const serverId = interaction.options.getString("server_id");

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });
    const result = await this.findRole(interaction, roleInput, serverId);
    await sleep(1000);
    
    if (!result) {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Role Not Found", "Could not find that role!")],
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
      
      if (interaction.customId === 'confirm_steal') {
        const successContainer = await this.createRole(result, interaction.guild, interaction.user);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [successContainer]
        });
      } else if (interaction.customId === 'cancel_steal') {
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [createErrorContainer("Steal Cancelled", "Role steal operation was cancelled.")]
        });
      }
    });

    collector.on('end', () => {});
  },

  async findRole(interaction, roleInput, serverId) {
    const guild = interaction.guild;
    const client = interaction.client;
    
    let role = null;
    let foundGuild = guild;
    
    if (serverId) {
      foundGuild = client.guilds.cache.get(serverId);
      
      if (!foundGuild) {
        if (client.tokenHandler?.tokenManager) {
          const tokenManager = client.tokenHandler.tokenManager;
          const availableClients = tokenManager.getAvailableClients();
          
          for (const tokenClient of availableClients) {
            const searchGuild = tokenClient.guilds.cache.get(serverId);
            if (searchGuild) {
              foundGuild = searchGuild;
              break;
            }
          }
        }
      }
    }
    
    if (!foundGuild) return null;

    if (/^\d+$/.test(roleInput)) {
      role = foundGuild.roles.cache.get(roleInput);
    } else {
      role = foundGuild.roles.cache.find(r => 
        r.name.toLowerCase() === roleInput.toLowerCase()
      );
    }
    
    if (!role) return null;

    const permissions = role.permissions.toArray();
    const keyPermissions = permissions.filter(p => 
      ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 
       'KickMembers', 'BanMembers', 'ManageMessages', 'MentionEveryone'].includes(p)
    );

    const basic = {
      id: role.id,
      name: role.name,
      color: role.hexColor,
      colorInt: role.color,
      position: role.position,
      hoist: role.hoist,
      mentionable: role.mentionable,
      managed: role.managed,
      created: role.createdAt,
      icon: role.iconURL?.() || null,
      unicodeEmoji: role.unicodeEmoji || null,
      tags: role.tags || null,
      guildName: foundGuild.name,
      guildId: foundGuild.id,
      guildIcon: foundGuild.iconURL({ dynamic: true, size: 4096 })
    };

    const stats = {
      permissionCount: permissions.length,
      keyPermissions: keyPermissions,
      allPermissions: permissions,
      isEveryone: role.id === foundGuild.id,
      isBot: role.tags?.botId ? true : false,
      isBooster: role.tags?.premiumSubscriberRole ? true : false,
      isIntegration: role.tags?.integrationId ? true : false
    };

    return { basic, stats, foundGuild };
  },

  async buildPreviewContainer(result, guild) {
    const { basic, stats } = result;

    const buildRoleInfo = () =>
      `## ${emoji.clouds} **__Role to Steal__**\n\n` +
      `> ${emoji.arrow} **Name:** \`${basic.name}\`\n` +
      `> ${emoji.arrow} **From Server:** \`${basic.guildName}\`\n` +
      `> ${emoji.arrow} **Color:** \`${basic.color}\`\n` +
      `> ${emoji.arrow} **Position:** \`#${basic.position}\`\n` +
      `> ${emoji.arrow} **Hoisted:** \`${basic.hoist ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Mentionable:** \`${basic.mentionable ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Managed:** \`${basic.managed ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Created:** <t:${Math.floor(basic.created.getTime() / 1000)}:F>`;

    const buildPermissions = () =>
      `## ${emoji.clouds} **__Permissions to Copy__**\n\n` +
      `> ${emoji.arrow} **Total Permissions:** \`${stats.permissionCount}\`\n` +
      `> ${emoji.arrow} **Key Permissions:** \`${stats.keyPermissions.length}\`\n` +
      `> ${emoji.arrow} **Bot Role:** \`${stats.isBot ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Booster Role:** \`${stats.isBooster ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Integration Role:** \`${stats.isIntegration ? 'Yes' : 'No'}\``;

    const buildKeyPermissions = () => {
      if (stats.keyPermissions.length === 0) return `> ${emoji.arrow} No key permissions found.`;
      
      return stats.keyPermissions.slice(0, 10).map((perm, index) => 
        `> ${emoji.dot} **${index + 1}.** \`${perm}\``
      ).join('\n') + (stats.keyPermissions.length > 10 ? `\n\n> ${emoji.arrow} *And ${stats.keyPermissions.length - 10} more permissions...*` : '');
    };

    const confirmButton = new ButtonBuilder()
      .setCustomId('confirm_steal')
      .setLabel('Steal Role')
      .setStyle(ButtonStyle.Success);

    const cancelButton = new ButtonBuilder()
      .setCustomId('cancel_steal')
      .setLabel('Cancel')
      .setStyle(ButtonStyle.Danger);

    const buttonRow = new ActionRowBuilder().addComponents(confirmButton, cancelButton);

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Steal Preview__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `Stealing ${basic.name} from ${basic.guildName}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildRoleInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.icon || image.thumbnail)
              .setDescription(`${basic.name} Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildPermissions()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.guildIcon || image.thumbnail)
              .setDescription(`${basic.guildName}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Key Permissions__**\n\n${buildKeyPermissions()}`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *ready to steal this role?*`))
          .setButtonAccessory(confirmButton)
      )
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Steal Preview' })
      );
  },

  async createRole(result, targetGuild, author) {
    const { basic, stats } = result;
    
    const roleData = {
      name: basic.name,
      color: basic.colorInt,
      hoist: basic.hoist,
      mentionable: basic.mentionable,
      permissions: stats.allPermissions,
      reason: `Role stolen by ${author.username} from ${basic.guildName}`
    };

    if (basic.unicodeEmoji) {
      roleData.unicodeEmoji = basic.unicodeEmoji;
    }

    const newRole = await targetGuild.roles.create(roleData).catch(error => 
      createErrorContainer("Steal Failed", `Failed to create role: ${error.message}`)
    );

    if (newRole.success === false) return newRole;

    return this.buildSuccessContainer(result, targetGuild, newRole);
  },

  async buildSuccessContainer(result, guild, newRole) {
    const { basic, stats } = result;

    const buildSuccessInfo = () =>
      `## ${emoji.clouds} **__Role Successfully Stolen__**\n\n` +
      `> ${emoji.arrow} **Original Name:** \`${basic.name}\`\n` +
      `> ${emoji.arrow} **New Role:** <@&${newRole.id}> - \`${newRole.name}\`\n` +
      `> ${emoji.arrow} **From Server:** \`${basic.guildName}\`\n` +
      `> ${emoji.arrow} **To Server:** \`${guild.name}\`\n` +
      `> ${emoji.arrow} **Color:** \`${newRole.hexColor}\`\n` +
      `> ${emoji.arrow} **Position:** \`#${newRole.position}\`\n` +
      `> ${emoji.arrow} **Permissions:** \`${stats.permissionCount}\``;

    const buildCopiedData = () =>
      `## ${emoji.clouds} **__Copied Data__**\n\n` +
      `> ${emoji.arrow} **Name:** \`${basic.name}\`\n` +
      `> ${emoji.arrow} **Color:** \`${basic.color}\`\n` +
      `> ${emoji.arrow} **Hoisted:** \`${basic.hoist ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Mentionable:** \`${basic.mentionable ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Permissions:** \`${stats.permissionCount}\`\n` +
      `> ${emoji.arrow} **Key Permissions:** \`${stats.keyPermissions.length}\``;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Steal Complete__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `Successfully stole ${basic.name}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildSuccessInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(newRole.iconURL?.() || image.thumbnail)
              .setDescription(`${newRole.name} Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildCopiedData()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Steal Complete' })
      );
  }
};


