'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../ruacheon-cms/invoice-export.js'),'utf8');
function setup(){
 const canvases=[],downloads=[],blobs=[];
 class Canvas{
  constructor(){this.ops=[];canvases.push(this);const ops=this.ops;this.ctx={fillStyle:'',font:'',textAlign:'left',scale(){},drawImage(){},measureText(s){return {width:String(s).length*7};},fillRect(x,y,w,h){ops.push(['rect',this.fillStyle,x,y,w,h]);},fillText(s,x,y){ops.push(['text',this.fillStyle,s,x,y]);},createLinearGradient(){return {addColorStop(){}};}};}
  getContext(){return this.ctx;}
  toDataURL(){return 'data:image/jpeg;base64,AA==';}
  toBlob(cb){cb(new Blob(['mock image'],{type:'image/png'}));}
 }
 const window={RuachPay:{invoiceUrl:()=> 'https://example.com/invoice-payment.html?id=abc',matches:()=>false}};
 vm.runInNewContext(src,{window,TextEncoder,Uint8Array,atob,Blob,Image:class{constructor(){this.naturalWidth=342;this.naturalHeight=186;}async decode(){}},document:{createElement(tag){if(tag==='canvas')return new Canvas();return {click(){downloads.push(this.download);},remove(){}};},body:{append(){}}},URL:{createObjectURL(blob){blobs.push(blob);return 'blob:mock';},revokeObjectURL(){}},setTimeout(){}});
 return {canvases,downloads,blobs,exporter:window.RuachInvoiceExport};
}
const record={id:'abc',invoice_number:'RCH-TEST',content:{business:'Ruacheon',client:'Example client',project:'Demo project',issued:'2026-12-30',due:'2027-01-04',items:[{description:'Website design',qty:1,rate:200}],currency:'NGN',tax:0,stage:'issued',autoGateway:'flutterwave',notes:'Thank you'}};
const totals={subtotal:20000,discount:0,tax:0,total:20000,paid:5000,balance:15000,amounts:[20000]};
const money=(n,c)=>c+' '+(n/100).toFixed(2);
for(const theme of ['light','dark'])test(theme+' invoice PDF and PNG use selected theme and same payment details',async()=>{
 for(const type of ['pdf','png']){
  const {exporter,canvases,downloads,blobs}=setup();
  await exporter.download(type,record,totals,money,x=>x,'Partially paid',theme);
  assert.deepEqual(downloads,['RCH-TEST-'+theme+'.'+type]);
  assert.equal(blobs[0].type,type==='pdf'?'application/pdf':'image/png');
  assert.deepEqual(canvases[0].ops[0],['rect',theme==='dark'?'#0c0c0d':'#fff',0,0,794,1123]);
  const text=canvases.flatMap(c=>c.ops.filter(o=>o[0]==='text'));
  assert.ok(text.some(o=>o[2]==='NGN 150.00'));
  assert.ok(text.some(o=>o[2]==='INVOICE'));
  assert.ok(text.some(o=>o[2].includes('invoice-payment.html')));
  assert.ok(text.some(o=>o[2]==='Balance due'&&o[1]===(theme==='dark'?'#ffbf60':'#a83b17')));
 }
});
test('dark multipage canvas maintains dark background on every page',async()=>{
 const {exporter,canvases}=setup();
 const multi={...record,content:{...record.content,items:Array.from({length:50},()=>({description:'Long service description '.repeat(12),qty:1,rate:200}))}};
 await exporter.download('pdf',multi,{...totals,amounts:Array(50).fill(20000)},money,x=>x,'Pending','dark');
 assert.ok(canvases.length>1);assert.ok(canvases.every(c=>c.ops[0][1]==='#0c0c0d'));
});
