export default class GuildSyncService {
  constructor(client) {
    this.client = client;
    this.dataManager = client.dataManager;
  }

  async onGuildJoin(guild) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.syncGuild(guild);
      return { success: true, guild: guild.id };
    } catch (error) {
      console.error('Failed to sync guild on join:', error);
      return { success: false, error: error.message };
    }
  }

  async onGuildLeave(guild) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.guildRepo.deleteGuild(guild.id, 'bot');
      return { success: true, guild: guild.id };
    } catch (error) {
      console.error('Failed to remove guild on leave:', error);
      return { success: false, error: error.message };
    }
  }

  async syncGuildManually(guildId) {
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) throw new Error('Guild not found');
    
    return await this.onGuildJoin(guild);
  }

  async syncAllGuilds() {
    if (!this.dataManager) return { success: false };
    
    try {
      await this.dataManager.fullSync();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

