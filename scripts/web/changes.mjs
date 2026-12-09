import { execFileSync } from 'node:child_process';

const shared = path => ['build.gradle', '.github/workflows/release.yml'].includes(path) || path.startsWith('scripts/web/package-');
export function classify(paths, force = false) {
  if (force) return { backend: true, frontend: true };
  return {
    backend: paths.some(path => /^(src\/main\/|gradle\/|gradlew(?:\.bat)?$|build\.gradle$|settings\.gradle$|gradle\.properties$)/.test(path)) || paths.some(shared),
    frontend: paths.some(path => path.startsWith('frontend/')) || paths.some(shared)
  };
}
export function previousRelease(releases, currentTag, isAncestor = (base, target) => {
  try { execFileSync('git',['merge-base','--is-ancestor',base,target],{stdio:'ignore'}); return true; }
  catch { return false; }
}) {
  const current = releases.find(release => release.tag_name === currentTag);
  if (!current || current.draft || current.prerelease) throw new Error('A published stable release is required.');
  return releases.filter(release => /^v\d+\.\d+\.\d+$/.test(release.tag_name)
      && release.tag_name !== currentTag && !release.draft && !release.prerelease && isAncestor(release.tag_name,currentTag))
    .sort((a,b) => {
      const av=a.tag_name.slice(1).split('.').map(Number),bv=b.tag_name.slice(1).split('.').map(Number);
      return bv[0]-av[0] || bv[1]-av[1] || bv[2]-av[2];
    })[0]?.tag_name ?? null;
}
export function changedPaths(previous, current) {
  return execFileSync('git', ['diff', '--name-only', previous, current], { encoding: 'utf8' })
    .trim().split(/\r?\n/).filter(Boolean);
}
