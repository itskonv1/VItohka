import Entity from '../models/entities.mjs';
import db from '../db.mjs';

export default class AIRepository {
  constructor(client) {
    this.client = client;
  }

  async upsertConversation({ 
    userId, input, output, type = 'conversation', language = 'en', 
    source = 'ai', ownerRef, stats = {}, meta = {} 
  }) {
    try {
      await db.ensureConnection();
      
      const filter = { 
        id: `${userId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
        type: 'ai_conversation', 
        source 
      };
      const inputText = typeof input === 'string' ? input : 
                       (input?.content || input?.text || String(input) || '');
      
      const update = { 
        id: filter.id, type: 'ai_conversation', name: inputText.substring(0, 50), 
        source, ownerRef, deletedAt: null,
        stats: { ...stats },
        meta: { userId, input: inputText, output, conversationType: type, language, ...meta }
      };
      const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
      return await Entity.findOneAndUpdate(filter, update, opts).lean();
    } catch (error) {
      console.error(`Database operation failed for conversation ${userId}:`, error.message);
      throw error;
    }
  }

  async upsertLearningData({ 
    userId, commandName, input, success, confidence, 
    source = 'ai', ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { 
      id: `${userId}-${commandName}-${Date.now()}`, 
      type: 'ai_learning', 
      source 
    };
    const update = { 
      id: filter.id, type: 'ai_learning', name: commandName, 
      source, ownerRef, deletedAt: null,
      stats: { success, confidence, ...stats },
      meta: { userId, commandName, input, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async upsertKnowledge({ 
    userId, topic, content, source = 'ai', 
    ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { 
      id: `${userId}-${topic}-${Date.now()}`, 
      type: 'ai_knowledge', 
      source 
    };
    const update = { 
      id: filter.id, type: 'ai_knowledge', name: topic, 
      source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { userId, topic, content, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async upsertPersonality({ 
    userId, preferences = {}, behavior = {}, language = 'en', 
    source = 'ai', ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: userId, type: 'ai_personality', source };
    const update = { 
      id: userId, type: 'ai_personality', name: userId, 
      source, ownerRef, deletedAt: null,
      stats: { ...stats },
      meta: { userId, preferences, behavior, language, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async upsertKeywords({ 
    commandName, keywords = [], category = 'general', 
    source = 'ai', ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: commandName, type: 'ai_keywords', source };
    const update = { 
      id: commandName, type: 'ai_keywords', name: commandName, 
      source, ownerRef, deletedAt: null,
      stats: { keywordCount: keywords.length, ...stats },
      meta: { commandName, keywords, category, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async upsertCategories({ 
    categoryName, keywords = [], commands = [], 
    source = 'ai', ownerRef, stats = {}, meta = {} 
  }) {
    const filter = { id: categoryName, type: 'ai_categories', source };
    const update = { 
      id: categoryName, type: 'ai_categories', name: categoryName, 
      source, ownerRef, deletedAt: null,
      stats: { keywordCount: keywords.length, commandCount: commands.length, ...stats },
      meta: { categoryName, keywords, commands, ...meta }
    };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async getConversationHistory(userId, limit = 20) {
    const q = { 
      type: 'ai_conversation', 
      deletedAt: null, 
      'meta.userId': userId 
    };
    return await Entity.find(q)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async getLearningData(userId, limit = 50) {
    const q = { 
      type: 'ai_learning', 
      deletedAt: null, 
      'meta.userId': userId 
    };
    return await Entity.find(q)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async getKnowledgeByTopic(userId, topic) {
    const q = { 
      type: 'ai_knowledge', 
      deletedAt: null, 
      'meta.userId': userId,
      'meta.topic': topic
    };
    return await Entity.find(q).lean();
  }

  async getPersonality(userId) {
    const q = { 
      id: userId, 
      type: 'ai_personality', 
      deletedAt: null 
    };
    return await Entity.findOne(q).lean();
  }

  async getCommandKeywords(commandName) {
    const q = { 
      id: commandName, 
      type: 'ai_keywords', 
      deletedAt: null 
    };
    const result = await Entity.findOne(q).lean();
    return result?.meta?.keywords || [];
  }

  async getCategoryKeywords(category) {
    const q = { 
      id: category, 
      type: 'ai_categories', 
      deletedAt: null 
    };
    const result = await Entity.findOne(q).lean();
    return result?.meta?.keywords || [];
  }

  async getAllCommandKeywords() {
    const q = { type: 'ai_keywords', deletedAt: null };
    const results = await Entity.find(q).lean();
    const keywords = {};
    results.forEach(result => {
      keywords[result.id] = result.meta?.keywords || [];
    });
    return keywords;
  }

  async getAllCategoryKeywords() {
    const q = { type: 'ai_categories', deletedAt: null };
    const results = await Entity.find(q).lean();
    const categories = {};
    results.forEach(result => {
      categories[result.id] = {
        keywords: result.meta?.keywords || [],
        commands: result.meta?.commands || []
      };
    });
    return categories;
  }

  async getAIKeywords() {
    const q = { type: 'ai_keywords', deletedAt: null };
    return await Entity.find(q).lean();
  }

  async getAICategories() {
    const q = { type: 'ai_categories', deletedAt: null };
    return await Entity.find(q).lean();
  }

  async saveConversation(userId, input, output, type, language) {
    return await this.upsertConversation({ 
      userId, input, output, type, language, 
      source: 'ai', ownerRef: userId 
    });
  }

  async saveLearningData(userId, commandName, input, success, confidence) {
    return await this.upsertLearningData({ 
      userId, commandName, input, success, confidence, 
      source: 'ai', ownerRef: userId 
    });
  }

  async saveKnowledge(userId, topic, content, source = 'ai') {
    return await this.upsertKnowledge({ 
      userId, topic, content, 
      source, ownerRef: userId 
    });
  }

  async savePersonality(userId, preferences, behavior, language) {
    return await this.upsertPersonality({ 
      userId, preferences, behavior, language, 
      source: 'ai', ownerRef: userId 
    });
  }

  async saveAIKeywords(keywordsData) {
    const operations = Object.entries(keywordsData).map(([commandName, keywords]) => ({
      updateOne: {
        filter: { id: commandName, type: 'ai_keywords', source: 'ai' },
        update: { 
          $set: { 
            id: commandName, 
            type: 'ai_keywords', 
            name: commandName, 
            source: 'ai', 
            deletedAt: null,
            'meta.keywords': keywords,
            'meta.commandName': commandName,
            updatedAt: new Date()
          }
        },
        upsert: true
      }
    }));
    return await Entity.bulkWrite(operations);
  }

  async saveAICategories(categoriesData) {
    const operations = Object.entries(categoriesData).map(([categoryName, data]) => ({
      updateOne: {
        filter: { id: categoryName, type: 'ai_categories', source: 'ai' },
        update: { 
          $set: { 
            id: categoryName, 
            type: 'ai_categories', 
            name: categoryName, 
            source: 'ai', 
            deletedAt: null,
            'meta.categoryName': categoryName,
            'meta.keywords': data.keywords || [],
            'meta.commands': data.commands || [],
            updatedAt: new Date()
          }
        },
        upsert: true
      }
    }));
    return await Entity.bulkWrite(operations);
  }

  async deleteConversation(id, source = 'ai') {
    const q = { id, type: 'ai_conversation' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async deleteLearningData(id, source = 'ai') {
    const q = { id, type: 'ai_learning' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async deleteKnowledge(id, source = 'ai') {
    const q = { id, type: 'ai_knowledge' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async deletePersonality(userId, source = 'ai') {
    const q = { id: userId, type: 'ai_personality' };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async listConversationsByUser(userId, filter = {}) {
    const q = { 
      type: 'ai_conversation', 
      deletedAt: null, 
      'meta.userId': userId, 
      ...filter 
    };
    return await Entity.find(q).lean();
  }

  async listLearningByUser(userId, filter = {}) {
    const q = { 
      type: 'ai_learning', 
      deletedAt: null, 
      'meta.userId': userId, 
      ...filter 
    };
    return await Entity.find(q).lean();
  }

  async listKnowledgeByUser(userId, filter = {}) {
    const q = { 
      type: 'ai_knowledge', 
      deletedAt: null, 
      'meta.userId': userId, 
      ...filter 
    };
    return await Entity.find(q).lean();
  }

  async listByType(type, filter = {}) {
    const q = { type, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async countByType(type, filter = {}) {
    const q = { type, deletedAt: null, ...filter };
    return await Entity.countDocuments(q);
  }

  async deleteByType(type, filter = {}) {
    const q = { type, ...filter };
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async findByType(type, filter = {}) {
    const q = { type, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async cleanupOldData(olderThanDays = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    const q = { 
      type: { $in: ['ai_conversation', 'ai_learning', 'ai_knowledge'] },
      createdAt: { $lt: cutoffDate }
    };
    return await Entity.deleteMany(q);
  }

  async exportData(userId) {
    const conversations = await this.listConversationsByUser(userId);
    const learning = await this.listLearningByUser(userId);
    const knowledge = await this.listKnowledgeByUser(userId);
    const personality = await this.getPersonality(userId);
    
    return {
      userId,
      conversations,
      learning,
      knowledge,
      personality,
      exportedAt: new Date()
    };
  }

  async getAIStats() {
    const totalConversations = await this.countByType('ai_conversation');
    const totalLearning = await this.countByType('ai_learning');
    const totalKnowledge = await this.countByType('ai_knowledge');
    const totalPersonalities = await this.countByType('ai_personality');
    const totalKeywords = await this.countByType('ai_keywords');
    const totalCategories = await this.countByType('ai_categories');
    
    const byType = await this.aggregateByType();
    const bySource = await this.aggregateBySource();
    
    return {
      totalConversations,
      totalLearning,
      totalKnowledge,
      totalPersonalities,
      totalKeywords,
      totalCategories,
      byType,
      bySource,
      successRate: totalLearning > 0 ? 
        (await this.calculateSuccessRate()) : 0
    };
  }

  async aggregateByType() {
    const q = { 
      type: { $in: ['ai_conversation', 'ai_learning', 'ai_knowledge', 'ai_personality', 'ai_keywords', 'ai_categories'] },
      deletedAt: null 
    };
    return await Entity.aggregate([
      { $match: q },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
  }

  async aggregateBySource() {
    const q = { 
      type: { $in: ['ai_conversation', 'ai_learning', 'ai_knowledge', 'ai_personality', 'ai_keywords', 'ai_categories'] },
      deletedAt: null 
    };
    return await Entity.aggregate([
      { $match: q },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
  }

  async calculateSuccessRate() {
    const pipeline = [
      { $match: { type: 'ai_learning', deletedAt: null } },
      { $group: { 
        _id: null, 
        total: { $sum: 1 }, 
        successful: { $sum: { $cond: ['$stats.success', 1, 0] } }
      }}
    ];
    const result = await Entity.aggregate(pipeline);
    if (result.length === 0) return 0;
    const { total, successful } = result[0];
    return total > 0 ? successful / total : 0;
  }

  async clearCache() {
    return true;
  }

  async bulkDelete(ids = [], type) {
    const q = { id: { $in: ids }, type };
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async bulkHardDelete(ids = [], type) {
    const q = { id: { $in: ids }, type };
    return await Entity.deleteMany(q);
  }

  async search(searchText, types = [], filter = {}) {
    const q = {
      $or: [
        { name: { $regex: searchText, $options: 'i' } },
        { id: { $regex: searchText, $options: 'i' } }
      ],
      deletedAt: null,
      ...filter
    };
    if (types.length) q.type = { $in: types };
    return await Entity.find(q).limit(100).lean();
  }

  async exists(id, type, source = 'ai') {
    const q = { id, type, deletedAt: null };
    if (source) q.source = source;
    const count = await Entity.countDocuments(q);
    return count > 0;
  }

  async getLatest(type, source = 'ai', limit = 10) {
    const q = { type, deletedAt: null };
    if (source) q.source = source;
    return await Entity.find(q).sort({ createdAt: -1 }).limit(limit).lean();
  }

  async getOldest(type, source = 'ai', limit = 10) {
    const q = { type, deletedAt: null };
    if (source) q.source = source;
    return await Entity.find(q).sort({ createdAt: 1 }).limit(limit).lean();
  }

  async getKnowledgeByUser(userId) {
    try {
      await db.ensureConnection();
      
      const filter = { 
        type: 'ai_knowledge', 
        'meta.userId': userId,
        deletedAt: null
      };
      
      const knowledge = await Entity.find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      
      return knowledge.map(item => ({
        topic: item.meta?.topic || 'unknown',
        content: item.meta?.content || '',
        source: item.meta?.source || 'unknown',
        confidence: item.meta?.confidence || 0.5,
        timestamp: item.createdAt
      }));
    } catch (error) {
      console.error(`Database operation failed for knowledge ${userId}:`, error.message);
      return [];
    }
  }
}