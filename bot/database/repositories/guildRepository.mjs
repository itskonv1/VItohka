import Entity from '../models/entities.mjs';
import db from '../db.mjs';

export default class GuildRepository {
  async upsertGuild({ 
    id, name, icon = null, iconHash = null, splash = null, discoverySplash = null, 
    ownerId, ownerRef, afkChannelId = null, afkTimeout = 300, region = null,
    verificationLevel = 0, defaultMessageNotifications = 0, explicitContentFilter = 0,
    features = [], applicationId = null, systemChannelId = null, systemChannelFlags = 0,
    rulesChannelId = null, maxPresences = null, maxMembers = null, maxVideoChannelUsers = null,
    vanityUrlCode = null, description = null, banner = null, premiumTier = 0,
    premiumSubscriptionCount = 0, preferredLocale = 'en-US', publicUpdatesChannelId = null,
    maxStageVideoChannelUsers = null, approximateMemberCount = null, approximatePresenceCount = null,
    nsfwLevel = 0, stickers = [], premiumProgressBarEnabled = false, safetyAlertsChannelId = null,
    memberCount = 0, large = false, unavailable = false, joinedAt = null, source, 
    stats = {}, meta = {} 
  }) {
    try {
      await db.ensureConnection();
      
      const filter = { id, type: 'guild', source };
      const update = { 
        id, type: 'guild', name, source, ownerRef, deletedAt: null,
        stats: { 
          memberCount, approximateMemberCount, approximatePresenceCount, 
          premiumSubscriptionCount, ...stats 
        },
        meta: { 
          icon, iconHash, splash, discoverySplash, ownerId, afkChannelId, afkTimeout, region,
          verificationLevel, defaultMessageNotifications, explicitContentFilter, features,
          applicationId, systemChannelId, systemChannelFlags, rulesChannelId, maxPresences,
          maxMembers, maxVideoChannelUsers, vanityUrlCode, description, banner, premiumTier,
          preferredLocale, publicUpdatesChannelId, maxStageVideoChannelUsers, nsfwLevel,
          stickers, premiumProgressBarEnabled, safetyAlertsChannelId, large, unavailable,
          joinedAt, ...meta 
        }
      };
      const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
      return await Entity.findOneAndUpdate(filter, update, opts).lean();
    } catch (error) {
      console.error(`Database operation failed for guild ${id}:`, error.message);
      throw error;
    }
  }

  async getGuild(id, source = null) {
    const q = { id, type: 'guild', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async listGuilds(filter = {}) {
    const q = { type: 'guild', deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async deleteGuild(id, source = null) {
    const q = { id, type: 'guild' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async updateGuildStats(id, source, stats = {}) {
    const filter = { id, type: 'guild', source };
    const update = { $set: { stats } };
    return await Entity.findOneAndUpdate(filter, update, { new: true }).lean();
  }

  async listGuildsByOwner(ownerId, filter = {}) {
    const q = { type: 'guild', deletedAt: null, 'meta.ownerId': ownerId, ...filter };
    return await Entity.find(q).lean();
  }

  async listGuildsByFeature(feature, filter = {}) {
    const q = { type: 'guild', deletedAt: null, 'meta.features': feature, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertChannel({ 
    id, guildId, name, type, topic = null, nsfw = false, position = 0, bitrate = null,
    userLimit = null, rateLimitPerUser = null, parentId = null, rtcRegion = null,
    videoQualityMode = null, defaultAutoArchiveDuration = null, permissions = [],
    availableTags = [], defaultReactionEmoji = null, defaultThreadRateLimitPerUser = null,
    defaultSortOrder = null, defaultForumLayout = null, flags = 0, lastMessageId = null,
    lastPinTimestamp = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'channel', source };
    const update = { 
      id, type: 'channel', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, channelType: type, topic, nsfw, position, bitrate, userLimit,
        rateLimitPerUser, parentId, rtcRegion, videoQualityMode, defaultAutoArchiveDuration,
        permissions, availableTags, defaultReactionEmoji, defaultThreadRateLimitPerUser,
        defaultSortOrder, defaultForumLayout, flags, lastMessageId, lastPinTimestamp, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listChannelsByGuild(guildId, filter = {}) {
    const q = { type: 'channel', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async listChannelsByType(guildId, channelType, filter = {}) {
    const q = { type: 'channel', deletedAt: null, 'meta.guildId': guildId, 'meta.channelType': channelType, ...filter };
    return await Entity.find(q).lean();
  }

  async getChannel(id, source = null) {
    const q = { id, type: 'channel', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async deleteChannel(id, source = null) {
    const q = { id, type: 'channel' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async upsertRole({ 
    id, guildId, name, color = 0, hoist = false, icon = null, unicodeEmoji = null,
    position = 0, permissions = '0', managed = false, mentionable = false, tags = {},
    flags = 0, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'role', source };
    const update = { 
      id, type: 'role', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, color, hoist, icon, unicodeEmoji, position, permissions, managed,
        mentionable, tags, flags, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listRolesByGuild(guildId, filter = {}) {
    const q = { type: 'role', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async getRole(id, source = null) {
    const q = { id, type: 'role', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async deleteRole(id, source = null) {
    const q = { id, type: 'role' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async listManagedRoles(guildId, filter = {}) {
    const q = { type: 'role', deletedAt: null, 'meta.guildId': guildId, 'meta.managed': true, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertVoiceState({ 
    id, guildId, channelId, userId, sessionId = null, deaf = false, mute = false,
    selfDeaf = false, selfMute = false, selfStream = false, selfVideo = false,
    suppress = false, requestToSpeakTimestamp = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'voice', source };
    const update = { 
      id, type: 'voice', name: userId, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, channelId, userId, sessionId, deaf, mute, selfDeaf, selfMute,
        selfStream, selfVideo, suppress, requestToSpeakTimestamp, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listVoiceByGuild(guildId, filter = {}) {
    const q = { type: 'voice', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async listVoiceByChannel(channelId, filter = {}) {
    const q = { type: 'voice', deletedAt: null, 'meta.channelId': channelId, ...filter };
    return await Entity.find(q).lean();
  }

  async getVoiceState(id, source = null) {
    const q = { id, type: 'voice', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async deleteVoiceState(id, source = null) {
    const q = { id, type: 'voice' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async upsertWebhook({ 
    id, guildId, channelId, name, avatar = null, token = null, type = 1,
    applicationId = null, sourceGuildId = null, sourceChannelId = null, url = null,
    userId = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'webhook', source };
    const update = { 
      id, type: 'webhook', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, channelId, avatar, token, webhookType: type, applicationId,
        sourceGuildId, sourceChannelId, url, userId, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listWebhooksByGuild(guildId, filter = {}) {
    const q = { type: 'webhook', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async listWebhooksByChannel(channelId, filter = {}) {
    const q = { type: 'webhook', deletedAt: null, 'meta.channelId': channelId, ...filter };
    return await Entity.find(q).lean();
  }

  async getWebhook(id, source = null) {
    const q = { id, type: 'webhook', deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async deleteWebhook(id, source = null) {
    const q = { id, type: 'webhook' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async upsertEmoji({ 
    id, guildId, name, roles = [], user = null, requireColons = true, managed = false,
    animated = false, available = true, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'emoji', source };
    const update = { 
      id, type: 'emoji', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { guildId, roles, user, requireColons, managed, animated, available, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listEmojisByGuild(guildId, filter = {}) {
    const q = { type: 'emoji', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertSticker({ 
    id, guildId, name, description = null, tags = null, type = 2, formatType = 1,
    available = true, userId = null, sortValue = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id, type: 'sticker', source };
    const update = { 
      id, type: 'sticker', name, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { 
        guildId, description, tags, stickerType: type, formatType, available, userId, sortValue, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listStickersByGuild(guildId, filter = {}) {
    const q = { type: 'sticker', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertInvite({ 
    code, guildId, channelId, inviterId = null, targetType = null, targetUserId = null,
    targetApplicationId = null, approximatePresenceCount = null, approximateMemberCount = null,
    expiresAt = null, uses = 0, maxUses = null, maxAge = null, temporary = false,
    createdAt = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: code, type: 'invite', source };
    const update = { 
      id: code, type: 'invite', name: code, source, ownerRef, deletedAt: null,
      stats: { uses, approximatePresenceCount, approximateMemberCount, ...stats },
      meta: { 
        guildId, channelId, inviterId, targetType, targetUserId, targetApplicationId,
        expiresAt, maxUses, maxAge, temporary, createdAt, ...meta 
      }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listInvitesByGuild(guildId, filter = {}) {
    const q = { type: 'invite', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }

  async upsertBan({ 
    userId, guildId, reason = null, bannedAt = null, source, ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: `${guildId}-${userId}`, type: 'ban', source };
    const update = { 
      id: `${guildId}-${userId}`, type: 'ban', name: userId, source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { guildId, userId, reason, bannedAt, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async listBansByGuild(guildId, filter = {}) {
    const q = { type: 'ban', deletedAt: null, 'meta.guildId': guildId, ...filter };
    return await Entity.find(q).lean();
  }
}
