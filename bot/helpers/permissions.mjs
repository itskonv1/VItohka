export default class Permissions {
  static canExecute(user, command) {
    if (!user || !command) return false;
    if (Array.isArray(command.devOnly) && command.devOnly.length > 0) {
      return command.devOnly.includes(user.id);
    }
    if (command.devOnly === true) return false;
    if (Array.isArray(command.requiredRoles) && user.roles) {
      const userRoles = new Set(user.roles.map(r => r.id || r));
      return command.requiredRoles.some(r => userRoles.has(r));
    }
    return true;
  }
}