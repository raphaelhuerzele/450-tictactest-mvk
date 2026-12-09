// Read-only deployment baseline via SSM. No credentials are printed or written.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync,writeFileSync } from 'node:fs';
const repo = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
const json = (command,args) => JSON.parse(execFileSync(command,args,{encoding:'utf8',env:{...process.env,AWS_PAGER:''}}));
mkdirSync('docs/evidence/324-3',{recursive:true});
for (const environment of ['staging','prod']) {
  const config = Object.fromEntries(json('gh',['api',`repos/${repo}/environments/${environment}/variables`]).variables.map(v=>[v.name,v.value]));
  const sent = json('aws',['ssm','send-command','--region',config.AWS_REGION,'--instance-ids',config.INSTANCE_ID,
    '--document-name','AWS-RunShellScript','--parameters',JSON.stringify({commands:['set -e',
      "printf 'backend='; cat /opt/tictactest/current/version.txt",
      "printf 'frontend='; cat /opt/tictactest/frontend/current/frontend-version.txt",
      'sha256sum /opt/tictactest/current/game.jar /opt/tictactest/frontend/current/../archive.zip',
      'systemctl is-active tictactest nginx']}),'--output','json']);
  let result;
  for (let attempt=0;attempt<30;attempt++) {
    try { result=json('aws',['ssm','get-command-invocation','--region',config.AWS_REGION,'--command-id',sent.Command.CommandId,'--instance-id',config.INSTANCE_ID,'--output','json']); }
    catch { /* SSM invocation can appear slightly later. */ }
    if (result && !['Pending','InProgress','Delayed'].includes(result.Status)) break;
    await new Promise(resolve=>setTimeout(resolve,2000));
  }
  if (result?.Status !== 'Success') throw new Error(`Baseline read failed for ${environment}`);
  const names=['DEPLOYMENT_ENVIRONMENT','AWS_REGION','INSTANCE_ID','FRONTEND_URL','TERMINAL_URL','BACKEND_VERSION_URL'];
  const configurationSha256=createHash('sha256').update(JSON.stringify(Object.fromEntries(names.map(name=>[name,config[name]])))).digest('hex');
  const report={environment,instance:config.INSTANCE_ID,configurationSha256,checkedAt:new Date().toISOString(),ssmCommandId:sent.Command.CommandId,output:result.StandardOutputContent};
  writeFileSync(`docs/evidence/324-3/baseline-${environment}.json`,JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}
