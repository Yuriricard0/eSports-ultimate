import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import {formatCareerDay,type CalendarResult} from '../game-core/calendar';
import type {Contract,Player} from '../game-core/recruitment';
import type {StoredMatch} from '../game-core/match-store';
import type {Season} from '../game-core/competitions';
import {agendaPages,organizationSchedule} from '../game-core/career-agenda';
import {getDashboardTalentAgenda,getTrainingAgenda,listPayroll,listMatches,listCompetitions,type PayrollEntry,type TrainingAgendaItem} from '../persistence/repository';
import type {AdvanceReport} from '../game-core/smart-advance';
import {AdvanceSummary} from './AdvanceSummary';
import {money} from './Players';
import {useViewPreference,useListScroll} from './view-preferences';
import {CareerOperations} from './CareerOperations';

export function CareerCalendar({initialTrip,onArticle,dismiss,career,players,contracts,advance,busy,report,onMatches,onCompetitions,onOpenFixture,onRoster,onTraining,onOperationsUpdate,navigate}:{
  career:Career;players:Player[];contracts:Contract[];advance:(days:number|'next')=>void;busy:boolean;onArticle?:(item:import('../game-core/news').NewsItem)=>void;dismiss?:()=>void;report?:CalendarResult|AdvanceReport;onMatches:()=>void;onCompetitions:()=>void;onOpenFixture:(id:string)=>void;onRoster:()=>void;
  initialTrip?:string;onTraining?:()=>void;
  onOperationsUpdate?:(career:Career)=>Promise<void>;navigate?:(screen:string)=>void;
}){
  const [rows,setRows]=useState<PayrollEntry[]|null>(null);
  const [error,setError]=useState('');
  const [page,setPage]=useViewPreference(career.id+':calendar:payroll',0);
  const [schedule,setSchedule]=useState<{seasons:Season[];matches:StoredMatch[];training:TrainingAgendaItem[];talents:Awaited<ReturnType<typeof getDashboardTalentAgenda>>|null}|null>(null);
  const [scheduleError,setScheduleError]=useState('');
  const [mode,setMode]=useViewPreference(`${career.id}:calendar:mode`,'');
  const [onlyOwn,setOnlyOwn]=useViewPreference(`${career.id}:calendar:own`,true);
  const [forecasts,setForecasts]=useViewPreference(`${career.id}:calendar:forecasts`,false);
  const [agendaPage,setAgendaPage]=useViewPreference(career.id+':calendar:page',0);
  useListScroll(career.id+':calendar:scroll',!!schedule&&rows!==null&&!report&&!initialTrip);
  const [operationsOpen,setOperationsOpen]=useState(!!initialTrip);
  useEffect(()=>{
    let active=true;
    setSchedule(null);setScheduleError('');
    void Promise.all([listCompetitions(career.id,'latest'),listMatches(career.id,'pending'),onTraining?getTrainingAgenda(career.id):[],Promise.resolve().then(()=>getDashboardTalentAgenda(career.id)).catch(()=>null)]).then(([state,matches,training,talents])=>{if(active)setSchedule({seasons:state.seasons,matches,training,talents});})
      .catch(reason=>{if(active)setScheduleError(String(reason));});
    return()=>{active=false;};
  },[career]);
  useEffect(()=>{
    let active=true;
    setRows(null);setError('');
    listPayroll(career.id).then(entries=>{if(active)setRows(entries);})
      .catch(reason=>{if(active)setError(String(reason));});
    return()=>{active=false;};
  },[career.id,career.day]);
  const byId=new Map(players.map(player=>[player.id,player.nickname]));
  const nextOffer=schedule?.talents?.offers?.find(offer=>offer.expires_day>=career.day&&offer.expires_day<career.day+30);
  const agenda=schedule?organizationSchedule(career,schedule.seasons,schedule.matches,contracts,players,schedule.training,schedule.talents)
    .filter(event=>(!onlyOwn||event.own)&&(!mode||event.mode===mode)&&
      (forecasts||event.status!=='forecast'||!event.id.endsWith(':projected'))).sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id)):[];
  const pages=agendaPages(agenda,career.day);
  const agendaIndex=Math.min(agendaPage,pages.length-1);
  const entries=rows??[];
  const outstanding=entries.reduce((total,row)=>total+row.amount-row.paid,0);
  const activePage=Math.min(page,Math.max(0,Math.ceil(entries.length/20)-1));
  return <>
    <h1>Calendário</h1>
    {report&&report.day===career.day&&'stops' in report&&<AdvanceSummary key={career.id+':'+report.day+':'+report.advancedDays} careerId={career.id}
      report={report} onArticle={onArticle} names={byId} dismiss={dismiss} onFixture={onOpenFixture} navigate={target=>{
        if(target==='operations'){setOperationsOpen(true);dismiss?.();}else navigate?.(target);
      }}/>}

    {onOperationsUpdate&&navigate&&<details className="panel" open={operationsOpen} onToggle={event=>setOperationsOpen(event.currentTarget.open)}><summary>Delegação e viagens</summary>
      {operationsOpen&&<CareerOperations initialTrip={initialTrip} career={career} onUpdated={onOperationsUpdate} navigate={navigate}/>}
    </details>}
    <p>{formatCareerDay(career.day)} · Dia {career.day} · Saldo {money(career.balance)}</p>
    <button onClick={onMatches}>Preparar amistoso →</button>
    {nextOffer&&<p className="offer-warning">O prazo de {byId.get(nextOffer.player_id)??'uma negociação'} termina {nextOffer.expires_day===career.day?'hoje':'em '+formatCareerDay(nextOffer.expires_day)}. Avançar além dessa data encerra a proposta.{' '}
      {navigate&&<button onClick={()=>navigate('market:pending')}>Revisar negociações →</button>}</p>}
    <div className="advance-actions">{[1,7,30].map(days=><button key={days} disabled={busy} onClick={()=>advance(days)}>
      Avançar {days===1?'1 dia':days+' dias'}
    </button>)}<button className="primary" disabled={busy} onClick={()=>advance('next')}>Avançar até o próximo compromisso »</button></div>
    <p className="advance-hint">O avanço de vários dias para em partidas, atividades e prazos importantes. Limite de 30 dias por vez.</p>
    {report&&!('stops' in report)&&<p role="status">{report.advancedDays??0} de {report.requestedDays??report.advancedDays??0} dias avançados · {money(report.paid)} pagos · {report.expired} contratos encerrados.
      {report.blockedFixtureId&&<> Avanço interrompido por um confronto oficial. <button onClick={()=>onOpenFixture(report.blockedFixtureId!)}>Abrir confronto →</button></>}</p>}

    <section className="panel"><div className="players-heading"><h2>Agenda multigaming</h2><button onClick={onCompetitions}>Ver competições →</button></div>
      <div className="world-filters agenda-filters"><select aria-label="Modalidade da agenda" value={mode} onChange={event=>{setMode(event.target.value);setAgendaPage(0);}}>
        <option value="">Todas as modalidades</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}
      </select><label className="compare-choice"><input type="checkbox" checked={onlyOwn} onChange={event=>{setOnlyOwn(event.target.checked);setAgendaPage(0);}}/> Apenas minha organização</label>
      <label className="compare-choice"><input type="checkbox" checked={forecasts} onChange={event=>{setForecasts(event.target.checked);setAgendaPage(0);}}/> Previsões dos torneios da próxima temporada</label></div>
      {scheduleError&&<p role="alert">{scheduleError}</p>}
      {!schedule&&!scheduleError&&<p role="status">Carregando agenda…</p>}
      {schedule&&!agenda.length&&<p>Nenhum compromisso para estes filtros.</p>}
      <div className="agenda-list">{pages[agendaIndex].map(({events,level})=>{
        const first=events[0],sameDay=first.day===events.at(-1)!.day;
        return <div className={level?'agenda-cluster':'agenda-single'} key={first.id} data-level={level}>
          {level&&<header><strong>{level}</strong><span>{events.length} compromissos {sameDay?'no mesmo dia':'em datas próximas'}</span></header>}
          {events.map(event=><article className="agenda-entry" key={event.id} data-mode={event.mode}>
            <div><time>{event.id.endsWith(':projected')?formatCareerDay(event.day).slice(3):formatCareerDay(event.day)}</time>
            <small>{event.status==='forecast'?'Previsto':event.day<career.day?'Pendente':event.day===career.day?'Hoje':event.deadline?'Prazo':'Confirmado'}</small></div>
            <div><strong>{modalityLabel(event.mode??'Organização')}{event.target==='fixture'&&event.day<=career.day?' · Jogo pendente':''}</strong><span>{event.label}</span>
              {event.conflict&&<small className="agenda-conflict">{event.conflict}</small>}
            </div>
            {event.target==='fixture'&&event.fixtureId?<button aria-label={'Abrir confronto · '+event.label} onClick={()=>onOpenFixture(event.fixtureId!)}>Abrir confronto →</button>:
              event.link&&navigate?<button onClick={()=>navigate(event.link!)}>{event.target==='roster'?'Ver contrato':event.target==='market:pending'?'Ver proposta':'Ver competição'} →</button>:
              event.target==='matches'?<button onClick={onMatches}>Ver amistoso →</button>:
              event.target==='roster'?<button onClick={onRoster}>Ver elenco →</button>:
              event.target==='training'&&onTraining?<button onClick={onTraining}>Abrir treinamento →</button>:
              event.target==='competitions'?<button onClick={onCompetitions}>Ver competição →</button>:
              event.target&&navigate&&<button onClick={()=>navigate(event.target!)}>Consultar →</button>}
          </article>)}
        </div>;
      })}</div>
      {pages.length>1&&<footer><button disabled={!agendaIndex} onClick={()=>setAgendaPage(agendaIndex-1)}>Anterior</button><button disabled={agendaIndex+1>=pages.length} onClick={()=>setAgendaPage(agendaIndex+1)}>Próxima</button></footer>}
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
