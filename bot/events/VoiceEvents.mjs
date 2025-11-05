import { Events } from "discord.js";
import VoiceSyncService from '../services/sync/VoiceSyncService.mjs';
import colors from "../core/logger/Logger.mjs";

export const voiceStateUpdate = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState, client) {
    try {
      const syncService = new VoiceSyncService(client);
      await syncService.onVoiceStateUpdate(oldState, newState);
    } catch (error) {
      console.error(colors.error(`[VOICE_STATE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export default [voiceStateUpdate];

