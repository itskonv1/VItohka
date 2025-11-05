import { EventEmitter } from 'events';
import WebhookLogger from "../logger/WebhookLogger.mjs";

class AntiCrashSystem extends EventEmitter {
  constructor(client) {
    super();
    this.client = client;
    this.crashCount = 0;
    this.maxCrashes = 5;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 5000;
    this.isShuttingDown = false;
    this.crashWindow = 300000;
    this.crashTimes = [];
    this.webhookLogger = null;
    this.errorCache = new Map();
    this.errorCooldown = 30000;
    
    this.init();
  }
  shouldLogError(errorType, errorMessage) {
    const errorKey = `${errorType}_${errorMessage}`;
    const now = Date.now();
    const lastLogged = this.errorCache.get(errorKey);
    
    if (lastLogged && (now - lastLogged) < this.errorCooldown) {
      return false;
    }
    
    this.errorCache.set(errorKey, now);
    return true;
  }

  cleanupErrorCache() {
    const now = Date.now();
    for (const [key, timestamp] of this.errorCache.entries()) {
      if (now - timestamp > this.errorCooldown * 2) {
        this.errorCache.delete(key);
      }
    }
  }

  init() {
    this.setupProcessHandlers();
    this.setupDiscordHandlers();
    this.webhookLogger = new WebhookLogger(this.client);
  }

  setupProcessHandlers() {
    process.on('uncaughtException', (error) => {
      this.handleCriticalError('uncaughtException', error);
    });

    process.on('unhandledRejection', (reason) => {
      this.handleCriticalError('unhandledRejection', reason);
    });

    process.on('SIGINT', () => this.performGracefulShutdown());
    process.on('SIGTERM', () => this.performGracefulShutdown());
  }

  setupDiscordHandlers() {
    if (!this.client) return;

    this.client.on('error', (error) => {
      this.handleDiscordError(error);
    });

    this.client.on('disconnect', () => {
      this.handleDisconnect();
    });

    this.client.on('reconnecting', () => {
      this.emit('reconnecting');
    });

    this.client.on('resume', () => {
      this.reconnectAttempts = 0;
      this.emit('reconnected');
    });
  }
  async handleCriticalError(type, error) {
    this.crashCount++;
    this.crashTimes.push(Date.now());
    this.cleanupOldCrashes();
    this.cleanupErrorCache();
    
    const errorMessage = error.message || error;
    if (!this.shouldLogError(type, errorMessage)) {
      return;
    }
    
    const errorDetails = {
      type,
      message: errorMessage,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      crashCount: this.crashCount,
      uptime: process.uptime()
    };

    if (this.webhookLogger) {
      await this.webhookLogger.logError(
        `Critical Error - ${type}`, 
        errorDetails, 
        null, 
        { 
          crashCount: this.crashCount, 
          maxCrashes: this.maxCrashes, 
          uptime: Math.floor(errorDetails.uptime) 
        }
      );
    }

    if (this.shouldRestart()) {
      await this.performEmergencyShutdown();
    } else {
      setTimeout(() => {
        this.attemptRecovery();
      }, 5000);
    }
  }
  async handleDiscordError(error) {
    if (this.isConnectionError(error)) {
      await this.handleConnectionError(error);
    } else if (this.isRateLimitError(error)) {
      await this.handleRateLimitError(error);
    } else {
      const errorMessage = error.message || error;
      if (!this.shouldLogError('Discord Error', errorMessage)) {
        return;
      }
      
      if (this.webhookLogger) {
        await this.webhookLogger.logError(
          'Discord Error',
          error,
          null,
          { 
            code: error.code || 'N/A', 
            type: error.constructor.name 
          }
        );
      }
    }
  }

  async handleConnectionError(error) {
    this.reconnectAttempts++;
    
    const errorMessage = error.message || error;
    if (!this.shouldLogError('Connection Error', errorMessage)) {
      return;
    }
    
    if (this.webhookLogger) {
      await this.webhookLogger.logError(
        'Connection Error',
        error,
        null,
        { 
          code: error.code,
          attempt: this.reconnectAttempts,
          maxAttempts: this.maxReconnectAttempts,
          action: 'Reconnecting...'
        }
      );
    }
    
    if (this.reconnectAttempts <= this.maxReconnectAttempts) {
      setTimeout(() => {
        this.attemptReconnect();
      }, this.reconnectDelay * this.reconnectAttempts);
    }
  }

  async handleRateLimitError(error) {
    const retryAfter = error.retry_after || 1000;
    
    const errorMessage = error.message || error;
    if (!this.shouldLogError('Rate Limit Error', errorMessage)) {
      return;
    }
    
    if (this.webhookLogger) {
      await this.webhookLogger.logError(
        'Rate Limit Hit',
        error,
        null,
        { 
          retryAfter: retryAfter,
          limit: error.limit || 'N/A',
          remaining: error.remaining || 'N/A',
          action: 'Waiting...'
        }
      );
    }
    
    setTimeout(() => {
      this.attemptRecovery();
    }, retryAfter);
  }

  handleDisconnect() {
    this.attemptReconnect();
  }

  attemptRecovery() {
    this.emit('attemptingRecovery');
    this.clearCollections();
  }

  attemptReconnect() {
    if (!this.client || this.isShuttingDown) return;
    
    try {
      this.client.destroy();
      setTimeout(() => {
        this.client.login(process.env.DISCORD_TOKEN).catch(error => {
          this.handleDiscordError(error);
        });
      }, 5000);
    } catch (error) {
      this.handleDiscordError(error);
    }
  }

  clearCollections() {
    if (this.client) {
      if (this.client.prefixCommands) this.client.prefixCommands.clear();
      if (this.client.slashCommands) this.client.slashCommands.clear();
      if (this.client.cooldowns) this.client.cooldowns.clear();
    }
  }

  async performEmergencyShutdown() {
    if (this.webhookLogger) {
      await this.webhookLogger.logError(
        'Emergency Shutdown Skipped',
        new Error('Emergency shutdown was skipped'),
        null,
        { 
          crashCount: this.crashCount,
          maxCrashes: this.maxCrashes,
          status: 'Skipping shutdown, continuing operation...',
          uptime: Math.floor(process.uptime())
        }
      );
    }
  }

  performGracefulShutdown() {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;
    
    console.log('AntiCrash: Graceful shutdown initiated');
  }

  shouldRestart() {
    return this.crashCount >= this.maxCrashes;
  }

  cleanupOldCrashes() {
    const now = Date.now();
    this.crashTimes = this.crashTimes.filter(time => now - time < this.crashWindow);
  }

  isConnectionError(error) {
    return error.code === 'ECONNRESET' || 
           error.code === 'ENOTFOUND' || 
           error.code === 'ETIMEDOUT' ||
           error.message.includes('Connection reset') ||
           error.message.includes('WebSocket connection closed');
  }

  isRateLimitError(error) {
    return error.code === 429 || 
           error.message.includes('rate limit') ||
           error.message.includes('Too Many Requests');
  }
  getStats() {
    return {
      crashCount: this.crashCount,
      reconnectAttempts: this.reconnectAttempts,
      uptime: process.uptime(),
      isShuttingDown: this.isShuttingDown,
      recentCrashes: this.crashTimes.length
    };
  }

  async handleMessageError(error, message) {
    const errorMessage = error.message || error;
    if (!this.shouldLogError('Message Error', errorMessage)) {
      return;
    }
    
    if (this.webhookLogger) {
      await this.webhookLogger.logError(
        'Message Error',
        error,
        message.guild?.id || null,
        { 
          channel: message.channel.id,
          user: message.author.id,
          content: message.content.substring(0, 100)
        }
      );
    }
  }

  async handleInteractionError(error, interaction) {
    const errorMessage = error.message || error;
    if (!this.shouldLogError('Interaction Error', errorMessage)) {
      return;
    }
    
    if (this.webhookLogger) {
      await webhookLogger.logError(
        'Interaction Error',
        error,
        interaction.guild?.id || null,
        { 
          type: interaction.type,
          command: interaction.commandName || 'N/A',
          user: interaction.user.id,
          guild: interaction.guild?.name || 'DM'
        }
      );
    }
  }

  reset() {
    this.crashCount = 0;
    this.reconnectAttempts = 0;
    this.crashTimes = [];
  }
}

export default AntiCrashSystem;
