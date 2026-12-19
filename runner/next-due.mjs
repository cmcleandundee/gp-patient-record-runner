import fs from 'node:fs';
import path from 'node:path';

const plan = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'plan.json'), 'utf8'));
const now = Date.now();
const next = plan.commits.map((entry) => Date.parse(entry.due)).filter((due) => due > now).sort((a, b) => a - b)[0];
const fallback = plan.commits.map((entry) => Date.parse(entry.due)).sort((a, b) => b - a)[0];
const target = next ?? fallback ?? now + 600000;
const seconds = Math.max(30, Math.min(600, Math.round((target - now) / 1000) + 20));
console.log(seconds);
