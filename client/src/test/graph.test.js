import { describe, it, expect } from 'vitest';
import { deriveStages, buildFlow, nextStageId, STAGE_DEFS, radialLayout } from '../components/graph/graphUtils.js';
import { timeAgo, truncate } from '../lib/format.js';
import { toApiError } from '../services/http.js';

const result = { stages: [
  { id: 'submitted', status: 'completed', summary: 'a' }, { id: 'structure', status: 'warning', summary: 'b' }, { id: 'domain', status: 'failed', summary: 'c' },
  { id: 'reputation', status: 'unavailable', summary: 'd' }, { id: 'findings', status: 'warning', summary: 'e' }, { id: 'assessment', status: 'warning', summary: 'f' },
] };

describe('deriveStages', () => {
  it('idle: every stage waits and none is completed', () => {
    const s = deriveStages({});
    expect(s).toHaveLength(STAGE_DEFS.length);
    expect(s.every((x) => x.status === 'waiting')).toBe(true);
  });
  it('pending: every stage is analyzing, none completed', () => {
    expect(deriveStages({ pending: true }).every((x) => x.status === 'analyzing')).toBe(true);
  });
  it('result: statuses are exactly what the server reported', () => {
    expect(deriveStages({ result }).map((s) => s.status)).toEqual(['completed', 'warning', 'failed', 'unavailable', 'warning', 'warning']);
  });
  it('missing stage in a response is waiting, not completed', () => {
    const s = deriveStages({ result: { stages: result.stages.slice(0, 2) } });
    expect(s.slice(2).every((x) => x.status === 'waiting')).toBe(true);
  });
  it('error: first stage failed, others did not run, none completed', () => {
    const s = deriveStages({ error: { message: 'boom' } });
    expect(s[0]).toMatchObject({ status: 'failed', summary: 'boom' });
    expect(s.slice(1).every((x) => x.status === 'waiting')).toBe(true);
  });
});

describe('buildFlow', () => {
  it('animates an edge only while the target is analyzing after an active source', () => {
    const stages = deriveStages({ result }).map((s, i) => (i === 3 ? { ...s, status: 'analyzing' } : s));
    const { edges, nodes } = buildFlow(stages, 'domain', () => {});
    expect(edges.find((e) => e.target === 'reputation').animated).toBe(true);
    expect(edges.filter((e) => e.animated)).toHaveLength(1);
    expect(nodes.find((n) => n.id === 'domain').data.selected).toBe(true);
    expect(nodes).toHaveLength(6);
    expect(edges).toHaveLength(5);
  });
  it('clamps keyboard navigation at both ends', () => {
    const s = deriveStages({});
    expect(nextStageId(s, 'assessment', 1)).toBe('assessment');
    expect(nextStageId(s, 'submitted', -1)).toBe('submitted');
    expect(nextStageId(s, 'structure', 1)).toBe('domain');
  });
  it('lays out only the nodes it is given', () => {
    const pos = radialLayout([{ id: 'domain' }, { id: 'a' }, { id: 'b' }]);
    expect(Object.keys(pos).sort()).toEqual(['a', 'b', 'domain']);
  });
});

describe('helpers', () => {
  it('formats relative times and truncates', () => {
    expect(timeAgo(new Date(Date.now() - 5000))).toBe('just now');
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000))).toBe('3 h ago');
    expect(truncate('abcdefghij', 5)).toBe('abcd…');
  });
  it('maps network failures to an honest message', () => {
    expect(toApiError({ message: 'Network Error' })).toMatchObject({ code: 'NETWORK', network: true });
    expect(toApiError({ response: { status: 400, data: { error: { message: 'bad', code: 'X' } } } })).toMatchObject({ message: 'bad', code: 'X', status: 400 });
    expect(toApiError({ code: 'ECONNABORTED' }).code).toBe('TIMEOUT');
  });
});
