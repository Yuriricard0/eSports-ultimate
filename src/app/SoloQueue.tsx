import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useMemo,useState} from 'react';
import {formatCareerDay} from '../game-core/calendar';
import {countryRegions} from '../game-core/countries';
import {useViewPreference} from './view-preferences';
import {tryoutAvailable} from '../game-core/academy-evaluation';
import {scoutingConfidence,type WeeklyRankings} from '../game-core/solo-queue';
import {latestRankedPeriod,type RankedObservation} from '../game-core/talent-development';
import type {Player} from '../game-core/recruitment';
import {getSoloFinal,getSoloQueue} from '../persistence/repository';
import {roleNames} from './player-labels';
import {RankedHistory} from './RankedWatch';

const regions=new Intl.DisplayNames(['pt-BR'],{type:'region'});

export function SoloQueueSeasons({careerId,players,mode,country,onPlayer,data,loadError}:{
 careerId:string;day:number;data:Awaited<ReturnType<typeof getSoloQueue>>|null;loadError:string;players:Player[];mode:string;country?:string;onPlayer:(player:Player)=>void;
}){
 const [archive,setArchive]=useState<WeeklyRankings|null>(null);
 const [selected,setSelected]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   setArchive(null);
   if(selected)getSoloFinal(careerId,Number(selected)).then(result=>{if(active)setArchive(result);})
     .catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[careerId,selected]);
 const season=data?.seasons[0],comparison=data?.comparison;
 const names=useMemo(()=>new Map(players.map(player=>[player.id,player])),[players]);
 const climbers=comparison?.climbers.filter(row=>row.mode===mode&&(!country||names.get(row.id)?.country===country)).slice(0,5)??[];
 return <section className="panel solo-queue-panel" aria-label="Temporadas da Solo Queue">
   <h2>Temporadas da Solo Queue</h2>
   {(error||loadError)&&<p role="alert">{error||loadError}</p>}
   {season?<p>Temporada atual · {formatCareerDay(season.start_day)} a {formatCareerDay(season.end_day)}. Classificação mundial · {modalityLabel(mode)}{country?' · atletas de '+regions.of(country):''}. Na virada, a pontuação conserva 65% da distância até 1.200 pontos. O histórico das temporadas continua disponível.</p>:
     data&&<p>A primeira temporada começa no próximo avanço do calendário.</p>}
   <details><summary>Destaques semanais · {modalityLabel(mode)}</summary>
     {comparison?<p>{formatCareerDay(comparison.from)} a {formatCareerDay(comparison.to)}</p>:<p>Aguardando dois registros semanais da mesma temporada.</p>}
     {comparison&&!climbers.length&&<p>Nenhuma subida registrada neste período.</p>}
     {!!climbers.length&&<ol>{climbers.map(row=>{
       const player=names.get(row.id);
       return <li key={row.id}>{player?<button onClick={()=>onPlayer(player)}>{player.nickname}</button>:'Atleta '+row.id} · subiu {row.rise} posições · #{row.position}</li>;
     })}</ol>}
   </details>
   {!!data?.seasons.some(row=>row.closed)&&<details><summary>Classificações finais</summary>
     <label>Temporada <select value={selected} onChange={event=>setSelected(event.target.value)}>
       <option value="">Selecione</option>{data.seasons.filter(row=>row.closed).map(row=><option key={row.start_day} value={row.start_day}>{formatCareerDay(row.start_day)} a {formatCareerDay(row.end_day)}</option>)}
     </select></label>
     {archive&&<details open><summary>{modalityLabel(mode)} · {archive[mode]?.length??0} atletas</summary>
       <ol>{archive[mode]?.map(([id,position,points])=><li key={id}>#{position} · {names.get(id)?.nickname??'Atleta '+id} · {points.toLocaleString('pt-BR')} pts</li>)}</ol>
     </details>}
   </details>}
 </section>;
}

export function ScoutingReports({careerId,day,watched,players,history,onPlayer,onTryout,careerMode}:{onTryout?:(id:number)=>void;careerMode:string;careerId:string;day:number;watched:number[];players:Player[];history:RankedObservation[];onPlayer:(player:Player)=>void}){
 const [mode,setMode]=useViewPreference(careerId+':scouting:mode','');
 const [country,setCountry]=useViewPreference(careerId+':scouting:country','');
 const [region,setRegion]=useViewPreference(careerId+':scouting:region','');
 const [role,setRole]=useViewPreference(careerId+':scouting:role','');
 const [confidence,setConfidence]=useViewPreference(careerId+':scouting:confidence','');
 const [date,setDate]=useViewPreference(careerId+':scouting:date','');
 const [order,setOrder]=useViewPreference(careerId+':scouting:order','recent');
 const [limit,setLimit]=useState(20);
 const reports=useMemo(()=>{
 const grouped=new Map<number,RankedObservation[]>();
 for(const row of history){
   const observations=grouped.get(row.player_id)??[];
   observations.push(row);grouped.set(row.player_id,observations);
 }
 return players.flatMap(player=>{
   const observations=grouped.get(player.id);
   if(!observations?.length)return [];
   const latest=observations[observations.length-1],days=latest.day-observations[0].day;
   return [{player,observations,latest,days,confidence:scoutingConfidence(days,observations.length)}];
 }).sort((a,b)=>(order==='coverage'?b.observations.length-a.observations.length:order==='name'?a.player.nickname.localeCompare(b.player.nickname):0)||b.latest.day-a.latest.day||a.player.id-b.player.id);
 },[players,history,order]);
 const regionOf=(player:Player)=>countryRegions[player.country]??'Região não cadastrada';
 const visible=reports.filter(report=>(!mode||report.player.mode===mode)&&(!country||report.player.country===country)&&(!region||regionOf(report.player)===region)&&
   (!role||report.player.role===role)&&(!confidence||report.confidence===confidence)&&(!date||String(report.latest.day)===date));
 return <section className="panel solo-queue-panel">
   <h2>Central de scouting</h2>
   <div className="world-filters">
     <label>Ordenar por<select value={order} onChange={e=>setOrder(e.target.value)}><option value="recent">Observação mais recente</option><option value="coverage">Mais registros</option><option value="name">Nickname</option></select></label>
     <label>Modalidade<select value={mode} onChange={event=>setMode(event.target.value)}><option value="">Todas</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>
     <label>Região<select value={region} onChange={event=>setRegion(event.target.value)}><option value="">Todas</option>
       {[...new Set(reports.map(row=>regionOf(row.player)))].sort().map(value=><option key={value}>{value}</option>)}
     </select></label>
     <label>País ou território<select value={country} onChange={event=>setCountry(event.target.value)}><option value="">Todos</option>
       {[...new Set(reports.map(row=>row.player.country))].sort().map(code=><option key={code} value={code}>{regions.of(code)??code}</option>)}
     </select></label>
     <label>Função<select value={role} onChange={event=>setRole(event.target.value)}><option value="">Todas</option>
       {[...new Set(reports.map(row=>row.player.role))].map(key=><option key={key} value={key}>{roleNames[key]??key}</option>)}
     </select></label>
     <label>Confiança<select value={confidence} onChange={event=>setConfidence(event.target.value)}><option value="">Todas</option>
       {['Inicial','Moderada','Alta'].map(value=><option key={value}>{value}</option>)}
     </select></label>
     <label>Data da avaliação<select value={date} onChange={event=>setDate(event.target.value)}><option value="">Todas</option>
       {[...new Set(reports.map(row=>row.latest.day))].map(day=><option key={day} value={day}>{formatCareerDay(day)}</option>)}
     </select></label>
   </div>
   {!visible.length&&<p>Nenhum relatório para estes filtros. Os relatórios começam quando você observa um talento na Ranked.</p>}
   {visible.slice(0,limit).map(({player,observations,latest,days,confidence:level})=>{
     const period=latestRankedPeriod(observations);
     const observing=watched.includes(player.id)&&player.status==='ranked';
     return <details key={player.id}>
       <summary>{player.nickname} · {roleNames[player.role]??player.role} · Confiança {level.toLowerCase()} · {formatCareerDay(latest.day)}</summary>
       <p>Trajetória na Ranked · {observations.length} registros em {days} dias.</p>
       <p>{modalityLabel(player.mode)} · {regionOf(player)} · {observing?'Em observação':player.status==='retired'?'Aposentado':'Acompanhamento histórico'} · {day===latest.day?'observado hoje':day-latest.day>7?'relatório anterior à última semana':'observado nesta semana'} · última coleta em {formatCareerDay(latest.day)}.</p>
       {period.length>=2&&<p>Na última temporada observada · #{period[0].position} → #{latest.position} · {latest.points-period[0].points>=0?'+':''}{latest.points-period[0].points} pontos.</p>}
       <p>A confiança descreve a cobertura das observações na ranked. A avaliação técnica é feita no tryout.</p>
       {player.estimateLow!=null&&player.estimateHigh!=null&&<p>Faixa de potencial já conhecida {player.estimateLow}–{player.estimateHigh}.</p>}
       <RankedHistory history={observations}/>
       <button onClick={()=>onPlayer(player)}>Abrir perfil</button> {onTryout&&tryoutAvailable(player,careerMode)&&<button onClick={()=>onTryout(player.id)}>Avaliar na Academy →</button>}
     </details>;
   })}
   {visible.length>limit&&<button onClick={()=>setLimit(limit+20)}>Mostrar mais relatórios</button>}
 </section>;
}
