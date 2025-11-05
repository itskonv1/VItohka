import TokenManager from '../managers/tokenManager.mjs';
import colors from "../core/logger/Logger.mjs";

/**
 * TokenHandler - Manages multiple bot tokens and their status
 * @class
 */
class TokenHandler {
  /**
   * Creates a new TokenHandler instance
   * @param {Object} client - The Discord client instance
   */
  constructor(client) {
    this.client = client;
    this.tokenManager = new TokenManager();
    this.isInitialized = false;
    this.initializationAttempts = 0;
    this.maxInitializationAttempts = 3;
  }

  /**
   * Validates token configuration before loading
   * @returns {boolean} - Whether the token configuration is valid
   */
  validateTokenConfig() {
    try {
      if (!this.tokenManager) {
        console.warn(colors.warning(`${colors.symbols.exclamation} TokenManager not initialized`));
        return false;
      }
      return true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Token configuration validation failed:`), error.message);
      return false;
    }
  }

  /**
   * Loads and initializes all available tokens
   * @returns {Promise<boolean>} - Whether the loading was successful
   */
  async loadTokens() {
    try {
      this.initializationAttempts++;
      
      if (!this.validateTokenConfig()) {
        console.error(colors.error(`${colors.symbols.cross} Token configuration validation failed`));
        return false;
      }
      const tokensLoaded = await this.tokenManager.loadTokens();
      if (!tokensLoaded) {
        console.log(colors.warning(`${colors.symbols.exclamation} No tokens available to load`));
        return false;
      }

      await this.tokenManager.initializeAllTokens();
      
      this.logTokenStatus();
      this.isInitialized = true;
      this.initializationAttempts = 0;
      return true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Token handler initialization failed (attempt ${this.initializationAttempts}):`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
      
      if (this.initializationAttempts < this.maxInitializationAttempts) {
        console.log(colors.yellow(`${colors.symbols.exclamation} Retrying token initialization in 5 seconds...`));
        setTimeout(() => this.loadTokens(), 5000);
      } else {
        console.error(colors.error(`${colors.symbols.cross} Maximum initialization attempts reached Token loading failed.`));
      }
      
      return false;
    }
  }

  /**
   * Logs the current status of all tokens
   * @returns {void}
   */
  logTokenStatus() {
    try {
      const status = this.getDetailedTokenStatus();
      let activeCount = 0;
      let failedCount = 0;
      let totalGuilds = 0;
      
      for (const [token, info] of Object.entries(status)) {
        const statusColor = info.status === 'active' ? colors.success : 
                           info.status === 'failed' ? colors.error : colors.warning;
        const statusIcon = info.status === 'active' ? colors.symbols.check : colors.symbols.exclamation;
        const guildInfo = info.status === 'active' ? ` | ${info.guilds} guilds` : '';
        
        console.log(`${statusColor} ${statusIcon} ${token}: ${info.user} (${info.status})${guildInfo}`);
        
        if (info.status === 'active') {
          activeCount++;
          totalGuilds += info.guilds;
        } else if (info.status === 'failed') {
          failedCount++;
        }
      }
      
      console.log(colors.blue(`${colors.symbols.arrow} Summary: ${activeCount} active, ${failedCount} failed, ${totalGuilds} total guilds`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error logging token status:`), error.message);
    }
  }

  /**
   * Gets detailed status information for all tokens
   * @returns {Object} - Detailed token status information
   */
  getDetailedTokenStatus() {
    try {
      const status = {};
      const clients = this.tokenManager?.clients || new Map();
      const tokenStatus = this.tokenManager?.tokenStatus || new Map();
      
      for (const [token, client] of clients) {
        const currentStatus = tokenStatus.get(token) || 'unknown';
        const guildCount = client?.guilds?.cache?.size || 0;
        const uptime = client?.readyAt ? Date.now() - client.readyAt : 0;
        
        status[token.slice(0, 10) + '...'] = {
          status: currentStatus,
          user: client?.user?.tag || 'Unknown',
          guilds: guildCount,
          readyAt: client?.readyAt,
          isReady: !!client?.readyAt,
          uptime: uptime,
          ping: client?.ws?.ping || 0
        };
      }
      return status;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error getting detailed token status:`), error.message);
      return {};
    }
  }

  /**
   * Gets all active tokens
   * @returns {Array} - Array of active token information
   */
  getActiveTokens() {
    try {
      return this.tokenManager?.getActiveTokens() || [];
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error getting active tokens:`), error.message);
      return [];
    }
  }

  /**
   * Gets the current token status
   * @returns {Object} - Token status information
   */
  getTokenStatus() {
    try {
      return this.tokenManager?.getTokenStatus() || {};
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error getting token status:`), error.message);
      return {};
    }
  }

  /**
   * Gets comprehensive token statistics
   * @returns {Object} - Token statistics
   */
  getTokenStats() {
    try {
      const status = this.getDetailedTokenStatus();
      const stats = {
        total: Object.keys(status).length,
        active: 0,
        failed: 0,
        unknown: 0,
        totalGuilds: 0,
        totalUsers: 0,
        averagePing: 0
      };

      let totalPing = 0;
      let pingCount = 0;

      for (const info of Object.values(status)) {
        if (info.status === 'active') {
          stats.active++;
          stats.totalGuilds += info.guilds;
          if (info.ping > 0) {
            totalPing += info.ping;
            pingCount++;
          }
        } else if (info.status === 'failed') {
          stats.failed++;
        } else {
          stats.unknown++;
        }
      }

      stats.averagePing = pingCount > 0 ? Math.round(totalPing / pingCount) : 0;
      return stats;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error getting token statistics:`), error.message);
      return { total: 0, active: 0, failed: 0, unknown: 0, totalGuilds: 0, totalUsers: 0, averagePing: 0 };
    }
  }

  /**
   * Reloads all tokens
   * @returns {Promise<boolean>} - Whether the reload was successful
   */
  async reloadTokens() {
    try {
      this.isInitialized = false;
      this.initializationAttempts = 0;
      return await this.loadTokens();
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error reloading tokens:`), error.message);
      return false;
    }
  }

  /**
   * Shuts down the token handler and all associated clients
   * @returns {Promise<void>}
   */
  async shutdown() {
    try {
      
      if (this.tokenManager) {
        await this.tokenManager.shutdown();
      }
      
      this.isInitialized = false;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error during token handler shutdown:`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
    }
  }
}

export default TokenHandler;
