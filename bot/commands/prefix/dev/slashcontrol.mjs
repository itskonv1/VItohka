import {
  TextDisplayBuilder,
  ContainerBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder
} from "discord.js";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const CONSTANTS = Object.freeze({
  sessionTimeoutMs: 5 * 60 * 1000,
  sessionIdleMs: 2 * 60 * 1000,
  listPageSize: 10,
  maxButtonsPerRow: 5,
});
const getSlashCommandsFromClient = (client) => {
  if (!client?.commandHandler?.slashCommands) return {};
  
  const commandsByCategory = {};
  const allCommands = client.commandHandler.getAllSlashCommands();
  
  allCommands.forEach(command => {
    const category = command.category || 'uncategorized';
    if (!commandsByCategory[category]) {
      commandsByCategory[category] = [];
    }
    commandsByCategory[category].push({
      name: command.data.name,
      description: command.data.description
    });
  });
  
  return commandsByCategory;
};

let ACTIVE_SESSIONS = new Map();

const Interaction = {
  async safeDeferUpdate(i) {
    if (i.replied || i.deferred) return;
    await i.deferUpdate();
  },
  async safeEdit(message, components) {
    await message.edit({ flags: MessageFlags.IsComponentsV2, components });
  },
  stopSession(messageId, reason = "replace") {
    const current = ACTIVE_SESSIONS.get(messageId);
    if (current?.collector) current.collector.stop(reason);
    ACTIVE_SESSIONS.delete(messageId);
  },
  registerSession(messageId, collector) {
    Interaction.stopSession(messageId, "replace");
    ACTIVE_SESSIONS.set(messageId, { collector, startedAt: Date.now() });
  },
  getSessionAge(messageId) {
    const session = ACTIVE_SESSIONS.get(messageId);
    if (!session) return 0;
    return Math.floor((Date.now() - session.startedAt) / 1000);
  },
};

const UI = {
  frame(title, build) {
    let c = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(title ? `# ${emoji.title} __${title}__` : `# ${emoji.title}`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.main }, title: title || "Panel" }]))
      .addSeparatorComponents(new SeparatorBuilder());
    c = build(c);
    return c
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *u wanna goo back to main?*`))
        .setButtonAccessory(new ButtonBuilder().setCustomId("back_to_main").setLabel("main").setStyle(ButtonStyle.Secondary))
      )
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title: title || "Panel" }]));
  },
  expired(title = "Session Expired") {
    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __${title}__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`*This interaction has expired. Run the command again to continue.*`))
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title }]));
  },
  mainMenu(client) {
    const slashCommands = getSlashCommandsFromClient(client);
    const totalCommands = Object.values(slashCommands).flat().length;
    const categories = Object.keys(slashCommands);
    
    const buttons = [
      { id: "slash_enable_all", label: "Enable All" },
      { id: "slash_disable_all", label: "Disable All" },
      { id: "slash_category", label: "Category" },
      { id: "slash_single", label: "Single" },
      { id: "slash_status", label: "Status" },
    ];
    const row = new ActionRowBuilder().addComponents(
      buttons.map(b => new ButtonBuilder().setCustomId(b.id).setLabel(b.label).setStyle(ButtonStyle.Secondary))
    );
    
    const categoryInfo = categories.map(category => {
      const count = slashCommands[category].length;
      return `> ${emoji.arrow} **${category.charAt(0).toUpperCase() + category.slice(1)}:** \`${count} commands\``;
    }).join('\n');
    
    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __Slash Command Control__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([
        { media: { url: image.main }, title: `${emoji.title} Slash Command Management`, subtitle: "Advanced Command Control System" },
      ]))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        "```ansi\n" +
        `\u001b[45mSlash Commands: ${totalCommands} Total\u001b[0m\n` +
        `\u001b[45mCategories: ${categories.length} Available\u001b[0m\n` +
        "\u001b[45mStatus: Operational\u001b[0m\n" +
        "```"
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Available Actions__**\n` +
          `> **${emoji.arrow} Enable All Commands**\n` +
          `> **${emoji.arrow} Disable All Commands**\n` +
          `> **${emoji.arrow} Manage by Category**\n` +
          `> **${emoji.arrow} Manage Single Command**\n` +
          `> **${emoji.arrow} Command Status**\n`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Slash Command Control"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Command Categories__**\n` +
          categoryInfo
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(row)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title: "Slash Command Control" }]));
  },
  categoryMenu(client) {
    const slashCommands = getSlashCommandsFromClient(client);
    const categories = Object.keys(slashCommands);
    const select = new StringSelectMenuBuilder()
      .setCustomId("category_select")
      .setPlaceholder("Select a category to manage")
      .addOptions(categories.map(category => new StringSelectMenuOptionBuilder()
        .setLabel(category.charAt(0).toUpperCase() + category.slice(1))
        .setDescription(`${slashCommands[category].length} commands in this category`)
        .setValue(category)
      ));
    return UI.frame("Category Management", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Category Management Guide__**\n` +
          `> **${emoji.arrow} Step 1:** ~~Select category from dropdown~~\n` +
          `> **${emoji.arrow} Step 2:** ~~Choose enable/disable action~~\n` +
          `> **${emoji.arrow} Step 3:** ~~Confirm your selection~~\n` +
          `> **${emoji.arrow} Safety:** ~~Confirmation required for changes~~\n` +
          `> **${emoji.arrow} Scope:** ~~Affects all guilds globally~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Category Management"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> *${emoji.arrow} Select a category from the dropdown below to manage its commands*`))
      .addActionRowComponents(new ActionRowBuilder().addComponents(select))
    );
  },
  singleCommandMenu(client) {
    const slashCommands = getSlashCommandsFromClient(client);
    const allCommands = [];
    Object.entries(slashCommands).forEach(([category, commands]) => {
      commands.forEach(cmd => {
        allCommands.push({ ...cmd, category });
      });
    });
    
    const select = new StringSelectMenuBuilder()
      .setCustomId("command_select")
      .setPlaceholder("Select a command to manage")
      .addOptions(allCommands.map(cmd => new StringSelectMenuOptionBuilder()
        .setLabel(`/${cmd.name}`)
        .setDescription(`${cmd.category} - ${cmd.description}`)
        .setValue(`${cmd.category}:${cmd.name}`)
      ));
    return UI.frame("Single Command Management", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Single Command Management__**\n` +
          `> **${emoji.arrow} Step 1:** ~~Select command from dropdown~~\n` +
          `> **${emoji.arrow} Step 2:** ~~Choose enable/disable action~~\n` +
          `> **${emoji.arrow} Step 3:** ~~Confirm your selection~~\n` +
          `> **${emoji.arrow} Safety:** ~~Confirmation required for changes~~\n` +
          `> **${emoji.arrow} Scope:** ~~Affects all guilds globally~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Single Command Management"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> *${emoji.arrow} Select a command from the dropdown below to manage it*`))
      .addActionRowComponents(new ActionRowBuilder().addComponents(select))
    );
  },
  confirmAction(action, target, details) {
    const confirm = new ButtonBuilder().setCustomId(`confirm_${action}`).setLabel(`Confirm ${action}`).setStyle(ButtonStyle.Secondary);
    const cancel = new ButtonBuilder().setCustomId("cancel_action").setLabel("Cancel").setStyle(ButtonStyle.Secondary);
    return UI.frame("Confirm Action", (c) => c
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Confirm ${action.charAt(0).toUpperCase() + action.slice(1)}**`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Action Details__**\n\n` +
        `> **${emoji.arrow} Action:** \`${action}\`\n` +
        `> **${emoji.arrow} Target:** \`${target}\`\n` +
        `> **${emoji.arrow} Details:** \`${details}\`\n` +
        `> **${emoji.arrow} Scope:** \`All Guilds Globally\``
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Confirmation Required__**\n` +
          `> **${emoji.arrow} Action:** ~~${action}~~\n` +
          `> **${emoji.arrow} Target:** ~~${target}~~\n` +
          `> **${emoji.arrow} Warning:** ~~This will affect all guilds~~\n` +
          `> **${emoji.arrow} Effect:** ~~Immediate application~~\n` +
          `> **${emoji.arrow} Choice:** ~~Confirm or Cancel~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Confirm Action"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Safety Reminder__**\n` +
          `> ${emoji.arrow} **Double Check:** ~~Verify the action above~~\n` +
          `> ${emoji.arrow} **Global Effect:** ~~Affects all servers~~\n` +
          `> ${emoji.arrow} **Immediate Effect:** ~~Takes effect instantly~~`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(new ActionRowBuilder().addComponents(confirm, cancel))
    );
  },
  statusReport(status) {
    const totalCommands = status?.total || 0;
    const enabledCommands = status?.enabled || 0;
    const disabledCommands = status?.disabled || 0;
    const categories = Object.keys(status?.byCategory || {});
    
    return UI.frame("Command Status Report", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Overall Status__**\n` +
          `> **${emoji.arrow} Total Commands:** \`${totalCommands}\`\n` +
          `> **${emoji.arrow} Enabled Commands:** \`${enabledCommands}\`\n` +
          `> **${emoji.arrow} Disabled Commands:** \`${disabledCommands}\`\n` +
          `> **${emoji.arrow} Categories:** \`${categories.length}\`\n` +
          `> **${emoji.arrow} Status:** \`${enabledCommands > 0 ? "Operational" : "Disabled"}\``
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Status"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Category Breakdown__**\n` +
        categories.map(category => {
          const categoryStatus = status.byCategory[category];
          const enabled = categoryStatus?.enabled || 0;
          const total = categoryStatus?.total || 0;
          const statusText = enabled === total ? "All Enabled" : enabled === 0 ? "All Disabled" : `${enabled}/${total} Enabled`;
          return `> **${emoji.arrow} ${category.charAt(0).toUpperCase() + category.slice(1)}:** \`${total} commands\` - ${statusText}`;
        }).join('\n')
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__System Information__**\n` +
        `> ${emoji.arrow} **Last Updated:** \`${new Date().toLocaleString()}\`\n` +
        `> ${emoji.arrow} **Management:** \`Slash Command Control System\`\n` +
        `> ${emoji.arrow} **Scope:** \`Global (All Guilds)\`\n` +
        `> ${emoji.arrow} **Developer:** \`Restricted Access\``
      ))
    );
  },
  successMessage(action, target, details) {
    return UI.frame("Action Completed", (c) => c
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.yes} __Action Completed Successfully__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Action Summary__**\n\n` +
        `> **${emoji.arrow} Action:** \`${action}\`\n` +
        `> **${emoji.arrow} Target:** \`${target}\`\n` +
        `> **${emoji.arrow} Details:** \`${details}\`\n` +
        `> **${emoji.arrow} Status:** \`Completed Successfully\`\n` +
        `> **${emoji.arrow} Time:** \`${new Date().toLocaleString()}\``
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Next Steps__**\n` +
          `> **${emoji.arrow} Commands:** ~~Changes applied globally~~\n` +
          `> **${emoji.arrow} Testing:** ~~Test commands in servers~~\n` +
          `> **${emoji.arrow} Monitoring:** ~~Monitor command usage~~\n` +
          `> **${emoji.arrow} Revert:** ~~Use this system to revert if needed~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Success"))
      )
    );
  }
};

const Machine = {
  async start(message, userId, client) {
    const state = { 
      view: "main", 
      selectedCategory: null, 
      selectedCommand: null,
      pendingAction: null,
      pendingTarget: null,
      pendingDetails: null
    };
    
    const collector = message.createMessageComponentCollector({
      time: CONSTANTS.sessionTimeoutMs,
      idle: CONSTANTS.sessionIdleMs,
      filter: (i) => i.user.id === userId,
    });
    Interaction.registerSession(message.id, collector);

    const render = async () => {
      if (state.view === "main") {
        await Interaction.safeEdit(message, [UI.mainMenu(client)]);
        return;
      }
      if (state.view === "category") {
        await Interaction.safeEdit(message, [UI.categoryMenu(client)]);
        return;
      }
      if (state.view === "single") {
        await Interaction.safeEdit(message, [UI.singleCommandMenu(client)]);
        return;
      }
      if (state.view === "confirm") {
        await Interaction.safeEdit(message, [UI.confirmAction(state.pendingAction, state.pendingTarget, state.pendingDetails)]);
        return;
      }
      if (state.view === "status") {
        const status = client.commandHandler.getSlashCommandStatus();
        await Interaction.safeEdit(message, [UI.statusReport(status)]);
        return;
      }
    };

    collector.on("collect", async (i) => {
      await Interaction.safeDeferUpdate(i);
      
      if (i.customId === "slash_enable_all") {
        state.pendingAction = "enable";
        state.pendingTarget = "all commands";
        state.pendingDetails = "All 30 slash commands";
        state.view = "confirm";
        await render();
        return;
      }
      
      if (i.customId === "slash_disable_all") {
        state.pendingAction = "disable";
        state.pendingTarget = "all commands";
        state.pendingDetails = "All 30 slash commands";
        state.view = "confirm";
        await render();
        return;
      }
      
      if (i.customId === "slash_category") {
        state.view = "category";
        await render();
        return;
      }
      
      if (i.customId === "slash_single") {
        state.view = "single";
        await render();
        return;
      }
      
      if (i.customId === "slash_status") {
        state.view = "status";
        await render();
        return;
      }
      
      if (i.customId === "back_to_main") {
        state.view = "main";
        await render();
        return;
      }
      
      if (i.customId === "category_select") {
        const category = i.values[0];
        const slashCommands = getSlashCommandsFromClient(client);
        const commands = slashCommands[category] || [];
        state.selectedCategory = category;
        state.pendingAction = "category_manage";
        state.pendingTarget = category;
        state.pendingDetails = `${commands.length} commands in ${category} category`;
        state.view = "confirm";
        await render();
        return;
      }
      
      if (i.customId === "command_select") {
        const [category, command] = i.values[0].split(':');
        const slashCommands = getSlashCommandsFromClient(client);
        const commandInfo = slashCommands[category]?.find(cmd => cmd.name === command);
        state.selectedCommand = { category, name: command };
        state.pendingAction = "command_manage";
        state.pendingTarget = `/${command}`;
        state.pendingDetails = `${category} - ${commandInfo?.description || 'No description'}`;
        state.view = "confirm";
        await render();
        return;
      }
      
      if (i.customId.startsWith("confirm_")) {
        const action = i.customId.split("_")[1];
        let result = { success: false, count: 0 };
        
        if (action === "enable") {
          if (state.pendingTarget === "all commands") {
            result.count = client.commandHandler.enableAllSlashCommands();
            result.success = result.count > 0;
          } else if (state.selectedCategory) {
            result.count = client.commandHandler.enableSlashCategory(state.selectedCategory);
            result.success = result.count > 0;
          } else if (state.selectedCommand) {
            result.success = client.commandHandler.enableSlashCommand(state.selectedCommand.name);
            result.count = result.success ? 1 : 0;
          }
        } else if (action === "disable") {
          if (state.pendingTarget === "all commands") {
            result.count = client.commandHandler.disableAllSlashCommands();
            result.success = result.count > 0;
          } else if (state.selectedCategory) {
            result.count = client.commandHandler.disableSlashCategory(state.selectedCategory);
            result.success = result.count > 0;
          } else if (state.selectedCommand) {
            result.success = client.commandHandler.disableSlashCommand(state.selectedCommand.name);
            result.count = result.success ? 1 : 0;
          }
        } else if (action === "category_manage") {
          const status = client.commandHandler.getSlashCommandStatus();
          const categoryStatus = status.byCategory[state.selectedCategory];
          if (categoryStatus && categoryStatus.disabled > 0) {
            result.count = client.commandHandler.enableSlashCategory(state.selectedCategory);
            result.success = result.count > 0;
          } else {
            result.count = client.commandHandler.disableSlashCategory(state.selectedCategory);
            result.success = result.count > 0;
          }
        } else if (action === "command_manage") {
          const isEnabled = client.commandHandler.isSlashCommandEnabled(state.selectedCommand.name);
          if (isEnabled) {
            result.success = client.commandHandler.disableSlashCommand(state.selectedCommand.name);
          } else {
            result.success = client.commandHandler.enableSlashCommand(state.selectedCommand.name);
          }
          result.count = result.success ? 1 : 0;
        }
        
        if (result.success) {
          state.view = "success";
          await Interaction.safeEdit(message, [UI.successMessage(action, state.pendingTarget, `${state.pendingDetails} (${result.count} commands affected)`)]);
        } else {
          state.view = "main";
          await render();
        }
        return;
      }
      
      if (i.customId === "cancel_action") {
        state.view = "main";
        await render();
        return;
      }
    });

    collector.on("end", async () => {
      await Interaction.safeEdit(message, [UI.expired("Session Expired")]);
    });
  }
};

export default {
  name: "slashcontrol",
  description: "Enable/disable slash commands across all guilds",
  category: "dev",
  usage: "slashcontrol",
  aliases: ["slashctrl", "cmdcontrol", "commandcontrol"],
  examples: ["slashcontrol"],
  cooldown: 3,
  devOnly: true,
  async execute(message, args, client) {
    const devIds = Array.isArray(client.config?.bot?.devIds) ? client.config.bot.devIds : [];
    if (devIds.length === 0 || !devIds.includes(message.author.id)) {
      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __Developer Only Command__`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `${emoji.arrow} This command is restricted to the bot developer.\n` +
          `${emoji.arrow} Developer${devIds.length > 1 ? "s" : ""}: ${devIds.length > 0 ? devIds.map(id => `<@${id}>`).join(" • ") : "\`Not set in config\`"}`
        ));
      return message.reply({ 
        flags: MessageFlags.IsComponentsV2, 
        components: [container], 
        allowedMentions: { repliedUser: false },
      });
    }

    const response = await message.reply({ 
      flags: MessageFlags.IsComponentsV2, 
      components: [UI.mainMenu(client)], 
      allowedMentions: { repliedUser: false },
    });
    await Machine.start(response, message.author.id, client);
  },
};
