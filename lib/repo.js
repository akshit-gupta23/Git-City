import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';

const run = promisify(execFile);
const CACHE = path.resolve('.cache');
const MAX_FILES = 3000;
const SKIP = /(^|\/)(node_modules|vendor|dist|build|\.git)\/|\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|jar|woff2?|ttf|mp4|mp3|lock)$|package-lock\.json$/i;
const repos = new Map();

export function parseUrl(input = '') {
  const m = String(input).trim().match(/^(?:https?:\/\/)?(?:github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!m || /^\.+$/.test(m[2])) throw new Error('Enter a GitHub link like github.com/expressjs/express');
  return { owner: m[1], name: m[2], key: `${m[1]}/${m[2]}`.toLowerCase() };
}

const git = (args, cwd) => run('git', args, {
  cwd, timeout: 180000, maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
});

async function build({ owner, name, key }) {
  const dir = path.join(CACHE, key.replace('/', '__'));
  await fs.rm(dir, { recursive: true, force: true });
  try {
    // symlinks are disabled so a repo cannot point at files on this machine
    await git(['clone', '--depth', '300', '--single-branch', '-c', 'core.symlinks=false',
      `https://github.com/${owner}/${name}.git`, dir]);
  } catch {
    throw new Error('Could not clone. Check that the repository exists, is public and is not too large.');
  }

  const { stdout: log } = await git(['-c', 'core.quotePath=false', 'log', '--name-only',
    '--pretty=format:%x01%h%x09%as%x09%an%x09%s'], dir);
  const history = new Map();
  for (const block of log.split('\x01').slice(1)) {
    const [head, ...files] = block.split('\n');
    const [hash, date, author, ...msg] = head.split('\t');
    for (const f of files.filter(Boolean)) {
      if (!history.has(f)) history.set(f, []);
      history.get(f).push({ hash, date, author, message: msg.join(' ') });
    }
  }

  const { stdout } = await git(['ls-files', '-z'], dir);
  const all = stdout.split('\0').filter(f => f && !SKIP.test(f));
  const files = [];
  for (const file of all.slice(0, MAX_FILES)) {
    const full = path.join(dir, file);
    const stat = await fs.lstat(full).catch(() => null);
    if (!stat?.isFile() || stat.size > 500000) continue;
    const text = await fs.readFile(full, 'utf8');
    if (text.includes('\0')) continue;
    files.push({ path: file, lines: text.split('\n').length, commits: history.get(file)?.length || 0,
      last: history.get(file)?.[0]?.date || null });
  }
  return { dir, history, files, skipped: Math.max(0, all.length - MAX_FILES), notes: new Map() };
}

export function load(url) {
  const id = parseUrl(url);
  if (!repos.has(id.key)) {
    const job = build(id);
    repos.set(id.key, job);
    job.catch(() => repos.delete(id.key));
  }
  return repos.get(id.key);
}
