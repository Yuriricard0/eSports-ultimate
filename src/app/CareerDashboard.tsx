import {competitionLabel,modalityLabel} from '../game-core/modalities';
import {useEffect,useState,type ReactNode} from 'react';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';
import {roles} from '../game-core/attributes';
import {money,roleNames} from './Players';
import {PlayerPortrait} from './PlayerPortrait';
import {formatCareerDay} from '../game-core/calendar';
import {playerCondition,teamChemistry} from '../game-core/development';
import {affinity,estimatedStrength} from '../game-core/team-analysis';
import type {WorldCatalog} from '../game-core/world';
import {NewsPanel} from './News';
import {ClubDna} from './ClubDna';
import {ChemistryMap} from './ChemistryMap';
import {fixtureStageName,nextUserFixture,pendingUserFixtures,type Season} from '../game-core/competitions';
import type {StoredMatch} from '../game-core/match-store';
import {activityNames} from '../game-core/training-week';
import {getDashboardTalentAgenda,getTrainingAgenda,type TrainingAgendaItem} from '../persistence/repository';
import {careerAgenda} from '../game-core/career-agenda';
import {listCompetitions,listFinances,listMatches,listNegotiations} from '../persistence/repository';

export function CareerDashboard({career,country,players,contracts,emblem,navigate,advance,busy,leagueName,search,editIdentity,catalog,onNewsPlayer,onNewsFixture}:{
  career:Career;country:string;players:Player[];contracts:Contract[];
  emblem:ReactNode;navigate:(screen:string)=>void;
  advance:()=>void;busy:boolean;search?:ReactNode;editIdentity?:()=>void;
  leagueName?:string;
  catalog?:WorldCatalog|null;onNewsPlayer:(id:number)=>void;onNewsFixture:(id:string)=>void;
}) {
  const [focus,setFocus]=useState('');
  const [training,setTraining]=useState<TrainingAgendaItem[]>([]);
  const [talents,setTalents]=useState<Awaited<ReturnType<typeof getDashboardTalentAgenda>>|null>(null);
  const [pending,setPending]=useState<{careerId:string;day:number;match:boolean;market:number;sponsors:number}|null>(null);
  const [schedule,setSchedule]=useState<{careerId:string;seasons:Season[];matches:StoredMatch[]}|null>(null);
  const [scheduleError,setScheduleError]=useState('');
  useEffect(()=>{
    let active=true;
    void Promise.resolve().then(()=>getDashboardTalentAgenda(career.id)).then(rows=>{if(active)setTalents(rows);}).catch(()=>{if(active)setTalents(null);});
    void Promise.resolve().then(()=>getTrainingAgenda(career.id)).then(rows=>{if(active)setTraining(rows);}).catch(()=>{if(active)setTraining([]);});
    setScheduleError('');
    const competitionsRequest=listCompetitions(career.id,'latest');
    void Promise.all([competitionsRequest,listMatches(career.id,'pending').catch(()=>[])]).then(([state,matches])=>{
      if(active)setSchedule({careerId:career.id,seasons:state.seasons,matches});
    }).catch(()=>{if(active){setSchedule(null);setScheduleError('Não foi possível consultar a agenda oficial.');}});
    void Promise.all([competitionsRequest,listNegotiations(career.id),listFinances(career.id)]).then(([competitions,negotiations,finances])=>{
      if(!active)return;
      const day=career.day;
      const match=nextUserFixture(competitions.seasons[0]);
      const occupied=finances.sponsors.filter(s=>s.state==='accepted'&&s.accepted_day+s.duration-1>=day).length;
      setPending({careerId:career.id,day,match:!!match&&match.day<=day,
        market:negotiations.filter(n=>(n.state==='accepted'||n.state==='counter')&&n.expires_day>=day).length,
        sponsors:occupied>=2?0:finances.sponsors.filter(s=>s.state==='pending'&&s.expires_day>=day&&s.min_reputation<=finances.reputation).length});
    }).catch(()=>{if(active)setPending(null);});
    return ()=>{active=false;};
  },[career]);
  const scheduleReady=schedule?.careerId===career.id;
  const official=pendingUserFixtures(scheduleReady?schedule?.seasons[0]:undefined);
  const due=official.filter(({fixture})=>fixture.day<=career.day);
  const preview=due.length?due:official.slice(0,1);
  const decisions=pending?.careerId===career.id&&pending.day===career.day?pending:null;
  const count=decisions?Number(decisions.match)+decisions.market+decisions.sponsors:0;
  const events=careerAgenda(career,schedule?.careerId===career.id?schedule.seasons:[],schedule?.careerId===career.id?schedule.matches:[],contracts,
    new Map(players.map(player=>[player.id,player.nickname]))).filter(event=>event.own&&event.target!=='fixture');
  const week=[...events,...training.map(row=>({id:'training:'+row.mode+row.day,day:row.day,mode:row.mode,label:activityNames[row.kind],target:'training'})),
    ...(talents?.trials??[]).map(row=>({id:'trial:'+row.player_id,day:row.end_day,mode:career.mode,label:'Avaliação de '+(players.find(p=>p.id===row.player_id)?.nickname??'atleta em teste'),target:'academy'})),
    ...(talents?.observations?[{id:'scouting',day:career.day,mode:null,label:'Scouting · '+talents.observations+' observações registradas',target:'ranked:scouting'}]:[]),
    ...(decisions?.market?[{id:'market',day:career.day,mode:null,label:'Propostas para revisar · '+decisions.market,target:'market:negotiations'}]:[])]
    .filter(event=>event.day>=career.day&&event.day<career.day+7).sort((a,b)=>a.day-b.day).slice(0,5);
  const signedIds=new Set(contracts.map(c=>c.player_id));
  const modes=[...new Set([career.mode,...players.filter(p=>signedIds.has(p.id)).map(p=>p.mode),...official.map(g=>g.edition.mode)])];
  const mode=focus||career.mode;
  const modeIds=new Set(players.filter(p=>p.mode===mode).map(p=>p.id));
  const mainContracts=contracts.filter(contract=>!contract.academy&&modeIds.has(contract.player_id));
  const starters=mainContracts.filter(contract=>contract.starter);
  const playerIndex=new Map(players.map(player=>[player.id,player]));
  const lineup=starters.flatMap(contract=>{
    const player=playerIndex.get(contract.player_id);
    return player?[{player,startDay:Math.max(1,contract.start_day)}]:[];
  });
  const chemistry=teamChemistry(lineup,career.day);
  const squad=mainContracts.flatMap(contract=>{const player=playerIndex.get(contract.player_id);return player?[player]:[];});
  const morale=squad.length?Math.round(squad.reduce((sum,player)=>sum+playerCondition(player,career.day).morale,0)/squad.length):null;
  const strength=estimatedStrength(squad,lineup.map(member=>member.player));
  const relationships=lineup.flatMap((a,index)=>lineup.slice(index+1).map(b=>{
    const days=Math.max(0,career.day-Math.max(a.startDay,b.startDay));
    return {left:a.player,right:b.player,days,score:affinity(a.player,b.player,days)};
  })).sort((a,b)=>b.score-a.score);
  const date=formatCareerDay(career.day);
  const average=lineup.length?Math.round(lineup.reduce((sum,member)=>sum+member.player.overall,0)/lineup.length):null;
  const season=scheduleReady?schedule.seasons[0]:undefined;
  const division=season?.editions.find(e=>e.mode===mode&&(e.key===season.pyramid?.elite||e.key===season.pyramid?.access)&&e.participants.some(t=>t.id==='career'));
  return <div className="career-dashboard command">
    <div className="command-bar"><div className="command-wordmark" aria-label="Ultimate eSports Manager"><b>UEM</b><span>Ultimate<br/>eSports Manager</span></div>
      <nav aria-label="Navegação da carreira">{[['dashboard','Início'],['roster','Elenco'],['market','Mercado'],['ranked','Solo Queue'],['academy','Academy'],['training','Treinamento'],['organizations','Organizações'],['competitions','Competições'],['calendar','Calendário']].map(([id,label])=><button key={id} aria-current={id==='dashboard'?'page':undefined} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      <div className="command-utilities">{search}<time>{date}</time><button className="primary" disabled={busy||due.length>0} onClick={advance}>{busy?'Avançando…':'Avançar dia →'}</button></div></div>
    <div className="command-hero"><div><h1>Central da carreira</h1><p>Sua organização. Seu legado.</p></div><div className="command-team">{emblem}<strong>{career.name}</strong></div></div>
    <div className="command-shortcuts"><nav aria-label="Atalhos de gestão">{[['matches','Partidas'],['leagues','Ligas e circuitos'],['ranked:scouting','Scouting'],['market:negotiations','Negociações'],['finances','Finanças'],['shop','Loja'],['news','Notícias'],['news:messages','Mensagens'],['uniforms','Uniformes'],['trophies','Sala de Troféus']].map(([id,label])=><button key={id} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      <details className="command-more"><summary>Mais</summary><div>{[['settings','Configurações'],['diagnostics','Diagnóstico da carreira'],['menu','Menu principal']].map(([id,label])=><button key={id} onClick={()=>navigate(id)}>{label}</button>)}</div></details></div>
    <div className="command-grid">
      <section className="command-card command-roster"><div className="command-title"><h2>Meu elenco <em> / {mode}</em></h2><button onClick={()=>navigate('roster')} aria-label="Ver meu elenco">↗</button></div>
      {modes.length>1&&<div className="command-tabs">{modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>setFocus(m)}>{m}</button>)}</div>}
      <div className="command-lineup">{roles[mode==='FPS'?'FPS':'MOBA'].map(role=>{
        const player=lineup.find(m=>m.player.role===role)?.player;
        return <button key={role} onClick={()=>player?onNewsPlayer(player.id):navigate('market')} className={player?'filled':'vacant'}>
        {player?<PlayerPortrait index={player.portraitIndex}/>:<span className="vacancy-mark" aria-hidden="true">+</span>}<small>{roleNames[role]}</small><strong>{player?.nickname??'Vaga aberta'}</strong></button>;
      })}</div><div className="command-stats"><span>OVR dos titulares <b>{average??'—'}</b></span><span>Entrosamento <b>{chemistry===null?'—':chemistry+'%'}</b></span></div>
      <details className="command-analysis"><summary>Análise do elenco</summary><p>{starters.length} titulares · Moral {morale??'—'} · Força estimada {strength??'—'}</p><ClubDna players={squad} day={career.day} reputation={career.reputation??40} hasAcademy={contracts.some(contract=>!!contract.academy)} contracts={contracts}/>
          <details><summary>Como o entrosamento é calculado</summary>
            <p>A média das afinidades entre pares de titulares forma o entrosamento. Cada par considera o tempo de vínculo em comum, atributos sociais, estilos e funções complementares. Mudanças na escalação mudam os pares usados na média.</p>
            {relationships.length?<ChemistryMap players={lineup.map(member=>member.player)} relationships={relationships}/>:<p>São necessários pelo menos dois titulares para calcular afinidade.</p>}
          </details>
        </details></section>
      <section className="command-card command-agenda"><div className="command-title"><h2>Agenda da semana</h2><button onClick={()=>navigate('calendar')} aria-label="Ver calendário">↗</button></div>
      {scheduleError&&<p role="alert">{scheduleError}</p>}{!scheduleReady&&!scheduleError&&<p>Consultando a agenda oficial…</p>}
      {preview.map(({edition,fixture})=>{
            const opponentId=fixture.home==='career'?fixture.away:fixture.home;
            const opponent=edition.participants.find(team=>team.id===opponentId);
            const status=fixture.day<career.day?'Partida atrasada':fixture.day===career.day?'Dia de jogo':'Partida futura';
            return <article key={fixture.id}>
              <div className="fixture-preview"><div>{emblem}<strong>{career.name}</strong></div>
                <span aria-hidden="true">×</span><div>{opponent?.logo?<img width={64} height={64} style={{objectFit:'contain'}} src={opponent.logo.replace('res://','/')} alt=""/>:<span className="fixture-placeholder">{opponent?.code??'◇'}</span>}
                <strong>{opponent?.name??'Adversário indisponível'}</strong></div>
              </div>
              <p><strong>{status}</strong> · {formatCareerDay(fixture.day)} · {modalityLabel(edition.mode)} · {competitionLabel(edition.name)} · {fixtureStageName(edition,fixture)} · MD{fixture.bestOf}</p>
              {!opponent&&<p role="alert">O participante {opponentId} não está registrado nesta edição.</p>}
              <button className="primary" onClick={()=>onNewsFixture(fixture.id)}>{fixture.day<=career.day?'Disputar partida':'Ver confronto'} →</button>
            </article>;
          })}

      {week.map(event=><button key={event.id} className="command-event" onClick={()=>navigate(event.target??'calendar')}><time>{formatCareerDay(event.day).slice(0,5)}</time><small>{event.mode??'Geral'}</small><span>{event.label}</span></button>)}
      {scheduleReady&&!preview.length&&!week.length&&<p>Nenhum compromisso nos próximos sete dias.</p>}
      {scheduleReady&&!preview.length&&<button className="command-inline" onClick={()=>navigate('matches')}>Disputar amistoso →</button>}</section>
      <div className="command-rail"><section className="command-card"><div className="command-title"><h2>Organização</h2><button onClick={editIdentity} aria-label="Editar identidade">✎</button></div>
      <div className="command-club">{emblem}<div><strong>{career.name}</strong><small>{country} · {modalityLabel(mode)}</small></div></div><dl><div><dt>Saldo disponível</dt><dd>{money(career.balance)}</dd></div><div><dt>Reputação</dt><dd>{career.reputation??'—'}</dd></div><div><dt>{division?'Divisão atual':'Entrada competitiva'}</dt><dd>{division?competitionLabel(division.name):leagueName??(career.entry?.kind==='open_circuit'?'Circuito aberto':'A definir')}</dd></div></dl></section>
      <section className="command-card"><h2>Seu próximo passo</h2>{!!count&&decisions&&<details className="career-decisions"><summary>{count} {count===1?'decisão pendente':'decisões pendentes'}</summary>
      {decisions.match&&<button onClick={()=>{if(due[0])onNewsFixture(due[0].fixture.id);else navigate('competitions');}}>Confronto oficial disponível</button>}
      {!!decisions.market&&<button onClick={()=>navigate('market')}>Negociações ({decisions.market})</button>}
      {!!decisions.sponsors&&<button onClick={()=>navigate('finances')}>Propostas de patrocínio ({decisions.sponsors})</button>}
    </details>}

      {due.length?<button onClick={()=>onNewsFixture(due[0].fixture.id)}>Abrir confronto oficial →</button>:decisions?.market?<button onClick={()=>navigate('market')}>Revisar propostas →</button>:starters.length<5?<button onClick={()=>navigate('market')}>Buscar reforços →</button>:<button onClick={()=>navigate('training')}>Planejar treinamento →</button>}</section></div>
    </div><NewsPanel career={career} players={players} contracts={contracts} catalog={catalog} onPlayer={onNewsPlayer} onFixture={onNewsFixture} onNavigate={navigate}/>
  </div>;
}
