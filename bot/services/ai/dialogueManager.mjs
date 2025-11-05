import PatternMatcher from '../../helpers/PatternMatcher.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class DialogueManager {
  constructor(client) {
    this.client = client;
    this.patternMatcher = new PatternMatcher();
    this.conversationStates = new Map();
    this.interruptionHandlers = new Map();
    this.followUpHandlers = new Map();
    this.topicTransitions = new Map();
    this.maxConversationDepth = aiConfig?.ai?.memory?.maxConversationDepth || 10;
  }

  async manageDialogue(userId, message, intent, context, aiBrain = null) {
    const currentState = this.getConversationState(userId);
    const dialogueContext = await this.analyzeDialogueContext(userId, message, intent, context);
    const conversationHistory = await this.getConversationHistory(userId);
    let response;
    if (aiBrain) {
      response = await aiBrain.processMessage(message, null, context, conversationHistory);
    } else {
      const dialogueDecision = await this.makeDialogueDecision(currentState, dialogueContext);
      response = await this.generateDialogueResponse(dialogueDecision, dialogueContext);
    }
    
    this.updateConversationState(userId, dialogueContext, { shouldContinue: true });
    
    return {
      response,
      dialogueDecision: { shouldContinue: true, nextAction: 'continue' },
      conversationState: this.getConversationState(userId),
      shouldContinue: true,
      nextAction: 'continue',
      conversationHistory: conversationHistory.slice(-3) 
    };
  }

  getConversationState(userId) {
    return this.conversationStates.get(userId) || {
      stage: 'greeting',
      depth: 0,
      currentTopic: null,
      lastIntent: null,
      interruptionCount: 0,
      followUpCount: 0,
      topicHistory: [],
      flowPattern: 'linear',
      userEngagement: 0.5,
      lastActivity: new Date()
    };
  }

  async getConversationHistory(userId, limit = 10) {
    try {
      if (this.client?.dataManager?.aiRepository) {
        return await this.client.dataManager.aiRepository.getConversationHistory(userId, limit);
      }
      
      const state = this.getConversationState(userId);
      return state.topicHistory.slice(-limit).map(topic => ({
        content: topic.message || '',
        response: topic.response || '',
        timestamp: topic.timestamp || new Date(),
        meta: { conversationType: 'dialogue' }
      }));
    } catch (error) {
      console.warn('Failed to get conversation history:', error.message);
      return [];
    }
  }

  async analyzeDialogueContext(userId, message, intent, context) {
    const currentState = this.getConversationState(userId);
    const messageText = message.content.toLowerCase();
    
    return {
      userId,
      message,
      intent,
      context,
      currentState,
      isInterruption: this.detectInterruption(messageText, currentState),
      isFollowUp: this.detectFollowUp(messageText, currentState),
      topicShift: this.detectTopicShift(messageText, currentState),
      engagementLevel: this.calculateEngagementLevel(message, currentState),
      conversationFlow: this.analyzeConversationFlow(currentState, intent),
      urgency: this.assessUrgency(messageText, intent),
      complexity: this.assessComplexity(messageText, intent)
    };
  }

  detectInterruption(messageText, currentState) {
    const interruptionPatterns = [
      'btw', 'by the way', 'actually', 'wait', 'hold on', 'quick question',
      'oh', 'hey', 'sorry', 'excuse me', 'interrupting', 'real quick'
    ];
    
    const hasInterruption = interruptionPatterns.some(pattern => 
      messageText.includes(pattern)
    );
    
    if (hasInterruption) {
      currentState.interruptionCount++;
    }
    
    return hasInterruption;
  }

  detectFollowUp(messageText, currentState) {
    const followUpPatterns = [
      'tell me more', 'why', 'how', 'what about', 'can you explain',
      'elaborate', 'go on', 'continue', 'and then', 'what else',
      'more details', 'expand on', 'clarify', 'what do you mean'
    ];
    
    const hasFollowUp = followUpPatterns.some(pattern => 
      messageText.includes(pattern)
    );
    
    if (hasFollowUp) {
      currentState.followUpCount++;
    }
    
    return hasFollowUp;
  }

  detectTopicShift(messageText, currentState) {
    if (!currentState.currentTopic) return { type: 'new', confidence: 1.0 };
    
    const currentTopics = this.patternMatcher.extractKeywords(messageText);
    const previousTopics = currentState.topicHistory.slice(-3).flat();
    
    const overlap = currentTopics.filter(topic => previousTopics.includes(topic)).length;
    const similarity = overlap / Math.max(currentTopics.length, previousTopics.length, 1);
    
    if (similarity > 0.6) {
      return { type: 'continuing', confidence: similarity };
    } else if (similarity > 0.2) {
      return { type: 'shifting', confidence: 1 - similarity };
    } else {
      return { type: 'new', confidence: 1 - similarity };
    }
  }

  calculateEngagementLevel(message, currentState) {
    let engagement = 0.5;
    
    if (message.content.length > 50) engagement += 0.1;
    if (message.content.includes('?')) engagement += 0.1;
    if (message.content.includes('!')) engagement += 0.1;
    if (message.content.includes('😊') || message.content.includes('😄')) engagement += 0.1;
    
    if (currentState.depth > 5) engagement += 0.1;
    if (currentState.followUpCount > 0) engagement += 0.1;
    
    return Math.min(engagement, 1.0);
  }

  analyzeConversationFlow(currentState, intent) {
    const flowPatterns = {
      'help->command->conversation': 'assistance',
      'conversation->conversation->conversation': 'chatting',
      'command->command->command': 'task-focused',
      'help->help->help': 'confused',
      'conversation->help->command': 'learning'
    };
    
    const recentIntents = currentState.topicHistory.slice(-3).map(h => h.intent);
    const pattern = recentIntents.join('->');
    
    return {
      type: flowPatterns[pattern] || 'mixed',
      stage: this.determineConversationStage(currentState, intent),
      direction: this.predictFlowDirection(currentState, intent),
      coherence: this.calculateCoherence(currentState)
    };
  }

  determineConversationStage(currentState, intent) {
    if (currentState.depth === 0) return 'greeting';
    if (intent.type === 'help') return 'assistance';
    if (intent.type === 'command') return 'action';
    if (currentState.interruptionCount > 2) return 'interrupted';
    if (currentState.followUpCount > 3) return 'deep-dive';
    if (currentState.depth > 8) return 'extended';
    
    return 'ongoing';
  }

  predictFlowDirection(currentState, intent) {
    if (intent.type === 'help') return 'assistance';
    if (intent.type === 'command') return 'action';
    if (currentState.followUpCount > 0) return 'exploration';
    if (currentState.interruptionCount > 0) return 'clarification';
    
    return 'continuation';
  }

  calculateCoherence(currentState) {
    if (currentState.depth < 2) return 1.0;
    
    const recentTopics = currentState.topicHistory.slice(-5);
    const topicConsistency = this.calculateTopicConsistency(recentTopics);
    const intentConsistency = this.calculateIntentConsistency(recentTopics);
    
    return (topicConsistency + intentConsistency) / 2;
  }

  calculateTopicConsistency(topics) {
    if (topics.length < 2) return 1.0;
    
    const topicSets = topics.map(t => new Set(t.topics || []));
    let totalOverlap = 0;
    
    for (let i = 1; i < topicSets.length; i++) {
      const intersection = new Set([...topicSets[i-1]].filter(x => topicSets[i].has(x)));
      const union = new Set([...topicSets[i-1], ...topicSets[i]]);
      totalOverlap += intersection.size / union.size;
    }
    
    return totalOverlap / (topics.length - 1);
  }

  calculateIntentConsistency(topics) {
    if (topics.length < 2) return 1.0;
    
    const intents = topics.map(t => t.intent?.type || 'conversation');
    const intentCounts = {};
    
    intents.forEach(intent => {
      intentCounts[intent] = (intentCounts[intent] || 0) + 1;
    });
    
    const maxCount = Math.max(...Object.values(intentCounts));
    return maxCount / intents.length;
  }

  assessUrgency(messageText, intent) {
    const urgentKeywords = ['urgent', 'asap', 'immediately', 'quickly', 'emergency', 'help now'];
    const hasUrgent = urgentKeywords.some(keyword => messageText.includes(keyword));
    
    if (intent.type === 'help' && hasUrgent) return 'high';
    if (intent.type === 'command') return 'medium';
    if (intent.type === 'conversation') return 'low';
    
    return 'medium';
  }

  assessComplexity(messageText, intent) {
    let complexity = 0.5;
    
    if (messageText.length > 100) complexity += 0.2;
    if (messageText.includes('?')) complexity += 0.1;
    if (messageText.includes('and') || messageText.includes('but')) complexity += 0.1;
    if (intent.type === 'help') complexity += 0.2;
    if (intent.type === 'command') complexity += 0.1;
    
    return Math.min(complexity, 1.0);
  }

  async makeDialogueDecision(currentState, dialogueContext) {
    const { isInterruption, isFollowUp, topicShift, engagementLevel, conversationFlow, urgency, complexity } = dialogueContext;
    
    let decision = {
      action: 'respond',
      priority: 'medium',
      shouldContinue: true,
      nextAction: 'continue',
      responseType: 'conversation',
      tone: 'neutral',
      requiresFollowUp: false
    };
    
    if (isInterruption) {
      decision.action = 'handle_interruption';
      decision.priority = 'high';
      decision.responseType = 'clarification';
      decision.tone = 'understanding';
    } else if (isFollowUp) {
      decision.action = 'provide_follow_up';
      decision.priority = 'high';
      decision.responseType = 'detailed';
      decision.requiresFollowUp = true;
    } else if (topicShift.type === 'new' && currentState.depth > 3) {
      decision.action = 'acknowledge_shift';
      decision.priority = 'medium';
      decision.responseType = 'transition';
      decision.tone = 'adaptable';
    } else if (conversationFlow.stage === 'assistance') {
      decision.action = 'provide_assistance';
      decision.priority = 'high';
      decision.responseType = 'helpful';
      decision.tone = 'supportive';
    } else if (conversationFlow.stage === 'action') {
      decision.action = 'execute_action';
      decision.priority = 'high';
      decision.responseType = 'action';
      decision.tone = 'efficient';
    } else if (engagementLevel > 0.7) {
      decision.action = 'engage_deeply';
      decision.priority = 'medium';
      decision.responseType = 'engaging';
      decision.tone = 'enthusiastic';
    } else if (currentState.depth > 8) {
      decision.action = 'wind_down';
      decision.priority = 'low';
      decision.shouldContinue = false;
      decision.responseType = 'conclusion';
      decision.tone = 'polite';
    }
    
    if (urgency === 'high') {
      decision.priority = 'high';
      decision.tone = 'urgent';
    }
    
    if (complexity > 0.7) {
      decision.responseType = 'detailed';
      decision.requiresFollowUp = true;
    }
    
    return decision;
  }

  async generateDialogueResponse(decision, dialogueContext) {
    const { message, intent, currentState } = dialogueContext;
    
    let response = '';
    
    switch (decision.action) {
      case 'handle_interruption':
        response = this.generateInterruptionResponse(message, currentState);
        break;
      case 'provide_follow_up':
        response = this.generateFollowUpResponse(message, currentState);
        break;
      case 'acknowledge_shift':
        response = this.generateTopicShiftResponse(message, currentState);
        break;
      case 'provide_assistance':
        response = this.generateAssistanceResponse(message, currentState);
        break;
      case 'execute_action':
        response = this.generateActionResponse(message, currentState);
        break;
      case 'engage_deeply':
        response = this.generateEngagementResponse(message, currentState);
        break;
      case 'wind_down':
        response = this.generateWindDownResponse(message, currentState);
        break;
      default:
        response = this.generateDefaultResponse(message, currentState);
    }
    
    return this.applyToneToResponse(response, decision.tone);
  }

  generateInterruptionResponse(message, currentState) {
    const responses = [
      'No problem! What did you want to ask?',
      'Sure thing! Go ahead.',
      'Of course! I\'m listening.',
      'Absolutely! What\'s on your mind?',
      'No worries! What did you need?'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateFollowUpResponse(message, currentState) {
    const responses = [
      'I\'d be happy to explain more!',
      'Let me elaborate on that for you.',
      'Great question! Here\'s more detail:',
      'I can definitely expand on that.',
      'Sure! Let me give you more information.'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateTopicShiftResponse(message, currentState) {
    const responses = [
      'I see we\'re moving to a new topic!',
      'Interesting shift! Let\'s talk about that.',
      'Sure! Let\'s explore that together.',
      'I\'m happy to discuss that with you.',
      'Great! What would you like to know?'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateAssistanceResponse(message, currentState) {
    const responses = [
      'I\'m here to help! What do you need?',
      'I\'d be happy to assist you!',
      'Let me help you with that.',
      'I\'m ready to help! What\'s the issue?',
      'I\'m here for you! How can I help?'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateActionResponse(message, currentState) {
    const responses = [
      'I\'ll take care of that for you!',
      'Consider it done!',
      'I\'m on it!',
      'I\'ll handle that right away.',
      'I\'ve got you covered!'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateEngagementResponse(message, currentState) {
    const responses = [
      'That\'s really interesting! Tell me more.',
      'I love this conversation! What else?',
      'This is fascinating! I want to hear more.',
      'You\'re really engaging! Keep going.',
      'I\'m really enjoying this! Continue please.'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateWindDownResponse(message, currentState) {
    const responses = [
      'I think we\'ve covered a lot! Is there anything else?',
      'We\'ve had a great conversation! Anything more?',
      'I\'ve enjoyed talking with you! Need anything else?',
      'This has been wonderful! Any final questions?',
      'Great chat! Anything else I can help with?'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  generateDefaultResponse(message, currentState) {
    const responses = [
      'I understand! Let me help with that.',
      'That makes sense! Here\'s what I think.',
      'I see what you mean! Let me respond.',
      'Got it! Here\'s my take on that.',
      'I hear you! Let me help.'
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  applyToneToResponse(response, tone) {
    switch (tone) {
      case 'understanding':
        return `I understand. ${response}`;
      case 'adaptable':
        return `Sure! ${response}`;
      case 'supportive':
        return `I\'m here to help! ${response}`;
      case 'efficient':
        return `Right away! ${response}`;
      case 'enthusiastic':
        return `That\'s great! ${response}`;
      case 'urgent':
        return `I\'ll prioritize this! ${response}`;
      case 'polite':
        return `Thank you for the conversation! ${response}`;
      default:
        return response;
    }
  }

  updateConversationState(userId, dialogueContext, decision) {
    const currentState = this.getConversationState(userId);
    
    currentState.depth++;
    currentState.lastIntent = dialogueContext.intent.type;
    currentState.lastActivity = new Date();
    currentState.userEngagement = dialogueContext.engagementLevel;
    
    if (dialogueContext.topicShift.type === 'new') {
      currentState.currentTopic = dialogueContext.message.content;
      currentState.topicHistory.push({
        topic: currentState.currentTopic,
        intent: dialogueContext.intent.type,
        timestamp: new Date()
      });
    }
    
    if (currentState.topicHistory.length > this.maxConversationDepth) {
      currentState.topicHistory = currentState.topicHistory.slice(-this.maxConversationDepth);
    }
    
    this.conversationStates.set(userId, currentState);
  }

  getDialogueStats() {
    return {
      activeConversations: this.conversationStates.size,
      totalInterruptions: Array.from(this.conversationStates.values()).reduce((sum, state) => sum + state.interruptionCount, 0),
      totalFollowUps: Array.from(this.conversationStates.values()).reduce((sum, state) => sum + state.followUpCount, 0),
      averageEngagement: Array.from(this.conversationStates.values()).reduce((sum, state) => sum + state.userEngagement, 0) / this.conversationStates.size || 0
    };
  }

  clearUserDialogue(userId) {
    this.conversationStates.delete(userId);
  }

  clearAllDialogues() {
    this.conversationStates.clear();
  }
}
