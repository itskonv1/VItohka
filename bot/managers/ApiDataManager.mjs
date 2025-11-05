class ApiDataManager {
  constructor() {
    this.endpoints = new Map();
    this.retryAttempts = 3;
    this.retryDelay = 1000;
  }
  addEndpoint(name, url, options = {}) {
    this.endpoints.set(name, {
      url,
      method: options.method || 'POST',
      headers: options.headers || {},
      timeout: options.timeout || 10000
    });
  }
  async sendData(endpointName, data) {
    const endpoint = this.endpoints.get(endpointName);
    if (!endpoint) {
      throw new Error(`Endpoint '${endpointName}' not found`);
    }
    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const response = await this.makeRequest(endpoint, data);
        return response;
      } catch (error) {
        if (attempt === this.retryAttempts) {
          throw error;
        }
        await this.delay(this.retryDelay * attempt);
      }
    }
  }
  async makeRequest(endpoint, data) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), endpoint.timeout);
    try {
      const response = await fetch(endpoint.url, {
        method: endpoint.method,
        headers: {
          'Content-Type': 'application/json',
          ...endpoint.headers
        },
        body: JSON.stringify(data),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  getEndpoints() {
    return Array.from(this.endpoints.keys());
  }
  removeEndpoint(name) {
    return this.endpoints.delete(name);
  }
  clearEndpoints() {
    this.endpoints.clear();
  }
}
export default ApiDataManager;
