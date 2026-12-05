"use client";
import {useEffect,useRef,useState} from 'react';
import {api,errorMessage,type AssistanceRequest} from '@/lib/api';
import './location-permission.css';
import {startGateway} from '@/lib/use-wallet';
export function ReservationPayment({request,onChanged}:{request:AssistanceRequest;onChanged:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const key=useRef<string|null>(null),ref=useRef<HTMLDialogElement>(null),action=useRef(false);
 const awaiting=request.status==='AWAITING_RESERVATION';
 useEffect(()=>{const dialog=ref.current;if(!awaiting){dialog?.close();return;}const show=()=>{if(dialog&&!dialog.open&&!document.querySelector('dialog[open],.launch-splash'))dialog.showModal();};show();const timer=setInterval(show,300);return()=>clearInterval(timer);},[awaiting,request.id]);
 if(['CANCELLED','EXPIRED'].includes(request.status))return null;
 async function pay(){if(action.current)return;action.current=true;setBusy(true);setError('');key.current??=crypto.randomUUID();try{await startGateway(`/requests/${request.id}/reservation/checkout`,{idempotencyKey:key.current});}catch(e){setError(errorMessage(e));key.current=null;action.current=false;setBusy(false);}}
 async function cancel(){if(action.current)return;action.current=true;setBusy(true);setError('');try{await api(`/requests/${request.id}/no-agreement`,{method:'POST',body:{}});window.dispatchEvent(new Event('khodrochare:wallet-refresh'));onChanged();if(awaiting)window.location.assign('tel:02182801043');}catch(e){setError(errorMessage(e));}finally{action.current=false;setBusy(false);}}
 const content=<><h3>{request.status==='AWAITING_RESERVATION'?'اعزام کمتر از 10 دقیقه':'ورودی رزرو پرداخت شده'}</h3><p>مبلغ ورودی رزرو و اجرت: {(request.reservationRequiredToman||0).toLocaleString('fa-IR')} تومان</p><p>این مبلغ به‌صورت بیعانه نزد شرکت به امانت می‌ماند و در صورت عدم توافق، پیش از شروع کار، به کیف پول شما بازگردانده می‌شود. هزینه نهایی توافق‌شده، جدا از ورودی است.</p>{request.status==='AWAITING_RESERVATION'&&<><p>تا تأیید پرداخت، درخواست برای اعزام امدادگر منتشر نمی‌شود.</p><button className="primary-button" disabled={busy} onClick={pay}>پرداخت رزرو و ثبت درخواست</button></>}{!request.operationsStartedAt&&['AWAITING_RESERVATION','PENDING','ACCEPTED','ARRIVED'].includes(request.status)&&<button className={awaiting?"reservation-cancel-support":"text-link"} disabled={busy} onClick={cancel}>{request.status==='AWAITING_RESERVATION'?'لغو درخواست و تماس با پشتیبانی':'عدم توافق و بازگشت رزرو به کیف پول'}</button>}{error&&<p className="form-error" role="alert">{error}</p>}</>;
 return awaiting?<dialog ref={ref} className="location-permission reservation-decision" dir="rtl" aria-label="پرداخت رزرو" onCancel={e=>e.preventDefault()}>{content}</dialog>:<section className="parts-quote-panel" aria-label="پرداخت رزرو">{content}</section>;
}
