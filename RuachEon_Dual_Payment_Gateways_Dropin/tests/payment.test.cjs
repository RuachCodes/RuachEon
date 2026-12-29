const test=require('node:test'),assert=require('node:assert/strict');
const handler=require('../api/payment.js');
const vm=require('node:vm'),fs=require('node:fs');
const id1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',id2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id3='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const a={id:id1,title:'Paystack deposit',description:'Pay through Paystack',mode:'fixed',currency:'NGN',amount_minor:10000,provider:'paystack',url:'https://paystack.shop/pay/deposit',enabled:true,show_on_site:true};
const b={...a,id:id2,title:'Balance',provider:'flutterwave',url:'https://flutterwave.com/pay/balance'};
const c={...b,id:id3,show_on_site:false,url:'https://flutterwave.com/pay/private'};
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'};
Object.assign(process.env,env);
async function invoke({id,settings={paystack_enabled:true,flutterwave_enabled:true},rows=[a,b,c],method='GET',failed=false}={}){
 const orig=global.fetch;const calls=[];global.fetch=async(url,opts)=>{
  calls.push(url);assert.equal(opts.headers.apikey,env.SUPABASE_SECRET_KEY);
  if(failed)return {ok:false};
  const u=new URL(url);
  const data=u.pathname.endsWith('settings')?[settings]:rows.filter(r=>r.enabled&&(!u.searchParams.has('show_on_site')||r.show_on_site)&&u.searchParams.get('provider').includes(r.provider)&&(!u.searchParams.has('id')||u.searchParams.get('id')==='eq.'+r.id));
  return {ok:true,json:async()=>data};
 };
 const result={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;},end(){return this;}};
 try{await handler({method,query:id===undefined?{}:{id}},result);return {result,calls};}finally{global.fetch=orig;}
}
test('public list returns neutral metadata, excludes unlisted links and destination',async()=>{const {result}=await invoke();assert.equal(result.code,200);assert.equal(result.body.length,2);assert.doesNotMatch(JSON.stringify(result.body),/paystack|flutterwave|"provider"|"url"/i);});
test('both providers redirect only to validated hosted checkout',async()=>{for(const row of [a,b,c]){const {result}=await invoke({id:row.id});assert.equal(result.code,302);assert.equal(result.headers.Location,row.url);}});
test('independent toggles and disabled links',async()=>{let {result}=await invoke({settings:{paystack_enabled:false,flutterwave_enabled:true}});assert.deepEqual(result.body.map(r=>r.id),[id2]);({result}=await invoke({id:id1,settings:{paystack_enabled:false,flutterwave_enabled:true}}));assert.equal(result.code,404);({result}=await invoke({id:id2,rows:[{...b,enabled:false}]}));assert.equal(result.code,404);});
test('invalid IDs, spoofed hosts and provider mismatches fail closed',async()=>{for(const id of ['../../','id=eq.1', ['abc']])assert.equal((await invoke({id})).result.code,404);for(const url of ['https://flutterwave.com.evil.example/pay/test','https://evil.example/pay/test','https://paystack.com/pay/wrong','https://flutterwave.com/pay/test?next=evil'])assert.equal((await invoke({id:id2,rows:[{...b,url}]})).result.code,404);});
test('database failures are generic',async()=>{const {result}=await invoke({failed:true});assert.equal(result.code,503);assert.doesNotMatch(JSON.stringify(result.body),/supabase|secret|provider/i);});
test('client-side validation and invoice matching support both providers',()=>{const ctx={window:{location:{origin:'https://example.com'}}};vm.runInNewContext(fs.readFileSync(require.resolve('../ruacheon-cms/payment-shared.js'),'utf8'),ctx);const p=ctx.window.RuachPay;for(const row of [a,b]){assert.equal(p.matches(row,'NGN',10000),true);assert.equal(p.matches(row,'USD',10000),false);assert.equal(p.matches(row,'NGN',10001),false);assert.equal(p.checkoutUrl(row.id),'https://example.com/api/payment?id='+row.id);}assert.equal(p.safeUrl(b.url,'paystack'),'');assert.equal(p.safeUrl('https://flutterwave.com.evil.example/pay/test','flutterwave'),'');});
