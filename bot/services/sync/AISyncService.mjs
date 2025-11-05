import AIRepository from '../../database/repositories/aiRepository.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class AISyncService {
  constructor(client) {
    this.client = client;
    this.aiRepository = client.dataManager?.aiRepository || new AIRepository(client);
    this.batchSize = aiConfig?.ai?.sync?.batchSize || 100;
    this.batchTimeout = aiConfig?.ai?.sync?.batchTimeout || 5000;
    this.maxRetries = aiConfig?.ai?.sync?.maxRetries || 3;
    this.retryDelay = aiConfig?.ai?.sync?.retryDelay || 1000;
    this.pendingOperations = [];
    this.batchTimer = null;
    this.isProcessing = false;
  }

  async executeOperation(operation, data) {
    try {
      const result = await operation(data);
      return { success: true, result };
    } catch (error) {
      console.error('Sync operation failed:', error);
      return { success: false, error: error.message };
    }
  }

  async syncAIConversation(userId, conversationData) {
    return await this.executeOperation(
      (data) => this.aiRepository.saveConversation(data.userId, data.input, data.output, data.type, data.language),
      { userId, ...conversationData }
    );
  }

  async syncAILearning(userId, learningData) {
    return await this.executeOperation(
      (data) => this.aiRepository.saveLearningData(data.userId, data.commandName, data.input, data.success, data.confidence),
      { userId, ...learningData }
    );
  }

  async syncAIKnowledge(userId, knowledgeData) {
    return await this.executeOperation(
      (data) => this.aiRepository.saveKnowledge(data.userId, data.topic, data.content, data.source),
      { userId, ...knowledgeData }
    );
  }

  async syncAIPersonality(userId, personalityData) {
    return await this.executeOperation(
      (data) => this.aiRepository.upsertPersonality(data),
      { userId, ...personalityData }
    );
  }

  async syncConversationContext(userId, contextData) {
    return await this.executeOperation(
      (data) => this.aiRepository.upsertConversation(data.userId, data.message, data.response, data.context),
      { userId, ...contextData }
    );
  }

  async syncShortTermMemory(userId, memoryData) {
    return await this.executeOperation(
      (data) => this.aiRepository.saveShortTermMemory(data.userId, data.memoryData),
      { userId, memoryData }
    );
  }

  async syncEmotionalState(userId, emotionData) {
    return await this.executeOperation(
      (data) => this.aiRepository.saveEmotionalState(data.userId, data.emotion, data.intensity, data.context),
      { userId, ...emotionData }
    );
  }

  async syncLearningCorrections(userId, correctionData) {
    return await this.executeOperation(
      (data) => this.aiRepository.upsertLearningData(data),
      correctionData
    );
  }

  async startConversationSync() {
    if (this.conversationSyncInterval) {
      clearInterval(this.conversationSyncInterval);
    }

    this.conversationSyncInterval = setInterval(async () => {
      await this.syncAllConversationData();
    }, this.batchTimeout);
  }

  async stopConversationSync() {
    if (this.conversationSyncInterval) {
      clearInterval(this.conversationSyncInterval);
      this.conversationSyncInterval = null;
    }
  }

  async syncAllConversationData() {
    try {
      const pendingOps = [...this.pendingOperations];
      this.pendingOperations = [];

      if (pendingOps.length === 0) return;

      console.log(`Syncing ${pendingOps.length} conversation operations...`);

      const results = await Promise.allSettled(
        pendingOps.map(op => this.executeOperation(op.operation, op.data))
      );

      const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
      const failed = results.length - successful;

      if (failed > 0) {
        console.warn(`Conversation sync completed: ${successful} successful, ${failed} failed`);
      } else {
        console.log(`Conversation sync completed: ${successful} operations synced`);
      }

    } catch (error) {
      console.error('Error syncing conversation data:', error);
    }
  }

  async getAIPersonality(userId) {
    try {
      return await this.aiRepository.getPersonality(userId);
    } catch (error) {
      console.error('Error getting AI personality:', error);
      return null;
    }
  }

  async getAIConversationHistory(userId, limit = 20) {
    try {
      return await this.aiRepository.getConversationHistory(userId, limit);
    } catch (error) {
      console.error('Error getting conversation history:', error);
      return [];
    }
  }

  async getAIKnowledgeByTopic(userId, topic) {
    try {
      return await this.aiRepository.getKnowledgeByTopic(userId, topic);
    } catch (error) {
      console.error('Error getting knowledge by topic:', error);
      return [];
    }
  }

  async getAILearningData(userId, limit = 50) {
    try {
      return await this.aiRepository.getLearningData(userId, limit);
    } catch (error) {
      console.error('Error getting learning data:', error);
      return [];
    }
  }

  async cleanupOldAIData() {
    try {
      return await this.aiRepository.cleanupOldData();
    } catch (error) {
      console.error('Error cleaning up old AI data:', error);
      return 0;
    }
  }

  async exportAIData(userId) {
    try {
      return await this.aiRepository.exportData(userId);
    } catch (error) {
      console.error('Error exporting AI data:', error);
      return null;
    }
  }

  async syncAllAIData() {
    try {
      const stats = await this.aiRepository.getAIStats();
      const personality = await this.getAIPersonality('global');
      const knowledge = await this.getAIKnowledgeByTopic('global', 'system');
      
      return {
        stats,
        personality,
        knowledge,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error syncing all AI data:', error);
      return null;
    }
  }

  async batchSync(operations) {
    if (operations.length === 0) return;
    
    this.pendingOperations.push(...operations);
    
    if (this.pendingOperations.length >= this.batchSize) {
      await this.processBatch();
    } else if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => {
        this.processBatch();
      }, this.batchTimeout);
    }
  }

  async processBatch() {
    if (this.isProcessing || this.pendingOperations.length === 0) return;
    
    this.isProcessing = true;
    
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
    
    const operations = this.pendingOperations.splice(0, this.batchSize);
    
    try {
      const results = await Promise.allSettled(
        operations.map(op => this.executeOperation(op.operation, op.data))
      );
      
      const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
      const failed = results.length - successful;
      
      if (failed > 0) {
        console.warn(`Batch sync completed: ${successful} successful, ${failed} failed`);
      }
      
    } catch (error) {
      console.error('Batch sync error:', error);
    } finally {
      this.isProcessing = false;
      
      if (this.pendingOperations.length > 0) {
        this.batchTimer = setTimeout(() => {
          this.processBatch();
        }, this.batchTimeout);
      }
    }
  }

  async retryOperation(operation, data, retries = 0) {
    try {
      return await operation(data);
    } catch (error) {
      if (retries < this.maxRetries) {
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * (retries + 1)));
        return await this.retryOperation(operation, data, retries + 1);
      }
      throw error;
    }
  }

  getSyncStatus() {
    return {
      pendingOperations: this.pendingOperations.length,
      isProcessing: this.isProcessing,
      batchSize: this.batchSize,
      batchTimeout: this.batchTimeout
    };
  }

  clearPendingOperations() {
    this.pendingOperations = [];
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
  }
}