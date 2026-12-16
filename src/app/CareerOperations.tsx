import {modalityLabel} from '../game-core/modalities';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import {formatCareerDay} from '../game-core/calendar';
import {countries} from '../game-core/countries';
import {defaultTravelPolicy,operationsAreas,travelBudgetRemaining,travelStandards,type OperationsArea,type TravelPolicy,type Trip} from '../game-core/operations';
import {bookTravel,getTravelState,saveTravelPolicy,type TravelState} from '../persistence/repository';
import {money} from './Players';

const suggestions:Record<OperationsArea,{screen:string;label:string}>={
 training:{screen:'training',label:'Ver planejamento semanal'},lineup:{screen:'roster',label:'Ver cobertura e reservas'},
 scouting:{screen:'ranked:scouting',label:'Ver atletas acompanhados'},market:{screen:'market',label:'Revisar propostas e vencimentos'},
 equipment:{screen:'shop',label:'Revisar inventário e setups'},
};

function focusTrip(node:HTMLLIElement|null){node?.scrollIntoView({block:'center'});}

export function CareerOperations({career,onUpdated,navigate,initialTrip}:{initialTrip?:string;career:Career;onUpdated:(career:Career)=>Promise<void>;navigate:(screen:string)=>void}){
 const [state,setState]=useState<TravelState|null>(null),[draft,setDraft]=useState<TravelPolicy>(()=>defaultTravelPolicy(career.mode));
 const [budget,setBudget]=useState('0');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{
   let active=true;
   getTravelState(career.id).then(value=>{if(active){setState(value);setDraft(value.policy);setBudget(String(value.policy.budget/100));}})
     .catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career.id,career.day]);
 const submit=async(action:()=>Promise<void>,message:string)=>{
   if(busy)return;
   setBusy(true);setError('');setNotice('');
   try{await action();setState(await getTravelState(career.id));setNotice(message);}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{setBusy(false);}
 };
 const quote=(trip:Trip,index:number)=><li ref={index===0&&initialTrip===trip.fixtureId?focusTrip:undefined} key={trip.fixtureId+trip.standard}>
   <strong>{trip.edition} · {trip.standard}</strong>
   {state?.policy.mode==='recommend'&&state.policy.standard===trip.standard&&<strong> · Recomendado</strong>}
   <p>{countries[career.country]} → {trip.destination} · {trip.travelers} atletas · {trip.arrival-trip.departure} dia(s) em trânsito</p>
   <p>Saída em {formatCareerDay(trip.departure)} · Chegada em {formatCareerDay(trip.arrival)} · Série em {formatCareerDay(trip.matchDay)}</p>
   <p>Transporte {money(trip.transport)} · Hospedagem {money(trip.lodging)} · Alimentação {money(trip.meals)} · Fadiga +{trip.fatigue} por titular na série</p>
   <button disabled={busy||trip.total>(state?.balance??0)} onClick={()=>{
     if(window.confirm(`${trip.edition} · ${trip.standard} · saída em ${formatCareerDay(trip.departure)}. Debitar ${money(trip.total)} agora pelo grupo?`))
       void submit(async()=>onUpdated(await bookTravel(career.id,trip)),'Viagem confirmada.');
   }}>Reservar por {money(trip.total)}</button>
 </li>;
 return <section>
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {!state&&!error&&<p role="status">Consultando operações…</p>}
   {state&&<>
     <h4>Autorização vigente · {modalityLabel(state.policy.division)}</h4>
     {state.policy.mode==='automatic'?<>
       <p><strong>Coordenação do centro de treinamento · {state.logisticsReady?'ativa':'suspensa por falta de estrutura'}</strong> · {state.policy.standard}</p>
       <p>Disponível para reservas automáticas até {formatCareerDay(Math.ceil(career.day/30)*30)} · {money(travelBudgetRemaining(state.policy,state.bookings,career.day))} de {money(state.policy.budget)}</p>
     </>:<p>Responsável pela reserva · Você. {state.policy.mode==='recommend'?`A recomendação destaca o padrão ${state.policy.standard} sem fazer reservas.`:'Controle manual, sem reservas automáticas.'}</p>}
     <form onSubmit={event=>{event.preventDefault();void submit(async()=>{
       setDraft(await saveTravelPolicy(career.id,{...draft,budget:Math.round(Number(budget)*100)}));
     },'Permissões atualizadas.');}}>
       <label>Viagens · {modalityLabel(career.mode)}<select value={draft.mode} onChange={event=>setDraft({...draft,mode:event.target.value as TravelPolicy['mode']})}>
         <option value="manual">Manual</option><option value="recommend">Recomendação</option><option value="automatic" disabled={!state.logisticsReady}>Automático</option>
       </select></label>
       <label>Padrão preferido<select value={draft.standard} onChange={event=>setDraft({...draft,standard:event.target.value as Trip['standard']})}>
         {travelStandards.map(standard=><option key={standard}>{standard}</option>)}
       </select></label>
       {draft.mode==='automatic'&&<label>Limite automático por ciclo de 30 dias ($)<input type="number" min="0.01" max="10000000" step="0.01" required value={budget} onChange={event=>setBudget(event.target.value)}/></label>}
       <p className="muted">O centro de treinamento de nível 1 pode reservar no dia da saída com escalação disponível, preservando uma folha e pendências salariais no caixa compartilhado. Salve em Manual para interromper novas reservas.</p>
       <fieldset><legend>Somente recomendações · você decide e executa</legend>
         {(Object.keys(operationsAreas) as OperationsArea[]).map(area=><label className="compare-choice" key={area}>
           <input type="checkbox" checked={!!draft.recommend?.[area]} onChange={event=>setDraft({...draft,recommend:{...draft.recommend,[area]:event.target.checked}})}/>{operationsAreas[area]}
         </label>)}
       </fieldset>
       <button type="submit" disabled={busy}>Salvar permissões</button>
     </form>
     <ul>{(Object.keys(operationsAreas) as OperationsArea[]).filter(area=>state.policy.recommend?.[area]).map(area=><li key={area}>
       <strong>{operationsAreas[area]}</strong> · {state.recommendations[area]} <button onClick={()=>navigate(suggestions[area].screen)}>{suggestions[area].label}</button>
     </li>)}</ul>
     <h4>Próximas viagens elegíveis</h4>
     <p className="muted">Somente eventos presenciais com datas livres. Os custos são do grupo inteiro. O trânsito bloqueia treinos da modalidade. Caixa compartilhado · {money(state.balance)}</p>
     {!state.options.length?<p>Nenhuma viagem disponível.</p>:<ul>{[...state.options].sort((a,b)=>Number(b.fixtureId===initialTrip)-Number(a.fixtureId===initialTrip)||a.matchDay-b.matchDay||
       (state.policy.mode==='manual'?0:Number(b.standard===state.policy.standard)-Number(a.standard===state.policy.standard))||a.total-b.total).slice(0,12).map(quote)}</ul>}
     {!!state.bookings.length&&<details><summary>Histórico de reservas e decisões automáticas</summary><ul>{state.bookings.map(trip=><li key={trip.fixtureId}>
       {formatCareerDay(trip.bookedDay)} · {trip.edition} · {trip.standard} · {money(trip.total)} · {trip.automatic?'Automática':'Manual'}
       <strong> · {trip.applied?'Fadiga aplicada':trip.scheduled?'Reserva vigente':'Fora da agenda original · despesa mantida'}</strong>
       <p>Saída {formatCareerDay(trip.departure)} · chegada {formatCareerDay(trip.arrival)} · série {formatCareerDay(trip.matchDay)}</p>
     </li>)}</ul></details>}
   </>}
 </section>;
}
