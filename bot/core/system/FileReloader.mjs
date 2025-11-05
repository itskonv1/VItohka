import chokidar from "chokidar";
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import fs from 'fs';
import colors from "../logger/Logger.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class FileReloader {
  constructor(client) {
    this.client = client;
    this.watcher = null;
    this.isWatching = false;
    this.reloadTimeouts = new Map();
  }

  init() {
    this.startWatching();
  }

  startWatching() {
    if (this.isWatching) return;
    
    const watchPath = path.join(__dirname, '../../commands');
    
    if (!fs.existsSync(watchPath)) {
      console.error(colors.error(`${colors.symbols.cross} Commands directory not found: ${watchPath}`));
      return;
    }
    
    this.watcher = chokidar.watch(watchPath, {
      ignored: [/node_modules/, /\.git/, /\.db/, /logs/, /\.env/, /\.DS_Store/, /Thumbs\.db/, /\.tmp/, /\.cache/],
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 1000, pollInterval: 200 }
    });

    this.watcher
      .on('change', filePath => this.handleChange('edited', filePath))
      .on('add', filePath => this.handleChange('added', filePath))
      .on('unlink', filePath => this.handleChange('deleted', filePath));
    
    this.isWatching = true;
  }

  stopWatching() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
      this.isWatching = false;
    }
  }

  handleChange(type, filePath) {
    if (!filePath.endsWith('.mjs') || this.shouldIgnoreFile(filePath)) return;
    
    clearTimeout(this.reloadTimeouts.get(filePath));
    const timeout = setTimeout(() => {
      this.reloadCommand(filePath, type);
      this.reloadTimeouts.delete(filePath);
    }, 1000);
    
    this.reloadTimeouts.set(filePath, timeout);
    console.log(colors.info(`${colors.symbols.arrow} File ${type}: ${path.relative(process.cwd(), filePath)}`));
  }

  shouldIgnoreFile(filePath) {
    const ignoredPatterns = [/node_modules/, /\.git/, /\.db/, /logs/, /\.env/, /\.DS_Store/, /Thumbs\.db/, /\.tmp/, /\.cache/, /package-lock\.json/, /\.lock/, /\.log/];
    return ignoredPatterns.some(pattern => pattern.test(filePath));
  }

  clearModuleCache(filePath) {
    try {
      const normalizedPath = path.resolve(filePath);
      const fileName = path.basename(filePath, '.mjs');
      
      if (typeof require !== 'undefined' && require.cache) {
        Object.keys(require.cache).forEach(key => {
          if (key.includes(normalizedPath) || key.includes(fileName) || key.includes(filePath)) {
            delete require.cache[key];
          }
        });
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Cache clear error:`), error.message);
    }
  }

  async reloadCommand(filePath, type) {
    const commandName = path.basename(filePath, '.mjs');
    
    try {
      this.clearModuleCache(filePath);
      
      if (this.client.commandHandler) {
        this.client.commandHandler.prefixCommands.delete(commandName);
        this.client.commandHandler.slashCommands.delete(commandName);
      }
      
      if (type === 'deleted') {
        console.log(colors.warning(`${colors.symbols.warning} Command deleted: ${commandName}`));
        return;
      }
      
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const fileUrl = pathToFileURL(filePath).href;
      const timestamp = Date.now();
      const command = await import(`${fileUrl}?t=${timestamp}`);
      
      if (command.default && this.client.commandHandler) {
        const newCommandName = command.default.name || command.default.data?.name;
        
        if (command.default.data) {
          this.client.commandHandler.slashCommands.set(command.default.data.name, command.default);
          console.log(colors.success(`${colors.symbols.check} Slash command reloaded: ${newCommandName}`));
        } else {
          this.client.commandHandler.prefixCommands.set(command.default.name, command.default);
          if (command.default.aliases) {
            command.default.aliases.forEach(alias => {
              this.client.commandHandler.prefixCommands.set(alias, command.default);
            });
          }
          console.log(colors.success(`${colors.symbols.check} Prefix command reloaded: ${newCommandName}`));
        }
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Command reload error:`), error.message);
    }
  }

  getStats() {
    return {
      isWatching: this.isWatching,
      timeoutCount: this.reloadTimeouts.size,
      activeTimeouts: Array.from(this.reloadTimeouts.keys())
    };
  }

  clearAllCache() {
    try {
      if (typeof require !== 'undefined' && require.cache) {
        Object.keys(require.cache).forEach(key => {
          delete require.cache[key];
        });
      }
      console.log(colors.success(`${colors.symbols.check} All module cache cleared`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Cache clear error:`), error.message);
    }
  }

  restartWatching() {
    console.log(colors.info(`${colors.symbols.arrow} Restarting file watcher...`));
    this.stopWatching();
    setTimeout(() => {
      this.startWatching();
    }, 1000);
  }
}

export default FileReloader;
