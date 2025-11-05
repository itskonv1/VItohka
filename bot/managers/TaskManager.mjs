class TaskManager {
  constructor() {
    this.tasks = new Map();
    this.intervals = new Map();
    this.timeouts = new Map();
    this.isRunning = false;
  }
  start() {
    this.isRunning = true;
    console.log('TaskManager started');
  }
  stop() {
    this.isRunning = false;
    this.clearAllTasks();
    console.log('TaskManager stopped');
  }
  addTask(name, task, interval) {
    if (this.tasks.has(name)) {
      this.removeTask(name);
    }
    const taskId = setInterval(() => {
      if (this.isRunning) {
        task();
      }
    }, interval);
    this.tasks.set(name, { task, interval, id: taskId });
    this.intervals.set(name, taskId);
  }
  removeTask(name) {
    const task = this.tasks.get(name);
    if (task) {
      clearInterval(task.id);
      this.tasks.delete(name);
      this.intervals.delete(name);
    }
  }
  scheduleTask(name, task, delay) {
    if (this.timeouts.has(name)) {
      clearTimeout(this.timeouts.get(name));
    }
    const timeoutId = setTimeout(() => {
      if (this.isRunning) {
        task();
      }
      this.timeouts.delete(name);
    }, delay);
    this.timeouts.set(name, timeoutId);
  }
  clearAllTasks() {
    for (const [name, task] of this.tasks) {
      clearInterval(task.id);
    }
    for (const [name, timeoutId] of this.timeouts) {
      clearTimeout(timeoutId);
    }
    this.tasks.clear();
    this.intervals.clear();
    this.timeouts.clear();
  }
  getTaskStats() {
    return {
      running: this.isRunning,
      tasks: this.tasks.size,
      intervals: this.intervals.size,
      timeouts: this.timeouts.size
    };
  }
  getTasks() {
    return Array.from(this.tasks.keys());
  }
}
export default TaskManager;
