import dns from 'node:dns/promises';
import net from 'node:net';

export class BlockedTargetError extends Error {
  constructor(message, code = 'BLOCKED_TARGET') {
    super(message);
    this.code = code;
  }
}

const V4_BLOCKS = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];
const toInt = (ip) => ip.split('.').reduce((a, o) => a * 256 + Number(o), 0);
const inBlock = (n, [base, bits]) => n >= toInt(base) && n < toInt(base) + 2 ** (32 - bits);

function parseV6(input) {
  let s = input.split('%')[0].toLowerCase();
  if (s.includes('.')) {
    const i = s.lastIndexOf(':');
    const v4 = s.slice(i + 1);
    if (!net.isIPv4(v4)) return null;
    const n = toInt(v4);
    s = `${s.slice(0, i + 1)}${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const parts = s.split('::');
  if (parts.length > 2) return null;
  const head = parts[0] ? parts[0].split(':') : [];
  const tail = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
  let groups;
  if (parts.length === 1) groups = head;
  else {
    const fill = 8 - head.length - tail.length;
    if (fill < 0) return null;
    groups = [...head, ...Array(fill).fill('0'), ...tail];
  }
  if (groups.length !== 8) return null;
  const nums = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return nums.some(Number.isNaN) ? null : nums;
}

/** True when the address is not safe to contact (private, loopback, link-local, reserved, malformed). Fails closed. */
export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const n = toInt(ip);
    return V4_BLOCKS.some((b) => inBlock(n, b));
  }
  if (!net.isIPv6(ip)) return true;
  const g = parseV6(ip);
  if (!g) return true;
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return isPrivateIp(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`);
  if (g.slice(0, 6).every((x) => x === 0)) return true; // ::, ::1, IPv4-compatible
  if ((g[0] & 0xfe00) === 0xfc00) return true; // unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  if (g[0] === 0x2002) return true; // 6to4
  if (g[0] === 0x0064 && g[1] === 0xff9b) return true; // NAT64
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true; // discard
  return false;
}

const BLOCKED_NAMES = ['localhost', 'metadata.google.internal'];
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.localdomain', '.lan', '.home', '.corp', '.intranet', '.arpa'];
export const ALLOWED_PORTS = new Set([80, 443, 8080, 8443]);

/**
 * Validates a URL for active contact and resolves it. Returns public addresses to pin the connection to.
 * Guards: scheme, credentials, port allow-list, internal names, private/reserved IPs (checked on every resolved address).
 */
export async function assertPublicTarget(url, { lookup = dns.lookup } = {}) {
  if (!(url instanceof URL)) url = new URL(url);
  if (!['http:', 'https:'].includes(url.protocol)) throw new BlockedTargetError('Only http and https targets are allowed.', 'BAD_SCHEME');
  if (url.username || url.password) throw new BlockedTargetError('URLs with embedded credentials are not contacted.', 'CREDENTIALS');
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  if (!ALLOWED_PORTS.has(port)) throw new BlockedTargetError(`Port ${port} is not allowed for live checks.`, 'BAD_PORT');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (BLOCKED_NAMES.includes(host) || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) throw new BlockedTargetError('Internal host names are not contacted.', 'INTERNAL_NAME');
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new BlockedTargetError('Private or reserved IP addresses are not contacted.', 'PRIVATE_IP');
    return [{ address: host, family: net.isIPv6(host) ? 6 : 4 }];
  }
  let addresses;
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch (e) {
    throw new BlockedTargetError(`Host could not be resolved (${e.code || 'DNS error'}).`, 'DNS_FAILED');
  }
  if (!addresses.length) throw new BlockedTargetError('Host has no addresses.', 'DNS_EMPTY');
  if (addresses.some((a) => isPrivateIp(a.address))) throw new BlockedTargetError('Host resolves to a private or reserved address.', 'PRIVATE_RESOLUTION');
  return addresses;
}

/** A net/tls `lookup` function that always returns the already-validated address (defeats DNS rebinding). */
export function pinnedLookup(addresses) {
  const a = addresses[0];
  return (_host, opts, cb) => {
    if (typeof opts === 'function') cb = opts;
    if (opts && opts.all) cb(null, [{ address: a.address, family: a.family }]);
    else cb(null, a.address, a.family);
  };
}
