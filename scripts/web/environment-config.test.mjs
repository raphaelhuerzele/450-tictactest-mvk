import test from 'node:test';
import assert from 'node:assert/strict';
import { environmentVariables } from './environment-config.mjs';
const outputs = environment => Object.fromEntries(Object.entries({
  deployment_environment: environment, aws_region: 'us-east-1', instance_id: 'i-0123abcdef',
  frontend_url: 'http://192.0.2.1', terminal_url: 'http://192.0.2.1/terminal/', backend_version_url: 'http://192.0.2.1/version'
}).map(([key, value]) => [key, { value }]));
test('environment outputs map identically for staging and prod', () => {
  for (const environment of ['staging', 'prod']) {
    const variables = environmentVariables(outputs(environment), environment);
    assert.equal(variables.DEPLOYMENT_ENVIRONMENT, environment);
    assert.equal(variables.INSTANCE_ID, 'i-0123abcdef');
    assert.equal(Object.keys(variables).length, 6);
  }
});
test('wrong target, absent configuration and cross-environment endpoints fail before writing', () => {
  assert.throws(() => environmentVariables(outputs('staging'), 'prod'), /another/);
  assert.throws(() => environmentVariables(outputs('staging')), /explicitly/);
  const incomplete = outputs('staging');
  delete incomplete.instance_id;
  assert.throws(() => environmentVariables(incomplete, 'staging'), /instance_id/);
  const mixed = outputs('prod');
  mixed.backend_version_url.value = 'http://192.0.2.2/version';
  assert.throws(() => environmentVariables(mixed, 'prod'), /Mixed/);
  const secretUrl = outputs('prod');
  secretUrl.frontend_url.value = 'http://user:password@192.0.2.1';
  assert.throws(() => environmentVariables(secretUrl, 'prod'), /Invalid/);
});
