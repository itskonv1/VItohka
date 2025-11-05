import mongoose from "mongoose";

const EntitySchema = new mongoose.Schema({
  id: { type: String, required: true, index: true },
  type: { type: String, required: true, index: true },
  name: { type: String, default: '' },
  source: { type: String, required: true, index: true },
  ownerRef: { type: String, index: true },
  stats: { type: Object, default: {} },
  meta: { type: Object, default: {} },
  deletedAt: { type: Date, default: null, index: true },
  version: { type: Number, default: 0 }
}, { 
  timestamps: true,
  collection: 'entities'
});

EntitySchema.index({ type: 1, id: 1, source: 1 }, { unique: true });
EntitySchema.index({ type: 1, source: 1, deletedAt: 1 });
EntitySchema.index({ type: 1, deletedAt: 1 });
EntitySchema.index({ source: 1, deletedAt: 1 });
EntitySchema.index({ ownerRef: 1, deletedAt: 1 });
EntitySchema.index({ type: 1, 'meta.guildId': 1, deletedAt: 1 });
EntitySchema.index({ 'meta.guildId': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.userId': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.channelId': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.ownerId': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.status': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.roles': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.bot': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.managed': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ 'meta.features': 1, type: 1, deletedAt: 1 });
EntitySchema.index({ name: 'text', id: 'text' });
EntitySchema.index({ createdAt: -1 });
EntitySchema.index({ updatedAt: -1 });

EntitySchema.pre('findOneAndUpdate', function(next) {
  const update = this.getUpdate() || {};
  if (!update.$inc) update.$inc = {};
  update.$inc.version = 1;
  this.setUpdate(update);
  next();
});

EntitySchema.methods.isDeleted = function() {
  return this.deletedAt !== null;
};

EntitySchema.methods.softDelete = function() {
  this.deletedAt = new Date();
  return this.save();
};

EntitySchema.methods.restore = function() {
  this.deletedAt = null;
  return this.save();
};

EntitySchema.statics.findByType = function(type, filter = {}) {
  return this.find({ type, deletedAt: null, ...filter });
};

EntitySchema.statics.findBySource = function(source, filter = {}) {
  return this.find({ source, deletedAt: null, ...filter });
};

EntitySchema.statics.countByType = function(type, filter = {}) {
  return this.countDocuments({ type, deletedAt: null, ...filter });
};

EntitySchema.virtual('isActive').get(function() {
  return this.deletedAt === null;
});

EntitySchema.set('toJSON', { virtuals: true });
EntitySchema.set('toObject', { virtuals: true });

export default mongoose.models.Entity || mongoose.model('Entity', EntitySchema);
