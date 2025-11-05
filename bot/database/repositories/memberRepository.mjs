import Entity from '../models/entities.mjs';

export default class MemberRepository {
  async upsertMember({ 
    id, guildId, userId, username, globalName = null, discriminator = '0', nickname = null, 
    avatar = null, avatarDecorationData = null, roles = [], joinedAt = null, premiumSince = null, 
    deaf = false, mute = false, pending = false, permissions = null, communicationDisabledUntil = null,
    flags = 0, bot = false, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'member', source };
    const update = { 
      id, type: 'member', name: username, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, userId, username, globalName, discriminator, nickname, avatar, 
        avatarDecorationData, roles, joinedAt, premiumSince, deaf, mute, pending, 
        permissions, communicationDisabledUntil, flags, bot, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listMembersByGuild(guildId, filter = {}) {
    const q = { type: 'member', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async getMember(id, source = null) {
    const q = { id, type: 'member', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async deleteMember(id, source = null) {
    const q = { id, type: 'member' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async listMembersByRole(guildId, roleId, filter = {}) {
    const q = { type: 'member', deletedAt: null, 'meta.guildId': guildId, 'meta.roles': roleId, ...filter };
    return await Entity.find(q).lean();
  }

  async listPremiumMembers(guildId, filter = {}) {
    const q = { 
      type: 'member', deletedAt: null, 'meta.guildId': guildId, 
      'meta.premiumSince': { $ne: null }, ...filter 
    };
    return await Entity.find(q).lean();
  }

  async listPendingMembers(guildId, filter = {}) {
    const q = { type: 'member', deletedAt: null, 'meta.guildId': guildId, 'meta.pending': true, ...filter };
    return await Entity.find(q).lean();
  }

  async listBotMembers(guildId, filter = {}) {
    const q = { type: 'member', deletedAt: null, 'meta.guildId': guildId, 'meta.bot': true, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertUser({ 
    id, username, globalName = null, discriminator = '0', avatar = null, avatarDecorationData = null,
    bot = false, system = false, mfaEnabled = false, banner = null, accentColor = null,
    locale = null, verified = false, email = null, flags = 0, premiumType = 0, publicFlags = 0,
    source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'user', source };
    const update = { 
      id, type: 'user', name: username, source, ownerRef, deletedAt: null,
      stats: { flags, publicFlags, premiumType, ...stats },
      meta: { 
        username, globalName, discriminator, avatar, avatarDecorationData, bot, system,
        mfaEnabled, banner, accentColor, locale, verified, email, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async getUser(id, source = null) {
    const q = { id, type: 'user', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async listUsers(filter = {}) {
    const q = { type: 'user', deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async deleteUser(id, source = null) {
    const q = { id, type: 'user' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async listBotUsers(filter = {}) {
    const q = { type: 'user', deletedAt: null, 'meta.bot': true, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertPresence({ 
    userId, guildId = null, status = 'offline', activities = [], clientStatus = {}, 
    source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: guildId ? `${guildId}-${userId}` : userId, type: 'presence', source };
    const update = { 
      id: guildId ? `${guildId}-${userId}` : userId, type: 'presence', name: userId, 
      source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { userId, guildId, status, activities, clientStatus, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async getPresence(userId, guildId = null, source = null) {
    const q = { 
      id: guildId ? `${guildId}-${userId}` : userId, 
      type: 'presence', deletedAt: null 
    };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async listPresencesByGuild(guildId, filter = {}) {
    const q = { type: 'presence', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async listPresencesByStatus(status, filter = {}) {
    const q = { type: 'presence', deletedAt: null, 'meta.status': status, ...filter };
    return await Entity.find(q).lean();
  }

  async deletePresence(userId, guildId = null, source = null) {
    const q = { 
      id: guildId ? `${guildId}-${userId}` : userId, 
      type: 'presence' 
    };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async listOnlinePresences(guildId = null, filter = {}) {
    const q = { 
      type: 'presence', deletedAt: null, 
      'meta.status': { $in: ['online', 'idle', 'dnd'] },
      ...filter 
    };
    if (guildId) q['meta.guildId'] = guildId;
    return await Entity.find(q).lean();
  }

  async listPresencesByActivity(activityType, guildId = null, filter = {}) {
    const q = { 
      type: 'presence', deletedAt: null,
      'meta.activities.type': activityType,
      ...filter 
    };
    if (guildId) q['meta.guildId'] = guildId;
    return await Entity.find(q).lean();
  }

  async upsertConnection({ 
    id, userId, type, name, verified = false, friendSync = false, showActivity = true,
    twoWayLink = false, visibility = 1, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'connection', source };
    const update = { 
      id, type: 'connection', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        userId, connectionType: type, verified, friendSync, showActivity, 
        twoWayLink, visibility, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listConnectionsByUser(userId, filter = {}) {
    const q = { type: 'connection', deletedAt: null, 'meta.userId': userId, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertNote({ 
    userId, targetUserId, note, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: `${userId}-${targetUserId}`, type: 'note', source };
    const update = { 
      id: `${userId}-${targetUserId}`, type: 'note', name: note, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { userId, targetUserId, note, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listNotesByUser(userId, filter = {}) {
    const q = { type: 'note', deletedAt: null, 'meta.userId': userId, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertRelationship({ 
    userId, targetUserId, type, nickname = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: `${userId}-${targetUserId}`, type: 'relationship', source };
    const update = { 
      id: `${userId}-${targetUserId}`, type: 'relationship', name: targetUserId, 
      source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { userId, targetUserId, relationshipType: type, nickname, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listRelationshipsByUser(userId, filter = {}) {
    const q = { type: 'relationship', deletedAt: null, 'meta.userId': userId, ...filter };
    return await Entity.find(q).lean();
  }

  async listRelationshipsByType(userId, relationshipType, filter = {}) {
    const q = { 
      type: 'relationship', deletedAt: null, 'meta.userId': userId, 
      'meta.relationshipType': relationshipType, ...filter 
    };
    return await Entity.find(q).lean();
  }
}


