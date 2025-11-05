import AIRepository from '../../database/repositories/aiRepository.mjs';
import PatternMatcher from '../../helpers/PatternMatcher.mjs';
import AITranslator from './aiTranslator.mjs';
import AIKnowledgeExpander from './aiKnowledgeExpander.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class AutoRunner {
  constructor(client) {
    this.client = client;
    this.repository = new AIRepository(client);
    this.patternMatcher = new PatternMatcher();
    this.translator = new AITranslator(client);
    this.knowledgeExpander = new AIKnowledgeExpander(client);
    this.cache = new Map();
    this.executionHistory = new Map();
  }

  async executeCommand(commandName, message, commandHandler) {
    try {
      const command = commandHandler.prefixCommands.get(commandName);
      if (!command) return null;
      let args = this.extractArgs(message.content, commandName);
      const lowerContent = message.content.toLowerCase();
      if (lowerContent.includes('tohka run ') || lowerContent.startsWith('run ')) {
        args = args.filter(arg => arg !== 'run');
      }
      const startTime = Date.now();
      const result = await command.execute(message, args, commandHandler.client);
      const executionTime = Date.now() - startTime;
      
      await this.trackExecution(commandName, message.author.id, true, executionTime);
      await this.repository.saveLearningData(message.author.id, commandName, message.content, true, 0.9);
      
      return {
        type: 'command',
        command: commandName,
        result: result,
        executionTime: executionTime,
        success: true
      };
    } catch (error) {
      console.error('Error executing command:', error);
      await this.trackExecution(commandName, message.author.id, false, 0);
      
      return {
        type: 'command',
        command: commandName,
        error: error.message,
        success: false
      };
    }
  }

  async findBestCommand(text, commands, userId) {
    let bestMatch = null;
    let bestScore = 0;
    const extractedCommand = this.extractCommandFromText(text);
    if (extractedCommand && commands.has(extractedCommand)) {
      return { command: extractedCommand, confidence: 0.95, source: 'direct_extraction' };
    }
    
    const shortcut = this.patternMatcher.findCommandShortcut(text);
    if (shortcut && commands.has(shortcut)) {
      return { command: shortcut, confidence: 0.95, source: 'shortcut' };
    }
    
    const userHistory = await this.getUserHistory(userId);
    const suggestions = await this.getPredictiveCommands(userId, userHistory);
    
    for (const [name, cmd] of commands) {
      const keywords = await this.repository.getCommandKeywords(name);
      if (!keywords) continue;
      
      let score = this.patternMatcher.calculateMatchScore(text, keywords);
      
      if (suggestions.includes(name)) {
        score += 0.2;
      }
      
      if (userHistory.commands?.includes(name)) {
        score += 0.1;
      }
      
      if (score > bestScore && score > aiConfig.ai.intents.confidenceThreshold) {
        bestScore = score;
        bestMatch = { 
          command: name, 
          confidence: score, 
          source: 'pattern_match',
          keywords: keywords
        };
      }
    }
    
    return bestMatch;
  }

  async getPredictiveCommands(userId, context) {
    const patterns = await this.analyzeUserPatterns(userId);
    const timeBased = this.patternMatcher.getTimeBasedSuggestions();
    const contextBased = this.patternMatcher.getContextBasedSuggestions(context);
    
    const allSuggestions = [
      ...patterns.frequent,
      ...timeBased,
      ...contextBased
    ];
    
    return this.patternMatcher.rankSuggestions(allSuggestions);
  }

  async analyzeUserPatterns(userId) {
    const cacheKey = `patterns:${userId}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    
    const history = await this.repository.getLearningData(userId, 100);
    const patterns = this.patternMatcher.findUsagePatterns(history);
    
    const frequent = Object.entries(patterns.commandFrequency)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([command]) => command);
    
    const result = {
      frequent,
      timeBased: patterns.timeBased,
      preferences: patterns.userPreferences
    };
    
    this.cache.set(cacheKey, result);
    setTimeout(() => this.cache.delete(cacheKey), 300000);
    
    return result;
  }

  async getUserHistory(userId) {
    const cacheKey = `history:${userId}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    
    const conversations = await this.repository.getConversationHistory(userId, 10);
    const learning = await this.repository.getLearningData(userId, 20);
    
    const history = {
      recentCommands: learning.map(l => l.meta?.commandName).filter(Boolean),
      conversationTopic: this.patternMatcher.extractTopic(conversations),
      mood: this.patternMatcher.detectMood(conversations[0]?.meta?.input || ''),
      commands: [...new Set(learning.map(l => l.meta?.commandName).filter(Boolean))]
    };
    
    this.cache.set(cacheKey, history);
    setTimeout(() => this.cache.delete(cacheKey), 180000);
    
    return history;
  }

  async trackExecution(commandName, userId, success, executionTime) {
    const key = `${userId}:${commandName}`;
    const history = this.executionHistory.get(key) || {
      totalExecutions: 0,
      successfulExecutions: 0,
      totalTime: 0,
      lastExecuted: null
    };
    
    history.totalExecutions++;
    if (success) history.successfulExecutions++;
    history.totalTime += executionTime;
    history.lastExecuted = new Date();
    
    this.executionHistory.set(key, history);
    
    if (history.totalExecutions % 10 === 0) {
      await this.repository.saveLearningData(userId, commandName, 
        `execution_tracking:${history.totalExecutions}`, 
        success, 
        history.successfulExecutions / history.totalExecutions
      );
    }
  }

  async collectFeedback(userId, command, wasHelpful) {
    await this.repository.saveLearningData(userId, command, 
      `feedback:${wasHelpful}`, 
      wasHelpful, 
      wasHelpful ? 1.0 : 0.0
    );
    
    const patterns = await this.analyzeUserPatterns(userId);
    patterns.feedback = patterns.feedback || {};
    patterns.feedback[command] = (patterns.feedback[command] || 0) + (wasHelpful ? 1 : -1);
  }

  async getExecutionStats(commandName, userId) {
    const key = `${userId}:${commandName}`;
    const history = this.executionHistory.get(key);
    
    if (!history) return null;
    
    return {
      totalExecutions: history.totalExecutions,
      successRate: history.successfulExecutions / history.totalExecutions,
      averageTime: history.totalTime / history.totalExecutions,
      lastExecuted: history.lastExecuted
    };
  }

  async getTopCommands(userId, limit = 10) {
    const patterns = await this.analyzeUserPatterns(userId);
    return patterns.frequent.slice(0, limit);
  }

  async getCommandSuggestions(userId, context) {
    const history = await this.getUserHistory(userId);
    const suggestions = await this.getPredictiveCommands(userId, history);
    
    return {
      basedOnHistory: history.recentCommands.slice(0, 3),
      basedOnTime: this.patternMatcher.getTimeBasedSuggestions().slice(0, 3),
      basedOnContext: this.patternMatcher.getContextBasedSuggestions(context).slice(0, 3),
      personalized: suggestions.slice(0, 5)
    };
  }

  extractArgs(content, commandName) {
    const text = content.toLowerCase();
    const command = commandName.toLowerCase();
    
    if (text.startsWith('tohka ')) {
      return text.replace('tohka ', '').split(/\s+/).filter(arg => arg.length > 0);
    }
    
    const mention = this.client.user ? `<@${this.client.user.id}>` : '';
    const mentionLower = mention.toLowerCase();
    if (text.includes(mentionLower)) {
      const cleaned = text.replace(mentionLower, '').trim();
      return cleaned.split(/\s+/).filter(arg => arg.length > 0);
    }
    
    return text.split(/\s+/).filter(arg => arg.length > 0);
  }

  extractCommandFromText(text) {
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('tohka run ')) {
      const parts = lowerText.split('tohka run ')[1];
      if (parts) {
        return parts.split(/\s+/)[0]; 
      }
    }
    if (lowerText.startsWith('run ')) {
      return lowerText.split('run ')[1].split(/\s+/)[0];
    }
    const commandWords = ['execute', 'use', 'call', 'show', 'get', 'find', 'check'];
    for (const word of commandWords) {
      if (lowerText.includes(`${word} `)) {
        const parts = lowerText.split(`${word} `)[1];
        if (parts) {
          return parts.split(/\s+/)[0];
        }
      }
    }
    return lowerText.split(/\s+/)[0];
  }

  clearCache() {
    this.cache.clear();
    this.executionHistory.clear();
  }

  getCacheStats() {
    return {
      cacheSize: this.cache.size,
      executionHistorySize: this.executionHistory.size,
      memoryUsage: process.memoryUsage().heapUsed,
      knowledgeExpander: this.knowledgeExpander.getCacheStats()
    };
  }

  async getCommandKnowledge(commandName, commandHandler) {
    try {
      return await this.knowledgeExpander.expandCommandKnowledge(commandName, commandHandler);
    } catch (error) {
      console.error('Error getting command knowledge:', error);
      return null;
    }
  }

  async getCommandExamples(commandName, commandHandler) {
    try {
      return await this.knowledgeExpander.getCommandExamples(commandName, commandHandler);
    } catch (error) {
      console.error('Error getting command examples:', error);
      return [];
    }
  }

  async getCommandCooldowns(commandName) {
    try {
      return await this.knowledgeExpander.getCommandCooldowns(commandName);
    } catch (error) {
      console.error('Error getting command cooldowns:', error);
      return null;
    }
  }

  async getAllCommandsKnowledge(commandHandler) {
    try {
      return await this.knowledgeExpander.getAllCommandsKnowledge(commandHandler);
    } catch (error) {
      console.error('Error getting all commands knowledge:', error);
      return new Map();
    }
  }

  async searchCommands(query, commandHandler) {
    try {
      return await this.knowledgeExpander.searchCommands(query, commandHandler);
    } catch (error) {
      console.error('Error searching commands:', error);
      return [];
    }
  }

  async getCommandFileInfo(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      return knowledge?.files || null;
    } catch (error) {
      console.error('Error getting command file info:', error);
      return null;
    }
  }

  async getCommandPermissions(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      return knowledge?.permissions || null;
    } catch (error) {
      console.error('Error getting command permissions:', error);
      return null;
    }
  }

  async getCommandMetadata(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      return knowledge?.metadata || null;
    } catch (error) {
      console.error('Error getting command metadata:', error);
      return null;
    }
  }

  async getCommandAdvancedInfo(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      return knowledge?.advanced || null;
    } catch (error) {
      console.error('Error getting command advanced info:', error);
      return null;
    }
  }

  async getCommandUsage(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      if (!knowledge) return null;

      const prefix = this.client?.config?.bot?.prefix || '-';
      const basicUsage = `${prefix}${commandName}`;
      const withArgs = knowledge.advanced.args ? 
        `${basicUsage} ${knowledge.advanced.expectedArgs || '<args>'}` : 
        basicUsage;

      return {
        basic: basicUsage,
        withArgs: withArgs,
        examples: knowledge.basic.examples || [],
        usage: knowledge.advanced.usage || '',
        expectedArgs: knowledge.advanced.expectedArgs || '',
        minArgs: knowledge.advanced.minArgs || 0,
        maxArgs: knowledge.advanced.maxArgs || 0
      };
    } catch (error) {
      console.error('Error getting command usage:', error);
      return null;
    }
  }

  async getCommandHelp(commandName, commandHandler) {
    try {
      const knowledge = await this.getCommandKnowledge(commandName, commandHandler);
      if (!knowledge) return null;

      const usage = await this.getCommandUsage(commandName, commandHandler);
      const cooldowns = await this.getCommandCooldowns(commandName);
      const permissions = await this.getCommandPermissions(commandName, commandHandler);
      const examples = await this.getCommandExamples(commandName, commandHandler);

      return {
        name: commandName,
        description: knowledge.basic.description,
        category: knowledge.basic.category,
        aliases: knowledge.basic.aliases,
        usage: usage,
        cooldowns: cooldowns,
        permissions: permissions,
        examples: examples,
        advanced: knowledge.advanced,
        metadata: knowledge.metadata,
        files: knowledge.files
      };
    } catch (error) {
      console.error('Error getting command help:', error);
      return null;
    }
  }
}
