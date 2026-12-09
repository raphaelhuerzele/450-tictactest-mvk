// tictactest-staging-banner
document.addEventListener('DOMContentLoaded', () => {
  const banner = document.createElement('aside');
  banner.id = 'tictactest-staging-banner';
  banner.textContent = 'STAGING · Testumgebung';
  banner.style.cssText = 'padding:.5rem 1rem;text-align:center;background:#ffd875;color:#241a08;font-weight:bold';
  document.body.prepend(banner);
});
