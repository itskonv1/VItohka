import { EntityRepository, GuildRepository, MemberRepository } from '../database/db.mjs';

export default class FetchManager {
  constructor(client) {
    this.client = client;
    this.entityRepo = new EntityRepository();
    this.guildRepo = new GuildRepository();
    this.memberRepo = new MemberRepository();
    this.fetchCache = new Map();
    this.cacheTimeout = 60000;
  }

  isBotInGuild(guildId) {
    if (!this.client || !this.client.guilds) return false;
    return this.client.guilds.cache.has(guildId);
  }

  isTokenInGuild(guildId) {
    const tokenManager = this.client?.tokenHandler?.tokenManager;
    if (!tokenManager) return false;
    
    for (const client of tokenManager.clients.values()) {
      if (client.guilds.cache.has(guildId)) return true;
    }
    return false;
  }

  getPreferredSource(guildId) {
    if (this.isBotInGuild(guildId)) return 'bot';
    if (this.isTokenInGuild(guildId)) return 'token';
    return 'db';
  }

  getCached(key) {
    const cached = this.fetchCache.get(key);
    if (!cached) return null;
    if (Date.now() - cached.timestamp > this.cacheTimeout) {
      this.fetchCache.delete(key);
      return null;
    }
    return cached.data;
  }

  setCache(key, data) {
    this.fetchCache.set(key, { data, timestamp: Date.now() });
  }

  async guild(guildId) {
    const cacheKey = `guild:${guildId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const source = this.getPreferredSource(guildId);
    
    if (source === 'bot') {
      const g = this.client.guilds.cache.get(guildId);
      if (g) {
        const data = { 
          id: g.id, 
          name: g.name, 
          source: 'bot', 
          ownerRef: this.client.user.id,
          memberCount: g.memberCount,
          icon: g.iconURL(),
          ownerId: g.ownerId
        };
        this.setCache(cacheKey, data);
        return data;
      }
    }

    if (source === 'token') {
      const tokenManager = this.client?.tokenHandler?.tokenManager;
      if (tokenManager) {
        for (const client of tokenManager.clients.values()) {
          const g = client.guilds.cache.get(guildId);
          if (g) {
            const data = { 
              id: g.id, 
              name: g.name, 
              source: 'token',
              ownerRef: client.user.id,
              memberCount: g.memberCount,
              icon: g.iconURL(),
              ownerId: g.ownerId
            };
            this.setCache(cacheKey, data);
            return data;
          }
        }
      }
    }

    const dbGuild = await this.guildRepo.getGuild(guildId);
    if (dbGuild) {
      this.setCache(cacheKey, dbGuild);
      return dbGuild;
    }

    return null;
  }

  async members(guildId) {
    const cacheKey = `members:${guildId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const source = this.getPreferredSource(guildId);

    if (source === 'bot') {
      const g = this.client.guilds.cache.get(guildId);
      if (g) {
        const members = g.members.cache.map(m => ({ 
          id: m.id, 
          username: m.user.username,
          avatar: m.user.avatarURL(),
          bot: m.user.bot,
          roles: m.roles.cache.map(r => r.id)
        }));
        this.setCache(cacheKey, members);
        return members;
      }
    }

    if (source === 'token') {
      const tokenManager = this.client?.tokenHandler?.tokenManager;
      if (tokenManager) {
        for (const client of tokenManager.clients.values()) {
          const g = client.guilds.cache.get(guildId);
          if (g) {
            const members = g.members.cache.map(m => ({ 
              id: m.id, 
              username: m.user.username,
              avatar: m.user.avatarURL(),
              bot: m.user.bot
            }));
            this.setCache(cacheKey, members);
            return members;
          }
        }
      }
    }

    const dbMembers = await this.memberRepo.listMembersByGuild(guildId);
    const members = dbMembers.map(m => ({ 
      id: m.meta?.userId || m.id, 
      username: m.meta?.username || m.name,
      avatar: m.meta?.avatar,
      bot: m.meta?.bot
    }));
    this.setCache(cacheKey, members);
    return members;
  }

  async channels(guildId) {
    const cacheKey = `channels:${guildId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const source = this.getPreferredSource(guildId);

    if (source === 'bot') {
      const g = this.client.guilds.cache.get(guildId);
      if (g) {
        const channels = g.channels.cache.map(c => ({ 
          id: c.id, 
          name: c.name, 
          type: c.type,
          position: c.position
        }));
        this.setCache(cacheKey, channels);
        return channels;
      }
    }

    if (source === 'token') {
      const tokenManager = this.client?.tokenHandler?.tokenManager;
      if (tokenManager) {
        for (const client of tokenManager.clients.values()) {
          const g = client.guilds.cache.get(guildId);
          if (g) {
            const channels = g.channels.cache.map(c => ({ 
              id: c.id, 
              name: c.name, 
              type: c.type,
              position: c.position
            }));
            this.setCache(cacheKey, channels);
            return channels;
          }
        }
      }
    }

    const dbChannels = await this.guildRepo.listChannelsByGuild(guildId);
    const channels = dbChannels.map(c => ({ 
      id: c.id, 
      name: c.name, 
      type: c.meta?.channelType,
      position: c.meta?.position
    }));
    this.setCache(cacheKey, channels);
    return channels;
  }

  async roles(guildId) {
    const cacheKey = `roles:${guildId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const source = this.getPreferredSource(guildId);

    if (source === 'bot') {
      const g = this.client.guilds.cache.get(guildId);
      if (g) {
        const roles = g.roles.cache.map(r => ({ 
          id: r.id, 
          name: r.name,
          color: r.hexColor,
          position: r.position
        }));
        this.setCache(cacheKey, roles);
        return roles;
      }
    }

    if (source === 'token') {
      const tokenManager = this.client?.tokenHandler?.tokenManager;
      if (tokenManager) {
        for (const client of tokenManager.clients.values()) {
          const g = client.guilds.cache.get(guildId);
          if (g) {
            const roles = g.roles.cache.map(r => ({ 
              id: r.id, 
              name: r.name,
              color: r.hexColor,
              position: r.position
            }));
            this.setCache(cacheKey, roles);
            return roles;
          }
        }
      }
    }

    const dbRoles = await this.guildRepo.listRolesByGuild(guildId);
    const roles = dbRoles.map(r => ({ 
      id: r.id, 
      name: r.name,
      color: r.meta?.color,
      position: r.meta?.position
    }));
    this.setCache(cacheKey, roles);
    return roles;
  }

  async emojis(guildId) {
    const cacheKey = `emojis:${guildId}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const source = this.getPreferredSource(guildId);

    if (source !== 'db') {
      const g = source === 'bot' 
        ? this.client.guilds.cache.get(guildId)
        : this.getTokenGuild(guildId);
        
      if (g) {
        const emojis = g.emojis.cache.map(e => ({ 
          id: e.id, 
          name: e.name,
          animated: e.animated,
          url: e.url
        }));
        this.setCache(cacheKey, emojis);
        return emojis;
      }
    }

    const dbEmojis = await this.guildRepo.listEmojisByGuild(guildId);
    const emojis = dbEmojis.map(e => ({ 
      id: e.id, 
      name: e.name,
      animated: e.meta?.animated
    }));
    this.setCache(cacheKey, emojis);
    return emojis;
  }

  getTokenGuild(guildId) {
    const tokenManager = this.client?.tokenHandler?.tokenManager;
    if (!tokenManager) return null;
    
    for (const client of tokenManager.clients.values()) {
      const g = client.guilds.cache.get(guildId);
      if (g) return g;
    }
    return null;
  }

  clearCache(guildId = null) {
    if (guildId) {
      const keys = Array.from(this.fetchCache.keys()).filter(k => k.includes(guildId));
      keys.forEach(k => this.fetchCache.delete(k));
    } else {
      this.fetchCache.clear();
    }
  }

  getCacheStats() {
    return {
      size: this.fetchCache.size,
      timeout: this.cacheTimeout,
      keys: Array.from(this.fetchCache.keys())
    };
  }
}


