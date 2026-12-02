"use client";
import {useRef,type InputHTMLAttributes} from 'react';
import {latinDigits} from '@/lib/api';
export const moneyDigits=(value:string)=>latinDigits(value).replace(/[^0-9]/g,'').replace(/^0+(?=\d)/,'').slice(0,12);
export const parseMoney=(value:string)=>Number(moneyDigits(value));
export function formatMoneyInput(value:string){return moneyDigits(value).replace(/\B(?=(\d{3})+(?!\d))/g,'٬').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);}
type Props=Omit<InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'|'type'> & {value:string;onValueChange:(value:string)=>void};
export function MoneyInput({value,onValueChange,...props}:Props){
 const ref=useRef<HTMLInputElement>(null);
 return <input {...props} ref={ref} type="text" inputMode="numeric" dir="ltr" value={formatMoneyInput(value)} onChange={event=>{
  const input=event.target,raw=input.value,position=input.selectionStart??raw.length,before=latinDigits(raw.slice(0,position)).replace(/[^0-9]/g,'').length;
  const digits=moneyDigits(raw),formatted=formatMoneyInput(digits);onValueChange(digits);
  requestAnimationFrame(()=>{if(document.activeElement!==ref.current)return;let count=0,caret=0;while(caret<formatted.length&&count<before){if(/[0-9۰-۹]/.test(formatted[caret]))count++;caret++;}ref.current?.setSelectionRange(caret,caret);});
 }}/>;
}
