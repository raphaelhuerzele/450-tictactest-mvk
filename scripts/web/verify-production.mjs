import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { validateCandidate, validateStagingEvidence, stableTag } from './promotion-policy.mjs';
import { configurationDigest } from './environment-config.mjs';

export function verifyProduction(tag, rollback = false) {
  assert.ok(stableTag.test(tag));
  const repo = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
  const run = args => execFileSync('gh', args, { encoding:'utf8' });
  const api = path => JSON.parse(run(['api', `repos/${repo}/${path}`]));
  // Trusted main register even for an old workflow or hotfix source tag.
  const registry = api('contents/ops/approvals.json?ref=main');
  const record = JSON.parse(Buffer.from(registry.content,'base64').toString('utf8')).candidates?.[tag];
  validateCandidate(record,tag,{ rollback });
  const protection = api('environments/prod');
  const reviewers = protection.protection_rules.find(rule => rule.type === 'required_reviewers');
  assert.equal(reviewers?.prevent_self_review,true,'Production self-review must stay disabled');
  assert.equal(protection.can_admins_bypass,false,'Production admin bypass must stay disabled');
  const reviewer = rollback ? record.rollback.independentReviewer : record.independentReviewer;
  assert.ok(reviewers.reviewers.some(entry => entry.reviewer.login === reviewer),'Approval must name the configured independent reviewer');
  const environmentDigest = name => configurationDigest(Object.fromEntries(
    api(`environments/${name}/variables`).variables.map(({ name: key, value }) => [key, value])
  ));
  const expectedProdDigest = rollback ? record.rollback.configurationSha256 : record.prodConfigurationSha256;
  assert.equal(environmentDigest('prod'), expectedProdDigest, 'Production target configuration changed');
  if (!rollback) assert.equal(environmentDigest('staging'), record.configurationSha256, 'Staging target configuration changed');
  const release = api(`releases/tags/${tag}`);
  assert.equal(release.draft,false);
  assert.equal(release.prerelease,false);
  const commit = api(`commits/${tag}`);
  assert.equal(commit.sha,record.sourceCommit);
  const releaseRun = api(`actions/runs/${record.releaseRunId}`);
  assert.equal(releaseRun.path,'.github/workflows/release.yml','Require the release quality workflow');
  assert.equal(releaseRun.head_sha,record.sourceCommit);
  const releaseJobs = api(`actions/runs/${record.releaseRunId}/jobs?per_page=100`).jobs;
  assert.ok(releaseJobs.some(job => job.name === 'release' && job.conclusion === 'success'),'Release build/quality gates did not pass');
  const runId = rollback ? record.prodRunId : record.stagingRunId;
  const workflow = api(`actions/runs/${runId}`);
  assert.equal(workflow.conclusion,'success','Successful evidence run required');
  if (rollback) {
    assert.equal(workflow.path,'.github/workflows/deploy.yml');
    assert.equal(workflow.head_branch,'main','Rollback proof must originate from the trusted control workflow');
  } else if (workflow.path === '.github/workflows/release.yml') {
    assert.equal(workflow.head_sha,record.sourceCommit);
  } else {
    assert.equal(workflow.path,'.github/workflows/deploy.yml');
    assert.equal(workflow.head_branch,'main','Staging proof must originate from the trusted control workflow');
  }
  const dir = mkdtempSync(join(tmpdir(),'tictactest-gate-'));
  run(['run','download',String(runId),'--repo',repo,'--name',`deployment-evidence-${rollback ? 'prod' : 'staging'}-${runId}`,'--dir',dir]);
  const evidence = JSON.parse(readFileSync(join(dir,'deployment/result.json'),'utf8'));
  if (!rollback) {
    const smoke = JSON.parse(readFileSync(join(dir,'verification/smoke.json'),'utf8'));
    const browser = JSON.parse(readFileSync(join(dir,'web-evidence/browser.json'),'utf8'));
    const xmlDir = join(dir,'test-results/environmentTest');
    const reports = readdirSync(xmlDir).filter(name => name.endsWith('.xml')).map(name => readFileSync(join(xmlDir,name),'utf8')).join('\n');
    validateStagingEvidence(record,evidence,smoke,browser,reports);
  } else {
    assert.equal(evidence.environment,'prod');
    assert.equal(evidence.tag,tag);
    assert.equal(evidence.sourceCommit,record.sourceCommit);
    assert.deepEqual(evidence.components,record.components);
  }
  // Revalidate every component against the actual immutable release assets.
  for (const [component,artifact] of Object.entries(record.components)) {
    const version = artifact.tag.slice(1);
    const name = component === 'backend' ? `tictactest-${version}.jar` : `tictactest-frontend-${version}.zip`;
    const componentDir = mkdtempSync(join(tmpdir(),'tictactest-artifact-'));
    run(['release','download',artifact.tag,'--repo',repo,'--pattern',name,'--dir',componentDir]);
    assert.equal(createHash('sha256').update(readFileSync(join(componentDir,name))).digest('hex'),artifact.sha256,'Approved asset changed');
  }
  return record;
}

if (process.argv[1]?.endsWith('verify-production.mjs')) {
  console.log(JSON.stringify(verifyProduction(process.argv[2],process.argv.includes('--rollback')),null,2));
}
