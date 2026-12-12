"use client";

import {useEffect,useState} from "react";
import {API_BASE_URL} from "@/lib/api";

type Props={imageUrl:string|null|undefined;fallback:string;alt:string;className?:string;loading?:"eager"|"lazy"};

export function storeProductImageUrl(imageUrl:string|null|undefined){
 if(!imageUrl||!/^\/api\/v1\/store\/images\/[a-f0-9-]{36}\.webp$/.test(imageUrl))return null;
 return `${new URL(API_BASE_URL).origin}${imageUrl}`;
}

export function StoreProductImage({imageUrl,fallback,alt,className,loading="lazy"}:Props){
 const source=storeProductImageUrl(imageUrl),[current,setCurrent]=useState(source||fallback);
 useEffect(()=>setCurrent(source||fallback),[source,fallback]);
 return <img className={className} src={current} alt={alt} loading={loading} decoding="async" onError={()=>{if(current!==fallback)setCurrent(fallback);}}/>;
}
