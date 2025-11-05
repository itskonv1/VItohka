export default class PresenceSyncService {
  constructor(client) {
    this.client = client;
    this.dataManager = client.dataManager;
  }

  async onPresenceUpdate(oldPresence, newPresence) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.syncPresence(newPresence);
      
      const statusChanged = oldPresence?.status !== newPresence.status;
      const activityChanged = this.hasActivityChanged(oldPresence, newPresence);
      
      if (statusChanged || activityChanged) {
        this.client.emit('presenceChanged', {
          userId: newPresence.userId,
          guildId: newPresence.guild?.id,
          oldStatus: oldPresence?.status,
          newStatus: newPresence.status,
          activities: newPresence.activities.map(a => ({
            name: a.name,
            type: a.type
          })),
          statusChanged,
          activityChanged,
          timestamp: new Date().toISOString()
        });
      }
      
      return { success: true };
    } catch (error) {
      console.error('Failed to sync presence:', error);
      return { success: false, error: error.message };
    }
  }

  hasActivityChanged(oldPresence, newPresence) {
    const oldActivities = oldPresence?.activities || [];
    const newActivities = newPresence.activities || [];
    
    if (oldActivities.length !== newActivities.length) return true;
    
    return oldActivities.some((oldActivity, index) => {
      const newActivity = newActivities[index];
      return oldActivity?.name !== newActivity?.name || 
             oldActivity?.type !== newActivity?.type;
    });
  }

  async getUserPresence(userId, guildId = null) {
    if (!this.dataManager) return null;
    return await this.dataManager.memberRepo.getPresence(userId, guildId);
  }

  async getOnlineUsers(guildId = null) {
    if (!this.dataManager) return [];
    return await this.dataManager.memberRepo.listOnlinePresences(guildId);
  }

  async getUsersByActivity(activityType, guildId = null) {
    if (!this.dataManager) return [];
    return await this.dataManager.memberRepo.listPresencesByActivity(activityType, guildId);
  }
}

