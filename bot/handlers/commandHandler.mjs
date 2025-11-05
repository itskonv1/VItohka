import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import colors from "../core/logger/Logger.mjs";
import Permissions from '../helpers/permissions.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * CommandHandler - Manages both slash and prefix commands
 * @class
 */
class CommandHandler {
  /**
   * Creates a new CommandHandler instance
   * @param {Object} client - The Discord client instance
   */
  constructor(client) {
    this.client = client;
    this.slashCommands = new Map();
    this.prefixCommands = new Map();
    this.cooldowns = new Map();
    this.slashCommandStates = new Map(); 
  }

  /**
   * Validates command structure
   * @param {Object} command - The command object to validate
   * @param {string} type - Command type ('slash' or 'prefix')
   * @param {string} filePath - Path to the command file for error context
   * @returns {boolean} - Whether the command is valid
   */
  validateCommand(command, type, filePath) {
    if (!command || typeof command !== 'object') {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid command export in ${path.basename(filePath)}: Not an object`));
      return false;
    }

    if (type === 'slash') {
      if (!command.data) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid slash command in ${path.basename(filePath)}: Missing 'data' property`));
        return false;
      }
      if (!command.data.name || !command.data.description) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid slash command in ${path.basename(filePath)}: Missing name or description`));
        return false;
      }
      if (typeof command.data.toJSON !== 'function') {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid slash command in ${path.basename(filePath)}: 'data' property is not a valid SlashCommandBuilder`));
        return false;
      }
      if (typeof command.execute !== 'function') {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid slash command in ${path.basename(filePath)}: Missing or invalid 'execute' function`));
        return false;
      }
    } else if (type === 'prefix') {
      if (!command.name) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid prefix command in ${path.basename(filePath)}: Missing 'name' property`));
        return false;
      }
      if (typeof command.execute !== 'function') {
        console.warn(colors.warning(`${colors.symbols.exclamation} Invalid prefix command in ${path.basename(filePath)}: Missing or invalid 'execute' function`));
        return false;
      }
    }

    return true;
  }

  /**
   * Loads commands from a specific directory and type
   * @param {string} commandsPath - Base commands directory path
   * @param {string} commandType - Type of commands to load ('slash' or 'prefix')
   * @returns {Promise<void>}
   */
  async loadCommandsByType(commandsPath, commandType) {
    try {
      const typePath = path.join(commandsPath, commandType);
      if (!fs.existsSync(typePath)) {
        console.log(colors.warning(`${colors.symbols.exclamation} ${commandType} commands directory not found at ${typePath}`));
        return;
      }
      
      const categories = fs.readdirSync(typePath).filter(dir => 
        fs.statSync(path.join(typePath, dir)).isDirectory()
      );
      
      let loadedCount = 0;
      let errorCount = 0;
      
      for (const category of categories) {
        const categoryPath = path.join(typePath, category);
        const commandFiles = fs.readdirSync(categoryPath).filter(file => file.endsWith('.mjs'));
        
        for (const file of commandFiles) {
          try {
            const filePath = path.join(categoryPath, file);
            const fileURL = pathToFileURL(filePath).href;
            const command = await import(fileURL);
            
            if (!this.validateCommand(command.default, commandType, filePath)) {
              errorCount++;
              continue;
            }

            if (commandType === 'slash') {
              this.slashCommands.set(command.default.data.name, command.default);
              this.slashCommandStates.set(command.default.data.name, { 
                enabled: true, 
                category: command.default.category || 'uncategorized' 
              });
              console.log(colors.blue(`${colors.symbols.check} Loaded slash command: ${command.default.data.name} (${command.default.category || 'uncategorized'})`));
            } else {
              this.prefixCommands.set(command.default.name, command.default);
              if (command.default.aliases && Array.isArray(command.default.aliases)) {
                command.default.aliases.forEach(alias => {
                  this.prefixCommands.set(alias, command.default);
                });
              }
              console.log(colors.blue(`${colors.symbols.check} Loaded prefix command: ${command.default.name} (${command.default.category || 'uncategorized'})`));
            }
            loadedCount++;
          } catch (error) {
            console.error(colors.error(`${colors.symbols.cross} Error loading ${commandType} command ${file} in category ${category}:`), error.message);
            console.error(colors.error(`  File path: ${path.join(categoryPath, file)}`));
            console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
            errorCount++;
          }
        }
      }
      
      console.log(colors.green(`${colors.symbols.check} ${commandType} commands loaded: ${loadedCount} successful, ${errorCount} failed`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Critical error loading ${commandType} commands:`), error.message);
      console.error(colors.error(`  Error stack: ${error.stack}`));
      throw error;
    }
  }

  /**
   * Loads all commands (both slash and prefix)
   * @returns {Promise<void>}
   */
  async loadCommands() {
    try {
      const commandsPath = path.join(__dirname, '../commands');
      if (!fs.existsSync(commandsPath)) {
        console.log(colors.warning(`${colors.symbols.exclamation} Commands directory not found at ${commandsPath}`));
        return;
      }
      await Promise.all([
        this.loadCommandsByType(commandsPath, 'slash'),
        this.loadCommandsByType(commandsPath, 'prefix')
      ]);;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Fatal error in command loading process:`), error.message);
      console.error(colors.error(`  Error location: ${error.stack?.split('\n')[1] || 'Unknown'}`));
      throw error;
    }
  }
  /**
   * Gets a slash command by name
   * @param {string} name - The command name
   * @returns {Object|null} - The command object or null if not found
   */
  getSlashCommand(name) {
    return this.slashCommands.get(name);
  }

  /**
   * Gets a prefix command by name
   * @param {string} name - The command name
   * @returns {Object|null} - The command object or null if not found
   */
  getPrefixCommand(name) {
    return this.prefixCommands.get(name);
  }

  /**
   * Gets all loaded slash commands
   * @returns {Array} - Array of all slash command objects
   */
  getAllSlashCommands() {
    return Array.from(this.slashCommands.values());
  }

  /**
   * Gets all loaded prefix commands
   * @returns {Array} - Array of all prefix command objects
   */
  getAllPrefixCommands() {
    return Array.from(this.prefixCommands.values());
  }

  /**
   * Resolves a prefix command by name (alias for getPrefixCommand)
   * @param {string} name - The command name
   * @returns {Object|null} - The command object or null if not found
   */
  resolvePrefix(name) {
    return this.getPrefixCommand(name);
  }

  /**
   * Executes a slash command
   * @param {Object} interaction - The Discord interaction object
   * @returns {Promise<Object>} - Result object with ok status and optional error
   */
  async executeSlash(interaction) {
    try {
      const commandName = interaction.commandName;
      const command = this.getSlashCommand(commandName);
      
      if (!command) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Slash command not found: ${commandName}`));
        return { ok: false, error: 'Command not found' };
      }

      // Check if command is enabled
      if (!this.isSlashCommandEnabled(commandName)) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Slash command disabled: ${commandName}`));
        return { ok: false, error: 'Command is disabled' };
      }

      // Check cooldown
      const cooldownTime = this.isOnCooldown(interaction.user.id, commandName);
      if (cooldownTime) {
        console.warn(colors.warning(`${colors.symbols.exclamation} User ${interaction.user.tag} is on cooldown for command ${commandName}: ${cooldownTime}s remaining`));
        return { ok: false, error: `Please wait ${cooldownTime.toFixed(1)} seconds before using this command again` };
      }

      // Check permissions
      const member = interaction.member;
      const userRoles = member?.roles?.cache ? Array.from(member.roles.cache.values()).map(r => ({ id: r.id })) : [];
      const user = { id: interaction.user.id, roles: userRoles };
      
      if (!Permissions.canExecute(user, command)) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Permission denied for user ${interaction.user.tag} on command ${commandName}`));
        return { ok: false, error: 'You do not have permission to use this command' };
      }

      // Execute the command
      await command.execute(interaction);
      
      return { ok: true };
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error executing slash command ${interaction.commandName}:`), error.message);
      console.error(colors.error(`  User: ${interaction.user.tag} (${interaction.user.id})`));
      console.error(colors.error(`  Guild: ${interaction.guild?.name || 'DM'} (${interaction.guild?.id || 'N/A'})`));
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
      
      return { ok: false, error: error?.message || 'An unexpected error occurred while executing the command' };
    }
  }
  /**
   * Executes a prefix command
   * @param {string} name - The command name
   * @param {Array} args - Command arguments
   * @param {Object} ctx - Command context containing message and other data
   * @returns {Promise<Object>} - Result object with ok status and optional error
   */
  async executePrefix(name, args, ctx) {
    try {
      const command = this.resolvePrefix(name);
      if (!command || typeof command.execute !== 'function') {
        console.warn(colors.warning(`${colors.symbols.exclamation} Prefix command not found: ${name}`));
        return { ok: false, error: 'Command not found' };
      }

      const author = ctx?.message?.author;
      const member = ctx?.message?.member;
      const userRoles = member?.roles?.cache ? Array.from(member.roles.cache.values()).map(r => ({ id: r.id })) : [];
      const user = { id: author?.id, roles: userRoles };

      // Check permissions
      if (!Permissions.canExecute(user, command)) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Permission denied for user ${author?.tag} on prefix command ${name}`));
        return { ok: false, error: 'You do not have permission to use this command' };
      }

      // Check cooldown
      const cooldownTime = this.isOnCooldown(author?.id, name);
      if (cooldownTime) {
        console.warn(colors.warning(`${colors.symbols.exclamation} User ${author?.tag} is on cooldown for prefix command ${name}: ${cooldownTime}s remaining`));
        return { ok: false, error: `Please wait ${cooldownTime.toFixed(1)} seconds before using this command again` };
      }

      // Execute the command
      console.log(colors.blue(`${colors.symbols.info} Executing prefix command: ${name} by ${author?.tag}`));
      await command.execute(ctx.message, args, this.client);
      
      return { ok: true };
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error executing prefix command ${name}:`), error.message);
      console.error(colors.error(`  User: ${ctx?.message?.author?.tag || 'Unknown'} (${ctx?.message?.author?.id || 'Unknown'})`));
      console.error(colors.error(`  Guild: ${ctx?.message?.guild?.name || 'DM'} (${ctx?.message?.guild?.id || 'N/A'})`));
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
      
      return { ok: false, error: error?.message || 'An unexpected error occurred while executing the command' };
    }
  }
  /**
   * Checks if a user is on cooldown for a specific command
   * @param {string} userId - The user's ID
   * @param {string} commandName - The command name
   * @returns {number|false} - Cooldown time remaining in seconds, or false if not on cooldown
   */
  isOnCooldown(userId, commandName) {
    if (!this.cooldowns.has(commandName)) {
      this.cooldowns.set(commandName, new Map());
    }
    
    const now = Date.now();
    const timestamps = this.cooldowns.get(commandName);
    
    // Get cooldown from command or use default
    const command = this.getSlashCommand(commandName) || this.getPrefixCommand(commandName);
    const cooldownAmount = (command?.cooldown || 3) * 1000; // Convert to milliseconds
    
    if (timestamps.has(userId)) {
      const expirationTime = timestamps.get(userId) + cooldownAmount;
      if (now < expirationTime) {
        const timeLeft = (expirationTime - now) / 1000;
        return timeLeft;
      }
    }
    
    timestamps.set(userId, now);
    setTimeout(() => timestamps.delete(userId), cooldownAmount);
    return false;
  }
  /**
   * Checks if a slash command is enabled
   * @param {string} commandName - The command name
   * @returns {boolean} - Whether the command is enabled
   */
  isSlashCommandEnabled(commandName) {
    const state = this.slashCommandStates.get(commandName);
    if (!state) return true; 
    if (!this.client.config?.bot?.slashCommands?.enabled) return false;

    const category = state.category;
    if (category && this.client.config?.bot?.slashCommands?.categories) {
      if (this.client.config.bot.slashCommands.categories[category] === false) return false;
    }
    if (this.client.config?.bot?.slashCommands?.individual) {
      const individualSetting = this.client.config.bot.slashCommands.individual[commandName];
      if (individualSetting !== undefined) return individualSetting;
    }
    
    return state.enabled;
  }

  /**
   * Enables a specific slash command
   * @param {string} commandName - The command name to enable
   * @returns {boolean} - Whether the command was found and enabled
   */
  enableSlashCommand(commandName) {
    if (this.slashCommandStates.has(commandName)) {
      this.slashCommandStates.set(commandName, { 
        ...this.slashCommandStates.get(commandName), 
        enabled: true 
      });
      console.log(colors.green(`${colors.symbols.check} Enabled slash command: ${commandName}`));
      return true;
    }
    console.warn(colors.warning(`${colors.symbols.exclamation} Cannot enable slash command: ${commandName} (not found)`));
    return false;
  }

  /**
   * Disables a specific slash command
   * @param {string} commandName - The command name to disable
   * @returns {boolean} - Whether the command was found and disabled
   */
  disableSlashCommand(commandName) {
    if (this.slashCommandStates.has(commandName)) {
      this.slashCommandStates.set(commandName, { 
        ...this.slashCommandStates.get(commandName), 
        enabled: false 
      });
      console.log(colors.yellow(`${colors.symbols.exclamation} Disabled slash command: ${commandName}`));
      return true;
    }
    console.warn(colors.warning(`${colors.symbols.exclamation} Cannot disable slash command: ${commandName} (not found)`));
    return false;
  }

  /**
   * Enables all slash commands in a category
   * @param {string} category - The category name
   * @returns {number} - Number of commands enabled
   */
  enableSlashCategory(category) {
    let count = 0;
    for (const [commandName, state] of this.slashCommandStates.entries()) {
      if (state.category === category) {
        this.slashCommandStates.set(commandName, { ...state, enabled: true });
        count++;
      }
    }
    console.log(colors.green(`${colors.symbols.check} Enabled ${count} slash commands in category: ${category}`));
    return count;
  }

  /**
   * Disables all slash commands in a category
   * @param {string} category - The category name
   * @returns {number} - Number of commands disabled
   */
  disableSlashCategory(category) {
    let count = 0;
    for (const [commandName, state] of this.slashCommandStates.entries()) {
      if (state.category === category) {
        this.slashCommandStates.set(commandName, { ...state, enabled: false });
        count++;
      }
    }
    console.log(colors.yellow(`${colors.symbols.exclamation} Disabled ${count} slash commands in category: ${category}`));
    return count;
  }

  /**
   * Enables all slash commands
   * @returns {number} - Number of commands enabled
   */
  enableAllSlashCommands() {
    let count = 0;
    for (const [commandName, state] of this.slashCommandStates.entries()) {
      this.slashCommandStates.set(commandName, { ...state, enabled: true });
      count++;
    }
    console.log(colors.green(`${colors.symbols.check} Enabled all ${count} slash commands`));
    return count;
  }

  /**
   * Disables all slash commands
   * @returns {number} - Number of commands disabled
   */
  disableAllSlashCommands() {
    let count = 0;
    for (const [commandName, state] of this.slashCommandStates.entries()) {
      this.slashCommandStates.set(commandName, { ...state, enabled: false });
      count++;
    }
    console.log(colors.yellow(`${colors.symbols.exclamation} Disabled all ${count} slash commands`));
    return count;
  }

  /**
   * Gets the status of all slash commands
   * @returns {Object} - Status object with counts and category breakdown
   */
  getSlashCommandStatus() {
    const status = {
      total: this.slashCommandStates.size,
      enabled: 0,
      disabled: 0,
      byCategory: {}
    };

    for (const [commandName, state] of this.slashCommandStates.entries()) {
      const isEnabled = this.isSlashCommandEnabled(commandName);
      if (isEnabled) {
        status.enabled++;
      } else {
        status.disabled++;
      }

      const category = state.category || 'uncategorized';
      if (!status.byCategory[category]) {
        status.byCategory[category] = { total: 0, enabled: 0, disabled: 0 };
      }
      status.byCategory[category].total++;
      if (isEnabled) {
        status.byCategory[category].enabled++;
      } else {
        status.byCategory[category].disabled++;
      }
    }

    return status;
  }

  /**
   * Deploys slash commands to Discord
   * @returns {Promise<void>}
   */
  async deploySlashCommands() {
    try {
      if (!this.client.user) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Cannot deploy slash commands: Client not connected to Discord`));
        return;
      }

      const enabledCommands = this.getAllSlashCommands().filter(cmd => 
        this.isSlashCommandEnabled(cmd.data.name)
      );

      if (enabledCommands.length === 0) {
        console.log(colors.warning(`${colors.symbols.exclamation} No enabled slash commands to deploy`));
        return;
      }

      const commandsData = enabledCommands
        .filter(cmd => cmd.data && typeof cmd.data.toJSON === 'function')
        .map(cmd => {
          try {
            return cmd.data.toJSON();
          } catch (error) {
            console.warn(colors.warning(`${colors.symbols.exclamation} Skipping command ${cmd.data?.name || 'unknown'}: Invalid data structure`));
            return null;
          }
        })
        .filter(data => data !== null);

      if (commandsData.length === 0) {
        console.log(colors.warning(`${colors.symbols.exclamation} No valid slash commands to deploy`));
        return;
      }
      
      if (this.client.config?.bot?.slashCommands?.global) {
        await this.client.application.commands.set(commandsData);
        console.log(colors.green(`${colors.symbols.check} Successfully deployed ${commandsData.length} slash commands globally`));
      } else {
        const devGuildId = this.client.config?.bot?.devGuildId;
        if (!devGuildId) {
          console.warn(colors.warning(`${colors.symbols.exclamation} Cannot deploy slash commands: No dev guild ID configured`));
          return;
        }
        
        const guild = this.client.guilds.cache.get(devGuildId);
        if (guild) {
          console.log(colors.blue(`${colors.symbols.info} Deploying ${commandsData.length} slash commands to guild: ${guild.name}...`));
          await guild.commands.set(commandsData);
          console.log(colors.green(`${colors.symbols.check} Successfully deployed ${commandsData.length} slash commands to ${guild.name}`));
        } else {
          console.warn(colors.warning(`${colors.symbols.exclamation} Cannot deploy slash commands: Guild ${devGuildId} not found`));
        }
      }
      this.client.isReady = true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error deploying slash commands:`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
    }
  }

  /**
   * Redeploys slash commands (alias for deploySlashCommands)
   * @returns {Promise<void>}
   */
  async redeploySlashCommands() {
    try {
      if (!this.client.user) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Cannot redeploy slash commands: Client not connected to Discord`));
        return;
      }
      
      console.log(colors.blue(`${colors.symbols.info} Redeploying slash commands...`));
      await this.deploySlashCommands();
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error redeploying slash commands:`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
    }
  }

  /**
   * Clears all slash commands from Discord
   * @returns {Promise<void>}
   */
  async clearSlashCommands() {
    try {
      if (!this.client.user) {
        console.warn(colors.warning(`${colors.symbols.exclamation} Cannot clear slash commands: Client not connected to Discord`));
        return;
      }

      if (this.client.config?.bot?.slashCommands?.global) {
        console.log(colors.blue(`${colors.symbols.info} Clearing all global slash commands...`));
        await this.client.application.commands.set([]);
        console.log(colors.green(`${colors.symbols.check} Successfully cleared all global slash commands`));
      } else {
        const devGuildId = this.client.config?.bot?.devGuildId;
        if (!devGuildId) {
          console.warn(colors.warning(`${colors.symbols.exclamation} Cannot clear slash commands: No dev guild ID configured`));
          return;
        }
        
        const guild = this.client.guilds.cache.get(devGuildId);
        if (guild) {
          console.log(colors.blue(`${colors.symbols.info} Clearing slash commands from guild: ${guild.name}...`));
          await guild.commands.set([]);
          console.log(colors.green(`${colors.symbols.check} Successfully cleared slash commands from ${guild.name}`));
        } else {
          console.warn(colors.warning(`${colors.symbols.exclamation} Cannot clear slash commands: Guild ${devGuildId} not found`));
        }
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error clearing slash commands:`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
    }
  }
}
export default CommandHandler;
