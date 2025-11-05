import dotenv from "dotenv";
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const createConfig = () => {
  const env = process.env;
  const botConfig = {
    name: "Tohka",
    version: "1.0.0",
    prefix: env.PREFIX || "-",
    token: env.DISCORD_TOKEN,
    clientId: env.CLIENT_ID,
    devGuildId: env.DEVGUILD_ID,
    devIds: env.DEV_IDs ? env.DEV_IDs.split(',').map(id => id.trim()) : [],
    support: env.SUPPORT || "https://discord.gg/vihub",
    slashCommands: {
      enabled: env.SLASH_COMMANDS_ENABLED !== "false",
      global: env.SLASH_COMMANDS_GLOBAL !== "false",
      categories: {
        general: env.SLASH_GENERAL_ENABLED !== "false",
        channel: env.SLASH_CHANNEL_ENABLED !== "false",
        dev: env.SLASH_DEV_ENABLED !== "false",
        leadboard: env.SLASH_LEADBOARD_ENABLED !== "false",
        roles: env.SLASH_ROLES_ENABLED !== "false",
        server: env.SLASH_SERVER_ENABLED !== "false",
        user: env.SLASH_USER_ENABLED !== "false",
        webhook: env.SLASH_WEBHOOK_ENABLED !== "false",
      },
      individual: {}
    }
  };
  const databaseConfig = {
    uri: env.MONGODB_URI,
    options: {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4
    }
  };
  const webhookConfig = {
    url: env.WEBHOOK_URL || null,
  };
  const environmentConfig = {
    nodeEnv: env.NODE_ENV || "development",
    debug: env.DEBUG === "true",
    isProduction: env.NODE_ENV === "production",
    isDevelopment: env.NODE_ENV === "development"
  };
  return {
    bot: botConfig,
    database: databaseConfig,
    webhook: webhookConfig,
    environment: environmentConfig
  };
};
export default createConfig();
