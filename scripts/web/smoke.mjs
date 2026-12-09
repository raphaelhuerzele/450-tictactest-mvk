import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export async function smoke(config, versions) {
  async function get(url) {
    const response = await fetch(url,{ signal:AbortSignal.timeout(8000),cache:'no-store' });
    assert.equal(response.ok,true,`Unreachable: ${url} HTTP ${response.status}`);
    return response.text();
  }
  const base = config.FRONTEND_URL.replace(/\/$/,'');
  const [html,terminal,backend,frontend,health] = await Promise.all([
    get(base),get(config.TERMINAL_URL),get(config.BACKEND_VERSION_URL),get(`${base}/frontend-version.txt`),get(`${base}/health`)
  ]);
  assert.match(html,/id="frontend-version"/);
  assert.match(html,/id="backend-version"/);
  assert.match(html,/app\.js/);
  assert.match(terminal,/<html|<!doctype/i);
  assert.ok(health.trim());
  assert.equal(backend.trim(),versions.backend);
  assert.equal(frontend.trim(),versions.frontend);
  return { passed:true,backendVersion:backend.trim(),frontendVersion:frontend.trim(),checkedAt:new Date().toISOString() };
}
if (process.argv[1]?.endsWith('smoke.mjs')) {
  mkdirSync('build/verification',{ recursive:true });
  try {
    const receipt = JSON.parse(readFileSync('build/deployment/result.json','utf8'));
    const versions = Object.fromEntries(Object.entries(receipt.components).map(([name,value]) => [name,value.tag.slice(1)]));
    const report = await smoke(process.env,versions);
    writeFileSync('build/verification/smoke.json',JSON.stringify(report,null,2)+'\n');
    if (process.env.GITHUB_ENV) {
      const { appendFileSync } = await import('node:fs');
      appendFileSync(process.env.GITHUB_ENV,`EXPECTED_BACKEND_VERSION=${versions.backend}\nEXPECTED_FRONTEND_VERSION=${versions.frontend}\n`);
    }
    console.log(JSON.stringify(report));
  } catch (error) {
    writeFileSync('build/verification/smoke.json',JSON.stringify({ passed:false,error:error.message,checkedAt:new Date().toISOString() }));
    throw error;
  }
}
