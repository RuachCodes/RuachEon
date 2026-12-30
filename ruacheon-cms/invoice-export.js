/* Local-only branded exports. No external library, upload, or CDN. */
(() => {
 'use strict';
 const W=794,H=1123,M=47,S=2;
 const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 function wrap(ctx,value,width){
  const lines=[];for(const paragraph of String(value??'').split(/\r?\n/)){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;let test=line?line+' '+word:word;if(ctx.measureText(test).width<=width){line=test;continue;}if(line){lines.push(line);line='';}for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}}lines.push(line);}return lines;
 }
 async function pages(record,t,money,dateLabel,status,theme='light'){
  const dark=theme==='dark';
  const C=dark?{
   paper:'#0c0c0d',stripe:'#ff651b',logo:'#19191a',heading:'#fff5eb',title:'#fff5eb',sub:'#bcb8b3',accent:'#ffb33e',muted:'#a8a29e',text:'#f3efe9',card:'#171719',line:'#343131',table:'#29201b',tableText:'#ffcc79',row:'#f3efe9',totalLine:'#343131',due:'#342116',dueText:'#ffbf60',paidBg:'#142e22',paidText:'#8ee0b2',statusBg:'#342116',statusText:'#ffbf60',footer:'#aaa5a0'
  }:{
   paper:'#fff',stripe:'#e85321',logo:'#f7f7f8',heading:'#1d2022',title:'#202326',sub:'#444',accent:'#a83b17',muted:'#686e72',text:'#35393b',card:'#f6f7f8',line:'#e4e4e4',table:'#24272b',tableText:'#fff',row:'#222',totalLine:'#e8eaec',due:'#fbece4',dueText:'#a83b17',paidBg:'#e5f5e9',paidText:'#17643b',statusBg:'#fcebe1',statusText:'#a83b17',footer:'#666'
  };
  const v=record.content,logo=new Image();logo.src='/Ruach%20favicon.png';await logo.decode();const out=[];let ctx,y;
  function font(size=14,weight=400){ctx.font=weight+' '+size+'px Arial, sans-serif';}
  function txt(str,x,yy,size=14,color=C.row,weight=400,align='left'){font(size,weight);ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillText(String(str??''),x,yy);ctx.textAlign='left';}
  function rect(x,yy,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,yy,w,h);}
  function line(yy){rect(M,yy,W-M*2,1,C.line);}
  function next(){const c=make(W*S,H*S);out.push(c);ctx=c.getContext('2d');ctx.scale(S,S);rect(0,0,W,H,C.paper);if(dark){const g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'#ff591a');g.addColorStop(1,'#ffc34c');rect(0,0,W,9,g);}else rect(0,0,W,9,C.stripe);rect(M,26,70,70,C.logo);ctx.drawImage(logo,M+3,43,64,64*logo.naturalHeight/logo.naturalWidth);font(23,700);const businessLines=wrap(ctx,v.business,340);txt(businessLines[0]||'Ruacheon',M+82,37,23,C.heading,700);if(businessLines.length>1)txt(businessLines.slice(1).join(' ').slice(0,40),M+82,64,13,C.sub,400);txt('TIMELESS TECH',M+82,86,11,C.accent,700);txt('INVOICE',W-M,35,31,C.title,700,'right');txt(record.invoice_number,W-M,75,13,C.muted,400,'right');font(12,700);const statusWidth=ctx.measureText(status.toUpperCase()).width+20;rect(W-M-statusWidth,94,statusWidth,22,status==='Paid'?C.paidBg:C.statusBg);txt(status.toUpperCase(),W-M-10,99,12,status==='Paid'?C.paidText:C.statusText,700,'right');line(125);y=143;}
  function ensure(h){if(y+h>H-76)next();}
  function paragraph(value,{size=14,color=C.text,weight=400,x=M,width=W-2*M,lh=20}={}){font(size,weight);const lines=wrap(ctx,value,width);for(const l of lines){ensure(lh);txt(l,x,y,size,color,weight);y+=lh;}}
  function section(label,body){if(!body)return;ensure(47);y+=11;line(y);y+=13;paragraph(label,{size:12,weight:700,color:C.accent});paragraph(body);y+=6;}
  next();
  const from=[v.business,v.businessEmail,v.businessPhone,v.businessAddress].filter(Boolean).join('\n'),to=[v.client,v.clientEmail,v.clientAddress].filter(Boolean).join('\n');
  const cw=(W-2*M-14)/2;font(14);const fromLines=wrap(ctx,from,cw-28),toLines=wrap(ctx,to,cw-28);
  const partyHeight=Math.max(fromLines.length,toLines.length)*20+52;
  if(partyHeight<420){for(const [idx,label,lines] of [[0,'FROM',fromLines],[1,'BILL TO',toLines]]){const x=M+idx*(cw+14);rect(x,y,cw,partyHeight,C.card);txt(label,x+14,y+13,12,C.accent,700);lines.forEach((l,i)=>txt(l,x+14,y+36+i*20,14,C.text,i===0?700:400));}y+=partyHeight+16;}
  else {paragraph('FROM',{size:12,weight:700,color:C.accent});paragraph(from);y+=10;paragraph('BILL TO',{size:12,weight:700,color:C.accent});paragraph(to);y+=16;}
  ensure(62);rect(M,y,W-2*M,57,C.card);const meta=[['ISSUE DATE',dateLabel(v.issued)],['DUE DATE',dateLabel(v.due)],['CURRENCY',v.currency]];meta.forEach(([label,val],i)=>{const x=M+14+i*(W-2*M)/3;txt(label,x,y+10,10,C.muted,700);txt(val,x,y+28,14,C.row,700);});y+=73;
  if(v.project){paragraph('Project: '+v.project,{weight:700});y+=12;}
  function tableHeader(){ensure(35);rect(M,y,W-2*M,32,C.table);txt('DESCRIPTION',M+9,y+9,12,C.tableText,700);txt('QTY',432,y+9,12,C.tableText,700,'right');txt('UNIT PRICE',588,y+9,12,C.tableText,700,'right');txt('AMOUNT',W-M-9,y+9,12,C.tableText,700,'right');y+=32;}
  tableHeader();
  for(let i=0;i<v.items.length;i++){const item=v.items[i];font(13);const lines=wrap(ctx,item.description,340);let cursor=0;while(cursor<lines.length){if(y+38>H-76){next();tableHeader();}const fit=Math.max(1,Math.floor((H-76-y-18)/19));const chunk=lines.slice(cursor,cursor+fit),rowY=y;for(let j=0;j<chunk.length;j++)txt(chunk[j],M+9,rowY+9+j*19,13);if(cursor===0){txt(item.qty,432,rowY+9,13,C.row,400,'right');txt(money(Math.round(Number(item.rate)*100),v.currency),588,rowY+9,12,C.row,400,'right');txt(money(t.amounts[i],v.currency),W-M-9,rowY+9,12,C.row,700,'right');}else txt('Continued',W-M-9,rowY+9,11,C.footer,400,'right');y+=Math.max(38,chunk.length*19+18);line(y);cursor+=chunk.length;if(cursor<lines.length){next();tableHeader();}}}

  y+=17;ensure(210);
  for(const [label,value,highlight] of [['Subtotal',t.subtotal],['Discount',t.discount],['Tax ('+v.tax+'%)',t.tax],['Total',t.total],['Amount paid',t.paid],['Balance due',t.balance,true]]){if(highlight)rect(390,y, W-M-390,34,C.due);else rect(390,y+32,W-M-390,1,C.totalLine);txt(label,400,y+8,13,highlight?C.dueText:C.text,highlight?700:400);txt(money(value,v.currency),W-M-8,y+8,14,highlight?C.dueText:C.row,700,'right');y+=33;}
  if(v.autoGateway&&t.balance>0&&v.stage!=='cancelled')section('PAY ONLINE','See your live balance and pay securely using '+window.RuachPay.invoiceUrl(record.id));else if(v.paymentLink&&window.RuachPay.matches(v.paymentLink,v.currency,t.balance))section('PAY ONLINE','Pay '+money(t.balance,v.currency)+' using '+window.RuachPay.checkoutUrl(v.paymentLink.id));
  section('PAYMENT INSTRUCTIONS',v.payment);section('NOTES / TERMS',v.notes);y+=15;paragraph('Thank you for choosing '+v.business+'.',{weight:700,color:C.accent});
  out.forEach((c,i)=>{ctx=c.getContext('2d');line(H-58);txt('RUACHEON  •  TIMELESS TECH',M,H-44,10,C.footer,700);txt('Page '+(i+1)+' of '+out.length,W-M,H-44,10,C.footer,400,'right');});return out;
 }
 const enc=new TextEncoder(),bytes=s=>enc.encode(s);
 function pdfFromCanvases(canvases){
  const parts=[bytes('%PDF-1.4\n% Ruacheon invoice\n')],offsets=[0];let size=parts[0].length;const add=x=>{const b=typeof x==='string'?bytes(x):x;parts.push(b);size+=b.length;};
  function obj(id,body,stream){offsets[id]=size;add(id+' 0 obj\n'+body);if(stream){add('\nstream\n');add(stream);add('\nendstream');}add('\nendobj\n');}
  const count=canvases.length;obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+count+' /Kids ['+canvases.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  canvases.forEach((c,i)=>{const page=3+i*3,img=page+1,stream=page+2;const jpeg=Uint8Array.from(atob(c.toDataURL('image/jpeg',0.94).split(',')[1]),x=>x.charCodeAt(0));const content=bytes('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+img+' 0 R >> >> /Contents '+stream+' 0 R >>');obj(img,'<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>',jpeg);obj(stream,'<< /Length '+content.length+' >>',content);});
  const xref=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
 }
 function downloadFile(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
 async function download(type,record,t,money,dateLabel,status,theme='light'){const selected=theme==='dark'?'dark':'light';const canvases=await pages(record,t,money,dateLabel,status,selected);const name=record.invoice_number.replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+selected;if(type==='pdf'){downloadFile(pdfFromCanvases(canvases),name+'.pdf');return;}
  // Stitch pages; reduce scale for large invoices to stay within common browser canvas limits.
  const scale=Math.min(S,Math.sqrt(14000000/(W*H*canvases.length)),16000/(H*canvases.length));const c=make(Math.floor(W*scale),Math.floor(H*scale)*canvases.length),ctx=c.getContext('2d');if(!ctx)throw Error('Image is too large. Download the PDF instead.');const ph=Math.floor(H*scale);canvases.forEach((p,i)=>ctx.drawImage(p,0,i*ph,c.width,ph));const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Image export failed. Use PDF or try again.');downloadFile(blob,name+'.png');}
 window.RuachInvoiceExport={download};
})();
