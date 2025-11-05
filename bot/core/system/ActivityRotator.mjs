import { ActivityType } from "discord.js";

export default class ActivityRotator {
  constructor(client) {
    this.client = client;
    this.activities = [
      { name: 'Checking servers...', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' },
      { name: 'Monitoring voice channels', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' },
      { name: 'Analyzing user activity', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' },
      { name: 'Tracking member joins', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' },
      { name: 'Protecting your server', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' },
      { name: 'Gathering intelligence', type: ActivityType.Streaming, url: 'https://twitch.tv/tohka' }
    ];
    this.currentIndex = 0;
    this.interval = null;
  }

  start(intervalMs = 30000) {
    if (this.interval) return;

    this.setActivity();
    this.interval = setInterval(() => this.setActivity(), intervalMs);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  setActivity() {
    const activity = this.activities[this.currentIndex];
    this.client.user.setActivity(activity.name, {
      type: activity.type,
      url: activity.url
    });
    this.currentIndex = (this.currentIndex + 1) % this.activities.length;
  }

  addActivity(name, type = ActivityType.Streaming, url = 'https://twitch.tv/tohka') {
    this.activities.push({ name, type, url });
  }

  removeActivity(name) {
    this.activities = this.activities.filter(a => a.name !== name);
  }

  setCustomActivity(name, type = ActivityType.Streaming, url = 'https://twitch.tv/tohka') {
    this.stop();
    this.client.user.setActivity(name, { type, url });
  }
}
