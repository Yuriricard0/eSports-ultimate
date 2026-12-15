import {useEffect,useState} from 'react';
import {formatCareerDay} from '../game-core/calendar';
import {competitionLabel,modalityLabel} from '../game-core/modalities';
import type {ArchiveKind,ArchivePage,ArchiveRow} from '../game-core/match-archive';
import {MatchPlayback} from './MatchPlayback';
import type {MatchResult} from '../game-core/matches';
import {archivedMatch,listMatchArchive} from '../persistence/repository';

export function ArchivedPlayback({careerId,row,onPlayer,onRoster,onTraining,firstWatch=false}:{careerId:string;row:Pick<ArchiveRow,'kind'|'id'|'label'>;onPlayer:(id:number)=>void;onRoster:()=>void;onTraining:()=>void;firstWatch?:boolean}){
 const [result,setResult]=useState<MatchResult>(),[error,setError]=useState('');
 useEffect(()=>{
   if(row.kind==='official')return;
   let active=true;
   archivedMatch(careerId,row.kind,row.id).then(value=>{if(active)setResult(value);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[careerId,row]);
 return error?<p role="alert">{error}</p>:result?<MatchPlayback firstWatch={firstWatch} maps={[result,...(result.practiceMaps??[])]} label={row.label} onPlayer={onPlayer} onRoster={onRoster} onTraining={onTraining}/>:<p role="status">Carregando súmula…</p>;
}

const labels:Record<ArchiveKind,string>={official:'Oficiais',friendly:'Amistosos',scrim:'Scrims'};
export function MatchArchive({careerId,onOpen,onFriendly}:{careerId:string;onOpen:(row:ArchiveRow)=>void;onFriendly:()=>void}){
 const [kind,setKind]=useState<ArchiveKind>('official'),[page,setPage]=useState(0),[season,setSeason]=useState<number>();
 const [data,setData]=useState<ArchivePage|null>(null),[error,setError]=useState('');
 useEffect(()=>{
   let active=true;setData(null);setError('');
   listMatchArchive(careerId,kind,page,season).then(value=>{if(active)setData(value);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[careerId,kind,page,season]);
 return <section className="panel archive-room">
   <header className="players-heading"><h1>Histórico de partidas</h1><button onClick={onFriendly}>Preparar amistoso</button></header>
   <div className="world-filters">{(Object.keys(labels) as ArchiveKind[]).map(option=><button key={option} aria-pressed={option===kind} onClick={()=>{setKind(option);setPage(0);}}>{labels[option]}</button>)}
   {kind==='official'&&data&&data.seasons.length>0&&<label>Temporada<select value={data.season} onChange={event=>{setSeason(Number(event.target.value));setPage(0);}}>
     {data.seasons.map(value=><option key={value}>{value}</option>)}</select></label>}</div>
   {error?<p role="alert">{error}</p>:!data?<p role="status">Consultando histórico…</p>:<>
     {!data.rows.length&&<p>Nenhum resultado registrado nesta seleção.</p>}
     <ul className="archive-games">{data.rows.map(row=><li key={row.id}>
       <div><small>{formatCareerDay(row.day)} · {modalityLabel(row.mode)} · {competitionLabel(row.label)}</small>
       <strong>{row.home} <b>{row.score.join(' × ')}</b> {row.away}</strong></div>
       <button onClick={()=>onOpen(row)}>Abrir súmula →</button></li>)}</ul>
     {(page>0||data.more)&&<div className="advance-actions"><button disabled={!page} onClick={()=>setPage(page-1)}>Anterior</button><span>Página {page+1}</span><button disabled={!data.more} onClick={()=>setPage(page+1)}>Próxima</button></div>}
   </>}
 </section>;
}
