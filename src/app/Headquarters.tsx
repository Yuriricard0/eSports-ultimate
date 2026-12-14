import {modalityLabel} from '../game-core/modalities';
import type {ReactNode} from 'react';
import type {Career} from '../game-core/career';
import {headquartersStage,headquartersStages} from '../game-core/headquarters';
import {facilityDefinitions} from '../game-core/finance';
import type {FinanceState} from '../persistence/repository';
import {money} from './Players';
import './headquarters.css';

export function Headquarters({career,data,children}:{career:Career;data:FinanceState;children:ReactNode}){
 const level=data.facilities.find(row=>row.kind==='training')?.level??0;
 const stage=headquartersStage(level);
 const next=headquartersStages[level+1];
 const cost=facilityDefinitions.training.costs[level];
 return <section className="panel headquarters" id="sede">
   <h2>Sede da organização</h2>
   <div className="headquarters-scene">
     <img src={`${import.meta.env.BASE_URL}assets/headquarters/${stage.image}.jpg`} alt={stage.alt} width={764} height={508} loading="lazy" decoding="async"/>
     <div><span>{career.name} · Nível {level}</span><h3>{stage.name}</h3><p>Divisão ativa · {modalityLabel(career.mode)}</p></div>
   </div>
   <ol className="headquarters-stages" aria-label="Evolução da sede">{headquartersStages.map((step,index)=>
     <li key={step.image} aria-current={index===level?'step':undefined} className={index<level?'complete':''}>
       <small>Nível {index} · {index<level?'Concluído':index===level?'Atual':index===level+1?'Próximo':'Futuro'}</small>{step.name}
     </li>)}</ol>
   <div className="headquarters-summary">
     <div><h3>Ambientes atuais</h3><ul>{stage.rooms.map(room=><li key={room}>{room}</li>)}</ul></div>
     {next&&cost!==undefined?<div className="hq-next">
       <img src={`${import.meta.env.BASE_URL}assets/headquarters/${next.image}.jpg`} alt={next.alt} loading="lazy"/>
       <div><small>Próximo nível · {money(cost)}</small><h3>{next.name}</h3><p>{next.rooms.join(' · ')}</p></div>
     </div>:<div><h3>Nível máximo</h3><p>O centro de treinamento atingiu o último estágio da sede.</p></div>}
   </div>
   <h3>Melhorias das instalações</h3>
   <p><strong>{money(data.facilityInvestment??0)}</strong> investidos em instalações ao longo da carreira. As melhorias entram em vigor na confirmação. Só o centro de treinamento muda a imagem da sede.</p>
   {children}
 </section>;
}
