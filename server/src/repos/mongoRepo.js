import mongoose from 'mongoose';
import { User, Investigation } from '../db/models.js';

const clean = (d) => {
  if (!d) return null;
  const { _id, __v, passwordHash, userId, createdAt, updatedAt, ...rest } = d;
  const out = { ...rest, id: String(_id), createdAt, updatedAt };
  if (userId) out.userId = String(userId);
  return out;
};
const userOut = (d) => (d ? { ...clean(d), passwordHash: d.passwordHash } : null);
const oid = (id) => (mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : null);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function createMongoRepo() {
  return {
    async ping() { await mongoose.connection.db.admin().ping(); return true; },
    async createUser(data) { return userOut((await User.create(data)).toObject()); },
    async findUserByEmail(email) { return userOut(await User.findOne({ email: email.toLowerCase() }).lean()); },
    async findUserById(id) { const o = oid(id); return o ? userOut(await User.findById(o).lean()) : null; },
    async updateUser(id, patch) { return userOut(await User.findByIdAndUpdate(oid(id), { $set: patch }, { new: true }).lean()); },

    async createInvestigation(data) { return clean((await Investigation.create({ ...data, userId: oid(data.userId) })).toObject()); },
    async getInvestigation(userId, id) { const o = oid(id); return o ? clean(await Investigation.findOne({ _id: o, userId: oid(userId) }).lean()) : null; },
    async listInvestigations(userId, { type, level, reviewStatus, q, page = 1, limit = 20 } = {}) {
      const f = { userId: oid(userId) };
      if (type) f.type = type;
      if (level) f.level = level;
      if (reviewStatus) f.reviewStatus = reviewStatus;
      if (q) f.$or = [{ target: { $regex: escapeRe(q), $options: 'i' } }, { host: { $regex: escapeRe(q), $options: 'i' } }];
      const [items, total] = await Promise.all([
        Investigation.find(f).select('-result').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Investigation.countDocuments(f),
      ]);
      return { items: items.map(clean), total };
    },
    async updateInvestigation(userId, id, patch) { const o = oid(id); return o ? clean(await Investigation.findOneAndUpdate({ _id: o, userId: oid(userId) }, { $set: patch }, { new: true }).lean()) : null; },
    async deleteInvestigation(userId, id) { const o = oid(id); return o ? (await Investigation.deleteOne({ _id: o, userId: oid(userId) })).deletedCount > 0 : false; },
    async deleteAllInvestigations(userId) { return (await Investigation.deleteMany({ userId: oid(userId) })).deletedCount; },
    async countInvestigations(userId) { return Investigation.countDocuments({ userId: oid(userId) }); },
    async recentLight(userId, limit = 500, since) {
      const f = { userId: oid(userId) };
      if (since) f.createdAt = { $gte: since };
      return (await Investigation.find(f).select('type target host score level reviewStatus createdAt').sort({ createdAt: -1 }).limit(limit).lean()).map(clean);
    },
  };
}
