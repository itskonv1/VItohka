import { Client, Collection } from "discord.js";
import colors from "./core/logger/Logger.mjs";
import config from "./config/config.mjs";
import intents from "./config/intents.mjs";
import { loadAll } from "./core/loaders/SystemLoader.mjs";
import WebhookLogger from "./core/logger/WebhookLogger.mjs";
import FileReloader from "./core/system/FileReloader.mjs";
import db from "./database/db.mjs";
class BotManager {
  constructor() {
    this.client = null;
    this.webhookLogger = null;
    this.fileReloader = null;
    this.isInitialized = false;
    this.shutdownHandlers = new Set();
  }
  async initialize() {
    try {
      console.log(colors.cyan(`${colors.symbols.arrow} Starting bot initialization...`));
      this.validateConfiguration();
      this.createClient();
      this.setupClientProperties();
      await this.initializeDatabase();
      await this.initializeAllHandlers();
      await this.initializeWebhookLogger();
      await this.initializeFileReloader();
      this.isInitialized = true;
      console.log(colors.success(`${colors.symbols.check} Bot initialization completed successfully`));
    } catch (error) {
      this.handleInitializationError(error);
    }
  }
  validateConfiguration() {
    if (!config.bot.token) throw new Error("No Discord token found in configuration");
    if (!config.bot.clientId) throw new Error("No client ID found in configuration");
    if (!config.database.uri) throw new Error("No MongoDB URI found in configuration");
    console.log(colors.info(`${colors.symbols.arrow} Configuration validated`));
  }

  async initializeDatabase() {
    try {
      await db.connect();
      this.client.database = db;
      console.log(colors.success(`${colors.symbols.check} Database initialized`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Database initialization failed:`), error.message);
      throw error;
    }
  }
  createClient() {
    this.client = new Client({
      intents: intents.getIntentArray(),
      partials: intents.getPartialsArray(),
    });
    console.log(colors.info(`${colors.symbols.arrow} Discord client created`));
  }
  setupClientProperties() {
    this.client.commands = new Collection();
    this.client.prefixCommands = new Collection();
    this.client.slashCommands = new Collection();
    this.client.cooldowns = new Collection();
    this.client.config = config;
    this.client.isReady = false;
    this.client.startTime = Date.now();
    console.log(colors.info(`${colors.symbols.arrow} Client properties configured`));
  }
  async initializeAllHandlers() {
    await loadAll(this.client);
  }
  async initializeWebhookLogger() {
    this.webhookLogger = new WebhookLogger(this.client);
    this.client.webhookLogger = this.webhookLogger;
  }

  async initializeFileReloader() {
    try {
      this.fileReloader = new FileReloader(this.client);
      this.client.fileReloader = this.fileReloader;
      this.fileReloader.init();
      console.log(colors.success(`${colors.symbols.check} File reloader initialized`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} File reloader initialization failed:`), error.message);
    }
  }
  handleInitializationError(error) {
    console.error(colors.error(`${colors.symbols.cross} Bot initialization failed:`), error.message);
    process.exit(1);
  }

  async shutdown() {
    console.log(colors.info(`${colors.symbols.arrow} Shutting down bot...`));
    
    if (this.fileReloader) {
      this.fileReloader.stopWatching();
      console.log(colors.info(`${colors.symbols.arrow} File reloader stopped`));
    }
    
    if (this.client?.dataManager?.isSyncing) {
      console.log(colors.info(`${colors.symbols.arrow} Stopping database sync...`));
      this.client.dataManager.isSyncing = false;
    }
    
    if (this.client) {
      this.client.destroy();
      console.log(colors.info(`${colors.symbols.arrow} Discord client destroyed`));
    }

    await db.disconnect();
    console.log(colors.info(`${colors.symbols.arrow} Database disconnected`));
    
    console.log(colors.success(`${colors.symbols.check} Bot shutdown completed`));
  }
  async start() {
    if (!this.isInitialized) throw new Error("Bot not initialized. Call initialize() first.");
    await this.client.login(config.bot.token);
  }
}
const botManager = new BotManager();
process.on('SIGINT', async () => {
  console.log(colors.warning(`${colors.symbols.warning} Received SIGINT, shutting down gracefully...`));
  await botManager.shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log(colors.warning(`${colors.symbols.warning} Received SIGTERM, shutting down gracefully...`));
  await botManager.shutdown();
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  console.error(colors.error(`${colors.symbols.cross} Uncaught Exception:`), error);
  botManager.shutdown().then(() => process.exit(1));
});

process.on('unhandledRejection', (reason, promise) => {
  console.error(colors.error(`${colors.symbols.cross} Unhandled Rejection at:`), promise, 'reason:', reason);
  botManager.shutdown().then(() => process.exit(1));
});

botManager.initialize()
  .then(() => botManager.start())
  .catch((error) => {
    console.error(colors.error(`${colors.symbols.cross} Failed to start bot:`), error);
    process.exit(1);
  });
