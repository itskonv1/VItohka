import TohkaPersonality from '../services/ai/tohkaPersonality.mjs';
import AIHealthService from '../services/monitoring/aiHealthService.mjs';
import SafetyLayer from '../services/ai/safetyLayer.mjs';
import DialogueManager from '../services/ai/dialogueManager.mjs';
import AIKnowledgeBase from '../services/ai/aiKnowledgeBase.mjs';
import { MessageFlags } from "discord.js";
import colors from "../core/logger/Logger.mjs";
import aiConfig from '../config/aiConfig.mjs';

export default class AIManager {
  constructor(client) {
    this.client = client;
    this.personality = new TohkaPersonality(client);
    this.healthService = new AIHealthService(client);
    this.safetyLayer = new SafetyLayer(client);
    this.dialogueManager = new DialogueManager(client);
    this.knowledgeBase = new AIKnowledgeBase(client);
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      commandExecutions: 0,
      conversations: 0,
      errors: 0,
      cacheHits: 0,
      personalizedResponses: 0,
      safetyChecks: 0,
      knowledgeLearned: 0,
      dialogueManaged: 0
    };
    this.startTime = Date.now();
    this.rateLimits = new Map();
    this.multiTurnSessions = new Map();
    this.startCleanupInterval();
  }

  shouldHandle(message) {
    if (!message || !this.client) return false;
    if (message.author?.bot) return false;
    
    const content = message.content || '';
    if (!content || content.trim().length === 0) return false;
    
    const prefix = this.client?.config?.bot?.prefix || '-';
    if (content.startsWith(prefix)) return false;
      
    if (!message.guild) return true;
    
    const botId = this.client.user?.id;
    if (!botId) return false;
    
    const botMention = `<@${botId}>`;
    const botMentionNick = `<@!${botId}>`;
    const contentLower = content.toLowerCase();
    const isMentioned = content.includes(botMention) || content.includes(botMentionNick);
    const startsWithTohka = contentLower.startsWith('tohka');
    if (isMentioned || startsWithTohka) {
      return true;
    }
    
    return false;
  }

  checkRateLimit(userId) {
    const now = Date.now();
    const userLimits = this.rateLimits.get(userId) || {
      requests: [],
      lastReset: now
    };

    const minuteAgo = now - 60 * 1000;
    userLimits.requests = userLimits.requests.filter(time => time > minuteAgo);

    if (userLimits.requests.length >= (aiConfig.ai.rateLimits.maxRequestsPerMinute || 60)) {
      return false;
    }

    if (now - userLimits.lastReset > 60 * 60 * 1000) {
      userLimits.lastReset = now;
      userLimits.requests = [];
    }

    userLimits.requests.push(now);
    this.rateLimits.set(userId, userLimits);
    return true;
  }

  async handle(message) {
    try {
      if (!this.shouldHandle(message)) return false;
      
      const userId = message.author.id;
      const sessionId = this.getSessionId(userId, message);
      
      if (!this.checkRateLimit(userId)) {
        await message.reply({ 
          content: "You're sending requests too quickly. Please slow down!", 
          allowedMentions: { repliedUser: false } 
        });
        return true;
      }
      
      this.stats.totalRequests++;
      
      const cdKey = `ai:${userId}`;
      const cd = this.client?.cooldowns?.checkCooldown('user', cdKey, 'ai');
      if (cd?.onCooldown) return true;
      
      this.client?.cooldowns?.setCooldown('user', cdKey, 'ai');
      
      const orchestrationResult = await this.orchestrateResponse(message, sessionId);
      
      if (!orchestrationResult.success) {
        await message.reply({ 
          content: orchestrationResult.message || aiConfig.ai.errors.fallbackResponse, 
          allowedMentions: { repliedUser: false } 
        });
        this.stats.conversations++;
        return true;
      }
      if (!orchestrationResult.suppressResponse && orchestrationResult.response) {
        await this.sendResponse(message, orchestrationResult.response);
      }
      
      this.stats.successfulRequests++;
      this.stats.conversations++;
      return true;
      
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} AI Manager error:`), error?.message || error);
      this.stats.errors++;
      
      if (aiConfig.ai.errors.logErrors) {
        console.error('AI Error Details:', {
          message: message?.content,
          author: message?.author?.id,
          error: error.message,
          stack: error.stack
        });
      }
      
      return false;
    }
  }

  async orchestrateResponse(message, sessionId) {
    try {
      const userId = message.author.id;
      const context = {
        sessionId,
        timestamp: new Date(),
        guildId: message.guild?.id,
        channelId: message.channel?.id,
        userRoles: message.member?.roles?.cache?.map(role => role.name) || [],
        userPermissions: message.member?.permissions?.toArray() || []
      };
      
      const safetyCheck = await this.safetyLayer.checkSafety(message, userId, context);
      if (!safetyCheck.safe) {
        return {
          success: false,
          message: safetyCheck.result.message,
          requiresHuman: safetyCheck.result.requiresHuman,
          requiresModeration: safetyCheck.result.requiresModeration
        };
      }
      
      this.stats.safetyChecks++;
      
      const response = await this.personality.processMessage(message, context);
      
      if (!response) {
        return {
          success: true,
          response: null,
          suppressResponse: true
        };
      }
      
      this.updateMultiTurnSession(sessionId, message, response, context);
      
      return {
        success: true,
        response,
        context,
        sessionId
      };
      
    } catch (error) {
      console.error('Orchestration error:', error);
      return {
        success: false,
        message: "I encountered an error while processing your request. Please try again."
      };
    }
  }

  getSessionId(userId, message) {
    const guildId = message.guild?.id || 'dm';
    const channelId = message.channel?.id || 'unknown';
    return `${userId}_${guildId}_${channelId}`;
  }

  updateMultiTurnSession(sessionId, message, response, dialogueResult) {
    const session = this.multiTurnSessions.get(sessionId) || {
      userId: message.author.id,
      guildId: message.guild?.id,
      channelId: message.channel?.id,
      messages: [],
      startTime: new Date(),
      lastActivity: new Date(),
      context: {},
      dialogueState: null
    };
    
    session.messages.push({
      message: message.content,
      response: typeof response === 'string' ? response : response.content,
      timestamp: new Date(),
      dialogueResult
    });
    
    if (session.messages.length > 20) {
      session.messages = session.messages.slice(-15);
    }
    
    session.lastActivity = new Date();
    session.dialogueState = dialogueResult.conversationState;
    session.context = dialogueResult.dialogueDecision;
    
    this.multiTurnSessions.set(sessionId, session);
    
    setTimeout(() => {
      this.cleanupSession(sessionId);
    }, 30 * 60 * 1000);
  }

  cleanupSession(sessionId) {
    const session = this.multiTurnSessions.get(sessionId);
    if (session && Date.now() - session.lastActivity.getTime() > 30 * 60 * 1000) {
      this.multiTurnSessions.delete(sessionId);
    }
  }

  async sendResponse(message, response) {
    if (typeof response === 'string') {
      await message.reply({ 
        content: response, 
        allowedMentions: { repliedUser: false } 
      });
    } else if (response && typeof response === 'object') {
      if (response.toJSON && typeof response.toJSON === 'function') {
        await message.reply({ 
          flags: MessageFlags.IsComponentsV2, 
          components: [response], 
          allowedMentions: { repliedUser: false } 
        });
      } else if (response.data && response.components) {
        await message.reply({ 
          flags: MessageFlags.IsComponentsV2, 
          components: [response], 
          allowedMentions: { repliedUser: false } 
        });
      } else if (response.components && Array.isArray(response.components)) {
        await message.reply({ 
          flags: MessageFlags.IsComponentsV2, 
          components: response.components, 
          allowedMentions: { repliedUser: false } 
        });
      } else if (response.content && response.container) {
        const ResponseBuilder = (await import('../core/builders/ResponseBuilder.mjs')).default;
        const container = ResponseBuilder.createSimpleResponse(response.content, response.type || 'conversation');
        await message.reply({ 
          flags: MessageFlags.IsComponentsV2, 
          components: [container], 
          allowedMentions: { repliedUser: false } 
        });
      } else if (response.content) {
        await message.reply({ 
          content: response.content, 
          allowedMentions: { repliedUser: false } 
        });
      } else if (response.type && response.content) {
        const ResponseBuilder = (await import('../core/builders/ResponseBuilder.mjs')).default;
        const container = ResponseBuilder.createSimpleResponse(response.content, response.type);
        await message.reply({ 
          flags: MessageFlags.IsComponentsV2, 
          components: [container], 
          allowedMentions: { repliedUser: false } 
        });
      } else {
        await message.reply({ 
          content: "lala ma britch", 
          allowedMentions: { repliedUser: false } 
        });
      }
    }
  }

  startCleanupInterval() {
    if (aiConfig?.ai?.database?.cleanup?.enabled) {
      setInterval(async () => {
        try {
          const cleaned = await this.personality.cleanupOldData();
          if (cleaned > 0) {
            console.log(`🧹 Cleaned up ${cleaned} old AI data entries`);
          }
        } catch (error) {
          console.error('Error during cleanup:', error);
        }
      }, aiConfig.ai.database.cleanup.interval || 24 * 60 * 60 * 1000);
    }
  }

  getStats() {
    const uptime = Date.now() - this.startTime;
    const successRate = this.stats.totalRequests > 0 ? 
      Math.round((this.stats.successfulRequests / this.stats.totalRequests) * 100) : 0;
    
    return {
      ...this.stats,
      successRate,
      uptime: Math.floor(uptime / 1000),
      personality: this.personality.getStats(),
      health: this.healthService.getSystemHealth(),
      safety: this.safetyLayer.getSafetyStats(),
      dialogue: this.dialogueManager.getDialogueStats(),
      knowledge: this.knowledgeBase.getKnowledgeStats(),
      sessions: {
        active: this.multiTurnSessions.size,
        total: this.stats.conversations
      }
    };
  }

  clearMemory() {
    this.personality.clearMemory();
    this.safetyLayer.clearAllSafetyData();
    this.dialogueManager.clearAllDialogues();
    this.knowledgeBase.clearKnowledgeCache();
    this.rateLimits.clear();
    this.multiTurnSessions.clear();
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      commandExecutions: 0,
      conversations: 0,
      errors: 0,
      cacheHits: 0,
      personalizedResponses: 0,
      safetyChecks: 0,
      knowledgeLearned: 0,
      dialogueManaged: 0
    };
  }

  getSystemInfo() {
    return {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      aiStats: this.getStats(),
      nodeVersion: process.version,
      health: this.healthService.getSystemHealth()
    };
  }

  async restart() {
    this.clearMemory();
    this.startTime = Date.now();
    this.healthService.stopMonitoring();
    this.healthService.startMonitoring();
  }

  async shutdown() {
    this.healthService.stopMonitoring();
    await this.personality.cleanupOldData();
    this.clearMemory();
  }

  startMonitoring() {
    this.healthService.startMonitoring();
  }

  stopMonitoring() {
    this.healthService.stopMonitoring();
  }

  getMonitoringStatus() {
    return this.healthService.getMonitoringStatus();
  }

  getHealthMetrics() {
    return this.healthService.getHealthMetrics();
  }

  async getUserPersonality(userId) {
    return await this.personality.getUserPersonality(userId);
  }

  async updateUserPersonality(userId, preferences) {
    return await this.personality.updateUserPersonality(userId, preferences);
  }

  async collectFeedback(userId, command, wasHelpful) {
    return await this.personality.collectFeedback(userId, command, wasHelpful);
  }

  async getCommandSuggestions(userId, context) {
    return await this.personality.getCommandSuggestions(userId, context);
  }

  async getTopCommands(userId, limit = 10) {
    return await this.personality.getTopCommands(userId, limit);
  }

  async getExecutionStats(commandName, userId) {
    return await this.personality.getExecutionStats(commandName, userId);
  }

  getSupportedLanguages() {
    return this.personality.getSupportedLanguages();
  }

  detectLanguage(text) {
    return this.personality.detectLanguage(text);
  }

  async getPersonalityInsights(userId) {
    return await this.personality.getPersonalityInsights(userId);
  }

  async getAdvancedStats() {
    return await this.personality.getAdvancedStats();
  }

  async exportPersonalityData(userId) {
    return await this.personality.exportPersonalityData(userId);
  }

  async updateUserPreferences(userId, preferences) {
    return await this.personality.updateUserPreferences(userId, preferences);
  }

  getStatsResponse() {
    return this.personality.getStatsResponse();
  }

  getLearningResponse(data) {
    return this.personality.getLearningResponse(data);
  }
  getSimpleResponse(content, type = 'general') {
    return this.personality.getSimpleResponse(content, type);
  }

  clearAllData() {
    this.personality.clearAllData();
    this.safetyLayer.clearAllSafetyData();
    this.dialogueManager.clearAllDialogues();
    this.knowledgeBase.clearKnowledgeCache();
    this.rateLimits.clear();
    this.multiTurnSessions.clear();
  }

  getPersonalityTraits() {
    return this.personality.personalityTraits;
  }

  getResponseTemplates() {
    return this.personality.responseTemplates;
  }

  getLearningPatterns() {
    return this.personality.learningPatterns;
  }

  getConversationHistory() {
    return this.personality.conversationHistory;
  }

  getUserPreferences() {
    return this.personality.userPreferences;
  }
}