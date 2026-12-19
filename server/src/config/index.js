import 'dotenv/config';

const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

export function loadConfig(env = process.env) {
  return {
    env: env.NODE_ENV || 'development',
    port: Number(env.PORT) || 5000,
    mongoUri: env.MONGODB_URI || '',
    jwtSecret: env.JWT_SECRET || '',
    jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
    bcryptRounds: 12,
    clientOrigins: (env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
    allowActiveChecks: bool(env.ALLOW_ACTIVE_CHECKS, true),
    rdapEnabled: bool(env.RDAP_ENABLED, true),
    rateLimit: true,
    keys: {
      safeBrowsing: env.GOOGLE_SAFE_BROWSING_API_KEY || '',
      virusTotal: env.VIRUSTOTAL_API_KEY || '',
      urlhaus: env.URLHAUS_AUTH_KEY || '',
      gemini: env.GEMINI_API_KEY || '',
    },
  };
}

export function assertConfig(cfg) {
  const problems = [];
  if (!cfg.mongoUri) problems.push('MONGODB_URI is not set');
  if (!cfg.jwtSecret || cfg.jwtSecret.length < 32) problems.push('JWT_SECRET must be at least 32 characters');
  if (problems.length) throw new Error(`Invalid configuration: ${problems.join('; ')}. Copy .env.example to .env and fill it in.`);
}
