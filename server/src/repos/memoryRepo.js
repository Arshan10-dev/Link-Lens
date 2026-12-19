// In-memory repository. Used by the automated tests only; production always uses MongoDB.
import crypto from 'node:crypto';

const newId = () => crypto.randomBytes(12).toString('hex');

export function createMemoryRepo() {
  const users = new Map();
  const invs = new Map();
  const light = ({ result, ...r }) => ({ ...r });
  return {
    async createUser(d) {
      if ([...users.values()].some((u) => u.email === d.email.toLowerCase())) { const e = new Error('dup'); e.code = 11000; throw e; }
      const u = { id: newId(), labProgress: {}, ...d, email: d.email.toLowerCase(), createdAt: new Date() };
      users.set(u.id, u);
      return { ...u };
    },
    async findUserByEmail(email) { const u = [...users.values()].find((x) => x.email === email.toLowerCase()); return u ? { ...u } : null; },
    async findUserById(id) { const u = users.get(id); return u ? { ...u } : null; },
    async updateUser(id, patch) { const u = users.get(id); if (!u) return null; Object.assign(u, patch); return { ...u }; },

    async createInvestigation(d) { const i = { reviewStatus: 'unreviewed', notes: '', ...d, id: newId(), createdAt: new Date(), updatedAt: new Date() }; invs.set(i.id, i); return { ...i }; },
    async getInvestigation(userId, id) { const i = invs.get(id); return i && i.userId === userId ? { ...i } : null; },
    async listInvestigations(userId, { type, level, reviewStatus, q, page = 1, limit = 20 } = {}) {
      let a = [...invs.values()].filter((i) => i.userId === userId && (!type || i.type === type) && (!level || i.level === level) && (!reviewStatus || i.reviewStatus === reviewStatus));
      if (q) a = a.filter((i) => `${i.target} ${i.host}`.toLowerCase().includes(q.toLowerCase()));
      a.sort((x, y) => y.createdAt - x.createdAt);
      return { items: a.slice((page - 1) * limit, page * limit).map(light), total: a.length };
    },
    async updateInvestigation(userId, id, patch) { const i = invs.get(id); if (!i || i.userId !== userId) return null; Object.assign(i, patch, { updatedAt: new Date() }); return { ...i }; },
    async deleteInvestigation(userId, id) { const i = invs.get(id); if (!i || i.userId !== userId) return false; invs.delete(id); return true; },
    async deleteAllInvestigations(userId) { let n = 0; for (const [k, v] of invs) if (v.userId === userId) { invs.delete(k); n++; } return n; },
    async countInvestigations(userId) { return [...invs.values()].filter((i) => i.userId === userId).length; },
    async recentLight(userId, limit = 500, since) { return [...invs.values()].filter((i) => i.userId === userId && (!since || i.createdAt >= since)).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit).map(light); },
  };
}
