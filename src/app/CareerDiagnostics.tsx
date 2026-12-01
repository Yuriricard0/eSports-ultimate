import {modalityLabel} from '../game-core/modalities';
import {useState} from 'react';
import type {CareerDiagnostic} from '../game-core/career-diagnostics';
import {diagnoseCareer} from '../persistence/repository';

export function CareerDiagnostics({careerId,download}:{careerId:string;download:(data:Uint8Array,name:string,type:string)=>void}){
 const [report,setReport]=useState<CareerDiagnostic>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const check=async()=>{
   setBusy(true);setReport(undefined);setError(false);
   try{setReport(await diagnoseCareer(careerId));}catch{setError(true);}
   finally{setBusy(false);}
 };
 return <>
   <h1>Diagnóstico da carreira</h1>
   <section className="panel">
     <p>Verifique a integridade do save e exporte um relatório técnico para investigação.</p>
     <button className="primary" disabled={busy} onClick={()=>void check()}>{busy?'Verificando…':'Executar diagnóstico'}</button>
     {report&&<button onClick={()=>download(new TextEncoder().encode(JSON.stringify(report,null,2)+'\n'),
       'uem-diagnostico-dia-'+(report.day??'desconhecido')+'.json','application/json')}>Exportar relatório JSON</button>}
     {busy&&<p role="status">Consultando o save da carreira…</p>}
     {error&&<p role="alert">Não foi possível concluir a inspeção do save. Tente novamente ou confira os arquivos de recuperação.</p>}
     {report&&<p role="status">{report.totals.errors} erros · {report.totals.warnings} avisos · {report.checked.length} sistemas verificados</p>}
   </section>
   {report&&<section className="panel">
     <h2>Resultado da inspeção</h2>
     <p className="muted">Jogo {report.gameVersion} · Esquema {report.schemaVersion} · Dia {report.day??'desconhecido'}{report.mode&&' · '+modalityLabel(report.mode)}</p>
     <p>{report.checked.join(' · ')}</p>
     {!report.issues.length&&<p>Nenhum problema encontrado nas verificações executadas.</p>}
     {report.issues.length>0&&<div className="player-table"><table>
       <thead><tr><th scope="col">Gravidade</th><th scope="col">Sistema</th><th scope="col">Verificação</th><th scope="col">Referências</th></tr></thead>
       <tbody>{report.issues.map((item,index)=><tr key={item.code+':'+index}>
         <td>{item.severity}</td><td>{item.system}</td><td>{item.detail}<small className="muted">{item.code}</small></td><td>{item.references.join(' · ')||'—'}</td>
       </tr>)}</tbody>
     </table></div>}
     {report.omitted>0&&<p>O relatório limita os detalhes a 80 ocorrências. Outras {report.omitted} entraram na contagem.</p>}
   </section>}
 </>;
}
