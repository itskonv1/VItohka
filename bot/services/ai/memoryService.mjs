import AIRepository from '../../database/repositories/aiRepository.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class MemoryService {
  constructor(client) {
    this.client = client;
    this.repository = new AIRepository(client);
    this.shortTerm = new Map();
    this.longTerm = new Map();
    this.contextCache = new Map();
    this.compressionThreshold = aiConfig?.ai?.memory?.compressionThreshold || 50;
    this.maxShortTerm = aiConfig?.ai?.memory?.maxShortTerm || 10;
    this.maxLongTerm = aiConfig?.ai?.memory?.maxLongTerm || 100;
  }

  async storeConversation(userId, message, response, context = {}) {
    const timestamp = new Date();
    const conversationData = {
      message,
      response,
      context,
      timestamp,
      id: `${userId}_${timestamp.getTime()}`
    };

    await this.addToShortTerm(userId, conversationData);
    await this.updateLongTerm(userId, conversationData);
    await this.extractAndStoreUserFacts(userId, message, response, context);
    await this.syncToDatabase(userId, conversationData);
  }

  async addToShortTerm(userId, conversationData) {
    if (!this.shortTerm.has(userId)) {
      this.shortTerm.set(userId, []);
    }

    const shortTermMemory = this.shortTerm.get(userId);
    shortTermMemory.push(conversationData);

    if (shortTermMemory.length > this.maxShortTerm) {
      shortTermMemory.shift();
    }

    this.shortTerm.set(userId, shortTermMemory);
  }

  async updateLongTerm(userId, conversationData) {
    if (!this.longTerm.has(userId)) {
      this.longTerm.set(userId, {
        topics: new Map(),
        preferences: {},
        patterns: [],
        summary: '',
        lastUpdated: new Date(),
        language: 'en' 
      });
    }

    const longTermMemory = this.longTerm.get(userId);
    
    this.extractTopics(conversationData, longTermMemory);
    this.updatePreferences(conversationData, longTermMemory);
    this.updatePatterns(conversationData, longTermMemory);
    this.updateSummary(conversationData, longTermMemory);
    this.updateLanguagePreference(conversationData, longTermMemory);
    
    longTermMemory.lastUpdated = new Date();
    this.longTerm.set(userId, longTermMemory);
  }

  extractTopics(conversationData, longTermMemory) {
    const messageText = typeof conversationData.message === 'string' ? conversationData.message : 
                       (conversationData.message?.content || conversationData.message?.text || String(conversationData.message) || '');
    const message = messageText.toLowerCase();
    const topics = this.identifyTopics(message);
    
    topics.forEach(topic => {
      const topicData = longTermMemory.topics.get(topic) || {
        count: 0,
        lastMentioned: null,
        keywords: new Set(),
        sentiment: 'neutral'
      };
      
      topicData.count++;
      topicData.lastMentioned = conversationData.timestamp;
      topicData.keywords.add(...this.extractKeywords(message));
      
      longTermMemory.topics.set(topic, topicData);
    });
  }

  identifyTopics(message) {
    const messageText = typeof message === 'string' ? message : 
                       (message?.content || message?.text || String(message) || '');
    
    const topicKeywords = {
      'server': ['server', 'guild', 'members', 'channels', 'roles', 'discord'],
      'user': ['user', 'member', 'avatar', 'profile', 'status', 'activity'],
      'moderation': ['ban', 'kick', 'mute', 'warn', 'moderate', 'admin'],
      'fun': ['fun', 'game', 'joke', 'meme', 'entertainment', 'play'],
      'help': ['help', 'command', 'how', 'what', 'question', 'support'],
      'technical': ['bot', 'api', 'code', 'error', 'bug', 'fix', 'technical'],
      'general': ['hello', 'hi', 'thanks', 'good', 'bad', 'okay', 'yes', 'no']
    };

    const topics = [];
    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(keyword => messageText.includes(keyword))) {
        topics.push(topic);
      }
    }

    return topics.length > 0 ? topics : ['general'];
  }

  extractKeywords(message) {
    return message
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 3)
      .filter(word => !['the', 'and', 'or', 'but', 'for', 'with', 'from', 'this', 'that'].includes(word));
  }

  updatePreferences(conversationData, longTermMemory) {
    const messageText = typeof conversationData.message === 'string' ? conversationData.message : 
                       (conversationData.message?.content || conversationData.message?.text || String(conversationData.message) || '');
    let responseText = '';
    if (typeof conversationData.response === 'string') {
      responseText = conversationData.response;
    } else if (conversationData.response?.content) {
      responseText = conversationData.response.content;
    } else if (conversationData.response?.text) {
      responseText = conversationData.response.text;
    } else if (conversationData.response && typeof conversationData.response === 'object') {
      responseText = 'AI response with container format';
    } else {
      responseText = String(conversationData.response) || '';
    }
    
    const message = messageText.toLowerCase();
    const response = responseText.toLowerCase();
    
    if (message.includes('like') || message.includes('prefer')) {
      const preferences = longTermMemory.preferences;
      
      if (message.includes('serious') || message.includes('professional')) {
        preferences.tone = 'professional';
      } else if (message.includes('funny') || message.includes('humor')) {
        preferences.tone = 'humorous';
      } else if (message.includes('friendly') || message.includes('casual')) {
        preferences.tone = 'friendly';
      }
      
      if (message.includes('detailed') || message.includes('explain')) {
        preferences.detailLevel = 'high';
      } else if (message.includes('short') || message.includes('brief')) {
        preferences.detailLevel = 'low';
      }
    }
  }

  updatePatterns(conversationData, longTermMemory) {
    const pattern = {
      time: conversationData.timestamp.getHours(),
      dayOfWeek: conversationData.timestamp.getDay(),
      messageLength: conversationData.message.length,
      responseLength: conversationData.response.length,
      topics: this.identifyTopics(conversationData.message)
    };
    
    longTermMemory.patterns.push(pattern);
    
    if (longTermMemory.patterns.length > 50) {
      longTermMemory.patterns = longTermMemory.patterns.slice(-30);
    }
  }

  updateSummary(conversationData, longTermMemory) {
    const topics = this.identifyTopics(conversationData.message);
    const currentSummary = longTermMemory.summary;
    
    if (topics.includes('server')) {
      longTermMemory.summary += ' User is interested in server management.';
    } else if (topics.includes('help')) {
      longTermMemory.summary += ' User frequently asks for help.';
    } else if (topics.includes('fun')) {
      longTermMemory.summary += ' User enjoys fun interactions.';
    }
    
    if (longTermMemory.summary.length > 500) {
      longTermMemory.summary = longTermMemory.summary.slice(-400);
    }
  }

  updateLanguagePreference(conversationData, longTermMemory) {
    const messageText = typeof conversationData.message === 'string' ? conversationData.message : 
                       (conversationData.message?.content || conversationData.message?.text || String(conversationData.message) || '');
    const message = messageText.toLowerCase();
    
    if (message.match(/[7a-zA-Z]+/) && (message.includes('wach') || message.includes('bghit') || message.includes('kayen') || 
        message.includes('salam') || message.includes('labas') || message.includes('safi') || message.includes('mzyan'))) {
      longTermMemory.language = 'ma';
    }
    else if (/[\u0600-\u06FF]/.test(message)) {
      longTermMemory.language = 'ar';
    }
    else if (message.includes('bonjour') || message.includes('merci') || message.includes('comment') || message.includes('pourquoi')) {
      longTermMemory.language = 'fr';
    }
    else if (message.includes('hello') || message.includes('hi') || message.includes('how') || message.includes('what')) {
      longTermMemory.language = 'en';
    }
  }

  async getRelevantContext(userId, currentMessage, limit = 5) {
    const shortTermContext = this.getShortTermContext(userId, limit);
    const longTermContext = this.getLongTermContext(userId, currentMessage);
    
    return {
      shortTerm: shortTermContext,
      longTerm: longTermContext,
      combined: this.mergeContexts(shortTermContext, longTermContext, currentMessage)
    };
  }

  getShortTermContext(userId, limit) {
    const shortTermMemory = this.shortTerm.get(userId) || [];
    return shortTermMemory.slice(-limit).map(conv => ({
      message: conv.message,
      response: conv.response,
      timestamp: conv.timestamp,
      topics: this.identifyTopics(conv.message)
    }));
  }

  getLongTermContext(userId, currentMessage) {
    const longTermMemory = this.longTerm.get(userId);
    if (!longTermMemory) return null;

    const currentTopics = this.identifyTopics(currentMessage);
    const relevantTopics = Array.from(longTermMemory.topics.entries())
      .filter(([topic, data]) => currentTopics.includes(topic))
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3);

    return {
      preferences: longTermMemory.preferences,
      relevantTopics: relevantTopics.map(([topic, data]) => ({
        topic,
        count: data.count,
        keywords: Array.from(data.keywords),
        lastMentioned: data.lastMentioned
      })),
      patterns: longTermMemory.patterns.slice(-10),
      summary: longTermMemory.summary
    };
  }

  mergeContexts(shortTerm, longTerm, currentMessage) {
    const merged = {
      recentMessages: shortTerm,
      userPreferences: longTerm?.preferences || {},
      relevantTopics: longTerm?.relevantTopics || [],
      conversationFlow: this.analyzeConversationFlow(shortTerm),
      currentTopics: this.identifyTopics(currentMessage),
      contextScore: this.calculateContextScore(shortTerm, longTerm, currentMessage)
    };

    return merged;
  }

  analyzeConversationFlow(shortTerm) {
    if (shortTerm.length < 2) return 'new';

    const lastMessage = shortTerm[shortTerm.length - 1];
    const secondLastMessage = shortTerm[shortTerm.length - 2];
    const lastMessageText = typeof lastMessage.message === 'string' 
      ? lastMessage.message 
      : (lastMessage.message?.content || lastMessage.message?.text || String(lastMessage.message) || '');
    
    const secondLastMessageText = typeof secondLastMessage.message === 'string' 
      ? secondLastMessage.message 
      : (secondLastMessage.message?.content || secondLastMessage.message?.text || String(secondLastMessage.message) || '');

    const lastTopics = this.identifyTopics(lastMessageText);
    const secondLastTopics = this.identifyTopics(secondLastMessageText);

    const topicOverlap = lastTopics.filter(topic => secondLastTopics.includes(topic)).length;
    
    if (topicOverlap > 0) return 'continuing';
    if (lastMessageText.includes('?')) return 'questioning';
    if (lastMessageText.includes('thanks') || lastMessageText.includes('thank you')) return 'gratitude';
    
    return 'shifting';
  }

  calculateContextScore(shortTerm, longTerm, currentMessage) {
    let score = 0;
    
    if (shortTerm.length > 0) score += 0.3;
    if (longTerm?.preferences) score += 0.2;
    if (longTerm?.relevantTopics?.length > 0) score += 0.3;
    if (longTerm?.summary) score += 0.2;
    
    return Math.min(score, 1.0);
  }

  async syncToDatabase(userId, conversationData) {
    try {
      await this.repository.saveConversation(
        userId,
        conversationData.message,
        conversationData.response,
        'conversation',
        'en'
      );
    } catch (error) {
      console.error('Error syncing conversation to database:', error);
    }
  }

  async compressMemory(userId) {
    const longTermMemory = this.longTerm.get(userId);
    if (!longTermMemory) return;

    if (longTermMemory.topics.size > this.compressionThreshold) {
      const sortedTopics = Array.from(longTermMemory.topics.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, this.compressionThreshold);
      
      longTermMemory.topics = new Map(sortedTopics);
    }

    if (longTermMemory.patterns.length > 30) {
      longTermMemory.patterns = longTermMemory.patterns.slice(-20);
    }

    this.longTerm.set(userId, longTermMemory);
  }

  async forgetOldData(userId, maxAge = 30 * 24 * 60 * 60 * 1000) {
    const cutoff = new Date(Date.now() - maxAge);
    
    const shortTermMemory = this.shortTerm.get(userId) || [];
    const filteredShortTerm = shortTermMemory.filter(conv => conv.timestamp > cutoff);
    this.shortTerm.set(userId, filteredShortTerm);

    const longTermMemory = this.longTerm.get(userId);
    if (longTermMemory) {
      const filteredTopics = new Map();
      for (const [topic, data] of longTermMemory.topics) {
        if (data.lastMentioned > cutoff) {
          filteredTopics.set(topic, data);
        }
      }
      longTermMemory.topics = filteredTopics;
      this.longTerm.set(userId, longTermMemory);
    }
  }

  getMemoryStats() {
    return {
      shortTermUsers: this.shortTerm.size,
      longTermUsers: this.longTerm.size,
      totalShortTermEntries: Array.from(this.shortTerm.values()).reduce((sum, arr) => sum + arr.length, 0),
      totalLongTermTopics: Array.from(this.longTerm.values()).reduce((sum, mem) => sum + mem.topics.size, 0),
      cacheSize: this.contextCache.size
    };
  }

  clearUserMemory(userId) {
    this.shortTerm.delete(userId);
    this.longTerm.delete(userId);
    this.contextCache.delete(userId);
  }

  clearAllMemory() {
    this.shortTerm.clear();
    this.longTerm.clear();
    this.contextCache.clear();
  }
  async extractAndStoreUserFacts(userId, message, response, context = {}) {
    try {
      const messageText = typeof message === 'string' ? message : 
                         (message?.content || message?.text || String(message) || '');
      
      const facts = this.extractUserFacts(messageText, context);
      
      if (facts.length > 0) {
        await this.storeUserFacts(userId, facts);
      }

      if (context.emotionData) {
        await this.updateMoodTrends(userId, context.emotionData);
      }
      await this.updateUserPreferences(userId, messageText, context);

    } catch (error) {
      console.error('Error extracting user facts:', error);
    }
  }

  extractUserFacts(messageText, context = {}) {
    const facts = [];
    const text = messageText.toLowerCase();
    // Enhanced name patterns
    const namePatterns = [
      /my name is (\w+)/i,
      /i'm (\w+)/i,
      /i am (\w+)/i,
      /call me (\w+)/i,
      /i'm called (\w+)/i,
      /i go by (\w+)/i,
      /you can call me (\w+)/i,
      /my friends call me (\w+)/i,
      /everyone calls me (\w+)/i,
      /i'm known as (\w+)/i,
      /people call me (\w+)/i,
      /my nickname is (\w+)/i,
      /i prefer to be called (\w+)/i,
      /just call me (\w+)/i
    ];

    for (const pattern of namePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        facts.push({
          type: 'name',
          value: match[1],
          confidence: 0.9,
          source: 'user_declaration'
        });
      }
    }

    // Enhanced age patterns
    const agePatterns = [
      /i am (\d+) years old/i,
      /i'm (\d+)/i,
      /age is (\d+)/i,
      /(\d+) years/i,
      /i'm (\d+) years/i,
      /i am (\d+) years/i,
      /i'm (\d+) years old/i,
      /i'm (\d+) years of age/i,
      /i am (\d+) years of age/i,
      /my age is (\d+)/i,
      /i'm (\d+) years young/i,
      /i am (\d+) years young/i,
      /i'm (\d+) years/i,
      /i am (\d+) years/i,
      /i am (\d+),/i,
      /i am (\d+) and/i,
      /i am (\d+)\./i,
      /i am (\d+)$/i
    ];

    for (const pattern of agePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const age = parseInt(match[1]);
        if (age > 0 && age < 150) {
          facts.push({
            type: 'age',
            value: age,
            confidence: 0.8,
            source: 'user_declaration'
          });
        }
      }
    }
    const locationPatterns = [
      /i live in ([a-zA-Z\s,]+)/i,
      /i'm from ([a-zA-Z\s,]+)/i,
      /located in ([a-zA-Z\s,]+)/i,
      /based in ([a-zA-Z\s,]+)/i,
      /i reside in ([a-zA-Z\s,]+)/i,
      /i'm based in ([a-zA-Z\s,]+)/i,
      /my location is ([a-zA-Z\s,]+)/i,
      /i'm located in ([a-zA-Z\s,]+)/i,
      /i call ([a-zA-Z\s,]+) home/i,
      /i'm a resident of ([a-zA-Z\s,]+)/i,
      /i'm in ([a-zA-Z\s,]+)/i,
      /i'm at ([a-zA-Z\s,]+)/i,
      /i'm from ([a-zA-Z\s,]+)/i,
      /i live at ([a-zA-Z\s,]+)/i,
      /i'm staying in ([a-zA-Z\s,]+)/i,
      /my city is ([a-zA-Z\s,]+)/i,
      /my country is ([a-zA-Z\s,]+)/i,
      /i'm from the ([a-zA-Z\s,]+)/i,
      /i live in the ([a-zA-Z\s,]+)/i,
      /i'm from ([a-zA-Z\s,]+) city/i,
      /i'm from ([a-zA-Z\s,]+) country/i,
      /i am from ([a-zA-Z\s,]+)/i,
      /i am in ([a-zA-Z\s,]+)/i,
      /i am at ([a-zA-Z\s,]+)/i,
      /i am located in ([a-zA-Z\s,]+)/i,
      /i am based in ([a-zA-Z\s,]+)/i,
      /i am from ([a-zA-Z\s,]+) city/i,
      /i am from ([a-zA-Z\s,]+) country/i,
      /i am from the ([a-zA-Z\s,]+)/i,
      /i am in the ([a-zA-Z\s,]+)/i,
      /i am a resident of ([a-zA-Z\s,]+)/i,
      /i am located in ([a-zA-Z\s,]+)/i,
      /i am based in ([a-zA-Z\s,]+)/i,
      /i am from ([a-zA-Z\s,]+) city/i,
      /i am from ([a-zA-Z\s,]+) country/i,
      /i am from the ([a-zA-Z\s,]+)/i,
      /i am in the ([a-zA-Z\s,]+)/i,
      /i am a resident of ([a-zA-Z\s,]+)/i
    ];

    for (const pattern of locationPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        facts.push({
          type: 'location',
          value: match[1].trim(),
          confidence: 0.7,
          source: 'user_declaration'
        });
      }
    }
    const interestPatterns = [
      /i like ([a-zA-Z\s,]+)/i,
      /i enjoy ([a-zA-Z\s,]+)/i,
      /i love ([a-zA-Z\s,]+)/i,
      /my hobby is ([a-zA-Z\s,]+)/i,
      /i'm interested in ([a-zA-Z\s,]+)/i,
      /i'm into ([a-zA-Z\s,]+)/i,
      /i'm passionate about ([a-zA-Z\s,]+)/i,
      /my interests include ([a-zA-Z\s,]+)/i,
      /i'm a fan of ([a-zA-Z\s,]+)/i,
      /i'm really into ([a-zA-Z\s,]+)/i,
      /i'm crazy about ([a-zA-Z\s,]+)/i,
      /i'm obsessed with ([a-zA-Z\s,]+)/i,
      /my favorite thing is ([a-zA-Z\s,]+)/i,
      /i'm all about ([a-zA-Z\s,]+)/i,
      /i am interested in ([a-zA-Z\s,]+)/i,
      /i am into ([a-zA-Z\s,]+)/i,
      /i am passionate about ([a-zA-Z\s,]+)/i,
      /i am a fan of ([a-zA-Z\s,]+)/i,
      /i am really into ([a-zA-Z\s,]+)/i,
      /i am crazy about ([a-zA-Z\s,]+)/i,
      /i am obsessed with ([a-zA-Z\s,]+)/i,
      /i am all about ([a-zA-Z\s,]+)/i,
      /my hobbies are ([a-zA-Z\s,]+)/i,
      /my interests are ([a-zA-Z\s,]+)/i,
      /i enjoy ([a-zA-Z\s,]+) and ([a-zA-Z\s,]+)/i
    ];

    for (const pattern of interestPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const interests = match[1].split(',').map(i => i.trim()).filter(i => i.length > 2);
        interests.forEach(interest => {
          facts.push({
            type: 'interest',
            value: interest,
            confidence: 0.7, 
            source: 'user_declaration'
          });
        });
      }
    }
    const commonInterests = ['programming', 'gaming', 'music', 'art', 'reading', 'writing', 'cooking', 'traveling', 'photography', 'sports'];
    for (const interest of commonInterests) {
      if (text.includes(interest) && !facts.some(f => f.value === interest)) {
        facts.push({
          type: 'interest',
          value: interest,
          confidence: 0.5,
          source: 'keyword_detection'
        });
      }
    }
    const occupationPatterns = [
      /i work as ([a-zA-Z\s,]+)/i,
      /i'm a ([a-zA-Z\s,]+)/i,
      /my job is ([a-zA-Z\s,]+)/i,
      /i do ([a-zA-Z\s,]+) for work/i,
      /i'm employed as ([a-zA-Z\s,]+)/i,
      /my profession is ([a-zA-Z\s,]+)/i,
      /i work in ([a-zA-Z\s,]+)/i,
      /i'm a professional ([a-zA-Z\s,]+)/i,
      /my career is ([a-zA-Z\s,]+)/i,
      /i'm in ([a-zA-Z\s,]+) field/i,
      /i work at ([a-zA-Z\s,]+)/i,
      /i'm employed at ([a-zA-Z\s,]+)/i,
      /my occupation is ([a-zA-Z\s,]+)/i,
      /i'm a ([a-zA-Z\s,]+) by profession/i,
      /i work for ([a-zA-Z\s,]+)/i,
      /i'm a ([a-zA-Z\s,]+) worker/i,
      /i'm in the ([a-zA-Z\s,]+) industry/i,
      /i'm a ([a-zA-Z\s,]+) developer/i,
      /i'm a ([a-zA-Z\s,]+) engineer/i,
      /i'm a ([a-zA-Z\s,]+) teacher/i,
      /i'm a ([a-zA-Z\s,]+) student/i,
      /i am a ([a-zA-Z\s,]+)/i,
      /i am ([a-zA-Z\s,]+) by profession/i,
      /i am ([a-zA-Z\s,]+) worker/i,
      /i am in ([a-zA-Z\s,]+) field/i,
      /i am ([a-zA-Z\s,]+) developer/i,
      /i am ([a-zA-Z\s,]+) engineer/i,
      /i am ([a-zA-Z\s,]+) teacher/i,
      /i am ([a-zA-Z\s,]+) student/i,
      /i work as a ([a-zA-Z\s,]+)/i,
      /i work as an ([a-zA-Z\s,]+)/i,
      /i am a ([a-zA-Z\s,]+) developer/i,
      /i am a ([a-zA-Z\s,]+) engineer/i,
      /i am a ([a-zA-Z\s,]+) teacher/i,
      /i am a ([a-zA-Z\s,]+) student/i,
      /i am a ([a-zA-Z\s,]+) worker/i,
      /i am a ([a-zA-Z\s,]+) professional/i,
      /i am a ([a-zA-Z\s,]+) specialist/i,
      /i am a ([a-zA-Z\s,]+) manager/i,
      /i am a ([a-zA-Z\s,]+) analyst/i,
      /i am a ([a-zA-Z\s,]+) consultant/i,
      /i am a ([a-zA-Z\s,]+) designer/i,
      /i am a ([a-zA-Z\s,]+) writer/i,
      /i am a ([a-zA-Z\s,]+) artist/i,
      /i am a ([a-zA-Z\s,]+) musician/i,
      /i am a ([a-zA-Z\s,]+) photographer/i,
      /i am a ([a-zA-Z\s,]+) chef/i,
      /i am a ([a-zA-Z\s,]+) doctor/i,
      /i am a ([a-zA-Z\s,]+) nurse/i,
      /i am a ([a-zA-Z\s,]+) lawyer/i,
      /i am a ([a-zA-Z\s,]+) accountant/i,
      /i am a ([a-zA-Z\s,]+) salesperson/i,
      /i am a ([a-zA-Z\s,]+) marketer/i,
      /i am a ([a-zA-Z\s,]+) researcher/i,
      /i am a ([a-zA-Z\s,]+) scientist/i,
      /i am a ([a-zA-Z\s,]+) technician/i,
      /i am a ([a-zA-Z\s,]+) mechanic/i,
      /i am a ([a-zA-Z\s,]+) electrician/i,
      /i am a ([a-zA-Z\s,]+) plumber/i,
      /i am a ([a-zA-Z\s,]+) carpenter/i,
      /i am a ([a-zA-Z\s,]+) painter/i,
      /i am a ([a-zA-Z\s,]+) driver/i,
      /i am a ([a-zA-Z\s,]+) pilot/i,
      /i am a ([a-zA-Z\s,]+) captain/i,
      /i am a ([a-zA-Z\s,]+) sailor/i,
      /i am a ([a-zA-Z\s,]+) soldier/i,
      /i am a ([a-zA-Z\s,]+) officer/i,
      /i am a ([a-zA-Z\s,]+) detective/i,
      /i am a ([a-zA-Z\s,]+) inspector/i,
      /i am a ([a-zA-Z\s,]+) supervisor/i,
      /i am a ([a-zA-Z\s,]+) coordinator/i,
      /i am a ([a-zA-Z\s,]+) administrator/i,
      /i am a ([a-zA-Z\s,]+) executive/i,
      /i am a ([a-zA-Z\s,]+) director/i,
      /i am a ([a-zA-Z\s,]+) president/i,
      /i am a ([a-zA-Z\s,]+) ceo/i,
      /i am a ([a-zA-Z\s,]+) founder/i,
      /i am a ([a-zA-Z\s,]+) owner/i,
      /i am a ([a-zA-Z\s,]+) entrepreneur/i,
      /i am a ([a-zA-Z\s,]+) freelancer/i,
      /i am a ([a-zA-Z\s,]+) contractor/i,
      /i am a ([a-zA-Z\s,]+) consultant/i,
      /i am a ([a-zA-Z\s,]+) advisor/i,
      /i am a ([a-zA-Z\s,]+) coach/i,
      /i am a ([a-zA-Z\s,]+) trainer/i,
      /i am a ([a-zA-Z\s,]+) instructor/i,
      /i am a ([a-zA-Z\s,]+) professor/i,
      /i am a ([a-zA-Z\s,]+) lecturer/i,
      /i am a ([a-zA-Z\s,]+) researcher/i,
      /i am a ([a-zA-Z\s,]+) scientist/i,
      /i am a ([a-zA-Z\s,]+) technician/i,
      /i am a ([a-zA-Z\s,]+) mechanic/i,
      /i am a ([a-zA-Z\s,]+) electrician/i,
      /i am a ([a-zA-Z\s,]+) plumber/i,
      /i am a ([a-zA-Z\s,]+) carpenter/i,
      /i am a ([a-zA-Z\s,]+) painter/i,
      /i am a ([a-zA-Z\s,]+) driver/i,
      /i am a ([a-zA-Z\s,]+) pilot/i,
      /i am a ([a-zA-Z\s,]+) captain/i,
      /i am a ([a-zA-Z\s,]+) sailor/i,
      /i am a ([a-zA-Z\s,]+) soldier/i,
      /i am a ([a-zA-Z\s,]+) officer/i,
      /i am a ([a-zA-Z\s,]+) detective/i,
      /i am a ([a-zA-Z\s,]+) inspector/i,
      /i am a ([a-zA-Z\s,]+) supervisor/i,
      /i am a ([a-zA-Z\s,]+) coordinator/i,
      /i am a ([a-zA-Z\s,]+) administrator/i,
      /i am a ([a-zA-Z\s,]+) executive/i,
      /i am a ([a-zA-Z\s,]+) director/i,
      /i am a ([a-zA-Z\s,]+) president/i,
      /i am a ([a-zA-Z\s,]+) ceo/i,
      /i am a ([a-zA-Z\s,]+) founder/i,
      /i am a ([a-zA-Z\s,]+) owner/i,
      /i am a ([a-zA-Z\s,]+) entrepreneur/i,
      /i am a ([a-zA-Z\s,]+) freelancer/i,
      /i am a ([a-zA-Z\s,]+) contractor/i,
      /i am a ([a-zA-Z\s,]+) consultant/i,
      /i am a ([a-zA-Z\s,]+) advisor/i,
      /i am a ([a-zA-Z\s,]+) coach/i,
      /i am a ([a-zA-Z\s,]+) trainer/i,
      /i am a ([a-zA-Z\s,]+) instructor/i,
      /i am a ([a-zA-Z\s,]+) professor/i,
      /i am a ([a-zA-Z\s,]+) lecturer/i,
      /i am a ([a-zA-Z\s,]+) software/i,
      /i am a ([a-zA-Z\s,]+) developer/i,
      /i am a ([a-zA-Z\s,]+) engineer/i,
      /i am a ([a-zA-Z\s,]+) teacher/i,
      /i am a ([a-zA-Z\s,]+) student/i,
      /i am a ([a-zA-Z\s,]+) worker/i,
      /i am a ([a-zA-Z\s,]+) professional/i,
      /i am a ([a-zA-Z\s,]+) specialist/i,
      /i am a ([a-zA-Z\s,]+) manager/i,
      /i am a ([a-zA-Z\s,]+) analyst/i,
      /i am a ([a-zA-Z\s,]+) consultant/i,
      /i am a ([a-zA-Z\s,]+) designer/i,
      /i am a ([a-zA-Z\s,]+) writer/i,
      /i am a ([a-zA-Z\s,]+) artist/i,
      /i am a ([a-zA-Z\s,]+) musician/i,
      /i am a ([a-zA-Z\s,]+) photographer/i,
      /i am a ([a-zA-Z\s,]+) chef/i,
      /i am a ([a-zA-Z\s,]+) doctor/i,
      /i am a ([a-zA-Z\s,]+) nurse/i,
      /i am a ([a-zA-Z\s,]+) lawyer/i,
      /i am a ([a-zA-Z\s,]+) accountant/i,
      /i am a ([a-zA-Z\s,]+) salesperson/i,
      /i am a ([a-zA-Z\s,]+) marketer/i,
      /i am a ([a-zA-Z\s,]+) researcher/i,
      /i am a ([a-zA-Z\s,]+) scientist/i,
      /i am a ([a-zA-Z\s,]+) technician/i,
      /i am a ([a-zA-Z\s,]+) mechanic/i,
      /i am a ([a-zA-Z\s,]+) electrician/i,
      /i am a ([a-zA-Z\s,]+) plumber/i,
      /i am a ([a-zA-Z\s,]+) carpenter/i,
      /i am a ([a-zA-Z\s,]+) painter/i,
      /i am a ([a-zA-Z\s,]+) driver/i,
      /i am a ([a-zA-Z\s,]+) pilot/i,
      /i am a ([a-zA-Z\s,]+) captain/i,
      /i am a ([a-zA-Z\s,]+) sailor/i,
      /i am a ([a-zA-Z\s,]+) soldier/i,
      /i am a ([a-zA-Z\s,]+) officer/i,
      /i am a ([a-zA-Z\s,]+) detective/i,
      /i am a ([a-zA-Z\s,]+) inspector/i,
      /i am a ([a-zA-Z\s,]+) supervisor/i,
      /i am a ([a-zA-Z\s,]+) coordinator/i,
      /i am a ([a-zA-Z\s,]+) administrator/i,
      /i am a ([a-zA-Z\s,]+) executive/i,
      /i am a ([a-zA-Z\s,]+) director/i,
      /i am a ([a-zA-Z\s,]+) president/i,
      /i am a ([a-zA-Z\s,]+) ceo/i,
      /i am a ([a-zA-Z\s,]+) founder/i,
      /i am a ([a-zA-Z\s,]+) owner/i,
      /i am a ([a-zA-Z\s,]+) entrepreneur/i,
      /i am a ([a-zA-Z\s,]+) freelancer/i,
      /i am a ([a-zA-Z\s,]+) contractor/i,
      /i am a ([a-zA-Z\s,]+) consultant/i,
      /i am a ([a-zA-Z\s,]+) advisor/i,
      /i am a ([a-zA-Z\s,]+) coach/i,
      /i am a ([a-zA-Z\s,]+) trainer/i,
      /i am a ([a-zA-Z\s,]+) instructor/i,
      /i am a ([a-zA-Z\s,]+) professor/i,
      /i am a ([a-zA-Z\s,]+) lecturer/i,
      /i work as a ([a-zA-Z\s,]+)/i,
      /i work as an ([a-zA-Z\s,]+)/i,
      /i am ([a-zA-Z\s,]+) by profession/i,
      /i am ([a-zA-Z\s,]+) worker/i,
      /i am in ([a-zA-Z\s,]+) field/i,
      /i am ([a-zA-Z\s,]+) developer/i,
      /i am ([a-zA-Z\s,]+) engineer/i,
      /i am ([a-zA-Z\s,]+) teacher/i,
      /i am ([a-zA-Z\s,]+) student/i,
      /work as a ([a-zA-Z\s,]+)/i,
      /work as an ([a-zA-Z\s,]+)/i
    ];

    for (const pattern of occupationPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const occupation = match[1].trim();
        if (!facts.some(f => f.type === 'occupation' && f.value === occupation)) {
          facts.push({
            type: 'occupation',
            value: occupation,
            confidence: 0.7,
            source: 'user_declaration'
          });
        }
      }
    }
    const preferencesPatterns = [
      /i prefer ([a-zA-Z\s,]+)/i,
      /i like ([a-zA-Z\s,]+) better/i,
      /i prefer ([a-zA-Z\s,]+) over/i,
      /i'd rather ([a-zA-Z\s,]+)/i,
      /i would prefer ([a-zA-Z\s,]+)/i,
      /my preference is ([a-zA-Z\s,]+)/i,
      /i prefer detailed ([a-zA-Z\s,]+)/i,
      /i prefer friendly ([a-zA-Z\s,]+)/i,
      /i like ([a-zA-Z\s,]+) communication/i,
      /i prefer ([a-zA-Z\s,]+) explanations/i,
      /i like ([a-zA-Z\s,]+) responses/i,
      /i prefer ([a-zA-Z\s,]+) style/i,
      /i like ([a-zA-Z\s,]+) approach/i,
      /i prefer ([a-zA-Z\s,]+) format/i,
      /i like ([a-zA-Z\s,]+) tone/i,
      /i prefer ([a-zA-Z\s,]+) language/i,
      /i like ([a-zA-Z\s,]+) way/i,
      /i prefer ([a-zA-Z\s,]+) method/i,
      /i like ([a-zA-Z\s,]+) type/i,
      /i prefer ([a-zA-Z\s,]+) kind/i
    ];

    for (const pattern of preferencesPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        facts.push({
          type: 'preferences',
          value: match[1].trim(),
          confidence: 0.6,
          source: 'user_declaration'
        });
      }
    }

    if (context.originalLanguage) {
      facts.push({
        type: 'preferred_language',
        value: context.originalLanguage,
        confidence: 0.8,
        source: 'usage_pattern'
      });
    }

    return facts;
  }

  async storeUserFacts(userId, facts) {
    try {
      for (const fact of facts) {
        await this.repository.upsertKnowledge({
          userId,
          topic: fact.type,
          content: fact.value,
          source: fact.source,
          confidence: fact.confidence,
          timestamp: new Date()
        });
        await this.repository.upsertPersonality({
          userId,
          preferences: { [fact.type]: fact.value },
          behavior: { [fact.type]: fact.confidence },
          language: 'en',
          lastUpdated: new Date()
        });
      }
    } catch (error) {
      console.error('Error storing user facts:', error);
    }
  }

  async updateMoodTrends(userId, emotionData) {
    try {
      const { emotion, intensity, confidence } = emotionData;
      
      if (confidence > 0.5) {
        const moodData = {
          emotion,
          intensity,
          confidence,
          timestamp: new Date()
        };
        await this.repository.upsertKnowledge({
          userId,
          topic: 'mood_trend',
          content: JSON.stringify(moodData),
          source: 'emotion_detection',
          confidence: confidence,
          timestamp: new Date()
        });
        const personalityData = await this.repository.getPersonality(userId) || {};
        const moodHistory = personalityData.moodHistory || [];
        
        moodHistory.push(moodData);
        if (moodHistory.length > 30) {
          moodHistory.splice(0, moodHistory.length - 30);
        }

        await this.repository.upsertPersonality({
          userId,
          preferences: personalityData.preferences || {},
          behavior: { ...personalityData.behavior, moodHistory },
          language: personalityData.language || 'en',
          lastUpdated: new Date()
        });
      }
    } catch (error) {
      console.error('Error updating mood trends:', error);
    }
  }

  async updateUserPreferences(userId, messageText, context = {}) {
    try {
      const preferences = {};
      const text = messageText.toLowerCase();
      if (text.includes('formal') || text.includes('professional')) {
        preferences.communication_style = 'formal';
      } else if (text.includes('casual') || text.includes('relaxed')) {
        preferences.communication_style = 'casual';
      } else if (text.includes('friendly') || text.includes('warm')) {
        preferences.communication_style = 'friendly';
      }
      if (text.includes('detailed') || text.includes('explain more')) {
        preferences.response_length = 'detailed';
      } else if (text.includes('brief') || text.includes('short')) {
        preferences.response_length = 'brief';
      }
      if (text.includes('emoji') || text.includes('emojis')) {
        if (text.includes('like') || text.includes('love')) {
          preferences.emoji_usage = 'high';
        } else if (text.includes('dont') || text.includes('hate')) {
          preferences.emoji_usage = 'low';
        }
      }
      const timePatterns = [
        /(\d{1,2}):(\d{2})\s*(am|pm)/i,
        /(\d{1,2})\s*(am|pm)/i
      ];

      for (const pattern of timePatterns) {
        const match = text.match(pattern);
        if (match) {
          preferences.time_mentioned = true;
          break;
        }
      }

      if (Object.keys(preferences).length > 0) {
        await this.repository.upsertPersonality({
          userId,
          preferences: preferences,
          behavior: { preferences_updated: new Date() },
          language: context.originalLanguage || 'en',
          lastUpdated: new Date()
        });
      }
    } catch (error) {
      console.error('Error updating user preferences:', error);
    }
  }

  async getUserFacts(userId) {
    try {
      const knowledge = await this.repository.getKnowledgeByUser(userId);
      const personality = await this.repository.getPersonality(userId);
      
      const facts = {
        personal: {},
        preferences: personality?.preferences || {},
        moodTrends: [],
        interests: [],
        communication: {}
      };
      if (knowledge) {
        knowledge.forEach(item => {
          switch (item.topic) {
            case 'name':
              facts.personal.name = item.content;
              break;
            case 'age':
              facts.personal.age = item.content;
              break;
            case 'location':
              facts.personal.location = item.content;
              break;
            case 'occupation':
              facts.personal.occupation = item.content;
              break;
            case 'interest':
              facts.interests.push(item.content);
              break;
            case 'mood_trend':
              try {
                facts.moodTrends.push(JSON.parse(item.content));
              } catch (e) {
              }
              break;
            case 'preferred_language':
              facts.communication.language = item.content;
              break;
          }
        });
      }

      return facts;
    } catch (error) {
      console.error('Error getting user facts:', error);
      return {
        personal: {},
        preferences: {},
        moodTrends: [],
        interests: [],
        communication: {}
      };
    }
  }

  async getConversationHistory(userId, limit = 10) {
    try {
      return await this.repository.getConversationHistory(userId, limit);
    } catch (error) {
      console.error('Error getting conversation history:', error);
      return [];
    }
  }
}
