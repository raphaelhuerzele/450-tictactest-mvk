import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { changedPaths } from './changes.mjs';
import { deploymentSelection } from './promotion-policy.mjs';
import { verifyProduction } from './verify-production.mjs';
import { configurationDigest } from './environment-config.mjs';

const tag = process.argv[2];
if (!/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag ?? '')) throw new Error('Use a stable published tag vX.Y.Z');
const repository = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error('Invalid repository');
const force = process.argv.includes('--force');
const environment = process.env.DEPLOYMENT_ENVIRONMENT;
if (!['staging','prod'].includes(environment)) throw new Error('Explicit staging/prod environment required');
if (process.env.CREDENTIALS_SCOPE !== environment) throw new Error('Use the current environment-scoped workflow; historical workflows are denied');
// This check also protects historical manual workflows which checkout main.
const approval = environment === 'prod' ? verifyProduction(tag,process.argv.includes('--rollback')) : null;
const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const json = (command, args) => JSON.parse(run(command, args));
for (const name of ['AWS_REGION', 'INSTANCE_ID', 'BACKEND_VERSION_URL', 'FRONTEND_URL', 'TERMINAL_URL']) {
  if (!process.env[name]) throw new Error(`Missing deployment variable ${name}; use OpenTofu outputs.`);
}
const configurationSha256 = configurationDigest(process.env);
if (approval) {
  const approvedConfig = process.argv.includes('--rollback') ? approval.rollback.configurationSha256 : approval.prodConfigurationSha256;
  if (configurationSha256 !== approvedConfig) throw new Error('Production configuration changed since approval');
  if (approval.hotfix && !process.argv.includes('--rollback')) {
    const running = await fetch(process.env.BACKEND_VERSION_URL,{signal:AbortSignal.timeout(8000),cache:'no-store'});
    if (!running.ok || (await running.text()).trim() !== approval.hotfix.baseTag.slice(1)) throw new Error('Hotfix base no longer running on prod');
  }
}
async function currentTag(url) {
  const response = await fetch(url,{ signal:AbortSignal.timeout(8000),cache:'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cannot read running version: HTTP ${response.status}`);
  const version = (await response.text()).trim();
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error('Invalid running version');
  return `v${version}`;
}
const current = {
  backend:await currentTag(process.env.BACKEND_VERSION_URL),
  frontend:await currentTag(`${process.env.FRONTEND_URL.replace(/\/$/,'')}/frontend-version.txt`)
};
const desired = approval ? Object.fromEntries(Object.entries(approval.components).map(([key,value]) => [key,value.tag]))
  : { backend:tag,frontend:tag };
const selection = deploymentSelection(current,desired,changedPaths,force || process.argv.includes('--rollback'));
// Production must match the exact approved staging pair, even after skipped releases.
if (approval) for (const component of ['backend','frontend']) selection[component] ||= current[component] !== desired[component];
const actualTags = Object.fromEntries(['backend','frontend'].map(component => [component,selection[component] ? desired[component] : current[component]]));
console.log(JSON.stringify({ tag,environment,current,desired,selection }));
try { run('aws', ['sts', 'get-caller-identity']); }
catch { throw new Error('AWS authentication failed. Renew all three Lab secrets, then manually redeploy the release.'); }
const components = {};
for (const component of ['backend','frontend']) {
 const artifactTag = actualTags[component];
 const artifactVersion = artifactTag.slice(1);
 const name = component === 'backend' ? `tictactest-${artifactVersion}.jar` : `tictactest-frontend-${artifactVersion}.zip`;
 const directory = mkdtempSync(join(tmpdir(),'tictactest-deploy-'));
 run('gh',['release','download',artifactTag,'--repo',repository,'--dir',directory,'--pattern','SHA256SUMS','--pattern',name]);
 const checksums = new Map(readFileSync(join(directory, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/).map(line => {
  const match = /^([a-f0-9]{64})  ([a-zA-Z0-9.\-]+)$/.exec(line);
  if (!match) throw new Error('Malformed release checksum manifest');
  return [match[2], match[1]];
 }));
  if (createHash('sha256').update(readFileSync(join(directory, name))).digest('hex') !== checksums.get(name)) throw new Error(`Checksum mismatch: ${name}`);
  components[component] = { tag:artifactTag,sha256:checksums.get(name) };
  if (approval && components[component].sha256 !== approval.components[component].sha256) throw new Error('Asset changed since approval');
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function verify(url, expected) {
  if (process.argv.includes('--verify-on-instance')) {
    const path = url === process.env.BACKEND_VERSION_URL ? '/version' : '/frontend-version.txt';
    await execute(['set -e', `test "$(curl --fail --silent --max-time 10 http://127.0.0.1${path})" = '${expected}'`]);
    return;
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await fetch(`${url}${url.includes('?') ? '&' : '?'}check=${Date.now()}`, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
      if (response.ok && (await response.text()).trim() === expected) return;
    } catch { /* Retry bounded startup delays. */ }
    await sleep(2000);
  }
  throw new Error(`Version verification timed out: expected ${expected} at ${url}`);
}
async function install(helper, artifact) {
  return execute(['set -e', 'cloud-init status --wait', `/usr/local/sbin/${helper} '${repository}' '${artifact.tag}' '${artifact.sha256}'`]);
}
async function execute(commands) {
  const parameters = JSON.stringify({ commands, executionTimeout: ['180'] });
  const sent = json('aws', ['ssm', 'send-command', '--instance-ids', process.env.INSTANCE_ID,
    '--document-name', 'AWS-RunShellScript', '--timeout-seconds', '120', '--parameters', parameters, '--output', 'json']);
  const commandId = sent.Command.CommandId;
  for (let attempt = 0; attempt < 90; attempt++) {
    let result;
    try { result = json('aws', ['ssm', 'get-command-invocation', '--command-id', commandId, '--instance-id', process.env.INSTANCE_ID, '--output', 'json']); }
    catch { await sleep(2000); continue; }
    if (result.Status === 'Success') return result.StandardOutputContent;
    if (['Failed', 'Cancelled', 'TimedOut', 'Cancelling'].includes(result.Status)) {
      console.error(result.StandardOutputContent ?? '');
      console.error(result.StandardErrorContent ?? '');
      throw new Error(`SSM command ${commandId} failed (${result.Status}); the previous active version is preserved unless activation had already started.`);
    }
    await sleep(2000);
  }
  throw new Error(`SSM command ${commandId} exceeded the deadline.`);
}
const configFile = '/etc/tictactest/config.js';
const runtimeConfigSha256 = (await execute(['set -e', `sha256sum ${configFile}`])).trim().split(/\s+/)[0];
if (!/^[a-f0-9]{64}$/.test(runtimeConfigSha256)) throw new Error('Unable to read runtime configuration digest');
if (selection.backend) {
  await install('tictactest-deploy', components.backend);
}
if (selection.frontend) {
  await install('tictactest-deploy-frontend', components.frontend);
}
await verify(process.env.BACKEND_VERSION_URL,components.backend.tag.slice(1));
await verify(`${process.env.FRONTEND_URL.replace(/\/$/,'')}/frontend-version.txt`,components.frontend.tag.slice(1));
await execute(['set -e',
  `echo '${runtimeConfigSha256}  ${configFile}' | sha256sum --check -`,
  `echo '${components.backend.sha256}  /opt/tictactest/current/game.jar' | sha256sum --check -`,
  `echo '${components.frontend.sha256}  /opt/tictactest/frontend/current/../archive.zip' | sha256sum --check -`]);
mkdirSync(resolve('build/deployment'), { recursive: true });
writeFileSync(resolve('build/deployment/result.json'), `${JSON.stringify({ tag,sourceCommit:run('git',['rev-parse',`${tag}^{commit}`]),environment,before:current,components,configurationSha256,runtimeConfigSha256,
  ...selection, verification: process.argv.includes('--verify-on-instance') ? 'instance-http-via-ssm' : 'public-http', verifiedAt: new Date().toISOString() }, null, 2)}\n`);
console.log('Selected release components deployed and verified.');
