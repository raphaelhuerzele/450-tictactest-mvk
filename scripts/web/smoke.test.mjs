import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { smoke } from './smoke.mjs';
test('read-only smoke passes healthy endpoint versions and fails a deliberately wrong frontend version',async () => {
  let frontendVersion = '1.2.0';
  const server = createServer((req,res) => {
    const body = { '/':'<html><b id="frontend-version"></b><b id="backend-version"></b><script src="app.js"></script></html>',
      '/terminal/':'<!doctype html><html>ttyd</html>', '/version':'1.2.0','/frontend-version.txt':frontendVersion,'/health':'healthy' }[req.url];
    res.writeHead(body ? 200 : 404); res.end(body ?? 'missing');
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const config = { FRONTEND_URL:base,TERMINAL_URL:`${base}/terminal/`,BACKEND_VERSION_URL:`${base}/version` };
    assert.equal((await smoke(config,{backend:'1.2.0',frontend:'1.2.0'})).passed,true);
    frontendVersion = 'broken';
    await assert.rejects(smoke(config,{backend:'1.2.0',frontend:'1.2.0'}));
  } finally { await new Promise(resolve => server.close(resolve)); }
});
