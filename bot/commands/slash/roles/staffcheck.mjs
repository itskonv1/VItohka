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
  PermissionFlagsBits,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.title} **Checking staff status across all guilds...**`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const STAFF_KEYWORDS = [
  'staff', 'admin', 'moderator', 'support', 'helper', 'manager', 'owner', 'supervisor',
  'moderators', 'mods', 'moderating', 'moderation',
  'administrator', 'administrators', 'admins', 'administer', 'administration',
  'staffs', 'staffing', 'staffers',
  'supporter', 'supporters', 'supporting',
  'helpers', 'helping', 'assistant', 'assistants',
  'managers', 'managing', 'management',
  'supervisors', 'supervising', 'supervision',
  'officer', 'officers', 'official', 'officials',
  'guard', 'guards', 'guardian', 'guardians',
  'controller', 'controllers', 'controlling', 'control',
  'director', 'directors', 'directing', 'direction',
  'chief', 'chiefs', 'head', 'heads',
  'senior', 'junior', 'vice', 'deputy',
  'team', 'teams', 'crew', 'crews'
];

const STAFF_PERMISSIONS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ManageNicknames,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.ManageEmojisAndStickers,
  PermissionFlagsBits.ManageEvents,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.ViewAuditLog,
  PermissionFlagsBits.CreateEvents
];

export default {
  data: new SlashCommandBuilder()
    .setName("staffcheck")
    .setDescription("Check if a user is staff in any guild")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("User to check for staff roles")
        .setRequired(true)
    ),
  category: "roles",
  cooldown: 10,
  async execute(interaction) {
    const targetUser = interaction.options.getUser("user");

    if (targetUser.id === interaction.user.id) {
      return interaction.reply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [createErrorContainer("Invalid Target", `Cannot check yourself!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    if (targetUser.bot) {
      return interaction.reply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [createErrorContainer("Invalid Target", `Cannot check bots!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const staffData = await this.performStaffCheck(interaction.client, targetUser);
    await sleep(2000);
    
    const container = this.buildMainContainer(staffData);
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false },
    });

    this.setupCollector(loadingMsg, staffData, interaction.user.id);
  },

  async performStaffCheck(client, targetUser) {
    const allGuilds = this.getAllGuilds(client);
    const staffData = {
      user: this.createUserData(targetUser),
      totalGuilds: allGuilds.length,
      guildsWithUser: 0,
      guildsWithStaff: 0,
      totalStaffRoles: 0,
      userStaffRoles: [],
      guilds: []
    };

    await Promise.allSettled(
      allGuilds.map(async guild => {
        const member = await this.getGuildMember(guild, targetUser.id);
        if (!member) return null;

        staffData.guildsWithUser++;
        const guildStaffData = await this.analyzeUserStaffInGuild(guild, member);
        
        if (guildStaffData.userStaffRoles.length > 0) {
          staffData.guildsWithStaff++;
          staffData.totalStaffRoles += guildStaffData.userStaffRoles.length;
          staffData.userStaffRoles.push(...guildStaffData.userStaffRoles);
          staffData.guilds.push(guildStaffData);
        }
        return guildStaffData;
      })
    );

    staffData.userStaffRoles.sort((a, b) => b.position - a.position);

    return staffData;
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

  async analyzeUserStaffInGuild(guild, member) {
    const guildStaffData = {
      guild: {
        id: guild.id,
        name: guild.name,
        icon: guild.iconURL({ dynamic: true, size: 4096 }),
        memberCount: guild.memberCount,
        roleCount: guild.roles.cache.size
      },
      userStaffRoles: []
    };

    const userRoles = member.roles.cache.filter(role => role.id !== guild.id);
    
    for (const role of userRoles.values()) {
      if (this.isStaffRole(role)) {
        const roleData = this.createRoleData(role, guild);
        guildStaffData.userStaffRoles.push(roleData);
      }
    }

    return guildStaffData;
  },

  isStaffRole(role) {
    const hasStaffPermissions = STAFF_PERMISSIONS.some(permission => role.permissions.has(permission));
    const hasStaffKeywords = this.checkStaffKeywords(role.name);
    const isManaged = role.managed;
    return (hasStaffPermissions || hasStaffKeywords) && !isManaged;
  },

  checkStaffKeywords(roleName) {
    const normalizedName = roleName
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return STAFF_KEYWORDS.some(keyword => {
      const normalizedKeyword = keyword.toLowerCase();
      return normalizedName === normalizedKeyword ||
             normalizedName.includes(` ${normalizedKeyword} `) ||
             normalizedName.startsWith(`${normalizedKeyword} `) ||
             normalizedName.endsWith(` ${normalizedKeyword}`) ||
             normalizedName.includes(normalizedKeyword);
    });
  },

  getMatchedKeywords(roleName) {
    const normalizedName = roleName
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return STAFF_KEYWORDS.filter(keyword => {
      const normalizedKeyword = keyword.toLowerCase();
      return normalizedName === normalizedKeyword ||
             normalizedName.includes(` ${normalizedKeyword} `) ||
             normalizedName.startsWith(`${normalizedKeyword} `) ||
             normalizedName.endsWith(` ${normalizedKeyword}`) ||
             normalizedName.includes(normalizedKeyword);
    });
  },

  createRoleData(role, guild) {
    const permissions = role.permissions.toArray();
    const staffPermissions = permissions.filter(perm => STAFF_PERMISSIONS.includes(perm));
    const staffKeywords = this.getMatchedKeywords(role.name);

    return {
      id: role.id,
      name: role.name,
      color: role.hexColor,
      colorInt: role.color,
      position: role.position,
      permissions: permissions,
      staffPermissions: staffPermissions,
      staffKeywords: staffKeywords,
      memberCount: role.members.size,
      guildName: guild.name,
      guildId: guild.id,
      guildIcon: guild.iconURL({ dynamic: true, size: 4096 }),
      hoist: role.hoist,
      mentionable: role.mentionable,
      managed: role.managed,
      created: role.createdAt,
      isStaff: true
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

  setupCollector(loadingMsg, staffData, originalAuthorId) {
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
        const rolesContainer = this.buildRolesContainer(staffData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId === 'next_page' || customId === 'prev_page') {
        const { guilds } = staffData;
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
        
        const rolesContainer = this.buildRolesContainer(staffData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId.startsWith('guild_permissions_')) {
        const guildId = customId.replace('guild_permissions_', '');
        this.currentPermissionPage = 0;
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(staffData, guildId, 0);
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
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(staffData, guildId, newPage);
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
        const guildPermissionsContainer = this.buildGuildPermissionsContainer(staffData, guildId, newPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [guildPermissionsContainer]
        });
        return;
      }

      if (customId.startsWith('back_to_roles_')) {
        const rolesContainer = this.buildRolesContainer(staffData, currentGuildPage, guildsPerPage);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [rolesContainer]
        });
        return;
      }

      if (customId === 'back_to_main') {
        const mainContainer = this.buildMainContainer(staffData);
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
    const { user, totalGuilds, guildsWithUser, guildsWithStaff, totalStaffRoles } = data;

    const viewRolesButton = new ButtonBuilder()
      .setCustomId('view_all_roles')
      .setLabel(`View All ${totalStaffRoles} Staff Roles`)
      .setStyle(ButtonStyle.Secondary);

    const userInfo = `## ${emoji.clouds} **__Target User__**\n\n` +
      `> ${emoji.arrow} **User:** <@${user.id}>\n` +
      `> ${emoji.arrow} **Username:** \`${user.username}\`\n` +
      `> ${emoji.arrow} **Tag:** \`${user.tag}\`\n` +
      `> ${emoji.arrow} **Account Age:** \`${this.getAccountAge(user.createdTimestamp)}\``;

    const statsInfo = `## ${emoji.clouds} **__Staff Analysis__**\n\n` +
      `> ${emoji.arrow} **Total Guilds:** \`${totalGuilds}\`\n` +
      `> ${emoji.arrow} **Guilds with User:** \`${guildsWithUser}\`\n` +
      `> ${emoji.arrow} **Guilds as Staff:** \`${guildsWithStaff}\`\n` +
      `> ${emoji.arrow} **Total Staff Roles:** \`${totalStaffRoles}\``;

    const detectionInfo = `## ${emoji.clouds} **__Staff Detection__**\n\n` +
      `> ${emoji.arrow} **Staff Permissions:** \`${STAFF_PERMISSIONS.length}\` detected`;

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Staff Check Results__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${user.username} - Staff Analysis` 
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
              .setDescription("Staff Statistics")
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(detectionInfo))
          .setButtonAccessory(viewRolesButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Staff Check Complete' })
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
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} No Staff Roles Found__\n\n> ${emoji.arrow} This user is not staff in any accessible guilds.`));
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
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Staff Roles by Guild__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `Staff Roles - Page ${guildPage + 1}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(navigationInfo))
      .addSeparatorComponents(new SeparatorBuilder());

    this.addGuildStaffToContainer(container, currentGuilds);
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Staff Roles Analysis Complete' })
      );

    return container;
  },

  addGuildStaffToContainer(container, currentGuilds) {
    currentGuilds.forEach((guildData, guildIndex) => {
      const { guild, userStaffRoles } = guildData;
      
      const guildHeader = `## ${emoji.clouds} **__${guild.name}__**\n\n` +
        `> ${emoji.arrow} **Staff Roles:** \`${userStaffRoles.length}\`\n` +
        `> ${emoji.arrow} **Guild ID:** \`${guild.id}\``;

      const guildSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(guildHeader))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(guild.icon || image.thumbnail)
            .setDescription(`${guild.name} Icon`)
        );

      container.addSectionComponents(guildSection);
      container.addSeparatorComponents(new SeparatorBuilder());

      if (userStaffRoles.length > 0) {
        const rolesList = `\`\`\`ansi\n${userStaffRoles.map((role) => 
          `\u001b[45m${role.name}\u001b[0m`
        ).join('\n')}\n\`\`\``;
        
        const rolesSection = `## ${emoji.clouds} **__Staff Roles__**\n\n${rolesList}`;
        const allGuildPermissions = [...new Set(userStaffRoles.flatMap(role => role.permissions))].sort();
        const totalPermissions = allGuildPermissions.length;
        
        const permissionsButton = new ButtonBuilder()
          .setCustomId(`guild_permissions_${guild.id}`)
          .setLabel(`View ${totalPermissions} Permissions`)
          .setStyle(ButtonStyle.Secondary);

        const instructionText = `> ${emoji.arrow} *If you wanna see this role permission click at button*`;

        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(rolesSection));
        const instructionSection = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(instructionText))
          .setButtonAccessory(permissionsButton);
        
        container.addSectionComponents(instructionSection);
      } else {
        const noStaffInfo = `## ${emoji.clouds} **__Staff Roles__**\n\n> ${emoji.arrow} User is not staff in this guild.`;
        const noStaffSection = new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(noStaffInfo))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(image.thumbnail)
              .setDescription("No Staff Roles")
          );
        
        container.addSectionComponents(noStaffSection);
      }
      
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

    const { guild, userStaffRoles } = guildData;
    const allPermissions = [...new Set(userStaffRoles.flatMap(role => role.permissions))].sort();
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

    const backInfo = `> ${emoji.tohka} You wanna go back to staff roles?`;

    const backSectionButton = new ButtonBuilder()
      .setCustomId(`back_to_roles_${guildId}`)
      .setLabel('Back to Staff Roles')
      .setStyle(ButtonStyle.Secondary);

    const backSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(backInfo))
      .setButtonAccessory(backSectionButton);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} ${guild.name} Staff Permissions__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${guild.name} - Staff Permissions` 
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
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: `${guild.name} Staff Permission Analysis` })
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
