import {Hono} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {cors} from 'hono/cors';
import {HTTPFacilitatorClient} from '@x402/core/server';
import {ExactEvmScheme} from '@x402/evm/exact/server';
import {paymentMiddleware,x402ResourceServer} from '@x402/hono';
import {checkProration} from './check.mjs';
const recipient = '0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F';
const example = {currency:'CAD',start:'2026-12-01',end:'2026-12-31',billedMinor:'1500',
  changes:[{at:'2026-12-01',periodPriceMinor:'1000'},{at:'2026-12-16',periodPriceMinor:'2000'}]};
const app = new Hono();
app.use('/v1/check',cors({origin:'*',allowMethods:['POST','OPTIONS'],allowHeaders:['Content-Type','Payment-Signature'],
 exposeHeaders:['Payment-Required','Payment-Response'],maxAge:86400}));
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
app.get('/openapi.json',c=>c.json({
 openapi:'3.1.0',info:{title:'Invoice Proration Check',version:'1.0.0'},
 paths:{'/v1/check':{post:{operationId:'checkInvoiceProration',
  description:'Compare billed minor units with day-weighted full-period prices. End date is exclusive.',
  'x-payment-info':{protocols:[{x402:{}}],price:{mode:'fixed',currency:'USD',amount:'0.10'}},
  requestBody:{required:true,content:{'application/json':{schema:{type:'object',
   required:['currency','start','end','billedMinor','changes'],properties:{
    currency:{type:'string',enum:['CAD','USD','EUR','GBP']},start:{type:'string',format:'date'},
    end:{type:'string',format:'date'},billedMinor:{type:'string',pattern:'^(0|[1-9][0-9]{0,12})$'},
    changes:{type:'array',minItems:1,maxItems:100,items:{type:'object',required:['at','periodPriceMinor'],
     properties:{at:{type:'string',format:'date'},periodPriceMinor:{type:'string'}}}}
  }},example}}},
  responses:{'200':{description:'Expected amount, billed amount and signed difference'},
   '400':{description:'Invalid input'},'402':{description:'Payment required'}}}}}
}));
const x402Manifest=c=>c.json({x402Version:2,name:'Invoice Proration Check',resources:[{
 url:new URL('/v1/check',c.req.url).href,method:'POST',network:'eip155:8453',price_usdc:'0.10',
 description:'Check day-weighted invoice proration',example_url:new URL('/example',c.req.url).href,probe_body:example
}]});
app.get('/.well-known/x402',x402Manifest);
app.get('/.well-known/x402.json',x402Manifest);

app.get('/llms.txt',c=>c.text('Invoice Proration Check\nPOST JSON to /v1/check. Price 0.10 USDC on Base via x402 V2.\nSee /example for request and result and /openapi.json for the schema.\nDates are UTC calendar days, end exclusive. Money is an integer minor-unit string.\n'));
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
 try {
  const payment=JSON.parse(atob(c.req.header('payment-signature')));
  if(payment?.x402Version!==2 || payment?.accepted?.scheme!=='exact' ||
     payment?.accepted?.network!=='eip155:8453' || !payment.payload ||
     typeof payment.payload!=='object' || Array.isArray(payment.payload)) throw new Error();
 } catch {
  return c.json({error:'Invalid payment signature format'},400,{'Cache-Control':'no-store'});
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
