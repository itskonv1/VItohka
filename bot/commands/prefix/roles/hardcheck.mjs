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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.title} **Performing hard check across all guilds...**`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "hardcheck",
  description: "Comprehensive cross-guild user role analysis",
  category: "roles",
  usage: "hardcheck <user_id | @user | username>",
  aliases: ["hc", "crosscheck", "userroles"],
  examples: ["hardcheck @YSX", "hardcheck 1116331098801180722", "hardcheck YSX"],
  cooldown: 10,

  async execute(message, args) {
    if (args.length === 0) return this.showUsage(message);

    const inputValidation = this.validateUserInput(args[0]);
    if (!inputValidation.valid) {
      return this.showError(message, "Invalid Input", `Please use: \`@YSX\`, \`1116331098801180722\`, or \`itsysx.v1\``);
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const targetUser = await this.findUser(message.client, args[0]);
    if (!targetUser) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("User Not Found", `Could not find user: \`${args[0]}\``)],
        allowedMentions: { repliedUser: false },
      });
    }

    if (targetUser.id === message.author.id) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Invalid Target", `Cannot perform hard check on yourself!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    if (targetUser.bot) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Invalid Target", `Cannot perform hard check on bots!`)],
        allowedMentions: { repliedUser: false },
      });
    }

    const hardCheckData = await this.performHardCheck(message.client, targetUser);
    await sleep(2000);
    
    const container = this.buildMainContainer(hardCheckData);
    await loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false },
    });

    this.setupCollector(loadingMsg, hardCheckData, message.author.id);
  },

  validateUserInput(input) {
    if (!input?.trim()) return { valid: false, reason: 'empty_input' };

    if (input.startsWith('<@') && input.endsWith('>')) {
      const userId = input.slice(2, -1).replace('!', '');
      return { valid: /^\d{17,19}$/.test(userId) };
    }

    if (/^\d+$/.test(input)) {
      return { valid: input.length >= 17 && input.length <= 19 };
    }

    return { 
      valid: input.length >= 2 && input.length <= 32 && !/[<>@#!&]/.test(input) 
    };
  },

  async findUser(client, userInput) {
    if (userInput.startsWith('<@') && userInput.endsWith('>')) {
      const userId = userInput.slice(2, -1).replace('!', '');
      return client.users.fetch(userId);
    }
    
    if (userInput.match(/^\d+$/)) {
      return client.users.fetch(userInput);
    }
    
    for (const guild of client.guilds.cache.values()) {
      const member = guild.members.cache.find(m => 
        m.user.username.toLowerCase().includes(userInput.toLowerCase()) ||
        m.user.tag.toLowerCase().includes(userInput.toLowerCase())
      );
      if (member) return member.user;
    }

    return client.users.cache.find(user =>
      user.username.toLowerCase().includes(userInput.toLowerCase()) ||
      user.tag.toLowerCase().includes(userInput.toLowerCase())
    );
  },

  async performHardCheck(client, targetUser) {
    let allGuilds = await this.getAllUserGuilds(client, targetUser.id);
    
    if (allGuilds.length > 100) allGuilds = allGuilds.slice(0, 100);

    const results = await Promise.allSettled(
      allGuilds.map(async guild => {
        const member = await this.getGuildMember(guild, targetUser.id);
        if (!member) return null;
        
        const roles = member.roles.cache.filter(role => role.id !== guild.id).map(role => this.createRoleData(role, guild));
        return { guild, roles };
      })
    );

    const userRoles = [];
    const allPermissions = new Set();
    const guildsWithUser = [];

    results.forEach(result => {
      if (result.status === 'fulfilled' && result.value) {
        const { guild, roles } = result.value;
        guildsWithUser.push(guild);
        
        roles.forEach(role => {
          userRoles.push(role);
          role.permissions.forEach(perm => allPermissions.add(perm));
        });
      }
    });

    userRoles.sort((a, b) => b.position - a.position);
    return {
      user: this.createUserData(targetUser),
      roles: userRoles,
      guildsWithUser: guildsWithUser,
      stats: this.calculateStats(guildsWithUser, userRoles, allPermissions)
    };
  },

  async getAllUserGuilds(client, userId) {
    const allGuilds = [];
    
    const checkGuilds = async (guilds) => {
      for (const guild of guilds) {
        if (allGuilds.find(existing => existing.id === guild.id)) continue;
        
        const member = await guild.members.fetch(userId).catch(error => {
          if (error.code === 10007) return null;
          throw error;
        });
        if (member) allGuilds.push(guild);
      }
    };

    await checkGuilds(client.guilds.cache.values());
    
    if (client.tokenHandler?.tokenManager) {
      const availableClients = client.tokenHandler.tokenManager.getAvailableClients();
      for (const tokenClient of availableClients) {
        await checkGuilds(tokenClient.guilds.cache.values());
      }
    }

    return allGuilds;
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

  async getGuildMember(guild, userId) {
    let member = guild.members.cache.get(userId);
    if (!member) {
      member = await guild.members.fetch(userId).catch(error => {
        if (error.code === 10007) return null;
        throw error;
      });
    }
    return member;
  },

  createRoleData(role, guild) {
    return {
      id: role.id,
      name: role.name,
      color: role.hexColor,
      colorInt: role.color,
      position: role.position,
      permissions: role.permissions.toArray(),
      guildName: guild.name,
      guildId: guild.id,
      guildIcon: guild.iconURL({ dynamic: true, size: 4096 }),
      hoist: role.hoist,
      mentionable: role.mentionable,
      managed: role.managed,
      created: role.createdAt
    };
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

  calculateStats(guildsWithUser, userRoles, allPermissions) {
    return {
      totalGuilds: guildsWithUser.length,
      guildsWithRoles: [...new Set(userRoles.map(r => r.guildId))].length,
      totalRoles: userRoles.length,
      uniqueRoles: [...new Set(userRoles.map(r => r.name))].length,
      totalPermissions: allPermissions.size
    };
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
        const { guildsWithUser } = hardCheckData;
        const totalGuildPages = Math.ceil(guildsWithUser.length / guildsPerPage);
        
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

  async showUsage(message) {
    const prefix = message.client.config?.bot?.prefix || "-";
    const usageContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# ${emoji.title} **Tohka Hard Check**\n\n` +
              `> ${emoji.arrow} **Usage:** \`${prefix}hardcheck <user>\`\n` +
              `> ${emoji.arrow} **Aliases:** \`${prefix}hc\`, \`${prefix}crosscheck\`, \`${prefix}userroles\`\n` +
              `> ${emoji.arrow} **Examples:**\n` +
              `> \`${prefix}hardcheck @YSX\`\n` +
              `> \`${prefix}hardcheck 1116331098801180722\`\n` +
              `> \`${prefix}hardcheck YSX\``
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(image.thumbnail)
              .setDescription("Tohka Hard Check System")
          )
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder()
          .addItems({ media: { url: image.line }, title: "Tohka Hard Check" })
      );
    
    return message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [usageContainer],
      allowedMentions: { repliedUser: false },
    });
  },

  async showError(message, title, content) {
    const errorContainer = createErrorContainer(title, content);
    return message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [errorContainer],
      allowedMentions: { repliedUser: false },
    });
  },

  buildMainContainer(data) {
    const { user, stats } = data;

    const viewRolesButton = new ButtonBuilder()
      .setCustomId('view_all_roles')
      .setLabel(`View All ${stats.totalRoles} Roles`)
      .setStyle(ButtonStyle.Secondary);

    const userInfo = `## ${emoji.clouds} **__Target User__**\n\n` +
      `> ${emoji.arrow} **User:** <@${user.id}>\n` +
      `> ${emoji.arrow} **Username:** \`${user.username}\`\n` +
      `> ${emoji.arrow} **Tag:** \`${user.tag}\`\n` +
      `> ${emoji.arrow} **Account Age:** \`${this.getAccountAge(user.createdTimestamp)}\``;

    const statsInfo = `## ${emoji.clouds} **__Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Guilds:** \`${stats.totalGuilds}\`\n` +
      `> ${emoji.arrow} **Guilds with Roles:** \`${stats.guildsWithRoles}\`\n` +
      `> ${emoji.arrow} **Total Roles:** \`${stats.totalRoles}\`\n` +
      `> ${emoji.arrow} **Unique Roles:** \`${stats.uniqueRoles}\`\n` +
      `> ${emoji.arrow} **Total Permissions:** \`${stats.totalPermissions}\``;

    const rolesInfo = `## ${emoji.clouds} **__Role Analysis__**\n\n` +
      `> ${emoji.arrow} **Total Roles Found:** \`${stats.totalRoles}\`\n` +
      `> ${emoji.arrow} **Unique Role Names:** \`${stats.uniqueRoles}\`\n` +
      `> ${emoji.arrow} **Guilds with Roles:** \`${stats.guildsWithRoles}\``;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Hard Check Results__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${user.username} - Hard Check` 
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
              .setDescription("Statistics")
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(rolesInfo))
          .setButtonAccessory(viewRolesButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Hard Check Complete' })
      );
  },

  buildRolesContainer(data, guildPage = 0, guildsPerPage = 3) {
    const { roles, guildsWithUser } = data;
    
    if (!guildsWithUser || guildsWithUser.length === 0) {
      return new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} No Guilds Found__\n\n> ${emoji.arrow} This user is not a member of any accessible guilds.`));
    }
    
    const totalGuildPages = Math.ceil(guildsWithUser.length / guildsPerPage);
    const startGuild = guildPage * guildsPerPage;
    const endGuild = startGuild + guildsPerPage;
    const currentGuilds = guildsWithUser.slice(startGuild, endGuild);
    
    const rolesInCurrentGuilds = roles ? roles.filter(role => currentGuilds.some(guild => guild.id === role.guildId)) : [];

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
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} User Roles by Guild__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `Roles Analysis - Page ${guildPage + 1}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(navigationInfo))
      .addSeparatorComponents(new SeparatorBuilder());

    this.addGuildRolesToContainer(container, rolesInCurrentGuilds, currentGuilds);
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Roles Analysis Complete' })
      );

    return container;
  },

  addGuildRolesToContainer(container, currentRoles, allGuildsWithUser) {
    const guildGroups = {};
    allGuildsWithUser.forEach(guild => {
      guildGroups[guild.id] = {
        guildName: guild.name,
        guildIcon: guild.iconURL({ dynamic: true, size: 4096 }),
        guildId: guild.id,
        roles: []
      };
    });
    currentRoles.forEach(role => {
      if (guildGroups[role.guildId]) {
        guildGroups[role.guildId].roles.push(role);
      }
    });

    Object.values(guildGroups).forEach((guild, guildIndex) => {
      const allGuildPermissions = [...new Set(guild.roles.flatMap(role => role.permissions))].sort();
      const totalPermissions = allGuildPermissions.length;
      
      let rolesList;
      if (guild.roles.length === 0) {
        rolesList = `> ${emoji.arrow} No additional roles \`(only @everyone)\``;
      } else {
        rolesList = guild.roles.map(role => `> ${emoji.dot} \`${role.name}\``).join('\n');
      }
      
      const guildHeader = `## ${emoji.clouds} **__${guild.guildName}__**\n\n` +
        `> ${emoji.arrow} **Total Roles:** \`${guild.roles.length}\`\n` +
        `> ${emoji.arrow} **Total Permissions:** \`${totalPermissions}\`\n` +
        `> ${emoji.arrow} **Guild ID:** \`${guild.guildId}\``;

      const rolesSection = `## ${emoji.clouds} **__Roles__**\n\n${rolesList}`;

      const allPermissionsButton = new ButtonBuilder()
        .setCustomId(`guild_permissions_${guild.guildId}`)
        .setLabel(`View All ${totalPermissions} Permissions`)
        .setStyle(ButtonStyle.Secondary);

      const rolesSectionWithButton = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(rolesSection))
        .setButtonAccessory(allPermissionsButton);

      const guildSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(guildHeader))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(guild.guildIcon || image.thumbnail)
            .setDescription(`${guild.guildName} Icon`)
        );

      container.addSectionComponents(guildSection);
      container.addSectionComponents(rolesSectionWithButton);
      
      if (guildIndex < Object.keys(guildGroups).length - 1) {
        container.addSeparatorComponents(new SeparatorBuilder());
      }
    });
  },

  buildGuildPermissionsContainer(data, guildId, permissionPage = 0) {
    const { roles, user } = data;
    const guildRoles = roles.filter(role => role.guildId === guildId);
    const guildName = guildRoles[0]?.guildName || 'Unknown Guild';
    
    const allGuildPermissions = [...new Set(guildRoles.flatMap(role => role.permissions))].sort();
    const permissionsPerPage = 25;
    const totalPermissionPages = Math.ceil(allGuildPermissions.length / permissionsPerPage);
    const startPerm = permissionPage * permissionsPerPage;
    const endPerm = startPerm + permissionsPerPage;
    const currentPermissions = allGuildPermissions.slice(startPerm, endPerm);

    const isFirstPage = permissionPage === 0;
    const isLastPage = permissionPage >= totalPermissionPages - 1;

    const buttons = [];
    
    if (allGuildPermissions.length > 25) {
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
      `> ${emoji.arrow} **Total Permissions:** \`${allGuildPermissions.length}\`\n` +
      `> ${emoji.arrow} **Page:** \`${permissionPage + 1}\` / \`${totalPermissionPages}\`\n\n` +
      this.formatPermissions(currentPermissions);

    const backInfo = `> ${emoji.tohka} You wanna go back to role list?`;

    const backSectionButton = new ButtonBuilder()
      .setCustomId(`back_to_roles_${guildId}`)
      .setLabel('Back to Roles')
      .setStyle(ButtonStyle.Secondary);

    const backSection = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(backInfo))
      .setButtonAccessory(backSectionButton);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} ${guildName} Permissions__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${user.username} - ${guildName} Permissions` 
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
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: `${guildName} Permission Analysis` })
      );

    return container;
  },

  formatPermissions(permissions) {
    if (permissions.length === 0) {
      return `> ${emoji.arrow} No permissions found.`;
    }

    const permissionsList = permissions.map(permission => `> ${emoji.dot} \`${permission}\``).join('\n');
    return permissionsList;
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
  }
};