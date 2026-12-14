import {useEffect,useState} from 'react';
import {recoveryBudget,recoveryLimits} from '../game-core/recovery';
import type {Career} from '../game-core/career';
import {createRecoveryPoint,exportRecoveryPoint,listRecoveryPoints,restoreRecoveryPoint,verifyRecoveryPoint,type RecoveryPoint} from '../persistence/repository';

export function RecoveryPoints({careers,onRestore,download}:{careers:Career[];onRestore:(careers:Career[])=>void;download:(bytes:Uint8Array,name:string)=>void}){
 const [data,setData]=useState<{points:RecoveryPoint[];warning:string}>({points:[],warning:''});
 const [careerId,setCareerId]=useState('');
 const [confirm,setConfirm]=useState<RecoveryPoint>();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   listRecoveryPoints().then(value=>{if(active)setData(value);}).catch(reason=>{if(active)setError(String(reason));});
   return ()=>{active=false;};
 },[]);
 const selected=careers.find(career=>career.id===careerId)?.id??careers[0]?.id;
 const used=data.points.reduce((total,point)=>total+point.bytes,0);
 const perform=async(operation:()=>Promise<void>)=>{
   setBusy(true);setConfirm(undefined);setMessage('');setError('');
   try{await operation();}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{setBusy(false);}
 };
 return <div className="recovery-panel">
   <h3>Pontos de restauração</h3>
   <div className="recovery-capacity">
     <strong>{(used/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})} de {recoveryLimits.storageMiB} MiB em uso</strong>
     <meter value={used} min={0} max={recoveryBudget} aria-label="Armazenamento de cópias locais"/>
     <span>Até {recoveryLimits.perCareer} cópias por carreira</span>
   </div>
   <p className="muted">Novos pontos de carreira contêm apenas a carreira selecionada. Pontos antigos e de migração podem conter o banco inteiro.</p>
   {data.warning&&<p role="status">Uma cópia automática falhou. {data.warning}</p>}
   {error&&<p role="alert">{error}</p>}
   {message&&<p role="status">{message}</p>}
   {selected&&<div className="save-actions"><label>Carreira para nova cópia<select aria-label="Carreira para nova cópia" value={selected} disabled={busy} onChange={event=>{setCareerId(event.target.value);setConfirm(undefined);setMessage('');setError('');}}>
     {careers.map(career=><option key={career.id} value={career.id}>{career.saveName||career.name}</option>)}
   </select></label><button disabled={busy} onClick={()=>void perform(async()=>{
     await createRecoveryPoint(selected);setData(await listRecoveryPoints());setMessage('Ponto de restauração criado.');
   })} className="primary">Criar ponto agora</button></div>}
   {!data.points.length&&<p>Nenhum ponto de restauração disponível.</p>}
   {!!data.points.length&&<h4>Histórico de todas as carreiras</h4>}
   {data.points.map(point=><article className="save-card" key={point.id}>
     <div className="recovery-detail">
     <strong>{point.name}</strong>
     <p>{new Date(point.created).toLocaleString('pt-BR')} · {point.version} · Esquema {point.schemaVersion}
       {point.day?` · Dia ${point.day}`:''} · {(point.bytes/1048576).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})} MiB</p>
     <p>{point.reason==='migration'?'Antes da migração':point.reason==='season'?'Início de temporada':'Cópia manual'}</p>
     </div><div className="save-actions">
     <button disabled={busy} onClick={()=>void perform(async()=>{
       await verifyRecoveryPoint(point.id);setMessage(`Integridade confirmada para ${point.name}.`);
     })}>Verificar integridade</button>
     <button disabled={busy} onClick={()=>void perform(async()=>{
       const bytes=await exportRecoveryPoint(point.id);
       download(bytes,`uem-ponto-${point.created.slice(0,10)}.sqlite${bytes[0]===31&&bytes[1]===139?'.gz':''}`);
     })}>Exportar cópia</button>
     <button disabled={busy} onClick={()=>setConfirm(point)}>Restaurar</button></div>
   {confirm?.id===point.id&&<section aria-label="Confirmar restauração">
     <p>Restaurar {confirm.name} de {new Date(confirm.created).toLocaleString('pt-BR')}? A restauração cria {confirm.careerId?'uma nova carreira':'novas carreiras'} e preserva os saves atuais.</p>
     <div className="save-actions">
       <button disabled={busy} onClick={()=>setConfirm(undefined)}>Cancelar</button>
       <button className="primary" disabled={busy} onClick={()=>void perform(async()=>{
         onRestore(await restoreRecoveryPoint(confirm.id));setMessage('Cópia restaurada nas carreiras salvas.');
       })}>Confirmar restauração</button>
     </div>
   </section>}
   </article>)}
 </div>;
}
