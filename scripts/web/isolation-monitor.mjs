// Availability observation during a separately authorized staging rebuild, not a load test.
import { mkdirSync, writeFileSync } from 'node:fs';
const seconds = Number(process.env.OBSERVE_SECONDS ?? '300');
const version = process.env.EXPECTED_VERSION;
const backendVersion = process.env.EXPECTED_BACKEND_VERSION ?? version;
const frontendVersion = process.env.EXPECTED_FRONTEND_VERSION ?? version;
const frontend = process.env.FRONTEND_URL;
if (![300, 600].includes(seconds) || ![backendVersion,frontendVersion].every(value => /^\d+\.\d+\.\d+$/.test(value ?? '')) || !frontend) throw new Error('Invalid observation inputs.');
const observations = [];
const started = Date.now();
do {
  const sample = { checkedAt: new Date().toISOString() };
  try {
    const paths = ['/', '/version', '/frontend-version.txt'];
    const results = await Promise.all(paths.map(async path => {
      const response = await fetch(`${frontend.replace(/\/$/, '')}${path}?observation=${Date.now()}`, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
      const body = await response.text();
      const expected = path === '/version' ? backendVersion : frontendVersion;
      if (!response.ok || (path === '/' ? !body.includes('id="terminal"') : body.trim() !== expected)) throw new Error(`Unexpected response at ${path}: HTTP ${response.status}`);
      return response.status;
    }));
    sample.statuses = results;
    sample.ok = true;
  } catch (error) { sample.ok = false; sample.error = error.message; }
  observations.push(sample);
  console.log(JSON.stringify(sample));
  await new Promise(resolve => setTimeout(resolve, 5000));
} while (Date.now() - started < seconds * 1000);
const result = { frontend, version, startedAt: new Date(started).toISOString(), endedAt: new Date().toISOString(), observations, passed: observations.every(sample => sample.ok) };
mkdirSync('build/isolation-evidence', { recursive: true });
writeFileSync('build/isolation-evidence/availability.json', JSON.stringify(result, null, 2) + '\n');
if (!result.passed) throw new Error('Prod availability changed during observation; inspect the evidence.');
