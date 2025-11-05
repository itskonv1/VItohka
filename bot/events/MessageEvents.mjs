import { Events } from "discord.js";
import {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  SectionBuilder,
  ThumbnailBuilder
} from "discord.js";
import colors from "../core/logger/Logger.mjs";
import { emoji, color } from '../helpers/theme.mjs';

export const messageCreate = {
  name: Events.MessageCreate,
  async execute(message, client) {
    try {
      if (message.author.bot) return;
      if (!message.content) return;

      const prefix = client.config.bot.prefix;
      
      if (message.content.startsWith(prefix)) {
        if (message.guild) {
          await client.prefixHandler.handleMessage(message);
        }
      } else if (client.aiManager) {
        await client.aiManager.handle(message);
      }
    } catch (error) {
      console.error(colors.error(`[MESSAGE_CREATE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export const interactionCreate = {
  name: Events.InteractionCreate,
  async execute(interaction, client) {
    try {
      if (!interaction.isChatInputCommand()) return;
      if (client.commandHandler) {
        const result = await client.commandHandler.executeSlash(interaction);
        
        if (!result.ok) {
          console.warn(colors.warning(`${colors.symbols.exclamation} Slash command execution failed: ${result.error}`));
          await this.handleSlashError(interaction, result.error, interaction.commandName);
        }
      } else {
        console.warn(colors.warning(`${colors.symbols.exclamation} CommandHandler not available`));
        await this.handleSlashError(interaction, 'Command handler not available', interaction.commandName);
      }
    } catch (error) {
      console.error(colors.error(`[INTERACTION] ${colors.symbols.cross} Error:`), error);
      console.error(colors.error(`  Command: ${interaction.commandName}`));
      console.error(colors.error(`  User: ${interaction.user.tag} (${interaction.user.id})`));
      console.error(colors.error(`  Guild: ${interaction.guild?.name || 'DM'} (${interaction.guild?.id || 'N/A'})`));
      
      try {
        await this.handleSlashError(interaction, 'There was an error executing this command!', interaction.commandName);
      } catch (replyError) {
        console.error(colors.error(`${colors.symbols.cross} Error sending error reply:`), replyError.message);
      }
    }
  },

  async handleSlashError(interaction, errorMessage, commandName) {
    try {
      const userThumbnail = new ThumbnailBuilder()
        .setURL(interaction.user.displayAvatarURL({ extension: "png", size: 512 }))
        .setDescription(`${interaction.user.username}'s Avatar`);
      const isPermissionError = errorMessage.includes('permission') || 
                               errorMessage.includes('Permission') ||
                               errorMessage.includes('denied');

      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            isPermissionError 
              ? `# ${emoji.title} __Missing Permissions__`
              : `# ${emoji.title} __Oops! Something Went Wrong__`
          )
        )
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                isPermissionError
                  ? `> ${emoji.arrow} *Oops! I don't have the right permissions*\n` +
                    `> ${emoji.arrow} *Command: \`${commandName}\` requires special permissions*\n` +
                    `> ${emoji.arrow} *Please ask a server admin to grant me the needed permissions*\n` +
                    `> ${emoji.arrow} *I promise I'll use them responsibly!*`
                  : `> ${emoji.arrow} *The slash command \`${commandName}\` encountered an issue*\n` +
                    `> ${emoji.arrow} *${errorMessage}*\n` +
                    `> ${emoji.arrow} *Don't worry, I've logged this issue*\n` +
                    `> ${emoji.arrow} *Try again in a moment or contact support*`
              )
            )
            .setThumbnailAccessory(userThumbnail)
        );

      const response = {
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        components: [container]
      };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(response);
      } else {
        await interaction.reply(response);
      }
    } catch (replyError) {
      console.error(colors.error(`${colors.symbols.cross} Error sending slash error container:`), replyError.message);
      try {
        const fallbackResponse = {
          content: `**${commandName}** Error: ${errorMessage}`,
          flags: MessageFlags.Ephemeral
        };
        
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(fallbackResponse);
        } else {
          await interaction.reply(fallbackResponse);
        }
      } catch (fallbackError) {
        console.error(colors.error(`${colors.symbols.cross} Fallback error response failed:`), fallbackError.message);
      }
    }
  }
};

export const messageDelete = {
  name: Events.MessageDelete,
  async execute(message, client) {
  }
};

export const messageUpdate = {
  name: Events.MessageUpdate,
  async execute(oldMessage, newMessage, client) {
  }
};

export default [messageCreate, interactionCreate, messageDelete, messageUpdate];

