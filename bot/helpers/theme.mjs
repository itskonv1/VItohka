import ThemeLoader from '../core/loaders/ThemeLoader.mjs';
const themeLoader = new ThemeLoader();
const createProxy = (target) => {
  return new Proxy(target, {
    get(obj, prop) {
      if (obj[prop] !== undefined) {
        return obj[prop];
      }
      return null;
    }
  });
};
const emoji = createProxy(themeLoader.emojis);
const image = createProxy(themeLoader.images);
const color = 0x8B5CF6;
export const getImage = (theme, key) => themeLoader.getImage(theme, key);
export const getEmoji = (theme, key) => themeLoader.getEmoji(theme, key);
export const getAllImages = (theme) => themeLoader.getAllImages(theme);
export const getAllEmojis = (theme) => themeLoader.getAllEmojis(theme);
export const getAvailableThemes = () => themeLoader.getAvailableThemes();
export const reload = () => themeLoader.reloadThemes();
export const getAll = () => themeLoader.getAll();
export const loader = themeLoader;
export { emoji, image, color };
