import {useViewPreference} from './view-preferences';
import {philosophyFor} from '../game-core/philosophy';
import {gameVersion} from '../version';
import {CareerBar,CareerShortcuts} from './CareerBar';
import {competitionLabel,modalityLabel} from '../game-core/modalities';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';
import {careerDecisions,careerGoal,type Decision} from '../game-core/career-guidance';
import './dashboard.css';
import {roles} from '../game-core/attributes';
import {money} from './Players';
import {roleNames} from './player-labels';
import {PlayerPortrait} from './PlayerPortrait';
import {formatCareerDay} from '../game-core/calendar';
import {playerCondition} from '../game-core/development';
import {chemistryPairs,collectiveScore,estimatedStrength} from '../game-core/team-analysis';
import type {WorldCatalog} from '../game-core/world';
import {NewsPanel} from './News';
import {ClubDna} from './ClubDna';
import {ChemistryMap} from './ChemistryMap';
import {fixtureStageName,pendingUserFixtures,type Season} from '../game-core/competitions';
import type {StoredMatch} from '../game-core/match-store';
import {getDashboardTalentAgenda,getTrainingAgenda,type TrainingAgendaItem} from '../persistence/repository';
import {agendaHighlights,organizationSchedule} from '../game-core/career-agenda';
import {listCompetitions,listFinances,listMatches,advancePlan} from '../persistence/repository';

export function CareerDashboard({followNews,career,country,players,contracts,emblem,navigate,advance,advanceNext,busy,saveStatus,leagueName,search,editIdentity,catalog,onNewsPlayer,onNewsFixture}:{
  followNews?:(target:string,mode?:string)=>void;career:Career;country:string;players:Player[];contracts:Contract[];
  emblem:ReactNode;navigate:(screen:string)=>void;
  advance:()=>void;advanceNext?:()=>void;busy:boolean;saveStatus?:string;search?:ReactNode;editIdentity?:()=>void;
  leagueName?:string;
  catalog?:WorldCatalog|null;onNewsPlayer:(id:number)=>void;onNewsFixture:(id:string)=>void;
}) {
  const [focus,setFocus]=useViewPreference(career.id+':dashboard:mode','');
  const [training,setTraining]=useState<TrainingAgendaItem[]>([]);
  const [talents,setTalents]=useState<Awaited<ReturnType<typeof getDashboardTalentAgenda>>|null>(null);
  const [pending,setPending]=useState<{careerId:string;day:number;plan:Awaited<ReturnType<typeof advancePlan>>;finances:Pick<Awaited<ReturnType<typeof listFinances>>,'sponsors'|'reputation'|'outstanding'>}|null>(null);
  const [pendingError,setPendingError]=useState(false);
  const [schedule,setSchedule]=useState<{careerId:string;day:number;seasons:Season[];matches:StoredMatch[]}|null>(null);
  const [scheduleError,setScheduleError]=useState('');
  useEffect(()=>{
    let active=true;
    void Promise.resolve().then(()=>getDashboardTalentAgenda(career.id)).then(rows=>{if(active)setTalents(rows);}).catch(()=>{if(active)setTalents(null);});
    void Promise.resolve().then(()=>getTrainingAgenda(career.id)).then(rows=>{if(active)setTraining(rows);}).catch(()=>{if(active)setTraining([]);});
    setScheduleError('');
    setTraining([]);setTalents(null);
    setPendingError(false);
    setPending(null);
    const competitionsRequest=listCompetitions(career.id,'latest');
    void Promise.all([competitionsRequest,listMatches(career.id,'pending').catch(()=>[])]).then(([state,matches])=>{
      if(active)setSchedule({careerId:career.id,day:career.day,seasons:state.seasons,matches});
    }).catch(()=>{if(active){setSchedule(null);setScheduleError('Não foi possível consultar a agenda oficial.');}});
    void Promise.all([listFinances(career.id),Promise.resolve().then(()=>advancePlan(career.id,career.day))]).then(([finances,plan])=>{
      if(active)setPending({careerId:career.id,day:career.day,plan,
        finances:{sponsors:finances.sponsors,reputation:finances.reputation,outstanding:finances.outstanding}});
    }).catch(()=>{if(active)setPendingError(true);});
    return ()=>{active=false;};
  },[career]);
  const scheduleReady=schedule?.careerId===career.id&&schedule.day===career.day;
  const season=scheduleReady?schedule.seasons[0]:undefined;
  const official=pendingUserFixtures(season);
  const due=official.filter(({fixture})=>fixture.day<=career.day);
  const preview=due.length?due:official.slice(0,1);
  const decisions=pending?.careerId===career.id&&pending.day===career.day?pending:null;
  const items=useMemo(()=>decisions?careerDecisions(career,players,decisions.plan,decisions.finances,season,training):[],
    [career,players,decisions,season,training]);
  const main=items[0];
  const covered=new Set(items.flatMap(({id,playerId})=>{
    if(id.startsWith('expiry:'))return ['contract:'+playerId];
    if(id.startsWith('registration:'))return [id.slice(13)+':entry-close',id.slice(13)+':entry-open'];
    if(id.startsWith('roster:'))return [id.slice(7)+':roster'];
    return [id];
  }));
  // Keep the full calendar available from the header. On match days, give the fixtures priority.
  const eventLimit=due.length?0:preview.length?(items.length>1?0:1):3;
  const agenda=useMemo(()=>organizationSchedule(career,scheduleReady?schedule!.seasons:[],scheduleReady?schedule!.matches:[],contracts,players,training,
    talents&&decisions?{...talents,sponsorship:undefined}:talents),
    [career,scheduleReady,schedule,contracts,players,training,talents,decisions]);
  const highlight=agendaHighlights(agenda,career.day)[0];
  const week=agenda.filter(event=>event.own&&event.day>=career.day&&event.status!=='forecast'&&!covered.has(event.id)&&
      (!event.fixtureId||!preview.some(row=>row.fixture.id===event.fixtureId))).slice(0,highlight?Math.max(0,eventLimit-1):eventLimit);
  const signedIds=new Set(contracts.map(c=>c.player_id));
  const modes=[...new Set([career.mode,...players.filter(p=>signedIds.has(p.id)).map(p=>p.mode),...official.map(g=>g.edition.mode)])];
  const mode=(modes.includes(focus)?focus:career.mode)==='FPS'?'FPS':'MOBA';
  const showRoster=()=>mode!==career.mode&&followNews?followNews('organization:career',mode):navigate('roster');
  const modeIds=new Set(players.filter(p=>p.mode===mode).map(p=>p.id));
  const mainContracts=contracts.filter(contract=>!contract.academy&&modeIds.has(contract.player_id));
  const starters=mainContracts.filter(contract=>contract.starter);
  const playerIndex=new Map(players.map(player=>[player.id,player]));
  const lineup=starters.flatMap(contract=>{
    const player=playerIndex.get(contract.player_id);
    return player?[{player,startDay:Math.max(1,contract.start_day)}]:[];
  });
  const mapDialog=useRef<HTMLDialogElement>(null);
  const relationships=chemistryPairs(lineup,career.day);
  const chemistry=collectiveScore(relationships);
  const squad=mainContracts.flatMap(contract=>{const player=playerIndex.get(contract.player_id);return player?[player]:[];});
  const attention=squad.find(p=>p.playingTime?.state==='serious'&&!p.onLoan&&career.day-p.playingTime.day<7&&
    mainContracts.some(c=>c.player_id===p.id&&c.start_day===p.playingTime?.start));
  const morale=squad.length?Math.round(squad.reduce((sum,player)=>sum+playerCondition(player,career.day).morale,0)/squad.length):null;
  const strength=estimatedStrength(squad,lineup.map(member=>member.player));

  const philosophy=philosophyFor(career.philosophy);
  const date=formatCareerDay(career.day);
  const average=lineup.length?Math.round(lineup.reduce((sum,member)=>sum+member.player.overall,0)/lineup.length):null;
  const division=season?.editions.find(e=>e.mode===mode&&(e.key===season.pyramid?.elite||e.key===season.pyramid?.access)&&e.participants.some(t=>t.id==='career'));
  const goal=scheduleReady&&decisions?careerGoal({career,mode,contracts,players,season,training,outstanding:decisions.finances.outstanding,fanGoal:talents?.fanGoal}):null;
  const openDecision=(item:Decision)=>item.fixtureId?onNewsFixture(item.fixtureId):navigate(item.target);
  const deadline=(item:Decision)=>{
    const days=item.deadline-career.day;
    return days<0?'Em atraso':days===0?'Hoje':days===1?'Amanhã':'Até '+formatCareerDay(item.deadline).slice(0,5)+' · '+days+' dias';
  };
  return <div className="career-dashboard command">
    <CareerBar active="dashboard" navigate={navigate}>{search}<time>{date}</time><button className="primary" disabled={busy||due.length>0} onClick={advance}>{busy?'Avançando…':'Avançar dia →'}</button></CareerBar>
    <div className="command-hero"><div><h1>Central da carreira</h1><p>Sua organização. Seu legado.</p><div className="command-save"><span>UEM {gameVersion} · Save {career.lastGameVersion??'Versão não registrada'}</span>{saveStatus&&<span role="status">{saveStatus}</span>}</div></div><div className="command-team">{emblem}<strong>{career.name}</strong></div></div>
    <CareerShortcuts active="dashboard" navigate={navigate}/>
    <div className="command-grid">
      <section className="command-card command-roster"><div className="command-title"><h2>Meu elenco <em> / {modalityLabel(mode)}</em></h2><button onClick={showRoster} aria-label="Ver meu elenco">↗</button></div>
      {modes.length>1&&<div className="command-tabs">{modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>setFocus(m)}>{m}</button>)}</div>}
      <div className="command-lineup">{roles[mode].map(role=>{
        const player=lineup.find(m=>m.player.role===role)?.player;
        return <button key={role} onClick={()=>player?onNewsPlayer(player.id):navigate('market')} className={player?'filled':'vacant'}>
        {player?<PlayerPortrait index={player.portraitIndex}/>:<span className="vacancy-mark" aria-hidden="true">+</span>}<small>{roleNames[role]}</small><strong>{player?.nickname??'Vaga aberta'}</strong></button>;
      })}</div><div className="command-stats"><span>OVR dos titulares <b>{average??'—'}</b></span><span>Entrosamento <b>{chemistry===null?'—':chemistry+'%'}</b></span></div>
      <details className="command-analysis"><summary>Análise do elenco</summary><p>{starters.length} titulares · Moral {morale??'—'} · Força estimada {strength??'—'}</p><ClubDna players={squad} day={career.day} reputation={career.reputation??40} hasAcademy={contracts.some(contract=>!!contract.academy&&modeIds.has(contract.player_id))} contracts={contracts}/>
          {relationships.length?<button className="command-inline" onClick={()=>mapDialog.current?.showModal()}>Mapa de entrosamento ↗</button>:<p>São necessários pelo menos dois titulares para calcular afinidade.</p>}
          <dialog className="pair-dialog" ref={mapDialog} aria-label="Análise do entrosamento">
            <button onClick={()=>mapDialog.current?.close()}>Fechar mapa</button>
            <ChemistryMap players={lineup.map(member=>member.player)} relationships={relationships} onProfile={p=>{mapDialog.current?.close();onNewsPlayer(p.id);}}/>
          </dialog>
        </details></section>
      <div className="command-center"><section className="command-card command-agenda"><div className="command-title"><h2>Próximos acontecimentos</h2><button onClick={()=>navigate('calendar')} aria-label="Ver calendário">↗</button></div>
      {scheduleError&&<p role="alert">{scheduleError}</p>}{!scheduleReady&&!scheduleError&&<p>Consultando a agenda oficial…</p>}
      {scheduleReady&&highlight&&<details className="agenda-indicator" key={highlight.events.map(e=>e.id).join('|')} data-level={highlight.level}>
        <summary><strong>{highlight.level}</strong> · {highlight.events.length} compromissos · {formatCareerDay(highlight.events[0].day).slice(0,5)}
          {highlight.events[0].day!==highlight.events.at(-1)!.day&&' – '+formatCareerDay(highlight.events.at(-1)!.day).slice(0,5)}</summary>
        {highlight.events.map(event=><button key={event.id} onClick={()=>event.fixtureId?onNewsFixture(event.fixtureId):
          navigate(event.link??(event.target==='matches'?'friendly':event.target??'calendar'))}>
          <strong>{event.mode} · {formatCareerDay(event.day).slice(0,5)}</strong> {event.label} →{event.conflict&&<small>{event.conflict}</small>}
        </button>)}
      </details>}
      {preview.map(({edition,fixture})=>{
            const opponentId=fixture.home==='career'?fixture.away:fixture.home;
            const opponent=edition.participants.find(team=>team.id===opponentId);
            const status=fixture.day<career.day?'Partida atrasada':fixture.day===career.day?'Dia de jogo':'Partida futura';
            return <article key={fixture.id} className={preview.length>1?'simultaneous':undefined}>
              <div className="fixture-preview"><div>{emblem}<strong>{career.name}</strong></div>
                <span aria-hidden="true">×</span><div>{opponent?.logo?<img width={64} height={64} style={{objectFit:'contain'}} src={opponent.logo.replace('res://','/')} alt=""/>:<span className="fixture-placeholder">{opponent?.code??'◇'}</span>}
                <strong>{opponent?.name??'Adversário indisponível'}</strong></div>
              </div>
              <p><strong>{status}</strong> · {formatCareerDay(fixture.day)} · {modalityLabel(edition.mode)} · {competitionLabel(edition.name)} · {fixtureStageName(edition,fixture)} · MD{fixture.bestOf}</p>
              {!opponent&&<p role="alert">O participante {opponentId} não está registrado nesta edição.</p>}
              <button className="primary" onClick={()=>onNewsFixture(fixture.id)}>{fixture.day<=career.day?'Disputar partida':'Ver confronto'} →</button>
            </article>;
          })}

      {scheduleReady&&week.map(event=><button key={event.id} className="command-event" onClick={()=>event.target==='fixture'&&event.fixtureId?onNewsFixture(event.fixtureId):navigate(event.link??(event.target==='matches'?'friendly':event.target??'calendar'))}><time>{formatCareerDay(event.day).slice(0,5)}</time><small>{event.day===career.day?'Hoje':event.day===career.day+1?'Amanhã':'Em '+(event.day-career.day)+' dias'}{event.mode&&<> · {modalityLabel(event.mode)}</>}</small><span>{event.label}</span></button>)}
      {scheduleReady&&!highlight&&!preview.length&&!week.length&&<p>Nenhum compromisso confirmado na agenda.</p>}
      <div className="hub-agenda-actions">{advanceNext&&!due.length&&<button className="advance-next" onClick={advanceNext} disabled={busy} title="Até 30 dias por vez">Avançar até o próximo compromisso »</button>}
      {scheduleReady&&!preview.length&&<button className="command-inline" onClick={()=>navigate('friendly')}>Disputar amistoso →</button>}</div></section>
      {attention&&<button className="command-inline" onClick={()=>onNewsPlayer(attention.id)}>Atenção ao elenco · {attention.nickname} disputou {attention.playingTime!.played} de {attention.playingTime!.available} séries →</button>}
      {main?<section className="command-card hub-decisions" aria-label="Decisões pendentes" data-priority={main.priority}>
        <div className="hub-heading"><h2>Decisões pendentes <b>{items.length}</b></h2><span>{main.priority}</span></div>
        <strong>{main.label}</strong>
        <p>{main.reason}</p>
        <div className="hub-next"><time>{deadline(main)}{main.mode&&' · '+main.mode}</time>
          <button className="primary" onClick={()=>openDecision(main)}>{main.action} →</button></div>
        {items.length>1&&<details><summary>Ver mais {items.length-1} {items.length===2?'decisão':'decisões'}</summary>
          {items.slice(1).map(item=><button key={item.id} data-priority={item.priority} onClick={()=>openDecision(item)}>
            <small>{item.priority} · {deadline(item)}{item.mode&&' · '+item.mode}</small>
            <strong>{item.label} →</strong>{item.reason}</button>)}
        </details>}
      </section>:<div className="hub-clear" role="status">{pendingError?'Não foi possível consultar as decisões.':decisions?'✓ Sem decisões pendentes':'Consultando decisões…'}</div>}</div>
      <section className="command-card command-rail"><div className="command-title"><h2>Organização</h2><button onClick={editIdentity} aria-label="Editar identidade">✎</button></div>
      <div className="command-club">{emblem}<div><strong>{career.name}</strong><small>{country} · {modalityLabel(mode)}</small></div></div><dl><div><dt>Saldo disponível</dt><dd>{money(career.balance)}</dd></div><div><dt>Reputação</dt><dd>{career.reputation??'—'}</dd></div><div><dt>{division?'Divisão atual':'Entrada competitiva'}</dt><dd>{division?competitionLabel(division.name):mode!==career.mode?'A definir':leagueName??(career.entry?.kind==='open_circuit'?'Circuito aberto':'A definir')}</dd></div></dl><details className="command-analysis"><summary>Detalhes da organização · {philosophy.name}</summary>
        <button onClick={()=>navigate('legacy')}>Legado da organização →</button>
        <p><strong>Prioridades da diretoria</strong><br/>{philosophy.priorities.join(' · ')}</p>
        {!!talents?.observations&&<button onClick={()=>navigate('ranked:scouting')}>Observações de scouting de hoje ({talents.observations}) →</button>}<p>{country} · {career.code}</p>{goal?.fan&&<p>Expectativa da torcida · {goal.fan}</p>}<button onClick={()=>navigate('finances')}>Consultar finanças →</button></details>
      {goal&&<section className="hub-goal" aria-label="Próximo objetivo">
        <div className="hub-heading"><h2><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v5m-5 0h10"/></svg>Próximo objetivo</h2>
          {modes.length>1&&goal.target!=='finances'&&<small>{mode}</small>}</div>
        <strong>{goal.title}</strong>
        {goal.reason&&<p>{goal.reason}</p>}
        {!!goal.missing?.length&&goal.missing.length<roles[mode].length&&<p>Em aberto · {goal.missing.map(r=>roleNames[r]).join(' · ')}</p>}
        <div className="hub-next">
          {goal.missing?.length?<span className="hub-progress">{roles[mode].length-goal.missing.length}/{roles[mode].length} funções
            <span aria-hidden="true">{roles[mode].map(role=><i key={role} data-ready={!goal.missing?.includes(role)}/>)}</span></span>:goal.detail&&<span>{goal.detail}</span>}
          <button onClick={()=>goal.target==='roster'?showRoster():navigate(goal.target)}>{goal.target==='roster'&&mode!==career.mode?'Consultar elenco':goal.action} →</button>
        </div>
      </section>}</section>
    </div><NewsPanel career={career} players={players} contracts={contracts} catalog={catalog} onPlayer={onNewsPlayer} onFixture={onNewsFixture} onNavigate={followNews??navigate}/>
  </div>;
}
