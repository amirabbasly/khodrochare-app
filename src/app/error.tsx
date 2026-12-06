"use client";
import {AppFailure} from '@/components/AppFailure';
export default function ErrorPage({error,reset}:{error:Error&{digest?:string};reset:()=>void}){return <AppFailure error={error} retry={reset}/>;}
