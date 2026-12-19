import { describe, it, expect } from 'vitest';
import http from 'node:http';
import { isPrivateIp, assertPublicTarget, BlockedTargetError } from '../src/security/ssrf.js';
import { traceRedirects } from '../src/security/safeFetch.js';

describe('isPrivateIp', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.5.5', '172.31.255.255', '192.168.0.10', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fc00::1', 'fd12:3456::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '2002:7f00:1::1', '64:ff9b::7f00:1', 'ff02::1', '2001:db8::1', 'not-an-ip'])('blocks %s', (ip) => expect(isPrivateIp(ip)).toBe(true));
  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('allows %s', (ip) => expect(isPrivateIp(ip)).toBe(false));
});

describe('assertPublicTarget', () => {
  const pub = async () => [{ address: '93.184.216.34', family: 4 }];
  const code = async (u, lookup = pub) => assertPublicTarget(new URL(u), { lookup }).catch((e) => e);
  it('rejects non-http schemes, credentials and odd ports', async () => {
    expect((await code('ftp://example.com/')).code).toBe('BAD_SCHEME');
    expect((await code('http://user:pw@example.com/')).code).toBe('CREDENTIALS');
    expect((await code('http://example.com:22/')).code).toBe('BAD_PORT');
    expect((await code('http://example.com:6379/')).code).toBe('BAD_PORT');
  });
  it('rejects internal names and private literals, including obfuscated forms', async () => {
    expect((await code('http://localhost/')).code).toBe('INTERNAL_NAME');
    expect((await code('http://service.internal/')).code).toBe('INTERNAL_NAME');
    expect((await code('http://127.0.0.1/')).code).toBe('PRIVATE_IP');
    expect((await code('http://2130706433/')).code).toBe('PRIVATE_IP'); // decimal form normalised by the URL parser
    expect((await code('http://0x7f.1/')).code).toBe('PRIVATE_IP');
    expect((await code('http://[::1]/')).code).toBe('PRIVATE_IP');
    expect((await code('http://169.254.169.254/latest/meta-data')).code).toBe('PRIVATE_IP');
  });
  it('rejects hosts whose DNS answer includes any private address (rebinding style)', async () => {
    const e = await code('http://evil.test/', async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }]);
    expect(e).toBeInstanceOf(BlockedTargetError);
    expect(e.code).toBe('PRIVATE_RESOLUTION');
  });
  it('fails closed on DNS errors and accepts public hosts', async () => {
    expect((await code('http://nx.test/', async () => { throw Object.assign(new Error('x'), { code: 'ENOTFOUND' }); })).code).toBe('DNS_FAILED');
    expect(await assertPublicTarget(new URL('https://example.com/'), { lookup: pub })).toEqual([{ address: '93.184.216.34', family: 4 }]);
  });
});

describe('traceRedirects', () => {
  it('never contacts private targets', async () => {
    const t = await traceRedirects('http://127.0.0.1:8080/');
    expect(t.blocked).toBe(true);
    expect(t.hops[0].error).toBe('PRIVATE_IP');
  });
  it('does not describe a plain DNS failure as a safety-guard block', async () => {
    const assertTarget = async () => { const { BlockedTargetError: B } = await import('../src/security/ssrf.js'); throw new B('Host could not be resolved (ENOTFOUND).', 'DNS_FAILED'); };
    const t = await traceRedirects('http://example.com/', { assertTarget });
    expect(t.blocked).toBeFalsy();
    expect(t.hops[0]).toMatchObject({ blocked: false, error: 'DNS_FAILED' });
  });
  it('follows redirects with a hop limit and re-validates every hop', async () => {
    const server = http.createServer((req, res) => {
      if (req.url === '/a') { res.writeHead(302, { Location: '/b' }); return res.end(); }
      if (req.url === '/b') { res.writeHead(302, { Location: 'http://169.254.169.254/' }); return res.end(); }
      res.writeHead(200); res.end('x');
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const seen = [];
    // Test-only target guard: allow the local test server, block everything else with the real guard.
    const assertTarget = async (u) => {
      seen.push(u.href);
      if (u.hostname === '127.0.0.1' && Number(u.port) === port) return [{ address: '127.0.0.1', family: 4 }];
      return assertPublicTarget(u);
    };
    const t = await traceRedirects(`http://127.0.0.1:${port}/a`, { assertTarget });
    server.close();
    expect(t.hops.map((h) => h.status ?? h.error)).toEqual([302, 302, 'PRIVATE_IP']);
    expect(t.blocked).toBe(true);
    expect(seen).toHaveLength(3);
  });
});
