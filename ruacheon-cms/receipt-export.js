/* Local-only branded exports. No external library, upload, or CDN. */
(() => {
 'use strict';
 const W=794,H=1123,M=47,S=2;
 const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 function wrap(ctx,value,width){
  const lines=[];for(const paragraph of String(value??'').split(/\r?\n/)){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;let test=line?line+' '+word:word;if(ctx.measureText(test).width<=width){line=test;continue;}if(line){lines.push(line);line='';}for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}}lines.push(line);}return lines;
 }
 async function pages(r,money,dateLabel){
  const t=r.totals,status=r.mode==="test"?"TEST — NOT LIVE":t.balance===0?"FULLY PAID":"PARTIALLY PAID";const record={invoice_number:r.number};
  const v={...r.details,currency:r.currency},logo=new Image();logo.src='/Ruach%20favicon.png';let hasLogo=true;try{await logo.decode();}catch{hasLogo=false;}const out=[];let ctx,y;
  function font(size=14,weight=400){ctx.font=weight+' '+size+'px Arial, sans-serif';}
  function txt(str,x,yy,size=14,color='#222629',weight=400,align='left'){font(size,weight);ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillText(String(str??''),x,yy);ctx.textAlign='left';}
  function rect(x,yy,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,yy,w,h);}
  function line(yy){rect(M,yy,W-M*2,1,'#e4e4e4');}
  function next(){const c=make(W*S,H*S);out.push(c);ctx=c.getContext('2d');ctx.scale(S,S);rect(0,0,W,H,'#fff');if(hasLogo){ctx.save();ctx.globalAlpha=.05;const ww=490,hh=ww*logo.naturalHeight/logo.naturalWidth;ctx.drawImage(logo,(W-ww)/2,(H-hh)/2,ww,hh);ctx.restore();}rect(0,0,W,9,'#e85321');rect(M,26,70,70,'#f7f7f8');if(hasLogo)ctx.drawImage(logo,M+3,43,64,64*logo.naturalHeight/logo.naturalWidth);font(23,700);const businessLines=wrap(ctx,v.business,290);txt(businessLines[0]||'Ruacheon',M+82,37,23,'#1d2022',700);if(businessLines.length>1)txt(businessLines.slice(1).join(' ').slice(0,40),M+82,64,13,'#444',400);txt('TIMELESS TECH',M+82,86,11,'#b73d17',700);txt('PAYMENT RECEIPT',W-M,35,24,'#202326',700,'right');txt(record.invoice_number,W-M,75,13,'#575b5d',400,'right');font(12,700);const statusWidth=ctx.measureText(status.toUpperCase()).width+20;rect(W-M-statusWidth,94,statusWidth,22,status==='FULLY PAID'?'#e5f5e9':'#fcebe1');txt(status.toUpperCase(),W-M-10,99,12,status==='FULLY PAID'?'#17643b':'#a83b17',700,'right');line(125);y=143;}
  function ensure(h){if(y+h>H-76)next();}
  function paragraph(value,{size=14,color='#35393b',weight=400,x=M,width=W-2*M,lh=20}={}){font(size,weight);const lines=wrap(ctx,value,width);for(const l of lines){ensure(lh);txt(l,x,y,size,color,weight);y+=lh;}}
  function section(label,body){if(!body)return;ensure(47);y+=11;line(y);y+=13;paragraph(label,{size:12,weight:700,color:'#a83b17'});paragraph(body);y+=6;}
  next();
  const from=[v.business,v.businessEmail,v.businessPhone,v.businessAddress].filter(Boolean).join('\n'),to=[v.client,v.clientEmail,v.clientAddress].filter(Boolean).join('\n');
  const cw=(W-2*M-14)/2;font(14);const fromLines=wrap(ctx,from,cw-28),toLines=wrap(ctx,to,cw-28);
  const partyHeight=Math.max(fromLines.length,toLines.length)*20+52;
  if(partyHeight<420){for(const [idx,label,lines] of [[0,'FROM',fromLines],[1,'BILL TO',toLines]]){const x=M+idx*(cw+14);rect(x,y,cw,partyHeight,'#f6f7f8');txt(label,x+14,y+13,12,'#a83b17',700);lines.forEach((l,i)=>txt(l,x+14,y+36+i*20,14,'#35393b',i===0?700:400));}y+=partyHeight+16;}
  else {paragraph('FROM',{size:12,weight:700,color:'#a83b17'});paragraph(from);y+=10;paragraph('BILL TO',{size:12,weight:700,color:'#a83b17'});paragraph(to);y+=16;}
  ensure(62);rect(M,y,W-2*M,57,'#f6f7f8');const meta=[['PAYMENT DATE',dateLabel(r.paymentDate)],['ISSUE DATE',dateLabel(v.issued)],['CURRENCY',v.currency]];meta.forEach(([label,val],i)=>{const x=M+14+i*(W-2*M)/3;txt(label,x,y+10,10,'#686e72',700);font(13,700);const safe=String(val||'—');ctx.save();ctx.beginPath();ctx.rect(x,y+25,(W-2*M)/3-22,25);ctx.clip();txt(safe,x,y+28,13,'#222629',700);ctx.restore();});y+=73;
  paragraph('Invoice: '+r.invoice+'   |   Due: '+dateLabel(v.due),{size:12});y+=6;
  if(v.project){paragraph('Project: '+v.project,{weight:700});y+=12;}
  function tableHeader(){ensure(35);rect(M,y,W-2*M,32,'#24272b');txt('DESCRIPTION',M+9,y+9,12,'#fff',700);txt('QTY',432,y+9,12,'#fff',700,'right');txt('UNIT PRICE',588,y+9,12,'#fff',700,'right');txt('AMOUNT',W-M-9,y+9,12,'#fff',700,'right');y+=32;}
  tableHeader();
  for(let i=0;i<v.items.length;i++){const item=v.items[i];font(13);const lines=wrap(ctx,item.description,340);let cursor=0;while(cursor<lines.length){if(y+38>H-76){next();tableHeader();}const fit=Math.max(1,Math.floor((H-76-y-18)/19));const chunk=lines.slice(cursor,cursor+fit),rowY=y;for(let j=0;j<chunk.length;j++)txt(chunk[j],M+9,rowY+9+j*19,13);if(cursor===0){txt(item.qty,432,rowY+9,13,'#222',400,'right');txt(money(item.rate,v.currency),588,rowY+9,12,'#222',400,'right');txt(money(item.amount,v.currency),W-M-9,rowY+9,12,'#222',700,'right');}else txt('Continued',W-M-9,rowY+9,11,'#666',400,'right');y+=Math.max(38,chunk.length*19+18);line(y);cursor+=chunk.length;if(cursor<lines.length){next();tableHeader();}}}

  y+=17;ensure(280);
  for(const [label,value,highlight] of [['Subtotal',t.subtotal],['Discount',t.discount],['Tax ('+v.tax+'%)',t.tax],['Invoice total',t.total],['Previously paid',t.previous],['This payment',t.received,true],['Total paid',t.paid],['Balance at payment',t.balance,true]]){if(highlight)rect(390,y, W-M-390,34,'#fbece4');else rect(390,y+32,W-M-390,1,'#e8eaec');txt(label,400,y+8,13,highlight?'#a83b17':'#333',highlight?700:400);txt(money(value,v.currency),W-M-8,y+8,14,highlight?'#a83b17':'#222',700,'right');y+=33;}
  y+=8;paragraph('Amounts and balance are recorded at the time of this payment.',{size:12,color:'#666'});
  section('NOTES / TERMS',v.notes);
  ensure(205);y+=14;line(y);y+=12;
  const matrix=r.qr,n=matrix.length+8,unit=2.6,qrSize=n*unit;
  rect(M,y,qrSize,qrSize,'#fff');for(let j=0;j<matrix.length;j++)for(let i=0;i<matrix[j].length;i++)if(matrix[j][i])rect(M+(i+4)*unit,y+(j+4)*unit,unit,unit,'#111');
  const qrY=y;paragraph('VERIFY THIS RECEIPT',{x:M+qrSize+15,width:W-2*M-qrSize-15,size:12,weight:700,color:'#a83b17'});paragraph('Scan the code or compare this record online:',{x:M+qrSize+15,width:W-2*M-qrSize-15,size:12});paragraph(r.verificationUrl,{x:M+qrSize+15,width:W-2*M-qrSize-15,size:11});y=Math.max(y,qrY+qrSize)+12;
  paragraph('Payment reference: '+r.reference,{size:11,color:'#555'});y+=6;paragraph('Thank you for choosing Ruacheon.',{weight:700,color:'#a83b17'});
  out.forEach((c,i)=>{ctx=c.getContext('2d');line(H-58);txt('RUACHEON  •  TIMELESS TECH',M,H-44,10,'#666',700);txt('Page '+(i+1)+' of '+out.length,W-M,H-44,10,'#666',400,'right');});return out;
 }
 const enc=new TextEncoder(),bytes=s=>enc.encode(s);
 function pdfFromCanvases(canvases){
  const parts=[bytes('%PDF-1.4\n% Ruacheon payment receipt\n')],offsets=[0];let size=parts[0].length;const add=x=>{const b=typeof x==='string'?bytes(x):x;parts.push(b);size+=b.length;};
  function obj(id,body,stream){offsets[id]=size;add(id+' 0 obj\n'+body);if(stream){add('\nstream\n');add(stream);add('\nendstream');}add('\nendobj\n');}
  const count=canvases.length;obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+count+' /Kids ['+canvases.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  canvases.forEach((c,i)=>{const page=3+i*3,img=page+1,stream=page+2;const jpeg=Uint8Array.from(atob(c.toDataURL('image/jpeg',0.94).split(',')[1]),x=>x.charCodeAt(0));const content=bytes('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+img+' 0 R >> >> /Contents '+stream+' 0 R >>');obj(img,'<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>',jpeg);obj(stream,'<< /Length '+content.length+' >>',content);});
  const xref=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
 }
 function downloadFile(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
 async function download(r,money,dateLabel){const canvases=await pages(r,money,dateLabel);downloadFile(pdfFromCanvases(canvases),r.number.replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf');}
 window.RuachReceiptExport={download};
})();
