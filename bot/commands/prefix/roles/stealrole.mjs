import {
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  PermissionFlagsBits,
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
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Stealing role...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "stealrole",
  description: "Steal a role from another server (icon, name, color, permissions)",
  category: "roles",
  usage: "stealrole <role_id | @role | role_name> [server_id]",
  aliases: ["cloner", "copyrole", "rolestealer"],
  examples: ["stealrole Admin", "stealrole 123456789", "stealrole Admin 987654321"],
  cooldown: 5,

  async execute(message, args) {
    if (!message.guild) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Server", "This command can only be used in a server!")],
        allowedMentions: { repliedUser: false },
      });
    }

    if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("No Permission", "You need Manage Roles permission to use this command!")],
        allowedMentions: { repliedUser: false },
      });
    }

    if (!args[0]) {
      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Missing Argument", "Please provide a role ID, mention, or name!")],
        allowedMentions: { repliedUser: false },
      });
    }

    const loadingMsg = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [createLoadingContainer()],
      allowedMentions: { repliedUser: false },
    });

    const result = await this.findRole(message, args);
    await sleep(1000);
    
    if (!result.success) {
      return loadingMsg.edit({
        flags: MessageFlags.IsComponentsV2,
        components: [createErrorContainer("Role Not Found", result.error)],
        allowedMentions: { repliedUser: false },
      });
    }

    const previewContainer = await this.buildPreviewContainer(result, message.guild);
    
    await loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [previewContainer],
      allowedMentions: { repliedUser: false },
    });

    const collector = loadingMsg.createMessageComponentCollector({
      time: 300000,
      filter: (i) => i.user.id === message.author.id
    });

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate();
      
      if (interaction.customId === 'create_role') {
        const createResult = await this.createRole(result, message.guild, message.author);
        
        if (!createResult.success) {
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2,
            components: [createErrorContainer("Creation Failed", createResult.error)]
          });
          return;
        }
        
        const successContainer = await this.buildSuccessContainer(createResult, message.guild);
        await interaction.editReply({
          flags: MessageFlags.IsComponentsV2,
          components: [successContainer]
        });
      }
    });

    collector.on('end', () => {});
  },

  async findRole(message, args) {
    const client = message.client;
    const targetGuild = message.guild;
    let sourceGuild = message.guild;
    let roleInput = args.join(" ");
    
    if (args.length > 1 && /^\d+$/.test(args[args.length - 1])) {
      const guildId = args[args.length - 1];
      roleInput = args.slice(0, -1).join(" ");
      
      sourceGuild = client.guilds.cache.get(guildId);
      
      if (!sourceGuild && client.tokenHandler?.tokenManager) {
        const tokenManager = client.tokenHandler.tokenManager;
        const availableClients = tokenManager.getAvailableClients();
        const largestToken = availableClients.reduce((prev, current) => 
          current.guilds.cache.size > prev.guilds.cache.size ? current : prev
        );
        
        if (largestToken) {
          sourceGuild = largestToken.guilds.cache.get(guildId);
        }
      }
      
      if (!sourceGuild) {
        return { success: false, error: "Could not find the source server!" };
      }
    }

    let sourceRole = null;
    
    if (message.mentions.roles.size > 0) {
      sourceRole = message.mentions.roles.first();
    } else if (/^\d+$/.test(roleInput)) {
      sourceRole = sourceGuild.roles.cache.get(roleInput);
    } else {
      sourceRole = sourceGuild.roles.cache.find(r => 
        r.name.toLowerCase() === roleInput.toLowerCase()
      );
    }

    if (!sourceRole) {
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
          sourceRole = searchGuild.roles.cache.get(roleInput);
        } else {
          sourceRole = searchGuild.roles.cache.find(r => 
            r.name.toLowerCase() === roleInput.toLowerCase()
          );
        }
        if (sourceRole) {
          sourceGuild = searchGuild;
          break;
        }
      }
    }

    if (!sourceRole) {
      return { success: false, error: "Could not find that role!" };
    }

    return {
      success: true,
      targetGuild,
      sourceRole: {
        id: sourceRole.id,
        name: sourceRole.name,
        color: sourceRole.hexColor,
        colorInt: sourceRole.color,
        icon: sourceRole.icon,
        iconURL: sourceRole.iconURL?.({ size: 4096 }) || null,
        unicodeEmoji: sourceRole.unicodeEmoji || null,
        permissions: sourceRole.permissions,
        permissionCount: sourceRole.permissions.toArray().length,
        hoist: sourceRole.hoist,
        mentionable: sourceRole.mentionable,
        guildName: sourceGuild.name,
        guildId: sourceGuild.id,
      }
    };
  },

  async createRole(result, targetGuild, author) {
    const { sourceRole } = result;
    
    let iconOption = {};
    if (sourceRole.unicodeEmoji) {
      iconOption.unicodeEmoji = sourceRole.unicodeEmoji;
    } else if (sourceRole.iconURL) {
      iconOption.icon = sourceRole.iconURL;
    }
    
    const newRole = await targetGuild.roles.create({
      name: sourceRole.name,
      color: sourceRole.colorInt,
      hoist: sourceRole.hoist,
      mentionable: sourceRole.mentionable,
      permissions: sourceRole.permissions,
      ...iconOption,
      reason: `Role stolen by ${author.tag}`
    }).catch(error => ({ success: false, error: `Failed to create role: ${error.message}` }));

    if (newRole.success === false) return newRole;

    return {
      success: true,
      sourceRole: result.sourceRole,
      newRole: {
        id: newRole.id,
        name: newRole.name,
        color: newRole.hexColor,
        colorInt: newRole.color,
        icon: newRole.icon,
        iconURL: newRole.iconURL?.({ size: 4096 }) || null,
        unicodeEmoji: newRole.unicodeEmoji || null,
        permissions: newRole.permissions.toArray().length,
        hoist: newRole.hoist,
        mentionable: newRole.mentionable,
      }
    };
  },

  async buildPreviewContainer(result, guild) {
    const { sourceRole } = result;

    const buildRoleInfo = () =>
      `## ${emoji.clouds} **__Role Information__**\n\n` +
      `> ${emoji.arrow} **Name:** \`${sourceRole.name}\`\n` +
      `> ${emoji.arrow} **Server:** \`${sourceRole.guildName}\`\n` +
      `> ${emoji.arrow} **Color:** \`${sourceRole.color}\`\n` +
      `> ${emoji.arrow} **Permissions:** \`${sourceRole.permissionCount}\`\n` +
      `> ${emoji.arrow} **Icon:** ${sourceRole.iconURL ? 'Yes ✓' : 'None'}\n` +
      `> ${emoji.arrow} **Emoji:** ${sourceRole.unicodeEmoji || 'None'}\n` +
      `> ${emoji.arrow} **Hoisted:** \`${sourceRole.hoist ? 'Yes' : 'No'}\`\n` +
      `> ${emoji.arrow} **Mentionable:** \`${sourceRole.mentionable ? 'Yes' : 'No'}\``;

    const createButton = new ButtonBuilder()
      .setCustomId('create_role')
      .setLabel('Create Role')
      .setStyle(ButtonStyle.Secondary);

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Preview__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${sourceRole.name} - Preview` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildRoleInfo()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(sourceRole.iconURL || image.thumbnail)
              .setDescription(`${sourceRole.name} Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder());
    
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${sourceRole.name}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${sourceRole.color}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${sourceRole.permissionCount} Permissions\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());
    const iconEmoji = sourceRole.unicodeEmoji || (sourceRole.iconURL ? 'Has Icon' : 'No Icon');
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${iconEmoji}\u001b[0m\n\`\`\``
    ));
    container.addSeparatorComponents(new SeparatorBuilder());
    const settings = `Hoisted: ${sourceRole.hoist ? 'Yes' : 'No'} | Mentionable: ${sourceRole.mentionable ? 'Yes' : 'No'}`;
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `\`\`\`ansi\n\u001b[2;45m${settings}\u001b[0m\n\`\`\``
    ));

    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *dont tell any one, and i will create this role for u?*`))
          .setButtonAccessory(createButton)
      )
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Preview' })
      );

    return container;
  },

  async buildSuccessContainer(result, guild) {
    const { sourceRole, newRole } = result;

    const buildSourceInfo = () => {
      const ansiContent = sourceRole.colorInt !== 0 
        ? `\`\`\`ansi\n\u001b[2;45m${sourceRole.name}\u001b[0m\n\`\`\`` 
        : `\`\`\`ansi\n${sourceRole.name}\n\`\`\``;
      
      return `## ${emoji.clouds} **__Source Role__**\n\n${ansiContent}\n\n` +
        `> ${emoji.arrow} **Name:** \`${sourceRole.name}\`\n` +
        `> ${emoji.arrow} **Server:** \`${sourceRole.guildName}\`\n` +
        `> ${emoji.arrow} **Color:** \`${sourceRole.color}\``;
    };

    const buildNewRoleInfo = () => {
      const ansiContent = newRole.colorInt !== 0 
        ? `\`\`\`ansi\n\u001b[2;45m${newRole.name}\u001b[0m\n\`\`\`` 
        : `\`\`\`ansi\n${newRole.name}\n\`\`\``;
      
      return `## ${emoji.clouds} **__New Role Created__**\n\n${ansiContent}\n\n` +
        `> ${emoji.arrow} **Name:** \`${newRole.name}\`\n` +
        `> ${emoji.arrow} **Role ID:** \`${newRole.id}\`\n` +
        `> ${emoji.arrow} **Color:** \`${newRole.color}\`\n` +
        `> ${emoji.arrow} **Permissions:** \`${newRole.permissions}\`\n` +
        `> ${emoji.arrow} **Mention:** <@&${newRole.id}>`;
    };

    const buildStats = () =>
      `## ${emoji.clouds} **__Steal Summary__**\n\n` +
      `> ${emoji.arrow} **Copied:** Name, Color, Permissions, Settings\n` +
      `> ${emoji.arrow} **Icon:** ${sourceRole.iconURL ? 'Copied ✓' : 'None'}\n` +
      `> ${emoji.arrow} **Emoji:** ${sourceRole.unicodeEmoji || 'None'}\n` +
      `> ${emoji.arrow} **Status:** Successfully created!`;

    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} Role Stolen Successfully!__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: `${newRole.name} - Stolen` 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(newRole.iconURL || sourceRole.iconURL || image.thumbnail)
              .setDescription(`${newRole.name} Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildSourceInfo()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildNewRoleInfo()))
      .addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Role Steal Complete' })
      );
  }
};
