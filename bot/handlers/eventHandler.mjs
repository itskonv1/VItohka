import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import colors from '../core/logger/Logger.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * EventHandler - Manages Discord bot events
 * @class
 */
class EventHandler {
  /**
   * Creates a new EventHandler instance
   * @param {Object} client - The Discord client instance
   */
  constructor(client) {
    this.client = client;
    this.events = new Map();
  }
  /**
   * Validates event structure
   * @param {Object} event - The event object to validate
   * @param {string} filePath - Path to the event file for error context
   * @returns {boolean} - Whether the event is valid
   */
  validateEvent(event, filePath) {
    if (!event || typeof event !== 'object') {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid event export in ${path.basename(filePath)}: Not an object`));
      return false;
    }

    if (!event.name || typeof event.name !== 'string') {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid event in ${path.basename(filePath)}: Missing or invalid 'name' property`));
      return false;
    }

    if (typeof event.execute !== 'function') {
      console.warn(colors.warning(`${colors.symbols.exclamation} Invalid event in ${path.basename(filePath)}: Missing or invalid 'execute' function`));
      return false;
    }

    return true;
  }

  /**
   * Loads all events from the events directory
   * @returns {Promise<void>}
   */
  async loadEvents() {
    try {
      const eventsPath = path.join(__dirname, '../events');
      if (!fs.existsSync(eventsPath)) {
        console.log(colors.warning(`${colors.symbols.exclamation} Events directory not found at ${eventsPath}`));
        return;
      }
      
      console.log(colors.blue(`${colors.symbols.info} Starting event loading process...`));
      
      const rootEventFiles = fs.readdirSync(eventsPath).filter(file => 
        file.endsWith('.mjs') && fs.statSync(path.join(eventsPath, file)).isFile()
      );
      
      let loadedCount = 0;
      let errorCount = 0;
      
      for (const file of rootEventFiles) {
        try {
          const filePath = path.join(eventsPath, file);
          const fileURL = pathToFileURL(filePath).href;
          const eventModule = await import(fileURL);
          
          if (eventModule.default && Array.isArray(eventModule.default)) {
            // Handle array of events
            for (const event of eventModule.default) {
              if (!this.validateEvent(event, filePath)) {
                errorCount++;
                continue;
              }
              
              this.events.set(event.name, event);
              this.registerEvent(event);
              console.log(colors.blue(`${colors.symbols.check} Loaded event: ${event.name} (from ${file})`));
              loadedCount++;
            }
          }
          else if (eventModule.default && eventModule.default.name) {
            // Handle single event
            if (!this.validateEvent(eventModule.default, filePath)) {
              errorCount++;
              continue;
            }
            
            this.events.set(eventModule.default.name, eventModule.default);
            this.registerEvent(eventModule.default);
            console.log(colors.blue(`${colors.symbols.check} Loaded event: ${eventModule.default.name} (from ${file})`));
            loadedCount++;
          }
          else {
            console.warn(colors.warning(`${colors.symbols.exclamation} Invalid event structure in ${file}: No valid event found`));
            errorCount++;
          }
        } catch (error) {
          console.error(colors.error(`${colors.symbols.cross} Error loading event ${file}:`), error.message);
          console.error(colors.error(`  File path: ${path.join(eventsPath, file)}`));
          console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
          errorCount++;
        }
      }
      
      console.log(colors.green(`${colors.symbols.check} Event loading completed: ${loadedCount} successful, ${errorCount} failed`));
      console.log(colors.blue(`${colors.symbols.info} Total events loaded: ${this.events.size}`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Fatal error in event loading process:`), error.message);
      console.error(colors.error(`  Error location: ${error.stack?.split('\n')[1] || 'Unknown'}`));
      throw error;
    }
  }
  /**
   * Registers an event with the Discord client
   * @param {Object} event - The event object to register
   * @returns {boolean} - Whether the event was successfully registered
   */
  registerEvent(event) {
    try {
      if (!event || !event.name || typeof event.execute !== 'function') {
        console.warn(colors.warning(`${colors.symbols.exclamation} Cannot register event: Invalid event structure`));
        return false;
      }

      const eventHandler = async (...args) => {
        try {
          await event.execute(...args, this.client);
        } catch (error) {
          console.error(colors.error(`${colors.symbols.cross} Error in event ${event.name}:`), error.message);
          console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
        }
      };

      if (event.once) {
        this.client.once(event.name, eventHandler);
        console.log(colors.blue(`${colors.symbols.info} Registered once event: ${event.name}`));
      } else {
        this.client.on(event.name, eventHandler);
        console.log(colors.blue(`${colors.symbols.info} Registered event: ${event.name}`));
      }
      
      return true;
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error registering event ${event?.name || 'unknown'}:`), error.message);
      return false;
    }
  }

  /**
   * Gets an event by name
   * @param {string} name - The event name
   * @returns {Object|null} - The event object or null if not found
   */
  getEvent(name) {
    return this.events.get(name);
  }

  /**
   * Gets all loaded events
   * @returns {Array} - Array of all event objects
   */
  getAllEvents() {
    return Array.from(this.events.values());
  }

  /**
   * Gets event statistics
   * @returns {Object} - Statistics about loaded events
   */
  getEventStats() {
    const events = this.getAllEvents();
    const stats = {
      total: events.length,
      once: events.filter(e => e.once).length,
      regular: events.filter(e => !e.once).length,
      byName: {}
    };

    events.forEach(event => {
      stats.byName[event.name] = {
        once: event.once || false,
        hasExecute: typeof event.execute === 'function'
      };
    });

    return stats;
  }

  /**
   * Reloads all events
   * @returns {Promise<void>}
   */
  async reloadEvents() {
    try {
      console.log(colors.blue(`${colors.symbols.info} Reloading all events...`));
      
      // Remove all existing event listeners
      this.events.forEach((event, name) => {
        this.client.removeAllListeners(name);
      });
      
      // Clear events map
      this.events.clear();
      
      // Reload events
      await this.loadEvents();
      
      console.log(colors.green(`${colors.symbols.check} Event reload completed successfully`));
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error reloading events:`), error.message);
      console.error(colors.error(`  Error details: ${error.stack?.split('\n')[1] || 'Unknown error location'}`));
      throw error;
    }
  }
}
export default EventHandler;
