import {MetaRecap} from './MetaHub';
import {useMemo,useState} from 'react';
import {isMode,modalities,modalityLabel} from '../game-core/modalities';
import {tacticalMaps} from '../game-core/match-tactics';
import type {MatchResult} from '../game-core/matches';
import {TacticalBoard} from './MatchTactical';
import {MatchResultView} from './MatchReport';

export function MatchPlayback({maps,label,firstWatch=false,onPlayer,onTraining,onRoster,children}:{
 maps:MatchResult[];label:string;firstWatch?:boolean;onPlayer?:(id:number)=>void;onTraining?:()=>void;onRoster?:()=>void;children?:React.ReactNode;
}){
 const [view,setView]=useState<'broadcast'|'report'>(firstWatch?'broadcast':'report');
 const [index,setIndex]=useState(0),[ended,setEnded]=useState(false);
 const saved=maps[index];
 const current=useMemo(()=>saved&&(!saved.events||!saved.stats)?{...saved,events:saved.events??[],stats:saved.stats??[]}:saved,[saved]);
 if(!current)return <p>Esta partida possui apenas o resultado administrativo.</p>;
 const noun=isMode(current.mode)&&modalities[current.mode].series==='maps'?'Mapa':'Jogo';
 const name=current.mapSnapshot?.name??tacticalMaps.find(map=>map.id===current.mapId)?.name;
 const replay=(i:number)=>{setIndex(i);setEnded(false);setView('broadcast');};
 const next=()=>{if(index+1<maps.length)replay(index+1);else setView('report');};
 if(view==='broadcast')return <article className="match-theater">
   <header className="theater-heading"><div><small>{label} · {modalityLabel(current.mode)}</small>
     <h1>{noun} {index+1}{name?' · '+name:''}</h1></div>
     <button onClick={()=>setView('report')}>Ir ao resultado</button></header>
   <TacticalBoard key={index} result={current} autoPlay onFinished={()=>setEnded(true)}/>
   {ended&&<button autoFocus className="primary" onClick={next}>{index+1<maps.length?'Acompanhar próximo '+noun.toLowerCase():'Abrir pós-jogo'} →</button>}
 </article>;
 return <article className="match-theater">
   <header className="theater-heading"><div><small>{label}</small><h1>Pós-jogo</h1></div><button onClick={()=>replay(index)}>Rever transmissão</button></header>
   {children}
   {maps.length>1&&<nav className="advance-actions" aria-label="Selecionar jogo da série">{maps.map((map,i)=><button key={i} aria-pressed={index===i} onClick={()=>setIndex(i)}>{noun} {i+1} · {map.score.join(' × ')}</button>)}</nav>}
   <MetaRecap result={current}/>
   <MatchResultView key={index} result={current} onPlayer={onPlayer}/>
   <div className="advance-actions">{onTraining&&<button onClick={onTraining}>Planejar treinamento →</button>}{onRoster&&<button onClick={onRoster}>Consultar elenco →</button>}</div>
 </article>;
}
