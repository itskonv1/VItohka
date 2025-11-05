import AIRepository from '../../database/repositories/aiRepository.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class AIKnowledgeBase {
  constructor(client) {
    this.client = client;
    this.repository = new AIRepository(client);
    this.knowledgeCache = new Map();
    this.learningPatterns = new Map();
    this.reliabilityScores = new Map();
    this.knowledgeCategories = new Map();
    this.maxCacheSize = aiConfig?.ai?.memory?.maxKnowledgeCache || 1000;
    this.minReliabilityScore = aiConfig?.ai?.learning?.minReliabilityScore || 0.5;
  }

  async learnFromInteraction(userId, message, response, context = {}) {
    try {
      const knowledge = this.extractKnowledge(message, response, context);
      
      if (knowledge.length === 0) return;
      
      for (const item of knowledge) {
        await this.storeKnowledgeItem(userId, item);
        await this.updateReliabilityScore(item);
        await this.categorizeKnowledge(item);
      }
      
      await this.updateLearningPatterns(userId, knowledge);
      
    } catch (error) {
      console.error('Error learning from interaction:', error);
    }
  }

  extractKnowledge(message, response, context) {
    const knowledge = [];
    const messageText = typeof message === 'string' ? message : 
                       (message?.content || message?.text || String(message) || '');
    let responseText = '';
    if (typeof response === 'string') {
      responseText = response;
    } else if (response?.content) {
      responseText = response.content;
    } else if (response?.text) {
      responseText = response.text;
    } else if (response && typeof response === 'object') {
      responseText = 'AI response with container format';
    } else {
      responseText = String(response) || '';
    }
    
    const messageLower = messageText.toLowerCase();
    const responseLower = responseText.toLowerCase();
    
    const facts = this.extractFacts(messageLower, responseLower);
    const preferences = this.extractPreferences(messageLower, responseLower);
    const patterns = this.extractPatterns(messageLower, responseLower, context);
    const corrections = this.extractCorrections(messageLower, responseLower);
    const slang = this.extractSlang(messageLower);
    
    knowledge.push(...facts, ...preferences, ...patterns, ...corrections, ...slang);
    
    return knowledge;
  }

  extractFacts(messageText, responseText) {
    return [];
  }

  extractPreferences(messageText, responseText) {
    const preferences = [];
    
    const preferenceIndicators = {
      'response_style': ['formal', 'casual', 'friendly', 'professional'],
      'detail_level': ['detailed', 'brief', 'simple', 'complex'],
      'humor': ['funny', 'serious', 'sarcastic', 'playful'],
      'communication': ['direct', 'indirect', 'empathetic', 'logical']
    };
    
    for (const [category, indicators] of Object.entries(preferenceIndicators)) {
      for (const indicator of indicators) {
        if (messageText.includes(indicator)) {
          preferences.push({
            type: 'preference',
            key: category,
            value: indicator,
            source: 'user_preference',
            reliability: 0.7,
            timestamp: new Date(),
            context: { message: messageText, response: responseText }
          });
        }
      }
    }
    
    return preferences;
  }

  extractPatterns(messageText, responseText, context) {
    const patterns = [];
    
    const timePattern = this.extractTimePattern(context);
    if (timePattern) {
      patterns.push(timePattern);
    }
    
    const interactionPattern = this.extractInteractionPattern(messageText, responseText);
    if (interactionPattern) {
      patterns.push(interactionPattern);
    }
    
    const topicPattern = this.extractTopicPattern(messageText, context);
    if (topicPattern) {
      patterns.push(topicPattern);
    }
    
    return patterns;
  }

  extractTimePattern(context) {
    if (!context.timestamp) return null;
    
    const hour = context.timestamp.getHours();
    const dayOfWeek = context.timestamp.getDay();
    
    return {
      type: 'pattern',
      key: 'time_preference',
      value: { hour, dayOfWeek },
      source: 'behavioral_analysis',
      reliability: 0.6,
      timestamp: new Date(),
      context: { timestamp: context.timestamp }
    };
  }

  extractInteractionPattern(messageText, responseText) {
    const messageLength = messageText.length;
    const hasQuestion = messageText.includes('?');
    const hasExclamation = messageText.includes('!');
    const hasEmoji = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]/u.test(messageText);
    
    return {
      type: 'pattern',
      key: 'interaction_style',
      value: {
        messageLength,
        hasQuestion,
        hasExclamation,
        hasEmoji
      },
      source: 'behavioral_analysis',
      reliability: 0.7,
      timestamp: new Date(),
      context: { message: messageText, response: responseText }
    };
  }

  extractTopicPattern(messageText, context) {
    const topics = this.identifyTopics(messageText);
    const topicFrequency = this.calculateTopicFrequency(topics);
    let reliability = 0.5; 
    
    if (topics.length > 0) {
      reliability = 0.7; 
      if (topics.length > 1) {
        reliability += 0.1;
      }
      const maxFrequency = Math.max(...Object.values(topicFrequency));
      if (maxFrequency > 1) {
        reliability += 0.1;
      }
      if (context && context.relevance) {
        reliability += context.relevance * 0.1;
      }
      if (messageText.length > 20) {
        reliability += 0.05;
      }
      if (messageText.length > 50) {
        reliability += 0.05;
      }
      const strongKeywords = ['programming', 'gaming', 'music', 'art', 'server', 'user', 'command', 'help', 'discord', 'bot', 'ai', 'technology', 'computer', 'software', 'development', 'coding', 'design', 'creative', 'entertainment', 'social', 'community'];
      const hasStrongKeywords = strongKeywords.some(keyword => 
        messageText.toLowerCase().includes(keyword)
      );
      if (hasStrongKeywords) {
        reliability += 0.1;
      }
      if (messageText.includes('i love') || messageText.includes('i enjoy') || messageText.includes('i like')) {
        reliability += 0.05;
      }
      
      if (messageText.includes('my favorite') || messageText.includes('i prefer') || messageText.includes('i\'m into')) {
        reliability += 0.05;
      }
      if (messageText.includes('?') && (messageText.includes('how') || messageText.includes('what') || messageText.includes('why'))) {
        reliability += 0.05;
      }
    }
    reliability = Math.max(reliability, 0.65);
    reliability = Math.min(reliability, 0.9);
    
    return {
      type: 'pattern',
      key: 'topic_preference',
      value: topicFrequency,
      source: 'behavioral_analysis',
      reliability: reliability,
      timestamp: new Date(),
      context: { message: messageText, topics }
    };
  }

  identifyTopics(text) {
    const topicKeywords = {
      'server': ['server', 'guild', 'members', 'channels', 'roles'],
      'user': ['user', 'member', 'avatar', 'profile', 'status'],
      'moderation': ['ban', 'kick', 'mute', 'warn', 'moderate'],
      'fun': ['fun', 'game', 'joke', 'meme', 'entertainment'],
      'help': ['help', 'command', 'how', 'what', 'question'],
      'technical': ['bot', 'api', 'code', 'error', 'bug', 'technical']
    };
    
    const topics = [];
    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        topics.push(topic);
      }
    }
    
    return topics;
  }

  calculateTopicFrequency(topics) {
    const frequency = {};
    topics.forEach(topic => {
      frequency[topic] = (frequency[topic] || 0) + 1;
    });
    return frequency;
  }

  extractCorrections(messageText, responseText) {
    const corrections = [];
    
    const correctionPatterns = [
      { pattern: /actually,? it's (\w+)/i, type: 'correction', key: 'fact_correction', value: '$1' },
      { pattern: /i meant (\w+)/i, type: 'correction', key: 'intent_correction', value: '$1' },
      { pattern: /not (\w+), but (\w+)/i, type: 'correction', key: 'clarification', value: { incorrect: '$1', correct: '$2' } }
    ];
    
    for (const pattern of correctionPatterns) {
      const match = messageText.match(pattern.pattern);
      if (match) {
        corrections.push({
          type: pattern.type,
          key: pattern.key,
          value: match[1] || { incorrect: match[1], correct: match[2] },
          source: 'user_correction',
          reliability: 0.9,
          timestamp: new Date(),
          context: { message: messageText, response: responseText }
        });
      }
    }
    
    return corrections;
  }

  extractSlang(messageText) {
    const slang = [];
    
    const slangPatterns = [
      { pattern: /(\w+) is lit/i, type: 'slang', key: 'positive_slang', value: '$1' },
      { pattern: /(\w+) is fire/i, type: 'slang', key: 'positive_slang', value: '$1' },
      { pattern: /(\w+) is sus/i, type: 'slang', key: 'negative_slang', value: '$1' },
      { pattern: /(\w+) is cringe/i, type: 'slang', key: 'negative_slang', value: '$1' }
    ];
    
    for (const pattern of slangPatterns) {
      const match = messageText.match(pattern.pattern);
      if (match) {
        slang.push({
          type: pattern.type,
          key: pattern.key,
          value: match[1],
          source: 'slang_usage',
          reliability: 0.5,
          timestamp: new Date(),
          context: { message: messageText }
        });
      }
    }
    
    return slang;
  }

  async storeKnowledgeItem(userId, item) {
    try {
      const existingItem = await this.findExistingKnowledge(userId, item);
      
      if (existingItem) {
        await this.updateKnowledgeItem(existingItem, item);
      } else {
        await this.createKnowledgeItem(userId, item);
      }
      
      this.knowledgeCache.set(`${userId}_${item.key}`, item);
      
    } catch (error) {
      console.error('Error storing knowledge item:', error);
    }
  }

  async findExistingKnowledge(userId, item) {
    try {
      return await this.repository.findByType('ai_knowledge', { userId, key: item.key });
    } catch (error) {
      return null;
    }
  }

  async updateKnowledgeItem(existingItem, newItem) {
    const updatedItem = {
      ...existingItem,
      value: newItem.value,
      reliability: Math.max(existingItem.reliability, newItem.reliability),
      lastUpdated: new Date(),
      context: { ...existingItem.context, ...newItem.context }
    };
    
    await this.repository.upsertKnowledge({
      userId: existingItem.userId,
      type: updatedItem.type,
      content: updatedItem.content,
      confidence: updatedItem.confidence,
      context: updatedItem.context,
      meta: { ...existingItem.meta, ...updatedItem.meta }
    });
  }

  async createKnowledgeItem(userId, item) {
    const knowledgeItem = {
      userId,
      type: item.type,
      key: item.key,
      value: item.value,
      source: item.source,
      reliability: item.reliability,
      timestamp: item.timestamp,
      context: item.context,
      category: this.categorizeKnowledgeItem(item),
      usageCount: 0,
      lastUsed: null
    };
    
    await this.repository.saveKnowledge(userId, item.key, JSON.stringify(knowledgeItem), 'ai_learning');
  }

  async updateReliabilityScore(item) {
    const key = `${item.type}_${item.key}`;
    const currentScore = this.reliabilityScores.get(key) || 0.5;
    
    const newScore = (currentScore + item.reliability) / 2;
    this.reliabilityScores.set(key, newScore);
    
    if (newScore < this.minReliabilityScore) {
      await this.flagUnreliableKnowledge(key);
    }
  }

  async flagUnreliableKnowledge(key) {
    console.warn(`Knowledge item ${key} flagged as unreliable`);
  }

  async categorizeKnowledge(item) {
    const category = this.categorizeKnowledgeItem(item);
    
    if (!this.knowledgeCategories.has(category)) {
      this.knowledgeCategories.set(category, []);
    }
    
    this.knowledgeCategories.get(category).push(item);
  }

  categorizeKnowledgeItem(item) {
    if (item.type === 'personal_info') return 'personal';
    if (item.type === 'preference') return 'preferences';
    if (item.type === 'pattern') return 'behavioral';
    if (item.type === 'correction') return 'corrections';
    if (item.type === 'slang') return 'language';
    
    return 'general';
  }

  async updateLearningPatterns(userId, knowledge) {
    const userPatterns = this.learningPatterns.get(userId) || {
      totalInteractions: 0,
      knowledgeTypes: {},
      reliabilityTrend: [],
      learningRate: 0.5
    };
    
    userPatterns.totalInteractions++;
    
    knowledge.forEach(item => {
      userPatterns.knowledgeTypes[item.type] = (userPatterns.knowledgeTypes[item.type] || 0) + 1;
    });
    
    const avgReliability = knowledge.reduce((sum, item) => sum + item.reliability, 0) / knowledge.length;
    userPatterns.reliabilityTrend.push(avgReliability);
    
    if (userPatterns.reliabilityTrend.length > 10) {
      userPatterns.reliabilityTrend = userPatterns.reliabilityTrend.slice(-10);
    }
    
    userPatterns.learningRate = this.calculateLearningRate(userPatterns);
    
    this.learningPatterns.set(userId, userPatterns);
  }

  calculateLearningRate(patterns) {
    if (patterns.reliabilityTrend.length < 2) return 0.5;
    
    const recent = patterns.reliabilityTrend.slice(-3);
    const older = patterns.reliabilityTrend.slice(-6, -3);
    
    if (older.length === 0) return 0.5;
    
    const recentAvg = recent.reduce((sum, score) => sum + score, 0) / recent.length;
    const olderAvg = older.reduce((sum, score) => sum + score, 0) / older.length;
    
    return Math.max(0.1, Math.min(1.0, recentAvg - olderAvg + 0.5));
  }

  async getRelevantKnowledge(userId, query, limit = 5) {
    try {
      const userKnowledge = await this.repository.getKnowledgeByTopic(userId, query);
      const relevantKnowledge = userKnowledge
        .filter(item => item.reliability >= this.minReliabilityScore)
        .sort((a, b) => b.reliability - a.reliability)
        .slice(0, limit);
      
      return relevantKnowledge;
    } catch (error) {
      console.error('Error getting relevant knowledge:', error);
      return [];
    }
  }

  async searchKnowledge(query, userId = null, category = null) {
    try {
      const searchCriteria = { query: { $regex: query, $options: 'i' } };
      
      if (userId) searchCriteria.userId = userId;
      if (category) searchCriteria.category = category;
      
      const results = await this.repository.search('ai_knowledge', searchCriteria);
      
      return results
        .filter(item => item.reliability >= this.minReliabilityScore)
        .sort((a, b) => b.reliability - a.reliability);
    } catch (error) {
      console.error('Error searching knowledge:', error);
      return [];
    }
  }

  async getKnowledgeStats() {
    try {
      const stats = await this.repository.getAIStats();
      const cacheStats = {
        cacheSize: this.knowledgeCache.size,
        learningPatterns: this.learningPatterns.size,
        reliabilityScores: this.reliabilityScores.size,
        knowledgeCategories: this.knowledgeCategories.size
      };
      
      return {
        ...stats,
        knowledge: cacheStats
      };
    } catch (error) {
      console.error('Error getting knowledge stats:', error);
      return { knowledge: { cacheSize: 0, learningPatterns: 0, reliabilityScores: 0, knowledgeCategories: 0 } };
    }
  }

  async cleanupOldKnowledge(maxAge = 30 * 24 * 60 * 60 * 1000) {
    try {
      const cutoff = new Date(Date.now() - maxAge);
      const oldKnowledge = await this.repository.findByType('ai_knowledge', { timestamp: { $lt: cutoff } });
      
      for (const item of oldKnowledge) {
        if (item.reliability < this.minReliabilityScore) {
          await this.repository.deleteOne(item._id);
        }
      }
      
      return oldKnowledge.length;
    } catch (error) {
      console.error('Error cleaning up old knowledge:', error);
      return 0;
    }
  }

  clearKnowledgeCache() {
    this.knowledgeCache.clear();
    this.learningPatterns.clear();
    this.reliabilityScores.clear();
    this.knowledgeCategories.clear();
  }

  getUserLearningProfile(userId) {
    const patterns = this.learningPatterns.get(userId);
    if (!patterns) return null;
    
    return {
      totalInteractions: patterns.totalInteractions,
      knowledgeTypes: patterns.knowledgeTypes,
      learningRate: patterns.learningRate,
      reliabilityTrend: patterns.reliabilityTrend,
      strengths: this.identifyLearningStrengths(patterns),
      weaknesses: this.identifyLearningWeaknesses(patterns)
    };
  }

  identifyLearningStrengths(patterns) {
    const strengths = [];
    
    if (patterns.learningRate > 0.7) strengths.push('fast_learner');
    if (patterns.reliabilityTrend[patterns.reliabilityTrend.length - 1] > 0.8) strengths.push('high_quality_learning');
    if (patterns.knowledgeTypes.personal_info > 5) strengths.push('personal_engagement');
    if (patterns.knowledgeTypes.correction > 3) strengths.push('self_correcting');
    
    return strengths;
  }

  identifyLearningWeaknesses(patterns) {
    const weaknesses = [];
    
    if (patterns.learningRate < 0.3) weaknesses.push('slow_learner');
    if (patterns.reliabilityTrend[patterns.reliabilityTrend.length - 1] < 0.5) weaknesses.push('low_quality_learning');
    if (patterns.knowledgeTypes.pattern < 2) weaknesses.push('pattern_recognition');
    if (patterns.totalInteractions < 5) weaknesses.push('insufficient_data');
    
    return weaknesses;
  }
}
