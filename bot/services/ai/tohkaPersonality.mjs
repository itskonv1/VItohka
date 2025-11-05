import AIBrain from './aiBrain.mjs';
import ResponseBuilder from '../../core/builders/ResponseBuilder.mjs';
import AITranslator from './aiTranslator.mjs';
import EmotionDetector from './emotionDetector.mjs';
import DialogueManager from './dialogueManager.mjs';
import MemoryService from './memoryService.mjs';
import AIKnowledgeBase from './aiKnowledgeBase.mjs';
import DarijaDetector from '../../plugins/DarijaDetector.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class TohkaPersonality {
  constructor(client) {
    this.client = client;
    this.aiBrain = new AIBrain(client);
    this.translator = new AITranslator(client);
    this.emotionDetector = new EmotionDetector();
    this.dialogueManager = new DialogueManager(client);
    this.memoryService = new MemoryService(client);
    this.knowledgeBase = new AIKnowledgeBase(client);
    this.darijaDetector = new DarijaDetector(client);
    this.cache = new Map();
    this.personalityModes = new Map();
    this.conversationHistory = new Map();
    this.userPreferences = new Map();
    this.responseTemplates = new Map();
    this.personalityTraits = new Map();
    this.learningPatterns = new Map();
    this.toneTemplates = {
      ma: {
        friendly: ['hahaha', 'safi a zin 😄', 'mzyan daba nta?', 'zwin hadi!', 'safi khdma!'],
        serious: ['wach katfhamni?', 'safi daba khllina nfocus', 'mzyan, khdma m3a hadi'],
        playful: ['hahaha zwin!', 'safi a zin!', 'mzyan daba!', 'zwin hadi!'],
        encouraging: ['safi! dir hadi!', 'mzyan! kmal!', 'zwin! khdma!'],
        empathetic: ['fhemt lik', 'safi, hadi mushkila', 'mzyan, n3awnk']
      }
    };
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      cacheHits: 0,
      errors: 0,
      personalizedResponses: 0,
      emotionDetections: 0,
      toneChanges: 0,
      dialogueManaged: 0,
      memoryRetrieved: 0,
      knowledgeLearned: 0,
      personalityAdaptations: 0,
      contextAwareResponses: 0,
      multiTurnSessions: 0,
      emotionalIntelligence: 0,
      learningInteractions: 0
    };
    this.initializePersonalityTraits();
    this.initializeResponseTemplates();
  }

  async processMessage(message, context = {}) {
    try {
      this.stats.totalRequests++;
      const userId = message.author.id;
      const cacheKey = `ai:${userId}:${message.content}`;
      const cached = this.getCache(cacheKey);
      
      if (cached) {
        this.stats.cacheHits++;
        return this.formatResponse(cached, message, context);
      }

      const conversationContext = await this.buildConversationContext(message, context);
      const intent = this.analyzeIntent(message.content);
      const conversationHistory = await this.memoryService.getConversationHistory(userId, 10);
      const userFacts = await this.memoryService.getUserFacts(userId);
      
      const dialogueState = await this.dialogueManager.manageDialogue(userId, message, intent, conversationContext, this.aiBrain);
      const memoryContext = await this.memoryService.getRelevantContext(userId, message);
      const emotionData = this.emotionDetector.detectEmotion(message.content, context);
      
      this.stats.dialogueManaged++;
      this.stats.memoryRetrieved++;
      this.stats.emotionDetections++;
      const correctionResult = await this.handleUserCorrection(userId, message, null);
      if (correctionResult.acknowledged) {
        return this.formatResponse({ content: correctionResult.message }, message, context);
      }

      const result = await this.aiBrain.processMessage(message, this.client.commandHandler, conversationContext, conversationHistory);
      if (result) {
        const enhancedResult = await this.enhanceResponseWithIntelligence(result, message, {
          dialogueState,
          memoryContext,
          emotionData,
          conversationContext,
          conversationHistory,
          userFacts
        });
        
        await this.learnFromInteraction(userId, message, enhancedResult, emotionData);
        this.cacheResponse(cacheKey, enhancedResult);
        this.stats.successfulRequests++;
        
        return this.formatResponse(enhancedResult, message, context);
      }

      return null;
    } catch (error) {
      console.error('Tohka Personality error:', error);
      this.stats.errors++;
      return ResponseBuilder.createError(aiConfig.ai.errors.fallbackResponse);
    }
  }

  formatResponse(result, message, context = {}) {
    if (!result) return null;

    const language = this.detectLanguage(message.content);
    const userId = message.author.id;

    switch (result.type) {
      case 'help':
        if (result.content) {
          return result.content;
        }
        if (result.result) {
          return result.result;
        }
        return ResponseBuilder.createCommandHelp(result.commands, language);
      
      case 'suggestions':
        return this.createSuggestionsResponse(result.suggestions, language);
      
      case 'conversation':
        return this.createPersonalizedResponse(result.content, userId, language, message, context);
      
      case 'command':
        if (result.result) {
          return result.result;
        }
        return ResponseBuilder.createCommandResponse(result.command || 'Command', result);
      
      case 'command_executed':
        if (result.suppressAIResponse) {
          return null;
        }
        return ResponseBuilder.createCommandResponse(result.command || 'Command', result);
      
      case 'error':
        return ResponseBuilder.createError(result.content);
      
      default:
        return this.createPersonalizedResponse(result.content || 'I understand what you\'re asking. Let me help you with that.', userId, language, message, context);
    }
  }

  async createPersonalizedResponse(content, userId, language, message = null, context = {}) {
    try {
      if (language === 'ma_capability') {
        const darijaResponse = this.getDarijaCapabilityResponse();
        return ResponseBuilder.createSimpleResponse(darijaResponse, 'conversation');
      }
      
      const personality = await this.aiBrain.repository.getPersonality(userId);
      const preferences = personality?.meta?.preferences || {};
      
      let personalizedContent = content;
      let emotion = null;
      let toneModifiers = {};
      
      if (message) {
        const emotionData = this.emotionDetector.detectEmotion(message.content, context);
        emotion = emotionData.emotion;
        toneModifiers = this.emotionDetector.getToneModifiers(emotion, emotionData.confidence);
        this.stats.emotionDetections++;
        
        personalizedContent = this.applyEmotionBasedStyling(personalizedContent, emotion, emotionData.confidence);
      }
      
      const personalityMode = this.getPersonalityMode(userId, preferences, emotion);
      personalizedContent = this.applyPersonalityMode(personalizedContent, personalityMode, toneModifiers);
      
      if (preferences.responseStyle === 'friendly') {
        personalizedContent = this.addFriendlyTouches(personalizedContent, emotion);
      } else if (preferences.responseStyle === 'professional') {
        personalizedContent = this.addProfessionalTouches(personalizedContent, emotion);
      }
      
      if (preferences.humor > 0.5 && Math.random() < 0.3) {
        personalizedContent = this.addHumor(personalizedContent, emotion);
      }
      
      if (language === 'ma' && this.toneTemplates.ma) {
        const toneType = this.getDarijaToneType(emotion, preferences);
        const darijaTone = this.toneTemplates.ma[toneType];
        if (darijaTone && darijaTone.length > 0) {
          const randomTone = darijaTone[Math.floor(Math.random() * darijaTone.length)];
          personalizedContent = `${randomTone} ${personalizedContent}`;
        }
      }
      
      this.stats.personalizedResponses++;
      this.stats.toneChanges++;
      
      const response = ResponseBuilder.createSimpleResponse(personalizedContent, 'general');
      return response;
    } catch (error) {
      console.error('Error creating personalized response:', error);
      const fallbackResponse = ResponseBuilder.createSimpleResponse(content, 'general');
      return fallbackResponse;
    }
  }

  getDarijaToneType(emotion, preferences) {
    if (emotion === 'happy' || emotion === 'excited') return 'playful';
    if (emotion === 'sad' || emotion === 'fearful') return 'empathetic';
    if (preferences.responseStyle === 'friendly') return 'friendly';
    if (preferences.responseStyle === 'professional') return 'serious';
    return 'encouraging';
  }

  createSuggestionsResponse(suggestions, language) {
    if (!suggestions || suggestions.length === 0) {
      return ResponseBuilder.createAIResponse(
        this.translator.getResponse('general', language),
        'general'
      );
    }

    const suggestionsText = suggestions
      .slice(0, 8)
      .map(cmd => `> **${cmd}**`)
      .join('\n');

    const content = `**Command Suggestions:**\n\n${suggestionsText}\n\nJust tell me which one you want to use!`;

    return ResponseBuilder.createSimpleResponse(content, 'command');
  }

  applyEmotionBasedStyling(content, emotion, confidence) {
    if (confidence < 0.3) return content;
    
    const emotionResponse = this.emotionDetector.getEmotionResponse(emotion, confidence);
    const shouldUseEmoji = this.emotionDetector.shouldUseEmoji(emotion, confidence);
    
    if (emotion === 'happy' && confidence > 0.5) {
      return `${content} ${emotionResponse}`;
    } else if (emotion === 'sad' && confidence > 0.4) {
      return `${emotionResponse} ${content}`;
    } else if (emotion === 'angry' && confidence > 0.4) {
      return `${emotionResponse} ${content}`;
    } else if (emotion === 'surprised' && confidence > 0.5) {
      return `${emotionResponse} ${content}`;
    }
    
    return content;
  }

  getPersonalityMode(userId, preferences, emotion) {
    const currentMode = this.personalityModes.get(userId) || 'balanced';
    
    if (emotion === 'sad' && preferences.empathy > 0.7) {
      return 'empathetic';
    } else if (emotion === 'angry' && preferences.directness > 0.6) {
      return 'direct';
    } else if (emotion === 'happy' && preferences.enthusiasm > 0.6) {
      return 'enthusiastic';
    } else if (preferences.formality === 'professional') {
      return 'professional';
    } else if (preferences.humor > 0.7) {
      return 'playful';
    }
    
    return currentMode;
  }

  applyPersonalityMode(content, mode, toneModifiers) {
    switch (mode) {
      case 'empathetic':
        return this.applyEmpatheticTone(content, toneModifiers);
      case 'direct':
        return this.applyDirectTone(content, toneModifiers);
      case 'enthusiastic':
        return this.applyEnthusiasticTone(content, toneModifiers);
      case 'professional':
        return this.applyProfessionalTone(content, toneModifiers);
      case 'playful':
        return this.applyPlayfulTone(content, toneModifiers);
      case 'sarcastic':
        return this.applySarcasticTone(content, toneModifiers);
      default:
        return this.applyBalancedTone(content, toneModifiers);
    }
  }

  applyEmpatheticTone(content, modifiers) {
    const empatheticPhrases = [
      'I understand how you feel.',
      'I\'m here for you.',
      'That must be really difficult.',
      'I can see why you\'d feel that way.',
      'Your feelings are valid.'
    ];
    
    if (modifiers.empathy > 1.2) {
      return `${empatheticPhrases[Math.floor(Math.random() * empatheticPhrases.length)]} ${content}`;
    }
    
    return content;
  }

  applyDirectTone(content, modifiers) {
    const directPhrases = [
      'Let me be direct:',
      'Here\'s the thing:',
      'To be honest:',
      'Straight up:',
      'No sugar-coating:'
    ];
    
    if (modifiers.directness > 1.1) {
      return `${directPhrases[Math.floor(Math.random() * directPhrases.length)]} ${content}`;
    }
    
    return content;
  }

  applyEnthusiasticTone(content, modifiers) {
    const enthusiasticPhrases = [
      'That\'s awesome!',
      'I\'m so excited!',
      'This is amazing!',
      'I love this!',
      'Fantastic!'
    ];
    
    if (modifiers.enthusiasm > 1.2) {
      return `${content} ${enthusiasticPhrases[Math.floor(Math.random() * enthusiasticPhrases.length)]}`;
    }
    
    return content;
  }

  applyProfessionalTone(content, modifiers) {
    if (content.includes('!')) {
      content = content.replace(/!/g, '.');
    }
    
    return `Please note: ${content}`;
  }

  applyPlayfulTone(content, modifiers) {
    const playfulAdditions = [
      ' 😄', '!', '! Hehe!', '! Fun times!', '! Let\'s go!', '! Woo!'
    ];
    
    if (!content.includes('!') && !content.includes('😄')) {
      return content + playfulAdditions[Math.floor(Math.random() * playfulAdditions.length)];
    }
    
    return content;
  }

  applySarcasticTone(content, modifiers) {
    const sarcasticPhrases = [
      'Oh, really?',
      'How surprising.',
      'Well, well, well.',
      'Fancy that.',
      'Color me shocked.'
    ];
    
    if (Math.random() < 0.3) {
      return `${sarcasticPhrases[Math.floor(Math.random() * sarcasticPhrases.length)]} ${content}`;
    }
    
    return content;
  }

  applyBalancedTone(content, modifiers) {
    return content;
  }

  addFriendlyTouches(content, emotion = null) {
    const friendlyAdditions = [
      ' 😊', '!', '! 😄', '! Hope this helps!', '! Let me know if you need anything else!'
    ];
    
    if (emotion === 'sad') {
      return content + ' 💙';
    } else if (emotion === 'happy') {
      return content + ' 😊';
    } else if (!content.includes('!') && !content.includes('😊') && !content.includes('😄')) {
      return content + friendlyAdditions[Math.floor(Math.random() * friendlyAdditions.length)];
    }
    
    return content;
  }

  addProfessionalTouches(content) {
    if (!content.includes('Please') && !content.includes('Thank you')) {
      return `Please note: ${content}`;
    }
    
    return content;
  }

  addHumor(content) {
    const humorAdditions = [
      ' (I\'m pretty smart, if I do say so myself! 😎)',
      ' (That was easy! 🎉)',
      ' (I\'m on fire today! 🔥)',
      ' (Nailed it! 💪)'
    ];
    
    if (Math.random() < 0.2) {
      return content + humorAdditions[Math.floor(Math.random() * humorAdditions.length)];
    }
    
    return content;
  }

  cacheResponse(key, result) {
    const ttl = aiConfig.ai.memory.cacheTimeout;
    this.setCache(key, result, ttl);
  }

  getCache(key) {
    return this.cache.get(key);
  }

  setCache(key, value, ttl = aiConfig.ai.memory.cacheTimeout) {
    this.cache.set(key, value);
    setTimeout(() => this.cache.delete(key), ttl);
  }

  clearMemory() {
    this.cache.clear();
    this.aiBrain.clearCache();
  }

  async getAIStats() {
    try {
      const brainStats = await this.aiBrain.getAIStats();
      return {
        ...this.stats,
        brain: brainStats,
        cacheSize: this.cache.size
      };
    } catch (error) {
      console.error('Error getting AI stats:', error);
      return {
        totalConversations: 0,
        totalCommands: 0,
        totalUsers: 0,
        averageResponseTime: 0,
        successRate: 0
      };
    }
  }

  async cleanupOldData() {
    try {
      return await this.aiBrain.repository.cleanupOldData();
    } catch (error) {
      console.error('Error cleaning up old data:', error);
      return 0;
    }
  }

  getStats() {
    return {
      ...this.stats,
      cacheSize: this.cache.size,
      brain: this.aiBrain.getAIStats()
    };
  }

  async getUserPersonality(userId) {
    try {
      return await this.aiBrain.repository.getPersonality(userId);
    } catch (error) {
      console.error('Error getting user personality:', error);
      return null;
    }
  }

  async updateUserPersonality(userId, preferences) {
    try {
      await this.aiBrain.repository.savePersonality(userId, preferences, {}, 'en');
      return true;
    } catch (error) {
      console.error('Error updating user personality:', error);
      return false;
    }
  }

  async collectFeedback(userId, command, wasHelpful) {
    try {
      await this.aiBrain.autoRunner.collectFeedback(userId, command, wasHelpful);
      return true;
    } catch (error) {
      console.error('Error collecting feedback:', error);
      return false;
    }
  }

  async getCommandSuggestions(userId, context) {
    try {
      return await this.aiBrain.autoRunner.getCommandSuggestions(userId, context);
    } catch (error) {
      console.error('Error getting command suggestions:', error);
      return {
        basedOnHistory: [],
        basedOnTime: [],
        basedOnContext: [],
        personalized: []
      };
    }
  }

  async getTopCommands(userId, limit = 10) {
    try {
      return await this.aiBrain.autoRunner.getTopCommands(userId, limit);
    } catch (error) {
      console.error('Error getting top commands:', error);
      return [];
    }
  }

  async getExecutionStats(commandName, userId) {
    try {
      return await this.aiBrain.autoRunner.getExecutionStats(commandName, userId);
    } catch (error) {
      console.error('Error getting execution stats:', error);
      return null;
    }
  }

  getSupportedLanguages() {
    return this.translator.getSupportedLanguages();
  }

  getDarijaCapabilityResponse() {
    const responses = [
      "Yes! I understand Darija! 😊 I can detect and respond to Darija language. Try saying 'salam' or 'labas' and I'll respond in Darija!",
      "Of course! I speak Darija! 🎉 I can understand words like 'salam', 'labas', 'bghit', 'wach', and many more. Give it a try!",
      "Absolutely! I'm fluent in Darija! 💪 I can detect Darija patterns and respond appropriately. Say something in Darija and see!",
      "Yes, I understand Darija! 🌟 I have a comprehensive Darija dictionary with greetings, questions, verbs, and expressions. Try me!"
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  detectLanguage(text) {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('darija') && (lowerText.includes('understand') || lowerText.includes('speak') || lowerText.includes('know'))) {
      return 'ma_capability';
    }
    
    const darijaDetection = this.darijaDetector.detectDarija(text);
    if (darijaDetection.isDarija) {
      return 'ma';
    }
    
    return this.translator.detectLanguage(text);
  }

  formatLocalizedNumber(number, language) {
    return this.translator.formatLocalizedNumber(number, language);
  }

  formatLocalizedDate(date, language) {
    return this.translator.formatLocalizedDate(date, language);
  }
  getPersonalityTraits(userId) {
    const personality = this.personalityProfiles.get(userId);
    return personality?.traits || {
      friendliness: 0.5,
      helpfulness: 0.5,
      playfulness: 0.5,
      professionalism: 0.5,
      creativity: 0.5
    };
  }
  getResponseTemplates(language = 'en') {
    return {
      greeting: this.translator.getResponse('greeting', language),
      question: this.translator.getResponse('question', language),
      error: this.translator.getResponse('error', language),
      success: this.translator.getResponse('success', language),
      general: this.translator.getResponse('general', language)
    };
  }
  getLearningPatterns(userId) {
    return this.knowledgeBase.getLearningPatterns(userId);
  }
  getAllData(userId) {
    return {
      personality: this.personalityProfiles.get(userId),
      preferences: this.userPreferences.get(userId),
      stats: this.stats,
      memory: this.memoryService.getMemoryData(userId),
      knowledge: this.knowledgeBase.getKnowledgeData(userId)
    };
  }

  getStatsResponse() {
    return ResponseBuilder.createStatsResponse(this.stats);
  }

  getLearningResponse(data) {
    return ResponseBuilder.createLearningResponse(data);
  }

  getSimpleResponse(content, type = 'general') {
    return ResponseBuilder.createSimpleResponse(content, type);
  }
  analyzeIntent(content) {
    if (!content || typeof content !== 'string') {
      return 'general';
    }

    const text = content.toLowerCase();
    if (text.includes('help') || text.includes('command')) return 'help';
    if (text.includes('ping') || text.includes('status')) return 'ping';
    if (text.includes('server') || text.includes('guild')) return 'server';
    if (text.includes('user') || text.includes('member')) return 'user';
    if (text.includes('role') || text.includes('permission')) return 'role';
    if (text.includes('channel') || text.includes('vc')) return 'channel';
    if (text.includes('webhook')) return 'webhook';
    if (text.includes('avatar') || text.includes('banner')) return 'avatar';
    if (text.includes('bot') || text.includes('info')) return 'bot';
    if (text.includes('stats') || text.includes('statistic')) return 'stats';
    
    if (text.includes('?') || text.startsWith('what') || text.startsWith('how') || 
        text.startsWith('when') || text.startsWith('where') || text.startsWith('why')) {
      return 'question';
    }
    if (text.includes('hello') || text.includes('hi') || text.includes('hey') || 
        text.includes('bonjour')) {
      return 'greeting';
    }
    const darijaDetection = this.darijaDetector.detectDarija(content);
    if (darijaDetection.isDarija && darijaDetection.details.darijaWords.some(word => word.category === 'greetings')) {
      return 'greeting';
    }
    return 'general';
  }

  initializePersonalityTraits() {
    this.personalityTraits.set('base', {
      empathy: 0.8,
      enthusiasm: 0.7,
      humor: 0.6,
      directness: 0.5,
      formality: 0.4,
      creativity: 0.7,
      patience: 0.8,
      adaptability: 0.9,
      curiosity: 0.8,
      warmth: 0.9,
      intelligence: 0.9,
      playfulness: 0.6,
      professionalism: 0.7,
      emotionalIntelligence: 0.9,
      learningRate: 0.8,
      memoryRetention: 0.8,
      contextAwareness: 0.9,
      culturalSensitivity: 0.8,
      communicationStyle: 'balanced',
      responseLength: 'medium',
      emojiUsage: 'moderate',
      technicalDepth: 'adaptive'
    });

    this.personalityTraits.set('modes', {
      empathetic: { empathy: 1.0, warmth: 1.0, patience: 1.0, directness: 0.3 },
      enthusiastic: { enthusiasm: 1.0, playfulness: 1.0, creativity: 1.0, formality: 0.2 },
      professional: { professionalism: 1.0, formality: 1.0, directness: 0.8, humor: 0.2 },
      playful: { playfulness: 1.0, humor: 1.0, creativity: 1.0, formality: 0.1 },
      direct: { directness: 1.0, professionalism: 0.8, patience: 0.6, warmth: 0.5 },
      supportive: { empathy: 1.0, patience: 1.0, warmth: 1.0, enthusiasm: 0.6 },
      analytical: { intelligence: 1.0, directness: 0.8, creativity: 0.6, humor: 0.3 },
      creative: { creativity: 1.0, playfulness: 0.8, enthusiasm: 0.8, formality: 0.2 }
    });
  }

  initializeResponseTemplates() {
    this.responseTemplates.set('greetings', {
      morning: ['Good morning! ☀️', 'Rise and shine! 🌅', 'Morning! Ready to start the day? 🌞'],
      afternoon: ['Good afternoon! 🌤️', 'Hope your day is going well! 😊', 'Afternoon! How\'s it going? 🌅'],
      evening: ['Good evening! 🌆', 'Evening! How was your day? 🌇', 'Hope you had a great day! 🌃'],
      night: ['Good night! 🌙', 'Sleep well! 😴', 'Sweet dreams! 💤'],
      anytime: ['Hello there! 👋', 'Hey! How can I help? 😊', 'Hi! What\'s on your mind? 🤔']
    });

    this.responseTemplates.set('encouragement', {
      high: ['You\'ve got this! 💪', 'I believe in you! 🌟', 'You\'re amazing! ✨', 'Keep going! 🚀'],
      medium: ['You\'re doing great! 😊', 'Keep it up! 👍', 'Nice work! 👏', 'Well done! 🎉'],
      low: ['Good job! 😊', 'Nice! 👍', 'Well done! 👏', 'Keep it up! 💪']
    });

    this.responseTemplates.set('empathy', {
      sad: ['I\'m here for you 💙', 'I understand how you feel 🤗', 'You\'re not alone 💕', 'I care about you ❤️'],
      frustrated: ['I get it, that\'s frustrating 😤', 'I understand your frustration 🤝', 'Let\'s work through this together 💪'],
      confused: ['No worries, I\'m here to help! 🤔', 'Let me clarify that for you 💡', 'I\'ll help you understand 😊'],
      excited: ['I love your enthusiasm! 🎉', 'Your excitement is contagious! ⚡', 'That\'s awesome! 🔥']
    });

    this.responseTemplates.set('humor', {
      light: ['Haha! 😄', 'That\'s funny! 😂', 'Good one! 😆', 'Made me smile! 😊'],
      medium: ['LOL! 😂', 'That cracked me up! 🤣', 'You\'re hilarious! 😆', 'I\'m dying! 💀'],
      dark: ['Oh my! 😱', 'That\'s dark! 😈', 'You\'re twisted! 😈', 'I like it! 😏']
    });
  }

  async buildConversationContext(message, context) {
    const userId = message.author.id;
    const conversationHistory = this.conversationHistory.get(userId) || [];
    const userPreferences = this.userPreferences.get(userId) || {};
    const memoryContext = await this.memoryService.getRelevantContext(userId, message);
    
    return {
      userId,
      message,
      conversationHistory: conversationHistory.slice(-10),
      userPreferences,
      memoryContext,
      context,
      timestamp: new Date(),
      sessionId: this.generateSessionId(userId),
      emotionalState: this.getUserEmotionalState(userId),
      personalityMode: this.personalityModes.get(userId) || 'balanced',
      learningLevel: this.learningPatterns.get(userId) || 'beginner'
    };
  }

  async enhanceResponseWithIntelligence(result, message, intelligence) {
    const userId = message.author.id;
    const { dialogueState, memoryContext, emotionData, conversationContext, conversationHistory, userFacts } = intelligence;
    
    let enhancedResult = { ...result };
    if (emotionData && emotionData.confidence > 0.3) {
      enhancedResult.emotionData = emotionData;
      enhancedResult.emotionalIntelligence = this.applyEmotionalIntelligence(result, emotionData);
      enhancedResult.tone = this.adaptToneToEmotion(emotionData);
      this.stats.emotionalIntelligence++;
      this.stats.toneChanges++;
    }
    if (memoryContext && memoryContext.relevance > 0.6) {
      enhancedResult.memoryContext = memoryContext;
      enhancedResult.contextualResponse = this.createContextualResponse(result, memoryContext);
      this.stats.contextAwareResponses++;
    }
    if (conversationHistory && conversationHistory.length > 0) {
      enhancedResult.conversationContext = this.buildConversationContextFromHistory(conversationHistory);
      enhancedResult.continuityReference = this.createContinuityReference(conversationHistory);
    }
    if (userFacts && Object.keys(userFacts).length > 0) {
      enhancedResult.userFacts = userFacts;
      enhancedResult.personalizationData = this.createPersonalizationData(result, userFacts);
    }
    
    if (dialogueState && dialogueState.continuation) {
      enhancedResult.dialogueContinuation = this.createDialogueContinuation(result, dialogueState);
      this.stats.multiTurnSessions++;
    }
    
    enhancedResult.personalityAdaptation = this.adaptPersonalityToContext(conversationContext, emotionData);
    this.stats.personalityAdaptations++;
    
    return enhancedResult;
  }

  adaptToneToEmotion(emotionData) {
    const { emotion, intensity } = emotionData;
    
    switch (emotion) {
      case 'sad':
        return {
          tone: 'comforting',
          modifiers: ['gentle', 'understanding', 'supportive'],
          responseStyle: 'empathetic',
          emoji: '🤗',
          phrases: ['I understand how you feel', 'I\'m here for you', 'That sounds difficult']
        };
      case 'happy':
        return {
          tone: 'playful',
          modifiers: ['cheerful', 'enthusiastic', 'energetic'],
          responseStyle: 'upbeat',
          emoji: '😊',
          phrases: ['That\'s wonderful!', 'I\'m so happy for you!', 'That sounds amazing!']
        };
      case 'angry':
        return {
          tone: 'calm',
          modifiers: ['patient', 'understanding', 'reassuring'],
          responseStyle: 'soothing',
          emoji: '😌',
          phrases: ['I understand your frustration', 'Let\'s work through this together', 'I\'m here to help']
        };
      case 'fearful':
        return {
          tone: 'reassuring',
          modifiers: ['gentle', 'supportive', 'encouraging'],
          responseStyle: 'comforting',
          emoji: '🛡️',
          phrases: ['You\'re safe here', 'I\'ll help you through this', 'Everything will be okay']
        };
      case 'surprised':
        return {
          tone: 'excited',
          modifiers: ['enthusiastic', 'curious', 'engaging'],
          responseStyle: 'inquisitive',
          emoji: '😮',
          phrases: ['Wow, that\'s interesting!', 'Tell me more!', 'That\'s surprising!']
        };
      default:
        return {
          tone: 'neutral',
          modifiers: ['friendly', 'helpful'],
          responseStyle: 'balanced',
          emoji: '😊',
          phrases: []
        };
    }
  }

  buildConversationContextFromHistory(conversationHistory) {
    if (!conversationHistory || conversationHistory.length === 0) return {};
    
    const recentTopics = conversationHistory
      .slice(-3)
      .map(msg => msg.content || msg.message)
      .filter(Boolean);
    
    const mentionedEntities = conversationHistory
      .flatMap(msg => this.extractEntities(msg.content || msg.message))
      .filter(Boolean);
    
    return {
      recentTopics,
      mentionedEntities,
      conversationLength: conversationHistory.length,
      lastMessageTime: conversationHistory[conversationHistory.length - 1]?.timestamp
    };
  }

  createContinuityReference(conversationHistory) {
    if (!conversationHistory || conversationHistory.length < 2) return null;
    
    const lastMessage = conversationHistory[conversationHistory.length - 1];
    const previousMessage = conversationHistory[conversationHistory.length - 2];
    
    return {
      canReference: true,
      lastTopic: this.extractTopic(lastMessage.content || lastMessage.message),
      previousTopic: this.extractTopic(previousMessage.content || previousMessage.message),
      transitionPhrases: [
        'Speaking of which...',
        'That reminds me...',
        'Building on what you said...',
        'As we were discussing...'
      ]
    };
  }

  extractEntities(text) {
    if (!text) return [];
    const entities = [];
    const words = text.toLowerCase().split(/\s+/);
    words.forEach(word => {
      if (word.length > 2 && word[0] === word[0].toUpperCase()) {
        entities.push({ type: 'name', value: word });
      }
    });
    words.forEach(word => {
      if (/^\d+$/.test(word)) {
        entities.push({ type: 'number', value: word });
      }
    });
    
    return entities;
  }

  extractTopic(text) {
    if (!text) return null;
    const words = text.toLowerCase().split(/\s+/);
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'];
    const topicWords = words.filter(word => word.length > 3 && !stopWords.includes(word));
    return topicWords.slice(0, 3).join(' ');
  }

  createPersonalizationData(result, userFacts) {
    const personalization = {
      useName: false,
      referenceInterests: false,
      moodAware: false,
      communicationStyle: 'neutral',
      personalizedElements: []
    };
    if (userFacts.personal?.name) {
      personalization.useName = true;
      personalization.personalizedElements.push(`name: ${userFacts.personal.name}`);
    }

    if (userFacts.interests && userFacts.interests.length > 0) {
      personalization.referenceInterests = true;
      personalization.personalizedElements.push(`interests: ${userFacts.interests.slice(0, 2).join(', ')}`);
    }
    if (userFacts.moodTrends && userFacts.moodTrends.length > 0) {
      const recentMoods = userFacts.moodTrends.slice(-3);
      const dominantMood = this.getDominantMood(recentMoods);
      personalization.moodAware = true;
      personalization.personalizedElements.push(`mood: ${dominantMood}`);
    }
    if (userFacts.preferences?.communication_style) {
      personalization.communicationStyle = userFacts.preferences.communication_style;
      personalization.personalizedElements.push(`style: ${userFacts.preferences.communication_style}`);
    }

    return personalization;
  }

  getDominantMood(moodTrends) {
    if (!moodTrends || moodTrends.length === 0) return 'neutral';
    
    const moodCounts = {};
    moodTrends.forEach(mood => {
      moodCounts[mood.emotion] = (moodCounts[mood.emotion] || 0) + 1;
    });

    return Object.keys(moodCounts).reduce((a, b) => moodCounts[a] > moodCounts[b] ? a : b);
  }

  async learnFromInteraction(userId, message, result, emotionData) {
    try {
      let responseForLearning = result;
      if (result && typeof result === 'object' && result.content) {
        responseForLearning = result.content;
      } else if (result && typeof result === 'object' && result.toJSON) {
        responseForLearning = 'AI response with container format';
      }
      
      await this.knowledgeBase.learnFromInteraction(userId, message, responseForLearning, emotionData);
      this.stats.knowledgeLearned++;
      this.stats.learningInteractions++;
      
      const learningPattern = this.learningPatterns.get(userId) || { interactions: 0, preferences: {} };
      learningPattern.interactions++;
      
      if (emotionData.confidence > 0.7) {
        learningPattern.preferences[emotionData.emotion] = (learningPattern.preferences[emotionData.emotion] || 0) + 1;
      }
      
      this.learningPatterns.set(userId, learningPattern);
      
      await this.memoryService.storeConversation(userId, message, responseForLearning, emotionData);
    } catch (error) {
      console.error('Error learning from interaction:', error);
    }
  }

  async handleUserCorrection(userId, correctionMessage, originalResponse) {
    try {
      const correctionPatterns = [
        /no,?\s+(that'?s\s+)?wrong/i,
        /that'?s\s+not\s+right/i,
        /incorrect/i,
        /that'?s\s+not\s+what\s+i\s+meant/i,
        /you\s+misunderstood/i,
        /that'?s\s+not\s+correct/i
      ];
      
      const isCorrection = correctionPatterns.some(pattern => pattern.test(correctionMessage.content));
      
      if (isCorrection) {
        const correctInfo = this.extractCorrectInformation(correctionMessage.content);
        
        await this.logCorrection(userId, {
          originalResponse,
          correction: correctionMessage.content,
          correctInfo,
          timestamp: new Date(),
          user: userId
        });
        
        const learningPattern = this.learningPatterns.get(userId) || { interactions: 0, corrections: 0, preferences: {} };
        learningPattern.corrections = (learningPattern.corrections || 0) + 1;
        this.learningPatterns.set(userId, learningPattern);
        
        if (this.client?.dataManager?.aiRepository) {
          await this.client.dataManager.aiRepository.upsertLearningData({
            userId,
            type: 'correction',
            originalResponse,
            correction: correctionMessage.content,
            correctInfo,
            timestamp: new Date(),
            confidence: 0.9
          });
        }
        
        this.stats.learningCorrections = (this.stats.learningCorrections || 0) + 1;
        
        return {
          acknowledged: true,
          message: "Thank you for the correction! I'll remember that for next time.",
          learningUpdated: true
        };
      }
      
      return { acknowledged: false };
    } catch (error) {
      console.error('Error handling user correction:', error);
      return { acknowledged: false, error: error.message };
    }
  }

  extractCorrectInformation(correctionText) {
    const text = correctionText.toLowerCase();
    
    const patterns = [
      /it'?s\s+actually\s+(.+)/i,
      /the\s+correct\s+answer\s+is\s+(.+)/i,
      /it\s+should\s+be\s+(.+)/i,
      /i\s+meant\s+(.+)/i
    ];
    
    for (const pattern of patterns) {
      const match = correctionText.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }
    
    return correctionText;
  }

  async logCorrection(userId, correctionData) {
    try {
      // Store in local memory
      if (!this.corrections) {
        this.corrections = new Map();
      }
      
      const userCorrections = this.corrections.get(userId) || [];
      userCorrections.push(correctionData);
      
      if (userCorrections.length > 10) {
        userCorrections.splice(0, userCorrections.length - 10);
      }
      
      this.corrections.set(userId, userCorrections);
      await this.knowledgeBase.learnFromInteraction(
        userId,
        { content: correctionData.correction },
        correctionData.correctInfo,
        { emotion: 'neutral', confidence: 0.8 }
      );
      
    } catch (error) {
      console.error('Error logging correction:', error);
    }
  }

  applyEmotionalIntelligence(result, emotionData) {
    const { emotion, intensity, confidence, secondaryEmotions, combinations } = emotionData;
    
    let emotionalResponse = result.content || '';
    
    if (confidence > 0.7) {
      const emotionTemplate = this.responseTemplates.get('empathy')[emotion];
      if (emotionTemplate) {
        emotionalResponse = `${emotionTemplate[Math.floor(Math.random() * emotionTemplate.length)]} ${emotionalResponse}`;
      }
    }
    
    if (intensity === 'high' || intensity === 'extreme') {
      const encouragementTemplate = this.responseTemplates.get('encouragement')[intensity];
      if (encouragementTemplate) {
        emotionalResponse += ` ${encouragementTemplate[Math.floor(Math.random() * encouragementTemplate.length)]}`;
      }
    }
    
    if (combinations && combinations.length > 0) {
      emotionalResponse += ` I can see you're feeling complex emotions - that's completely normal.`;
    }
    
    return emotionalResponse;
  }

  createContextualResponse(result, memoryContext) {
    const { relevantTopics, userPreferences, pastInteractions } = memoryContext;
    
    let contextualAddition = '';
    
    if (relevantTopics && relevantTopics.length > 0) {
      contextualAddition += ` I remember we've talked about ${relevantTopics.slice(0, 2).join(' and ')} before.`;
    }
    
    if (userPreferences && Object.keys(userPreferences).length > 0) {
      const topPreference = Object.entries(userPreferences)
        .sort(([,a], [,b]) => b - a)[0];
      if (topPreference) {
        contextualAddition += ` I know you prefer ${topPreference[0]} responses.`;
      }
    }
    
    return contextualAddition;
  }

  createDialogueContinuation(result, dialogueState) {
    const { continuation, topic, followUp } = dialogueState;
    
    let continuationText = '';
    
    if (continuation) {
      continuationText += ` Continuing our conversation about ${topic || 'that topic'}...`;
    }
    
    if (followUp) {
      continuationText += ` ${followUp}`;
    }
    
    return continuationText;
  }

  adaptPersonalityToContext(conversationContext, emotionData) {
    const { userPreferences, emotionalState, personalityMode } = conversationContext;
    const baseTraits = this.personalityTraits.get('base');
    const modeTraits = this.personalityTraits.get('modes')[personalityMode] || {};
    
    const adaptedTraits = { ...baseTraits, ...modeTraits };
    
    if (emotionData && emotionData.confidence > 0.6) {
      const { emotion, intensity } = emotionData;
      
      if (emotion === 'sad' && intensity === 'high') {
        adaptedTraits.empathy = Math.min(adaptedTraits.empathy * 1.3, 1.0);
        adaptedTraits.warmth = Math.min(adaptedTraits.warmth * 1.2, 1.0);
        adaptedTraits.patience = Math.min(adaptedTraits.patience * 1.2, 1.0);
      } else if (emotion === 'angry' && intensity === 'high') {
        adaptedTraits.patience = Math.min(adaptedTraits.patience * 1.2, 1.0);
        adaptedTraits.directness = Math.min(adaptedTraits.directness * 1.1, 1.0);
      } else if (emotion === 'happy' && intensity === 'high') {
        adaptedTraits.enthusiasm = Math.min(adaptedTraits.enthusiasm * 1.2, 1.0);
        adaptedTraits.playfulness = Math.min(adaptedTraits.playfulness * 1.1, 1.0);
      }
    }
    
    return adaptedTraits;
  }

  getUserEmotionalState(userId) {
    const conversationHistory = this.conversationHistory.get(userId) || [];
    if (conversationHistory.length === 0) return 'neutral';
    
    const recentEmotions = conversationHistory
      .slice(-5)
      .map(entry => entry.emotionData?.emotion)
      .filter(Boolean);
    
    if (recentEmotions.length === 0) return 'neutral';
    
    const emotionCounts = {};
    recentEmotions.forEach(emotion => {
      emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
    });
    
    return Object.entries(emotionCounts)
      .sort(([,a], [,b]) => b - a)[0][0];
  }

  generateSessionId(userId) {
    return `${userId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async updateUserPreferences(userId, preferences) {
    try {
      const currentPreferences = this.userPreferences.get(userId) || {};
      const updatedPreferences = { ...currentPreferences, ...preferences };
      this.userPreferences.set(userId, updatedPreferences);
      
      await this.aiBrain.repository.savePersonality(userId, updatedPreferences, {}, 'en');
      return true;
    } catch (error) {
      console.error('Error updating user preferences:', error);
      return false;
    }
  }

  async getPersonalityInsights(userId) {
    try {
      const personality = await this.aiBrain.repository.getPersonality(userId);
      const learningPattern = this.learningPatterns.get(userId) || {};
      const conversationHistory = this.conversationHistory.get(userId) || [];
      const emotionalState = this.getUserEmotionalState(userId);
      
      return {
        personality: personality?.meta?.preferences || {},
        learningPattern,
        conversationCount: conversationHistory.length,
        emotionalState,
        personalityMode: this.personalityModes.get(userId) || 'balanced',
        adaptationLevel: this.calculateAdaptationLevel(userId),
        emotionalIntelligence: this.calculateEmotionalIntelligence(userId),
        communicationStyle: this.determineCommunicationStyle(userId)
      };
    } catch (error) {
      console.error('Error getting personality insights:', error);
      return null;
    }
  }

  calculateAdaptationLevel(userId) {
    const learningPattern = this.learningPatterns.get(userId) || {};
    const interactions = learningPattern.interactions || 0;
    
    if (interactions > 100) return 'expert';
    if (interactions > 50) return 'advanced';
    if (interactions > 20) return 'intermediate';
    if (interactions > 5) return 'beginner';
    return 'new';
  }

  calculateEmotionalIntelligence(userId) {
    const conversationHistory = this.conversationHistory.get(userId) || [];
    const emotionalInteractions = conversationHistory.filter(entry => 
      entry.emotionData && entry.emotionData.confidence > 0.6
    ).length;
    
    const totalInteractions = conversationHistory.length;
    if (totalInteractions === 0) return 0;
    
    return Math.min(emotionalInteractions / totalInteractions, 1.0);
  }

  determineCommunicationStyle(userId) {
    const personality = this.userPreferences.get(userId) || {};
    const learningPattern = this.learningPatterns.get(userId) || {};
    
    const style = {
      formality: personality.formality || 'balanced',
      humor: personality.humor || 0.5,
      directness: personality.directness || 0.5,
      empathy: personality.empathy || 0.7,
      enthusiasm: personality.enthusiasm || 0.6,
      technical: personality.technical || 'adaptive'
    };
    
    return style;
  }

  async getAdvancedStats() {
    try {
      const brainStats = await this.aiBrain.getAIStats();
      const memoryStats = this.memoryService.getMemoryStats();
      const knowledgeStats = this.knowledgeBase.getKnowledgeStats();
      const dialogueStats = this.dialogueManager.getDialogueStats();
      
      return {
        ...this.stats,
        brain: brainStats,
        memory: memoryStats,
        knowledge: knowledgeStats,
        dialogue: dialogueStats,
        personalityTraits: this.personalityTraits.size,
        responseTemplates: this.responseTemplates.size,
        activeUsers: this.conversationHistory.size,
        learningPatterns: this.learningPatterns.size,
        cacheSize: this.cache.size,
        successRate: this.stats.totalRequests > 0 ? 
          (this.stats.successfulRequests / this.stats.totalRequests) * 100 : 0,
        emotionalIntelligenceRate: this.stats.totalRequests > 0 ?
          (this.stats.emotionalIntelligence / this.stats.totalRequests) * 100 : 0,
        contextAwarenessRate: this.stats.totalRequests > 0 ?
          (this.stats.contextAwareResponses / this.stats.totalRequests) * 100 : 0
      };
    } catch (error) {
      console.error('Error getting advanced stats:', error);
      return this.stats;
    }
  }

  clearAllData() {
    this.cache.clear();
    this.personalityModes.clear();
    this.conversationHistory.clear();
    this.userPreferences.clear();
    this.learningPatterns.clear();
    this.aiBrain.clearCache();
    this.memoryService.clearAllMemory();
    this.knowledgeBase.clearKnowledgeCache();
    this.dialogueManager.clearAllDialogues();
  }

  async exportPersonalityData(userId) {
    try {
      const personality = await this.aiBrain.repository.getPersonality(userId);
      const conversationHistory = this.conversationHistory.get(userId) || [];
      const learningPattern = this.learningPatterns.get(userId) || {};
      const preferences = this.userPreferences.get(userId) || {};
      
      return {
        userId,
        personality,
        conversationHistory: conversationHistory.slice(-50),
        learningPattern,
        preferences,
        exportDate: new Date(),
        version: '2.0.0'
      };
    } catch (error) {
      console.error('Error exporting personality data:', error);
      return null;
    }
  }
}