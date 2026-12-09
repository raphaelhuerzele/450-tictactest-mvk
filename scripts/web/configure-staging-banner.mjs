// Configure staging without changing release assets or recreating the instance.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

assert.equal(process.argv[2], '--apply', 'Pass --apply to configure the staging instance');
const repo = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
const run = (command, args) => JSON.parse(execFileSync(command, args, { encoding: 'utf8' }));
const variables = environment => Object.fromEntries(
  run('gh', ['api', `repos/${repo}/environments/${environment}/variables`]).variables
    .map(({ name, value }) => [name, value])
);
const staging = variables('staging');
const prod = variables('prod');
assert.equal(staging.DEPLOYMENT_ENVIRONMENT, 'staging');
assert.notEqual(staging.INSTANCE_ID, prod.INSTANCE_ID);
assert.match(staging.INSTANCE_ID, /^i-[a-f0-9]+$/);
const aws = (service, operation, ...args) => run('aws', [
  service, operation, '--region', staging.AWS_REGION, '--output', 'json', '--no-cli-pager', ...args
]);
const instance = aws('ec2', 'describe-instances', '--instance-ids', staging.INSTANCE_ID)
  .Reservations[0].Instances[0];
assert.equal(instance.Tags.find(tag => tag.Key === 'Environment')?.Value, 'staging');
assert.equal(instance.PublicIpAddress, new URL(staging.FRONTEND_URL).hostname);
const encoded = readFileSync(new URL('../../ops/runtime/staging-banner.js', import.meta.url)).toString('base64');
const commands = [
  'set -eu',
  'config=/etc/tictactest/config.js',
  'test -s "$config"',
  'if grep -q tictactest-staging-banner "$config"; then exit 0; fi',
  'temp="$(mktemp /etc/tictactest/config.js.XXXXXX)"',
  'trap \'rm -f "$temp"\' EXIT',
  'cat "$config" > "$temp"',
  'printf "\\n" >> "$temp"',
  `printf '%s' '${encoded}' | base64 -d >> "$temp"`,
  'chmod --reference="$config" "$temp"',
  'chown --reference="$config" "$temp"',
  'mv -f "$temp" "$config"'
];
const result = aws('ssm', 'send-command', '--instance-ids', staging.INSTANCE_ID,
  '--document-name', 'AWS-RunShellScript', '--parameters', JSON.stringify({ commands }));
const args = ['--command-id', result.Command.CommandId, '--instance-id', staging.INSTANCE_ID];
execFileSync('aws', ['ssm', 'wait', 'command-executed', '--region', staging.AWS_REGION, ...args]);
const invocation = aws('ssm', 'get-command-invocation', ...args);
assert.equal(invocation.Status, 'Success');
console.log(JSON.stringify({ environment: 'staging', instance: staging.INSTANCE_ID,
  commandId: result.Command.CommandId, status: invocation.Status, checkedAt: new Date().toISOString() }));
