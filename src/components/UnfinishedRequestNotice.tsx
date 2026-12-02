"use client";
import {useEffect,useRef,useState} from 'react';
import {api,type AssistanceRequest} from '@/lib/api';
import './location-permission.css';
export function useUnfinishedRequest(){
 const [request,setRequest]=useState<AssistanceRequest|null>(null),[open,setOpen]=useState(false);
 useEffect(()=>{const c=new AbortController();let first=true;async function load(){try{const data=await api<{request:AssistanceRequest|null}>('/requests/unresolved',{signal:c.signal});if(!c.signal.aborted){setRequest(data.request||null);if(first&&data.request)setOpen(true);first=false;}}catch{}}
 const resume=()=>{first=true;void load();};const show=()=>{setOpen(true);void load();};void load();window.addEventListener('focus',resume);window.addEventListener('khodrochare:request-finalized',load);window.addEventListener('khodrochare:unfinished-request',show);const timer=setInterval(()=>{if(document.visibilityState==='visible')void load();},15000);return()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',resume);window.removeEventListener('khodrochare:request-finalized',load);window.removeEventListener('khodrochare:unfinished-request',show);};},[]);
 return {request,open,setOpen};
}
export function UnfinishedRequestNotice({request,open,onClose,onContinue}:{request:AssistanceRequest|null;open:boolean;onClose:()=>void;onContinue:(request:AssistanceRequest)=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const element=ref.current;if(open&&request&&!element?.open)element?.showModal();else if(!open||!request)element?.close();},[open,request]);
 return <dialog ref={ref} className="location-permission" aria-labelledby="unfinished-request-title" dir="rtl" onCancel={event=>{event.preventDefault();onClose();}}><h2 id="unfinished-request-title">یک بار شما نهایی نشده است</h2><p>ابتدا وضعیت و پرداخت بار قبلی را تکمیل کنید. تا تعیین تکلیف آن، ثبت یا پذیرش بار جدید ممکن نیست.</p>{request&&<p>خودرو: {request.vehicleName} · شناسه: <bdi>{request.id}</bdi></p>}<button className="primary-button" onClick={()=>{if(request)onContinue(request);onClose();}}>پیگیری و نهایی‌کردن بار</button><button className="location-permission-later" onClick={onClose}>بستن</button></dialog>;
}
