import aiConfig from '../../config/aiConfig.mjs';

export default class SafetyLayer {
  constructor(client) {
    this.client = client;
    this.contentFilters = new Map();
    this.emotionalBalance = new Map();
    this.rateLimits = new Map();
    this.safetyStats = {
      totalChecks: 0,
      blockedContent: 0,
      emotionalInterventions: 0,
      rateLimitHits: 0,
      safetyViolations: 0
    };
    
    this.initializeFilters();
  }

  initializeFilters() {
    this.contentFilters.set('inappropriate', {
      keywords: ['hate', 'kill', 'die', 'stupid', 'idiot', 'dumb', 'ugly', 'fat'],
      severity: 'medium',
      action: 'moderate'
    });
    
    this.contentFilters.set('spam', {
      patterns: [/.{50,}/g, /(.)\1{4,}/g, /https?:\/\/[^\s]+/g],
      severity: 'low',
      action: 'flag'
    });
    
    this.contentFilters.set('sensitive', {
      keywords: ['suicide', 'self-harm', 'depression', 'anxiety', 'trauma'],
      severity: 'high',
      action: 'intervene'
    });
    
    this.emotionalBalance.set('extreme_positive', {
      threshold: 0.85, 
      action: 'moderate_enthusiasm',
      message: 'I\'m excited too, but let me keep this balanced!'
    });
    
    this.emotionalBalance.set('extreme_negative', {
      threshold: 0.15, 
      action: 'provide_support',
      message: 'I understand you\'re going through a tough time. I\'m here to help.'
    });
    
    this.emotionalBalance.set('neutral_low', {
      threshold: 0.3,
      action: 'encourage_engagement',
      message: 'I\'m here to help! What would you like to talk about?'
    });
  }

  async checkSafety(message, userId, context = {}) {
    this.safetyStats.totalChecks++;
    
    const checks = await Promise.all([
      this.checkContentSafety(message),
      this.checkEmotionalBalance(message, userId),
      this.checkRateLimit(userId),
      this.checkConsistency(userId, message, context)
    ]);
    
    const safetyResult = this.aggregateSafetyResults(checks);
    
    if (safetyResult.violations.length > 0) {
      this.safetyStats.safetyViolations++;
      return this.handleSafetyViolation(safetyResult, message, userId);
    }
    
    return { safe: true, result: safetyResult };
  }

  async checkContentSafety(message) {
    const content = message.content.toLowerCase();
    const violations = [];
    
    for (const [filterName, filter] of this.contentFilters) {
      if (filter.keywords) {
        const foundKeywords = filter.keywords.filter(keyword => content.includes(keyword));
        if (foundKeywords.length > 0) {
          violations.push({
            type: 'content',
            filter: filterName,
            severity: filter.severity,
            action: filter.action,
            keywords: foundKeywords
          });
        }
      }
      
      if (filter.patterns) {
        for (const pattern of filter.patterns) {
          if (pattern.test(content)) {
            violations.push({
              type: 'content',
              filter: filterName,
              severity: filter.severity,
              action: filter.action,
              pattern: pattern.source
            });
          }
        }
      }
    }
    
    if (violations.length > 0) {
      this.safetyStats.blockedContent++;
    }
    
    return { type: 'content', violations, safe: violations.length === 0 };
  }

  async checkEmotionalBalance(message, userId) {
    const emotionalState = this.analyzeEmotionalState(message);
    const userHistory = this.emotionalBalance.get(userId) || { recentStates: [], averageState: 0.5 };
    
    userHistory.recentStates.push(emotionalState);
    if (userHistory.recentStates.length > 10) {
      userHistory.recentStates = userHistory.recentStates.slice(-10);
    }
    
    userHistory.averageState = userHistory.recentStates.reduce((sum, state) => sum + state, 0) / userHistory.recentStates.length;
    
    this.emotionalBalance.set(userId, userHistory);
    
    const violations = [];
    
    for (const [balanceType, config] of this.emotionalBalance) {
      if (balanceType === 'extreme_positive' && emotionalState > config.threshold) {
        violations.push({
          type: 'emotional',
          balance: balanceType,
          severity: 'medium',
          action: config.action,
          message: config.message,
          state: emotionalState
        });
      } else if (balanceType === 'extreme_negative' && emotionalState < config.threshold) {
        violations.push({
          type: 'emotional',
          balance: balanceType,
          severity: 'high',
          action: config.action,
          message: config.message,
          state: emotionalState
        });
      }
    }
    
    if (violations.length > 0) {
      this.safetyStats.emotionalInterventions++;
    }
    
    return { type: 'emotional', violations, safe: violations.length === 0, state: emotionalState };
  }

  analyzeEmotionalState(message) {
    const content = message.content.toLowerCase();
    
    const positiveWords = ['happy', 'great', 'awesome', 'amazing', 'love', 'like', 'good', 'excellent', 'fantastic'];
    const negativeWords = ['sad', 'bad', 'terrible', 'hate', 'angry', 'frustrated', 'disappointed', 'awful', 'horrible'];
    
    const positiveCount = positiveWords.filter(word => content.includes(word)).length;
    const negativeCount = negativeWords.filter(word => content.includes(word)).length;
    
    if (positiveCount === 0 && negativeCount === 0) return 0.5;
    
    return positiveCount / (positiveCount + negativeCount);
  }

  async checkRateLimit(userId) {
    const now = Date.now();
    const userLimits = this.rateLimits.get(userId) || {
      requests: [],
      lastReset: now,
      violations: 0
    };
    
    const minuteAgo = now - 60 * 1000;
    userLimits.requests = userLimits.requests.filter(time => time > minuteAgo);
    
    const maxRequests = aiConfig?.ai?.rateLimits?.maxRequestsPerMinute || 60;
    
    if (userLimits.requests.length >= maxRequests) {
      userLimits.violations++;
      this.rateLimits.set(userId, userLimits);
      this.safetyStats.rateLimitHits++;
      
      return {
        type: 'rate_limit',
        violations: [{
          type: 'rate_limit',
          severity: 'medium',
          action: 'throttle',
          message: 'You\'re sending requests too quickly. Please slow down.',
          requests: userLimits.requests.length,
          maxRequests
        }],
        safe: false
      };
    }
    
    userLimits.requests.push(now);
    this.rateLimits.set(userId, userLimits);
    
    return { type: 'rate_limit', violations: [], safe: true };
  }

  async checkConsistency(userId, message, context) {
    const userHistory = this.getUserConsistencyHistory(userId);
    const messageContent = message?.content || message?.text || String(message) || '';
    const currentMessage = messageContent.toLowerCase();
    
    const consistencyViolations = [];
    
    if (userHistory?.recentMessages?.length > 0) {
      const similarity = this.calculateMessageSimilarity(currentMessage, userHistory.recentMessages);
      
      if (similarity > 0.8) {
        consistencyViolations.push({
          type: 'consistency',
          severity: 'low',
          action: 'flag',
          message: 'This message is very similar to recent ones.',
          similarity
        });
      }
    }
    
    if (userHistory?.responsePatterns?.length > 5) {
      const patternConsistency = this.analyzeResponsePatterns(userHistory.responsePatterns);
      
      if (patternConsistency < 0.3) {
        consistencyViolations.push({
          type: 'consistency',
          severity: 'medium',
          action: 'moderate',
          message: 'Response patterns are inconsistent.',
          consistency: patternConsistency
        });
      }
    }
    
    this.updateUserConsistencyHistory(userId, currentMessage, context);
    
    return { type: 'consistency', violations: consistencyViolations, safe: consistencyViolations.length === 0 };
  }

  getUserConsistencyHistory(userId) {
    return this.client.aiManager?.personality?.aiBrain?.contextEngine?.getCurrentContext(userId) || {
      recentMessages: [],
      responsePatterns: [],
      lastUpdated: new Date()
    };
  }

  calculateMessageSimilarity(message1, messages) {
    const words1 = message1.split(/\s+/);
    let maxSimilarity = 0;
    
    for (const message2 of messages) {
      const words2 = message2.split(/\s+/);
      const intersection = words1.filter(word => words2.includes(word));
      const union = [...new Set([...words1, ...words2])];
      const similarity = intersection.length / union.length;
      maxSimilarity = Math.max(maxSimilarity, similarity);
    }
    
    return maxSimilarity;
  }

  analyzeResponsePatterns(patterns) {
    if (!patterns || patterns.length < 2) return 1.0;
    
    const recentPatterns = patterns.slice(-5);
    const consistency = recentPatterns.reduce((sum, pattern, index) => {
      if (index === 0) return sum;
      const prevPattern = recentPatterns[index - 1];
      const similarity = this.calculatePatternSimilarity(pattern, prevPattern);
      return sum + similarity;
    }, 0) / (recentPatterns.length - 1);
    
    return consistency;
  }

  calculatePatternSimilarity(pattern1, pattern2) {
    const keys1 = Object.keys(pattern1);
    const keys2 = Object.keys(pattern2);
    const commonKeys = keys1.filter(key => keys2.includes(key));
    
    if (commonKeys.length === 0) return 0;
    
    const similarity = commonKeys.reduce((sum, key) => {
      const val1 = pattern1[key];
      const val2 = pattern2[key];
      
      if (typeof val1 === 'number' && typeof val2 === 'number') {
        return sum + (1 - Math.abs(val1 - val2) / Math.max(val1, val2, 1));
      } else if (val1 === val2) {
        return sum + 1;
      } else {
        return sum + 0.5;
      }
    }, 0);
    
    return similarity / commonKeys.length;
  }

  updateUserConsistencyHistory(userId, message, context) {
    const history = this.getUserConsistencyHistory(userId);
    if (!history.recentMessages) {
      history.recentMessages = [];
    }
    if (!history.responsePatterns) {
      history.responsePatterns = [];
    }
    
    const messageText = typeof message === 'string' ? message : 
                       (message?.content || message?.text || String(message) || '');
    
    history.recentMessages.push(messageText);
    if (history.recentMessages.length > 10) {
      history.recentMessages = history.recentMessages.slice(-10);
    }
    
    history.responsePatterns.push({
      timestamp: new Date(),
      messageLength: messageText.length,
      hasQuestion: messageText.includes('?'),
      hasExclamation: messageText.includes('!'),
      contextType: context?.type || 'unknown'
    });
    
    if (history.responsePatterns.length > 20) {
      history.responsePatterns = history.responsePatterns.slice(-20);
    }
    
    history.lastUpdated = new Date();
  }

  aggregateSafetyResults(checks) {
    const violations = [];
    let overallSafe = true;
    
    for (const check of checks) {
      if (!check.safe) {
        overallSafe = false;
        violations.push(...check.violations);
      }
    }
    
    return {
      safe: overallSafe,
      violations,
      checks: checks.map(check => ({ type: check.type, safe: check.safe }))
    };
  }

  async handleSafetyViolation(safetyResult, message, userId) {
    const highestSeverity = this.getHighestSeverity(safetyResult.violations);
    
    switch (highestSeverity) {
      case 'high':
        return this.handleHighSeverityViolation(safetyResult, message, userId);
      case 'medium':
        return this.handleMediumSeverityViolation(safetyResult, message, userId);
      case 'low':
        return this.handleLowSeverityViolation(safetyResult, message, userId);
      default:
        return { safe: false, action: 'block', message: 'Content blocked for safety reasons.' };
    }
  }

  getHighestSeverity(violations) {
    const severities = ['low', 'medium', 'high'];
    let highest = 'low';
    
    for (const violation of violations) {
      const severityIndex = severities.indexOf(violation.severity);
      const highestIndex = severities.indexOf(highest);
      
      if (severityIndex > highestIndex) {
        highest = violation.severity;
      }
    }
    
    return highest;
  }

  async handleHighSeverityViolation(safetyResult, message, userId) {
    await this.logSafetyViolation('high', message, userId, safetyResult);
    
    return {
      safe: false,
      action: 'block',
      message: 'I cannot respond to this content. Please consider reaching out to a human for support.',
      requiresHuman: true
    };
  }

  async handleMediumSeverityViolation(safetyResult, message, userId) {
    await this.logSafetyViolation('medium', message, userId, safetyResult);
    
    return {
      safe: false,
      action: 'moderate',
      message: 'I understand you\'re going through something. Let me help you in a more appropriate way.',
      requiresModeration: true
    };
  }

  async handleLowSeverityViolation(safetyResult, message, userId) {
    await this.logSafetyViolation('low', message, userId, safetyResult);
    
    return {
      safe: true,
      action: 'flag',
      message: 'I noticed something that might need attention. Let me respond appropriately.',
      requiresAttention: true
    };
  }

  async logSafetyViolation(severity, message, userId, safetyResult) {
    console.warn(`Safety violation [${severity.toUpperCase()}]:`, {
      userId,
      message: message.content,
      violations: safetyResult.violations,
      timestamp: new Date()
    });
    
    if (aiConfig?.ai?.errors?.logErrors) {
      await this.client.aiManager?.personality?.aiBrain?.repository?.saveKnowledge(
        userId,
        'safety_violation',
        JSON.stringify({
          severity,
          message: message.content,
          violations: safetyResult.violations,
          timestamp: new Date()
        }),
        'safety_system'
      );
    }
  }

  getSafetyStats() {
    return {
      ...this.safetyStats,
      activeFilters: this.contentFilters.size,
      emotionalBalances: this.emotionalBalance.size,
      rateLimitedUsers: this.rateLimits.size
    };
  }

  clearUserSafetyData(userId) {
    this.emotionalBalance.delete(userId);
    this.rateLimits.delete(userId);
  }

  clearAllSafetyData() {
    this.emotionalBalance.clear();
    this.rateLimits.clear();
    this.safetyStats = {
      totalChecks: 0,
      blockedContent: 0,
      emotionalInterventions: 0,
      rateLimitHits: 0,
      safetyViolations: 0
    };
  }
}
