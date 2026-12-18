import {PlayerPartners} from './ChemistryMap';
import {TechnicalTag,TechnicalProfile,DevelopmentReport} from './TechnicalProfile';
import {AthleteMeta} from './MetaHub';
import {metaRules} from '../persistence/repository';
import type {Rulebook} from '../game-core/patches';
import {modalityLabel} from '../game-core/modalities';
import {useEffect,useRef,useState} from 'react';
import {PlayerPortrait} from './PlayerPortrait';
import {PlayerAnalysis} from './PlayerAnalysis';
import {PlayerMorale,Ambition} from './PlayerMorale';
import {RankedHistory} from './RankedWatch';
import type {RankedObservation} from '../game-core/talent-development';
import {attributeLabels,roleNames} from './player-labels';
import {analyzeRoles,playerMarkers} from '../game-core/player-analysis';
import {athleteAge,playerCondition} from '../game-core/development';
import {formatCareerDay} from '../game-core/calendar';
import {perkById,personalityNames,prospect} from '../game-core/traits';
import {styleOf} from '../game-core/team-analysis';
import {playerMilestones,type PlayerMilestone} from '../game-core/player-milestones';
import {affiliation} from '../game-core/career-links';
import {TeamCompetitions,type CareerLinks} from './TeamCompetitions';
import {listPlayerMilestones,listRankedPlayerHistory} from '../persistence/repository';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';

const regions=new Intl.DisplayNames(['pt-BR'],{type:'region'});

export function PlayerProfilePanel({links,player,players,career,contracts,organizations,startFull=false,marketAction,onClose}:{
 links?:CareerLinks;player:Player;players:Player[];career?:Career|null;contracts:Contract[];organizations:Record<string,string>;startFull?:boolean;marketAction?:React.ReactNode;onClose:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [full,setFull]=useState(startFull);
 const rankedLoaded=useRef('');
 const [rankedHistory,setRankedHistory]=useState<RankedObservation[]>([]);
 const day=career?.day??1;
 const careerId=career?.id;
 const [rules,setRules]=useState<Rulebook>();
 useEffect(()=>{
   let active=true;
   if(careerId&&career?.mode===player.mode&&typeof metaRules==='function')metaRules(careerId).then(r=>{if(active)setRules(r);}).catch(()=>{if(active)setRules(undefined);});
   return ()=>{active=false;};
 },[careerId,day,player.mode,career?.mode]);
 useEffect(()=>{
   const key=careerId+':'+player.id+':'+day;
   if(!full||!careerId||rankedLoaded.current===key)return;
   let active=true;
   listRankedPlayerHistory(careerId,player.id).then(rows=>{if(active){rankedLoaded.current=key;setRankedHistory(rows);}}).catch(()=>{if(active)setRankedHistory([]);});
   return()=>{active=false;};
 },[full,careerId,player.id,day]);
 useEffect(()=>{
   const element=dialog.current;
   if(!element)return;
   const opener=document.activeElement;
   element.showModal();
   return ()=>{element.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});};
 },[]);
 const country=/^[A-Z]{2}$/.test(player.country)?regions.of(player.country):'Região não informada';
 const age=athleteAge(player.birthDay,day);
 const mode=player.mode==='MOBA'||player.mode==='FPS'?player.mode:null;
 const club=affiliation(player,contracts,day,links?.catalog,links?.loans);
 const clubId=club.organization;
 const clubName=clubId==='career'?career?.name:clubId?organizations[clubId]:!career&&player.organization?organizations[player.organization]:undefined;
 const situation=player.status==='retired'?'Aposentado':player.status==='ranked'?'Ranked · amador':
   player.onLoan?'Empréstimo':player.organization&&(!player.aiContractEnd||player.aiContractEnd>=day)?'Organização indisponível':'Livre no mercado';
 const externalProspect=player.status==='ranked'&&!contracts.some(row=>row.player_id===player.id);
 const analysis=mode&&!externalProspect?analyzeRoles(player.attributes,mode,player.role):null;
 const markers=playerMarkers(player,age,analysis?.versatility);
 const condition=player.condition?playerCondition(player,day):null;
 const knownPerks=(player.perks??[]).filter(perk=>perk.known).flatMap(instance=>{
   const perk=perkById.get(instance.id);return perk?[perk]:[];
 });
 return <dialog ref={dialog} className={`player-profile-dialog${full?' full-profile':''}`} aria-label={`Perfil de ${player.nickname}`}
   onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}}}
   onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}}>
   <div className="profile-heading"><PlayerPortrait index={player.portraitIndex}/><div><small>{modalityLabel(player.mode)} · {roleNames[player.role]??player.role}</small><h2>{player.nickname}</h2><p>{player.name}</p></div><button autoFocus onClick={onClose}>Fechar perfil</button></div>
   <p>{age} anos · {country}</p>
   <p className="athlete-status"><strong>Overall {Math.round(player.overall)}</strong> · {clubName&&clubId&&links?<button className="relation-link" onClick={()=>links.open({kind:'club',id:clubId,team:club.team,mode:player.mode})}>{clubName} ↗</button>:clubName??situation}{club.academy&&' · Academy'}{club.loan&&' · Empréstimo'}{!externalProspect&&condition&&` · Moral ${Math.round(condition.morale)}`}</p>
   {clubId&&<div className="profile-relations">
     {(club.end||club.salary||club.team)&&<details>
       <summary>{club.loan?'Empréstimo':club.end||club.salary?'Contrato':'Vínculo atual'}{club.end?' até '+formatCareerDay(club.end):''}</summary>
       {!club.end&&!club.salary&&<p>Equipe · {clubName}. Prazo e salário indisponíveis.</p>}
       {!!club.salary&&<p>Salário por período · $ {(club.salary/100).toLocaleString('pt-BR')}</p>}
       {club.manageable&&links?<button className="relation-link" onClick={()=>links.open({kind:'renew',id:player.id})}>Gerenciar contrato ↗</button>:<small>Somente consulta</small>}
     </details>}
     {careerId&&links&&club.team&&<TeamCompetitions careerId={careerId} organization={clubId} team={club.team} mode={player.mode} links={links}/>}
   </div>}
   {marketAction&&<div className="profile-market-action">{marketAction}</div>}
   {!!markers.length&&<div className="player-markers">{markers.map(marker=><details key={marker.label}><summary>{marker.label}</summary><p>{marker.description}</p></details>)}</div>}
   {!full&&!externalProspect&&<><TechnicalTag player={player}/><p><strong>Pontos fortes</strong> · {analysis?.strengths.map(row=>attributeLabels[row.key]??row.key).join(', ')||'Sem destaques registrados'}</p></>}
   <p><strong>Traços conhecidos</strong> · {knownPerks.map(perk=>perk.name).join(', ')||'Nenhum'}</p>
   <button aria-expanded={full} onClick={()=>setFull(!full)}>{full?'Voltar ao perfil rápido':'Ver perfil completo'}</button>
   {full&&player.journey&&<section className="talent-journey">
     <h3>Trajetória do talento</h3>
     <p>{club.academy?'Academy':club.loan?'Empréstimo':clubId?'Com vínculo':situation}{player.journey.bestTier?' · Melhor divisão registrada · '+player.journey.bestTier+'ª':''}</p>
     <div>{([['Entrada na Ranked',player.journey.entered],['Primeiro contrato',player.journey.firstHire],['Estreia em série',player.journey.debut],['Primeira transferência',player.journey.transfer]] as const).map(([label,date])=>
       <span key={label}><small>{label}</small>{date!=null?formatCareerDay(date)+' · '+athleteAge(player.birthDay,date)+' anos':'Sem registro'}</span>)}</div>
   </section>}
   {full&&!externalProspect&&<>
     <Ambition player={player} day={day} contract={contracts.find(c=>c.player_id===player.id)}/>
     <PlayerMorale key={player.id} careerId={careerId} playerId={player.id} day={day} morale={condition?.morale}/>
     <PlayerPartners key={player.id} careerId={careerId} playerId={player.id} day={day}/>
     <TechnicalProfile player={player}/>
     <DevelopmentReport key={player.id} player={player} day={day}/>
   </>}
   {!externalProspect&&rules?.patch.mode===player.mode&&rules&&<AthleteMeta player={player} rules={rules} day={day}/>}
   {full&&externalProspect&&<section><h3>Observações de scouting</h3><RankedHistory history={rankedHistory}/><p>A avaliação técnica individual fica disponível no tryout.</p></section>}
   {full&&!externalProspect&&<div className="full-player-data">
     <p>Potencial estimado {player.estimateLow??'—'}–{player.estimateHigh??'—'} · {prospect(age,player.estimateLow,player.estimateHigh,player.overall)}
       {player.personality?' · '+personalityNames[player.personality]:''}</p>
     <p>Estilo de jogo · {styleOf(player)}{condition&&` · Forma ${Math.round(condition.form)} · Fadiga ${Math.round(condition.fatigue)}`}</p>
     <PlayerAnalysis player={player} players={players} day={day} attributeLabels={attributeLabels} roleNames={roleNames}/>
     {rankedHistory.length>0&&<details><summary>Histórico de scouting na Solo Queue</summary><RankedHistory history={rankedHistory}/></details>}
     {!!knownPerks.length&&<details><summary>Descrição dos traços conhecidos</summary><ul>{knownPerks.map(perk=><li key={perk.id}>{perk.name} · {perk.description}</li>)}</ul></details>}
     <details><summary>Influência dos traços em partidas</summary>
       {player.perkInfluences?.length?<ul>{player.perkInfluences.slice().reverse().map((effect,index)=><li key={`${effect.day}:${effect.perkId}:${index}`}>
         {formatCareerDay(effect.day)}{effect.opponent&&' · contra '+effect.opponent} · {perkById.get(effect.perkId)?.name} · {effect.delta>0?'+':''}{effect.delta.toLocaleString('pt-BR')} {effect.metric==='strength'?'na força individual usada na partida':`${effect.metric==='morale'?'na moral':'na fadiga'} após ${effect.result==='win'?'vitória':'derrota'}`}
       </li>)}</ul>:<p className="muted">Nenhum efeito de traço conhecido registrado em partidas.</p>}
     </details>
     {!!player.perkHistory?.length&&<details><summary>Histórico de traços</summary><ul>{player.perkHistory.map(entry=><li key={entry.day+entry.id+entry.action}>
       {formatCareerDay(entry.day)} · {entry.action==='acquired'?'Ganhou':entry.action==='intensified'?'Intensificou':'Perdeu'} {perkById.get(entry.id)?.name??entry.id}
     </li>)}</ul></details>}
     {!!player.developmentHistory?.length&&<details><summary>Registros recentes de Overall</summary><ul>{player.developmentHistory.slice(-6).reverse().map(point=><li key={point.day}>{formatCareerDay(point.day)} · {point.role?roleNames[point.role]??point.role:'Função não registrada'} · {point.overall.toLocaleString('pt-BR')}</li>)}</ul></details>}
     <PlayerTimeline player={player} careerId={career?.id} day={day}/>
   </div>}
 </dialog>;
}

function PlayerTimeline({player,careerId,day}:{player:Player;careerId?:string;day:number}){
 const [open,setOpen]=useState(false),[events,setEvents]=useState<PlayerMilestone[]|null>(null);
 const [error,setError]=useState(''),[visible,setVisible]=useState(20);
 useEffect(()=>{
   if(!careerId||!open||events!==null)return;
   let active=true;
   setError('');
   void listPlayerMilestones(careerId,player.id).then(rows=>{if(active)setEvents(rows);}).catch(reason=>{if(active)setError(String(reason));});
   return ()=>{active=false;};
 },[careerId,player.id,open,events]);
 const timeline=open?playerMilestones(player,events??[],day):[];
 return <details onToggle={event=>setOpen(event.currentTarget.open)}><summary>Linha do tempo do atleta</summary>{open&&<p className="muted">Marcos preservados nos registros desta carreira. Períodos anteriores podem ter lacunas.</p>}
   {error&&<p role="alert">{error}</p>}
   {open&&careerId&&events===null&&!error&&<p role="status">Consultando histórico…</p>}
   {open&&!timeline.length&&(!careerId||events!==null)&&<p>Nenhum acontecimento registrado para este atleta.</p>}
   {!!timeline.length&&<ol className="career-timeline">{timeline.slice(0,visible).map(entry=><li key={entry.id??`${entry.day}:${entry.kind}:${entry.text}`}>
     <time>{formatCareerDay(entry.day)}</time> · <strong>{entry.kind}</strong> · {entry.text}
   </li>)}</ol>}
   {visible<timeline.length&&<button onClick={()=>setVisible(visible+20)}>Ver acontecimentos anteriores</button>}
 </details>;
}
