import type {Rulebook} from '../game-core/patches';
import {extraMaps} from '../game-core/patches';
import {mastery,individualPool,adaptation} from '../game-core/competitive-meta';
import {MapThumb} from './MetaHub';
import {roundPositions,separateMarkers,valleyTrack} from './arena-projection';
import {modalityLabel} from '../game-core/modalities';
import {useEffect,useMemo,useRef,useState} from 'react';
import './broadcast.css';
import {ChoiceGroup} from './ChoiceGroup';
import {TacticalMap} from './TacticalMap';
import {samplePlayer} from '../game-core/moba-tracking';
import type {Mode} from '../game-core/attributes';
import type {MatchResult,MatchStarter} from '../game-core/matches';
import {mobaPhaseAt,laneNames,mapAffinity,objectiveNames,opponentHistory,roleRatings,strategyDescription,strategyFit,preferredStrategy,strategyNames,tacticalMaps,type MobaFrame,type Strategy} from '../game-core/match-tactics';
import {PlayerPortrait} from './PlayerPortrait';
import {attributeLabels,roleNames} from './player-labels';
import {formatCareerDay} from '../game-core/calendar';

export function strategyLabel(mode:Mode,strategy:Strategy){
 return (strategyNames[mode] as Partial<Record<Strategy,string>>)[strategy]??'Equilibrada';
}
export function MatchPreparation({rules,ban,onBan,veto,onVeto,mode,opponent,lineup,ownLineup=[],matches,strategy,onStrategy,mapId,onMap,asOfDay}:{
 rules?:Rulebook;ban?:string;onBan?:(key:string)=>void;veto?:string;onVeto?:(key:string)=>void;
 mode:Mode;opponent:string;lineup:MatchStarter[];ownLineup?:MatchStarter[];matches:MatchResult[];strategy:Strategy;onStrategy:(strategy:Strategy)=>void;mapId?:string;onMap?:(id:string)=>void;asOfDay:number;
}){
 const history=useMemo(()=>opponentHistory(matches,opponent,mode,asOfDay),[matches,opponent,mode,asOfDay]);
 const rotation=mode==='FPS'&&rules?rules.maps:tacticalMaps;
 const map=mode==='FPS'?rotation.find(row=>row.id===mapId):undefined;
 const own={id:'career',name:'',code:'',logo:'',lineup:ownLineup};
 const full=ownLineup.length===5;
 const suggestion=full?preferredStrategy(own,mode,map):undefined;
 const fit=full?strategyFit(own,mode,strategy):0;
 const period=(first:number,last:number)=>first===last?formatCareerDay(first):formatCareerDay(first)+' a '+formatCareerDay(last);
 const point=(value:number)=>value.toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'});
 const compare=rules&&full&&lineup.length===5;
 const average=(slots:MatchStarter[],id:string)=>Math.round(slots.reduce((sum,s)=>sum+mastery(s.player,id),0)/slots.length);
 return <section className="match-preparation">
   {rules&&<p><strong>{rules.patch.version}</strong> · {rules.patch.kind} · {formatCareerDay(rules.patch.day)} · {mode==='FPS'?rotation.map(m=>m.name).join(' / '):'Escolhas automáticas conforme domínio, prioridade de treino e composição.'}</p>}
   <div className="world-filters">
     <label>Estratégia<select value={strategy} onChange={event=>onStrategy(event.target.value as Strategy)}>
       {Object.entries(strategyNames[mode]).map(([id,name])=><option key={id} value={id}>{name}</option>)}
     </select></label>
     {mode==='MOBA'&&rules&&onBan&&<label>Ban prioritário<select value={ban} onChange={e=>onBan(e.target.value)}>
       <option value="">Automático · maior ameaça</option>
       {rules.catalog.map(c=>{
         const rival=lineup.find(s=>s.role===c.role)?.player;
         return <option key={c.id} value={c.id}>{c.name} · {roleNames[c.role]}{rival?' · '+rival.nickname+' '+mastery(rival,c.id):''}</option>;
       })}
     </select></label>}
     {mode==='FPS'&&onVeto&&<label>Veto de mapa<select value={veto} onChange={e=>onVeto(e.target.value)}>
       <option value="">Automático</option>{rotation.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
     </select></label>}
   </div>
   {compare&&rules&&<details className="meta-duel" open>
     <summary>{mode==='MOBA'?'Especialidades por função':'Domínio por mapa'} · {rules.patch.version}</summary>
     {mode==='MOBA'?<>
       <p>Compare as duas melhores opções por atleta. O ban selecionado aparece riscado. O draft também considera a composição e o adversário.</p>
       <div className="meta-comparison">{ownLineup.map(slot=>{
         const rival=lineup.find(s=>s.role===slot.role);
         return <article key={slot.role}><small>{roleNames[slot.role]}</small>
           {[slot,rival].map((s,i)=>s&&<div key={s.player.id}>
             <strong>{i?'Rival':'Seu time'} · {s.player.nickname}</strong>
             <small>Adaptação {adaptation(s.player,rules.patch,asOfDay)}%</small>
             {individualPool(s.player,rules).slice(0,2).map(c=>{
               const buff=rules.patch.boost[c.id]??0;
               const label=c.name+' · '+c.skill+(buff?' ('+point(buff)+')':'');
               return <span key={c.id}>{ban===c.id?<del>{label}</del>:label}</span>;
             })}
           </div>)}
         </article>;
       })}</div>
     </>:<>
       <p>Média de domínio dos titulares em cada mapa. A vantagem técnica também depende da estratégia.</p>
       <div className="meta-comparison">{rotation.map(m=>{
         const ours=average(ownLineup,m.id),theirs=average(lineup,m.id);
         return <article key={m.id}><strong>{m.name}</strong>
           <span>Seu time · {ours}</span><meter min={0} max={100} value={ours} aria-label={m.name+' · seu time'}/>
           <span>Rival · {theirs}</span><meter min={0} max={100} value={theirs} aria-label={m.name+' · rival'}/>
           <small data-edge={Math.sign(ours-theirs)}>{m.id===veto?'Veto selecionado':ours===theirs?'Equilíbrio':'Diferença '+point(ours-theirs)}</small>
         </article>;
       })}</div>
     </>}
   </details>}
   {mode==='FPS'&&onMap&&<div className="arena-picker" role="group" aria-label="Mapa">
     <button type="button" aria-pressed={!mapId} onClick={()=>onMap('')}>
       <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.5">
         <path d="M3 8h4c7 0 10 16 17 16h5m-5-5 5 5-5 5M3 24h4q3 0 6-4m6-8q3-4 5-4h5m-5-5 5 5-5 5"/>
       </svg><span>Automática</span>
     </button>
     {rotation.map(row=><button key={row.id} type="button" aria-pressed={mapId===row.id} onClick={()=>onMap(row.id)}>
       {extraMaps.some(m=>m.id===row.id)?<MapThumb map={row}/>:<img src={import.meta.env.BASE_URL+'arenas/atlas/'+row.id+'.webp'} loading="lazy" alt=""/>}
       <span>{row.name}</span>
     </button>)}
   </div>}
   <p>{strategyDescription[strategy]}</p>
   {full&&<p>Encaixe do plano ativo no elenco · {point(fit)} ponto(s) de força na preparação.</p>}
   {suggestion&&suggestion!==strategy&&<p><strong>Leitura do treinador</strong> · Considere {strategyLabel(mode,suggestion)} pelos atributos dos cinco titulares. {strategyDescription[suggestion]} A leitura considera o elenco atual e pode ser revista antes de simular.</p>}
   {map&&full&&<details><summary>Afinidade do elenco em {map.name}</summary>
     <p>{map.traits.map(key=>attributeLabels[key]).join(' · ')}. Esses atributos geram um ajuste coletivo de {point(mapAffinity(own,map))} ponto(s) na força. A afinidade mede o encaixe técnico atual.</p>
     <ul>{ownLineup.map(({player})=><li key={player.id}>{player.nickname} · {map.traits.map(key=>attributeLabels[key]+' '+player.attributes['fps_'+key]).join(' · ')}</li>)}</ul>
   </details>}
   <details><summary>Relatório do adversário</summary>
     {history.played?<p>{history.played} jogos registrados · {period(history.first,history.last)}. Planos conhecidos em {history.knownPlans}.</p>:<p>Ainda sem confrontos registrados contra este adversário neste histórico.</p>}
     {!!history.strategies.length&&<ul>{history.strategies.map(([id,count])=><li key={id}>{strategyLabel(mode,id)} · {count} de {history.knownPlans} planos registrados</li>)}</ul>}
     {history.knownPlans>0&&<p>{history.knownPlans<3?'Amostra pequena para inferir uma preferência.':'As escolhas anteriores descrevem o histórico. O plano do próximo jogo está em aberto.'}</p>}
     {!!history.maps.length&&<ul>{history.maps.map(row=><li key={row.id}>{row.name} · {row.wins} vitórias em {row.played} mapas · {period(row.first,row.last)}</li>)}</ul>}
     {map&&!history.maps.some(row=>row.id===map.id)&&<p>Sem resultados do adversário em {map.name} neste histórico.</p>}
   </details>
 </section>;
}

const speeds=[{value:1,label:'1×'},{value:2,label:'2×'},{value:4,label:'4×'}] as const;
const objectiveTotals=[['tower','Torres'],['dragon','Dragões'],['baron','Barão']] as const;
const phaseLabels={'Early Game':'Início de jogo','Mid Game':'Meio de jogo','Late Game':'Fim de jogo'};

const eventKinds={early:'Abertura',fight:'Confronto',objective:'Objetivo',comeback:'Virada',round:'Round',victory:'Vitória',plant:'Plant',defuse:'Desarme'};

export function TacticalBoard({result,autoPlay=false,onFinished}:{result:MatchResult;autoPlay?:boolean;onFinished?:()=>void}){
 const mobaReplay=result.mode==='MOBA';
 const playback=useMemo(()=>{
   const stored=result.mobaFrames??[];
   const timeline:{at:number;frame?:MobaFrame;closing?:'comeback'|'victory'}[]=stored.map(frame=>({at:frame.at,frame}));
   if(stored.length&&result.mobaTracks?.length)timeline.unshift({at:0});
   if(stored.length){
     for(const event of result.events){
       if((event.kind==='victory'||event.kind==='comeback')&&!timeline.some(step=>step.at===event.at)){
         timeline.push({at:event.at,closing:event.kind});
       }
     }
     timeline.sort((a,b)=>a.at-b.at);
   }
   const byTime=new Map<number,typeof result.events>();
   for(const event of result.events){
     const events=byTime.get(event.at)??[];
     events.push(event);
     byTime.set(event.at,events);
   }
   return {timeline,byTime,rosters:[result.stats.filter(stat=>stat.team===0),result.stats.filter(stat=>stat.team===1)]};
 },[result]);
 const frames=result.roundFrames??[];
 const count=mobaReplay?playback.timeline.length:frames.length;
 const [step,setStep]=useState(0);
 const [routes,setRoutes]=useState(false),[expanded,setExpanded]=useState(false);
 const viewer=useRef<HTMLDialogElement>(null);
 const [elapsed,setElapsed]=useState(0);
 const [selectedMoment,setSelectedMoment]=useState<{round:number;index:number}|null>(null);
 const [playing,setPlaying]=useState(autoPlay);
 const notified=useRef<MatchResult|null>(null);
 const [speed,setSpeed]=useState<1|2|4>(1);
 const [light,setLight]=useState(()=>localStorage.getItem('uem:replay-effects')==='reduced');
 const index=Math.min(step,Math.max(0,count-1));
 const frame=mobaReplay?playback.timeline[index]:undefined;
 const moba=frame?.frame,fps=mobaReplay?undefined:frames[index];
 const momentIndex=selectedMoment&&selectedMoment.round===fps?.round?selectedMoment.index:0;
 const moment=fps?.moments?.[momentIndex];
 const contact=moment?.label==='Contato'&&!!fps?.hits;
 const interval=contact?3000:fps?.hits&&momentIndex===0?1850:1100;
 const map=result.mapSnapshot??tacticalMaps.find(item=>item.id===result.mapId);
 const at=frame?.at??fps?.round;
 const tracked=Boolean(mobaReplay&&result.mobaTracks?.length);
 const clock=(at??0)*60+elapsed;
 const nextMinute=playback.timeline[index+1]?.at;
 const interpolate=!light&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const movingRound=!!fps?.tracks&&!!map&&(interpolate||contact);
 const tracks=useMemo(()=>result.mobaTracks?.map(source=>{
   const stat=result.stats.find(item=>item.playerId===source.playerId)!;
   return {stat,track:valleyTrack(source,stat)};
 }),[result]);
 const positions=useMemo(()=>{
   if(fps&&map)return roundPositions(map,fps,result.stats,momentIndex,interpolate||contact?elapsed/interval:0,interpolate);
   if(!tracks?.length)return undefined;
   const actors=tracks.map(({track,stat})=>{
     const sample=samplePlayer(track,clock,interpolate);
     return {...sample,stat,pinX:sample.x,pinY:sample.y};
   });
   return result.mobaHits?separateMarkers(actors,19,510):actors;
 },[tracks,result,clock,interpolate,fps,map,momentIndex,elapsed,interval,contact]);
 const alive=positions?positions.filter(p=>p.hp>0).map(p=>p.stat.playerId):moment?.alive??fps?.alive;
 const currentEvents=at===undefined?[]:playback.byTime.get(at)??[];
 const currentActions=result.roleActions?.filter(action=>action.at===at)??[];
 const roundComplete=Boolean(fps&&(!moment||momentIndex===fps.moments!.length-1));
 const playedRounds=frames.slice(0,index+Number(roundComplete));
 const liveScore=useMemo(()=>{
   if(!result.mobaHits||!result.mobaTracks)return;
   const kills=[0,0];
   for(const [i,track] of result.mobaTracks.entries()){
     for(const [time,,,hp] of track.samples){
       if(time>clock)break;
       if(!hp)kills[1-result.stats[i].team]++;
     }
   }
   return kills;
 },[result,clock]);
 const boardScore=liveScore??moment?.score??(fps?currentEvents.find(event=>event.kind==='round')?.score??
   [0,1].map(side=>playedRounds.filter(item=>item.winner===side).length):currentEvents.at(-1)?.score??(tracked?[0,0]:undefined));
 const playNext=Boolean(fps?.moments?.[momentIndex+1]);
 const detailed=!!result.mobaHits;
 const tick=tracked?(detailed?40:80):movingRound&&playNext?40:interval/speed;
 const finished=count===0||(index===count-1&&!playNext);
 useEffect(()=>{
   if(finished&&onFinished&&notified.current!==result){
     notified.current=result;
     onFinished();
   }
 },[finished,result,onFinished]);
 useEffect(()=>{
   if(!playing||finished)return;
   const timer=setTimeout(()=>{
     if(tracked&&at!==undefined&&nextMinute!==undefined){
       // Give the closing exchange time to play out even between distant MOBA markers.
       const fighting=detailed&&playback.timeline[index+1]?.frame?.objective===undefined&&nextMinute*60-clock<=44;
       const next=elapsed+(fighting?0.5:tick/40)*speed;
       if(next<(nextMinute-at)*60){setElapsed(next);return;}
       setElapsed(0);
     }
     if(movingRound&&playNext&&elapsed+40*speed<interval){setElapsed(elapsed+40*speed);return;}
     if(fps)setElapsed(0);
     if(fps&&playNext)setSelectedMoment({round:fps.round,index:momentIndex+1});
     else{setSelectedMoment(null);setStep(index+1);}
   },tick);
   return()=>clearTimeout(timer);
 },[playing,finished,index,fps,playNext,momentIndex,speed,tracked,at,nextMinute,elapsed,movingRound,interval,tick,detailed,playback,clock]);
 if(!count)return <p className="broadcast-empty" role="status">Visão tática disponível em partidas com marcos registrados.</p>;

 const caption=fps?'Round '+fps.round+' · Ponto '+(fps.site===0?'A':'B'):
   (tracked?Math.floor(clock/60)+':'+String(Math.floor(clock%60)).padStart(2,'0'):at+' min')+(moba&&!elapsed?' · '+laneNames[moba.lane]:'');
 const stage=tracked&&frame?.closing!=='victory'?phaseLabels[mobaPhaseAt(clock/60)]:moba?phaseLabels[moba.phase]:frame?.closing==='victory'?'Fim de jogo':frame?.closing==='comeback'?'Virada':tracked?'Saída da base':moment?.label??'Resultado da rodada';
 const hitTime=contact?elapsed/interval*100:clock;
 const log=contact?fps?.hits:result.mobaHits;
 let recentHit;
 if(log)for(let i=log.length-1;i>=0;i--){
   if(log[i][0]>hitTime)continue;
   if(hitTime-log[i][0]<(contact?16:8))recentHit=log[i];
   break;
 }
 const eventTitle=recentHit?'Dano recebido':moba?.objective?'Objetivo conquistado · '+objectiveNames[moba.objective]:moba?'Confronto na zona':stage;
 const eventTeam=recentHit?result.stats[recentHit[2]].team:moba?.team??(roundComplete?fps?.winner:undefined);
 const completedObjectives=playback.timeline.slice(0,index+1).flatMap(item=>item.frame?.objective?[item.frame]:[]);
 const move=(next:number,showResult=false,substep=0)=>{
   const target=frames[next];
   setPlaying(false);
   setElapsed(0);
   setSelectedMoment(target?.moments?.length?{round:target.round,index:showResult?target.moments.length-1:substep}:null);
   setStep(next);
 };
 const visibleEvents=result.events.flatMap((event,order)=>{
   if(at===undefined||event.at>at)return [];
   const target=mobaReplay?playback.timeline.findIndex(item=>item.at===event.at):frames.findIndex(item=>item.round===event.at);
   const moments=!mobaReplay&&target>=0?frames[target].moments:undefined;
   const plant=event.kind==='plant'?moments?.findIndex(item=>item.bomb==='plantada'):-1;
   const substep=plant!=null&&plant>=0?plant:Math.max(0,(moments?.length??1)-1);
   if(target===index&&substep>momentIndex)return [];
   return [{event,order,target,substep}];
 }).sort((a,b)=>a.event.at-b.event.at||a.order-b.order);

 const arenaName=mobaReplay?'Arena de Eternity':map?.name??'Mapa';
 const field=<TacticalMap mode={result.mode} moba={elapsed?undefined:moba} positions={positions} round={fps} moment={moment} map={map} teams={result.teams} routes={routes}/>;
 const routeToggle=<button type="button" aria-pressed={routes} onClick={()=>setRoutes(value=>!value)}>
   <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
     <circle cx="4" cy="15" r="2"/><circle cx="16" cy="5" r="2"/><path d="M6 15h7a2.5 2.5 0 0 0 0-5H7a2.5 2.5 0 0 1 0-5h7"/>
   </svg>Rotas
 </button>;
 const controls=(
       <div className="broadcast-actions" role="group" aria-label="Navegação do replay">
         <button disabled={index===0&&momentIndex===0} onClick={()=>momentIndex>0?move(index,false,momentIndex-1):move(index-1,true)}>Anterior</button>
         <button className="primary" onClick={()=>{if(finished){setStep(0);setSelectedMoment(null);}setPlaying(!playing||finished);}}>
           {playing&&!finished?'Pausar':'Reproduzir eventos'}
         </button>
         <button disabled={finished} onClick={()=>playNext?move(index,false,momentIndex+1):move(index+1)}>Próximo</button>
       </div>
 );
 return <section className="tactical-board broadcast" aria-label="Transmissão tática 2D" data-light={light} data-discipline={result.mode}>
   <div className="broadcast-heading">
     <div><span className="broadcast-kicker">{modalityLabel(result.mode)} {result.meta?.patch.version}</span>
       <h3>{arenaName}</h3>
     </div>
     {controls}
     <div className="broadcast-clock"><strong>{caption}</strong><span>{stage}{moba?' · '+(tracked?mobaPhaseAt(clock/60):moba.phase):''}</span></div>
   </div>
   <div className="broadcast-scoreboard" aria-label={mobaReplay?'Abates acumulados':'Placar do mapa'}>
     {result.teams.map((team,side)=><div key={team.id} className={'broadcast-score-side side-'+side}>
       <span className="broadcast-team-badge">
         {team.logo&&<img src={team.logo.replace('res://','/')} alt="" onError={event=>{event.currentTarget.hidden=true;}}/>}
         {team.code||side+1}
       </span>
       <div><strong>{team.name}</strong><small>{fps?(side===fps.attack?'Ataque':'Defesa'):'Abates · Equipe '+(side+1)}</small></div>
       {boardScore&&<b aria-label={team.name+' · '+boardScore[side]}>{boardScore[side]}</b>}
     </div>)}
   </div>
   <div className="tactical-layout">
     <figure className="broadcast-figure">
       {field}
       {(mobaReplay||map)&&<div className="arena-tools">
         {routeToggle}
         <button type="button" aria-label="Ampliar mapa" title="Ampliar mapa" aria-haspopup="dialog" onClick={()=>{viewer.current?.showModal();setExpanded(true);}}>
           <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
             <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/>
           </svg>
         </button>
       </div>}
       <figcaption><strong>{caption}</strong>{moba?.objective&&!elapsed?' · Objetivo: '+objectiveNames[moba.objective]:''}
         {fps?' · Bomba '+(moment?.bomb??fps.bomb):''}
         <small>{tracked?'Vida e posições registradas pelo motor.':mobaReplay?'Destaques por zona registrada.':positions?'Trajetórias e vida simuladas por round.':'Local das eliminações indisponível.'}</small>
       </figcaption>
     </figure>
     {result.teams.map((team,side)=><section key={team.id} className={'tactical-side side-'+side} aria-label={'Jogadores de '+team.name}>
       <h4>{fps?(side===fps.attack?'Ataque':'Defesa'):(team.code||team.name)}
         {fps?.purchases&&<small>{fps.purchases[side].kit} · {fps.purchases[side].start} cr</small>}
         {alive&&<span>{playback.rosters[side].filter(stat=>alive.includes(stat.playerId)).length} de {playback.rosters[side].length} em jogo</span>}
       </h4>
       <ul>{playback.rosters[side].map(stat=>{
         const eliminated=Boolean(alive&&!alive.includes(stat.playerId));
         return <li key={stat.playerId} data-eliminated={eliminated}>
           {stat.portraitIndex!==undefined&&<PlayerPortrait index={stat.portraitIndex}/>}
           <div><strong>{stat.nickname}</strong><span className="broadcast-player-meta">
             <small>{result.meta?.picks.find(p=>p.playerId===stat.playerId)?.champion.name??roleNames[stat.role]??stat.role}</small>
             {positions&&!eliminated&&<span>{positions.find(p=>p.stat.playerId===stat.playerId)?.hp}% de vida</span>}
             {alive&&(!positions||eliminated)&&<span className="broadcast-player-state">{eliminated?(tracked&&frame?.closing!=='victory'?'Aguardando retorno':'Eliminado'):'Vivo'}</span>}
           </span></div>
         </li>;
       })}</ul>
     </section>)}
   </div>
   <dialog className="arena-viewer" aria-label={'Mapa ampliado · '+arenaName} ref={viewer} onClose={()=>setExpanded(false)}>
     <div className="arena-topline">
       <strong>{arenaName}</strong>
       {boardScore&&<span>{result.teams[0].code||result.teams[0].name} <b>{boardScore[0]} × {boardScore[1]}</b> {result.teams[1].code||result.teams[1].name}</span>}
       <div className="arena-tools">{routeToggle}<button type="button" onClick={()=>viewer.current?.close()}>Fechar</button></div>
     </div>
     {expanded&&field}
     <div className="arena-topline"><span>{caption} · {stage}</span>{controls}</div>
   </dialog>
   {mobaReplay?<dl className="broadcast-objectives" aria-label="Objetivos acumulados">
     {objectiveTotals.map(([key,label])=><div key={key}>
       <dt>{label}</dt><dd><span>{completedObjectives.filter(item=>item.objective===key&&item.team===0).length}</span>
         <span aria-hidden="true">×</span><span>{completedObjectives.filter(item=>item.objective===key&&item.team===1).length}</span></dd>
     </div>)}
   </dl>:<ol className="broadcast-rounds" aria-label="Histórico de rounds">
     {frames.slice(0,index+1).map((round,i)=>{
       const complete=i<playedRounds.length;
       const label='Round '+round.round+(complete?' · '+result.teams[round.winner].name+' venceu':'');
       return <li key={round.round}><button type="button" data-winner={complete?round.winner:undefined}
         aria-current={i===index?'step':undefined} aria-label={label} title={label}
         onClick={()=>move(i,complete)}>{round.round}</button></li>;
     })}
   </ol>}
   <div className="broadcast-notes">
     <section className="broadcast-event" aria-label="Acontecimentos do marco" data-team={eventTeam}>
       <h4>{eventTitle}{eventTeam!==undefined&&<span>{result.teams[eventTeam].code||result.teams[eventTeam].name}</span>}</h4>
       {recentHit?<p>{result.stats[recentHit[1]].nickname} causou <strong>{recentHit[3]} de dano</strong> a {result.stats[recentHit[2]].nickname}.</p>:moment&&moment.text?<p>{moment.text}</p>:!moment&&currentEvents.length?<ul>{currentEvents.map((event,i)=><li key={i}>{event.text}</li>)}</ul>:<p>Sem acontecimentos adicionais neste marco.</p>}
       {roundComplete&&fps&&<p className="broadcast-round-result">Vitória no round · {result.teams[fps.winner].name}</p>}
       {fps?.utility!=null&&<p className="broadcast-utility">Utilitário registrado · {result.teams[fps.utility].name}</p>}
       {!!currentActions.length&&(!moment||roundComplete)&&<details><summary>Ações dos atletas neste marco</summary><ul>{currentActions.map((action,i)=><li key={i}>
         {result.stats.find(stat=>stat.playerId===action.playerId)?.nickname} · {action.detail}
       </li>)}</ul></details>}
     </section>
     <section className="broadcast-controls" aria-label="Controles do replay">
       <h4>Reprodução <span>Marco {index+1}</span></h4>

       <label>Marco da partida <input type="range" min={1} max={count} value={index+1} aria-valuetext={(index+1)+' de '+count+' · '+caption}
         onChange={event=>move(Number(event.target.value)-1)}/></label>
       {!!fps?.moments?.length&&<ChoiceGroup label="Momentos do round" options={fps.moments.slice(0,autoPlay?momentIndex+1:undefined).map((row,i)=>({value:i,label:row.label}))} value={momentIndex}
         onChange={i=>{setPlaying(false);setElapsed(0);setSelectedMoment({round:fps.round,index:i});}}/>}
       <div className="broadcast-actions">
         <ChoiceGroup label="Velocidade do replay" options={speeds} value={speed} onChange={setSpeed}/>
         <button aria-pressed={light} onClick={()=>{
           localStorage.setItem('uem:replay-effects',light?'default':'reduced');setLight(!light);
         }}>Efeitos reduzidos</button>
       </div>
     </section>
   </div>
   <details className="broadcast-timeline" aria-label="Cronologia da partida">
     <summary>Cronologia da partida <span>{visibleEvents.length} eventos</span></summary>
     {visibleEvents.length?<ol>{visibleEvents.map(({event,order,target,substep})=>{
       const item=<><strong>{mobaReplay?event.at+' min':'Round '+event.at}</strong><small>{eventKinds[event.kind]}</small><span>{event.text}</span></>;
       return <li key={order} data-team={event.team}>{target>=0?<button type="button" onClick={()=>move(target,false,substep)}>{item}</button>:item}</li>;
     })}</ol>:<p>Nenhum evento registrado até este marco.</p>}
   </details>
 </section>;
}
export function MatchDebrief({result}:{result:MatchResult}){
 const winner=result.winner,loser=1-winner;
 const strongest=result.phases?.slice().sort((a,b)=>(b.objectives[winner]-b.objectives[loser])-(a.objectives[winner]-a.objectives[loser]))[0];
 const advantage=strongest?strongest.objectives[winner]-strongest.objectives[loser]:0;
 const closing=result.roundFrames?.slice(-5);
 const decisive=result.events?.filter(event=>event.team===winner&&event.kind===(result.mode==='MOBA'?'objective':'round')).at(-1);
 const context=decisive&&(result.mode==='MOBA'
   ?result.mobaFrames?.find(frame=>frame.at===decisive.at)
   :result.roundFrames?.find(frame=>frame.round===decisive.at));
 const action=decisive&&result.roleActions?.find(row=>row.at===decisive.at&&result.stats.some(stat=>stat.playerId===row.playerId&&stat.team===winner));
 const actor=action&&result.stats.find(row=>row.playerId===action.playerId);
 if(!result.strategies&&!strongest&&!closing?.length&&!decisive)return null;
 return <section className="match-debrief"><h3>Leitura pós-jogo</h3>
   {result.strategies&&<p><strong>Preparação</strong> · {result.teams.map((team,index)=>team.name+' · '+strategyLabel(result.mode,result.strategies![index])).join(' × ')}.</p>}
   {result.strengths&&<p>Força pré-jogo · {result.teams.map((team,i)=>team.name+' '+result.strengths[i].toLocaleString('pt-BR')).join(' × ')}. Considera escalação, condição e entrosamento antes dos ajustes táticos.</p>}
   {strongest&&advantage>0&&<p>{result.teams[winner].name} teve a maior vantagem de objetivos no {strongest.phase} ({strongest.objectives[winner]} a {strongest.objectives[loser]}).</p>}
   {!!closing?.length&&<p>{result.teams[winner].name} venceu {closing.filter(row=>row.winner===winner).length} dos últimos {closing.length} rounds.</p>}
   {result.mapEdge&&<p>Ajuste de afinidade ao mapa · {result.mapEdge.map(value=>value.toLocaleString('pt-BR',{maximumFractionDigits:1,signDisplay:'always'})).join(' × ')}.</p>}
   {decisive&&<div className="match-evidence">
     <p><strong>Jogada para revisar</strong> · {result.mode==='MOBA'?`${decisive.at} min`:`Round ${decisive.at}`} · {decisive.text}</p>
     {actor&&action&&<p>{actor.nickname} · {action.detail}.</p>}
     {context&&<p><strong>Para revisar</strong> · {'site' in context
       ?`Compare os sobreviventes e o estado da bomba no round ${context.round}, disputado no ponto ${context.site===0?'A':'B'}.`
       :'Confira na linha do tempo quem participou do confronto anterior a esse objetivo.'}</p>}
   </div>}
   {result.strategies&&<p className="muted">O resultado inclui variação competitiva. Os acontecimentos ajudam a escolher o que revisar nos treinos e na próxima preparação.</p>}
 </section>;
}

export function RoleEvidence({result}:{result:MatchResult}){
 if(!result.roleActions?.length&&!result.ratingVersion)return null;
 return <details className="match-evidence"><summary>Evidências das notas por função</summary>
   {result.ratingVersion===1&&<p>Base de 5,5. Abates, assistências, mortes e ações registradas têm pesos por função. A vitória acrescenta 0,3 e a nota final fica entre 1 e 10. {result.mode==='FPS'?'Contribuições ajustadas para 24 rounds.':'O motor distribui as oportunidades em cinco confrontos e no encerramento.'}</p>}
   {result.stats.map(stat=>{
     const actions=result.roleActions?.filter(action=>action.playerId===stat.playerId)??[];
     const weights=result.ratingVersion===1?roleRatings[stat.role]:undefined;
     if(!actions.length&&!weights)return null;
     return <details key={stat.playerId}><summary>{stat.nickname} · {roleNames[stat.role]} · {actions.length} ações{stat.rating!==undefined?' · nota '+stat.rating.toLocaleString('pt-BR'):''}</summary>
       {weights&&<p>{stat.kills} abates × {weights[0]} + {stat.assists} assistências × {weights[1]} − {stat.deaths} mortes × {weights[2]} + {actions.length} ações × {weights[3]}.</p>}
       <ol>{actions.map((action,i)=><li key={i}>{result.mode==='FPS'?'Round '+action.at:action.at+' min'} · {action.detail}</li>)}</ol></details>;
   })}
 </details>;
}
