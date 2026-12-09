// Explicit administration command; does not dispatch or approve a deployment.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const repo = process.env.GITHUB_REPOSITORY ?? 'raphaelhuerzele/450-tictactest-mvk';
const reviewer = process.argv[2];
assert.match(reviewer ?? '',/^[A-Za-z0-9-]+$/,'Pass an existing independent repository collaborator');
const api = (path,method='GET',body) => JSON.parse(execFileSync('gh',['api',`repos/${repo}/${path}`,'--method',method,
  ...(body ? ['--input','-'] : [])],{ input:body ? JSON.stringify(body) : undefined,encoding:'utf8' }));
const collaborators = api('collaborators');
const user = collaborators.find(user => user.login === reviewer);
assert.ok(user,'Reviewer must already be a collaborator; no invitation is sent');
api('environments/prod','PUT',{
  reviewers:[{type:'User',id:user.id}],prevent_self_review:true,can_admins_bypass:false,
  deployment_branch_policy:{protected_branches:false,custom_branch_policies:true}
});
const existing = api('environments/prod/deployment-branch-policies').branch_policies;
for (const [type,name] of [['branch','main'],['tag','v*.*.*']]) {
  if (!existing.some(rule => rule.type === type && rule.name === name)) {
    api('environments/prod/deployment-branch-policies','POST',{type,name});
  }
}
console.log(JSON.stringify(api('environments/prod'),null,2));
