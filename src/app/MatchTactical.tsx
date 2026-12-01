import {useEffect,useState} from 'react';
import {ChoiceGroup} from './ChoiceGroup';
import {TacticalMap} from './TacticalMap';
import type {Mode} from '../game-core/attributes';
import type {MatchResult,MatchStarter} from '../game-core/matches';
import {laneNames,mapAffinity,objectiveNames,phaseNames,phaseStrength,preferredStrategy,strategyNames,tacticalMaps,type Strategy} from '../game-core/match-tactics';
import {PlayerPortrait} from './PlayerPortrait';
import {roleNames} from './player-labels';

export function strategyLabel(mode:Mode,strategy:Strategy){
 return (strategyNames[mode] as Partial<Record<Strategy,string>>)[strategy]??'Equilibrada';
}
export function MatchPreparation({mode,opponent,lineup,matches,strategy,onStrategy,mapId,onMap}:{
 mode:Mode;opponent:string;lineup:MatchStarter[];matches:MatchResult[];strategy:Strategy;onStrategy:(strategy:Strategy)=>void;mapId?:string;onMap?:(id:string)=>void;
}){
 const past=matches.filter(result=>result.teams.some(team=>team.id===opponent));
 const known=past.flatMap(result=>{
   const side=result.teams.findIndex(team=>team.id===opponent);
   return result.strategies?.[side]?[result.strategies[side]]:[];
 });
 const counts=new Map<Strategy,number>();
 known.forEach(value=>counts.set(value,(counts.get(value)??0)+1));
 const common=[...counts].sort((a,b)=>b[1]-a[1])[0];
 const playedMaps=tacticalMaps.flatMap(map=>{
   const played=past.filter(result=>result.mapId===map.id);
   return played.length?[{name:map.name,count:played.length,wins:played.filter(result=>result.teams[result.winner].id===opponent).length}]:[];
 }).sort((a,b)=>b.count-a.count);
 const side={id:opponent,name:'',code:'',logo:'',lineup};
 const estimate=lineup.length===5?preferredStrategy(side,mode):null;
 const phaseScores=mode==='MOBA'&&lineup.length===5?phaseNames.map(phase=>({phase,value:phaseStrength(side,phase)})).sort((a,b)=>b.value-a.value):[];
 const strongest=phaseScores.length&&phaseScores[0].value-phaseScores.at(-1)!.value>=2?phaseScores[0].phase:null;
 const map=mode==='FPS'?tacticalMaps.find(row=>row.id===mapId):undefined;
 const edge=map&&lineup.length===5?mapAffinity(side,map):null;
 return <section className="match-preparation">
   <div className="world-filters">
     <label>Estratégia<select value={strategy} onChange={event=>onStrategy(event.target.value as Strategy)}>
       {Object.entries(strategyNames[mode]).map(([id,name])=><option key={id} value={id}>{name}</option>)}
     </select></label>
     {mode==='FPS'&&onMap&&<label>Mapa<select value={mapId??''} onChange={event=>onMap(event.target.value)}><option value="">Seleção automática</option>
       {tacticalMaps.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
   </div>
   <details><summary>Relatório do adversário</summary>
     <p>Amostra de {past.length} confrontos registrados. {common?`Estilo mais observado: ${strategyLabel(mode,common[0])} (${common[1]} ocorrências).`:'Ainda sem um estilo registrado.'}</p>
     {estimate&&<p>Perfil estimado pelos titulares atuais · {strategyLabel(mode,estimate)}.</p>}
     {!!playedMaps.length&&<ul>{playedMaps.map(row=><li key={row.name}>{row.name} · {row.wins} vitórias em {row.count} mapas registrados</li>)}</ul>}
     {strongest&&<p>Leitura do treinador · Revise o plano para o {strongest}, fase de maior nota técnica estimada do adversário.</p>}
     {edge!==null&&edge>0.25&&<p>Leitura do treinador · {map?.name} favorece atributos que se destacam na escalação rival.</p>}
     <p className="muted">A leitura tática é uma estimativa baseada nos dados disponíveis.</p>
   </details>
 </section>;
}

const speeds=[{value:1,label:'1×'},{value:2,label:'2×'},{value:4,label:'4×'}] as const;

export function TacticalBoard({result}:{result:MatchResult}){
 const frames=result.mode==='MOBA'?result.mobaFrames:result.roundFrames;
 const count=frames?.length??0;
 const [step,setStep]=useState(0);
 const [selectedMoment,setSelectedMoment]=useState<{round:number;index:number}|null>(null);
 const [playing,setPlaying]=useState(false);
 const [speed,setSpeed]=useState<1|2|4>(1);
 const [light,setLight]=useState(()=>localStorage.getItem('uem:replay-effects')==='reduced');
 const index=Math.min(step,Math.max(0,count-1));
 const moba=result.mobaFrames?.[index],fps=result.roundFrames?.[index];
 const momentIndex=selectedMoment&&selectedMoment.round===fps?.round?selectedMoment.index:0;
 const moment=fps?.moments?.[momentIndex];
 const alive=moment?.alive??fps?.alive;
 const map=tacticalMaps.find(item=>item.id===result.mapId);
 const at=moba?.at??fps?.round;
 const currentEvents=result.events.filter(event=>event.at===at);
 const currentActions=result.roleActions?.filter(action=>action.at===at)??[];
 const boardScore=moment?.score??currentEvents.at(-1)?.score;
 const playNext=Boolean(fps?.moments?.[momentIndex+1]);
 const finished=index===count-1&&!playNext;
 useEffect(()=>{
   if(!playing||finished)return;
   const timer=setTimeout(()=>{
     if(fps&&playNext)setSelectedMoment({round:fps.round,index:momentIndex+1});
     else{setSelectedMoment(null);setStep(index+1);}
   },1100/speed);
   return()=>clearTimeout(timer);
 },[playing,finished,index,fps,playNext,momentIndex,speed]);
 if(!count)return <p className="broadcast-empty" role="status">Visão tática disponível em partidas com marcos registrados.</p>;
 const roundLabel=fps?'Round '+fps.round+' · Ponto '+(fps.site===0?'A':'B'):'';
 const caption=moba?moba.at+' min · '+laneNames[moba.lane]:roundLabel;
 const move=(next:number)=>{setPlaying(false);setSelectedMoment(null);setStep(next);};
 return <section className="tactical-board broadcast" aria-label="Transmissão tática 2D" data-light={light}>
   <div className="broadcast-heading">
     <div><span className="broadcast-kicker">{moba?'Legends of Eternity':'Strike Division'} · Replay</span>
       <h3>{moba?'Arena de Eternity':(map?.name??'Mapa')+' · Visão tática'}</h3>
     </div>
     <div className="broadcast-clock"><strong>{caption}</strong><span>{moba?.phase??moment?.label??'Resultado da rodada'}</span></div>
   </div>
   <div className="broadcast-scoreboard" aria-label={moba?'Abates acumulados':'Placar do mapa'}>
     {result.teams.map((team,side)=><div key={team.id} className={'broadcast-score-side side-'+side}>
       <span className="broadcast-team-badge">{team.code||side+1}</span>
       <div><strong>{team.name}</strong><small>{fps?(side===fps.attack?'Ataque':'Defesa'):'Equipe '+(side+1)}</small></div>
       {boardScore&&<b aria-label={team.name+' · '+boardScore[side]}>{boardScore[side]}</b>}
     </div>)}
   </div>
   <div className="tactical-layout">
     {result.teams.map((team,side)=><section key={team.id} className={'tactical-side side-'+side} aria-label={'Jogadores de '+team.name}>
       <h4>{team.code||team.name}{alive&&<span>{result.stats.filter(stat=>stat.team===side&&alive.includes(stat.playerId)).length} vivos</span>}</h4>
       <ul>{result.stats.filter(stat=>stat.team===side).map(stat=>{
         const eliminated=Boolean(alive&&!alive.includes(stat.playerId));
         return <li key={stat.playerId} data-eliminated={eliminated}>
           {stat.portraitIndex!==undefined&&<PlayerPortrait index={stat.portraitIndex}/>}
           <div><strong>{stat.nickname}</strong><small>{roleNames[stat.role]??stat.role}</small></div>
           {alive&&<span className="broadcast-player-state">{eliminated?'Eliminado':'Vivo'}</span>}
         </li>;
       })}</ul>
     </section>)}
     <figure className="broadcast-figure">
       <TacticalMap moba={moba} round={fps} moment={moment} map={map}/>
       <figcaption><strong>{caption}</strong>{moba?.objective?' · Objetivo: '+objectiveNames[moba.objective]:''}
         {fps?' · Bomba '+(moment?.bomb??fps.bomb):''}
         {moba&&<small>{result.teams[moba.team].name} · {moba.objective?'Objetivo conquistado':'Confronto na zona'}</small>}
         {fps&&(!moment||moment.label==='Fim do round')&&<small>Vitória no round · {result.teams[fps.winner].name}</small>}
       </figcaption>
     </figure>
   </div>
   <div className="broadcast-notes">
     <section aria-label="Acontecimentos do marco">
       <h4>Acontecimentos</h4>
       {moment?<p>{moment.text}</p>:currentEvents.length?<ul>{currentEvents.map((event,i)=><li key={i}>{event.text}</li>)}</ul>:<p>Sem acontecimentos adicionais neste marco.</p>}
       {fps?.utility!=null&&<p className="muted">Utilitário registrado no round · {result.teams[fps.utility].name}</p>}
       {!!currentActions.length&&(!moment||moment.label==='Fim do round')&&<details><summary>Ações dos atletas neste marco</summary><ul>{currentActions.map((action,i)=><li key={i}>
         {result.stats.find(stat=>stat.playerId===action.playerId)?.nickname} · {action.detail}
       </li>)}</ul></details>}
     </section>
     <section aria-label="Controles do replay">
       <h4>Controles do replay</h4>
       {!!fps?.moments?.length&&<ChoiceGroup label="Momentos do round" options={fps.moments.map((row,i)=>({value:i,label:row.label}))} value={momentIndex}
         onChange={i=>{setPlaying(false);setSelectedMoment({round:fps.round,index:i});}}/>}
       <div className="broadcast-actions" role="group" aria-label="Navegação do replay">
         <button disabled={index===0} onClick={()=>move(index-1)}>Anterior</button>
         <button className="primary" onClick={()=>{if(finished){setStep(0);setSelectedMoment(null);}setPlaying(!playing||finished);}}>
           {playing&&!finished?'Pausar':'Reproduzir eventos'}
         </button>
         <button disabled={index===count-1} onClick={()=>move(index+1)}>Próximo</button>
       </div>
       <label>Marco da partida <input type="range" min={1} max={count} value={index+1} aria-valuetext={(index+1)+' de '+count+' · '+caption}
         onChange={event=>move(Number(event.target.value)-1)}/></label>
       <div className="broadcast-actions">
         <ChoiceGroup label="Velocidade do replay" options={speeds} value={speed} onChange={setSpeed}/>
         <button aria-pressed={light} onClick={()=>{
           localStorage.setItem('uem:replay-effects',light?'default':'reduced');setLight(!light);
         }}>Efeitos reduzidos</button>
       </div>
     </section>
   </div>
 </section>;
}

export function MatchDebrief({result}:{result:MatchResult}){
 if(!result.strategies)return null;
 const winner=result.winner,loser=1-winner;
 const strongest=result.phases?.slice().sort((a,b)=>(b.objectives[winner]-b.objectives[loser])-(a.objectives[winner]-a.objectives[loser]))[0];
 const advantage=strongest?strongest.objectives[winner]-strongest.objectives[loser]:0;
 const closeRounds=result.roundFrames?.slice(-5).filter(row=>row.winner===winner).length;
 const decisive=result.events.filter(event=>event.team===winner&&event.kind===(result.mode==='MOBA'?'objective':'round')).at(-1);
 const context=decisive&&(result.mode==='MOBA'
   ?result.mobaFrames?.find(frame=>frame.at===decisive.at)
   :result.roundFrames?.find(frame=>frame.round===decisive.at));
 const action=decisive&&result.roleActions?.find(row=>row.at===decisive.at&&result.stats.some(stat=>stat.playerId===row.playerId&&stat.team===winner));
 const actor=action&&result.stats.find(row=>row.playerId===action.playerId);
 return <section className="match-debrief"><h3>Leitura pós-jogo</h3>
   <p>{result.teams.map((team,index)=>team.name+' · '+strategyLabel(result.mode,result.strategies![index])).join(' × ')}</p>
   {strongest&&advantage>0&&<p>{result.teams[winner].name} teve a maior vantagem de objetivos no {strongest.phase} ({strongest.objectives[winner]} a {strongest.objectives[loser]}).</p>}
   {closeRounds!==undefined&&<p>O vencedor levou {closeRounds} dos últimos cinco rounds.</p>}
   {result.mapEdge&&<p>Ajuste de afinidade ao mapa · {result.mapEdge.map(value=>value.toLocaleString('pt-BR',{maximumFractionDigits:1,signDisplay:'always'})).join(' × ')}.</p>}
   {decisive&&<div className="match-evidence">
     <p><strong>Jogada para revisar</strong> · {result.mode==='MOBA'?`${decisive.at} min`:`Round ${decisive.at}`} · {decisive.text}</p>
     {actor&&action&&<p>{actor.nickname} · {action.detail}.</p>}
     <p><strong>Sugestão do treinador</strong> · {context&&'site' in context
       ?`Reveja as trocas no ponto ${context.site===0?'A':'B'}${context.bomb==='não plantada'?' antes da entrada':' e o controle de espaço após o plant'}.`
       :'Reveja a rotação para o objetivo e quem participou do confronto que o antecedeu.'}</p>
   </div>}
 </section>;
}

export function RoleEvidence({result}:{result:MatchResult}){
 if(!result.roleActions?.length)return null;
 return <details className="match-evidence"><summary>Evidências das notas por função</summary>
   {result.stats.map(stat=>{
     const actions=result.roleActions!.filter(action=>action.playerId===stat.playerId);
     if(!actions.length)return null;
     return <details key={stat.playerId}><summary>{stat.nickname} · {roleNames[stat.role]} · {actions.length} ações</summary>
       <ol>{actions.map((action,i)=><li key={i}>{result.mode==='FPS'?'Round '+action.at:action.at+' min'} · {action.detail}</li>)}</ol></details>;
   })}
 </details>;
}
