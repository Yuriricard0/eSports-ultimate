import {useEffect,useState} from 'react';
import {formatCareerDay} from '../game-core/calendar';
import {moraleEvidenceDays,type MoralEvidence,type MoraleEntry} from '../game-core/player-morale';
import {getPlayerMorale} from '../persistence/repository';
import {personalObjectiveNames,objectiveDetails} from '../game-core/player-identity';
import {motives,expectations,expectedRole,satisfaction} from '../game-core/career-motivation';
import {participationTarget,squadRoleNames} from '../game-core/contract-expectations';
import type {Player,Contract} from '../game-core/recruitment';
import './motivation.css';

const number=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?'+':'')+number(n);
export function Ambition({player:p,contract:c,day}:{player:Player;contract?:Contract;day:number}){
 const goal=p.personalObjective,history=p.ambitionHistory??[],last=history.at(-1),m=p.milestones;
 const time=c&&p.playingTime?.start===c.start_day&&p.playingTime.academy===!!c.academy?p.playingTime:undefined;
 const role=time?.role??(c?expectedRole(p,day,{start:c.start_day,end:c.end_day,promise:c.start_day,role:c.squad_role??undefined,starter:!!c.starter,academy:!!c.academy}):undefined);
 const situation=c?c.academy?'Academy':c.starter?'Titular':'Reserva':p.status==='retired'?'Aposentado':p.organization?'Vinculado a um clube':'Sem vínculo conhecido';
 return <section className="motivation" aria-label="Ambição profissional">
  <h3>Ambição profissional</h3>
  <div className="ambition-columns">
   <article><small>{situation}</small><strong>{goal?personalObjectiveNames[goal]:'Sem objetivo registrado'}</strong>
   <p>{last?motives[last.why]:goal&&objectiveDetails[goal]}</p>
   {last&&goal&&<p>{objectiveDetails[goal]}</p>}
   {m&&<div className="career-counts">{m.series} séries oficiais · {m.international} internacionais · {m.titles} títulos ({m.world} internacionais)</div>}</article>
   {role&&<article><small>Tempo de jogo</small><strong>{expectations[role]}</strong>
    {c?.squad_role&&<span>Papel prometido · {squadRoleNames[c.squad_role]}</span>}
    {c?.academy?<p>Em formação. As séries do elenco principal ficam fora da avaliação.</p>:<>
     <p>{time?satisfaction[time.state]:'Aguardando avaliação'}{time&&time.available>0&&' · '+time.played+' de '+time.available+' séries elegíveis'}</p>
     <div className="career-counts">{role==='reserve'?'Sem mínimo de participação':'Referência de '+Math.round(participationTarget[role]*100)+'%'} · mínimo de 4 séries</div>
     {time&&<span>Avaliação de {formatCareerDay(time.day)}{time.lastPlayed?' · Último jogo em '+formatCareerDay(time.lastPlayed):''}</span>}
    </>}</article>}
  </div>
  {!!history.length&&<details><summary>Trajetória das ambições</summary>{history.slice().reverse().map(h=><p key={h.day}>{formatCareerDay(h.day)} · {personalObjectiveNames[h.from]} → {personalObjectiveNames[h.to]}<br/>{motives[h.why]}</p>)}</details>}
 </section>;
}

function eventName(e:MoraleEntry){
 if(e.kind==='role')return 'Tempo de jogo · '+e.played+' de '+e.available+' séries';
 if(e.kind==='mood')return 'Variação de motivação';
 return (e.kind==='win'?'Vitória':'Derrota')+(e.ref.startsWith('friendly:')?' em amistoso':' em mapa oficial')+(e.opponent?' contra '+e.opponent:'');
}
export function PlayerMorale({careerId,playerId,day,morale}:{careerId?:string;playerId:number;day:number;morale?:number}){
 const [evidence,setEvidence]=useState<MoralEvidence>();
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   if(!careerId)return;
   let active=true;
   setEvidence(undefined);setFailed(false);
   getPlayerMorale(careerId,playerId).then(value=>{if(active)setEvidence(value);}).catch(()=>{if(active)setFailed(true);});
   return()=>{active=false;};
 },[careerId,playerId,day]);
 const log=(evidence?.log??[]).filter(e=>e.day<=day).reverse();
 const recent=log.filter(e=>e.day>day-moraleEvidenceDays);
 const net=Math.round(recent.reduce((n,e)=>n+e.delta,0)*100)/100;
 const row=(e:MoraleEntry)=><div className="moral-entry" key={e.day+':'+e.ref}>
   <time>{formatCareerDay(e.day)}</time><span>{eventName(e)}</span>
   <b data-loss={e.delta<0}>{signed(e.delta)}</b><span>→ {number(e.after)}</span>
 </div>;
 return <section className="motivation morale" aria-label="Evolução da moral">
   <h3>Evolução da moral {morale!==undefined&&<b>{number(morale)} / 100</b>}</h3>
   {!careerId&&<p>Abra uma carreira para consultar os acontecimentos.</p>}
   {careerId&&!evidence&&!failed&&<p role="status">Consultando os fatores registrados…</p>}
   {failed&&<p role="alert">Não foi possível consultar os fatores da moral.</p>}
   {evidence&&<>
     <p>{recent.length?(net>0?'Em alta':net<0?'Em queda':'Estável')+' · '+signed(net)+' nos eventos registrados em até 60 dias':'Sem alterações registradas nos últimos 60 dias'}</p>
     {log.slice(0,3).map(row)}
     {log.length>3&&<details><summary>Mais {log.length-3} acontecimentos</summary>{log.slice(3).map(row)}</details>}
     <details><summary>Fatores da moral individual</summary>
       <p>Últimos {moraleEvidenceDays} dias · {evidence.wins} vitórias e {evidence.losses} derrotas em mapas oficiais e amistosos.</p>
       <p>Os efeitos já incluem traços e limites da moral. A participação é revista a cada 28 dias. A moral também retorna gradualmente a 55 entre eventos. A tendência soma apenas os efeitos registrados, até os 24 mais recentes.</p>
       {evidence.events.filter(event=>!log.some(e=>e.kind==='mood'&&e.day===event.day)).map(event=><p key={event.day}>{formatCareerDay(event.day)} · Motivação {signed(event.delta)}</p>)}
     </details>
   </>}
 </section>;
}
