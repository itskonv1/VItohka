import {
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server roles...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "serverroles",
  description: "List all server roles with detailed statistics and stealth support",
  category: "roles",
  usage: "serverroles [server_id]",
  aliases: ["roles", "rolelist", "allroles"],
  examples: ["serverroles", "serverroles 123456789"],
  cooldown: 3,

  async execute(message, args) {
    const client = message.client;
    let targetGuild = message.guild;
    
    if (args[0]) {
      const guildId = args[0];
      targetGuild = client.guilds.cache.get(guildId);
      
      if (!targetGuild && client.tokenHandler?.tokenManager) {
        const tokenManager = client.tokenHandler.tokenManager;
        const availableClients = tokenManager.getAvailableClients();
        const largestToken = availableClients.reduce((prev, current) => 
          current.guilds.cache.size > prev.guilds.cache.size ? current : prev
        );
        
        if (largestToken) {
          targetGuild = largestToken.guilds.cache.get(guildId);
        }
      }
      
      if (!targetGuild) {
        return await message.reply({
          flags: MessageFlags.IsComponentsV2,
          components: [createErrorContainer("Server Not Found", "Could not find that server!")],
          allowedMentions: { repliedUser: false },
        });
      }
    }
    
    if (!targetGuild) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server or provide a server ID!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const roleData = await this.analyzeServerRoles(targetGuild, client);
    await sleep(1000);
    
    const container = await this.buildRolesContainer(roleData, targetGuild);
    
    await loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false },
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 600000,
      filter: (i) => i.user.id === message.author.id
    });

    let currentPage = 0;

    collector.on('collect', async (interaction) => {
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [createErrorContainer("Error", "Interaction already processed.")]
          });
          return;
        }
        
        await interaction.deferUpdate();
        
        if (interaction.customId === 'back_to_main') {
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [container]
          });
          return;
        }
        
        if (interaction.customId === 'view_top_roles') {
          currentPage = 0;
          const topRolesContainer = this.buildTopRolesContainer(roleData, message.guild, currentPage);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [topRolesContainer]
          });
        }
        
        if (interaction.customId === 'next_page') {
          currentPage++;
          const topRolesContainer = this.buildTopRolesContainer(roleData, message.guild, currentPage);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [topRolesContainer]
          });
        }
        
        if (interaction.customId === 'prev_page') {
          currentPage--;
          const topRolesContainer = this.buildTopRolesContainer(roleData, message.guild, currentPage);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [topRolesContainer]
          });
        }

        if (interaction.customId.startsWith('role_permissions_')) {
          const roleId = interaction.customId.replace('role_permissions_', '');
          const rolePermissionsContainer = this.buildRolePermissionsContainer(roleData, roleId, 0);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [rolePermissionsContainer]
          });
        }

        if (interaction.customId.startsWith('role_perms_prev_')) {
          const parts = interaction.customId.split('_');
          const roleId = parts[3];
          const page = parseInt(parts[4]);
          const rolePermissionsContainer = this.buildRolePermissionsContainer(roleData, roleId, page);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [rolePermissionsContainer]
          });
        }

        if (interaction.customId.startsWith('role_perms_next_')) {
          const parts = interaction.customId.split('_');
          const roleId = parts[3];
          const page = parseInt(parts[4]);
          const rolePermissionsContainer = this.buildRolePermissionsContainer(roleData, roleId, page);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [rolePermissionsContainer]
          });
        }
      } catch (error) {
        console.error('Error handling interaction:', error);
        if (error.code === 10062) {
          console.log('Interaction expired, stopping collector');
          collector.stop();
        }
      }
    });

    collector.on('end', () => {});
  },

  async analyzeServerRoles(guild, client) {
    let roles = guild.roles.cache;
    
    if (roles.size === 0 && client.tokenHandler?.tokenManager) {
      const tokenManager = client.tokenHandler.tokenManager;
      const availableClients = tokenManager.getAvailableClients();
      
      for (const tokenClient of availableClients) {
        const tokenGuild = tokenClient.guilds.cache.get(guild.id);
        if (tokenGuild) {
          await tokenGuild.roles.fetch();
          roles = tokenGuild.roles.cache;
          if (roles.size > 0) break;
        }
      }
    }
    await guild.members.fetch();
    const members = guild.members.cache;
    
    const roleList = Array.from(roles.values())
      .filter(role => role.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .map(role => {
        const roleMembers = members.filter(m => m.roles.cache.has(role.id));
        const permissions = role.permissions.toArray();
        const keyPerms = permissions.filter(p => 
          ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 
           'KickMembers', 'BanMembers', 'ManageMessages', 'MentionEveryone'].includes(p)
        );
        
        return {
          id: role.id,
          name: role.name,
          color: role.hexColor,
          colorInt: role.color,
          position: role.position,
          memberCount: roleMembers.size,
          hoist: role.hoist,
          mentionable: role.mentionable,
          managed: role.managed,
          permissions: permissions,
          permissionCount: permissions.length,
          keyPermissions: keyPerms,
          keyPermissionCount: keyPerms.length,
          isBot: role.tags?.botId ? true : false,
          isBooster: role.tags?.premiumSubscriberRole ? true : false,
          isIntegration: role.tags?.integrationId ? true : false,
          created: role.createdAt,
          guildName: guild.name,
          guildId: guild.id
        };
      });

    const stats = {
      totalRoles: roleList.length,
      hoistedRoles: roleList.filter(r => r.hoist).length,
      mentionableRoles: roleList.filter(r => r.mentionable).length,
      managedRoles: roleList.filter(r => r.managed).length,
      botRoles: roleList.filter(r => r.isBot).length,
      boosterRoles: roleList.filter(r => r.isBooster).length,
      integrationRoles: roleList.filter(r => r.isIntegration).length,
      adminRoles: roleList.filter(r => r.keyPermissionCount > 0).length,
      coloredRoles: roleList.filter(r => r.colorInt !== 0).length,
      emptyRoles: roleList.filter(r => r.memberCount === 0).length,
      totalMembers: members.size,
      avgMembersPerRole: roleList.length > 0 ? (roleList.reduce((sum, r) => sum + r.memberCount, 0) / roleList.length).toFixed(1) : 0
    };

    const categories = {
      administrative: roleList.filter(r => r.keyPermissionCount > 0),
      bots: roleList.filter(r => r.isBot),
      boosters: roleList.filter(r => r.isBooster),
      integrations: roleList.filter(r => r.isIntegration),
      hoisted: roleList.filter(r => r.hoist),
      mentionable: roleList.filter(r => r.mentionable),
      managed: roleList.filter(r => r.managed),
      empty: roleList.filter(r => r.memberCount === 0)
    };

    return { roleList, stats, categories };
  },

  async buildRolesContainer(roleData, guild) {
    const { roleList, stats, categories } = roleData;

    const buildStats = () =>
      `## ${emoji.clouds} **__Role Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Roles:** \`${stats.totalRoles}\`\n` +
      `> ${emoji.arrow} **Hoisted:** \`${stats.hoistedRoles}\`\n` +
      `> ${emoji.arrow} **Mentionable:** \`${stats.mentionableRoles}\`\n` +
      `> ${emoji.arrow} **Managed:** \`${stats.managedRoles}\`\n` +
      `> ${emoji.arrow} **Bot Roles:** \`${stats.botRoles}\`\n` +
      `> ${emoji.arrow} **Booster Roles:** \`${stats.boosterRoles}\`\n` +
      `> ${emoji.arrow} **Admin Roles:** \`${stats.adminRoles}\``;

    const buildAdvancedStats = () =>
      `## ${emoji.clouds} **__Advanced Statistics__**\n\n` +
      `> ${emoji.arrow} **Colored Roles:** \`${stats.coloredRoles}\`\n` +
      `> ${emoji.arrow} **Empty Roles:** \`${stats.emptyRoles}\`\n` +
      `> ${emoji.arrow} **Integration Roles:** \`${stats.integrationRoles}\`\n` +
      `> ${emoji.arrow} **Total Members:** \`${stats.totalMembers}\`\n` +
      `> ${emoji.arrow} **Avg Members/Role:** \`${stats.avgMembersPerRole}\``;


    const buildCategories = () => {
      const lines = [];
      if (categories.administrative.length > 0) {
        lines.push(`> ${emoji.arrow} **Administrative:** \`${categories.administrative.length}\` roles`);
      }
      if (categories.bots.length > 0) {
        lines.push(`> ${emoji.arrow} **Bot Roles:** \`${categories.bots.length}\` roles`);
      }
      if (categories.boosters.length > 0) {
        lines.push(`> ${emoji.arrow} **Booster Roles:** \`${categories.boosters.length}\` roles`);
      }
      if (categories.hoisted.length > 0) {
        lines.push(`> ${emoji.arrow} **Hoisted:** \`${categories.hoisted.length}\` roles`);
      }
      if (categories.empty.length > 0) {
        lines.push(`> ${emoji.arrow} **Empty:** \`${categories.empty.length}\` roles`);
      }
      
      return `## ${emoji.clouds} **__Role Categories__**\n\n` + 
        (lines.length > 0 ? lines.join('\n') : `> ${emoji.arrow} No special categories`);
    };

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Server Roles Analysis__`))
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
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildAdvancedStats()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildCategories()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *wanna see all roles in ansi format?*`))
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId('view_top_roles')
              .setLabel(`View All ${stats.totalRoles} Roles`)
              .setStyle(ButtonStyle.Secondary)
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Analysis Complete' })
      );
  },

  buildTopRolesContainer(roleData, guild, page = 0) {
    const { roleList, stats } = roleData;
    const rolesPerPage = 5;
    const totalPages = Math.ceil(roleList.length / rolesPerPage);
    const start = page * rolesPerPage;
    const end = start + rolesPerPage;
    const currentRoles = roleList.slice(start, end);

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
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} All Server Roles__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${guild.name} - Roles` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Role List Summary__**\n\n` +
            `> ${emoji.arrow} **Total Roles:** \`${stats.totalRoles}\`\n` +
            `> ${emoji.arrow} **Page:** \`${page + 1}\` / \`${totalPages}\`\n` +
            `> ${emoji.arrow} **Showing:** \`${start + 1}\` - \`${Math.min(end, roleList.length)}\``
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder());
    currentRoles.forEach((role, index) => {
      const ansiContent = `\`\`\`ansi\n\u001b[2;45m${role.name}\u001b[0m\n\`\`\``;
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(ansiContent));
      const roleInfo = `> ${emoji.arrow} **Members:** \`${role.memberCount}\`\n> ${emoji.arrow} **Position:** \`${role.position}\`\n> ${emoji.arrow} **Permissions:** \`${role.permissionCount}\``;
      
      const permissionButton = new ButtonBuilder()
        .setCustomId(`role_permissions_${role.id}`)
        .setLabel(`View ${role.permissionCount} Permissions`)
        .setStyle(ButtonStyle.Secondary);

      const roleSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(roleInfo))
        .setButtonAccessory(permissionButton);

      container.addSectionComponents(roleSection);
      
      // Add separator between roles (except for the last one)
      if (index < currentRoles.length - 1) {
        container.addSeparatorComponents(new SeparatorBuilder());
      }
    });

    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role List' })
      );

    return container;
  },

  buildRolePermissionsContainer(roleData, roleId, page = 0) {
    const { roleList } = roleData;
    const role = roleList.find(r => r.id === roleId);
    
    if (!role) {
      return new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **Role Not Found**\n\n> ${emoji.arrow} The specified role could not be found.`));
    }

    const permissionsPerPage = 25;
    const totalPages = Math.ceil(role.permissions.length / permissionsPerPage);
    const start = page * permissionsPerPage;
    const end = start + permissionsPerPage;
    const currentPermissions = role.permissions.slice(start, end);

    const backButton = new ButtonBuilder()
      .setCustomId('back_to_main')
      .setLabel('Back to Main')
      .setStyle(ButtonStyle.Secondary);

    const prevButton = new ButtonBuilder()
      .setCustomId(`role_perms_prev_${roleId}_${page - 1}`)
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0);

    const nextButton = new ButtonBuilder()
      .setCustomId(`role_perms_next_${roleId}_${page + 1}`)
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1);

    const buttonRow = new ActionRowBuilder().addComponents(prevButton, backButton, nextButton);

    const ansiRoleName = `\`\`\`ansi\n\u001b[2;45m${role.name}\u001b[0m\n\`\`\``;
    const roleInfo = `## ${emoji.clouds} **__Role Information__**\n\n${ansiRoleName}\n> ${emoji.arrow} **Members:** \`${role.memberCount}\`\n> ${emoji.arrow} **Position:** \`${role.position}\`\n> ${emoji.arrow} **Total Permissions:** \`${role.permissionCount}\`\n> ${emoji.arrow} **Key Permissions:** \`${role.keyPermissionCount}\``;

    const permissionsList = currentPermissions.map(permission => 
      `> ${emoji.dot} \`${permission}\``
    ).join('\n');

    const permissionsInfo = `## ${emoji.clouds} **__Permissions (Page ${page + 1}/${totalPages})__**\n\n${permissionsList}`;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Permissions__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${role.name} - Permissions` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(roleInfo))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(image.thumbnail)
              .setDescription(`${role.name} Role`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(permissionsInfo))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Permissions' })
      );
  }
};
