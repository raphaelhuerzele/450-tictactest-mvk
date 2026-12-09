import { createHash } from 'node:crypto';

export function configurationDigest(values) {
  const names = ['DEPLOYMENT_ENVIRONMENT', 'AWS_REGION', 'INSTANCE_ID', 'FRONTEND_URL', 'TERMINAL_URL', 'BACKEND_VERSION_URL'];
  return createHash('sha256').update(JSON.stringify(
    Object.fromEntries(names.map(name => [name, values[name]]))
  )).digest('hex');
}

export const environments = ['staging', 'prod'];
export function environmentVariables(outputs, environment) {
  if (!environments.includes(environment)) throw new Error('Select staging or prod explicitly.');
  if (outputs.deployment_environment?.value !== environment) throw new Error('Outputs belong to another deployment environment.');
  const result = {};
  for (const name of ['deployment_environment', 'aws_region', 'instance_id', 'frontend_url', 'terminal_url', 'backend_version_url']) {
    const value = outputs[name]?.value;
    if (typeof value !== 'string' || !value) throw new Error(`Missing output ${name}`);
    result[name.toUpperCase()] = value;
  }
  if (!/^i-[a-f0-9]+$/.test(result.INSTANCE_ID)) throw new Error('Invalid instance ID.');
  if (!/^[a-z]{2}-[a-z]+-\d+$/.test(result.AWS_REGION)) throw new Error('Invalid AWS region.');
  const frontend = new URL(result.FRONTEND_URL);
  if (!['http:', 'https:'].includes(frontend.protocol) || frontend.username || frontend.password) throw new Error('Invalid frontend URL.');
  for (const key of ['TERMINAL_URL', 'BACKEND_VERSION_URL']) {
    const url = new URL(result[key]);
    if (url.origin !== frontend.origin || url.username || url.password) throw new Error('Mixed environment endpoint origins.');
  }
  return result;
}
