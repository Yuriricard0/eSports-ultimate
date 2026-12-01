import {useEffect,useMemo,useRef,useState} from 'react';
import type {Career} from '../game-core/career';
import {directoryMatches,normalizeSearch,searchableCareerDirectory,type SearchGroups,type SearchHit} from '../game-core/career-search';
import type {Player} from '../game-core/recruitment';
import type {WorldCatalog} from '../game-core/world';
import {searchCareer} from '../persistence/repository';

const groups={players:'Jogadores',organizations:'Organizações',staff:'Equipe técnica',competitions:'Campeonatos',news:'Notícias'} as const;
const shortcuts=[['dashboard','Central da Carreira'],['market','Mercado'],['calendar','Calendário'],['news:messages','Mensagens'],['settings','Configurações']];

export function GlobalSearch({career,players,catalog,onSelect}:{career:Career;players:Player[];catalog:WorldCatalog|null;onSelect:(hit:SearchHit)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const [remote,setRemote]=useState<{query:string;results?:Pick<SearchGroups,'staff'|'competitions'|'news'>;error?:boolean}>();
 const normalized=normalizeSearch(query);
 const index=useMemo(()=>open?searchableCareerDirectory(players,catalog,career.name,career.code):null,[open,players,catalog,career.name,career.code]);
 const local=useMemo(()=>normalized.length>=2&&index?directoryMatches(index,normalized):{players:[],organizations:[]},[index,normalized]);
 const matches:SearchGroups={staff:[],competitions:[],news:[],...local,...(remote?.query===normalized?remote.results:undefined)};
 const loading=normalized.length>=2&&remote?.query!==normalized;
 const show=()=>{if(dialog.current&&!dialog.current.open){setOpen(true);dialog.current.showModal();}};
 useEffect(()=>{
   const shortcut=(event:KeyboardEvent)=>{
     if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){event.preventDefault();show();}
   };
   window.addEventListener('keydown',shortcut);
   return()=>window.removeEventListener('keydown',shortcut);
 },[]);
 useEffect(()=>{
   if(!open||normalized.length<2)return;
   let active=true;
   const timeout=setTimeout(()=>{
     searchCareer(career.id,normalized).then(results=>{if(active)setRemote({query:normalized,results});})
       .catch(()=>{if(active)setRemote({query:normalized,error:true});});
   },220);
   return()=>{active=false;clearTimeout(timeout);};
 },[open,career.id,normalized]);
 const select=(hit:SearchHit)=>{dialog.current?.close();onSelect(hit);};
 return <>
   <button type="button" className="global-search-trigger" onClick={show} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">Buscar na carreira <kbd>Ctrl+K</kbd></button>
   <dialog className="global-search" aria-labelledby="global-search-title" ref={dialog} onClose={()=>{setOpen(false);setQuery('');setRemote(undefined);}}>
     <div className="global-search-heading"><h2 id="global-search-title">Buscar na carreira</h2><button type="button" onClick={()=>dialog.current?.close()}>Fechar</button></div>
     <label>Jogador, organização, equipe técnica, campeonato ou notícia
       <input autoFocus type="search" value={query} maxLength={80} onChange={event=>setQuery(event.target.value)}/>
     </label>
     {normalized.length===1&&<p role="status">Digite pelo menos dois caracteres.</p>}
     {normalized.length<2?<div className="global-search-shortcuts" aria-label="Atalhos">
       {shortcuts.map(([target,title])=><button key={target} onClick={()=>select({id:target,title,target,detail:''})}>{title}</button>)}
     </div>:<>
       {loading&&<p role="status">Buscando no histórico da carreira…</p>}
       {remote?.query===normalized&&remote.error&&<p role="alert">Não foi possível consultar o histórico da carreira.</p>}
       {!loading&&remote?.query===normalized&&!remote.error&&Object.values(matches).every(rows=>!rows.length)&&<p role="status">Nenhum resultado para “{query.trim()}”.</p>}
       {(Object.keys(groups) as Array<keyof SearchGroups>).map(group=>matches[group].length>0&&<section key={group}>
         <h3>{groups[group]}</h3><ul>{matches[group].map(hit=><li key={hit.id}>
           <button onClick={()=>select(hit)}><strong>{hit.title}</strong><small>{hit.detail}</small></button>
         </li>)}</ul>
       </section>)}
     </>}
   </dialog>
 </>;
}
