import { Events } from "discord.js";
import GuildSyncService from "../services/sync/GuildSyncService.mjs";
import GuildLogger from "../core/logger/GuildLogger.mjs";
import WelcomeService from "../services/notification/WelcomeService.mjs";
import GoodbyeService from "../services/notification/GoodbyeService.mjs";
import colors from "../core/logger/Logger.mjs";

export const guildCreate = {
  name: Events.GuildCreate,
  async execute(guild, client) {
    try {
      const syncService = new GuildSyncService(client);
      const logger = new GuildLogger(client);
      const welcomeService = new WelcomeService(client);

      await Promise.allSettled([
        syncService.onGuildJoin(guild),
        logger.logGuildJoin(guild),
        welcomeService.sendGuildOwnerWelcome(guild)
      ]);
    } catch (error) {
      console.error(colors.error(`[GUILD_CREATE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export const guildDelete = {
  name: Events.GuildDelete,
  async execute(guild, client) {
    try {
      const syncService = new GuildSyncService(client);
      const logger = new GuildLogger(client);
      const goodbyeService = new GoodbyeService(client);

      await Promise.allSettled([
        syncService.onGuildLeave(guild),
        logger.logGuildLeave(guild),
        goodbyeService.handleGuildRemoval(guild)
      ]);

      console.log(colors.info(`Left guild: ${guild.name} (${guild.id})`));
    } catch (error) {
      console.error(colors.error(`[GUILD_DELETE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export default [guildCreate, guildDelete];

