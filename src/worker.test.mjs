import test from 'node:test';
import assert from 'node:assert/strict';
import app from './worker.mjs';
test('public example and payment quote describe the service',async()=>{
 const example=await app.request('https://example.test/example');
 assert.equal(example.status,200);
 assert.equal((await example.json()).result.expectedMinor,'1500');
 const response=await app.request('https://example.test/v1/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 assert.equal(response.status,402);
 const quote=await response.json();
 assert.equal(quote.accepts[0].amount,'100000');
 assert.equal(quote.accepts[0].network,'eip155:8453');
 assert.deepEqual(JSON.parse(atob(response.headers.get('payment-required'))),quote);
});

test('malformed payment signatures are rejected before payment processing',async()=>{
 for(const signature of ['e30=','not-base64!',btoa('null'),btoa('{"x402Version":2}')]) {
  const response=await app.request('https://example.test/v1/check',{
   method:'POST',headers:{'Content-Type':'application/json','Payment-Signature':signature},body:'{}'
  });
  assert.equal(response.status,400);
  assert.equal((await response.json()).error,'Invalid payment signature format');
 }
});
