import {violationMoney,type VehicleViolationResult} from './vehicle-violations';

// Rasterizing with the browser's font engine preserves Persian shaping in both formats.
export async function downloadViolation(result:VehicleViolationResult,feeToman:number){
 const warnings=result.data.warnings??[];
 await document.fonts.ready;
 const logo=new Image();logo.src='/khodrochare-3d-logo.webp';await logo.decode();
 const family=getComputedStyle(document.body).fontFamily;
 const pages:HTMLCanvasElement[]=[];let canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,y=0;
 function page(){canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754;ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,1240,1754);ctx.fillStyle='#15364b';ctx.fillRect(0,0,1240,190);const logoWidth=Math.min(180,120*logo.naturalWidth/logo.naturalHeight),logoHeight=logoWidth*logo.naturalHeight/logo.naturalWidth;ctx.drawImage(logo,52,95-logoHeight/2,logoWidth,logoHeight);ctx.direction='rtl';ctx.textAlign='right';ctx.fillStyle='#fff';ctx.font=`bold 36px ${family}`;ctx.fillText('خودروچاره | گزارش استعلام خلافی خودرو',1176,90);ctx.font=`24px ${family}`;ctx.fillText(result.variant==='DETAIL'?'استعلام با جزئیات':'استعلام بدون جزئیات',1176,140);ctx.fillStyle='#f58220';ctx.fillRect(0,190,1240,6);pages.push(canvas);y=245;}
 function line(value:string,bold=false){ctx.font=`${bold?'bold ':''}26px ${family}`;const lines:string[]=[];let current='';for(const char of value){if(ctx.measureText(current+char).width>1100){lines.push(current);current='';}current+=char;}lines.push(current);for(const text of lines){if(y>1600)page();ctx.font=`${bold?'bold ':''}26px ${family}`;ctx.fillStyle=bold?'#a74812':'#203e50';ctx.fillText(text,1176,y);y+=43;}}
 function field(label:string,value?:string|null){if(value)line(`${label}: ${value}`);}
 page();line('فاکتور هزینه استعلام و گزارش خلافی خودرو',true);
 line(`هزینه استعلام پرداخت‌شده: ${feeToman.toLocaleString('fa-IR')} تومان`);
 field('پلاک',result.data.plateChar||result.data.plateDictation);
 line(`مجموع خلافی: ${violationMoney(result.data.warningPrice??result.data.inquiryPrice)??'نامشخص'} تومان`,true);
 field('وضعیت شکایت',result.data.complaintDescription);field('آخرین به‌روزرسانی',result.data.updateDate);
 field('زمان استعلام',[result.data.inquiryDate,result.data.inquiryTime].filter(Boolean).join(' '));field('کد پیگیری',result.data.trackingCode);
 field('شناسه قبض کل',result.data.billID);field('شناسه پرداخت کل',result.data.payID);
 if(result.variant==='DETAIL'){
  line(`ریز جرایم: ${warnings.length.toLocaleString('fa-IR')} مورد`,true);
  for(const [index,w] of warnings.entries()){
   if(y>1320)page();y+=20;line(`${(index+1).toLocaleString('fa-IR')}. ${w.violationType?.description||'جریمه خودرو'}`,true);
   line(`مبلغ: ${violationMoney(w.finalPrice)??'نامشخص'} تومان`);
   field('کد تخلف',w.violationType?.code==null?null:String(w.violationType.code));field('تاریخ',w.violationOccureDate);field('ساعت',w.violationOccureTime);field('نوع ثبت',w.violationDeliveryType?.description);field('نشانی',w.violationAddress);field('شناسه قبض',w.billID);field('شناسه پرداخت',w.payID);field('شماره سریال',w.serialNumber);field('شناسه جریمه',w.warningID);
  }
 }
 y+=18;line('این گزارش استعلام است و گواهی پرداخت یا تسویه جرایم نیست.');
 if(result.variant!=='DETAIL'&&pages.length===1){const compact=document.createElement('canvas');compact.width=1240;compact.height=Math.min(1754,Math.max(700,y+120));compact.getContext('2d')!.drawImage(pages[0],0,0);pages[0]=compact;}
 for(const [index,p] of pages.entries()){const c=p.getContext('2d')!;c.fillStyle='#667c8a';c.font=`21px ${family}`;c.textAlign='center';c.fillText(`khodrochare.ir — صفحه ${(index+1).toLocaleString('fa-IR')} از ${pages.length.toLocaleString('fa-IR')}`,620,p.height-54);}
 let blob:Blob;
 if(result.variant==='DETAIL')blob=pdf(pages);else blob=await new Promise<Blob>((resolve,reject)=>pages[0].toBlob(value=>value?resolve(value):reject(new Error('ساخت تصویر انجام نشد.')),'image/png'));
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`khodrochare-violations-${result.data.trackingCode?.replace(/[^\w-]/g,'')||'report'}.${result.variant==='DETAIL'?'pdf':'png'}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function pdf(pages:HTMLCanvasElement[]){
 const encoder=new TextEncoder(),chunks:Uint8Array[]=[],offsets:number[]=[0];let size=0;
 function add(value:string|Uint8Array){const data=typeof value==='string'?encoder.encode(value):value;chunks.push(data);size+=data.length;}
 function object(id:number,body:string){offsets[id]=size;add(`${id} 0 obj\n${body}\nendobj\n`);}
 add('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
 pages.forEach((canvas,i)=>{const id=3+i*3,bytes=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.94).split(',')[1]),c=>c.charCodeAt(0));object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Image ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);offsets[id+1]=size;add(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);add(bytes);add('\nendstream\nendobj\n');const content='q\n595.28 0 0 841.89 0 0 cm\n/Image Do\nQ\n';object(id+2,`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}endstream`);});
 const start=size,count=3+pages.length*3;add(`xref\n0 ${count}\n0000000000 65535 f \n`);for(let i=1;i<count;i++)add(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);return new Blob(chunks as BlobPart[],{type:'application/pdf'});
}
