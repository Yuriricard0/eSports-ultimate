import {isMobaImport,regionalPolicies,type MobaRegion} from '../game-core/moba-eligibility';
import {formatCareerDay} from '../game-core/calendar';
import {modalityLabel} from '../game-core/modalities';
import type {Mode} from '../game-core/attributes';
import type {Career} from '../game-core/career';
import {defaultIdentity} from '../game-core/identity';
import type {Offer} from '../game-core/negotiation';
import type {Contract,Player} from '../game-core/recruitment';
import {reinforcementPreview} from '../game-core/reinforcement-preview';
import {Emblem} from './IdentityEditor';
import {PlayerPortrait} from './PlayerPortrait';
import {roleNames} from './player-labels';
import type {CSSProperties} from 'react';

const money=(value:number)=>'$ '+(value/100).toLocaleString('pt-BR',{maximumFractionDigits:2});
const rating=(value:number)=>value.toLocaleString('pt-BR',{maximumFractionDigits:1});
const valueOrUnavailable=(value:number|null)=>value===null?'Indisponível':rating(value);
const regions=new Intl.DisplayNames(['pt-BR'],{type:'region'});

export function ReinforcementPreview({career,players,contracts,player,offer,region,payroll}:{
 career:Career;players:Player[];contracts:Contract[];player:Player;offer:Offer;region?:MobaRegion|null;payroll?:number;
}){
 const result=reinforcementPreview(career.mode as Mode,career.day,players,contracts,player,offer);
 if(!result)return null;
 const monthly=payroll??result.currentPayroll;
 const imported=player.mode==='MOBA'&&region&&isMobaImport(player,region);
 const projectedImports=region?result.projectedStarters.filter(slot=>isMobaImport(slot.player,region)).length:0;
 const delta=result.currentOverall===null||result.projectedOverall===null?null:result.projectedOverall-result.currentOverall;
 return <details className="reinforcement-preview">
   <summary>Simular reforço · {modalityLabel(player.mode)}</summary>
   <div className="reinforcement-lineups">
     <section aria-label="Elenco atual">
       <h3>Elenco atual</h3>
       <strong>{valueOrUnavailable(result.currentOverall)}</strong>
       <small>Overall coletivo · {result.currentSlots}/{result.totalSlots} funções</small>
       <ReinforcementPlayer player={result.incumbent} role={player.role}/>
     </section>
     <section aria-label="Com o reforço">
       <h3>Com o reforço</h3>
       <strong>{valueOrUnavailable(result.projectedOverall)}</strong>
       <small>Overall coletivo estimado · {result.projectedSlots}/{result.totalSlots} funções</small>
       <ReinforcementPlayer player={player} role={player.role}/>
     </section>
   </div>
   <dl className="reinforcement-impact">
     <div><dt>Variação do Overall</dt><dd>{delta===null?'Indisponível':(delta>0?'+':'')+rating(delta)}</dd></div>
     <div><dt>Entrosamento atual → estimado</dt><dd>{valueOrUnavailable(result.currentChemistry)} → {valueOrUnavailable(result.projectedChemistry)}</dd></div>
     <div><dt>Folha a cada 30 dias</dt><dd>{money(monthly)} → {money(monthly+offer.salary)} (+{money(offer.salary)})</dd></div>
     <div><dt>Taxa de transferência</dt><dd>{money(result.fee)}</dd></div>
     <div><dt>Pagamento imediato e caixa restante</dt><dd>{money(result.cost.immediate)} · {money(career.balance-result.cost.immediate)}</dd></div>
     <div><dt>Custo total estimado do contrato</dt><dd>{money(result.cost.total)}</dd></div>
   </dl>
   {region&&player.mode==='MOBA'&&<p>{imported?'Ocupa vaga de import.':'Elegível como regional.'} Escalação projetada: {projectedImports}/{regionalPolicies[region].limit} imports.
     {projectedImports>regionalPolicies[region].limit&&' Essa formação excede o limite e precisa de ajuste antes de disputar.'}
     {imported&&' Se continuar acumulando dias nesta região, elegibilidade em '+formatCareerDay(career.day+regionalPolicies[region].days-(player.mobaTenure?.[region]??0))+'.'}</p>}
   <p className="muted">A contratação não reabre listas de inscrição encerradas. O entrosamento depende do vínculo e das séries disputadas em conjunto.</p>
   <p className="muted">Prévia para a função {roleNames[player.role]??player.role}. O novo vínculo começa hoje e preserva a experiência anterior com os titulares. A folha inclui o atleta que iria para a reserva.</p>
 </details>;
}

function ReinforcementPlayer({player,role}:{player?:Player;role:string}){
 return <div className="reinforcement-athlete">
   {player&&<PlayerPortrait index={player.portraitIndex}/>}
   <div><b>{player?.nickname??'Vaga em aberto'}</b><small>{roleNames[role]??role}{player?' · OVR '+rating(player.overall):''}</small></div>
 </div>;
}

export function SigningPresentation({career,player,kind='signing',onClose}:{career:Career;player:Player;kind?:'signing'|'loan'|'renewal';onClose:()=>void}){
 const identity=career.identity??{...defaultIdentity,primary:career.color,symbol:career.symbol};
 const country=/^[A-Z]{2}$/.test(player.country)?regions.of(player.country)??player.country:player.country;
 return <section className="signing-presentation" aria-label="Apresentação do reforço"
   style={{'--signing-primary':identity.primary,'--signing-secondary':identity.secondary} as CSSProperties}>
   <div className="signing-portrait"><PlayerPortrait index={player.portraitIndex}/>
     {career.uniforms?.home&&<Jersey uniform={career.uniforms.home} identity={identity} code={career.code}/>}
   </div>
   <div className="signing-copy">
     <div className="signing-club"><Emblem identity={identity} code={career.code}/><strong>{career.name}</strong></div>
     <small>{kind==='renewal'?'Renovação confirmada':kind==='loan'?'Reforço por empréstimo':'Contratação definitiva'}</small>
     <h2>{player.nickname}</h2>
     <p>{country} · {roleNames[player.role]??player.role} · {modalityLabel(player.mode)} · OVR {rating(player.overall)}</p>
     <button onClick={onClose}>Fechar apresentação</button>
   </div>
 </section>;
}
import {Jersey} from './UniformEditor';
