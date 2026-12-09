// Local HTTP fixture for positive/negative environment-test verification. Not a cloud report.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
const server = createServer((req,res) => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const body = { '/':'<html><b id="frontend-version"></b><b id="backend-version"></b><script src="app.js"></script></html>',
    '/terminal/':'<html>Test fixture, not a real ttyd session</html>', '/version':'1.2.0', '/frontend-version.txt':'1.2.0',
    '/health':'healthy', '/config.js':`window.TICTACTEST_CONFIG={terminalUrl:"${base}/terminal/",backendVersionUrl:"${base}/version"};` }[req.url];
  res.writeHead(body ? 200 : 404); res.end(body ?? 'missing');
});
server.listen(0,'127.0.0.1',() => {
  mkdirSync('build',{recursive:true});
  const base = `http://127.0.0.1:${server.address().port}`;
  writeFileSync('build/environment-fixture.json',JSON.stringify({ FRONTEND_URL:base,TERMINAL_URL:`${base}/terminal/`,BACKEND_VERSION_URL:`${base}/version` }));
  console.log(`Fixture ${base}`);
});
