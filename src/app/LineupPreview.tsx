import {useState} from 'react';
import type {Contract,Player} from '../game-core/recruitment';
import type {Mode} from '../game-core/attributes';
import {previewLineup} from '../game-core/lineup-favorites';
import {technicalLabel} from '../game-core/technical-profile';
import {roleNames} from './player-labels';
import {modalityLabel} from '../game-core/modalities';
import './lineup-preview.css';

const n=(v:number|null)=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:2});
const delta=(a:number|null,b:number|null)=>a===null||b===null?'—':(b>a?'+':'')+n(b-a);
export function LineupPreview({mode,day,players,contracts,ids,title,confirm,cancel,blocked,baseline}:{
 mode:Mode;day:number;players:Player[];contracts:Contract[];ids:number[];title:string;
 confirm:()=>Promise<void>;cancel:()=>void;blocked?:string;baseline?:number[];
}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 let comparison;
 try{comparison=previewLineup(mode,day,players,contracts,ids,baseline);}
 catch{return <section role="alert">Formação indisponível. Revise o elenco. <button onClick={cancel}>Voltar</button></section>}
 const {before,after,changes,differences}=comparison;
 const metrics:[string,number|null,number|null][]=[['Overall médio',before.average,after.average],['Entrosamento',before.chemistry,after.chemistry]];
 const single=changes.length===1?changes[0]:null;
 if(single)metrics.unshift(['OVR · '+roleNames[single.incoming.role],single.out?.overall??null,single.incoming.overall]);
 const description=single?.out&&before.chemistry!==null&&after.chemistry!==null&&single.incoming.overall>single.out.overall&&after.chemistry<before.chemistry;
 return <section className="lineup-impact" aria-label="Prévia da escalação">
   <small>{modalityLabel(mode)} · {after.slots.length-changes.length} mantidos · {changes.length} {changes.length===1?'alteração':'alterações'}</small>
   <h3>{title}</h3>
   {changes.map(({out,incoming})=><div key={incoming.id} className="swap-row">
    <b>{roleNames[incoming.role]}</b><span>{out?.nickname??'Vaga aberta'}<small>{out&&technicalLabel(out)}</small></span>
    <b>→</b><span>{incoming.nickname}<small>{technicalLabel(incoming)}</small></span>
   </div>)}
   <div className="impact-metrics">
    {metrics.map(([label,a,b])=><div key={label}><small>{label}</small><strong>{n(a)} → {n(b)}</strong><b data-loss={a!==null&&b!==null&&a>b}>{delta(a,b)}</b></div>)}
   </div>
   {description&&<p>O reserva tem Overall superior. Com a troca, o entrosamento coletivo diminui.</p>}
   {after.slots.length<5&&<p>Formação incompleta. O índice considera apenas os titulares disponíveis.</p>}
   {!!differences.length&&<><h4>Duplas mais afetadas</h4>
    {differences.slice(0,3).map(({pair,was})=><div className="impact-pair" key={pair.left.role+pair.right.role}>
      <span>{was?was.left.nickname+' + '+was.right.nickname:'Sem dupla'} → <strong>{pair.left.nickname} + {pair.right.nickname}</strong></span>
      <b>{n(was?.score??null)} → {pair.score}</b>
      <small>Familiaridade · {was?.familiarity??'—'} → {pair.familiarity} · Compatibilidade · {n(was?.compatibility??null)} → {n(pair.compatibility)}</small>
    </div>)}</>}
   <p className="muted">Prévia dos titulares. As inscrições oficiais de cada competição continuam valendo.</p>
   {(error||blocked)&&<p role="alert">{error||blocked}</p>}
   <button disabled={busy} onClick={cancel}>Cancelar</button>{' '}
   {baseline?<span>Comparação entre modelos. Selecione os titulares atuais para aplicar.</span>:<button className="primary" disabled={busy||!!blocked||!changes.length} onClick={async()=>{
     setBusy(true);setError('');
     try{await confirm();}catch(e){setError(String(e));}finally{setBusy(false);}
   }}>Confirmar escalação</button>}
 </section>;
}
