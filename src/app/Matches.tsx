import {metaRules} from '../persistence/repository';
import type {Rulebook} from '../game-core/patches';
import {competitionLabel,modalityLabel} from '../game-core/modalities';
import {isScheduledFixture,type Season} from '../game-core/competitions';
import {championshipFromResults} from '../game-core/competition-history';
import {competitionLineup,registrationDeadline,rivalCompetitionLineup} from '../game-core/competition-registration';
import {useEffect,useMemo,useState} from 'react';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';
import type {WorldCatalog} from '../game-core/world';
import type {Mode} from '../game-core/attributes';
import {roles} from '../game-core/attributes';
import {loanPlayers,type Loan} from '../game-core/loans';

import {careerLineup,rivalLineup,type MatchResult,type MatchTeam} from '../game-core/matches';
import type {StoredMatch} from '../game-core/match-store';
import {defaultIdentity} from '../game-core/identity';
import {formatCareerDay} from '../game-core/calendar';
import {cancelMatch,listLoans,listMatches,playMatch,prepareFriendly,previewFriendly} from '../persistence/repository';
import {PlayerPortrait} from './PlayerPortrait';
import {roleNames} from './Players';
import {listCompetitions,playCompetitiveFixture,type CompetitionState} from '../persistence/repository';
import {type Strategy} from '../game-core/match-tactics';
import {MatchPreparation} from './MatchTactical';
import {MatchPlayback} from './MatchPlayback';
import {TeamBadge} from './MatchReport';
import {TitleCelebration} from './TrophyRoom';

export function Matches(props:Parameters<typeof FriendlyMatches>[0]&{fixtureId?:string;onCompetitions:()=>void}){
 const [loans,setLoans]=useState<Loan[]>([]);
 useEffect(()=>{
   let active=true;
   listLoans(props.career.id).then(rows=>{if(active)setLoans(rows);}).catch(()=>{if(active)setLoans([]);});
   return()=>{active=false;};
 },[props.career]);
 const sport={...props,players:loanPlayers(props.players,loans,props.career.day)};
 return props.fixtureId?<CompetitiveMatch {...sport} fixtureId={props.fixtureId}/>:<FriendlyMatches {...sport}/>;
}

function useRules(career:Career,fixtureId?:string){
 const [rules,setRules]=useState<Rulebook>();
 useEffect(()=>{
   let active=true;
   if(typeof metaRules==='function')metaRules(career.id,fixtureId).then(value=>{if(active)setRules(value);}).catch(()=>{if(active)setRules(undefined);});
   return ()=>{active=false;};
 },[career.id,career.day,fixtureId]);
 return rules;
}
function FriendlyMatches({career,players,contracts,catalog,onUpdated,onRoster,onTraining,onPlayer}:{
 career:Career;players:Player[];contracts:Contract[];catalog:WorldCatalog;onUpdated:(career:Career)=>Promise<void>;onRoster:()=>void;onTraining:()=>void;onPlayer:(id:number)=>void;
}){
 const rules=useRules(career),[ban,setBan]=useState('');
 const [rows,setRows]=useState<StoredMatch[]>([]),[loaded,setLoaded]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [search,setSearch]=useState(''),[opponentId,setOpponent]=useState('');
 const [strategy,setStrategy]=useState<Strategy>('balanced'),[mapId,setMapId]=useState('');
 useEffect(()=>{
   let active=true;
   listMatches(career.id).then(entries=>{if(active){setRows(entries);setLoaded(true);}}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career]);
 const mode=career.mode as Mode;
 const options=useMemo(()=>{
   const byTeam=new Map<string,Set<string>>();
   for(const player of players){if(!player.team||player.mode!==mode||player.status)continue;
     if(!byTeam.has(player.team))byTeam.set(player.team,new Set());byTeam.get(player.team)!.add(player.role);
   }
   const leagues=new Map(catalog.leagues.map(l=>[l.id,l.discipline]));
   return catalog.teams.filter(team=>leagues.get(team.league)===mode&&roles[mode].every(role=>byTeam.get(team.id)?.has(role)))
     .sort((a,b)=>a.name.localeCompare(b.name));
 },[catalog,players,mode]);
 const pending=rows.find(row=>!row.result);
 const [played,setPlayed]=useState<MatchResult>();
 const selected=catalog.teams.find(team=>team.id===(pending?.opponent_team_id??opponentId));
 const org=catalog.organizations.find(org=>org.id===selected?.organization);
 const home=careerLineup(players,contracts),away=selected?rivalLineup(players,selected.id,mode,career.day):[];
 const validHome=home.length===5&&roles[mode].every(role=>home.some(slot=>slot.role===role));
 const [availability,setAvailability]=useState<{career:Career;opponent:string;message:string;rows:StoredMatch[]}|null>(null);
 useEffect(()=>{
   if(!opponentId||!validHome||pending||!loaded)return;
   let active=true;
   const finish=(message:string)=>{if(active)setAvailability({career,opponent:opponentId,message,rows});};
   previewFriendly(career.id,opponentId).then(()=>finish('')).catch(reason=>finish(reason instanceof Error?reason.message:String(reason)));
   return()=>{active=false;};
 },[career,opponentId,validHome,pending,loaded,rows]);
 const checked=availability?.career===career&&availability.opponent===opponentId&&availability.rows===rows?availability:null;
 const badges:MatchTeam[]=[{id:'career:'+career.id,name:career.name,code:career.code,logo:'',identity:career.identity??{...defaultIdentity,primary:career.color,symbol:career.symbol}},
   {id:selected?.id??'',name:selected?.name??'Adversário',code:org?.code??'—',logo:org?.logo??''}];
 const perform=async(action:()=>Promise<void>)=>{
   if(busy)return;setBusy(true);setError('');
   try{await action();}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{try{setRows(await listMatches(career.id));}catch(reason){setError(String(reason));}setBusy(false);}
 };
 if(played)return <MatchPlayback firstWatch maps={[played]} label="Amistoso" onTraining={onTraining} onRoster={onRoster} onPlayer={onPlayer}/>;
 return <>
   <div className="players-heading"><h1>Pré-jogo · Amistoso</h1><span>{modalityLabel(mode)} · {formatCareerDay(career.day)}</span></div>
   <p className="muted">Amistosos com os elencos da carreira. Moral, forma e fadiga são atualizadas; o resultado fica salvo no histórico.</p>
   {error&&<p role="alert">{error}</p>}{!loaded&&!error&&<p role="status">Carregando partidas…</p>}
   {!pending&&<form className="panel" onSubmit={e=>{e.preventDefault();void perform(async()=>{
     await prepareFriendly(career.id,opponentId);
   });}}>
     <h2>Preparar amistoso</h2>
     <div className="world-filters"><label>Buscar equipe<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome da equipe…"/></label>
       <label>Adversário<select required value={opponentId} disabled={busy} onChange={e=>setOpponent(e.target.value)}>
         <option value="">Selecione uma equipe</option>{options.filter(team=>team.name.toLowerCase().includes(search.trim().toLowerCase())||team.id===opponentId)
           .map(team=><option value={team.id} key={team.id}>{team.name}</option>)}
       </select></label>
     </div>
     {!validHome&&<p role="status">Complete as cinco funções com titulares do elenco principal para disputar uma partida. <button type="button" onClick={onRoster}>Abrir elenco →</button></p>}
     {opponentId&&validHome&&<p role="status">{checked?(checked.message||'Adversário e escalações disponíveis para o amistoso.'):'Verificando disponibilidade…'}</p>}
     <button className="primary" disabled={busy||!loaded||!opponentId||!validHome||!checked||!!checked.message}>Preparar partida</button>
   </form>}
   {(pending||selected)&&<section className="panel" aria-label="Preparação da partida">
     <div className="match-scoreboard"><TeamBadge team={badges[0]}/><strong>×</strong><TeamBadge team={badges[1]}/></div>
     <div className="match-lineups">{[home,away].map((lineup,index)=><div key={index}><h3>{badges[index].name}</h3>
       {lineup.map(slot=><div className="match-lineup-player" key={slot.player.id}><PlayerPortrait index={slot.player.portraitIndex}/><span>{slot.player.nickname}<small>{roleNames[slot.role]} · OVR {Math.round(slot.player.overall)}</small></span></div>)}
     </div>)}</div>
     {pending&&<>
       <MatchPreparation rules={rules} ban={ban} onBan={setBan} mode={mode} opponent={pending.opponent_team_id} lineup={away} ownLineup={home} asOfDay={career.day} matches={rows.flatMap(row=>row.result?[row.result]:[])}
         strategy={strategy} onStrategy={setStrategy} mapId={mapId} onMap={setMapId}/>
       <p>Amistoso no dia atual · {mode==='FPS'?'13 rounds para vencer; em 12–12, prorrogação até 16.':'Partida de '+modalityLabel(mode)+'.'}</p>
       <button className="primary" disabled={busy||!validHome||away.length!==5} onClick={()=>void perform(async()=>{
         const completed=await playMatch(career.id,pending.id,strategy,mapId||undefined,ban);setPlayed(completed.result);await onUpdated(completed.career);
       })}>{busy?'Simulando…':'Iniciar transmissão'}</button>
       <button disabled={busy} onClick={()=>void perform(async()=>{await cancelMatch(career.id,pending.id);})}>Cancelar amistoso</button>
       {!validHome&&<p role="alert">A escalação mudou. Complete os cinco titulares no elenco antes de simular.</p>}
     </>}
   </section>}
 </>;
}

function CompetitiveMatch({career,players,contracts,fixtureId,onUpdated,onCompetitions,onRoster,onTraining,onPlayer}:{
 career:Career;players:Player[];contracts:Contract[];fixtureId:string;onUpdated:(career:Career)=>Promise<void>;onCompetitions:()=>void;onRoster:()=>void;onTraining:()=>void;onPlayer:(id:number)=>void;
}){
 const [state,setState]=useState<CompetitionState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[firstWatch,setFirstWatch]=useState(false);
 const [strategy,setStrategy]=useState<Strategy>('balanced');
 const rules=useRules(career,fixtureId),[ban,setBan]=useState(''),[veto,setVeto]=useState('');
 const [confirmForfeit,setConfirmForfeit]=useState(false);
 const [celebrated,setCelebrated]=useState<Season>();
 useEffect(()=>{let active=true;listCompetitions(career.id).then(data=>{if(active)setState(data);}).catch(reason=>{if(active)setError(String(reason));});return()=>{active=false;};},[career,fixtureId]);
 const edition=state?.seasons.flatMap(s=>s.editions).find(e=>e.fixtures.some(g=>g.id===fixtureId));
 const game=edition?.fixtures.find(g=>g.id===fixtureId);
 const teams=game&&edition?[game.home,game.away].flatMap(id=>edition.participants.filter(p=>p.id===id)):[];
 const fixtureMode=edition?.mode??career.mode as Mode;
 const registration=edition?competitionLineup(edition,players,contracts,career.day):undefined;
 const lineups=teams.map(team=>team.id==='career'?(registration?.lineup??[]):
   rivalCompetitionLineup(edition!,players,team.id,career.day));
 const valid=teams.length===2&&registration?.valid;
 const own=game&&(game.home==='career'||game.away==='career');
 const opponent=teams.findIndex(team=>team.id!=='career');
 const submit=async(forfeit=false)=>{
   setBusy(true);setError('');
   try{
     const completed=await playCompetitiveFixture(career.id,fixtureId,strategy,forfeit,ban,veto);
     const winner=completed.season.editions.find(event=>event.id===edition?.id);
     if(winner?.champion==='career'&&winner.key!==completed.season.pyramid?.playIn&&edition?.champion!=='career')setCelebrated(completed.season);
     setFirstWatch(!forfeit);
     setState(old=>old&&({...old,seasons:old.seasons.map(season=>season.number===completed.season.number?completed.season:season)}));
     await onUpdated(completed.career);
   }
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
 };
 const winningEdition=celebrated?.editions.find(event=>event.id===edition?.id);
 const title=winningEdition&&(winningEdition.championship??championshipFromResults(winningEdition));
 if(game?.result?.maps?.length&&edition)return <MatchPlayback key={fixtureId} firstWatch={firstWatch} maps={game.result.maps}
   label={competitionLabel(edition.name)+' · MD'+game.bestOf} onRoster={onRoster} onTraining={onTraining} onPlayer={onPlayer}>
   <div className="match-scoreboard">{teams[0]&&<TeamBadge team={teams[0]}/>}<strong>{game.result.score.join(' × ')}</strong>{teams[1]&&<TeamBadge team={teams[1]}/>}</div>
   {celebrated&&winningEdition&&title&&<TitleCelebration title={title} edition={winningEdition} season={celebrated} close={()=>setCelebrated(undefined)}/>}
 </MatchPlayback>;
 return <>
   <div className="players-heading"><h1>{game?.result?'Súmula do confronto':'Pré-jogo · Confronto de campeonato'}</h1><button onClick={onCompetitions}>← Competições</button></div>

   {error&&<p role="alert">{error}</p>}{!state&&!error&&<p role="status">Carregando confronto…</p>}
   {state&&!game&&<p>Confronto não encontrado.</p>}
   {game&&teams.length!==2&&<p role="alert">Confronto inválido: faltam participantes na edição.</p>}
   {game&&edition&&teams.length===2&&<section className="panel">
     <h2>{competitionLabel(edition.name)} · MD{game.bestOf}</h2><p>{formatCareerDay(game.day)} · {edition.prestige} · {edition.region}</p>
     <div className="match-scoreboard"><TeamBadge team={teams[0]}/><strong>{game.result?game.result.score.join(' × '):'×'}</strong><TeamBadge team={teams[1]}/></div>
     {game.result?<>
       <p><strong>{teams.find(team=>team.id===game.result!.winner)?.name} venceu a série.</strong> {game.result.administrative?'Resultado administrativo por falta de escalação elegível.':'O histórico preserva o placar desta série. Os detalhes por jogo estão indisponíveis.'}</p>
     </>:!isScheduledFixture(game)?<p>Confronto indisponível para disputa.</p>:<>
       <div className="match-lineups">{lineups.map((lineup,index)=><div key={index}><h3>{teams[index].name}</h3>{lineup.map(slot=><div className="match-lineup-player" key={slot.player.id}><PlayerPortrait index={slot.player.portraitIndex}/><span>{slot.player.nickname}<small>{roleNames[slot.role]} · OVR {Math.round(slot.player.overall)}</small></span></div>)}</div>)}</div>
       {career.day<game.day&&<p>Avance o calendário até {formatCareerDay(game.day)} para disputar esta série.</p>}
       {own&&registration&&state?.seasons.find(season=>season.number===edition.season)?.rosterRegistration&&<details open={!registration.valid}>
         <summary>Inscrição de elenco · prazo {formatCareerDay(registrationDeadline(edition))}</summary>
         <p>{edition.registration?'Lista fechada.':'Lista aberta até o prazo.'} Titulares atuais são mantidos. Trocas são feitas no elenco.</p>
         <p>Reservas elegíveis · {registration.reserve.map(player=>player.nickname+' ('+roleNames[player.role]+')').join(', ')||'Nenhuma'}</p>
         {!!registration.unavailable.length&&<ul>{registration.unavailable.map(({player,reason})=><li key={player.id}>{player.nickname} · {reason}</li>)}</ul>}
         {!!registration.missingRoles.length&&<p>Funções sem titular elegível · {registration.missingRoles.map(role=>roleNames[role]).join(', ')}.</p>}
         {registration.overImport&&<p>Limite de importados excedido.</p>}
       </details>}
       {own&&!valid&&<p role="alert">Complete as cinco funções titulares do elenco principal. <button onClick={onRoster}>Abrir elenco →</button></p>}
       {own&&opponent>=0&&lineups[opponent].length<5&&<p role="status">Adversário com escalação incompleta. A elegibilidade será conferida ao iniciar a série.</p>}
       {own&&opponent>=0&&lineups[opponent].length===5&&<MatchPreparation rules={edition.rules??rules} ban={ban} onBan={setBan} veto={veto} onVeto={game.bestOf<5?setVeto:undefined} mode={fixtureMode} opponent={teams[opponent].id} lineup={lineups[opponent]} ownLineup={lineups[1-opponent]} asOfDay={career.day}
         matches={state?.seasons.flatMap(season=>season.editions.filter(row=>row.mode===fixtureMode).flatMap(row=>row.fixtures.flatMap(fixture=>fixture.result?.maps??[])))??[]}
         strategy={strategy} onStrategy={setStrategy}/>}
       {own?<button className="primary" disabled={busy||career.day<game.day||!valid||!registration?.valid} onClick={()=>void submit()}>{busy?'Simulando série…':'Iniciar transmissão · MD'+game.bestOf}</button>:<p>Confronto da IA: simulação automática na data agendada.</p>}
       {own&&edition.registration&&!registration?.valid&&career.day>=game.day&&
         (confirmForfeit?<p>Esta série será registrada como derrota administrativa. <button disabled={busy} onClick={()=>void submit(true)}>Confirmar derrota</button> <button onClick={()=>setConfirmForfeit(false)}>Cancelar</button></p>:
           <button disabled={busy} onClick={()=>setConfirmForfeit(true)}>Registrar derrota por falta de elenco</button>)}
     </>}
   </section>}
 </>;
}
