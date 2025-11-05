import dotenv from "dotenv";
dotenv.config();
const createTokenConfiguration = () => {
  const env = process.env;
  const tokens = env.BOT_TOKENS ? env.BOT_TOKENS.split(',').map(token => token.trim()) : [
    // Add your tokens here or use environment variables
    ""
  ];
  const tokenSettings = {
    MAX_TOKENS: parseInt(env.MAX_TOKENS) || 100,
    AUTO_CHECK: env.AUTO_CHECK === "true",
    CHECK_INTERVAL: parseInt(env.CHECK_INTERVAL) || 300000,
    MAX_RESTART_ATTEMPTS: parseInt(env.MAX_RESTART_ATTEMPTS) || 3,
    RESTART_COOLDOWN: parseInt(env.RESTART_COOLDOWN) || 30000,
    HEALTH_CHECK_INTERVAL: parseInt(env.HEALTH_CHECK_INTERVAL) || 60000,
    LOGIN_DELAY: parseInt(env.LOGIN_DELAY) || 3000,
    STEALTH_MODE: env.STEALTH_MODE !== "true",
    AUTO_RESTART: env.AUTO_RESTART !== "true"
  };
  const stealthConfig = {
    USER_AGENT: env.USER_AGENT || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (HTML) Chrome/91.0.4472.124 Safari/537.36",
    BROWSER: env.BROWSER || "Discord iOS",
    OS: env.OS || "iOS",
    DEVICE: env.DEVICE || "iPhone",
    RATE_LIMIT_DELAY: parseInt(env.RATE_LIMIT_DELAY) || 2000,
    BULK_OPERATION_DELAY: parseInt(env.BULK_OPERATION_DELAY) || 1000
  };
  return {
    TOKENS: tokens,
    TOKEN_SETTINGS: tokenSettings,
    STEALTH_CONFIG: stealthConfig
  };
};
export default createTokenConfiguration();
