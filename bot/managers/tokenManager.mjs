import { Client as SelfbotClient } from "discord.js-selfbot-v13";
import ApiDataManager from "./ApiDataManager.mjs";
import CooldownManager from "../helpers/Cooldown.mjs";
import TaskManager from "./TaskManager.mjs";
import tokenConfig from '../config/tokens.mjs';
import colors from "../core/logger/Logger.mjs";

// Debug: Check if tokenConfig is loaded
console.log('TokenManager: tokenConfig loaded:', !!tokenConfig);
console.log('TokenManager: tokenConfig keys:', Object.keys(tokenConfig || {}));
class TokenValidator {
  constructor() {
    this.validTokens = new Set();
    this.invalidTokens = new Set();
  }
  async validateToken(token) {
    if (this.validTokens.has(token)) return true;
    if (this.invalidTokens.has(token)) return false;
    try {
      const response = await fetch('https://discord.com/api/v10/users/@me', {
        headers: {
          'Authorization': token,
          'Content-Type': 'application/json'
        }
      });
      if (response.ok) {
        this.validTokens.add(token);
        return true;
      } else {
        this.invalidTokens.add(token);
        return false;
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Token validation error:`), error.message);
      this.invalidTokens.add(token);
      return false;
    }
  }
  async validateMultipleTokens(tokens) {
    const results = await Promise.allSettled(
      tokens.map(token => this.validateToken(token))
    );
    return results.map((result, index) => ({
      token: tokens[index],
      valid: result.status === 'fulfilled' && result.value
    }));
  }
  getValidationStats() {
    return {
      valid: this.validTokens.size,
      invalid: this.invalidTokens.size,
      total: this.validTokens.size + this.invalidTokens.size
    };
  }
  clearCache() {
    this.validTokens.clear();
    this.invalidTokens.clear();
  }
}
class Ghost {
  constructor() {
    this.ghostMode = false;
    this.stealthSettings = {
      hideOnlineStatus: true,
      hideActivity: true,
      hideTyping: true,
      hidePresence: true
    };
  }
  enableGhostMode() {
    this.ghostMode = true;
    console.log('Ghost mode enabled - operating in stealth');
  }
  disableGhostMode() {
    this.ghostMode = false;
    console.log('Ghost mode disabled - normal operation');
  }
  isGhostMode() {
    return this.ghostMode;
  }
  getStealthSettings() {
    return { ...this.stealthSettings };
  }
  updateStealthSettings(settings) {
    this.stealthSettings = { ...this.stealthSettings, ...settings };
  }
  shouldHideActivity() {
    return this.ghostMode && this.stealthSettings.hideActivity;
  }
  shouldHidePresence() {
    return this.ghostMode && this.stealthSettings.hidePresence;
  }
  shouldHideTyping() {
    return this.ghostMode && this.stealthSettings.hideTyping;
  }
  shouldHideOnlineStatus() {
    return this.ghostMode && this.stealthSettings.hideOnlineStatus;
  }
}

class TokenManager {
  constructor() {
    this.tokens = [];
    this.clients = new Map();
    this.tokenStatus = new Map();
    this.autoRestartEnabled = tokenConfig.TOKEN_SETTINGS.AUTO_RESTART;
    this.healthCheckInterval = null;
    this.restartAttempts = new Map();
    this.maxRestartAttempts = tokenConfig.TOKEN_SETTINGS.MAX_RESTART_ATTEMPTS;
    this.initializeComponents();
  }
  initializeComponents() {
    this.validator = new TokenValidator();
    this.ghost = new Ghost();
    this.apiDataManager = new ApiDataManager();
    this.cooldownManager = new CooldownManager();
    this.taskManager = new TaskManager();
  }
  async loadTokens() {
    try {
      this.tokens = tokenConfig.TOKENS || [];
      console.log(colors.info(`${colors.symbols.arrow} Loaded ${this.tokens.length} tokens`));
      return this.tokens.length > 0;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error loading tokens:`), error.message);
      return false;
    }
  }
  async initializeAllTokens() {
    if (this.tokens.length === 0) {
      console.log(colors.warning(`${colors.symbols.exclamation} No tokens available`));
      return;
    }
    for (const token of this.tokens) {
      await this.initializeToken(token);
    }
    this.startHealthCheck();
  }
  async initializeToken(token) {
    try {
      const isValid = await this.validator.validateToken(token);
      if (!isValid) {
        console.log(colors.warning(`${colors.symbols.exclamation} Invalid token: ${token.slice(0, 10)}...`));
        return false;
      }
      const client = new SelfbotClient({
        checkUpdate: false,
        autoReconnect: tokenConfig.TOKEN_SETTINGS.AUTO_RESTART,
        requestTimeout: tokenConfig.TOKEN_SETTINGS.LOGIN_DELAY
      });
      await client.login(token);
      this.clients.set(token, client);
      this.tokenStatus.set(token, 'active');
      console.log(colors.success(`${colors.symbols.check} Token initialized: ${token.slice(0, 10)}...`));
      return true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Token initialization failed:`), error.message);
      this.tokenStatus.set(token, 'failed');
      return false;
    }
  }
  startHealthCheck() {
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, tokenConfig.TOKEN_SETTINGS.HEALTH_CHECK_INTERVAL);
  }
  async performHealthCheck() {
    for (const [token, client] of this.clients) {
      if (client.readyAt) {
        this.tokenStatus.set(token, 'active');
      } else {
        this.tokenStatus.set(token, 'inactive');
        if (this.autoRestartEnabled) {
          await this.restartToken(token);
        }
      }
    }
  }
  async restartToken(token) {
    const attempts = this.restartAttempts.get(token) || 0;
    if (attempts >= this.maxRestartAttempts) {
      console.log(colors.warning(`${colors.symbols.exclamation} Max restart attempts reached for token: ${token.slice(0, 10)}...`));
      return;
    }
    try {
      const client = this.clients.get(token);
      if (client) {
        client.destroy();
        this.clients.delete(token);
      }
      await this.initializeToken(token);
      this.restartAttempts.set(token, attempts + 1);
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Token restart failed:`), error.message);
    }
  }
  getTokens() {
    return [...this.tokens];
  }
  async addToken(token) {
    try {
      if (!token || typeof token !== 'string') {
        return { success: false, error: 'Invalid token input' };
      }
      if (this.tokens.includes(token)) {
        return { success: false, error: 'Token already exists' };
      }
      const initialized = await this.initializeToken(token);
      if (!initialized) {
        return { success: false, error: 'Initialization failed' };
      }
      this.tokens.push(token);
      const client = this.clients.get(token);
      const user = client?.user;
      return {
        success: true,
        user: user ? {
          username: user.username,
          discriminator: user.discriminator,
          id: user.id,
          verified: Boolean(user.verified),
        } : null,
      };
    } catch (err) {
      return { success: false, error: err?.message || String(err) };
    }
  }
  removeToken(token) {
    const idx = this.tokens.indexOf(token);
    if (idx === -1) return false;
    try {
      const client = this.clients.get(token);
      if (client) {
        try { client.destroy(); } catch {}
        this.clients.delete(token);
      }
      this.tokens.splice(idx, 1);
      this.tokenStatus.delete(token);
      this.restartAttempts.delete(token);
      return true;
    } catch {
      return false;
    }
  }
  getAvailableClients() {
    return Array.from(this.clients.values()).filter(c => Boolean(c?.readyAt));
  }
  getAggregateStats() {
    const clients = this.getAvailableClients();
    const totalGuilds = clients.reduce((acc, c) => acc + (c?.guilds?.cache?.size || 0), 0);
    const totalUsers = clients.reduce((acc, c) => acc + (c?.users?.cache?.size || 0), 0);
    const totalChannels = clients.reduce((acc, c) => acc + (c?.channels?.cache?.size || 0), 0);
    const avgGuilds = clients.length > 0 ? totalGuilds / clients.length : 0;
    return { totalGuilds, totalUsers, totalChannels, avgGuilds, clients: clients.length };
  }
  getTokenStatus() {
    let total = 0, online = 0, offline = 0, error = 0, failed = 0;
    for (const [, st] of this.tokenStatus) {
      total += 1;
      if (st === 'active') online += 1;
      else if (st === 'inactive') offline += 1;
      else if (st === 'failed') failed += 1;
      else error += 1;
    }
    return { total, online, offline, error, failed };
  }
  getStatuses() {
    return Array.from(this.tokenStatus.entries()).map(([token, status]) => ({ token, status }));
  }
  async forceRestartAll() {
    for (const token of this.tokens) {
      await this.restartToken(token);
    }
  }
  getActiveTokens() {
    return Array.from(this.clients.entries()).filter(([token, client]) => 
      client.readyAt && this.tokenStatus.get(token) === 'active'
    );
  }
  async shutdown() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    this.autoManager.stop();
    for (const [token, client] of this.clients) {
      try {
        client.destroy();
      } catch (error) {
        console.error(colors.error(`${colors.symbols.cross} Error destroying client:`), error.message);
      }
    }
    this.clients.clear();
    this.tokenStatus.clear();
    console.log(colors.success(`${colors.symbols.check} TokenManager shutdown complete`));
  }
}
export default TokenManager;


