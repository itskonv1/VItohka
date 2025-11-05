import DataManager from '../../managers/dataManager.mjs';
import CommandHandler from '../../handlers/commandHandler.mjs';
import EventHandler from '../../handlers/eventHandler.mjs';
import PrefixHandler from '../../handlers/prefixHandler.mjs';
import TokenHandler from '../../handlers/tokenHandler.mjs';
import AIManager from '../../managers/aiManager.mjs';
import CooldownManager from '../../helpers/Cooldown.mjs';
import colors from '../logger/Logger.mjs';
class Loader {
  constructor(client) {
    this.client = client;
    this.handlers = {};
    this.dataManager = new DataManager(client);
    this.cooldownManager = new CooldownManager();
    this.aiManager = new AIManager(client);
  }
  async loadAll() {
    try {
      this.handlers.commandHandler = new CommandHandler(this.client);
      this.handlers.eventHandler = new EventHandler(this.client);
      this.handlers.prefixHandler = new PrefixHandler(this.client);
      this.handlers.tokenHandler = new TokenHandler(this.client);
      
      const [commandsResult, eventsResult] = await Promise.allSettled([
        this.handlers.commandHandler.loadCommands(),
        this.handlers.eventHandler.loadEvents()
      ]);
      
      this.handleLoadResult('Commands', commandsResult);
      this.handleLoadResult('Events', eventsResult);
      
      this.client.commandHandler = this.handlers.commandHandler;
      this.client.eventHandler = this.handlers.eventHandler;
      this.client.prefixHandler = this.handlers.prefixHandler;
      this.client.aiManager = this.aiManager;
      this.client.dataManager = this.dataManager;
      this.client.cooldowns = this.cooldownManager;
      const tokensResult = await this.handlers.tokenHandler.loadTokens();
      this.handleLoadResult('Tokens', { status: tokensResult ? 'fulfilled' : 'rejected' });
      this.client.tokenHandler = this.handlers.tokenHandler;
      
      this.dataManager.startAutoSync(900000);
      console.log(colors.success(`${colors.symbols.check} Auto-sync scheduled`));
      
      return true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Loader failed:`), error.message);
      throw error;
    }
  }
  handleLoadResult(type, result) {
    if (result.status === 'rejected') {
      console.error(colors.error(`${colors.symbols.cross} ${type} loading failed:`), result.reason.message);
    } else {
      console.log(colors.success(`${colors.symbols.check} ${type} loaded`));
    }
  }
  getHandler(name) {
    return this.handlers[name];
  }
  getAllHandlers() {
    return this.handlers;
  }
}
export const loadAll = async (client) => {
  const loader = new Loader(client);
  return await loader.loadAll();
};
export default Loader;
