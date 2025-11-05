class CooldownManager {
  constructor() {
    this.cooldowns = new Map();
    this.defaultCooldown = 5000;
  }
  
  checkCooldown(type, userId, commandName) {
    const key = `${type}_${userId}_${commandName}`;
    const expiresAt = this.cooldowns.get(key);
    
    if (!expiresAt) {
      return { onCooldown: false };
    }
    
    if (Date.now() >= expiresAt) {
      this.cooldowns.delete(key);
      return { onCooldown: false };
    }
    
    const remaining = expiresAt - Date.now();
    return { 
      onCooldown: true, 
      remaining: Math.ceil(remaining / 1000) 
    };
  }
  
  setCooldown(type, userId, commandName, duration = this.defaultCooldown) {
    const key = `${type}_${userId}_${commandName}`;
    const expiresAt = Date.now() + duration;
    this.cooldowns.set(key, expiresAt);
  }
  
  isOnCooldown(key) {
    const expiresAt = this.cooldowns.get(key);
    if (!expiresAt) return false;
    if (Date.now() >= expiresAt) {
      this.cooldowns.delete(key);
      return false;
    }
    return true;
  }
  
  getCooldownTime(key) {
    const expiresAt = this.cooldowns.get(key);
    if (!expiresAt) return 0;
    const remaining = expiresAt - Date.now();
    return Math.max(0, remaining);
  }
  
  clearCooldown(key) {
    this.cooldowns.delete(key);
  }
  
  clearAllCooldowns() {
    this.cooldowns.clear();
  }
  
  getCooldownStats() {
    const now = Date.now();
    const active = Array.from(this.cooldowns.entries())
      .filter(([key, expiresAt]) => now < expiresAt);
    return {
      active: active.length,
      total: this.cooldowns.size
    };
  }
}
export default CooldownManager;
