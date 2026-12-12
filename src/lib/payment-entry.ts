const gatewayHosts=new Set(['payment.zarinpal.com','sandbox.zarinpal.com']);

export function safePaymentEntryUrl(raw:string){
 const entry=new URL(raw);
 if(entry.protocol!=='https:'||entry.hostname!=='khodrochare.ir'||entry.port||entry.username||entry.password||entry.pathname!=='/payment/redirect'||entry.hash)throw new Error('نشانی پرداخت معتبر نیست.');
 const values=entry.searchParams.getAll('to');
 if(values.length!==1||entry.searchParams.size!==1)throw new Error('نشانی پرداخت معتبر نیست.');
 const target=new URL(values[0]);
 if(target.protocol!=='https:'||target.username||target.password||target.port||!gatewayHosts.has(target.hostname)||!/^\/pg\/StartPay\/[AS][A-Za-z0-9]{35}$/.test(target.pathname)||target.search||target.hash)throw new Error('نشانی پرداخت معتبر نیست.');
 return entry.href;
}
