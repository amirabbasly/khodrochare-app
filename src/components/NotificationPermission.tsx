"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {api,errorMessage} from '@/lib/api';
import './location-permission.css';
import './notification-permission.css';
type Config={enabled:boolean;publicKey:string|null};
type Props={driver?:boolean;available?:boolean;jobState?:boolean|null};
const iOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const installed=()=>matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
const supported=()=>window.isSecureContext&&'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
const permission=()=>('Notification' in window?Notification.permission:'default');
export function NotificationPermission({driver=false,available=false,jobState=null}:Props){
 const ref=useRef<HTMLDialogElement>(null),registration=useRef<ServiceWorkerRegistration|null>(null),lastReady=useRef(available),lastJobs=useRef<boolean|null>(null),lock=useRef(false),dismissed=useRef(false);
 const[client,setClient]=useState(false);useEffect(()=>setClient(true),[]);
 const[config,setConfig]=useState<Config|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[registered,setRegistered]=useState(false),[error,setError]=useState(''),[state,setState]=useState('default'),[guide,setGuide]=useState(false);
 useEffect(()=>{lastReady.current=available;},[available]);
 const sync=useCallback(async(key:string)=>{
  if(!supported())throw new Error('این نسخه از اعلان وب پشتیبانی نمی‌کند.');
  let worker=await navigator.serviceWorker.getRegistration('/');worker??=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});
  let timer:ReturnType<typeof setTimeout>|undefined;try{registration.current=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('راه‌اندازی اعلان طول کشید؛ دوباره تلاش کنید.')),12000);})]);}finally{clearTimeout(timer);}
  worker=registration.current;let subscription=await worker.pushManager.getSubscription();const binary=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
  if(subscription?.options.applicationServerKey){const old=new Uint8Array(subscription.options.applicationServerKey);if(old.length!==binary.length||old.some((value,index)=>value!==binary[index])){await subscription.unsubscribe();subscription=null;}}
  subscription??=await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:binary.buffer});
  await api('/notifications/subscriptions',{method:'POST',body:{subscription:subscription.toJSON(),appOrigin:location.origin,available:driver&&lastReady.current}});setRegistered(true);setError('');
 },[driver]);
 useEffect(()=>{const c=new AbortController();let alive=true;
  async function load(){try{const value=await api<Config>('/notifications/config',{signal:c.signal});if(!alive)return;setConfig(value);setState(permission());if(value.enabled&&permission()==='granted'){try{await sync(value.publicKey!);if(alive)setOpen(false);}catch(e){if(alive){setError(errorMessage(e));setOpen(true);}}}else if(value.enabled&&!dismissed.current)setOpen(true);}catch{}}
  const manual=()=>{dismissed.current=false;setOpen(true);void load();};const focus=()=>{setState(permission());if(permission()==='granted')void load();};const resume=()=>{if(document.visibilityState==='visible'){dismissed.current=false;void load();}};void load();window.addEventListener('khodrochare:enable-notifications',manual);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',resume);const changed=()=>void load();navigator.serviceWorker?.addEventListener('message',changed);return()=>{alive=false;c.abort();window.removeEventListener('khodrochare:enable-notifications',manual);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',resume);navigator.serviceWorker?.removeEventListener('message',changed);};
 },[sync]);
 useEffect(()=>{if(!registered||!config?.publicKey||permission()!=='granted')return;void sync(config.publicKey).catch(e=>setError(errorMessage(e)));},[available,registered,config?.publicKey,sync]);
 useEffect(()=>{const element=ref.current;if(!open){element?.close();return;}function show(){if(element&&!element.open&&!document.querySelector('dialog[open],.launch-splash,[role="dialog"][aria-modal="true"]'))element.showModal();}show();const timer=setInterval(show,500);return()=>clearInterval(timer);},[open]);
 useEffect(()=>{if(!driver||!available||!registered||jobState==null||permission()!=='granted')return;if(lastJobs.current===jobState)return;lastJobs.current=jobState;void registration.current?.showNotification(jobState?'بار آزاد برای بررسی وجود دارد':'فعلاً بار آزادی برای نمایش وجود ندارد',{body:jobState?'درخواست‌های آزاد را در صفحه اصلی سفیران بررسی کنید.':'به محض ثبت بار متناسب، به شما اطلاع می‌دهیم.',icon:'/khodrochare-symbol.png',requireInteraction:true,tag:'driver-availability',data:{url:'/home?view=loads'}}).catch(()=>{});},[driver,available,registered,jobState]);
 function close(){dismissed.current=true;setOpen(false);}
 async function enable(){if(lock.current||!config?.enabled||!config.publicKey)return;if(state==='denied'){setGuide(true);return;}lock.current=true;setBusy(true);setError('');try{
  // Call from the click handler before awaiting network or worker operations.
  const result=permission()==='granted'?'granted':await Notification.requestPermission();setState(result);if(result!=='granted'){setGuide(true);return;}await sync(config.publicKey);setOpen(false);
 }catch(e){setError(errorMessage(e));}finally{lock.current=false;setBusy(false);}}
 const needsInstall=client&&iOS()&&!installed(),canUse=client&&supported();
 return <dialog ref={ref} className="location-permission notification-permission" dir="rtl" aria-labelledby="notification-permission-title" onCancel={event=>{event.preventDefault();close();}}><span className="notification-permission-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></span><h2 id="notification-permission-title">{driver?'از بار جدید باخبر شوید':'اعلان‌های خودروچاره را فعال کنید'}</h2><p>{driver?'اعلان بار جدید، تأیید مبلغ مشتری و وضعیت بار را دریافت کنید. با فعال بودن آمادگی، بارهای متناسب با محدوده و خدمات شما اطلاع‌رسانی می‌شوند.':'از پذیرش درخواست، حرکت امدادگر، رسیدن به مبدأ، تأیید مبلغ و نتیجه پرداخت باخبر شوید.'}</p>{needsInstall?<p className="notification-help">در آیفون ابتدا از منوی اشتراک‌گذاری یا … گزینه Add to Home Screen را بزنید و اپ را از آیکون آن باز کنید. اعلان وب‌اپ به iOS 16.4 یا بالاتر نیاز دارد.</p>:!canUse?<p className="notification-help">این مرورگر یا نسخه برنامه از اعلان وب پشتیبانی نمی‌کند. اپ را در مرورگر پشتیبانی‌شده باز کنید.</p>:state==='denied'||guide?<p className="notification-help">اگر دسترسی مسدود است، از تنظیمات مرورگر یا گوشی، اعلان‌های همین اپ را مجاز کنید؛ سپس به اپ برگردید. برنامه نمی‌تواند مجوز مسدودشده را خودکار تغییر دهد.</p>:null}{config&&!config.enabled&&<p role="status">ارسال اعلان هنوز روی سرور آماده نشده است؛ پس از تنظیم سرور دوباره تلاش کنید.</p>}{error&&<p role="alert" className="form-error">{error}</p>}{!needsInstall&&canUse&&<button type="button" className="primary-button" disabled={busy||!config?.enabled} onClick={()=>void enable()}>{busy?'در حال فعال‌سازی…':state==='denied'?'راهنمای فعال‌سازی اعلان':state==='granted'?'اتصال دوباره اعلان‌ها':'فعال‌کردن اعلان‌ها'}</button>}<button type="button" className="location-permission-later" disabled={busy} onClick={close}>فعلاً نه</button></dialog>;
}
