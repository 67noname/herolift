import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceFetch, networkMessage } from '../lib/network.ts';
import { formatWeight } from '../lib/format.ts';

test('kg remains canonical after displaying both locales repeatedly', () => {
  const original = 42.5;
  for (let n=0; n<100; n++) {
    assert.equal(formatWeight(original, 'en'), '42.5');
    assert.equal(formatWeight(original, 'ru'), '42,5');
  }
});
test('classifies errors and only reports timeout after the deadline', async t => {
  t.mock.method(globalThis, 'fetch');
  for (const [status,code] of [[401,'auth'],[403,'permission'],[429,'limit'],[500,'server'],[503,'unavailable'],[400,'23514']]) {
    fetch.mock.mockImplementation(async () => Response.json({code:'23514'},{status}));
    const result = await (await serviceFetch('https://example.invalid')).json();
    assert.equal(result.code,code);
    assert.notEqual(networkMessage(result,'en'),networkMessage(result,'ru'));
  }
  t.mock.getter(globalThis,'navigator',()=>({onLine:true}));
  fetch.mock.mockImplementation(async () => { throw new TypeError(); });
  assert.equal((await (await serviceFetch('https://example.invalid')).json()).code,'network');
  fetch.mock.mockImplementation((_url,{signal}) => new Promise((_,reject) => signal.addEventListener('abort',()=>reject(signal.reason))));
  t.mock.timers.enable({apis:['setTimeout']});
  let done=false;
  const pending=serviceFetch('https://example.invalid').then(r=>{done=true;return r.json()});
  t.mock.timers.tick(9999);
  await Promise.resolve();
  assert.equal(done,false);
  t.mock.timers.tick(1);
  assert.equal((await pending).code,'timeout');
});
test('passes successful RPC responses with no content through', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {status:204}));
  assert.equal((await serviceFetch('https://example.invalid')).status,204);
});
