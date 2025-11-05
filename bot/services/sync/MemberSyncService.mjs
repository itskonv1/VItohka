export default class MemberSyncService {
  constructor(client) {
    this.client = client;
    this.dataManager = client.dataManager;
  }

  async onMemberJoin(member) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.syncMember(member, 'add');
      
      this.client.emit('memberJoined', {
        id: member.id,
        username: member.user.username,
        discriminator: member.user.discriminator,
        avatar: member.user.avatarURL(),
        guildId: member.guild.id,
        guildName: member.guild.name,
        joinedTimestamp: member.joinedTimestamp,
        createdTimestamp: member.user.createdTimestamp,
        timestamp: new Date().toISOString(),
        eventType: 'member_join'
      });
      
      return { success: true, member: member.id };
    } catch (error) {
      console.error('Failed to sync member on join:', error);
      return { success: false, error: error.message };
    }
  }

  async onMemberLeave(member) {
    if (!this.dataManager) return;
    
    try {
      await this.dataManager.syncMember(member, 'remove');
      
      this.client.emit('memberLeft', {
        id: member.id,
        username: member.user.username,
        discriminator: member.user.discriminator,
        avatar: member.user.avatarURL(),
        guildId: member.guild.id,
        guildName: member.guild.name,
        timestamp: new Date().toISOString(),
        eventType: 'member_leave'
      });
      
      return { success: true, member: member.id };
    } catch (error) {
      console.error('Failed to sync member on leave:', error);
      return { success: false, error: error.message };
    }
  }

  async syncMemberManually(guildId, memberId) {
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) throw new Error('Guild not found');
    
    const member = guild.members.cache.get(memberId);
    if (!member) throw new Error('Member not found');
    
    return await this.onMemberJoin(member);
  }
}

