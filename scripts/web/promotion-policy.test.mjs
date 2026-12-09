import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCandidate, validateStagingEvidence, deploymentSelection } from './promotion-policy.mjs';

const now = Date.parse('2026-12-09T12:00:00Z');
function candidate() {
  return { tag: 'v1.2.0', status: 'approved', sourceCommit: 'a'.repeat(40),
    components: { backend: { tag: 'v1.2.0', sha256: 'b'.repeat(64) }, frontend: { tag: 'v1.1.4', sha256: 'c'.repeat(64) } },
    approvedAt: '2026-12-09T11:00:00Z', releaseOwner: 'owner', independentReviewer: 'reviewer',
    reportUrl: 'https://github.com/o/r/issues/1', stagingRunId: 123, releaseRunId: 100, regressionAndRollbackPassed: true,
    openHighOrCritical: 0, configurationSha256: 'd'.repeat(64), prodConfigurationSha256: 'e'.repeat(64),
    uat: { productOwnerAccepted: true, newParticipants: ['A','B','C'], blockers: 0 } };
}
test('unassessed, rejected and stale releases fail closed, including manual paths', () => {
  assert.throws(() => validateCandidate(undefined, 'v1.2.0', { now }));
  for (const status of ['rejected', 'pending']) assert.throws(() => validateCandidate({ ...candidate(), status }, 'v1.2.0', { now }));
  assert.throws(() => validateCandidate({ ...candidate(), approvedAt: '2026-12-01T11:00:00Z' }, 'v1.2.0', { now }));
  assert.equal(validateCandidate(candidate(), 'v1.2.0', { now }).status, 'approved');
});
test('human acceptance cannot be replaced by technical green tests', () => {
  for (const change of [{ independentReviewer: 'owner' }, { openHighOrCritical: 1 },
    { independentReviewer: 'OWNER' },
    { uat: { productOwnerAccepted: true, newParticipants: ['',null,'C'], blockers: 0 } },
    { uat: { productOwnerAccepted: true, newParticipants: ['A','A','C'], blockers: 0 } },
    { regressionAndRollbackPassed: false }]) {
    assert.throws(() => validateCandidate({ ...candidate(), ...change }, 'v1.2.0', { now }));
  }
});
test('rollback requires a known good prod target and a fresh compatible incident decision', () => {
  assert.throws(() => validateCandidate(candidate(), 'v1.2.0', { now, rollback: true }));
  const record = { ...candidate(), previouslyGoodOnProd: true, prodRunId: 456,
    rollback: { approvedAt: '2026-12-09T11:30:00Z', releaseOwner: 'owner', independentReviewer: 'reviewer',
      reportUrl: 'https://github.com/o/r/issues/1', incidentUrl: 'https://github.com/o/r/issues/2', dataCompatible: true, configurationSha256:'f'.repeat(64) } };
  validateCandidate(record, 'v1.2.0', { now, rollback: true });
});
test('skipped release compares each component against its actual target environment', () => {
  const comparisons = [];
  const result = deploymentSelection({ backend: 'v1.1.4', frontend: 'v1.2.0' },
    { backend: 'v1.3.0', frontend: 'v1.3.0' }, (previous, target) => {
      comparisons.push([previous, target]);
      return previous === 'v1.1.4' ? ['src/main/java/Game.java', 'frontend/app.js'] : ['frontend/app.js'];
    });
  assert.deepEqual(result, { backend: true, frontend: true });
  assert.deepEqual(comparisons, [['v1.1.4','v1.3.0'],['v1.2.0','v1.3.0']]);
});
test('hotfix comparison ignores the release published most recently', () => {
  assert.deepEqual(deploymentSelection({ backend:'v1.2.0',frontend:'v1.2.0' },
    { backend:'v1.2.1',frontend:'v1.2.1' }, () => ['src/main/java/Fix.java']), { backend:true,frontend:false });
});
test('a deliberately failed staging smoke or changed artifact blocks promotion', () => {
  const record = candidate();
  const evidence = { environment:'staging', tag:record.tag, sourceCommit:record.sourceCommit, components:record.components, configurationSha256:record.configurationSha256 };
  const smoke = { passed:true,checkedAt:'2026-12-09T11:10:00Z',backendVersion:'1.2.0',frontendVersion:'1.1.4' };
  const browser = { backendVersion:'1.2.0',frontendVersion:'1.1.4',completeGame:'CROSS wins',simultaneousGames:4,restart:'OK',invalidInput:'OK',stagingBannerVisible:true };
  const report = '<testsuite tests="4" failures="0" errors="0"><testcase name="endpointsBelongToEnvironment()"/><testcase name="stagingHasVisibleBanner()"/><testcase name="prodHasNoStagingBanner()"><skipped/></testcase></testsuite>';
  validateStagingEvidence(record,evidence,smoke,browser,report,now);
  assert.throws(() => validateStagingEvidence(record,evidence,{ ...smoke,passed:false },browser,report,now));
  assert.throws(() => validateStagingEvidence(record,{ ...evidence,components:{} },smoke,browser,report,now));
  assert.throws(() => validateStagingEvidence(record,evidence,smoke,browser,'<testsuite tests="4" failures="1"/>',now));
  assert.throws(() => validateStagingEvidence(record,evidence,smoke,browser,report.replace('stagingHasVisibleBanner()','missing()'),now));
});
