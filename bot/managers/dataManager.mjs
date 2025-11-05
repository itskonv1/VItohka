import { EntityRepository, GuildRepository, MemberRepository, AIRepository } from '../database/db.mjs';
import FetchManager from './fetchManager.mjs';

class DataManager {
  constructor(client) {
    this.client = client;
    this.entityRepo = new EntityRepository();
    this.guildRepo = new GuildRepository();
    this.memberRepo = new MemberRepository();
    this.aiRepository = new AIRepository();
    this.fetch = new FetchManager(client);
    this.syncQueue = new Map();
    this.isSyncing = false;
    this.syncInterval = null;
  }

  isBotInGuild(guildId) {
    if (!this.client || !this.client.guilds) return false;
    return this.client.guilds.cache.has(guildId);
  }

  async getGuildData(guildId) {
    return await this.fetch.guild(guildId);
  }

  async getGuildMembers(guildId) {
    return await this.fetch.members(guildId);
  }

  async getGuildChannels(guildId) {
    return await this.fetch.channels(guildId);
  }

  async getGuildRoles(guildId) {
    return await this.fetch.roles(guildId);
  }

  async getGuildEmojis(guildId) {
    return await this.fetch.emojis(guildId);
  }

  async searchMembers(guildId, searchTerm) {
    const members = await this.getGuildMembers(guildId);
    const search = searchTerm.toLowerCase();
    return members.filter(m => 
      m.username?.toLowerCase().includes(search) || 
      m.id?.includes(searchTerm)
    );
  }

  async getMemberById(guildId, userId) {
    const members = await this.getGuildMembers(guildId);
    return members.find(m => m.id === userId);
  }

  async getAllGuilds() {
    const all = await this.entityRepo.listEntities({ type: 'guild' });
    const botGuilds = all.filter(g => g.source === 'bot');
    const tokenGuilds = all.filter(g => g.source === 'token');
    return {
      botGuilds,
      tokenGuilds
    };
  }

  async getStats() {
    const all = await this.entityRepo.listEntities({ type: 'guild' });
    const botGuilds = all.filter(g => g.source === 'bot').length;
    const tokenGuilds = all.filter(g => g.source === 'token').length;
    return {
      bot: { totalGuilds: botGuilds, totalMembers: 0 },
      token: { totalGuilds: tokenGuilds, totalMembers: 0 },
      total: { guilds: botGuilds + tokenGuilds, members: 0 }
    };
  }


  async deleteGuildData(guildId) {
    const source = this.isBotInGuild(guildId) ? 'bot' : 'token';
    return await this.entityRepo.deleteEntity(guildId, 'guild', source);
  }

  getBotGuildIds() {
    return Array.from(this.client.guilds.cache.keys());
  }

  async getTokenGuildIds() {
    const tokenManager = this.client?.tokenHandler?.tokenManager;
    if (!tokenManager) return [];
    
    const guildIds = new Set();
    for (const client of tokenManager.clients.values()) {
      client.guilds.cache.forEach(g => guildIds.add(g.id));
    }
    return Array.from(guildIds);
  }

  async getAllUniqueGuildIds() {
    const botGuilds = this.getBotGuildIds();
    const tokenGuilds = await this.getTokenGuildIds();
    
    return {
      botOnly: botGuilds,
      tokenOnly: tokenGuilds.filter(id => !botGuilds.includes(id)),
      both: botGuilds.filter(id => tokenGuilds.includes(id)),
      all: Array.from(new Set([...botGuilds, ...tokenGuilds]))
    };
  }

  getPreferredSource(guildId) {
    const isBotInGuild = this.client.guilds.cache.has(guildId);
    return isBotInGuild ? 'bot' : 'token';
  }

  async syncGuild(guild) {
    try {
      if (!this.client.database?.isHealthy()) {
        console.warn(`Database not available, skipping sync for guild ${guild.id}`);
        return false;
      }

      const source = this.getPreferredSource(guild.id);
      
      await this.guildRepo.upsertGuild({
        id: guild.id,
        name: guild.name,
        ownerId: guild.ownerId,
        ownerRef: source === 'bot' ? this.client.user.id : null,
        icon: guild.icon,
        splash: guild.splash,
        banner: guild.banner,
        description: guild.description,
        verificationLevel: guild.verificationLevel,
        features: guild.features,
        memberCount: guild.memberCount,
        premiumTier: guild.premiumTier,
        premiumSubscriptionCount: guild.premiumSubscriptionCount,
        large: guild.memberCount > 250,
        joinedAt: guild.joinedAt,
        source
      });

      await this.syncGuildEntities(guild, source);
      return true;
    } catch (error) {
      console.error(`Failed to sync guild ${guild.id}:`, error);
      return false;
    }
  }

  async syncGuildEntities(guild, source) {
    const promises = [];

    promises.push(this.syncChannels(guild, source));
    promises.push(this.syncRoles(guild, source));
    promises.push(this.syncEmojis(guild, source));
    
    if (guild.stickers?.cache) {
      promises.push(this.syncStickers(guild, source));
    }

    if (source === 'bot') {
      promises.push(this.syncMembers(guild, source));
    }

    await Promise.allSettled(promises);
  }

  async syncChannels(guild, source) {
    const channels = guild.channels.cache.map(ch => ({
      id: ch.id,
      guildId: guild.id,
      name: ch.name,
      type: ch.type,
      position: ch.rawPosition,
      parentId: ch.parentId,
      topic: ch.topic,
      nsfw: ch.nsfw,
      rateLimitPerUser: ch.rateLimitPerUser,
      bitrate: ch.bitrate,
      userLimit: ch.userLimit,
      source,
      ownerRef: source === 'bot' ? this.client.user.id : null
    }));

    for (const channel of channels) {
      await this.guildRepo.upsertChannel(channel);
    }
  }

  async syncRoles(guild, source) {
    const roles = guild.roles.cache.map(r => ({
      id: r.id,
      guildId: guild.id,
      name: r.name,
      color: r.color,
      position: r.position,
      permissions: r.permissions.bitfield.toString(),
      hoist: r.hoist,
      mentionable: r.mentionable,
      managed: r.managed,
      icon: r.icon,
      unicodeEmoji: r.unicodeEmoji,
      source,
      ownerRef: source === 'bot' ? this.client.user.id : null
    }));

    for (const role of roles) {
      await this.guildRepo.upsertRole(role);
    }
  }

  async syncEmojis(guild, source) {
    const emojis = guild.emojis.cache.map(e => ({
      id: e.id,
      guildId: guild.id,
      name: e.name,
      animated: e.animated,
      managed: e.managed,
      requireColons: e.requireColons,
      available: e.available,
      source,
      ownerRef: source === 'bot' ? this.client.user.id : null
    }));

    for (const emoji of emojis) {
      await this.guildRepo.upsertEmoji(emoji);
    }
  }

  async syncStickers(guild, source) {
    const stickers = guild.stickers.cache.map(s => ({
      id: s.id,
      guildId: guild.id,
      name: s.name,
      description: s.description,
      tags: s.tags,
      type: s.type,
      formatType: s.format,
      available: s.available,
      source,
      ownerRef: source === 'bot' ? this.client.user.id : null
    }));

    for (const sticker of stickers) {
      await this.guildRepo.upsertSticker(sticker);
    }
  }

  async syncMembers(guild, source) {
    const members = guild.members.cache.map(m => ({
      id: `${guild.id}-${m.id}`,
      guildId: guild.id,
      userId: m.id,
      username: m.user.username,
      globalName: m.user.globalName,
      discriminator: m.user.discriminator,
      nickname: m.nickname,
      avatar: m.avatar,
      roles: m.roles.cache.map(r => r.id),
      joinedAt: m.joinedAt,
      premiumSince: m.premiumSince,
      deaf: m.voice?.deaf || false,
      mute: m.voice?.mute || false,
      bot: m.user.bot,
      source,
      ownerRef: this.client.user.id
    }));

    for (const member of members) {
      await this.memberRepo.upsertMember(member);
    }
  }

  async syncVoiceState(voiceState) {
    if (!voiceState.channelId) {
      await this.guildRepo.deleteVoiceState(`${voiceState.guild.id}-${voiceState.id}`, 'bot');
      return;
    }

    await this.guildRepo.upsertVoiceState({
      id: `${voiceState.guild.id}-${voiceState.id}`,
      guildId: voiceState.guild.id,
      channelId: voiceState.channelId,
      userId: voiceState.id,
      sessionId: voiceState.sessionId,
      deaf: voiceState.deaf,
      mute: voiceState.mute,
      selfDeaf: voiceState.selfDeaf,
      selfMute: voiceState.selfMute,
      selfVideo: voiceState.selfVideo,
      selfStream: voiceState.streaming,
      source: 'bot',
      ownerRef: this.client.user.id
    });
  }

  async syncPresence(presence) {
    const activities = presence.activities.map(a => ({
      name: a.name,
      type: a.type,
      url: a.url,
      details: a.details,
      state: a.state
    }));

    const clientStatus = {
      desktop: presence.clientStatus?.desktop || 'offline',
      mobile: presence.clientStatus?.mobile || 'offline',
      web: presence.clientStatus?.web || 'offline'
    };

    await this.memberRepo.upsertPresence({
      userId: presence.userId,
      guildId: presence.guild?.id,
      status: presence.status,
      activities,
      clientStatus,
      source: 'bot',
      ownerRef: this.client.user.id
    });
  }

  async syncMember(member, action = 'add') {
    if (action === 'remove') {
      await this.memberRepo.deleteMember(`${member.guild.id}-${member.id}`, 'bot');
      return;
    }

    await this.memberRepo.upsertMember({
      id: `${member.guild.id}-${member.id}`,
      guildId: member.guild.id,
      userId: member.id,
      username: member.user.username,
      globalName: member.user.globalName,
      discriminator: member.user.discriminator,
      nickname: member.nickname,
      avatar: member.avatar,
      roles: member.roles.cache.map(r => r.id),
      joinedAt: member.joinedAt,
      premiumSince: member.premiumSince,
      deaf: member.voice?.deaf || false,
      mute: member.voice?.mute || false,
      bot: member.user.bot,
      source: 'bot',
      ownerRef: this.client.user.id
    });
  }

  async fullSync() {
    if (this.isSyncing) {
      console.log('Sync already in progress, skipping...');
      return;
    }

    this.isSyncing = true;

    try {
      if (!this.client.database?.isHealthy()) {
        console.warn('Database not available, skipping full sync');
        return;
      }

      if (this.client.readyTimestamp === null) {
        console.warn('Bot not ready yet, skipping full sync');
        return;
      }

      const { botOnly, tokenOnly, both } = await this.getAllUniqueGuildIds();

      let syncedCount = 0;
      let failedCount = 0;

      for (const guildId of botOnly) {
        if (!this.isSyncing) {
          console.log('Sync cancelled during shutdown');
          break;
        }
        
        const guild = this.client.guilds.cache.get(guildId);
        if (guild) {
          try {
            const success = await this.syncGuild(guild);
            if (success) syncedCount++;
            else failedCount++;
          } catch (error) {
            console.error(`Database not available, skipping sync for guild ${guildId}`);
            failedCount++;
          }
        }
      }

      for (const guildId of tokenOnly) {
        if (!this.isSyncing) {
          console.log('Sync cancelled during shutdown');
          break;
        }
        
        try {
          await this.syncTokenGuild(guildId);
          syncedCount++;
        } catch (error) {
          console.error(`Database not available, skipping sync for guild ${guildId}`);
          failedCount++;
        }
      }

      console.log(`Full sync completed: ${syncedCount} guilds synced, ${failedCount} failed`);
    } catch (error) {
      console.error('Full sync failed:', error);
    } finally {
      this.isSyncing = false;
    }
  }

  async syncTokenGuild(guildId) {
    const tokenManager = this.client?.tokenHandler?.tokenManager;
    if (!tokenManager) return;

    for (const client of tokenManager.clients.values()) {
      const guild = client.guilds.cache.get(guildId);
      if (guild) {
        await this.syncGuild(guild);
        break;
      }
    }
  }

  startAutoSync(intervalMs = 900000) {
    if (this.syncInterval) {
      console.log('Auto-sync already running');
      return;
    }

    console.log(`Starting auto-sync every ${intervalMs / 1000 / 60} minutes`);
    this.syncInterval = setInterval(() => this.fullSync(), intervalMs);
  }

  stopAutoSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.log('Auto-sync stopped');
    }
  }

  async getSyncStats() {
    const { botOnly, tokenOnly, both, all } = await this.getAllUniqueGuildIds();
    const guilds = await this.entityRepo.countByType('guild');
    const members = await this.entityRepo.countByType('member');
    const channels = await this.entityRepo.countByType('channel');
    const roles = await this.entityRepo.countByType('role');

    return {
      guilds: {
        botOnly: botOnly.length,
        tokenOnly: tokenOnly.length,
        both: both.length,
        total: all.length,
        inDb: guilds
      },
      entities: {
        members,
        channels,
        roles
      },
      syncing: this.isSyncing
    };
  }
}

export default DataManager;
