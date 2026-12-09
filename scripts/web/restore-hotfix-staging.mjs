import { execFileSync } from 'node:child_process';
import { mkdirSync,writeFileSync } from 'node:fs';
import { verifyProduction } from './verify-production.mjs';
const candidate = verifyProduction(process.argv[2]);
if (!candidate.hotfix) {
  console.log('Regular promotion: no hotfix staging restoration required.');
} else {
  const repo = process.env.GITHUB_REPOSITORY;
  const tag = candidate.hotfix.stagingRestoreTag;
  const started = Date.now();
  const gh = args => execFileSync('gh',args,{encoding:'utf8'});
  gh(['workflow','run','deploy.yml','--repo',repo,'--ref','main','-f','target_environment=staging','-f',`release_tag=${tag}`,'-f','operation=promote']);
  let run;
  for (let attempt=0;attempt<30;attempt++) {
    const runs = JSON.parse(gh(['run','list','--repo',repo,'--workflow','deploy.yml','--branch','main','--event','workflow_dispatch','--json','databaseId,displayTitle,createdAt']));
    run = runs.find(run => Date.parse(run.createdAt) >= started-1000 && run.displayTitle === `Deploy ${tag} to staging (promote)`);
    if (run) break;
    await new Promise(resolve=>setTimeout(resolve,2000));
  }
  if (!run) throw new Error('Staging restoration dispatch not found; check workflow runs');
  mkdirSync('build/deployment',{recursive:true});
  writeFileSync('build/deployment/staging-restore.json',JSON.stringify({tag,runId:run.databaseId,url:`https://github.com/${repo}/actions/runs/${run.databaseId}`},null,2));
  execFileSync('gh',['run','watch',String(run.databaseId),'--repo',repo,'--exit-status'],{stdio:'inherit'});
}
