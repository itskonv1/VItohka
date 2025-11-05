import { Events } from "discord.js";
import MemberSyncService from "../services/sync/MemberSyncService.mjs";
import colors from "../core/logger/Logger.mjs";

export const guildMemberAdd = {
  name: Events.GuildMemberAdd,
  async execute(member, client) {
    try {
      const syncService = new MemberSyncService(client);
      await syncService.onMemberJoin(member);
    } catch (error) {
      console.error(colors.error(`[MEMBER_ADD] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export const guildMemberRemove = {
  name: Events.GuildMemberRemove,
  async execute(member, client) {
    try {
      const syncService = new MemberSyncService(client);
      await syncService.onMemberLeave(member);
    } catch (error) {
      console.error(colors.error(`[MEMBER_REMOVE] ${colors.symbols.cross} Error:`), error);
    }
  }
};

export default [guildMemberAdd, guildMemberRemove];

