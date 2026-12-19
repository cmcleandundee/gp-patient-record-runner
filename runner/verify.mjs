import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const plan = JSON.parse(fs.readFileSync(path.join(root, 'plan.json'), 'utf8'));
const token = process.env.GH_TOKEN;
const remote = process.env.PUBLIC_URL || `https://x-access-token:${token}@github.com/${plan.repo}.git`;
const final = String(process.env.FINAL || '').toLowerCase() === 'true';
const now = Date.now();

if (!token && !process.env.PUBLIC_URL) fail('GH_TOKEN is missing');

function fail(message) {
  console.error('FAIL: ' + message);
  process.exit(1);
}

function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe', ...options });
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
try {
  git(['init', '--quiet', '--bare', dir]);
  git(['-C', dir, 'remote', 'add', 'origin', remote]);
  const headOut = git(['-C', dir, 'ls-remote', 'origin', 'refs/heads/main']).trim();
  if (!headOut) {
    console.log('REMOTE IS EMPTY');
    if (final) process.exit(2);
    process.exit(0);
  }
  const head = headOut.split(/\s+/)[0];
  git(['-C', dir, 'fetch', '--quiet', 'origin', 'refs/heads/main:refs/remotes/origin/main']);

  const problems = [];
  for (const entry of plan.commits) {
    if (Date.parse(entry.due) > now) continue;
    try {
      const sha = git(['-C', dir, 'rev-parse', entry.sha + '^{commit}']).trim();
      if (sha !== entry.sha) problems.push(`${entry.index}: wrong sha`);
      const email = git(['-C', dir, 'show', '-s', '--format=%ae', entry.sha]).trim();
      if (email !== plan.authorEmail) problems.push(`${entry.index}: wrong author email ${email}`);
    } catch {
      problems.push(`${entry.index}: missing ${entry.sha} (${entry.subject})`);
    }
  }

  const expectedLast = plan.commits.filter((entry) => Date.parse(entry.due) <= now).pop();
  if (expectedLast) {
    try {
      git(['-C', dir, 'merge-base', '--is-ancestor', expectedLast.sha, head]);
    } catch {
      problems.push('expected commit is not an ancestor of main');
    }
    if (head !== expectedLast.sha) problems.push(`main is ${head}, expected ${expectedLast.sha}`);
  }

  if (now > Date.parse(plan.deadline)) {
    const tree = git(['-C', dir, 'rev-parse', head + '^{tree}']).trim();
    if (tree !== plan.finalTree) problems.push(`tree ${tree} != ${plan.finalTree}`);
    if (head !== plan.finalSha) problems.push(`final head ${head} != ${plan.finalSha}`);
  }

  const summary = {
    head,
    due: expectedLast ? expectedLast.index : -1,
    last: plan.commits.length - 1,
    problems
  };
  fs.writeFileSync(path.join(root, 'state', 'last-verify.json'), JSON.stringify({ at: new Date().toISOString(), ...summary }, null, 2) + '\n');
  if (problems.length) {
    console.error(JSON.stringify(summary, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify(summary));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
