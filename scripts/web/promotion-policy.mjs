import assert from 'node:assert/strict';

export const stableTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function validateCandidate(record, tag, { now = Date.now(), rollback = false } = {}) {
  assert.ok(stableTag.test(tag), 'Stable release tag required');
  assert.equal(record?.status, 'approved', 'Missing or rejected release: production is denied');
  assert.equal(record.tag, tag);
  assert.match(record.sourceCommit, /^[a-f0-9]{40}$/);
  assert.ok(Number.isSafeInteger(record.releaseRunId), 'Release quality run required');
  assert.deepEqual(Object.keys(record.components ?? {}).sort(),['backend','frontend']);
  for (const component of ['backend', 'frontend']) {
    assert.ok(stableTag.test(record.components?.[component]?.tag), `Missing ${component} artifact tag`);
    assert.match(record.components[component].sha256, /^[a-f0-9]{64}$/);
  }
  const decision = rollback ? record.rollback : record;
  assert.ok(decision, 'Explicit rollback decision required');
  const approved = Date.parse(decision.approvedAt);
  assert.ok(Number.isFinite(approved) && approved <= now && now - approved <= 48 * 3600_000, 'Approval expired or invalid');
  assert.ok(decision.releaseOwner && decision.independentReviewer
    && decision.releaseOwner.toLowerCase() !== decision.independentReviewer.toLowerCase(), 'Independent second approval required');
  assert.match(decision.releaseOwner,/^[A-Za-z0-9-]+$/);
  assert.match(decision.independentReviewer,/^[A-Za-z0-9-]+$/);
  assert.match(decision.reportUrl ?? '', /^https:\/\/github\.com\//);
  if (rollback) {
    assert.equal(record.previouslyGoodOnProd, true, 'Rollback must target previously successful production');
    assert.ok(Number.isSafeInteger(record.prodRunId), 'Production evidence run required');
    assert.equal(decision.dataCompatible, true, 'Data compatibility required');
    assert.match(decision.configurationSha256 ?? '',/^[a-f0-9]{64}$/);
    assert.match(decision.incidentUrl ?? '', /^https:\/\/github\.com\//);
  } else {
    assert.ok(Number.isSafeInteger(record.stagingRunId), 'Staging evidence run required');
    assert.equal(record.regressionAndRollbackPassed, true, 'TC-08/09 evidence required');
    assert.equal(record.openHighOrCritical, 0, 'High/critical defects block production');
    assert.equal(record.uat?.productOwnerAccepted, true, 'Product owner acceptance required');
    assert.ok(new Set(record.uat?.newParticipants ?? []).size >= 3, 'Three different new UAT participants required');
    assert.ok(record.uat.newParticipants.every(person => typeof person === 'string' && person.trim()),'UAT participant identities must be nonempty');
    assert.equal(record.uat?.blockers, 0, 'UAT blocker prevents promotion');
    assert.ok(record.configurationSha256?.match(/^[a-f0-9]{64}$/), 'Configuration fingerprint required');
    assert.ok(record.prodConfigurationSha256?.match(/^[a-f0-9]{64}$/), 'Approved production configuration required');
    if (record.hotfix) {
      assert.ok(stableTag.test(record.hotfix.baseTag));
      assert.ok(stableTag.test(record.hotfix.stagingRestoreTag));
      assert.notEqual(record.hotfix.stagingRestoreTag,tag);
    }
  }
  return record;
}

export function validateStagingEvidence(candidate, evidence, smoke, browser, junit, now = Date.now()) {
  assert.equal(evidence.environment, 'staging');
  assert.equal(evidence.tag, candidate.tag);
  assert.equal(evidence.sourceCommit, candidate.sourceCommit);
  assert.deepEqual(evidence.components, candidate.components, 'Staging bytes differ from approval');
  assert.equal(evidence.configurationSha256, candidate.configurationSha256);
  const checkedAt = Date.parse(smoke.checkedAt);
  assert.ok(Number.isFinite(checkedAt) && checkedAt <= now && now - checkedAt <= 48 * 3600_000, 'Staging tests are stale');
  assert.equal(smoke.passed, true);
  assert.equal(smoke.backendVersion, candidate.components.backend.tag.slice(1));
  assert.equal(smoke.frontendVersion, candidate.components.frontend.tag.slice(1));
  assert.equal(browser.backendVersion, smoke.backendVersion);
  assert.equal(browser.frontendVersion, smoke.frontendVersion);
  assert.equal(browser.completeGame, 'CROSS wins');
  assert.equal(browser.simultaneousGames, 4);
  assert.ok(browser.restart);
  assert.ok(browser.invalidInput);
  assert.equal(browser.stagingBannerVisible, true, 'Staging banner was not visible in the browser');
  assert.match(junit, /<testsuite\b/);
  assert.ok(!/\b(?:failures|errors)="[1-9]\d*"/.test(junit), 'Environment tests failed');
  assert.ok(!/<(?:failure|error)\b/.test(junit), 'Environment tests failed');
  const testCases = junit.match(/<testcase\b[^>]*?\/>|<testcase\b[^>]*>[\s\S]*?<\/testcase>/g) ?? [];
  for (const required of ['endpointsBelongToEnvironment', 'stagingHasVisibleBanner']) {
    const result = testCases.find(entry => entry.slice(0, entry.indexOf('>')).includes(required));
    assert.ok(result && !result.includes('<skipped'), `Missing successful staging check: ${required}`);
  }
}

export function deploymentSelection(current, desired, pathsBetween, force = false) {
  const result = {};
  for (const component of ['backend', 'frontend']) {
    const previous = current[component];
    const target = desired[component];
    assert.ok(stableTag.test(target));
    const paths = previous ? pathsBetween(previous, target) : [];
    const shared = paths.some(path => /^(build\.gradle|settings\.gradle|gradle\.properties|\.github\/workflows\/release\.yml)$/.test(path) || path.startsWith('scripts/web/package-'));
    const relevant = component === 'backend'
      ? paths.some(path => /^(src\/main\/|gradle\/|gradlew)/.test(path))
      : paths.some(path => path.startsWith('frontend/'));
    result[component] = force || !previous || (previous !== target && (shared || relevant));
  }
  return result;
}
