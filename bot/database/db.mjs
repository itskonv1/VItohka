import mongoose from "mongoose";
import config from '../config/config.mjs';

class DatabaseConnection {
  constructor() {
    this.isConnected = false;
    this.connection = null;
  }

  async connect() {
    if (this.isConnected) {
      console.log('Database already connected');
      return this.connection;
    }

    if (!config.database.uri) {
      throw new Error('MongoDB URI is not configured. Please set MONGODB_URI environment variable.');
    }

    try {
      const options = { 
        ...config.database.options, 
        bufferCommands: false,
        autoIndex: true,
        connectTimeoutMS: 10000,
        heartbeatFrequencyMS: 10000
      };
      
      this.connection = await mongoose.connect(config.database.uri, options);
      this.isConnected = true;

      mongoose.connection.on('error', (error) => { 
        console.error('Database connection error:', error);
        this.isConnected = false; 
      });
      
      mongoose.connection.on('disconnected', () => { 
        console.warn('Database disconnected');
        this.isConnected = false; 
      });
      
      mongoose.connection.on('reconnected', () => { 
        console.log('Database reconnected');
        this.isConnected = true; 
      });

      await new Promise((resolve, reject) => {
        if (mongoose.connection.readyState === 1) {
          resolve();
        } else {
          mongoose.connection.once('open', resolve);
          mongoose.connection.once('error', reject);
        }
      });

      console.log('Database connected successfully');
      return this.connection;
    } catch (error) {
      console.error('Failed to connect to database:', error);
      this.isConnected = false;
      throw error;
    }
  }

  async disconnect() {
    if (this.connection) {
      try {
        await mongoose.disconnect();
        this.isConnected = false;
        console.log('Database disconnected successfully');
      } catch (error) {
        console.error('Error disconnecting from database:', error);
        throw error;
      }
    }
  }

  getConnection() {
    return this.connection;
  }

  status() {
    return { 
      isConnected: this.isConnected, 
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      name: mongoose.connection.name
    };
  }

  isHealthy() {
    return this.isConnected && mongoose.connection.readyState === 1;
  }

  async ensureConnection() {
    if (!this.isHealthy()) {
      console.log('Database not connected, attempting to reconnect...');
      await this.connect();
    }
    return this.isHealthy();
  }
}

const db = new DatabaseConnection();

export default db;
export { default as Entity } from './models/entities.mjs';
export { default as EntityRepository } from './repositories/entityRepository.mjs';
export { default as GuildRepository } from './repositories/guildRepository.mjs';
export { default as MemberRepository } from './repositories/memberRepository.mjs';
export { default as AIRepository } from './repositories/aiRepository.mjs';
export { db };
