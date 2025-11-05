import { Events } from "discord.js";
import PresenceSyncService from '../services/sync/PresenceSyncService.mjs';
import colors from "../core/logger/Logger.mjs";

export const presenceUpdate = {
  name: Events.PresenceUpdate,
  async execute(oldPresence, newPresence, client) {
    try {
      const syncService = new PresenceSyncService(client);
      await syncService.onPresenceUpdate(oldPresence, newPresence);
    } catch (error) {
      console.error(colors.error(`[PRESENCE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export default [presenceUpdate];

