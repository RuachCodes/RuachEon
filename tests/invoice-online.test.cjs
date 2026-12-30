'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync(require.resolve('../ruacheon-cms/invoice-payment.js'),'utf8');
const html=fs.readFileSync(require.resolve('../invoice-payment.html'),'utf8');
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.disabled=false;this.textContent='';this.value='';}
 append(node){this.children.push(node);}
 replaceChildren(){this.children=[];}
 reportValidity(){return true;}
}
function mount(data){
 const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Node(m[1])]));
 const calls=[],navigation=[];let result=data;
 vm.runInNewContext(script,{URL,URLSearchParams,Intl,Date,location:{search:'?id=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',assign:url=>navigation.push(url),replace:url=>navigation.push(url)},document:{getElementById:id=>nodes.get(id),createElement:tag=>new Node(tag)},fetch:async(url,options)=>{calls.push({url,options});if(url.includes('action=start'))return {ok:true,json:async()=>({url:'https://checkout.flutterwave.com/demo'})};return {ok:result!==null,json:async()=>result};}});
 return {nodes,calls,navigation,update:value=>{result=value;}};
}
const sample={invoice:'INV-123',currency:'NGN',total:21500,paid:5000,balance:16500,enabled:true,details:{business:'Ruacheon',businessEmail:'business@example.com',client:'Customer',clientEmail:'client@example.com',clientAddress:'Billing address',issued:'2026-12-30',due:'2027-01-06',project:'Web project',notes:'Terms',payment:'Use this page',items:[{description:'<img src=x onerror=alert(1)>',qty:2,rate:10750,amount:21500}]},breakdown:{subtotal:21500,discount:0,tax:0,taxRate:0}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('online invoice renders full details as text, permits partial payment, refreshes and clears stale information on failure',async()=>{
 const {nodes,calls,navigation,update}=mount(sample);await flush();
 assert.equal(nodes.get('inv-details').hidden,false);
 assert.equal(nodes.get('inv-form').hidden,false);
 assert.equal(nodes.get('inv-amount').value,'165.00');
 assert.equal(nodes.get('inv-to').children[1].textContent,'client@example.com');
 assert.equal(nodes.get('inv-items').children[0].children[0].textContent,sample.details.items[0].description);
 assert.equal(nodes.get('inv-notes').textContent,'Terms');
 assert.equal(nodes.get('inv-instructions').textContent,'Use this page');
 nodes.get('inv-amount').value='100.00';await nodes.get('inv-form').onsubmit({preventDefault(){}});
 assert.equal(JSON.parse(calls.at(-1).options.body).amount,'100.00');
 assert.equal(navigation[0],'https://checkout.flutterwave.com/demo');
 const fresh=mount({...sample,paid:21500,balance:0});await flush();
 assert.equal(fresh.nodes.get('inv-details').hidden,false);
 assert.equal(fresh.nodes.get('inv-form').hidden,true);
 assert.equal(fresh.nodes.get('inv-badge').textContent,'Paid');
 fresh.update(null);await fresh.nodes.get('inv-refresh').onclick();
 assert.equal(fresh.nodes.get('inv-details').hidden,true);
 assert.equal(fresh.nodes.get('inv-refresh').disabled,false);
});

test('both Pay Now!!! buttons share amounts and prevent duplicate checkout; paid or unavailable invoice has no payment buttons',async()=>{
 assert.match(html, /id="inv-top-pay" type="submit">Pay Now!!!<\/button>/);
 assert.match(html, /id="inv-pay">Pay Now!!!<\/button>/);
 const {nodes,calls,navigation}=mount(sample);await flush();
 assert.equal(nodes.get('inv-top-form').hidden,false);
 assert.equal(nodes.get('inv-top-amount').value,'165.00');
 nodes.get('inv-top-amount').value='90.00';nodes.get('inv-top-amount').oninput();
 assert.equal(nodes.get('inv-amount').value,'90.00');
 nodes.get('inv-amount').value='80.00';nodes.get('inv-amount').oninput();
 assert.equal(nodes.get('inv-top-amount').value,'80.00');
 await Promise.all([nodes.get('inv-top-form').onsubmit({preventDefault(){}}),nodes.get('inv-form').onsubmit({preventDefault(){}})]);
 assert.equal(calls.filter(c=>c.url.includes('action=start')).length,1);
 assert.equal(JSON.parse(calls.at(-1).options.body).amount,'80.00');
 assert.equal(navigation.length,1);
 for(const d of [{...sample,paid:21500,balance:0},{...sample,enabled:false},null]){
  const m=mount(d);await flush();assert.equal(m.nodes.get('inv-top-form').hidden,true);assert.equal(m.nodes.get('inv-form').hidden,true);
 }
});
