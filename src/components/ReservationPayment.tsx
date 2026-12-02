"use client";
import {useRef,useState} from 'react';
import {api,errorMessage,type AssistanceRequest} from '@/lib/api';
import {startGateway} from '@/lib/use-wallet';
export function ReservationPayment({request,onChanged}:{request:AssistanceRequest;onChanged:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const key=useRef<string|null>(null);
 if(['CANCELLED','EXPIRED'].includes(request.status))return null;
 async function pay(){if(busy)return;setBusy(true);setError('');key.current??=crypto.randomUUID();try{await startGateway(`/requests/${request.id}/reservation/checkout`,{idempotencyKey:key.current});}catch(e){setError(errorMessage(e));key.current=null;setBusy(false);}}
 async function cancel(){if(busy)return;setBusy(true);setError('');try{await api(`/requests/${request.id}/no-agreement`,{method:'POST',body:{}});window.dispatchEvent(new Event('khodrochare:wallet-refresh'));onChanged();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
 return <section className="parts-quote-panel" aria-label="پرداخت رزرو"><h3>{request.status==='AWAITING_RESERVATION'?'هزینه رزرو را پرداخت کنید':'ورودی رزرو پرداخت شده'}</h3><p>مبلغ ورودی رزرو و اجرت: {(request.reservationRequiredToman||0).toLocaleString('fa-IR')} تومان</p><p>این مبلغ به‌صورت بیعانه نزد شرکت به امانت می‌ماند و در صورت عدم توافق، پیش از شروع کار، به کیف پول شما بازگردانده می‌شود. هزینه نهایی توافق‌شده، جدا از ورودی است.</p>{request.status==='AWAITING_RESERVATION'&&<><p>تا تأیید پرداخت، درخواست برای اعزام امدادگر منتشر نمی‌شود.</p><button className="primary-button" disabled={busy} onClick={pay}>پرداخت آنلاین رزرو</button></>}{!request.operationsStartedAt&&['AWAITING_RESERVATION','PENDING','ACCEPTED','ARRIVED'].includes(request.status)&&<button className="text-link" disabled={busy} onClick={cancel}>{request.status==='AWAITING_RESERVATION'?'لغو درخواست پرداخت‌نشده':'عدم توافق و بازگشت رزرو به کیف پول'}</button>}{error&&<p className="form-error" role="alert">{error}</p>}</section>;
}
