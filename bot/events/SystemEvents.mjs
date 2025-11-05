import { Events } from "discord.js";
import ActivityRotator from '../core/system/ActivityRotator.mjs';
import colors from "../core/logger/Logger.mjs";

export const clientReady = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {

    try {

      console.log(colors.cyan(`${colors.symbols.check} ${client.user.tag} is online!`));
      console.log(colors.cyan(`${colors.symbols.check} Serving ${client.guilds.cache.size} servers`));
      console.log(colors.cyan(`${colors.symbols.check} Watching ${client.users.cache.size} users`));

      // Deploy slash commands now that client is ready
      if (client.commandHandler) {
        await client.commandHandler.deploySlashCommands();
      }

      const activityRotator = new ActivityRotator(client);
      activityRotator.start(30000);
      
      client.activityRotator = activityRotator;
      
      setTimeout(() => {
        if (client.dataManager) {
          client.dataManager.fullSync();
        }
      }, 2000);
    } catch (error) {
      console.error(colors.error(`[READY] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export default [clientReady];

