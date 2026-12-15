import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import {formatCareerDay,type CalendarResult} from '../game-core/calendar';
import type {Contract,Player} from '../game-core/recruitment';
import type {StoredMatch} from '../game-core/match-store';
import type {Season} from '../game-core/competitions';
import {organizationSchedule} from '../game-core/career-agenda';
import {getAdvanceDigest,getDashboardTalentAgenda,getTrainingAgenda,listPayroll,listMatches,listCompetitions,type PayrollEntry,type TrainingAgendaItem} from '../persistence/repository';
import type {NewsDigest} from '../game-core/news-communications';
import {money} from './Players';
import {useViewPreference,useListScroll} from './view-preferences';
import {CareerOperations} from './CareerOperations';

function AdvanceDigest({careerId,from,navigate,onFixture,names}:{names:Map<number,string>;careerId:string;from:number;navigate?:(screen:string)=>void;onFixture:(id:string)=>void}){
 const [open,setOpen]=useState(false),[digest,setDigest]=useState<NewsDigest|null>(null),[error,setError]=useState('');
 useEffect(()=>{
   if(!open)return;
   let active=true;
   setError('');
   getAdvanceDigest(careerId,from).then(result=>{if(active)setDigest(result);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[open,careerId,from]);
 return <details className="panel" onToggle={event=>setOpen(event.currentTarget.open)}>
   <summary>Resumo do período</summary>
   {open&&!digest&&!error&&<p role="status">Carregando resumo…</p>}
   {error&&<p role="alert">{error}</p>}
   {!!digest?.expiredOffers?.length&&<><h3>Propostas vencidas</h3><ul>{digest.expiredOffers.map(offer=><li key={offer.id}>
     {names.get(offer.player_id)??'Atleta '+offer.player_id} · prazo encerrado em {formatCareerDay(offer.expires_day)}
   </li>)}</ul></>}
   {digest&&!digest.expiredOffers?.length&&!digest.stories.length&&!digest.decisions.length&&<p>Nenhum acontecimento relevante no período.</p>}
   {!!digest?.stories.length&&<><h3>Destaques do período</h3><ul>{digest.stories.map(item=><li key={item.id}>
     <time>{formatCareerDay(item.day)}</time> · {item.title}
     {item.fixtureId&&<button onClick={()=>onFixture(item.fixtureId!)}>Ver confronto →</button>}
   </li>)}</ul>{navigate&&<button onClick={()=>navigate('news')}>Abrir UEM News →</button>}</>}
   {!!digest?.decisions.length&&<><h3>Decisões pendentes</h3><ul>{digest.decisions.map(item=><li key={item.id}>
     {item.label} · <time>{formatCareerDay(item.deadline)}</time>
     {item.fixtureId?<button onClick={()=>onFixture(item.fixtureId!)}>Abrir →</button>:navigate&&<button onClick={()=>navigate(item.id.startsWith('sponsor:')?item.id:item.target)}>Abrir →</button>}
   </li>)}</ul>{digest.decisions.length>5&&navigate&&<button onClick={()=>navigate('news:messages')}>Ver todas as decisões →</button>}</>}
 </details>;
}

export function CareerCalendar({career,players,contracts,advance,busy,report,onMatches,onCompetitions,onOpenFixture,onRoster,onTraining,onOperationsUpdate,navigate}:{
  career:Career;players:Player[];contracts:Contract[];advance:(days:number)=>void;busy:boolean;report?:CalendarResult;onMatches:()=>void;onCompetitions:()=>void;onOpenFixture:(id:string)=>void;onRoster:()=>void;
  onTraining?:()=>void;
  onOperationsUpdate?:(career:Career)=>Promise<void>;navigate?:(screen:string)=>void;
}){
  const [rows,setRows]=useState<PayrollEntry[]|null>(null);
  const [error,setError]=useState('');
  const [page,setPage]=useState(0);
  const [schedule,setSchedule]=useState<{seasons:Season[];matches:StoredMatch[];training:TrainingAgendaItem[];talents:Awaited<ReturnType<typeof getDashboardTalentAgenda>>|null}|null>(null);
  const [scheduleError,setScheduleError]=useState('');
  const [mode,setMode]=useViewPreference(`${career.id}:calendar:mode`,'');
  const [onlyOwn,setOnlyOwn]=useViewPreference(`${career.id}:calendar:own`,true);
  const [forecasts,setForecasts]=useViewPreference(`${career.id}:calendar:forecasts`,false);
  const [agendaPage,setAgendaPage]=useViewPreference(career.id+':calendar:page',0);
  useListScroll(career.id+':calendar:scroll',!!schedule&&rows!==null);
  const [operationsOpen,setOperationsOpen]=useState(false);
  useEffect(()=>{
    let active=true;
    setScheduleError('');
    void Promise.all([listCompetitions(career.id,'latest'),listMatches(career.id,'pending'),onTraining?getTrainingAgenda(career.id):[],Promise.resolve().then(()=>getDashboardTalentAgenda(career.id)).catch(()=>null)]).then(([state,matches,training,talents])=>{if(active)setSchedule({seasons:state.seasons,matches,training,talents});})
      .catch(reason=>{if(active)setScheduleError(String(reason));});
    return()=>{active=false;};
  },[career]);
  useEffect(()=>{
    let active=true;
    listPayroll(career.id).then(entries=>{if(active)setRows(entries);})
      .catch(reason=>{if(active)setError(String(reason));});
    return()=>{active=false;};
  },[career.id,career.day]);
  const byId=new Map(players.map(player=>[player.id,player.nickname]));
  const nextOffer=schedule?.talents?.offers?.find(offer=>offer.expires_day>=career.day&&offer.expires_day<career.day+30);
  const agenda=schedule?organizationSchedule(career,schedule.seasons,schedule.matches,contracts,players,schedule.training,schedule.talents)
    .filter(event=>(!onlyOwn||event.own)&&(!mode||event.mode===mode)&&
      (forecasts||event.status!=='forecast'||!event.id.endsWith(':projected'))).sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id)):[];
  const dayCounts=new Map<number,number>();
  for(const event of agenda)if(!event.id.endsWith(':projected'))dayCounts.set(event.day,(dayCounts.get(event.day)??0)+1);
  const agendaIndex=Math.min(agendaPage,Math.max(0,Math.ceil(agenda.length/12)-1));
  const entries=rows??[];
  const outstanding=entries.reduce((total,row)=>total+row.amount-row.paid,0);
  const activePage=Math.min(page,Math.max(0,Math.ceil(entries.length/20)-1));
  return <>
    <h1>Calendário</h1>
    {onOperationsUpdate&&navigate&&<details className="panel" onToggle={event=>setOperationsOpen(event.currentTarget.open)}><summary>Delegação e viagens</summary>
      {operationsOpen&&<CareerOperations career={career} onUpdated={onOperationsUpdate} navigate={navigate}/>}
    </details>}
    <p>{formatCareerDay(career.day)} · Dia {career.day} · Saldo {money(career.balance)}</p>
    <button onClick={onMatches}>Preparar amistoso →</button>
    {nextOffer&&<p className="offer-warning">O prazo de {byId.get(nextOffer.player_id)??'uma negociação'} termina {nextOffer.expires_day===career.day?'hoje':'em '+formatCareerDay(nextOffer.expires_day)}. Avançar além dessa data encerra a proposta.{' '}
      {navigate&&<button onClick={()=>navigate('market:pending')}>Revisar negociações →</button>}</p>}
    <div className="advance-actions">{[1,7,30].map(days=><button key={days} disabled={busy} onClick={()=>advance(days)}>
      Avançar {days===1?'1 dia':days+' dias'}
    </button>)}</div>
    {report&&<p role="status">{report.advancedDays??0} de {report.requestedDays??report.advancedDays??0} dias avançados · {money(report.paid)} pagos · {report.expired} contratos encerrados.
      {report.blockedFixtureId&&<> Avanço interrompido por um confronto oficial. <button onClick={()=>onOpenFixture(report.blockedFixtureId!)}>Abrir confronto →</button></>}</p>}
    {report&&report.day===career.day&&(report.advancedDays??0)>1&&<AdvanceDigest names={byId} key={report.day+':'+report.advancedDays}
      careerId={career.id} from={report.day-report.advancedDays!} navigate={navigate} onFixture={onOpenFixture}/>}
    <section className="panel"><div className="players-heading"><h2>Agenda multigaming</h2><button onClick={onCompetitions}>Ver competições →</button></div>
      <div className="world-filters"><select aria-label="Modalidade da agenda" value={mode} onChange={event=>{setMode(event.target.value);setAgendaPage(0);}}>
        <option value="">Todas as modalidades</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}
      </select><label className="compare-choice"><input type="checkbox" checked={onlyOwn} onChange={event=>{setOnlyOwn(event.target.checked);setAgendaPage(0);}}/> Apenas minha organização</label></div>
      <label className="compare-choice"><input type="checkbox" checked={forecasts} onChange={event=>{setForecasts(event.target.checked);setAgendaPage(0);}}/> Previsões dos torneios da próxima temporada</label>
      {scheduleError&&<p role="alert">{scheduleError}</p>}
      {!schedule&&!scheduleError&&<p role="status">Carregando agenda…</p>}
      {schedule&&!agenda.length&&<p>Nenhum compromisso para estes filtros.</p>}
      {agenda.slice(agendaIndex*12,(agendaIndex+1)*12).map(event=><p key={event.id}><strong>{event.id.endsWith(':projected')?formatCareerDay(event.day).slice(3):formatCareerDay(event.day)}</strong>{!event.id.endsWith(':projected')&&dayCounts.get(event.day)!>1&&<small> · {dayCounts.get(event.day)} no dia</small>} · {modalityLabel(event.mode??'Organização')} · {event.status==='forecast'?'Previsto':event.day<career.day?'Pendente':'Confirmado'} · {event.label}{' '}
        {event.target==='fixture'&&event.fixtureId&&<button onClick={()=>onOpenFixture(event.fixtureId!)}>Abrir confronto →</button>}
        {(event.target==='academy'||event.target==='ranked:scouting'||event.target==='market:pending'||event.target==='finances')&&navigate&&<button onClick={()=>navigate(event.target!)}>Consultar →</button>}
        {event.target==='matches'&&<button onClick={onMatches}>Ver amistoso →</button>}
        {event.target==='roster'&&<button onClick={onRoster}>Ver elenco →</button>}
        {event.target==='training'&&onTraining&&<button onClick={onTraining}>Abrir treinamento →</button>}
        {event.target==='competitions'&&<button onClick={onCompetitions}>Ver competição →</button>}
      </p>)}
      {agenda.length>12&&<footer><button disabled={!agendaIndex} onClick={()=>setAgendaPage(agendaIndex-1)}>Anterior</button><button disabled={(agendaIndex+1)*12>=agenda.length} onClick={()=>setAgendaPage(agendaIndex+1)}>Próxima</button></footer>}
    </section>
    <section className="panel player-table">
      <h2>Folha salarial</h2>
      <p>Os salários vencem a cada 30 dias de contrato. O último período é proporcional.</p>
      {outstanding>0&&<p role="status">Folha em atraso: {money(outstanding)}. Contratações ficam bloqueadas enquanto houver parcelas em atraso.</p>}
      {error&&<p role="alert">{error}</p>}
      {!rows&&!error&&<p>Carregando folha…</p>}
      {rows&&entries.length===0&&<p>Nenhum salário vencido.</p>}
      {entries.length>0&&<>
        <table><thead><tr><th>Vencimento</th><th>Atleta</th><th>Valor</th><th>Pago</th><th>Em aberto</th></tr></thead>
        <tbody>{entries.slice(activePage*20,(activePage+1)*20).map(row=><tr key={row.player_id+':'+row.due_day}>
          <td>{formatCareerDay(row.due_day)}</td><td>{byId.get(row.player_id)??row.player_id}</td>
          <td>{money(row.amount)}</td><td>{money(row.paid)}</td><td>{money(row.amount-row.paid)}</td>
        </tr>)}</tbody></table>
        <footer><button disabled={activePage===0} onClick={()=>setPage(activePage-1)}>Anterior</button>
        <button disabled={(activePage+1)*20>=entries.length} onClick={()=>setPage(activePage+1)}>Próxima</button></footer>
      </>}
    </section>
  </>;
}
