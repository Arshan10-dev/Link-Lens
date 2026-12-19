import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { assertPublicTarget, pinnedLookup, BlockedTargetError } from './ssrf.js';

const UA = 'LinkLens-Scanner/1.0 (security analysis; headers only, no page content is downloaded)';

function request(url, addresses, method, timeoutMs) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(
      {
        protocol: url.protocol,
        hostname: url.hostname.replace(/^\[|\]$/g, ''),
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method,
        headers: { 'User-Agent': UA, Accept: '*/*', Connection: 'close' },
        lookup: pinnedLookup(addresses),
        servername: url.hostname,
        agent: false,
        timeout: timeoutMs,
      },
      (res) => {
        const out = { status: res.statusCode, location: res.headers.location, server: res.headers.server, contentType: res.headers['content-type'] };
        res.destroy(); // never read the body
        resolve(out);
      },
    );
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    req.end();
  });
}

/**
 * Follows redirects manually with a hard hop limit. Every hop is re-validated against the SSRF guard
 * and the connection is pinned to the validated IP. Only response headers are read.
 */
export async function traceRedirects(startUrl, { maxHops = 5, timeoutMs = 5000, assertTarget = assertPublicTarget } = {}) {
  const hops = [];
  let current = new URL(startUrl);
  for (let i = 0; i <= maxHops; i++) {
    let addresses;
    try {
      addresses = await assertTarget(current);
    } catch (e) {
      if (e instanceof BlockedTargetError) {
        const dnsOnly = e.code === 'DNS_FAILED' || e.code === 'DNS_EMPTY';
        hops.push({ url: current.href, blocked: !dnsOnly, error: e.code, message: e.message });
        return { hops, finalUrl: current.href, truncated: false, blocked: !dnsOnly, failedAt: dnsOnly ? current.href : undefined };
      }
      throw e;
    }
    let res;
    try {
      res = await request(current, addresses, 'HEAD', timeoutMs);
      if (res.status === 405 || res.status === 501) res = await request(current, addresses, 'GET', timeoutMs);
    } catch (e) {
      hops.push({ url: current.href, error: e.code || e.message, tlsError: /CERT|TLS|SSL|ALTNAME/i.test(e.code || '') });
      return { hops, finalUrl: current.href, truncated: false, failedAt: current.href };
    }
    hops.push({ url: current.href, ip: addresses[0].address, ...res });
    if (res.status >= 300 && res.status < 400 && res.location) {
      if (i === maxHops) return { hops, finalUrl: current.href, truncated: true };
      try {
        current = new URL(res.location, current);
      } catch {
        return { hops, finalUrl: current.href, truncated: false };
      }
      continue;
    }
    return { hops, finalUrl: current.href, truncated: false };
  }
  return { hops, finalUrl: current.href, truncated: true };
}

/** Performs a TLS handshake only (no HTTP request) and reports certificate facts. */
export async function fetchCertificate(hostname, { timeoutMs = 5000, assertTarget = assertPublicTarget } = {}) {
  const addresses = await assertTarget(new URL(`https://${hostname}/`));
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: hostname, port: 443, servername: hostname, rejectUnauthorized: false, lookup: pinnedLookup(addresses), timeout: timeoutMs }, () => {
      const c = socket.getPeerCertificate();
      const out = {
        subject: c.subject?.CN || null,
        issuer: c.issuer?.O || c.issuer?.CN || null,
        validFrom: c.valid_from ? new Date(c.valid_from).toISOString() : null,
        validTo: c.valid_to ? new Date(c.valid_to).toISOString() : null,
        altNames: (c.subjectaltname || '').split(',').map((s) => s.trim().replace(/^DNS:/, '')).filter(Boolean).slice(0, 25),
        authorized: socket.authorized,
        authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
        protocol: socket.getProtocol(),
        ip: addresses[0].address,
      };
      socket.end();
      resolve(out);
    });
    socket.on('timeout', () => socket.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    socket.on('error', reject);
  });
}
