import Entity from '../models/entities.mjs';

export default class EntityRepository {
  async upsertEntity(record) {
    const filter = { id: record.id, type: record.type, source: record.source };
    const update = { ...record, deletedAt: null };
    const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
    return await Entity.findOneAndUpdate(filter, update, opts).lean();
  }

  async getEntity(id, type, source = null) {
    const q = { id, type, deletedAt: null };
    if (source) q.source = source;
    return await Entity.findOne(q).lean();
  }

  async getEntityById(mongoId) {
    return await Entity.findById(mongoId).lean();
  }

  async listEntities(filter = {}) {
    const q = { ...filter, deletedAt: null };
    return await Entity.find(q).lean();
  }

  async listByType(type, filter = {}) {
    const q = { type, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async listBySource(source, filter = {}) {
    const q = { source, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async listByOwner(ownerRef, filter = {}) {
    const q = { ownerRef, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async listByTypeAndSource(type, source, filter = {}) {
    const q = { type, source, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async listByTypes(types = [], filter = {}) {
    const q = { type: { $in: types }, deletedAt: null, ...filter };
    return await Entity.find(q).lean();
  }

  async deleteEntity(id, type, source = null) {
    const q = { id, type };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async deleteMany(filter = {}) {
    const q = { ...filter };
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async hardDelete(id, type, source = null) {
    const q = { id, type };
    if (source) q.source = source;
    return await Entity.deleteMany(q);
  }

  async hardDeleteMany(filter = {}) {
    return await Entity.deleteMany(filter);
  }

  async restore(id, type, source = null) {
    const q = { id, type };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: null } });
  }

  async restoreMany(filter = {}) {
    return await Entity.updateMany(filter, { $set: { deletedAt: null } });
  }

  async listAll() {
    return await Entity.find({ deletedAt: null }).lean();
  }

  async listDeleted(filter = {}) {
    const q = { ...filter, deletedAt: { $ne: null } };
    return await Entity.find(q).lean();
  }

  async listPage(filter = {}, { limit = 50, after = null, sort = { _id: 1 }, select = null } = {}) {
    const q = { ...filter, deletedAt: null };
    if (after) q._id = { $gt: after };
    const query = Entity.find(q).sort(sort).limit(limit);
    if (select) query.select(select);
    const rows = await query.lean();
    const next = rows.length === limit ? rows[rows.length - 1]._id : null;
    return { rows, next };
  }

  async countEntities(filter = {}) {
    const q = { ...filter, deletedAt: null };
    return await Entity.countDocuments(q);
  }

  async countByType(type, filter = {}) {
    const q = { type, deletedAt: null, ...filter };
    return await Entity.countDocuments(q);
  }

  async countBySource(source, filter = {}) {
    const q = { source, deletedAt: null, ...filter };
    return await Entity.countDocuments(q);
  }

  async countByOwner(ownerRef, filter = {}) {
    const q = { ownerRef, deletedAt: null, ...filter };
    return await Entity.countDocuments(q);
  }

  async aggregateByType(filter = {}) {
    const q = { deletedAt: null, ...filter };
    return await Entity.aggregate([
      { $match: q },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
  }

  async aggregateBySource(filter = {}) {
    const q = { deletedAt: null, ...filter };
    return await Entity.aggregate([
      { $match: q },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
  }

  async aggregateByOwner(filter = {}) {
    const q = { deletedAt: null, ...filter };
    return await Entity.aggregate([
      { $match: q },
      { $group: { _id: '$ownerRef', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
  }

  async upsertMany(records = []) {
    if (!records.length) return { matched: 0 };
    const ops = records.map(r => ({
      updateOne: {
        filter: { id: r.id, type: r.type, source: r.source },
        update: { ...r, deletedAt: null },
        upsert: true
      }
    }));
    const res = await Entity.bulkWrite(ops);
    return res;
  }

  async updateEntity(id, type, source, update = {}) {
    const filter = { id, type, source };
    const updateDoc = { $set: update };
    return await Entity.findOneAndUpdate(filter, updateDoc, { new: true }).lean();
  }

  async updateManyEntities(filter = {}, update = {}) {
    const updateDoc = { $set: update };
    return await Entity.updateMany(filter, updateDoc);
  }

  async updateStats(id, type, source, stats = {}) {
    const filter = { id, type, source };
    const update = { $set: { stats } };
    return await Entity.findOneAndUpdate(filter, update, { new: true }).lean();
  }

  async updateMeta(id, type, source, meta = {}) {
    const filter = { id, type, source };
    const update = { $set: { meta } };
    return await Entity.findOneAndUpdate(filter, update, { new: true }).lean();
  }

  async incrementStat(id, type, source, statKey, value = 1) {
    const filter = { id, type, source };
    const update = { $inc: { [`stats.${statKey}`]: value } };
    return await Entity.findOneAndUpdate(filter, update, { new: true }).lean();
  }

  async search(searchText, types = [], filter = {}) {
    const q = {
      $or: [
        { name: { $regex: searchText, $options: 'i' } },
        { id: { $regex: searchText, $options: 'i' } }
      ],
      deletedAt: null,
      ...filter
    };
    if (types.length) q.type = { $in: types };
    return await Entity.find(q).limit(100).lean();
  }

  async findByMetaField(field, value, type = null, filter = {}) {
    const q = { [`meta.${field}`]: value, deletedAt: null, ...filter };
    if (type) q.type = type;
    return await Entity.find(q).lean();
  }

  async findByStatsField(field, value, type = null, filter = {}) {
    const q = { [`stats.${field}`]: value, deletedAt: null, ...filter };
    if (type) q.type = type;
    return await Entity.find(q).lean();
  }

  async exists(id, type, source = null) {
    const q = { id, type, deletedAt: null };
    if (source) q.source = source;
    const count = await Entity.countDocuments(q);
    return count > 0;
  }

  async getLatest(type, source = null, limit = 10) {
    const q = { type, deletedAt: null };
    if (source) q.source = source;
    return await Entity.find(q).sort({ createdAt: -1 }).limit(limit).lean();
  }

  async getOldest(type, source = null, limit = 10) {
    const q = { type, deletedAt: null };
    if (source) q.source = source;
    return await Entity.find(q).sort({ createdAt: 1 }).limit(limit).lean();
  }

  async cleanupDeleted(olderThanDays = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    const q = { deletedAt: { $ne: null, $lt: cutoffDate } };
    return await Entity.deleteMany(q);
  }

  async getStats() {
    const total = await Entity.countDocuments({ deletedAt: null });
    const deleted = await Entity.countDocuments({ deletedAt: { $ne: null } });
    const byType = await this.aggregateByType();
    const bySource = await this.aggregateBySource();
    return { total, deleted, byType, bySource };
  }

  async bulkDelete(ids = [], type, source = null) {
    const q = { id: { $in: ids }, type };
    if (source) q.source = source;
    return await Entity.updateMany(q, { $set: { deletedAt: new Date() } });
  }

  async bulkHardDelete(ids = [], type, source = null) {
    const q = { id: { $in: ids }, type };
    if (source) q.source = source;
    return await Entity.deleteMany(q);
  }

  async cloneEntity(id, type, source, newId, newSource = null) {
    const original = await this.getEntity(id, type, source);
    if (!original) return null;
    const clone = {
      ...original,
      _id: undefined,
      id: newId,
      source: newSource || source,
      createdAt: undefined,
      updatedAt: undefined
    };
    return await this.upsertEntity(clone);
  }
}
