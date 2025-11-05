import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import colors from '../logger/Logger.mjs';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
class ThemeLoader {
  constructor() {
    this.themes = { images: {}, emojis: {} };
    this.images = {};
    this.emojis = {};
    this.loadThemes();
  }
  loadThemes() {
    this.loadImages();
    this.loadEmojis();
    this.setupEasyAccess();
  }
  loadImages() {
    try {
      const imagesPath = path.join(__dirname, '../../theme/images');
      const imageFiles = fs.readdirSync(imagesPath).filter(file => file.endsWith('.json'));
      for (const file of imageFiles) {
        const filePath = path.join(imagesPath, file);
        const themeName = path.basename(file, '.json');
        const images = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        this.themes.images[themeName] = images;
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error loading images:`), error.message);
    }
  }
  loadEmojis() {
    try {
      const emojisPath = path.join(__dirname, '../../theme/emojis');
      const emojiFiles = fs.readdirSync(emojisPath).filter(file => file.endsWith('.json'));
      for (const file of emojiFiles) {
        const filePath = path.join(emojisPath, file);
        const themeName = path.basename(file, '.json');
        const emojis = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        this.themes.emojis[themeName] = emojis;
      }
    } catch (error) {
      console.error(colors.error(`${colors.symbols.cross} Error loading emojis:`), error.message);
    }
  }
  setupEasyAccess() {
    this.images = this.themes.images.images || {};
    this.emojis = {
      ...this.themes.emojis.stylish,
      ...this.themes.emojis.action
    };
  }
  img(key) {
    return this.images[key] || null;
  }
  emoji(key) {
    return this.emojis[key] || null;
  }
  getImage(theme, key) {
    return this.themes.images[theme]?.[key] || null;
  }
  getEmoji(theme, key) {
    return this.themes.emojis[theme]?.[key] || null;
  }
  getAllImages(theme) {
    return this.themes.images[theme] || {};
  }
  getAllEmojis(theme) {
    return this.themes.emojis[theme] || {};
  }
  getAvailableThemes() {
    return {
      images: Object.keys(this.themes.images),
      emojis: Object.keys(this.themes.emojis)
    };
  }
  reloadThemes() {
    this.themes = { images: {}, emojis: {} };
    this.loadThemes();
  }
  getAll() {
    return {
      images: this.images,
      emojis: this.emojis,
      themes: this.themes
    };
  }
}
export default ThemeLoader;
