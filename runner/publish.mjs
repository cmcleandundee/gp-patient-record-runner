import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const plan = JSON.parse(fs.readFileSync(path.join(root, 'plan.json'), 'utf8'));
const token = process.env.GH_TOKEN;
const remote = process.env.PUBLIC_URL || `https://x-access-token:${token}@github.com/${plan.repo}.git`;
const force = String(process.env.FORCE || '').toLowerCase() === 'true';
const stateFile = path.join(root, 'state', 'published.json');

if (!token && !process.env.PUBLIC_URL) fail('GH_TOKEN is missing');

function fail(message) {
  console.error('FAIL: ' + message);
  process.exit(1);
}

function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: options.quiet ? ['ignore', 'pipe', 'pipe'] : 'pipe', ...options });
}

function remoteHead() {
  const out = git(['ls-remote', remote, 'refs/heads/main']);
  return out.trim() ? out.trim().split(/\s+/)[0] : '';
}

function sleep(ms) {
  execFileSync('node', ['-e', `setTimeout(()=>{},${ms})`]);
}

const dueNow = Date.now();
const entries = plan.commits;
const bySha = new Map(entries.map((entry) => [entry.sha, entry]));

// Fetch the full history from the bundle once.
if (!fs.existsSync(path.join(root, '.git'))) fail('not a git checkout');
try {
  git(['fetch', '--quiet', path.join(root, 'history.bundle'), 'refs/heads/main:refs/remotes/source/main']);
} catch (error) {
  fail('bundle fetch failed: ' + error.message);
}

let head = remoteHead();
let headEntry = head ? bySha.get(head) : null;
if (head && !headEntry && !force) fail(`remote head ${head} is not in the plan (use force to recover)`);

let targetEntry = null;
for (let attempt = 0; attempt < 3; attempt += 1) {
  const currentIndex = headEntry ? headEntry.index : -1;
  const due = entries.filter((entry) => entry.index > currentIndex && Date.parse(entry.due) <= dueNow);
  if (!due.length) {
    console.log(`up to date at ${head || '(empty)'}; ${entries.length - currentIndex - 1} ahead`);
    process.exit(0);
  }
  targetEntry = due[due.length - 1];

  if (!headEntry && head && !force) fail('cannot place remote head in the plan');
  const expected = head;
  try {
    git(['push', '--quiet', '--force-with-lease=refs/heads/main:' + expected, remote, targetEntry.sha + ':refs/heads/main']);
  } catch (error) {
    head = remoteHead();
    headEntry = head ? bySha.get(head) : null;
    if (attempt === 2) fail('push kept racing: ' + error.message);
    continue;
  }

  // Confirm the ref really moved before reporting success.
  let landed = false;
  for (let check = 0; check < 6; check += 1) {
    sleep(check === 0 ? 300 : 1500);
    if (remoteHead() === targetEntry.sha) {
      landed = true;
      break;
    }
  }
  if (!landed) fail('push did not appear on the remote within 9s');

  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const state = {
    lastSha: targetEntry.sha,
    lastIndex: targetEntry.index,
    due: targetEntry.due,
    subject: targetEntry.subject,
    publishedAt: new Date().toISOString(),
    batches: ((fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')).batches : 0) || 0) + due.length
  };
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
  console.log(`PUSHED ${due.length} commit(s) through ${targetEntry.sha} (${targetEntry.subject})`);
  process.exit(0);
}
