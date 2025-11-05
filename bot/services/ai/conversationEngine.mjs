import MemoryService from './memoryService.mjs';
import PatternMatcher from '../../helpers/PatternMatcher.mjs';
import DarijaDetector from '../../plugins/DarijaDetector.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class ConversationEngine {
  constructor(client) {
    this.client = client;
    this.memoryService = new MemoryService(client);
    this.patternMatcher = new PatternMatcher();
    this.darijaDetector = new DarijaDetector(client);
    this.contextStack = new Map();
    this.topicShifts = new Map();
    this.conversationFlow = new Map();
    this.maxContextDepth = aiConfig?.ai?.memory?.maxContextDepth || 10;
  }

  async analyzeContext(userId, message, intent) {
    const context = await this.buildContextStack(userId, message, intent);
    const topicShift = this.detectTopicShift(userId, message, context);
    const conversationFlow = this.analyzeConversationFlow(userId, context);
    
    return {
      context,
      topicShift,
      conversationFlow,
      contextScore: this.calculateContextScore(context),
      shouldContinue: this.shouldContinueConversation(context, topicShift),
      nextAction: this.determineNextAction(context, topicShift, conversationFlow)
    };
  }

  async buildContextStack(userId, message, intent) {
    const memoryContext = await this.memoryService.getRelevantContext(userId, message);
    const currentContext = this.getCurrentContext(userId);
    const userLang = this.detectUserLanguage(message, currentContext);
    
    const contextStack = {
      userId,
      currentMessage: message,
      intent,
      timestamp: new Date(),
      depth: currentContext?.depth || 0,
      topics: this.extractTopics(message),
      entities: this.extractEntities(message),
      sentiment: this.analyzeSentiment(message),
      previousContext: currentContext,
      memoryContext,
      conversationHistory: memoryContext.shortTerm,
      userPreferences: memoryContext.longTerm?.preferences || {},
      relevantTopics: memoryContext.longTerm?.relevantTopics || [],
      userLanguage: userLang
    };

    this.updateContextStack(userId, contextStack);
    return contextStack;
  }

  getCurrentContext(userId) {
    return this.contextStack.get(userId);
  }

  detectUserLanguage(message, currentContext) {
    if (currentContext?.userLanguage) {
      return currentContext.userLanguage;
    }
    const messageContent = message?.content || message?.text || String(message) || '';
    const darijaDetection = this.darijaDetector.detectDarija(messageContent);
    if (darijaDetection.isDarija) {
      return 'ma';
    }
    
    const text = messageContent.toLowerCase();
    if (/[\u0600-\u06FF]/.test(text)) {
      return 'ar';
    }
    if (text.includes('bonjour') || text.includes('merci') || text.includes('comment') || text.includes('pourquoi')) {
      return 'fr';
    }
    return 'en';
  }

  updateContextStack(userId, context) {
    const existingContext = this.contextStack.get(userId) || { history: [] };
    
    context.history = existingContext.history || [];
    context.history.push({
      message: context.currentMessage,
      intent: context.intent,
      timestamp: context.timestamp,
      topics: context.topics
    });

    if (context.history.length > this.maxContextDepth) {
      context.history = context.history.slice(-this.maxContextDepth);
    }

    context.depth = context.history.length;
    this.contextStack.set(userId, context);
  }

  extractTopics(message) {
    return this.memoryService.identifyTopics(message);
  }

  extractEntities(message) {
    const messageText = typeof message === 'string' ? message : 
                       (message?.content || message?.text || String(message) || '');
    
    const entities = {
      mentions: (messageText.match(/<@!?\d+>/g) || []).length,
      channels: (messageText.match(/<#\d+>/g) || []).length,
      roles: (messageText.match(/<@&\d+>/g) || []).length,
      urls: (messageText.match(/https?:\/\/[^\s]+/g) || []).length,
      emojis: (messageText.match(/<:\w+:\d+>|\p{Emoji}/gu) || []).length,
      questions: (messageText.match(/\?/g) || []).length,
      exclamations: (messageText.match(/!/g) || []).length
    };

    return entities;
  }

  analyzeSentiment(message) {
    const positiveWords = ['good', 'great', 'awesome', 'amazing', 'love', 'like', 'thanks', 'thank you', 'happy', 'excited'];
    const negativeWords = ['bad', 'terrible', 'hate', 'angry', 'frustrated', 'annoyed', 'sad', 'disappointed', 'upset'];
    
    const messageText = typeof message === 'string' ? message : 
                       (message?.content || message?.text || String(message) || '');
    
    const words = messageText.toLowerCase().split(/\s+/);
    const positiveCount = words.filter(word => positiveWords.includes(word)).length;
    const negativeCount = words.filter(word => negativeWords.includes(word)).length;
    
    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  detectTopicShift(userId, message, context) {
    const previousContext = context.previousContext;
    if (!previousContext || !previousContext.topics) {
      return { type: 'new', confidence: 1.0 };
    }

    const currentTopics = context.topics;
    const previousTopics = previousContext.topics;
    
    const topicOverlap = currentTopics.filter(topic => previousTopics.includes(topic)).length;
    const totalTopics = new Set([...currentTopics, ...previousTopics]).size;
    
    const similarity = topicOverlap / totalTopics;
    
    if (similarity > 0.7) {
      return { type: 'continuing', confidence: similarity };
    } else if (similarity > 0.3) {
      return { type: 'shifting', confidence: 1 - similarity };
    } else {
      return { type: 'new', confidence: 1 - similarity };
    }
  }

  analyzeConversationFlow(userId, context) {
    const history = context.history || [];
    if (history.length < 2) {
      return { type: 'starting', stage: 'greeting' };
    }

    const recentMessages = history.slice(-3);
    const intents = recentMessages.map(msg => msg.intent?.type || 'conversation');
    const topics = recentMessages.map(msg => msg.topics);
    
    const flowPattern = this.identifyFlowPattern(intents, topics);
    const stage = this.determineConversationStage(context, flowPattern);
    
    return {
      type: flowPattern,
      stage,
      confidence: this.calculateFlowConfidence(intents, topics),
      direction: this.predictConversationDirection(context)
    };
  }

  identifyFlowPattern(intents, topics) {
    const intentSequence = intents.join('->');
    
    const patterns = {
      'help->command->conversation': 'helpful',
      'conversation->conversation->conversation': 'chatting',
      'command->command->command': 'task-focused',
      'help->help->help': 'confused',
      'conversation->help->command': 'learning',
      'command->conversation->conversation': 'social'
    };

    return patterns[intentSequence] || 'mixed';
  }

  determineConversationStage(context, flowPattern) {
    const depth = context.depth;
    const topics = context.topics;
    const sentiment = context.sentiment;
    
    if (depth === 1) return 'greeting';
    if (depth <= 3) return 'exploration';
    if (topics.includes('help') || topics.includes('command')) return 'assistance';
    if (flowPattern === 'chatting') return 'social';
    if (flowPattern === 'task-focused') return 'working';
    if (sentiment === 'negative') return 'problem-solving';
    
    return 'ongoing';
  }

  calculateFlowConfidence(intents, topics) {
    const intentConsistency = this.calculateConsistency(intents);
    const topicConsistency = this.calculateConsistency(topics.flat());
    
    return (intentConsistency + topicConsistency) / 2;
  }

  calculateConsistency(items) {
    if (items.length === 0) return 0;
    
    const counts = {};
    items.forEach(item => {
      counts[item] = (counts[item] || 0) + 1;
    });
    
    const maxCount = Math.max(...Object.values(counts));
    return maxCount / items.length;
  }

  predictConversationDirection(context) {
    const recentTopics = context.history?.slice(-2).map(h => h.topics).flat() || [];
    const currentTopics = context.topics;
    
    const topicContinuity = currentTopics.filter(topic => recentTopics.includes(topic)).length;
    
    if (topicContinuity > 0) return 'continuing';
    if (context.intent?.type === 'help') return 'assistance';
    if (context.intent?.type === 'command') return 'action';
    if (context.sentiment === 'positive') return 'social';
    
    return 'exploration';
  }

  calculateContextScore(context) {
    let score = 0;
    
    if (context.memoryContext?.contextScore) score += context.memoryContext.contextScore * 0.4;
    if (context.conversationHistory?.length > 0) score += 0.3;
    if (context.userPreferences && Object.keys(context.userPreferences).length > 0) score += 0.2;
    if (context.relevantTopics?.length > 0) score += 0.1;
    
    return Math.min(score, 1.0);
  }

  shouldContinueConversation(context, topicShift) {
    if (context.depth === 1) return true;
    if (topicShift.type === 'continuing') return true;
    if (context.intent?.type === 'help' || context.intent?.type === 'command') return true;
    if (context.sentiment === 'positive' && context.depth < 5) return true;
    
    return false;
  }

  determineNextAction(context, topicShift, conversationFlow) {
    if (context.intent?.type === 'help') {
      return { action: 'provide_help', priority: 'high' };
    }
    
    if (context.intent?.type === 'command') {
      return { action: 'execute_command', priority: 'high' };
    }
    
    if (topicShift.type === 'new' && context.depth > 3) {
      return { action: 'acknowledge_shift', priority: 'medium' };
    }
    
    if (conversationFlow.stage === 'problem-solving') {
      return { action: 'offer_solutions', priority: 'high' };
    }
    
    if (conversationFlow.type === 'chatting') {
      return { action: 'continue_chat', priority: 'low' };
    }
    
    return { action: 'respond_naturally', priority: 'medium' };
  }

  async storeConversationContext(userId, message, response, context) {
    await this.memoryService.storeConversation(userId, message, response, {
      contextStack: context,
      topicShift: context.topicShift,
      conversationFlow: context.conversationFlow
    });
  }

  getContextStats() {
    return {
      activeContexts: this.contextStack.size,
      topicShifts: this.topicShifts.size,
      conversationFlows: this.conversationFlow.size,
      memoryStats: this.memoryService.getMemoryStats()
    };
  }

  clearUserContext(userId) {
    this.contextStack.delete(userId);
    this.topicShifts.delete(userId);
    this.conversationFlow.delete(userId);
    this.memoryService.clearUserMemory(userId);
  }

  clearAllContexts() {
    this.contextStack.clear();
    this.topicShifts.clear();
    this.conversationFlow.clear();
    this.memoryService.clearAllMemory();
  }
}
