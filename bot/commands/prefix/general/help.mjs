import {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  MediaGalleryBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

export class AdvancedHelpSystem {
  constructor() {
    this.cache = new Map();
    this.analytics = new Map();
    this.searchIndex = new Map();
    this.initializeSearchIndex();
  }
  async initializeSearchIndex(client = null) {
    if (!client?.commandHandler) return;

    this.searchIndex.clear();

    const prefixCommands = client.commandHandler.getAllPrefixCommands?.() || [];

    const normalize = (cmd) => {
      const name = cmd.name;
      if (!name || typeof name !== 'string' || name.trim() === '') return null;
      return {
        name: name.trim(),
        description: (cmd.description || '').trim(),
        category: (cmd.category || 'general').toLowerCase(),
        aliases: Array.isArray(cmd.aliases) ? cmd.aliases : [],
        tags: Array.isArray(cmd.tags) ? cmd.tags : [],
        cooldown: typeof cmd.cooldown === 'number' ? cmd.cooldown : 0,
        isAdmin: !!cmd.isAdmin,
        isOwner: !!cmd.isOwner,
        isPremium: !!cmd.isPremium,
        commandType: 'prefix',
        usage: cmd.usage || `${client.config?.bot?.prefix || '-'}${name.trim()}`,
        raw: cmd,
      };
    };

    const normalized = prefixCommands.map(normalize).filter(Boolean);
    const unique = [];
    const seen = new Set();
    for (const cmd of normalized) {
      if (!seen.has(cmd.name)) {
        seen.add(cmd.name);
        unique.push(cmd);
      }
    }

    for (const n of unique) {
      const searchTerms = [
        n.name.toLowerCase(),
        n.description.toLowerCase(),
        n.category,
        ...n.aliases.map(a => a.toLowerCase()),
        ...n.tags.map(t => t.toLowerCase()),
      ];
      this.searchIndex.set(`${n.commandType}:${n.name}`, {
        command: n,
        searchTerms,
        category: n.category,
      });
    }
  }
  trackAnalytics(userId, action, data = {}) {
    if (!this.analytics.has(userId)) {
      this.analytics.set(userId, {
        totalInteractions: 0,
        categoriesViewed: new Set(),
        commandsSearched: new Set(),
        lastInteraction: Date.now(),
        sessionStart: Date.now()
      });
    }
    const userAnalytics = this.analytics.get(userId);
    userAnalytics.totalInteractions++;
    userAnalytics.lastInteraction = Date.now();
    switch (action) {
      case 'view_category':
        userAnalytics.categoriesViewed.add(data.category);
        break;
      case 'search_command':
        userAnalytics.commandsSearched.add(data.query);
        break;
      case 'view_command':
        userAnalytics.commandsSearched.add(data.command);
        break;
    }
  }
  searchCommands(query, limit = 5) {
    const results = [];
    const searchQuery = query.toLowerCase();
    for (const [commandName, indexData] of this.searchIndex) {
      const relevance = this.calculateRelevance(searchQuery, indexData.searchTerms);
      if (relevance > 0) {
        results.push({
          ...indexData.command,
          relevance,
          category: indexData.category
        });
      }
    }
    return results
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, limit);
  }
  calculateRelevance(query, searchTerms) {
    let relevance = 0;
    const queryWords = query.split(' ');
    queryWords.forEach(word => {
      searchTerms.forEach(term => {
        if (term.includes(word)) {
          relevance += 1;
        }
        if (term === word) {
          relevance += 3;
        }
      });
    });
    return relevance;
  }
  getCommandsFromCategory(category, client = null) {
    if (!client?.commandHandler) return [];

    const prefixCommands = client.commandHandler.getAllPrefixCommands?.() || [];

    const normalize = (cmd) => {
      const name = cmd.name;
      if (!name || typeof name !== 'string' || name.trim() === '') return null;
      return {
        name: name.trim(),
        description: (cmd.description || 'No description').trim(),
        category: (cmd.category || 'general').toLowerCase(),
        aliases: Array.isArray(cmd.aliases) ? cmd.aliases : [],
        cooldown: typeof cmd.cooldown === 'number' ? cmd.cooldown : 0,
        isAdmin: !!cmd.isAdmin,
        isPremium: !!cmd.isPremium,
        commandType: 'prefix',
        usage: cmd.usage || `${client.config?.bot?.prefix || '-'}${name.trim()}`,
      };
    };

    const normalized = prefixCommands.map(normalize).filter(Boolean);
    const filtered = normalized.filter(cmd => (cmd.category || 'general') === category);
    const unique = [];
    const seen = new Set();
    for (const cmd of filtered) {
      if (!seen.has(cmd.name)) {
        seen.add(cmd.name);
        unique.push(cmd);
      }
    }

    return unique;
  }
  
  getCategories(client = null) {
    if (!client?.commandHandler) return ['general'];
    const categories = new Set();
    const prefixCommands = client.commandHandler.getAllPrefixCommands?.() || [];
    prefixCommands.forEach(cmd => categories.add(cmd.category || 'general'));
    return Array.from(categories);
  }
  getCommandStats() {
    const totalCommands = this.searchIndex.size;
    const totalCategories = new Set(Array.from(this.searchIndex.values()).map(v => v.category)).size;
    const totalUsers = this.analytics.size;
    const totalInteractions = Array.from(this.analytics.values()).reduce((sum, data) => sum + data.totalInteractions, 0);
    return {
      totalCommands,
      totalCategories,
      totalUsers,
      totalInteractions,
      averageInteractionsPerUser: totalUsers > 0 ? (totalInteractions / totalUsers).toFixed(2) : 0
    };
  }
  getCategoryDescription(category) {
    const descriptions = {
      general: "Essential commands for basic bot interaction",
      tohka: "Tohka-specific commands and features",
      dev: "Developer and administrative commands"
    };
    return descriptions[category] || "Various utility commands";
  }
}
let helpSystem;
export default {
  name: "help",
  description: "Show Tohka's comprehensive help guide with advanced features",
  category: "general",
  cooldown: 3,
  aliases: ["h", "commands", "cmd"],
  usage: `-help [category|command]`,
  examples: [
    `-help`,
    `-help tohka`,
    `-help ping`,
    
  ],
  permissions: [],
  async execute(message, args) {
    const { guild, client, author } = message;
    if (!helpSystem) {
      helpSystem = new AdvancedHelpSystem();
    }
    await helpSystem.initializeSearchIndex(client);
    const query = (args && args.length > 0) ? args.join(' ').trim() : '';
    if (query) {
      const cleanedQuery = query.startsWith('/') ? query.slice(1) : query;
      const categories = helpSystem.getCategories(client);
      const matchedCategory = categories.find(c => c.toLowerCase() === cleanedQuery.toLowerCase());
      if (matchedCategory) {
        helpSystem.trackAnalytics(author.id, 'view_category', { category: matchedCategory });
        return await showSimpleCategoryPage(message, matchedCategory, client);
      }

      let foundCmd = client.commandHandler?.getPrefixCommand?.(cleanedQuery);
      let normalized = null;
      if (foundCmd) {
        normalized = {
          name: foundCmd.name,
          description: foundCmd.description || 'No description',
          category: foundCmd.category || 'general',
          cooldown: typeof foundCmd.cooldown === 'number' ? foundCmd.cooldown : 0,
          aliases: Array.isArray(foundCmd.aliases) ? foundCmd.aliases : [],
          isAdmin: !!foundCmd.isAdmin,
          isOwner: !!foundCmd.isOwner,
          isPremium: !!foundCmd.isPremium,
          usage: foundCmd.usage || `${client.config?.bot?.prefix || '-'}${foundCmd.name}`,
          examples: Array.isArray(foundCmd.examples) ? foundCmd.examples : [],
        };
      }

      if (!normalized) {
        const searchResults = helpSystem.searchCommands(query, 5);
        if (searchResults.length > 0) {
          const suggestions = searchResults.map(cmd => `\`${cmd.usage}\` - ${cmd.description}`).join('\n');
          const container = new ContainerBuilder()
            .setAccentColor(color)
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `# __${emoji.title} Command Not Found__\n\n` +
                `> ${emoji.arrow} The command \`${query}\` was not found.\n\n` +
                `# __${emoji.clouds} Did you mean?__\n` +
                `${suggestions}\n\n` +
                `> ${emoji.tohka} Use \`${client.config?.bot?.prefix || "-"}help\` to see all available commands.`
              )
            );
          return message.reply({
            flags: MessageFlags.IsComponentsV2,
            components: [container],
            allowedMentions: { repliedUser:false },
          });
        } else {
          const container = new ContainerBuilder()
            .setAccentColor(color)
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `# __${emoji.title} Command Not Found__\n\n` +
                `> ${emoji.arrow} The command \`${query}\` was not found.\n` +
                `> ${emoji.arrow} Use \`${client.config?.bot?.prefix || "-"}help\` to see all available commands.`
              )
            );
          return message.reply({
            flags: MessageFlags.IsComponentsV2,
            components: [container],
            allowedMentions: { repliedUser:false },
          });
        }
      }

      if (normalized) {
        helpSystem.trackAnalytics(author.id, 'view_command', { command: normalized.name });
        return await showAdvancedCommandHelp(message, normalized, client);
      }
    }

    return await showAdvancedGeneralHelp(message, client);
  },
};
async function showAdvancedGeneralHelp(message, client) {
  const stats = helpSystem.getCommandStats();
  const helpImage = image.main;
  const themeImage = new MediaGalleryBuilder().addItems([
    {
      media: { url: helpImage },
      title: `${emoji.title} Tohka Help Center`,
      subtitle: "Advanced Discord Checkbot",
    },
  ]);
  const thumbnailImage = image.thumbnail;
  const categories = helpSystem.getCategories(client);
  const categorySelect = new StringSelectMenuBuilder()
    .setCustomId("help_category")
    .setPlaceholder("Select a category to explore commands")
    .addOptions(
      await Promise.all(categories.map(async (category) => {
        const categoryCommands = helpSystem.getCommandsFromCategory(category, client);
        return new StringSelectMenuOptionBuilder()
          .setLabel(`${category.charAt(0).toUpperCase() + category.slice(1)} Commands`)
          .setDescription(`${categoryCommands.length} commands • ${helpSystem.getCategoryDescription(category)}`)
          .setValue(category)
          .setEmoji(emoji.stars);
      }))
    );
  const actionRow = new ActionRowBuilder().addComponents(categorySelect);
  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# __${emoji.title}Tohka Help__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
      `## ${emoji.tohkacomment} **__about tohka__**\n` +
      `> tohka is an advanced discord checkbot with ai integration has his own brain made to give u all server and user info with features like guild analysis, user stats, voice channel monitoring and interactive stuff, tohka turns ur discord into an info hub`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__System Statistics__**\n` +
          `> ${emoji.arrow} **Total Commands:** \`${stats.totalCommands}\`\n` +
          `> ${emoji.arrow} **Categories:** \`${stats.totalCategories}\`\n` +
          `> ${emoji.arrow} **Active Users:** \`${stats.totalUsers}\`\n` +
          `> ${emoji.arrow} **Total Interactions:** \`${stats.totalInteractions}\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Key Features__**\n` +
          `> ${emoji.dot} **__Guild Information__**:*Detailed server statistics*\n` +
          `> ${emoji.dot} **__User Analysis__**:*Comprehensive user profiles*\n` +
          `> ${emoji.dot} **__Voice Monitoring__**:*Realtime voice channel tracking*\n` +
          `> ${emoji.dot} **__Interactive Components__**:*Beautiful interfaces*\n` +
          `> ${emoji.dot} **__Performance Monitoring__**:*System and bot statistics*\n` +
          `> ${emoji.dot} **__Developer Tools__**:*Advanced bot management*\n` +
          `> ${emoji.dot} **__Real-time Data__**:*Live server and user information*\n`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Invite me")
          .setStyle(ButtonStyle.Link)
          .setURL(
            "https://discord.com/api/oauth2/authorize?client_id=" +
              message.client.user.id +
              "&permissions=8&scope=bot%20applications.commands"
          ),
        new ButtonBuilder()
          .setLabel("Support")
          .setStyle(ButtonStyle.Link)
          .setURL("https://discord.gg/vihub")
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(actionRow)
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `> ${emoji.tohka} *Tohka is ready to help you explore Discord!*`
      )
    );
  const sentMessage = await message.reply({
    flags: MessageFlags.IsComponentsV2,
    components: [container],
    allowedMentions: { repliedUser:false },
  });
  const collector = sentMessage.createMessageComponentCollector({
    time: 600000,
    filter: (i) => i.user.id === message.author.id
  });
  collector.on("collect", async (interaction) => {
    if (interaction.isStringSelectMenu() && interaction.customId === "help_category") {
      const selectedCategory = interaction.values[0];
      if (selectedCategory) {
        helpSystem.trackAnalytics(interaction.user.id, 'view_category', { category: selectedCategory });
        await showCategoryPage(interaction, selectedCategory, client);
      }
    } else if (interaction.isButton() && interaction.customId === "help_main") {
      await showMainHelpPage(interaction, client);
    }
  });
  return sentMessage;
}
async function showMainHelpPage(interaction, client) {
  const stats = helpSystem.getCommandStats();
  const helpImage = image.main;
  const themeImage = new MediaGalleryBuilder().addItems([
    {
      media: { url: helpImage },
      title: `${emoji.title} Tohka Help`,
      subtitle: "Advanced Discord Checkbot",
      },
    ]);
  const thumbnailImage = image.thumbnail;
  const categories = helpSystem.getCategories(client);
  const categorySelect = new StringSelectMenuBuilder()
      .setCustomId("help_category")
    .setPlaceholder("Select a category to explore commands")
      .addOptions(
        categories.map((category) => {
          const categoryCommands = helpSystem.getCommandsFromCategory(category, client);
          return new StringSelectMenuOptionBuilder()
            .setLabel(`${category.charAt(0).toUpperCase() + category.slice(1)} Commands`)
            .setDescription(`${categoryCommands.length} commands • ${helpSystem.getCategoryDescription(category)}`)
            .setValue(category)
            .setEmoji(emoji.stars);
        })
      );
  const actionRow = new ActionRowBuilder().addComponents(categorySelect);
    const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# __${emoji.title} Tohka Help__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${emoji.tohkacomment} **__about tohka__**\n` +
          `> tohka is an advanced discord checkbot with ai integration has his own brain made to give u all server and user info with features like guild analysis, user stats, voice channel monitoring and interactive stuff, tohka turns ur discord into an info hub`
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__System Statistics__**\n` +
              `> ${emoji.arrow} **Total Commands:** \`${stats.totalCommands}\`\n` +
              `> ${emoji.arrow} **Categories:** \`${stats.totalCategories}\`\n` +
              `> ${emoji.arrow} **Active Users:** \`${stats.totalUsers}\`\n` +
              `> ${emoji.arrow} **Total Interactions:** \`${stats.totalInteractions}\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Key Features__**\n` +
          `> ${emoji.dot} **__Guild Information__**:*Detailed server statistics*\n` +
          `> ${emoji.dot} **__User Analysis__**:*Comprehensive user profiles*\n` +
          `> ${emoji.dot} **__Voice Monitoring__**:*Realtime voice channel tracking*\n` +
          `> ${emoji.dot} **__Interactive Components__**:*Beautiful interfaces*\n` +
          `> ${emoji.dot} **__Performance Monitoring__**:*System and bot statistics*\n` +
          `> ${emoji.dot} **__Developer Tools__**:*Advanced bot management*\n` +
          `> ${emoji.dot} **__Real-time Data__**:*Live server and user information*\n`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Invite me")
          .setStyle(ButtonStyle.Link)
          .setURL(
            "https://discord.com/api/oauth2/authorize?client_id=" +
              interaction.client.user.id +
              "&permissions=8&scope=bot%20applications.commands"
          ),
        new ButtonBuilder()
          .setLabel("Support")
          .setStyle(ButtonStyle.Link)
          .setURL("https://discord.gg/vihub")
        )
      )
      .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(actionRow)
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
        `> ${emoji.tohka} *Tohka is ready to help you explore Discord!*`
      )
    );
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { repliedUser:false },
    });
}
async function showSimpleCategoryPage(message, categoryName, client) {
  const categories = helpSystem.getCategories(client);
  let foundCategory = null;
  for (const category of categories) {
    if (category.toLowerCase() === categoryName.toLowerCase()) {
      foundCategory = category;
          break;
        }
  }
  if (!foundCategory) {
    const errorContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Category Not Found__\n\n` +
            `> ${emoji.arrow} The category \`${categoryName}\` was not found.\n` +
            `> ${emoji.arrow} Use \`${client.config?.bot?.prefix || "-"}help\` to see all available categories.`
        )
      );
    return message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [errorContainer],
      allowedMentions: { repliedUser:false },
    });
  }
  const commands = helpSystem.getCommandsFromCategory(foundCategory, client);
  const categoryStats = {
    totalCommands: commands.length,
    adminCommands: commands.filter(cmd => cmd.isAdmin).length,
    premiumCommands: commands.filter(cmd => cmd.isPremium).length,
    averageCooldown: commands.reduce((sum, cmd) => sum + cmd.cooldown, 0) / commands.length
  };
  const helpImage = image.main;
  const themeImage = new MediaGalleryBuilder().addItems([
    {
      media: { url: helpImage },
      title: `${emoji.title} ${foundCategory.charAt(0).toUpperCase() + foundCategory.slice(1)} Commands`,
      subtitle: "Advanced Discord Checkbot",
    },
  ]);
  const thumbnailImage = image.thumbnail;
  const commandsList = commands
    .map((cmd) => {
      const badges = [];
      if (cmd.isAdmin) badges.push(emoji.stars);
      if (cmd.isPremium) badges.push(emoji.stars);
      const aliases = cmd.aliases && cmd.aliases.length > 0 
        ? ` [${cmd.aliases.map(alias => `**__${alias}__**`).join(', ')}]` 
        : '';
      const usage = `${client.config?.bot?.prefix || "-"}${cmd.name}`;
      return `> ${emoji.dot} \`${usage}\`${aliases} ${badges.join('')}\n *${cmd.description}*`;
    })
    .join("\n");
  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# __${emoji.title} ${foundCategory.charAt(0).toUpperCase() + foundCategory.slice(1)} Commands__`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent( 
              `> ${emoji.arrow} **__Total Commands:__** \`${categoryStats.totalCommands}\`\n` +
              `> ${emoji.arrow} **__Admin Commands:__** \`${categoryStats.adminCommands}\`\n` +
              `> ${emoji.arrow} **__Premium Commands:__** \`${categoryStats.premiumCommands}\`\n` +
              `> ${emoji.arrow} **__Average Cooldown:__** \`${categoryStats.averageCooldown.toFixed(1)}s\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
        )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# __${emoji.clouds} Commands__\n` +
          `${commandsList}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `> ${emoji.tohka} *Use \`${client.config?.bot?.prefix || "-"}help\` to get the full interactive menu*`
      )
    );
  return message.reply({
    flags: MessageFlags.IsComponentsV2,
    components: [container],
    allowedMentions: { repliedUser:false },
  });
}
async function showCategoryPage(interaction, categoryName, client) {
  const categories = helpSystem.getCategories(client);
  let foundCategory = null;
  for (const category of categories) {
    if (category.toLowerCase() === categoryName.toLowerCase()) {
      foundCategory = category;
      break;
    }
  }
  if (!foundCategory) {
    const errorContainer = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# __${emoji.title} Category Not Found__\n\n` +
            `> ${emoji.arrow} The category \`${categoryName}\` was not found.\n` +
            `> ${emoji.arrow} Use \`${client.config?.bot?.prefix || "-"}help\` to see all available categories.`
        )
      );
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [errorContainer],
      allowedMentions: { repliedUser:false },
    });
    return;
  }
  const commands = helpSystem.getCommandsFromCategory(foundCategory, client);
  const categoryStats = {
    totalCommands: commands.length,
    adminCommands: commands.filter(cmd => cmd.isAdmin).length,
    premiumCommands: commands.filter(cmd => cmd.isPremium).length,
    averageCooldown: commands.reduce((sum, cmd) => sum + cmd.cooldown, 0) / commands.length
  };
  const helpImage = image.main;
  const themeImage = new MediaGalleryBuilder().addItems([
    {
      media: { url: helpImage },
      title: `${emoji.title} ${foundCategory.charAt(0).toUpperCase() + foundCategory.slice(1)} Commands`,
      subtitle: "Advanced Discord Checkbot",
    },
  ]);
  const thumbnailImage = image.thumbnail;
  const commandsList = commands
    .map((cmd) => {
      const badges = [];
      if (cmd.isAdmin) badges.push(emoji.stars);
      if (cmd.isPremium) badges.push(emoji.stars);
      const aliases = cmd.aliases && cmd.aliases.length > 0 
        ? ` [${cmd.aliases.map(alias => `**__${alias}__**`).join(', ')}]` 
        : '';
      const usage = `${client.config?.bot?.prefix || "-"}${cmd.name}`;
      return `> ${emoji.dot} \`${usage}\`${aliases} ${badges.join('')}\n *${cmd.description}*`;
    })
    .join("\n");
  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# __${emoji.title} ${foundCategory.charAt(0).toUpperCase() + foundCategory.slice(1)} Commands__`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# __${emoji.clouds} Category Statistics__`
      )
    )
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent( 
              `> ${emoji.arrow} **__Total Commands:__** \`${categoryStats.totalCommands}\`\n` +
              `> ${emoji.arrow} **__Admin Commands:__** \`${categoryStats.adminCommands}\`\n` +
              `> ${emoji.arrow} **__Premium Commands:__** \`${categoryStats.premiumCommands}\`\n` +
              `> ${emoji.arrow} **__Average Cooldown:__** \`${categoryStats.averageCooldown.toFixed(1)}s\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbnailImage)
        )
    )
    .addSeparatorComponents(new SeparatorBuilder())
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
          `# __${emoji.clouds} Commands__\n` +
          `${commandsList}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
    .setCustomId("help_category")
          .setPlaceholder("Select a category to explore commands")
    .addOptions(
      await Promise.all(categories.map(async (cat) => {
              const catCommands = helpSystem.getCommandsFromCategory(cat, client);
        return new StringSelectMenuOptionBuilder()
                .setLabel(`${cat.charAt(0).toUpperCase() + cat.slice(1)} Commands`)
                .setDescription(`${catCommands.length} commands • ${helpSystem.getCategoryDescription(cat)}`)
                .setValue(cat)
                .setEmoji(emoji.stars);
      }))
    )
            )
          )
          .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `> ${emoji.tohka} *You love ${foundCategory} commands? Let's go back to main by clicking below*`
          )
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setLabel("Main")
            .setStyle(ButtonStyle.Secondary)
            .setCustomId("help_main")
        )
    );
    await interaction.update({
    flags: MessageFlags.IsComponentsV2,
    components: [container],
      allowedMentions: { repliedUser:false },
    });
  }
async function showAdvancedCommandHelp(message, command, client) {
  const helpImage = image.main;
  const themeImage = new MediaGalleryBuilder().addItems([
    {
      media: { url: helpImage },
      title: `${emoji.title} ${command.name} Command`,
      subtitle: "Advanced Discord Checkbot",
    },
  ]);
  const badges = [];
  if (command.isAdmin) badges.push('[ADMIN]');
  if (command.isPremium) badges.push('[PREMIUM]');
  if (command.isOwner) badges.push('[OWNER]');
  if (command.cooldown > 10) badges.push('[SLOW]');
  const examples = command.examples.length > 0 
    ? command.examples.map(ex => `\`${ex}\``).join('\n')
    : `\`${command.usage}\``;
  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# __${emoji.title} ${command.name} Command__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(themeImage)
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# __${emoji.clouds} Command Information__\n` +
          `> ${emoji.arrow} **Name:** \`${command.name}\`\n` +
          `> ${emoji.arrow} **Category:** \`${command.category}\`\n` +
          `> ${emoji.arrow} **Cooldown:** \`${command.cooldown}s\`\n` +
          `> ${emoji.arrow} **Aliases:** ${command.aliases.length > 0 ? command.aliases.map(alias => `\`${alias}\``).join(', ') : 'None'}\n` +
          `> ${emoji.arrow} **Badges:** ${badges.length > 0 ? badges.join(' • ') : 'None'}\n\n` +
          `# __${emoji.clouds} Usage__\n` +
          `> ${emoji.arrow} \`${command.usage}\`\n\n` +
          `# __${emoji.clouds} Description__\n` +
          `> ${emoji.arrow} ${command.description}\n\n` +
          `# __${emoji.clouds} Examples__\n` +
          `> ${examples}`
      )
    );
  return message.reply({
    flags: MessageFlags.IsComponentsV2,
    components: [container],
		allowedMentions: { repliedUser: false }
  });
}
