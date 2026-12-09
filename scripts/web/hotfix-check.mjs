import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { stableTag } from './promotion-policy.mjs';

const tag = process.argv[2];
assert.ok(stableTag.test(tag));
const metadata = JSON.parse(readFileSync('ops/hotfix.json','utf8'));
assert.ok(stableTag.test(metadata.baseTag));
assert.notEqual(metadata.baseTag,tag);
const git = args => execFileSync('git',args,{ encoding:'utf8' }).trim();
assert.equal(git(['merge-base',metadata.baseTag,tag]),git(['rev-parse',`${metadata.baseTag}^{commit}`]),'Hotfix must descend from production base');
assert.equal(git(['rev-list','--merges',`${metadata.baseTag}..${tag}`]),'','Hotfix cannot merge unfinished branches');
assert.equal(git(['rev-parse',tag]),git(['rev-parse',`origin/hotfix/${tag.slice(1)}`]),'Use the matching hotfix branch');
const repo = process.env.GITHUB_REPOSITORY;
assert.ok(repo);
const vars = JSON.parse(execFileSync('gh',['api',`repos/${repo}/environments/prod/variables`],{encoding:'utf8'})).variables;
const value = name => vars.find(variable => variable.name === name)?.value;
for (const url of [value('BACKEND_VERSION_URL'),`${value('FRONTEND_URL')}/frontend-version.txt`]) {
  const response = await fetch(url,{signal:AbortSignal.timeout(8000),cache:'no-store'});
  assert.ok(response.ok);
  assert.equal((await response.text()).trim(),metadata.baseTag.slice(1),'The hotfix base must be the running production pair');
}
assert.match(metadata.regressionTest,/^(?:scripts\/web\/[a-z0-9-]+\.test\.mjs|src\/test\/java\/[A-Za-z0-9_/]+Test\.java)$/);
assert.ok(metadata.bugDescription?.trim());
const directory = resolve('build/hotfix');
mkdirSync(directory,{recursive:true});
const baseline = resolve(directory,`baseline-${Date.now()}`);
git(['worktree','add','--detach',baseline,metadata.baseTag]);
const target = resolve(baseline,metadata.regressionTest);
mkdirSync(dirname(target),{recursive:true});
copyFileSync(metadata.regressionTest,target);
const isNode = metadata.regressionTest.endsWith('.mjs');
if (!isNode) assert.match(metadata.testClass,/^[A-Za-z][A-Za-z0-9_.]*Test$/);
const command = isNode ? process.execPath : 'sh';
const args = isNode ? ['--test',metadata.regressionTest] : ['./gradlew','test','--tests',metadata.testClass,'--no-daemon'];
const before = spawnSync(command,args,{cwd:baseline,encoding:'utf8'});
writeFileSync(resolve(directory,'before.log'),`${before.stdout}\n${before.stderr}`);
assert.ok(Number.isInteger(before.status) && before.status !== 0,'Regression must fail before the fix');
if (isNode) {
  assert.match(before.stdout,/not ok /,'A real assertion must fail, not just dependency loading');
  assert.match(before.stdout,/ERR_ASSERTION|AssertionError/,'Import errors do not count as reproduced regressions');
}
else {
  const reports = resolve(baseline,'build/test-results/test');
  const xml = readdirSync(reports).filter(name => name.endsWith('.xml')).map(name=>readFileSync(resolve(reports,name),'utf8')).join('');
  assert.match(xml,/<failure\b/,'Require a test failure rather than a compile error');
}
const after = spawnSync(command,args,{encoding:'utf8'});
writeFileSync(resolve(directory,'after.log'),`${after.stdout}\n${after.stderr}`);
assert.equal(after.status,0,'Regression must pass after the fix');
writeFileSync(resolve(directory,'result.json'),JSON.stringify({tag,...metadata,beforeExit:before.status,afterExit:after.status,checkedAt:new Date().toISOString()},null,2));
