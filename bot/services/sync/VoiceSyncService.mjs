export default class VoiceSyncService {
  constructor(client) {
    this.client = client;
    this.dataManager = client.dataManager;
  }

  async onVoiceStateUpdate(oldState, newState) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.syncVoiceState(newState);
      
      const action = this.getVoiceAction(oldState, newState);
      
      this.client.emit('voiceStateChanged', {
        userId: newState.id,
        guildId: newState.guild.id,
        oldChannelId: oldState.channelId,
        newChannelId: newState.channelId,
        action,
        timestamp: new Date().toISOString()
      });
      
      return { success: true, action };
    } catch (error) {
      console.error('Failed to sync voice state:', error);
      return { success: false, error: error.message };
    }
  }

  getVoiceAction(oldState, newState) {
    if (!oldState.channelId && newState.channelId) return 'join';
    if (oldState.channelId && !newState.channelId) return 'leave';
    if (oldState.channelId !== newState.channelId) return 'move';
    return 'update';
  }

  async getVoiceStates(guildId) {
    if (!this.dataManager) return [];
    return await this.dataManager.guildRepo.listVoiceByGuild(guildId);
  }

  async getVoiceStatesByChannel(channelId) {
    if (!this.dataManager) return [];
    return await this.dataManager.guildRepo.listVoiceByChannel(channelId);
  }
}

