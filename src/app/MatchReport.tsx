import {modalityLabel} from '../game-core/modalities';
import {formatCareerDay} from '../game-core/calendar';
import type {MatchTeam,MatchResult} from '../game-core/matches';
import {Emblem} from './IdentityEditor';
import {Jersey} from './UniformEditor';
import {roleNames} from './player-labels';
import {MatchDebrief,RoleEvidence} from './MatchTactical';

export function TeamBadge({team}:{team:MatchTeam}){
 return <div className="match-team-badge">{team.identity?<Emblem identity={team.identity} code={team.code}/>:
   team.logo?<img src={team.logo.replace('res://','/')} alt={'Escudo de '+team.name}/>:<span className="team-monogram">{team.code}</span>}
   <strong>{team.name}</strong>{team.uniform&&<Jersey uniform={team.uniform} identity={team.identity} code={team.code}/>}</div>;
}

export function MatchResultView({result,onPlayer}:{result:MatchResult;onPlayer?:(id:number)=>void}){
 const mvp=result.stats.find(stat=>stat.playerId===result.mvp);
 return <section className="panel" aria-label="Resultado da partida">
   <h2>Resultado · {modalityLabel(result.mode)} · {formatCareerDay(result.day)}</h2>
   <div className="match-scoreboard"><TeamBadge team={result.teams[0]}/><strong>{result.score[0]} × {result.score[1]}</strong><TeamBadge team={result.teams[1]}/></div>
   <p role="status"><strong>{result.teams[result.winner].name} venceu.</strong> · Duração aproximada {result.durationMinutes.toLocaleString('pt-BR')} min{mvp?' · MVP '+mvp.nickname:''}</p>
   {result.mode==='MOBA'&&result.kills&&<p>Abates das equipes: {result.kills[0]} × {result.kills[1]}</p>}
   <MatchDebrief result={result}/>
   {!!result.phases?.length&&<div className="player-table"><table><thead><tr><th>Fase</th><th>Ouro registrado</th><th>Experiência</th><th>Visão</th><th>Objetivos</th><th>Pressão de mapa</th></tr></thead><tbody>
     {result.phases.map(phase=><tr key={phase.phase}><th scope="row">{phase.phase}</th>{[phase.gold,phase.experience,phase.vision,phase.objectives,phase.pressure].map((value,index)=><td key={index}>{value.join(' × ')}</td>)}</tr>)}
   </tbody></table></div>}
   <div className="match-statistics">{result.teams.map((team,index)=><div className="player-table" key={team.id}>
     <h3>{team.name}</h3><table><thead><tr><th>Jogador</th><th>Abates</th><th>Mortes</th><th>Assist.</th>{result.mode==='FPS'&&<th>Rounds vencidos</th>}{result.strategies&&<><th>Ações da função</th><th>Nota</th></>}</tr></thead>
       <tbody>{result.stats.filter(stat=>stat.team===index).map(stat=><tr key={stat.playerId}><th scope="row">{onPlayer?<button onClick={()=>onPlayer(stat.playerId)}>{stat.nickname}</button>:stat.nickname}{stat.playerId===result.mvp?' · MVP':''}<small>{roleNames[stat.role]}</small></th><td>{stat.kills}</td><td>{stat.deaths}</td><td>{stat.assists}</td>{result.mode==='FPS'&&<td>{stat.roundsWon}</td>}{result.strategies&&<><td>{stat.contribution}</td><td>{stat.rating?.toLocaleString('pt-BR')}</td></>}</tr>)}</tbody>
     </table>
   </div>)}</div>
   <p className="muted">MVP · atleta destaque do jogo. Assist. · assistências registradas.</p>
   <RoleEvidence result={result}/>
   {result.strategies&&<details><summary>Comparar notas por função</summary><ul>{result.stats.filter(stat=>stat.team===0).map(home=>{
     const away=result.stats.find(stat=>stat.team===1&&stat.role===home.role);
     return <li key={home.playerId}>{roleNames[home.role]} · {home.nickname} ({home.rating?.toLocaleString('pt-BR')}) × {away?.nickname} ({away?.rating?.toLocaleString('pt-BR')})</li>;
   })}</ul></details>}
   <h3>Acontecimentos principais</h3><ol className="career-timeline">{result.events.map((event,index)=><li key={index}>
     {result.mode==='FPS'?'Round '+event.at:event.at+' min'} · {event.text} <span className="muted">{event.score[0]}–{event.score[1]}{result.mode==='MOBA'?' abates':''}</span>
   </li>)}</ol>
 </section>;
}
