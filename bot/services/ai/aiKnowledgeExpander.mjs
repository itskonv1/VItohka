import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default class AIKnowledgeExpander {
  constructor(client) {
    this.client = client;
    this.commandCache = new Map();
    this.fileCache = new Map();
    this.cooldownCache = new Map();
    this.exampleCache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; 
    this.commandsPath = path.join(__dirname, '../../commands');
  }

  async expandCommandKnowledge(commandName, commandHandler) {
    try {
      const cacheKey = `command:${commandName}`;
      const cached = this.commandCache.get(cacheKey);
      
      if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }

      const command = commandHandler.prefixCommands?.get(commandName) || 
                     commandHandler.slashCommands?.get(commandName);
      
      if (!command) {
        return null;
      }

      const expandedKnowledge = await this.buildCommandKnowledge(commandName, command);
      
      this.commandCache.set(cacheKey, {
        data: expandedKnowledge,
        timestamp: Date.now()
      });

      return expandedKnowledge;
    } catch (error) {
      console.error('Error expanding command knowledge:', error);
      return null;
    }
  }

  async buildCommandKnowledge(commandName, command) {
    const knowledge = {
      name: commandName,
      type: command.data ? 'slash' : 'prefix',
      basic: {
        description: command.description || command.data?.description || 'No description available',
        aliases: command.aliases || [],
        category: command.category || 'general',
        usage: command.usage || '',
        examples: command.examples || []
      },
      advanced: {},
      files: {},
      cooldowns: {},
      permissions: {},
      metadata: {}
    };
    knowledge.files = await this.getFileInfo(command);
    knowledge.cooldowns = await this.getCooldownInfo(commandName);
    knowledge.permissions = await this.getPermissionInfo(command);
    knowledge.advanced = await this.getAdvancedInfo(command);
    knowledge.metadata = await this.getMetadata(command);

    return knowledge;
  }

  async getFileInfo(command) {
    try {
      const fileInfo = {
        exists: false,
        path: null,
        size: 0,
        lastModified: null,
        lines: 0,
        functions: [],
        imports: [],
        exports: []
      };

      if (command.filePath) {
        const fullPath = path.resolve(command.filePath);
        const stats = await fs.stat(fullPath);
        
        fileInfo.exists = true;
        fileInfo.path = fullPath;
        fileInfo.size = stats.size;
        fileInfo.lastModified = stats.mtime;
        
        const content = await fs.readFile(fullPath, 'utf-8');
        const lines = content.split('\n');
        fileInfo.lines = lines.length;
        
        fileInfo.functions = this.extractFunctions(content);
        
        fileInfo.imports = this.extractImports(content);
        
        fileInfo.exports = this.extractExports(content);
      }

      return fileInfo;
    } catch (error) {
      console.error('Error getting file info:', error);
      return { exists: false, error: error.message };
    }
  }

  extractFunctions(content) {
    const functions = [];
    const patterns = [
      /function\s+(\w+)/g,
      /const\s+(\w+)\s*=\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>)/g,
      /(\w+)\s*:\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>)/g
    ];
    
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const functionName = match[1];
        if (functionName && functionName !== 'execute') {
          functions.push(functionName);
        }
      }
    });
    
    return [...new Set(functions)];
  }

  extractImports(content) {
    const imports = [];
    const importRegex = /import\s+.*?\s+from\s+['"]([^'"]+)['"]/g;
    
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    
    return imports;
  }

  extractExports(content) {
    const exports = [];
    const exportRegex = /export\s+(?:default\s+)?(?:const|let|var|function|class)\s+(\w+)/g;
    
    let match;
    while ((match = exportRegex.exec(content)) !== null) {
      exports.push(match[1]);
    }
    
    return exports;
  }

  async getCooldownInfo(commandName) {
    try {
      const cooldownInfo = {
        user: null,
        guild: null,
        global: null,
        custom: null,
        lastUsed: null,
        nextAvailable: null
      };

      if (this.client.cooldowns) {
        const userCooldown = this.client.cooldowns.checkCooldown('user', commandName, 'command');
        const guildCooldown = this.client.cooldowns.checkCooldown('guild', commandName, 'command');
        const globalCooldown = this.client.cooldowns.checkCooldown('global', commandName, 'command');

        if (userCooldown) {
          cooldownInfo.user = {
            onCooldown: userCooldown.onCooldown,
            remaining: userCooldown.remaining,
            duration: userCooldown.duration
          };
        }

        if (guildCooldown) {
          cooldownInfo.guild = {
            onCooldown: guildCooldown.onCooldown,
            remaining: guildCooldown.remaining,
            duration: guildCooldown.duration
          };
        }

        if (globalCooldown) {
          cooldownInfo.global = {
            onCooldown: globalCooldown.onCooldown,
            remaining: globalCooldown.remaining,
            duration: globalCooldown.duration
          };
        }
      }

      return cooldownInfo;
    } catch (error) {
      console.error('Error getting cooldown info:', error);
      return { error: error.message };
    }
  }

  async getPermissionInfo(command) {
    const permissions = {
      user: command.userPermissions || [],
      bot: command.botPermissions || [],
      ownerOnly: command.ownerOnly || false,
      guildOnly: command.guildOnly || false,
      dmOnly: command.dmOnly || false,
      nsfw: command.nsfw || false,
      enabled: command.enabled !== false
    };

    return permissions;
  }

  async getAdvancedInfo(command) {
    const advanced = {
      cooldown: command.cooldown || 0,
      args: command.args || false,
      minArgs: command.minArgs || 0,
      maxArgs: command.maxArgs || 0,
      expectedArgs: command.expectedArgs || '',
      slashCommand: command.slashCommand || false,
      slashData: command.data || null,
      category: command.category || 'general',
      subcategory: command.subcategory || null,
      aliases: command.aliases || [],
      usage: command.usage || '',
      examples: command.examples || [],
      help: command.help || command.description || '',
      hidden: command.hidden || false,
      premium: command.premium || false,
      beta: command.beta || false
    };

    return advanced;
  }

  async getMetadata(command) {
    const metadata = {
      version: command.version || '1.0.0',
      author: command.author || 'Unknown',
      contributors: command.contributors || [],
      lastUpdated: command.lastUpdated || new Date(),
      tags: command.tags || [],
      related: command.related || [],
      seeAlso: command.seeAlso || [],
      notes: command.notes || '',
      warnings: command.warnings || [],
      changelog: command.changelog || []
    };

    return metadata;
  }

  async getCommandExamples(commandName, commandHandler) {
    try {
      const cacheKey = `examples:${commandName}`;
      const cached = this.exampleCache.get(cacheKey);
      
      if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }

      const command = commandHandler.prefixCommands?.get(commandName) || 
                     commandHandler.slashCommands?.get(commandName);
      
      if (!command) {
        return [];
      }

      const examples = await this.buildCommandExamples(commandName, command);
      
      this.exampleCache.set(cacheKey, {
        data: examples,
        timestamp: Date.now()
      });

      return examples;
    } catch (error) {
      console.error('Error getting command examples:', error);
      return [];
    }
  }

  async buildCommandExamples(commandName, command) {
    const examples = [];
    
    // Get examples from command definition
    if (command.examples && Array.isArray(command.examples)) {
      command.examples.forEach((example, index) => {
        examples.push({
          type: 'defined',
          index: index + 1,
          input: example,
          description: `Example ${index + 1} from command definition`,
          category: 'basic'
        });
      });
    }

    const usageExamples = this.generateUsageExamples(commandName, command);
    examples.push(...usageExamples);
    const parameterExamples = this.generateParameterExamples(commandName, command);
    examples.push(...parameterExamples);

    return examples;
  }

  generateUsageExamples(commandName, command) {
    const examples = [];
    const prefix = this.client?.config?.bot?.prefix || '-';
    
    examples.push({
      type: 'usage',
      input: `${prefix}${commandName}`,
      description: 'Basic command usage',
      category: 'basic'
    });

    if (command.args || command.minArgs > 0) {
      const argPlaceholder = command.expectedArgs || '<args>';
      examples.push({
        type: 'usage',
        input: `${prefix}${commandName} ${argPlaceholder}`,
        description: 'Command with arguments',
        category: 'advanced'
      });
    }

    if (command.slashData?.options) {
      const options = command.slashData.options.map(opt => `--${opt.name}`).join(' ');
      examples.push({
        type: 'usage',
        input: `${prefix}${commandName} ${options}`,
        description: 'Command with options',
        category: 'advanced'
      });
    }

    return examples;
  }

  generateParameterExamples(commandName, command) {
    const examples = [];
    
    if (command.slashData?.options) {
      command.slashData.options.forEach(option => {
        examples.push({
          type: 'parameter',
          parameter: option.name,
          type: option.type,
          required: option.required || false,
          description: option.description || 'No description',
          choices: option.choices || [],
          example: this.generateParameterExample(option)
        });
      });
    }

    return examples;
  }

  generateParameterExample(option) {
    const examples = {
      STRING: 'example text',
      INTEGER: '123',
      BOOLEAN: 'true',
      USER: '@username',
      CHANNEL: '#channel',
      ROLE: '@role',
      MENTIONABLE: '@user or @role',
      NUMBER: '3.14'
    };

    return examples[option.type] || 'example value';
  }

  async getCommandCooldowns(commandName) {
    try {
      const cacheKey = `cooldown:${commandName}`;
      const cached = this.cooldownCache.get(cacheKey);
      
      if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }

      const cooldownInfo = await this.getCooldownInfo(commandName);
      
      this.cooldownCache.set(cacheKey, {
        data: cooldownInfo,
        timestamp: Date.now()
      });

      return cooldownInfo;
    } catch (error) {
      console.error('Error getting command cooldowns:', error);
      return null;
    }
  }

  async getAllCommandsKnowledge(commandHandler) {
    try {
      const allCommands = new Map();
      
      if (commandHandler.prefixCommands) {
        for (const [name, command] of commandHandler.prefixCommands) {
          const knowledge = await this.expandCommandKnowledge(name, commandHandler);
          if (knowledge) {
            allCommands.set(name, knowledge);
          }
        }
      }

      if (commandHandler.slashCommands) {
        for (const [name, command] of commandHandler.slashCommands) {
          const knowledge = await this.expandCommandKnowledge(name, commandHandler);
          if (knowledge) {
            allCommands.set(name, knowledge);
          }
        }
      }

      return allCommands;
    } catch (error) {
      console.error('Error getting all commands knowledge:', error);
      return new Map();
    }
  }

  async searchCommands(query, commandHandler) {
    try {
      const allCommands = await this.getAllCommandsKnowledge(commandHandler);
      const results = [];

      for (const [name, knowledge] of allCommands) {
        const searchText = [
          name,
          knowledge.basic.description,
          ...knowledge.basic.aliases,
          ...knowledge.basic.examples,
          knowledge.advanced.usage
        ].join(' ').toLowerCase();

        if (searchText.includes(query.toLowerCase())) {
          results.push({
            name,
            knowledge,
            relevance: this.calculateRelevance(query, searchText)
          });
        }
      }

      return results.sort((a, b) => b.relevance - a.relevance);
    } catch (error) {
      console.error('Error searching commands:', error);
      return [];
    }
  }

  calculateRelevance(query, searchText) {
    const queryWords = query.toLowerCase().split(/\s+/);
    const searchWords = searchText.split(/\s+/);
    
    let matches = 0;
    queryWords.forEach(queryWord => {
      if (searchWords.some(searchWord => searchWord.includes(queryWord))) {
        matches++;
      }
    });

    return matches / queryWords.length;
  }

  clearCache() {
    this.commandCache.clear();
    this.fileCache.clear();
    this.cooldownCache.clear();
    this.exampleCache.clear();
  }

  getCacheStats() {
    return {
      commandCache: this.commandCache.size,
      fileCache: this.fileCache.size,
      cooldownCache: this.cooldownCache.size,
      exampleCache: this.exampleCache.size,
      totalCached: this.commandCache.size + this.fileCache.size + this.cooldownCache.size + this.exampleCache.size
    };
  }
}
