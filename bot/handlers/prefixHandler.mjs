import {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  SectionBuilder,
  ThumbnailBuilder
} from "discord.js";

import WebhookLogger from "../core/logger/WebhookLogger.mjs";
import config from '../config/config.mjs';
import { emoji, image, color } from '../helpers/theme.mjs';
import colors from '../core/logger/Logger.mjs';

/**
 * PrefixHandler - Manages prefix command execution and error handling
 * @class
 */
class PrefixHandler {
  /**
   * Creates a new PrefixHandler instance
   * @param {Object} client - The Discord client instance
   */
  constructor(client) {
    this.client = client;
    this.webhookLogger = new WebhookLogger(client);
    this.commandStats = new Map(); // Track command usage statistics
  }

  /**
   * Validates message and command before execution
   * @param {Object} message - The Discord message object
   * @param {string} commandName - The command name
   * @param {Object} command - The command object
   * @returns {boolean} - Whether the command can be executed
   */
  validateCommandExecution(message, commandName, command) {
    if (!message || !message.author) {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid message object for command ${commandName}`));
      return false;
    }

    if (!command || typeof command.execute !== 'function') {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid command object for ${commandName}`));
      return false;
    }

    if (message.author.bot) {
      return false; // Don't process bot messages
    }

    return true;
  }

  /**
   * Updates command usage statistics
   * @param {string} commandName - The command name
   * @param {string} userId - The user ID
   * @param {string} guildId - The guild ID
   */
  updateCommandStats(commandName, userId, guildId) {
    if (!this.commandStats.has(commandName)) {
      this.commandStats.set(commandName, {
        totalUses: 0,
        uniqueUsers: new Set(),
        guilds: new Set(),
        lastUsed: Date.now()
      });
    }

    const stats = this.commandStats.get(commandName);
    stats.totalUses++;
    stats.uniqueUsers.add(userId);
    if (guildId) stats.guilds.add(guildId);
    stats.lastUsed = Date.now();
  }

  /**
   * Handles incoming messages for prefix command processing
   * @param {Object} message - The Discord message object
   * @returns {Promise<void>}
   */
  async handleMessage(message) {
    try {
      // Basic validation
      if (!message || !message.author || message.author.bot) return;

      const prefix = this.client?.config?.bot?.prefix || config?.bot?.prefix || '+';

      if (!message.content.startsWith(prefix)) return;

      const args = message.content.slice(prefix.length).trim().split(/ +/);
      const commandName = args.shift()?.toLowerCase();

      if (!commandName) return;

      const command = this.client.commandHandler?.getPrefixCommand(commandName);
      if (!command) return;

      // Validate command execution
      if (!this.validateCommandExecution(message, commandName, command)) {
        return;
      }

      // Check cooldown
      const cooldown = this.client.cooldowns?.checkCooldown('user', message.author.id, commandName);
      if (cooldown?.onCooldown) {
        return message.react(emoji.cooldown);
      }

      // Set cooldown
      this.client.cooldowns?.setCooldown('user', message.author.id, commandName, command.cooldown * 1000 || 5000);

      // Update statistics
      this.updateCommandStats(commandName, message.author.id, message.guild?.id);

      // Execute command with enhanced error handling
      await command.execute(message, args, this.client).catch(err => {
        console.error(colors.error(`${colors.symbols.cross} Error executing prefix command ${commandName}:`), err.message);
        console.error(colors.error(`  User: ${message.author.tag} (${message.author.id})`));
        console.error(colors.error(`  Guild: ${message.guild?.name || 'DM'} (${message.guild?.id || 'N/A'})`));
        console.error(colors.error(`  Error details: ${err.stack?.split('\n')[1] || 'Unknown error location'}`));

        if (err.message?.includes('Missing Permissions') || err.message?.includes('Missing Access')) {
          return this.handlePermissionError(message, commandName, err);
        }
        return this.handleCommandError(message, commandName, err);
      });
    } catch (err) {
      console.error(colors.error(`${colors.symbols.cross} Fatal error in prefix command handler:`), err.message);
      console.error(colors.error(`  Message: ${message?.content?.substring(0, 50) || 'Unknown'}...`));
      console.error(colors.error(`  User: ${message?.author?.tag || 'Unknown'} (${message?.author?.id || 'Unknown'})`));
      console.error(colors.error(`  Guild: ${message?.guild?.name || 'DM'} (${message?.guild?.id || 'N/A'})`));
      console.error(colors.error(`  Error details: ${err.stack?.split('\n')[1] || 'Unknown error location'}`));
      
      await this.webhookLogger.logError('prefixHandler', err, message?.guild?.id, {
        messageContent: message?.content?.substring(0, 100),
        userId: message?.author?.id,
        guildId: message?.guild?.id
      });
    }
  }

  /**
   * Handles permission errors for commands
   * @param {Object} message - The Discord message object
   * @param {string} commandName - The command name that failed
   * @param {Error} error - The error object
   * @returns {Promise<Object>} - The reply message
   */
  async handlePermissionError(message, commandName, error) {
    try {
      console.warn(colors.warning(`${colors.symbols.exclamation} Permission error for command ${commandName} by ${message.author.tag}: ${error.message}`));
      
      const userThumbnail = new ThumbnailBuilder()
        .setURL(message.author.displayAvatarURL({ extension: "png", size: 512 }))
        .setDescription(`${message.author.username}'s Avatar`);

      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# ${emoji.title} __Missing Permissions__`
          )
        )
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `> ${emoji.arrow} *Oops! I don't have the right permissions*\n` +
                `> ${emoji.arrow} *Command: \`${commandName}\` requires special permissions*\n` +
                `> ${emoji.arrow} *Please ask a server admin to grant me the needed permissions*\n` +
                `> ${emoji.arrow} *I promise I'll use them responsibly!*`
              )
            )
            .setThumbnailAccessory(userThumbnail)
        );

      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [container],
        allowedMentions: { repliedUser: false }
      });
    } catch (replyError) {
      console.error(colors.error(`${colors.symbols.cross} Error sending permission error reply:`), replyError.message);
      return null;
    }
  }

  /**
   * Handles general command errors
   * @param {Object} message - The Discord message object
   * @param {string} commandName - The command name that failed
   * @param {Error} error - The error object
   * @returns {Promise<Object>} - The reply message
   */
  async handleCommandError(message, commandName, error) {
    try {
      console.error(colors.error(`${colors.symbols.cross} Command error for ${commandName} by ${message.author.tag}:`), error.message);
      
      const userThumbnail = new ThumbnailBuilder()
        .setURL(message.author.displayAvatarURL({ extension: "png", size: 512 }))
        .setDescription(`${message.author.username}'s Avatar`);

      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# ${emoji.title} __Oops! Something Went Wrong__`
          )
        )
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `> ${emoji.arrow} *The command \`${commandName}\` encountered an error*\n` +
                `> ${emoji.arrow} *Don't worry, I've logged this issue*\n` +
                `> ${emoji.arrow} *Try again in a moment or contact support*\n` +
                `> ${emoji.arrow} *Sometimes even bots have bad days*`
              )
            )
            .setThumbnailAccessory(userThumbnail)
        );

      // Log error to webhook with enhanced context
      await this.webhookLogger.logError('commandExecution', error, message.guild?.id, {
        command: commandName,
        user: message.author.tag,
        guild: message.guild?.name,
        userId: message.author.id,
        guildId: message.guild?.id,
        errorMessage: error.message,
        errorStack: error.stack?.split('\n')[1] || 'Unknown location'
      });

      return await message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [container],
        allowedMentions: { repliedUser: false }
      });
    } catch (replyError) {
      console.error(colors.error(`${colors.symbols.cross} Error sending command error reply:`), replyError.message);
      return null;
    }
  }

  /**
   * Gets command usage statistics
   * @returns {Object} - Command usage statistics
   */
  getCommandStats() {
    const stats = {};
    for (const [commandName, data] of this.commandStats.entries()) {
      stats[commandName] = {
        totalUses: data.totalUses,
        uniqueUsers: data.uniqueUsers.size,
        guilds: data.guilds.size,
        lastUsed: new Date(data.lastUsed).toISOString()
      };
    }
    return stats;
  }

  /**
   * Gets statistics for a specific command
   * @param {string} commandName - The command name
   * @returns {Object|null} - Command statistics or null if not found
   */
  getCommandStat(commandName) {
    const data = this.commandStats.get(commandName);
    if (!data) return null;
    
    return {
      totalUses: data.totalUses,
      uniqueUsers: data.uniqueUsers.size,
      guilds: data.guilds.size,
      lastUsed: new Date(data.lastUsed).toISOString()
    };
  }

  /**
   * Resets command statistics
   * @param {string} [commandName] - Optional specific command to reset, resets all if not provided
   */
  resetCommandStats(commandName = null) {
    if (commandName) {
      this.commandStats.delete(commandName);
      console.log(colors.blue(`${colors.symbols.info} Reset statistics for command: ${commandName}`));
    } else {
      this.commandStats.clear();
      console.log(colors.blue(`${colors.symbols.info} Reset all command statistics`));
    }
  }
}

export default PrefixHandler;
