import {
  TextDisplayBuilder,
  ContainerBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
} from "discord.js";
import { emoji, image, color } from "../../helpers/theme.mjs";

export default class ResponseBuilder {
  static hexToNumber(hex) {
    if (typeof hex === 'number') return hex;
    if (typeof hex === 'string' && hex.startsWith('#')) {
      return parseInt(hex.slice(1), 16);
    }
    return 0x8B5CF6; 
  }

  static createContainer(title, content, options = {}) {
    const container = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# __${emoji.title} ${title}__`))
      .addSeparatorComponents(new SeparatorBuilder());

    if (options.media) {
      container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(Array.isArray(options.media) ? options.media : [options.media]));
    }
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${content}**`));
    if (options.footer) {
      container.addSeparatorComponents(new SeparatorBuilder());
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*${options.footer}*`));
    }

    return container;
  }

  static createAIResponse(response, type = 'general') {
    if (!response || typeof response !== 'string') {
      response = 'I apologize, but I encountered an issue generating a response. Please try again.';
    }

    const responseTypes = {
      'general': { color: color },
      'help': { color: color },
      'command': { color: color },
      'error': { color: color },
      'success': { color: color }
    };

    const config = responseTypes[type] || responseTypes['general'];

    return new ContainerBuilder()
      .setAccentColor(config.color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${response}**`));
  }

  static createCommandHelp(commands) {
    if (!commands || commands.size === 0) {
      return this.createAIResponse(
        `**No commands available right now.**\n\nI'm here to chat with you though! What would you like to talk about?`,
        'help'
      );
    }

    const commandList = Array.from(commands.values())
      .slice(0, 15)
      .map(cmd => `> **${cmd.name}** - ${cmd.description}`)
      .join('\n');

    const content = `**Available Commands:**\n\n${commandList}\n\n**How to use:**\n> Just tell me what you want to do! For example:\n> - "Show me server info"\n> - "Get user information"\n> - "Run ping command"\n\nI'll understand and help you execute the right command!`;

    return this.createAIResponse(content, 'help');
  }

  static createCommandSuggestions(commands) {
    if (!commands || commands.length === 0) {
      return this.createAIResponse(
        "I don't have any command suggestions right now. What would you like to talk about?",
        'general'
      );
    }

    const suggestions = commands
      .slice(0, 8)
      .map(cmd => `> **${cmd}**`)
      .join('\n');

    const content = `**Command Suggestions:**\n\n${suggestions}\n\nJust tell me which one you want to use!`;

    return this.createAIResponse(content, 'command');
  }

  static createError(message) {
    return this.createAIResponse(
      `**Sorry, I encountered an error**\n\n${message}\n\nPlease try again later!`,
      'error'
    );
  }

  static createSuccess(message) {
    return this.createAIResponse(message, 'success');
  }

  static createConversation(message) {
    return this.createAIResponse(message, 'general');
  }

  static createHelpMenu() {
    const content = `I can help you with:\n` +
      `> ${emoji.arrow} **Commands** - Execute bot commands automatically\n` +
      `> ${emoji.arrow} **Conversation** - Chat and discuss any topic\n` +
      `> ${emoji.arrow} **Guidance** - Get step-by-step help\n` +
      `> ${emoji.arrow} **Support** - Emotional and technical support\n\n` +
      `**How to use:**\n` +
      `> Just talk to me naturally! I'll understand what you want to do.\n` +
      `> For commands, just describe what you want: "show server info"\n` +
      `> For chat, just start talking about anything!`;

    return this.createAIResponse(content, 'help');
  }

  static createSystemInfo(data) {
    const content = `**System Information**\n\n` +
      `> ${emoji.arrow} **Status:** \`Online\`\n` +
      `> ${emoji.arrow} **Uptime:** \`${data.uptime || 'Unknown'}\`\n` +
      `> ${emoji.arrow} **Memory:** \`${data.memory || 'Unknown'}\`\n` +
      `> ${emoji.arrow} **Commands:** \`${data.commands || 0}\`\n` +
      `> ${emoji.arrow} **Users:** \`${data.users || 0}\`\n\n` +
      `The system is running smoothly!`;

    return this.createAIResponse(content, 'success');
  }

  static createAlert(alert) {
    return this.createAIResponse(alert.description, 'error');
  }

  static createAlertContainer(alert) {
    return this.createContainer(alert.title, alert.description, {
      footer: `Severity: ${alert.severity?.toUpperCase() || 'INFO'} • ${alert.timestamp?.toLocaleString() || new Date().toLocaleString()}`
    });
  }

  static createConfirmation(command, message) {
    const content = `I think you want to run the **${command}** command. Is this correct? (yes/no)`;
    return this.createAIResponse(content, 'command');
  }

  static createCancelled(message) {
    return this.createAIResponse(message || 'Operation cancelled.', 'general');
  }

  static createConfirmationContainer(command, message) {
    return this.createContainer('Command Confirmation', `I think you want to run the **${command}** command. Is this correct?`);
  }

  static createConversationContainer(message) {
    return this.createAIResponse(message, 'general');
  }

  static createSystemInfoContainer(data) {
    return this.createContainer('System Information', this.formatSystemInfo(data));
  }

  static createErrorContainer(message) {
    return this.createContainer('Error', message);
  }
  static createSimpleResponse(content, type = 'general') {
    return this.createAIResponse(content, type);
  }

  static createCommandResponse(command, result) {
    if (result.success) {
      return this.createAIResponse(`${command || 'Command'} executed successfully, u need anything else?`, 'success');
    } else {
      return this.createAIResponse(`${command || 'Command'} failed, m sorry please try again later`, 'error');
    }
  }

  static createLearningResponse(data) {
    const content = `**Learning Update**\n\n` +
      `**Pattern:** \`${data.pattern}\`\n` +
      `**Confidence:** \`${Math.round(data.confidence * 100)}%\`\n` +
      `**Usage Count:** \`${data.usageCount}\`\n\n` +
      `The AI system has learned something new!`;
    
    return this.createAIResponse(content, 'success');
  }

  static createStatsResponse(stats) {
    const content = `**AI System Stats**\n\n` +
      `**Total Interactions:** \`${stats.totalInteractions || 0}\`\n` +
      `**Cache Hits:** \`${stats.cacheHits || 0}\`\n` +
      `**Commands Executed:** \`${stats.commandsExecuted || 0}\`\n` +
      `**Memory Retrieved:** \`${stats.memoryRetrieved || 0}\`\n` +
      `**Dialogue Managed:** \`${stats.dialogueManaged || 0}\`\n\n` +
      `System is running smoothly!`;
    
    return this.createAIResponse(content, 'general');
  }

  static createGreetingContainer(language = 'en') {
    const greetings = {
      'en': "Hello! I'm Tohka, your AI assistant. I can help you with commands or just chat! Type 'help' to see what I can do.",
      'es': "¡Hola! Soy Tohka, tu asistente de IA. ¡Puedo ayudarte con comandos o simplemente charlar! Escribe 'help' para ver qué puedo hacer.",
      'fr': "Bonjour! Je suis Tohka, votre assistant IA. Je peux vous aider avec des commandes ou simplement discuter! Tapez 'help' pour voir ce que je peux faire."
    };

    return this.createAIResponse(greetings[language] || greetings['en'], 'general');
  }

  static createCancellationContainer(message) {
    return this.createAIResponse(message || 'Operation cancelled.', 'general');
  }

  static formatSystemInfo(data) {
    return `**Status:** \`Online\`\n` +
      `**Uptime:** \`${data.uptime || 'Unknown'}\`\n` +
      `**Memory:** \`${data.memory || 'Unknown'}\`\n` +
      `**Commands:** \`${data.commands || 0}\`\n` +
      `**Users:** \`${data.users || 0}\`\n\n` +
      `The system is running smoothly!`;
  }

  static formatLearningMilestone(data) {
    return `**Milestone Reached!**\n\n` +
      `**User:** <@${data.userId}>\n` +
      `**Command:** \`${data.command}\`\n` +
      `**Usage Count:** \`${data.usageCount}\`\n` +
      `**Confidence:** \`${Math.round(data.confidence * 100)}%\`\n\n` +
      `The AI system has learned a new usage pattern!`;
  }

  static formatPerformanceAlert(data) {
    return `**Performance Metrics**\n\n` +
      `**Success Rate:** \`${data.successRate}%\`\n` +
      `**Response Time:** \`${data.responseTime}ms\`\n` +
      `**Active Users:** \`${data.activeUsers}\`\n\n` +
      `AI system performance is ${data.status}!`;
  }

  static formatErrorAlert(data) {
    return `**Error Details**\n\n` +
      `**Error Type:** \`${data.errorType}\`\n` +
      `**User:** <@${data.userId}>\n` +
      `**Message:** \`${data.message}\`\n\n` +
      `Error has been logged and system is recovering.`;
  }

  static formatUsageSpikeAlert(data) {
    return `**Usage Spike Detected**\n\n` +
      `**Current Usage:** \`${data.currentUsage}\`\n` +
      `**Normal Usage:** \`${data.normalUsage}\`\n` +
      `**Spike Factor:** \`${data.spikeFactor}x\`\n\n` +
      `System is handling the increased load.`;
  }

  static formatCachePerformanceAlert(data) {
    return `**Cache Performance**\n\n` +
      `**Hit Rate:** \`${data.hitRate}%\`\n` +
      `**Miss Rate:** \`${data.missRate}%\`\n` +
      `**Cache Size:** \`${data.cacheSize}\`\n\n` +
      `Cache performance is ${data.status}.`;
  }

  static formatMemoryAlert(data) {
    return `**Memory Usage Alert**\n\n` +
      `**Current Usage:** \`${data.usage}%\`\n` +
      `**Available:** \`${data.available}MB\`\n` +
      `**Threshold:** \`${data.threshold}%\`\n\n` +
      `Memory usage is high. Consider cleanup.`;
  }

  static formatErrorRateAlert(data) {
    return `**Error Rate Alert**\n\n` +
      `**Current Rate:** \`${data.rate}%\`\n` +
      `**Threshold:** \`${data.threshold}%\`\n` +
      `**Error Count:** \`${data.count}\`\n\n` +
      `Error rate is above normal threshold.`;
  }
}