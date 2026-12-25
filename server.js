import express from 'express';
import { load } from './lib/repo.js';
import { explain } from './lib/explain.js';

try { process.loadEnvFile(); } catch { /* .env is optional */ }

const app = express();
app.use(express.static('public'));
app.use('/three', express.static('node_modules/three'));

const handle = fn => async (req, res) => {
  try { res.json(await fn(req.query)); }
  catch (err) { res.status(400).json({ error: err.message }); }
};

app.get('/api/city', handle(async ({ repo }) => {
  const { files, skipped } = await load(repo);
  return { files, skipped };
}));
app.get('/api/explain', handle(async ({ repo, file }) => explain(await load(repo), file)));

const port = process.env.PORT || 3000;
app.listen(port, '127.0.0.1', () => console.log(`Git City is open at http://localhost:${port}`));
