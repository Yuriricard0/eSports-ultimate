import {modalityLabel} from '../game-core/modalities';
import {useState} from 'react';
import type {CareerDiagnostic} from '../game-core/career-diagnostics';
import {diagnoseCareer} from '../persistence/repository';

export function CareerDiagnostics({careerId,download}:{careerId:string;download:(data:Uint8Array,name:string,type:string)=>void}){
 const [report,setReport]=useState<CareerDiagnostic>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [filter,setFilter]=useState<'Todos'|'Erro'|'Atenção'>('Todos');
 const visible=report?.issues.filter(item=>filter==='Todos'||item.severity===filter)??[];
 const check=async()=>{
   setFilter('Todos');
   setBusy(true);setReport(undefined);setError(false);
   try{setReport(await diagnoseCareer(careerId));}catch{setError(true);}
   finally{setBusy(false);}
 };
 return <div className="career-inspection">
   <section className="panel inspection-header">
     <div><span className="inspection-caption">Integridade do save</span>
     <h1>Diagnóstico da carreira</h1>
     <p>Inspecione o elenco, o calendário e as finanças sem alterar o save.</p></div>
     <div className="save-actions">
     <button className="primary" disabled={busy} onClick={()=>void check()}>{busy?'Verificando…':'Executar diagnóstico'}</button>
     {report&&<button onClick={()=>download(new TextEncoder().encode(JSON.stringify(report,null,2)+'\n'),
       'uem-diagnostico-dia-'+(report.day??'desconhecido')+'.json','application/json')}>Exportar relatório JSON</button>}
     </div>
     {busy&&<p role="status">Consultando o save da carreira…</p>}
     {error&&<p role="alert">Não foi possível concluir a inspeção do save. Tente novamente ou confira os arquivos de recuperação.</p>}
     {report&&<div role="status" className="inspection-summary">
       <div><strong>{report.checked.length}</strong>Sistemas verificados</div>
       <div data-level={report.totals.errors?'Erro':undefined}><strong>{report.totals.errors}</strong>{report.totals.errors===1?'Erro':'Erros'}</div>
       <div data-level={report.totals.warnings?'Atenção':undefined}><strong>{report.totals.warnings}</strong>{report.totals.warnings===1?'Aviso':'Avisos'}</div>
     </div>}
   </section>
   {report&&<section className="panel">
     <h2>Resultado da inspeção</h2>
     <p className="muted">Jogo {report.gameVersion} · Esquema {report.schemaVersion} · Dia {report.day??'desconhecido'}{report.mode&&' · '+modalityLabel(report.mode)}</p>
     <ul className="inspection-checks">{report.checked.map(name=><li key={name}>{name}</li>)}</ul>
     {!report.issues.length&&<p>Nenhum problema encontrado nas verificações executadas.</p>}
     {report.issues.length>0&&<div role="group" aria-label="Filtrar por gravidade" className="save-actions">
       {(['Todos','Erro','Atenção'] as const).map(level=><button key={level} aria-pressed={filter===level} onClick={()=>setFilter(level)}>
         {level==='Todos'?'Todos':level==='Erro'?'Erros':'Avisos'}
       </button>)}
     </div>}
     {!!report.issues.length&&!visible.length&&<p role="status">Nenhuma ocorrência desse tipo nos detalhes disponíveis.</p>}
     {visible.length>0&&<div className="player-table" role="region" aria-label="Ocorrências do diagnóstico" tabIndex={0}><table>
       <thead><tr><th scope="col">Gravidade</th><th scope="col">Sistema</th><th scope="col">Verificação</th><th scope="col">Referências</th></tr></thead>
       <tbody>{visible.map((item,index)=><tr key={item.code+':'+index}>
         <td data-level={item.severity}>{item.severity}</td><td>{item.system}</td><td>{item.detail}<small className="muted">{item.code}</small></td><td>{item.references.join(' · ')||'—'}</td>
       </tr>)}</tbody>
     </table></div>}
     {report.omitted>0&&<p>O relatório limita os detalhes a 80 ocorrências. Outras {report.omitted} entraram na contagem.</p>}
   </section>}
 </div>;
}
