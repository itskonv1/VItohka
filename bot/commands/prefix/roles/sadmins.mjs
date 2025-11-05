import {
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  PermissionFlagsBits,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const createErrorContainer = (title, content) => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} **${title}**\n\n> ${emoji.arrow} ${content}`));

const createLoadingContainer = () => new ContainerBuilder()
  .setAccentColor(color)
  .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} Analyzing server administrators...`));

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export default {
  name: "sadmins",
  description: "Display server administrators with stealth support",
  category: "roles",
  usage: "sadmins [server_id]",
  aliases: ["admins", "serveradmins"],
  examples: ["sadmins", "sadmins 123456789"],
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

    const staffData = await this.analyzeServerStaff(targetGuild, client);
    await sleep(1000);
    
    return loadingMsg.edit({
      flags: MessageFlags.IsComponentsV2,
      components: [await this.buildStaffContainer(staffData, targetGuild)],
      allowedMentions: { repliedUser: false },
    });
  },

  async analyzeServerStaff(guild, client) {
    let members = guild.members.cache;
    
    if (members.size === 0 && client.tokenHandler?.tokenManager) {
      const tokenManager = client.tokenHandler.tokenManager;
      const availableClients = tokenManager.getAvailableClients();
      
      for (const tokenClient of availableClients) {
        const tokenGuild = tokenClient.guilds.cache.get(guild.id);
        if (tokenGuild) {
          await tokenGuild.members.fetch();
          members = tokenGuild.members.cache;
          if (members.size > 0) break;
        }
      }
    }

    if (members.size === 0) {
      members = await guild.members.fetch();
    }

    const owner = await guild.fetchOwner();
    
    const administrators = members.filter(m => 
      !m.user.bot && 
      m.permissions.has(PermissionFlagsBits.Administrator) && 
      m.id !== owner.id
    );
    

    const botAdmins = members.filter(m => 
      m.user.bot && m.permissions.has(PermissionFlagsBits.Administrator)
    );

    const staffList = {
      owner: {
        id: owner.id,
        user: owner.user,
        username: owner.user.username,
        displayName: owner.displayName,
        avatar: owner.user.displayAvatarURL({ dynamic: true, size: 4096 }),
        joinedAt: owner.joinedAt,
        roles: owner.roles.cache.filter(r => r.id !== guild.id).size,
        permissions: owner.permissions.toArray(),
        status: owner.presence?.status || 'offline'
      },
      administrators: Array.from(administrators.values()).map(admin => ({
        id: admin.id,
        user: admin.user,
        username: admin.user.username,
        displayName: admin.displayName,
        avatar: admin.user.displayAvatarURL({ dynamic: true, size: 4096 }),
        joinedAt: admin.joinedAt,
        roles: admin.roles.cache.filter(r => r.id !== guild.id).size,
        highestRole: admin.roles.highest,
        permissions: admin.permissions.toArray(),
        status: admin.presence?.status || 'offline'
      })),
      botAdmins: Array.from(botAdmins.values()).map(bot => ({
        id: bot.id,
        user: bot.user,
        username: bot.user.username,
        displayName: bot.displayName,
        avatar: bot.user.displayAvatarURL({ dynamic: true, size: 4096 }),
        joinedAt: bot.joinedAt,
        status: bot.presence?.status || 'offline'
      }))
    };

    const stats = {
      totalAdmins: 1 + administrators.size,
      totalBotAdmins: botAdmins.size,
      onlineAdmins: [staffList.owner, ...staffList.administrators]
        .filter(s => s.status === 'online' || s.status === 'idle' || s.status === 'dnd').length,
      offlineAdmins: [staffList.owner, ...staffList.administrators]
        .filter(s => s.status === 'offline').length,
      adminPercentage: members.size > 0 ? ((1 + administrators.size) / members.size * 100).toFixed(1) : 0
    };

    return { staffList, stats };
  },

  async buildStaffContainer(staffData, guild) {
    const { staffList, stats } = staffData;

    const buildStats = () =>
      `## ${emoji.clouds} **__Administrator Statistics__**\n\n` +
      `> ${emoji.arrow} **Total Administrators:** \`${stats.totalAdmins}\`\n` +
      `> ${emoji.arrow} **Bot Admins:** \`${stats.totalBotAdmins}\`\n` +
      `> ${emoji.arrow} **Online:** \`${stats.onlineAdmins}\`\n` +
      `> ${emoji.arrow} **Offline:** \`${stats.offlineAdmins}\`\n` +
      `> ${emoji.arrow} **Admin Ratio:** \`${stats.adminPercentage}%\``;

    const buildOwner = () =>
      `## ${emoji.clouds} **__Server Owner__**\n\n` +
      `> ${emoji.arrow} ${staffList.owner.user}\n` +
      `> ${emoji.arrow} **Display Name:** \`${staffList.owner.displayName}\`\n` +
      `> ${emoji.arrow} **Joined:** <t:${Math.floor(staffList.owner.joinedAt.getTime() / 1000)}:R>\n` +
      `> ${emoji.arrow} **Roles:** \`${staffList.owner.roles}\`\n` +
      `> ${emoji.arrow} **Status:** \`${staffList.owner.status}\``;

    const buildAdministrators = () => {
      if (staffList.administrators.length === 0) {
        return `## ${emoji.clouds} **__Administrators__**\n\n> ${emoji.arrow} No additional administrators found.`;
      }
      
      const adminList = staffList.administrators.slice(0, 15);
      return `## ${emoji.clouds} **__${staffList.administrators.length} Administrators__**\n\n` +
        adminList.map((admin, index) => 
          `> ${emoji.dot} **${index + 1}.** ${admin.user} - ${admin.highestRole} - \`${admin.status}\``
        ).join('\n') +
        (staffList.administrators.length > 15 ? `\n\n> ${emoji.arrow} *And ${staffList.administrators.length - 15} more...*` : '');
    };


    const buildBotAdmins = () => {
      if (staffList.botAdmins.length === 0) {
        return '';
      }
      
      return `## ${emoji.clouds} **__Bot Administrators__**\n\n` +
        staffList.botAdmins.slice(0, 10).map((bot, index) => 
          `> ${emoji.dot} **${index + 1}.** ${bot.user} - \`${bot.status}\``
        ).join('\n');
    };

    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __Server${emoji.title}Administrators__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ 
        media: { url: image.main }, 
        title: guild.name 
      }))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(
        new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildOwner()))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(guild.iconURL({ dynamic: true, size: 4096 }) || image.thumbnail)
              .setDescription(`${guild.name}'s Server Icon`)
          )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStats()))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildAdministrators()));

    if (staffList.botAdmins.length > 0) {
      container
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildBotAdmins()));
    }

    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems({ media: { url: image.line }, title: 'Administrator Analysis Complete' })
    );

    return container;
  }
};
