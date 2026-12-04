import type {Player} from '../game-core/recruitment';
import {useEffect,useState} from 'react';
import {formatCareerDay} from '../game-core/calendar';
import {moraleEvidenceDays,type MoralEvidence} from '../game-core/player-morale';
import {getPlayerMorale} from '../persistence/repository';

export function PlayerMorale({careerId,playerId,day,roleHistory}:{careerId?:string;playerId:number;day:number;roleHistory?:Player['roleMoraleHistory']}){
 const [open,setOpen]=useState(false);
 const [evidence,setEvidence]=useState<MoralEvidence>();
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   if(!open||!careerId)return;
   let active=true;
   setEvidence(undefined);setFailed(false);
   getPlayerMorale(careerId,playerId).then(value=>{if(active)setEvidence(value);}).catch(()=>{if(active)setFailed(true);});
   return()=>{active=false;};
 },[open,careerId,playerId,day]);
 const evaluations=(roleHistory??[]).filter(e=>e.day<=day&&e.day>day-moraleEvidenceDays);
 return <details onToggle={event=>setOpen(event.currentTarget.open)}>
   <summary>Fatores da moral individual</summary>
   {!careerId&&<p>Abra uma carreira para consultar fatores registrados.</p>}
   {open&&careerId&&!evidence&&!failed&&<p role="status">Consultando os fatores registrados…</p>}
   {failed&&<p role="alert">Não foi possível consultar os fatores da moral.</p>}
   {evidence&&<>
     <p>Últimos {moraleEvidenceDays} dias da carreira.</p>
     {evidence.wins+evidence.losses>0||evidence.events.length>0||evaluations.length>0?<ul>
       {evidence.wins+evidence.losses>0&&<li>Resultados disputados · {evidence.wins} vitórias e {evidence.losses} derrotas em séries oficiais ou amistosos. Vitórias favorecem a moral e derrotas pesam contra ela.</li>}
       {evaluations.map(e=><li key={'role:'+e.day}>{formatCareerDay(e.day)} · Papel prometido · {e.played} de {e.available} oportunidades disputadas · {e.delta>0?'+':''}{e.delta.toLocaleString('pt-BR')} na moral.</li>)}
       {evidence.events.map(event=><li key={event.day}>{formatCareerDay(event.day)} · Variação de motivação registrada ({event.delta>0?'+':''}{event.delta.toLocaleString('pt-BR')} pontos).</li>)}
     </ul>:<p>Nenhum fator individual registrado no período.</p>}
   </>}
   <p className="muted">O indicador também responde aos traços do atleta e se aproxima do nível neutro com o tempo. O save guarda apenas parte dos efeitos individuais.</p>
 </details>;
}
