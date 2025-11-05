import ResponseBuilder from '../../core/builders/ResponseBuilder.mjs';
import { emoji, image } from '../../helpers/theme.mjs';
import aiConfig from '../../config/aiConfig.mjs';
import WebhookLogger from '../../core/logger/WebhookLogger.mjs';

export default class AIReportService {
  constructor(client) {
    this.client = client;
    this.webhookLogger = new WebhookLogger(client);
    this.cooldowns = new Map();
    this.reports = new Map();
    this.stats = {
      totalReports: 0,
      successfulReports: 0,
      failedReports: 0,
      alertsSent: 0
    };
  }

  async sendAlert(type, data) {
    try {
      const cooldown = this.getCooldownForType(type);
      if (cooldown && this.isOnCooldown(type)) {
        return false;
      }

      const alert = this.createAlert(type, data);
      if (!alert) return false;

      const success = await this.deliverAlert(alert);
      
      if (success) {
        this.setCooldown(type);
        this.stats.alertsSent++;
        this.stats.successfulReports++;
      } else {
        this.stats.failedReports++;
      }

      this.stats.totalReports++;
      return success;

    } catch (error) {
      console.error('Error sending alert:', error);

      await this.webhookLogger.logError('AIReportService', error, null, {
        alertType: type,
        alertData: data
      });
      this.stats.failedReports++;
      return false;
    }
  }

  createAlert(type, data) {
    switch (type) {
      case 'performance':
        return this.createPerformanceAlert(data);
      case 'memory':
        return this.createMemoryAlert(data);
      case 'error':
        return this.createErrorAlert(data);
      case 'learning':
        return this.createLearningAlert(data);
      case 'cache':
        return this.createCacheAlert(data);
      case 'database':
        return this.createDatabaseAlert(data);
      default:
        return this.createGenericAlert(type, data);
    }
  }

  createPerformanceAlert(data) {
    return {
      title: '🚀 Performance Alert',
      description: data.message,
      fields: [
        { name: 'Response Time', value: `${data.value}ms`, inline: true },
        { name: 'Threshold', value: `${data.threshold}ms`, inline: true },
        { name: 'Status', value: '⚠️ Slow Response', inline: true }
      ],
      color: '#ff9800',
      timestamp: new Date()
    };
  }

  createMemoryAlert(data) {
    return {
      title: '💾 Memory Alert',
      description: data.message,
      fields: [
        { name: 'Usage', value: `${(data.value * 100).toFixed(1)}%`, inline: true },
        { name: 'Threshold', value: `${(data.threshold * 100).toFixed(1)}%`, inline: true },
        { name: 'Status', value: '🔴 High Memory', inline: true }
      ],
      color: '#f44336',
      timestamp: new Date()
    };
  }

  createErrorAlert(data) {
    return {
      title: '❌ Error Alert',
      description: data.message,
      fields: [
        { name: 'Error Rate', value: `${(data.value * 100).toFixed(1)}%`, inline: true },
        { name: 'Threshold', value: `${(data.threshold * 100).toFixed(1)}%`, inline: true },
        { name: 'Status', value: '🔴 High Errors', inline: true }
      ],
      color: '#f44336',
      timestamp: new Date()
    };
  }

  createLearningAlert(data) {
    return {
      title: '🧠 Learning Alert',
      description: data.message,
      fields: [
        { name: 'Progress', value: `${(data.value * 100).toFixed(1)}%`, inline: true },
        { name: 'Threshold', value: `${(data.threshold * 100).toFixed(1)}%`, inline: true },
        { name: 'Status', value: '⚠️ Slow Learning', inline: true }
      ],
      color: '#ff9800',
      timestamp: new Date()
    };
  }

  createCacheAlert(data) {
    return {
      title: '💾 Cache Alert',
      description: data.message,
      fields: [
        { name: 'Hit Rate', value: `${(data.value * 100).toFixed(1)}%`, inline: true },
        { name: 'Threshold', value: `${(data.threshold * 100).toFixed(1)}%`, inline: true },
        { name: 'Status', value: '⚠️ Low Hit Rate', inline: true }
      ],
      color: '#ff9800',
      timestamp: new Date()
    };
  }

  createDatabaseAlert(data) {
    return {
      title: '🗄️ Database Alert',
      description: data.message,
      fields: [
        { name: 'Error', value: data.error || 'Unknown', inline: false },
        { name: 'Status', value: '🔴 Connection Failed', inline: true }
      ],
      color: '#f44336',
      timestamp: new Date()
    };
  }

  createGenericAlert(type, data) {
    return {
      title: `📊 ${type.charAt(0).toUpperCase() + type.slice(1)} Alert`,
      description: data.message,
      fields: [
        { name: 'Type', value: type, inline: true },
        { name: 'Value', value: data.value?.toString() || 'N/A', inline: true },
        { name: 'Status', value: '⚠️ Alert', inline: true }
      ],
      color: '#9c27b0',
      timestamp: new Date()
    };
  }

  async deliverAlert(alert) {
    try {
      const additionalInfo = {
        alertType: alert.title,
        fields: alert.fields,
        color: alert.color
      };

      await this.webhookLogger.logInfo(
        alert.title,
        alert.description,
        null, 
        additionalInfo
      );

      return true;

    } catch (error) {
      console.error('Error delivering alert:', error);
      await this.webhookLogger.logError('AIReportService', error, null, {
        alertType: alert.title,
        alertDescription: alert.description
      });
      return false;
    }
  }

  getReportChannel() {
    const channelId = aiConfig?.ai?.notifications?.channelId;
    if (!channelId) return null;
    
    return this.client.channels.cache.get(channelId);
  }

  getCooldownForType(type) {
    return aiConfig?.notifications?.cooldowns?.[type] || 300000;
  }

  isOnCooldown(type) {
    const cooldown = this.cooldowns.get(type);
    if (!cooldown) return false;
    
    return Date.now() - cooldown < this.getCooldownForType(type);
  }

  setCooldown(type) {
    this.cooldowns.set(type, Date.now());
  }

  async sendDMAlert(userId, alert) {
    try {
      const user = await this.client.users.fetch(userId);
      if (!user) return false;

      const embed = {
        title: alert.title,
        description: alert.description,
        color: alert.color,
        fields: alert.fields,
        timestamp: alert.timestamp,
        footer: {
          text: 'Tohka AI - Developer Alert',
          icon_url: image.thumbnail
        }
      };

      await user.send({ embeds: [embed] });
      return true;

    } catch (error) {
      console.error('Error sending DM alert:', error);
      await this.webhookLogger.logError('AIReportService', error, null, {
        method: 'sendDMAlert',
        userId: userId,
        alertTitle: alert.title
      });
      return false;
    }
  }

  async sendBulkAlert(alert, userIds = []) {
    const results = await Promise.allSettled(
      userIds.map(userId => this.sendDMAlert(userId, alert))
    );
    
    const successful = results.filter(r => r.status === 'fulfilled' && r.value).length;
    return { successful, total: userIds.length };
  }

  getStats() {
    return {
      ...this.stats,
      cooldowns: this.cooldowns.size,
      reports: this.reports.size
    };
  }

  clearStats() {
    this.stats = {
      totalReports: 0,
      successfulReports: 0,
      failedReports: 0,
      alertsSent: 0
    };
    this.cooldowns.clear();
    this.reports.clear();
  }

  getRecentReports(limit = 10) {
    return Array.from(this.reports.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  addReport(type, data) {
    const report = {
      type,
      data,
      timestamp: new Date()
    };
    
    this.reports.set(`${type}_${Date.now()}`, report);
    
    if (this.reports.size > 1000) {
      const oldest = Array.from(this.reports.keys()).sort()[0];
      this.reports.delete(oldest);
    }
  }
  async logSystemEvent(eventType, description, additionalInfo = {}) {
    await this.webhookLogger.logSystemEvent(eventType, description, additionalInfo);
  }
  async logAIEvent(eventType, description, guildId = null, additionalInfo = {}) {
    const title = `AI ${eventType}`;
    await this.webhookLogger.logInfo(title, description, guildId, additionalInfo);
  }
}