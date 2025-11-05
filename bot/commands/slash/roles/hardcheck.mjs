import {
  SlashCommandBuilder,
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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.title} **Performing hard check across all guilds...**`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("hardcheck")
    .setDescription("Comprehensive cross-guild user role analysis")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to perform hard check on")
        .setRequired(true)
    ),
  category: "roles",
  cooldown: 10,
  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.id === interaction.user.id) {
      return interaction.reply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [createErrorContainer("Invalid Target", `Cannot perform hard check on yourself!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    if (targetUser.bot) {
      return interaction.reply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [createErrorContainer("Invalid Target", `Cannot perform hard check on bots!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const hardCheckData = await this.performHardCheck(interaction.client, targetUser);
    await sleep(2000);
    
    const container = this.buildMainContainer(hardCheckData);
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false },
    });

    this.setupCollector(loadingMsg, hardCheckData, interaction.user.id);
  },

  async performHardCheck(client, targetUser) {
    const allGuilds = this.getAllGuilds(client);
    const hardCheckData = {
      user: this.createUserData(targetUser),
      totalGuilds: allGuilds.length,
      guildsWithUser: 0,
      totalRoles: 0,
      guilds: []
    };

    await Promise.allSettled(
      allGuilds.map(async guild => {
        const member = await this.getGuildMember(guild, targetUser.id);
        if (!member) return null;

        hardCheckData.guildsWithUser++;
        const guildData = await this.analyzeUserInGuild(guild, member);
        
        if (guildData.roles.length > 0) {
          hardCheckData.totalRoles += guildData.roles.length;
          hardCheckData.guilds.push(guildData);
        }
        return guildData;
      })
    );

    return hardCheckData;
  },

  async getGuildMember(guild, userId) {
    let member = guild.members.cache.get(userId);
    if (!member) {
      member = await guild.members.fetch(userId).catch(() => null);
    }
    return member;
  },

  createUserData(targetUser) {
    return {
      id: targetUser.id,
      username: targetUser.username,
      tag: targetUser.tag,
      avatar: targetUser.displayAvatarURL({ dynamic: true, size: 4096 }) || image.thumbnail,
      createdTimestamp: targetUser.createdTimestamp
    };
  },

  async analyzeUserInGuild(guild, member) {
    const guildData = {
      guild: {
        id: guild.id,
        name: guild.name,
        icon: guild.iconURL({ dynamic: true, size: 4096 }),
        memberCount: guild.memberCount,
        roleCount: guild.roles.cache.size
      },
      roles: []
    };

    const userRoles = member.roles.cache.filter(role => role.id !== guild.id);
    
    for (const role of userRoles.values()) {
      const roleData = this.createRoleData(role, guild);
      guildData.roles.push(roleData);
    }

    guildData.roles.sort((a, b) => b.position - a.position);
    return guildData;
  },

  createRoleData(role, guild) {
    const permissions = role.permissions.toArray();

    return {
      id: role.id,
      name: role.name,
      color: role.hexColor,
      colorInt: role.color,
      position: role.position,
      permissions: permissions,
      memberCount: role.members.size,
      guildName: guild.name,
      guildId: guild.id,
      guildIcon: guild.iconURL({ dynamic: true, size: 4096 }),
      hoist: role.hoist,
      mentionable: role.mentionable,
      managed: role.managed,
      created: role.createdAt
    };
  },

  getAllGuilds(client) {
    const allGuilds = [...client.guilds.cache.values()];

    if (client.tokenHandler?.tokenManager) {
      const tokenManager = client.tokenHandler.tokenManager;
      const availableClients = tokenManager.getAvailableClients();
      
      for (const tokenClient of availableClients) {
        tokenClient.guilds.cache.forEach(guild => {
          if (!allGuilds.find(existing => existing.id === guild.id)) {
            allGuilds.push(guild);
          }
        });
      }
    }

    return allGuilds;
  },

  setupCollector(loadingMsg, hardCheckData, originalAuthorId) {
    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === originalAuthorId
    });

    let currentGuildPage = 0;
    const guildsPerPage = 3;

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();
      const { customId } = interaction;
      
      if (customId === 'view_all_roles') {
        currentGuildPage = 0;
        const rolesContainer = this.buildRolesContainer(hardCheckData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId === 'next_page' || customId === 'prev_page') {
        const { guilds } = hardCheckData;
        const totalGuildPages = Math.ceil(guilds.length / guildsPerPage);
        
        if (customId === 'next_page') {
          if (currentGuildPage < totalGuildPages - 1) {
            currentGuildPage++;
          }
        } else {
          if (currentGuildPage > 0) {
            currentGuildPage--;
          }
        }
        
        const rolesContainer = this.buildRolesContainer(hardCheckData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId.startsWith('guild_permissions_')) {
        const guildId = customId.replace('guild_permissions_', '');
        this.currentPermissionPage = 0;
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(hardCheckData, guildId, 0);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [guildPermissionsContainer]
        });
        return;
      }

      if (customId.startsWith('prev_perms_')) {
        const guildId = customId.replace('prev_perms_', '');
        const currentPage = this.currentPermissionPage || 0;
        const newPage = Math.max(0, currentPage - 1);
        this.currentPermissionPage = newPage;
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(hardCheckData, guildId, newPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [guildPermissionsContainer]
        });
        return;
      }

      if (customId.startsWith('next_perms_')) {
        const guildId = customId.replace('next_perms_', '');
        const currentPage = this.currentPermissionPage || 0;
        const newPage = currentPage + 1;
        this.currentPermissionPage = newPage;
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(hardCheckData, guildId, newPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [guildPermissionsContainer]
        });
        return;
      }

      if (customId.startsWith('back_to_roles_')) {
        const rolesContainer = this.buildRolesContainer(hardCheckData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId === 'back_to_main') {
        const mainContainer = this.buildMainContainer(hardCheckData);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [mainContainer]
        });
        return;
      }
    });

    collector.on('end', async () => {
      const expiredContainer = createErrorContainer("Command Expired", "This command has expired after 5 minutes.");
      expiredContainer.components?.forEach(c => c.setDisabled?.(true));
      await loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [expiredContainer]
      });
    });
  },

  buildMainContainer(data) {
    const { user, totalGuilds, guildsWithUser, totalRoles } = data;

    const viewRolesButton = new ButtonBuilder()
      .setCustomId('view_all_roles')
      .setLabel(`View All ${totalRoles} Roles`)
      .setStyle(ButtonStyle.Secondary);

    const userInfo = `## ${emoji.clouds} **__Target User__**\n\n` +
      `> ${emoji.arrow} **User:** <@${user.id}>\n` +
      `> ${emoji.arrow} **Username:** \`${user.username}\`\n` +
      `> ${emoji.arrow} **Tag:** \`${user.tag}\`\n` +
      `> ${emoji.arrow} **Account Age:** \`${this.getAccountAge(user.createdTimestamp)}\``;

    const statsInfo = `## ${emoji.clouds} **__Hard Check Analysis__**\n\n` +
      `> ${emoji.arrow} **Total Guilds:** \`${totalGuilds}\`\n` +
      `> ${emoji.arrow} **Guilds with User:** \`${guildsWithUser}\`\n` +
      `> ${emoji.arrow} **Total Roles:** \`${totalRoles}\``;

    const detectionInfo = `## ${emoji.clouds} **__Role Detection__**\n\n` +
      `> ${emoji.arrow} **Cross-Guild Analysis:** Complete`;

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Hard Check Results__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${user.username} - Hard Check Analysis` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(userInfo))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(user.avatar)
              .setDescription(`${user.username}'s Avatar`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(statsInfo))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(image.thumbnail)
              .setDescription("Hard Check Statistics")
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(detectionInfo))
          .setButtonAccessory(viewRolesButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Hard Check Complete' })
      );

    return container;
  },

  getAccountAge(timestamp) {
    const now = Date.now();
    const age = now - timestamp;
    const days = Math.floor(age / (1000 * 60 * 60 * 24));
    const years = Math.floor(days / 365);
    const months = Math.floor((days % 365) / 30);
    const remainingDays = days % 30;
    
    if (years > 0) {
      return `${years}y ${months}m ${remainingDays}d`;
    } else if (months > 0) {
      return `${months}m ${remainingDays}d`;
    } else {
      return `${remainingDays}d`;
    }
  },

  buildRolesContainer(data, guildPage = 0, guildsPerPage = 3) {
    const { guilds } = data;
    
    if (!guilds || guilds.length === 0) {
      return new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} No Roles Found__\n\n> ${emoji.arrow} This user has no roles in any accessible guilds.`));
    }
    
    const totalGuildPages = Math.ceil(guilds.length / guildsPerPage);
    const startGuild = guildPage * guildsPerPage;
    const endGuild = startGuild + guildsPerPage;
    const currentGuilds = guilds.slice(startGuild, endGuild);
    
    const isFirstPage = guildPage === 0;
    const isLastPage = guildPage >= totalGuildPages - 1;

    const backButton = new ButtonBuilder()
      .setCustomId('back_to_main')
      .setLabel('Main')
      .setStyle(ButtonStyle.Secondary);

    const prevButton = new ButtonBuilder()
      .setCustomId('prev_page')
      .setLabel('Previous')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isFirstPage);

    const nextButton = new ButtonBuilder()
      .setCustomId('next_page')
      .setLabel('Next')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isLastPage);

    const buttonRow = new ActionRowBuilder().addComponents(backButton, prevButton, nextButton);

    const navigationInfo = `## ${emoji.clouds} **__Navigation__**\n\n` +
      `> ${emoji.arrow} **Guild Page:** \`${guildPage + 1}\` / \`${totalGuildPages}\`\n` +
      `> ${emoji.arrow} **Guilds in Page:** \`${currentGuilds.length}\``;

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Roles by Guild__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `Roles - Page ${guildPage + 1}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(navigationInfo))
      .addSeparatorComponents(new SeparatorBuilder());

    this.addGuildRolesToContainer(container, currentGuilds);
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Hard Check Analysis Complete' })
      );

    return container;
  },

  addGuildRolesToContainer(container, currentGuilds) {
    currentGuilds.forEach((guildData, guildIndex) => {
      const { guild, roles } = guildData;
      
      const allGuildPermissions = [...new Set(roles.flatMap(role => role.permissions))].sort();
      const totalPermissions = allGuildPermissions.length;
      
      let rolesList;
      if (roles.length === 0) {
        rolesList = `> ${emoji.arrow} No additional roles \`(only @everyone)\``;
      } else {
        rolesList = roles.map(role => `> ${emoji.dot} \`${role.name}\``).join('\n');
      }
      
      const guildHeader = `## ${emoji.clouds} **__${guild.name}__**\n\n` +
        `> ${emoji.arrow} **Total Roles:** \`${roles.length}\`\n` +
        `> ${emoji.arrow} **Total Permissions:** \`${totalPermissions}\`\n` +
        `> ${emoji.arrow} **Guild ID:** \`${guild.id}\``;

      const rolesSection = `## ${emoji.clouds} **__Roles__**\n\n${rolesList}`;

      const allPermissionsButton = new ButtonBuilder()
        .setCustomId(`guild_permissions_${guild.id}`)
        .setLabel(`View All ${totalPermissions} Permissions`)
        .setStyle(ButtonStyle.Secondary);

      const rolesSectionWithButton = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(rolesSection))
        .setButtonAccessory(allPermissionsButton);

      const guildSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(guildHeader))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(guild.icon || image.thumbnail)
            .setDescription(`${guild.name} Icon`)
        );

      container.addSectionComponents(guildSection);
      container.addSectionComponents(rolesSectionWithButton);
      
      if (guildIndex < currentGuilds.length - 1) {
        container.addSeparatorComponents(new SeparatorBuilder());
      }
    });
  },

  buildGuildPermissionsContainer(data, guildId, permissionPage = 0) {
    const { guilds } = data;
    const guildData = guilds.find(g => g.guild.id === guildId);
    
    if (!guildData) {
      return createErrorContainer("Guild Not Found", "The specified guild was not found.");
    }

    const { guild, roles } = guildData;
    const allPermissions = [...new Set(roles.flatMap(role => role.permissions))].sort();
    const permissionsPerPage = 25;
    const totalPermissionPages = Math.ceil(allPermissions.length / permissionsPerPage);
    const startPerm = permissionPage * permissionsPerPage;
    const endPerm = startPerm + permissionsPerPage;
    const currentPermissions = allPermissions.slice(startPerm, endPerm);

    const isFirstPage = permissionPage === 0;
    const isLastPage = permissionPage >= totalPermissionPages - 1;

    const buttons = [];
    
    if (allPermissions.length > 25) {
      const prevButton = new ButtonBuilder()
        .setCustomId(`prev_perms_${guildId}`)
        .setLabel('Previous')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(isFirstPage);

      const nextButton = new ButtonBuilder()
        .setCustomId(`next_perms_${guildId}`)
        .setLabel('Next')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(isLastPage);

      buttons.push(prevButton, nextButton);
    }

    const buttonRow = buttons.length > 0 ? new ActionRowBuilder().addComponents(...buttons) : null;

    const permissionsInfo = `## ${emoji.clouds} **__All Permissions__**\n\n` +
      `> ${emoji.arrow} **Total Permissions:** \`${allPermissions.length}\`\n` +
      `> ${emoji.arrow} **Page:** \`${permissionPage + 1}\` / \`${totalPermissionPages}\`\n\n` +
      this.formatPermissions(currentPermissions);

    const backInfo = `> ${emoji.tohka} You wanna go back to roles?`;

    const backSectionButton = new ButtonBuilder()
      .setCustomId(`back_to_roles_${guildId}`)
      .setLabel('Back to Roles')
      .setStyle(ButtonStyle.Secondary);

    const backSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(backInfo))
      .setButtonAccessory(backSectionButton);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} ${guild.name} Permissions__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${guild.name} - Permissions` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(permissionsInfo))
      .addSeparatorComponents(new SeparatorBuilder());

    if (buttonRow) {
      container.addActionRowComponents(buttonRow);
    }

    container
      .addSectionComponents(backSection)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: `${guild.name} Permission Analysis` })
      );

    return container;
  },

  formatPermissions(permissions) {
    if (permissions.length === 0) {
      return `> ${emoji.arrow} No permissions found.`;
    }

    const permissionsList = permissions.map(permission => `> ${emoji.dot} \`${permission}\``).join('\n');
    return permissionsList;
  }
};
