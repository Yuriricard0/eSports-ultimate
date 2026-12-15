import {roleNames} from './player-labels';
import {useEffect,useState} from 'react';
import type {AcademyCup} from '../game-core/academy-cup';
import {formatCareerDay} from '../game-core/calendar';
import {getAcademyCup,playAcademyCup} from '../persistence/repository';
import {MatchPlayback} from './MatchPlayback';

export function AcademyTournament({careerId,onPlayer}:{careerId:string;onPlayer:(id:number)=>void}){
 const [cup,setCup]=useState<AcademyCup>();
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [watch,setWatch]=useState<number>();
 useEffect(()=>{
   let active=true;
   getAcademyCup(careerId).then(data=>{if(active)setCup(data);}).catch(e=>{if(active)setError(String(e));});
   return ()=>{active=false;};
 },[careerId]);
 const play=async()=>{
   setBusy(true);setError('');
   try{setCup(await playAcademyCup(careerId));setWatch(0);}
   catch(e){setError(String(e));}
   finally{setBusy(false);}
 };
 const final=cup?.matches[2];
 return <section className="panel academy-cup">
   <div className="players-heading"><h2>Copa Academy</h2>{cup&&<strong>Temporada {cup.season} · {formatCareerDay(cup.day)}</strong>}</div>
   {error&&<p role="alert">{error}</p>}
   {cup&&(final?<><h3>Campeão · {final.teams[final.winner].name}</h3>
     <div className="cup-bracket">{cup.matches.map((match,index)=><article key={index}>
       <strong>{index===2?'Final':'Semifinal '+(index+1)}</strong>
       {match.teams.map((team,i)=><p key={team.id} className={match.winner===i?'cup-winner':''}>{team.name}<b>{match.score[i]}</b></p>)}
       <button aria-pressed={watch===index} onClick={()=>setWatch(watch===index?undefined:index)}>{watch===index?'Fechar replay':'Ver partida'}</button>
     </article>)}</div>
     {watch!==undefined&&<MatchPlayback key={watch} maps={[cup.matches[watch]]} label={watch===2?'Final da Copa Academy':'Semifinal da Copa Academy'} onPlayer={onPlayer}/>}
   </>:<>
     <p>Quatro equipes, semifinais e final em um único dia. Você disputa uma edição por temporada e pode jogar com o time principal na mesma data.</p>
     {cup.missing.length>0?<p>Complete a base com um jovem de 16 a 21 anos por função. Faltam {cup.missing.map(role=>roleNames[role]??role).join(', ')}.</p>:
      cup.teams.length<4?<p>Aguardando três adversários com escalação completa.</p>:<>
       <p>Semifinais · <strong>{cup.teams[0]} × {cup.teams[1]}</strong> e {cup.teams[2]} × {cup.teams[3]}</p>
       <button className="primary" disabled={busy} onClick={()=>void play()}>{busy?'Simulando…':'Disputar a copa hoje'}</button>
      </>}
   </>)}
 </section>;
}
