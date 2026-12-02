// Only non-secret OpenTofu outputs are transferred. No AWS credentials are read.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { environmentVariables } from './environment-config.mjs';
const outputs = JSON.parse(readFileSync(process.argv[2] ?? 'infra/outputs.json', 'utf8').replace(/^\uFEFF/, ''));
const environment = process.argv[3];
// Validate every value before modifying GitHub; never default to a production target.
const variables = environmentVariables(outputs, environment);
const repository = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
execFileSync('gh', ['api', '--method', 'PUT', `repos/${repository}/environments/${environment}`], { stdio: 'ignore' });
for (const [name, value] of Object.entries(variables)) {
  execFileSync('gh', ['variable', 'set', name, '--repo', repository, '--env', environment, '--body', value], { stdio: 'inherit' });
}
console.log(`${environment} variables updated. Shared Lab credentials belong in repository secrets. Set AWS_DEPLOY_ENABLED only when staging is ready.`);
