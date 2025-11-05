import aiConfig from '../config/aiConfig.mjs';

export default class PatternMatcher {
  constructor() {
    this.patterns = {
      help: aiConfig.ai.intents.helpWords,
      command: aiConfig.ai.intents.commandWords,
      question: aiConfig.ai.intents.questionWords,
      greeting: aiConfig.ai.intents.greetingWords,
      system: ['status', 'info', 'system', 'bot info', 'uptime', 'ping']
    };
    
    this.shortcuts = {
      'server': 'serverinfo',
      'users': 'topmembers',
      'roles': 'serverroles',
      'bots': 'serverbots',
      'ping': 'ping',
      'help': 'help',
      'info': 'botinfo',
      'avatar': 'avatar',
      'user': 'userinfo'
    };
  }

  analyzeIntent(text) {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('darija') && (lowerText.includes('understand') || lowerText.includes('speak') || lowerText.includes('know'))) {
      return { 
        type: 'conversation', 
        confidence: 0.9,
        text 
      };
    }
    
    for (const [type, words] of Object.entries(this.patterns)) {
      if (words.some(word => text.includes(word))) {
        return { 
          type, 
          confidence: this.calculateConfidence(type, text),
          text 
        };
      }
    }
    
    return { type: 'conversation', confidence: 0.5, text };
  }

  calculateConfidence(type, text) {
    const typeConfidence = {
      'help': 0.9,
      'command': 0.8,
      'question': 0.7,
      'greeting': 0.6,
      'system': 0.8
    };
    
    const baseConfidence = typeConfidence[type] || 0.5;
    const wordMatches = this.patterns[type].filter(word => text.includes(word)).length;
    const boost = Math.min(wordMatches * 0.1, 0.2);
    
    return Math.min(baseConfidence + boost, 1.0);
  }

  findCommandShortcut(text) {
    const words = text.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (this.shortcuts[word]) {
        return this.shortcuts[word];
      }
    }
    return null;
  }

  extractKeywords(text, minLength = 3) {
    return text.toLowerCase()
      .split(/\s+/)
      .filter(word => word.length >= minLength)
      .filter(word => !['the', 'and', 'or', 'but', 'for', 'with', 'from', 'this', 'that'].includes(word));
  }

  calculateMatchScore(text, keywords) {
    const words = text.toLowerCase().split(/\s+/);
    let matches = 0;
    
    for (const word of words) {
      if (keywords.some(keyword => keyword.includes(word) || word.includes(keyword))) {
        matches++;
      }
    }
    
    return matches / words.length;
  }

  detectMood(text) {
    const positiveWords = ['good', 'great', 'awesome', 'amazing', 'love', 'like', 'thanks', 'thank you'];
    const negativeWords = ['bad', 'terrible', 'hate', 'angry', 'frustrated', 'annoyed', 'sad'];
    
    const positiveCount = positiveWords.filter(word => text.includes(word)).length;
    const negativeCount = negativeWords.filter(word => text.includes(word)).length;
    
    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  extractTopic(history) {
    if (!history || history.length === 0) return null;
    
    const recentMessages = history.slice(-3).map(h => h.meta?.input || '');
    const allText = recentMessages.join(' ').toLowerCase();
    
    const topics = {
      'server': ['server', 'guild', 'members', 'channels', 'roles'],
      'user': ['user', 'member', 'avatar', 'profile', 'status'],
      'moderation': ['ban', 'kick', 'mute', 'warn', 'moderate'],
      'fun': ['fun', 'game', 'joke', 'meme', 'entertainment']
    };
    
    for (const [topic, keywords] of Object.entries(topics)) {
      if (keywords.some(keyword => allText.includes(keyword))) {
        return topic;
      }
    }
    
    return 'general';
  }

  findUsagePatterns(history) {
    const patterns = {
      timeBased: {},
      commandFrequency: {},
      userPreferences: {}
    };
    
    history.forEach(entry => {
      const hour = new Date(entry.createdAt).getHours();
      const command = entry.meta?.commandName;
      
      if (command) {
        patterns.timeBased[hour] = (patterns.timeBased[hour] || 0) + 1;
        patterns.commandFrequency[command] = (patterns.commandFrequency[command] || 0) + 1;
      }
    });
    
    return patterns;
  }

  getTimeBasedSuggestions() {
    const hour = new Date().getHours();
    const suggestions = {
      morning: ['serverinfo', 'topmembers', 'ping'],
      afternoon: ['help', 'botinfo', 'userinfo'],
      evening: ['serverroles', 'serverbots', 'avatar'],
      night: ['help', 'ping']
    };
    
    if (hour >= 6 && hour < 12) return suggestions.morning;
    if (hour >= 12 && hour < 18) return suggestions.afternoon;
    if (hour >= 18 && hour < 22) return suggestions.evening;
    return suggestions.night;
  }

  getContextBasedSuggestions(context) {
    const suggestions = {
      'server': ['serverinfo', 'serverroles', 'serverbots', 'serverfeatures'],
      'user': ['userinfo', 'avatar', 'userstatus', 'userdevice'],
      'moderation': ['sadmins', 'stealrole', 'webhookinfo'],
      'fun': ['ping', 'botinfo', 'help']
    };
    
    return suggestions[context.topic] || suggestions['fun'];
  }

  rankSuggestions(suggestions) {
    const frequency = {};
    suggestions.forEach(suggestion => {
      frequency[suggestion] = (frequency[suggestion] || 0) + 1;
    });
    
    return Object.entries(frequency)
      .sort(([,a], [,b]) => b - a)
      .map(([command]) => command)
      .slice(0, 5);
  }
}