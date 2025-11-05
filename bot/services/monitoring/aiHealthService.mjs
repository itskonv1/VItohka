import AIRepository from '../../database/repositories/aiRepository.mjs';
import SafetyLayer from '../ai/safetyLayer.mjs';
import aiConfig from '../../config/aiConfig.mjs';

export default class AIHealthService {
  constructor(client) {
    this.client = client;
    this.aiRepository = client.aiManager?.aiRepository || new AIRepository(client);
    this.safetyLayer = new SafetyLayer(client);
    this.monitoring = false;
    this.healthInterval = null;
    this.alerts = new Map();
    this.metrics = {
      responseTime: [],
      errorRate: 0,
      memoryUsage: 0,
      cacheHitRate: 0,
      successRate: 0,
      safetyViolations: 0,
      contentBlocks: 0
    };
  }

  startMonitoring() {
    if (this.monitoring) return;
    
    this.monitoring = true;
    this.healthInterval = setInterval(async () => {
      await this.performHealthCheck();
    }, aiConfig?.ai?.monitoring?.healthCheckInterval || 60000);
    
    console.log('🔍 AI Health monitoring started');
  }

  stopMonitoring() {
    if (!this.monitoring) return;
    
    this.monitoring = false;
    if (this.healthInterval) {
      clearInterval(this.healthInterval);
      this.healthInterval = null;
    }
    
    console.log('🔍 AI Health monitoring stopped');
  }

  async performHealthCheck() {
    try {
      const stats = await this.aiRepository.getAIStats();
      const systemHealth = await this.checkSystemHealth();
      
      this.updateMetrics(stats, systemHealth);
      
      await this.checkPerformanceMetrics();
      await this.checkCachePerformance();
      await this.checkLearningProgress();
      await this.checkMemoryUsage();
      await this.checkErrorRates();
      await this.checkDatabaseHealth();
      await this.checkSafetyMetrics();
      
    } catch (error) {
      console.error('Health check failed:', error);
      this.metrics.errorRate += 0.1;
    }
  }

  async checkSystemHealth() {
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();
    
    return {
      memory: {
        used: memoryUsage.heapUsed,
        total: memoryUsage.heapTotal,
        external: memoryUsage.external,
        rss: memoryUsage.rss
      },
      uptime,
      cpu: process.cpuUsage(),
      platform: process.platform,
      nodeVersion: process.version
    };
  }

  updateMetrics(stats, systemHealth) {
    this.metrics.memoryUsage = systemHealth.memory.used / systemHealth.memory.total;
    this.metrics.successRate = stats.successRate || 0;
    this.metrics.cacheHitRate = stats.cacheHitRate || 0;
    
    if (stats.averageResponseTime) {
      this.metrics.responseTime.push(stats.averageResponseTime);
      if (this.metrics.responseTime.length > 100) {
        this.metrics.responseTime = this.metrics.responseTime.slice(-50);
      }
    }
  }

  async checkPerformanceMetrics() {
    const avgResponseTime = this.metrics.responseTime.length > 0 
      ? this.metrics.responseTime.reduce((a, b) => a + b, 0) / this.metrics.responseTime.length 
      : 0;
    
    const threshold = aiConfig?.ai?.monitoring?.responseTimeThreshold || 2000;
    
    if (avgResponseTime > threshold) {
      await this.sendAlert('performance', {
        type: 'slow_response',
        value: avgResponseTime,
        threshold,
        message: `Average response time (${avgResponseTime}ms) exceeds threshold (${threshold}ms)`
      });
    }
  }

  async checkCachePerformance() {
    const hitRate = this.metrics.cacheHitRate;
    const threshold = aiConfig?.ai?.monitoring?.cacheHitRateThreshold || 0.7;
    
    if (hitRate < threshold) {
      await this.sendAlert('cache', {
        type: 'low_hit_rate',
        value: hitRate,
        threshold,
        message: `Cache hit rate (${(hitRate * 100).toFixed(1)}%) below threshold (${(threshold * 100).toFixed(1)}%)`
      });
    }
  }

  async checkLearningProgress() {
    try {
      const stats = await this.aiRepository.getAIStats();
      const learningRate = stats.learningProgress || 0;
      const threshold = aiConfig?.ai?.monitoring?.learningThreshold || 0.5;
      
      if (learningRate < threshold) {
        await this.sendAlert('learning', {
          type: 'slow_learning',
          value: learningRate,
          threshold,
          message: `Learning progress (${(learningRate * 100).toFixed(1)}%) below threshold (${(threshold * 100).toFixed(1)}%)`
        });
      }
    } catch (error) {
      console.error('Error checking learning progress:', error);
    }
  }

  async checkMemoryUsage() {
    const memoryUsage = this.metrics.memoryUsage;
    const threshold = aiConfig?.ai?.monitoring?.memoryAlertThreshold || 0.8;
    
    if (memoryUsage > threshold) {
      await this.sendAlert('memory', {
        type: 'high_memory',
        value: memoryUsage,
        threshold,
        message: `Memory usage (${(memoryUsage * 100).toFixed(1)}%) above threshold (${(threshold * 100).toFixed(1)}%)`
      });
    }
  }

  async checkErrorRates() {
    const errorRate = this.metrics.errorRate;
    const threshold = aiConfig?.ai?.monitoring?.errorRateThreshold || 0.1;
    
    if (errorRate > threshold) {
      await this.sendAlert('error', {
        type: 'high_error_rate',
        value: errorRate,
        threshold,
        message: `Error rate (${(errorRate * 100).toFixed(1)}%) above threshold (${(threshold * 100).toFixed(1)}%)`
      });
    }
  }

  async checkDatabaseHealth() {
    try {
      await this.aiRepository.getAIStats();
    } catch (error) {
      await this.sendAlert('database', {
        type: 'connection_error',
        error: error.message,
        message: 'Database connection failed'
      });
    }
  }

  async checkSafetyMetrics() {
    try {
      const safetyStats = this.safetyLayer.getSafetyStats();
      
      this.metrics.safetyViolations = safetyStats.safetyViolations;
      this.metrics.contentBlocks = safetyStats.blockedContent;
      
      const violationRate = safetyStats.totalChecks > 0 ? 
        safetyStats.safetyViolations / safetyStats.totalChecks : 0;
      
      const threshold = aiConfig?.ai?.monitoring?.safetyViolationThreshold || 0.1;
      
      if (violationRate > threshold) {
        await this.sendAlert('safety', {
          type: 'high_violation_rate',
          value: violationRate,
          threshold,
          message: `Safety violation rate (${(violationRate * 100).toFixed(1)}%) above threshold (${(threshold * 100).toFixed(1)}%)`
        });
      }
      
      if (safetyStats.emotionalInterventions > 10) {
        await this.sendAlert('safety', {
          type: 'high_emotional_interventions',
          value: safetyStats.emotionalInterventions,
          message: 'High number of emotional interventions detected'
        });
      }
      
    } catch (error) {
      console.error('Error checking safety metrics:', error);
    }
  }

  async sendAlert(type, data) {
    if (this.client.aiManager?.personality?.aiBrain?.autoRunner?.collectFeedback) {
      await this.client.aiManager.personality.aiBrain.autoRunner.collectFeedback('system', type, false);
    }
    
    this.alerts.set(`${type}_${Date.now()}`, {
      type,
      data,
      timestamp: new Date()
    });
    
    if (aiConfig?.ai?.debug?.enabled) {
      console.warn(`🚨 AI Health Alert [${type.toUpperCase()}]:`, data.message);
    }
  }

  getHealthMetrics() {
    return {
      ...this.metrics,
      monitoring: this.monitoring,
      alerts: this.alerts.size,
      lastCheck: new Date(),
      safety: this.safetyLayer.getSafetyStats()
    };
  }

  getSystemHealth() {
    const memoryUsage = this.metrics.memoryUsage;
    const successRate = this.metrics.successRate;
    const errorRate = this.metrics.errorRate;
    
    let status = 'healthy';
    if (memoryUsage > 0.9 || successRate < 0.5 || errorRate > 0.2) {
      status = 'critical';
    } else if (memoryUsage > 0.8 || successRate < 0.7 || errorRate > 0.1) {
      status = 'warning';
    }
    
    return {
      status,
      memory: memoryUsage,
      success: successRate,
      errors: errorRate,
      cache: this.metrics.cacheHitRate,
      uptime: process.uptime(),
      alerts: this.alerts.size
    };
  }

  getMonitoringStatus() {
    return {
      active: this.monitoring,
      interval: aiConfig?.ai?.monitoring?.healthCheckInterval || 60000,
      metrics: this.getHealthMetrics(),
      system: this.getSystemHealth()
    };
  }

  clearAlerts() {
    this.alerts.clear();
  }

  getRecentAlerts(limit = 10) {
    return Array.from(this.alerts.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }
}