import {useEffect,useRef,useState} from 'react';

const preferences=new Map<string,unknown>();

// Entries live for the current app session and are isolated by career and screen.
export function useViewPreference<T>(key:string,initial:T){
 const [value,setValue]=useState<T>(()=>preferences.has(key)?preferences.get(key) as T:initial);
 function update(next:T){
   preferences.set(key,next);
   setValue(next);
 }
 return [value,update] as const;
}

export function useListScroll(key:string,ready:boolean){
 const restored=useRef('');
 useEffect(()=>{
   if(!ready||typeof window==='undefined')return;
   if(restored.current!==key){
     const y=preferences.get(key);
     if(typeof y==='number')window.scrollTo({top:y,behavior:'instant'});
     restored.current=key;
   }
   const remember=()=>preferences.set(key,window.scrollY);
   window.addEventListener('scroll',remember,{passive:true});
   return ()=>window.removeEventListener('scroll',remember);
 },[key,ready]);
}
