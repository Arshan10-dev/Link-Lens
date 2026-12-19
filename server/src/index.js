import { loadConfig, assertConfig } from './config/index.js';
import { connectMongo } from './db/connect.js';
import { createMongoRepo } from './repos/mongoRepo.js';
import { createApp } from './app.js';

const cfg = loadConfig();
try {
  assertConfig(cfg);
  await connectMongo(cfg.mongoUri);
  console.log('[db] connected to MongoDB');
} catch (e) {
  console.error(`[startup] ${e.message}`);
  process.exit(1);
}
createApp({ repo: createMongoRepo(), cfg }).listen(cfg.port, () => console.log(`[api] LinkLens API listening on http://localhost:${cfg.port}`));
