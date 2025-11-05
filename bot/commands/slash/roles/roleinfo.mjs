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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing role data...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  data: new SlashCommandBuilder()
    .setName("roleinfo")
    .setDescription("Detailed information about a server role with stealth support")
    .addStringOption(option =>
      option
        .setName("role")
        .setDescription("Role ID, mention, or name to get information about")
        .setRequired(false)
    ),
  category: "roles",
  cooldown: 3,
  async execute(interaction) {
    if (!interaction.guild) {
      return await interaction.reply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const roleInput = interaction.options.getString("role");

    const loadingMsg = await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const roleData = await this.analyzeRole(interaction, roleInput);
    await sleep(1000);
    
    if (!roleData) {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Role Not Found", "Could not find that role in this server!")],
        allowedMentions: { repliedUser: false }
      });
    }
    if (roleData.type === 'all_roles') {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [roleData.container],
        allowedMentions: { repliedUser: false }
      });
    }

    if (roleData.type === 'error') {
      return interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [roleData.container],
        allowedMentions: { repliedUser: false }
      });
    }
    
    const container = await this.buildRoleContainer(roleData, interaction.guild);
    
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser: false }
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === interaction.user.id
    });

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();
      
      if (interaction.customId === 'back_to_main') {
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [container]
        });
        return;
      }
      
      if (interaction.customId.startsWith('role_permissions_')) {
        const permContainer = this.buildPermissionsContainer(roleData);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [permContainer]
        });
      }
      
      if (interaction.customId.startsWith('role_members_')) {
        const memberContainer = this.buildMembersContainer(roleData);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [memberContainer]
        });
      }
    });

    collector.on('end', () => {});
  },

  async analyzeRole(interaction, roleInput) {
    const guild = interaction.guild;
    const client = interaction.client;
    if (!roleInput) {
      return this.showAllRoles(guild);
    }
    
    let role = null;
    let foundGuild = guild;
    if (/^\d+$/.test(roleInput)) {
      role = guild.roles.cache.get(roleInput);
    } else {
      role = guild.roles.cache.find(r => 
        r.name.toLowerCase() === roleInput.toLowerCase()
      );
    }
    
    if (!role) {
      const allGuilds = [];
      
      client.guilds.cache.forEach(g => allGuilds.push(g));
      
      if (client.tokenHandler?.tokenManager) {
        const tokenManager = client.tokenHandler.tokenManager;
        const availableClients = tokenManager.getAvailableClients();
        
        if (availableClients.length > 0) {
          const largestToken = availableClients.reduce((prev, current) => 
            current.guilds.cache.size > prev.guilds.cache.size ? current : prev
          );
          
          largestToken.guilds.cache.forEach(g => {
            if (!allGuilds.find(existing => existing.id === g.id)) {
              allGuilds.push(g);
            }
          });
        }
      }
      
      for (const searchGuild of allGuilds) {
        if (/^\d+$/.test(roleInput)) {
          role = searchGuild.roles.cache.get(roleInput);
        } else {
          role = searchGuild.roles.cache.find(r => 
            r.name.toLowerCase() === roleInput.toLowerCase()
          );
        }
        if (role) {
          foundGuild = searchGuild;
          break;
        }
      }
    }
    
    if (!role) return null;

    const roleMembers = foundGuild.members.cache.filter(m => m.roles.cache.has(role.id));
    const memberCount = roleMembers.size;
    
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
      memberCount: memberCount,
      permissionCount: permissions.length,
      keyPermissions: keyPermissions,
      allPermissions: permissions,
      isEveryone: role.id === foundGuild.id,
      isBot: role.tags?.botId ? true : false,
      isBooster: role.tags?.premiumSubscriberRole ? true : false,
      isIntegration: role.tags?.integrationId ? true : false
    };

    const hierarchy = {
      position: role.position,
      totalRoles: foundGuild.roles.cache.size,
      higherRoles: foundGuild.roles.cache.filter(r => r.position > role.position).size,
      lowerRoles: foundGuild.roles.cache.filter(r => r.position < role.position).size,
      displayPosition: foundGuild.roles.cache.size - role.position,
      canManage: foundGuild.members.me ? foundGuild.members.me.roles.highest.position > role.position : false
    };

    return { basic, stats, hierarchy, members: roleMembers, foundGuild };
  },

  async buildRoleContainer(roleData, guild) {
    const { basic, stats, hierarchy } = roleData;

    const buildBasicInfo = () =>
      `## ${emoji.clouds} **__Role Overview__**\n\n` +
      `> ${emoji.arrow} **Name:** \`${basic.name}\`\n` +
      `> ${emoji.arrow} **Server:** \`${basic.guildName}\`\n` +
      `> ${emoji.arrow} **Server ID:** \`${basic.guildId}\`\n` +
      `> ${emoji.arrow} **ID:** \`${basic.id}\`\n` +
      `> ${emoji.arrow} **Color:** \`${basic.color}\`\n` +
      `> ${emoji.arrow} **Position:** \`#${hierarchy.displayPosition}\`\n` +
      `> ${emoji.arrow} **Created:** <t:${Math.floor(basic.created.getTime() / 1000)}:F>\n` +
      `> ${emoji.arrow} **Hoisted:** \`${basic.hoist ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Mentionable:** \`${basic.mentionable ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Managed:** \`${basic.managed ? 'Yes' : 'No'}\``;

    const buildStats = () =>
      `## ${emoji.clouds} **__Role Statistics__**\n\n` +
      `> ${emoji.arrow} **Members:** \`${stats.memberCount}\`\n` +
      `> ${emoji.arrow} **Permissions:** \`${stats.permissionCount}\`\n` +
      `> ${emoji.arrow} **Key Permissions:** \`${stats.keyPermissions.length}\``;

    const buildHierarchy = () =>
      `## ${emoji.clouds} **__Role Hierarchy__**\n\n` +
      `> ${emoji.arrow} **Position:** \`#${hierarchy.displayPosition}\` of \`#${hierarchy.totalRoles}\`\n` +
      `> ${emoji.arrow} **Higher Roles:** \`${hierarchy.higherRoles}\`\n` +
      `> ${emoji.arrow} **Lower Roles:** \`${hierarchy.lowerRoles}\`\n` +
      `> ${emoji.arrow} **Bot Can Manage:** \`${hierarchy.canManage ? 'Yes' : 'No'}\``;

    const permissionsButton = new ButtonBuilder()
      .setCustomId(`role_permissions_${basic.id}`)
      .setLabel(`View All ${stats.permissionCount} Permissions`)
      .setStyle(ButtonStyle.Secondary);

    const membersButton = new ButtonBuilder()
      .setCustomId(`role_members_${basic.id}`)
      .setLabel(`View ${stats.memberCount} Members`)
      .setStyle(ButtonStyle.Secondary);

    const buttonRow = new ActionRowBuilder().addComponents(permissionsButton, membersButton);

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Information__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${basic.name} - ${basic.guildName}` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.icon || image.thumbnail)
              .setDescription(`${basic.name} Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBasicInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.guildIcon || image.thumbnail)
              .setDescription(`${basic.guildName}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildHierarchy()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(buttonRow)
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Analysis Complete' })
      );
  },

  buildPermissionsContainer(roleData) {
    const { basic, stats } = roleData;
    
    const allPermissions = stats.allPermissions || [];
    const permList = allPermissions.length > 0 
      ? allPermissions.map((perm, index) => `> ${emoji.dot} **${index + 1}.** \`${perm}\``).join('\n')
      : `> ${emoji.arrow} No permissions found.`;

    const mainButton = new ButtonBuilder()
      .setCustomId('back_to_main')
      .setLabel('Main')
      .setStyle(ButtonStyle.Secondary);

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} All Permissions__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${basic.name} - Permissions` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Permission Summary__**\n\n` +
            `> ${emoji.arrow} **Total Permissions:** \`${allPermissions.length}\`\n` +
            `> ${emoji.arrow} **Role:** \`${basic.name}\`\n` +
            `> ${emoji.arrow} **Server:** \`${basic.guildName}\``
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.guildIcon || image.thumbnail)
              .setDescription(`${basic.guildName}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# ${emoji.clouds} **__${allPermissions.length} Permissions__**\n\n${permList}`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *u wanna goo back to main?*`))
          .setButtonAccessory(mainButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Permissions List' })
      );
  },

  buildMembersContainer(roleData) {
    const { basic, members } = roleData;
    
    const memberArray = Array.from(members.values());
    const memberList = memberArray.length > 0
      ? memberArray.slice(0, 50).map((member, index) => {
          const username = member.user?.username || member.username || 'Unknown';
          const userId = member.id || member.user?.id || 'Unknown';
          return `> ${emoji.dot} **${index + 1}.** <@${userId}> - \`${username}\``;
        }).join('\n') + (memberArray.length > 50 ? `\n\n> ${emoji.arrow} *And ${memberArray.length - 50} more members...*` : '')
      : `> ${emoji.arrow} No members found with this role.`;

    const mainButton = new ButtonBuilder()
      .setCustomId('back_to_main')
      .setLabel('Main')
      .setStyle(ButtonStyle.Secondary);

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Members__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${basic.name} - Members` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__Member Summary__**\n\n` +
            `> ${emoji.arrow} **Total Members:** \`${memberArray.length}\`\n` +
            `> ${emoji.arrow} **Role:** \`${basic.name}\`\n` +
            `> ${emoji.arrow} **Server:** \`${basic.guildName}\`\n` +
            `> ${emoji.arrow} **Showing:** \`${Math.min(50, memberArray.length)}\` members`
          ))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(basic.guildIcon || image.thumbnail)
              .setDescription(`${basic.guildName}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# ${emoji.clouds} **__${memberArray.length} Members__**\n\n${memberList}`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *u wanna goo back to main?*`))
          .setButtonAccessory(mainButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Members List' })
      );
  },

  showAllRoles(guild) {
    const roles = guild.roles.cache
      .filter(role => role.id !== guild.id) 
      .sort((a, b) => b.position - a.position);

    if (roles.size === 0) {
      return {
        type: 'error',
        container: createErrorContainer("No Roles", "This server has no additional roles besides @everyone.")
      };
    }

    const rolesPerPage = 10;
    const totalPages = Math.ceil(roles.size / rolesPerPage);
    const currentPage = 0;
    const currentRoles = Array.from(roles.values()).slice(0, rolesPerPage);

    const roleList = currentRoles.map((role, index) => {
      const memberCount = role.members.size;
      const position = role.position;
      const color = role.hexColor;
      const mentionable = role.mentionable ? 'Yes' : 'No';
      const hoist = role.hoist ? 'Yes' : 'No';
      const managed = role.managed ? 'Yes' : 'No';
      
      return `## ${emoji.clouds} **__${role.name}__**\n\n` +
        `> ${emoji.arrow} **ID:** \`${role.id}\`\n` +
        `> ${emoji.arrow} **Position:** \`${position}\`\n` +
        `> ${emoji.arrow} **Members:** \`${memberCount}\`\n` +
        `> ${emoji.arrow} **Color:** \`${color}\`\n` +
        `> ${emoji.arrow} **Mentionable:** \`${mentionable}\`\n` +
        `> ${emoji.arrow} **Hoisted:** \`${hoist}\`\n` +
        `> ${emoji.arrow} **Managed:** \`${managed}\`\n` +
        `> ${emoji.arrow} **Created:** <t:${Math.floor(role.createdTimestamp / 1000)}:R>`;
    }).join('\n\n');

    const header = `# __${emoji.title} All Server Roles__\n\n` +
      `> ${emoji.arrow} **Total Roles:** \`${roles.size}\`\n` +
      `> ${emoji.arrow} **Page:** \`${currentPage + 1}\` / \`${totalPages}\`\n\n` +
      `> ${emoji.tohka} *Click on a role to get detailed information!*`;

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(header))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
        media: { url: image.main },
        title: `${guild.name} - All Roles`
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(roleList))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Server Roles List' })
      );

    return {
      type: 'all_roles',
      container,
      roles: Array.from(roles.values()),
      currentPage,
      totalPages
    };
  }
};


