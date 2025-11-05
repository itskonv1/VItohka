export default {
  ai: {
    memory: {
      maxConversationHistory: 20,
      cacheTimeout: 300000,
      maxCacheSize: 1000
    },
    learning: {
      confidenceThreshold: 0.3,
      autoLearning: true
    },
    monitoring: {
      healthCheckInterval: 300000,
      memoryAlertThreshold: 0.8,
      errorRateThreshold: 0.1,
      responseTimeThreshold: 2000,
      successRateThreshold: 0.7
    },
    sync: {
      batchSize: 100,
      batchTimeout: 5000,
      maxRetries: 3,
      retryDelay: 1000
    },
    processing: {
      language: 'en',
      maxResponseLength: 2000
    },
    intents: {
      confidenceThreshold: 0.3,
      commandWords: ['run', 'execute', 'use', 'call', 'show', 'get', 'find', 'check', 'tell', 'give', 'can you', 'could you', 'will you'],
      questionWords: ['what', 'how', 'why', 'when', 'where', 'who', 'which'],
      greetingWords: ['hello', 'hi', 'hey', 'greetings', 'good morning', 'good afternoon', 'good evening', 'salam', 'slm', 'ahlan', 'labas'],
      helpWords: ['help me', 'help with', 'show help', 'need help', 'commands', 'menu', 'list', 'show commands', 'what can you do', 'what commands', 'available commands', 'how to use', 'how do i']
    },
    errors: {
      fallbackResponse: "I'm having trouble processing that right now. Please try again!",
      logErrors: true,
      notifyDevs: true,
      devChannel: null,
      devs: []
    },
    rateLimits: {
      maxRequestsPerMinute: 60,
      enableRateLimiting: true
    }
  },
  notifications: {
    cooldowns: {
      performance: 300000,
      error: 120000,
      learning: 600000,
      memory: 300000,
      database: 60000
    },
    enableAlerts: true,
    enableDMAlerts: true
  },
  database: {
    cleanup: {
      enabled: true,
      interval: 86400000,
      maxAge: 2592000000,
      batchSize: 1000
    }
  }
};