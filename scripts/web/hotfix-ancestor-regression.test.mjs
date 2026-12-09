import test from 'node:test';
import assert from 'node:assert/strict';
import { previousRelease } from './changes.mjs';

test('hotfix must not use a newer feature release published before its own publication', () => {
  const releases = [
    {tag_name:'v1.2.0',published_at:'2026-12-01T10:00:00Z'},
    {tag_name:'v1.3.0',published_at:'2026-12-08T10:00:00Z'},
    {tag_name:'v1.2.1',published_at:'2026-12-09T10:00:00Z'}
  ];
  assert.equal(previousRelease(releases,'v1.2.1',(base,target) => base === 'v1.2.0' && target === 'v1.2.1'),'v1.2.0');
});
