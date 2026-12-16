import {useEffect,useRef,useState} from 'react';
import {formatCareerDay as date} from '../game-core/calendar';
import type {AdvanceReport,Commitment,Progress} from '../game-core/smart-advance';
import type {NewsDigest} from '../game-core/news-communications';
import type {NewsItem} from '../game-core/news';
import {getAdvanceDigest} from '../persistence/repository';
import {money} from './Players';
import './advance.css';

export function AdvanceProgress({progress,stop}:{progress:Progress;stop:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [stopping,setStopping]=useState(false);
 useEffect(()=>{
   const panel=dialog.current;
   panel?.showModal();
   return ()=>panel?.close();
 },[]);
 const cancel=()=>{setStopping(true);stop();};
 const {from,day,limit,next}=progress;
 const end=Math.min(from+limit,next?.deadline??Infinity);
 return <dialog className="advance-progress" ref={dialog} aria-labelledby="simulation-heading" onCancel={event=>{event.preventDefault();cancel();}}>
   <small>CALENDÁRIO · {date(from)}</small>
   <h2 id="simulation-heading">{stopping?'Concluindo o dia em curso':'Avançando a carreira'}</h2>
   <div role="status">{date(day)} · {day-from} de até {end-from} dias</div>
   <progress value={Math.max(0,day-from)} max={Math.max(1,end-from)} aria-label="Dias avançados"/>
   <p>{next&&next.deadline<=end?next.label+' · '+date(next.deadline):'Verificando a agenda a cada dia.'}</p>
   <button disabled={stopping} onClick={cancel}>{stopping?'Interrompendo…':'Interromper avanço'}</button>
   <small>O dia em processamento será salvo antes da pausa.</small>
 </dialog>;
}

function group(item:NewsItem){
 if(item.visual?.kind==='transfer')return 'Transferências e contratações';
 if(item.fixtureId||item.competitionId||item.category==='Campeonatos')return 'Cenário competitivo';
 if(item.organizationId==='career'||item.relatedOrganizationIds?.includes('career'))return 'Organização';
 return 'Outros destaques';
}

export function AdvanceSummary({careerId,report,names,dismiss,navigate,onFixture,onArticle}:{
 careerId:string;report:AdvanceReport;names:Map<number,string>;onArticle?:(item:NewsItem)=>void;dismiss?:()=>void;navigate:(target:string)=>void;onFixture:(id:string)=>void;
}){
 const [digest,setDigest]=useState<NewsDigest>(),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const panel=useRef<HTMLElement>(null);
 const days=report.advancedDays??0,from=report.day-days;
 useEffect(()=>{panel.current?.scrollIntoView({block:'nearest'});},[]);
 useEffect(()=>{
   if(days<2)return;
   let active=true;
   setError('');
   getAdvanceDigest(careerId,from).then(data=>{if(active)setDigest(data);})
     .catch(e=>{if(active)setError(String(e));});
   return ()=>{active=false;};
 },[careerId,days,from,retry]);
 const {next,stops}=report;
 const stopIds=new Set(stops.map(s=>s.id));
 const pending=digest?.decisions.filter(item=>!stopIds.has(item.id)&&item.id!==next?.id&&!item.fixtureId)??[];
 const open=(item:Commitment)=>item.fixtureId?onFixture(item.fixtureId):navigate(item.id.startsWith('sponsor:')?item.id:item.target);
 const action=(item:Commitment)=><button key={item.id} onClick={()=>open(item)} className="advance-action">
   <span>{item.label}{item.playerId!=null&&names.has(item.playerId)?' · '+names.get(item.playerId):''}</span>
   <time>{item.deadline===report.day?'Hoje':(item.notify?'Até ':'')+date(item.deadline)} →</time>
 </button>;
 const groups=new Map<string,NewsItem[]>();
 for(const story of digest?.stories??[]){
   const key=group(story);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key)!.push(story);
 }
 const net=digest?digest.income-digest.expenses:0;
 return <section className="advance-summary" ref={panel} aria-label="Resumo do período">
   <div className="advance-heading">
     <div><small>{days?date(from)+' → ':''}{date(report.day)}</small>
       <h2 role="status">{!days?(report.cancelled?'Avanço cancelado':'Compromisso pendente'):days===1?'1 dia avançado':days+' dias avançados'}</h2>
       {days>0&&report.cancelled&&<p>Avanço interrompido. Progresso salvo.</p>}
       {days===30&&!stops.length&&!report.cancelled&&<p>Limite de 30 dias atingido.</p>}
     </div>
     <button aria-label="Fechar resumo" onClick={dismiss}>Fechar ×</button>
   </div>
   {stops.length>0&&<div className="advance-stop"><h3>Motivo da pausa</h3>{stops.map(action)}</div>}
   {!next&&!stops.length&&!report.cancelled&&<p>Nenhum outro compromisso confirmado na agenda.</p>}
   {next&&<div className="advance-upcoming"><h3>Próximo compromisso</h3>{action(next)}</div>}
   {days>1&&!digest&&!error&&<p role="status">Reunindo os registros do período…</p>}
   {error&&<p role="alert">{error} <button onClick={()=>setRetry(retry+1)}>Tentar novamente</button></p>}
   {digest&&<>
     <button className="advance-ledger" onClick={()=>navigate('finances')}>
       <span>Entradas<b>{money(digest.income)}</b></span>
       <span>Saídas<b>{money(digest.expenses)}</b></span>
       <span>Variação do caixa<b className={net<0?'loss':'gain'}>{net>0?'+':''}{money(net)}</b></span>
       <span>Saldo final<b>{money(report.balance)} ↗</b></span>
     </button>
     {(report.paid>0||report.outstanding>0||report.expired>0)&&<p>Folha paga {money(report.paid)} · Em aberto {money(report.outstanding)} · Contratos encerrados {report.expired}</p>}
     <div className="advance-groups">
       {pending.length>0&&<article><h3>Decisões pendentes · {pending.length}</h3>
         {pending.slice(0,3).map(action)}
         {pending.length>3&&<button onClick={()=>navigate('news:messages')}>Todas as decisões →</button>}
       </article>}
       {!!digest.expiredOffers?.length&&<article><h3>Propostas vencidas</h3>{digest.expiredOffers.map(o=>
         <p key={o.id}>{names.get(o.player_id)??'Atleta '+o.player_id} · {date(o.expires_day)}</p>)}</article>}
       {Array.from(groups,([title,stories])=><article key={title}><h3>{title}</h3>
         {stories.map(item=><button className="advance-story" key={item.id} onClick={()=>{
           if(item.fixtureId)onFixture(item.fixtureId);
           else if(onArticle)onArticle(item);
           else if(item.competitionId&&item.season)navigate('competition:'+item.season+':'+item.competitionId);
           else navigate(item.origin==='patch'?'meta':item.target??(item.channel==='messages'?'news:messages':'news'));
         }}><time>{date(item.day).slice(0,5)}</time><span>{item.title}{item.fixtureId&&<small>{item.summary}</small>}</span>↗</button>)}
       </article>)}
     </div>
     {!groups.size&&!pending.length&&!digest.expiredOffers?.length&&<p>Nenhum outro destaque registrado no período.</p>}
   </>}
 </section>;
}
