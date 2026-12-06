"use client";
import {AppFailure} from '@/components/AppFailure';
export default function GlobalError({error}:{error:Error&{digest?:string}}){return <html lang="fa" dir="rtl"><body style={{margin:0}}><AppFailure error={error} retry={()=>window.location.reload()}/></body></html>;}
