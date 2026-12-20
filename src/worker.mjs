import {Hono} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {HTTPFacilitatorClient} from '@x402/core/server';
import {ExactEvmScheme} from '@x402/evm/exact/server';
import {paymentMiddleware,x402ResourceServer} from '@x402/hono';
import {checkProration} from './check.mjs';
const recipient = '0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F';
const example = {currency:'CAD',start:'2026-12-01',end:'2026-12-31',billedMinor:'1500',
  changes:[{at:'2026-12-01',periodPriceMinor:'1000'},{at:'2026-12-16',periodPriceMinor:'2000'}]};
const app = new Hono();
const server = new x402ResourceServer(new HTTPFacilitatorClient({url:'https://facilitator.payai.network'}))
 .register('eip155:8453',new ExactEvmScheme());
const pay = paymentMiddleware({'POST /v1/check':{accepts:{scheme:'exact',network:'eip155:8453',payTo:recipient,price:'$0.10'},
 description:'Check day-weighted subscription invoice proration.',mimeType:'application/json'}},server);
app.get('/',c=>c.html(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Invoice Proration Check</title>
<main style="font:18px/1.5 system-ui;max-width:48rem;margin:3rem auto;padding:1rem"><h1>Invoice Proration Check</h1>
<p>Check a subscription invoice against day-weighted price changes. Amounts use integer minor units and totals round half up.</p>
<p>POST JSON to /v1/check. Price 0.10 USDC on Base via x402 V2. This check excludes taxes, discounts and usage charges.</p>
<p><a href="/example">Example request and result</a> · <a href="/.well-known/paycheck.json">Payment information</a> · <a href="/llms.txt">API instructions</a></p>
<p>For a C$300 scoped invoice reconciliation review, email <a href="mailto:jeremy@jeremycarter.ca">jeremy@jeremycarter.ca</a>.</p></main></html>`));
app.get('/example',c=>c.json({request:example,result:checkProration(example)}));
app.get('/llms.txt',c=>c.text('Invoice Proration Check\nPOST JSON to /v1/check. Price 0.10 USDC on Base via x402 V2.\nSee /example for request and result.\nDates are UTC calendar days, end exclusive. Money is an integer minor-unit string.\n'));
app.get('/.well-known/paycheck.json',c=>c.json({payTo:[recipient],requests:{'/v1/check':{method:'POST',headers:{'Content-Type':'application/json'},body:example}}}));
app.get('/v1/check',c=>c.json({method:'POST',price:'0.10 USDC',network:'eip155:8453',example:'/example'}));
app.use('/v1/check',bodyLimit({maxSize:32768}));
app.post('/v1/check',async(c,next)=>{
 if(!c.req.header('payment-signature')) {
  const quote={x402Version:2,error:'Payment required',resource:{url:c.req.url,description:'Check invoice proration',mimeType:'application/json'},
   accepts:[{scheme:'exact',network:'eip155:8453',amount:'100000',asset:'0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    maxTimeoutSeconds:300,extra:{name:'USD Coin',version:'2'},payTo:recipient}]};
  return new Response(JSON.stringify(quote),{status:402,headers:{'Content-Type':'application/json','Cache-Control':'no-store',
   'Payment-Required':btoa(JSON.stringify(quote)),'Access-Control-Expose-Headers':'Payment-Required, Payment-Response'}});
 }
 try {c.set('result',checkProration(await c.req.json()))} catch(e) {return c.json({error:e.message},400)}
 const response=await pay(c,next);
 if(response?.status===402 && response.headers.has('payment-required')) {
  const headers=new Headers(response.headers);headers.set('Content-Type','application/json');headers.set('Cache-Control','no-store');
  return new Response(atob(headers.get('payment-required')),{status:402,headers});
 }
 return response;
},c=>c.json(c.get('result')));
app.onError(()=>new Response(JSON.stringify({error:'Service temporarily unavailable'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}));
export default app;
