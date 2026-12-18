import {athleteAge,playerCondition} from './development.ts';
import {contractParticipation,expectationDelta,type contractFixtures,type SquadRole} from './contract-expectations.ts';
import {withPersonalObjective,type PersonalObjective} from './player-identity.ts';
import {recordMorale} from './player-morale.ts';
import type {Player} from './recruitment.ts';
import type {Competition,SeriesResult} from './competitions.ts';
import type {Loan} from './loans.ts';

export type Experience={series:number;international:number;titles:number;world:number};
export type AmbitionChange={day:number;from:PersonalObjective;to:PersonalObjective;why:keyof typeof motives};
export const motives={
 first:'Ainda busca a primeira série oficial.',training:'A formação e o progresso técnico ganharam prioridade.',
 regular:'Já recebeu oportunidades e busca continuidade no elenco principal.',lost:'A participação ficou abaixo da expectativa.',
 repeated:'A falta de espaço persistiu em avaliações consecutivas.',contract:'A situação contratual aumentou a importância da estabilidade.',
 loyalty:'O vínculo prolongado reforçou a preferência pela continuidade.',veteran:'A experiência acumulada e a fase da carreira mudaram as prioridades.',
 winner:'A conquista regional abriu uma nova meta competitiva.',abroad:'A experiência internacional elevou a ambição competitiva.',
 champion:'O título internacional trouxe a motivação de manter o destaque.',team:'A participação regular abriu espaço para objetivos coletivos.',
 move:'A mudança de clube abriu um novo ciclo profissional.',prestige:'A reputação da organização e a experiência competitiva favorecem um desafio internacional.'
};
export type PlayingTime={start:number;promise:number;role:SquadRole;day:number;played:number;available:number;
 state:'waiting'|'content'|'concern'|'serious'|'return'|'accepted';misses:number;from:number;lastPlayed?:number;academy:boolean};
export type Context={start:number;end:number;starter:boolean;academy:boolean;role?:SquadRole;promise:number;reputation?:number};
export const expectations={star:'Titular indispensável',starter:'Titular regular',rotation:'Rotação',reserve:'Reserva',prospect:'Promessa em desenvolvimento'};
export const satisfaction={waiting:'Aguardando oportunidades',content:'Satisfeito',concern:'Participação abaixo do esperado',
 serious:'Falta de espaço persistente',return:'Recuperando espaço',accepted:'Papel de reserva aceito'};

// Called once per completed official series. Only players who actually appeared earn experience.
export function recordSeries(players:Player[],edition:Competition,series:SeriesResult){
 const participants=new Set(series.administrative?[]:series.maps.flatMap(m=>m.stats.map(s=>s.playerId)));
 const winners=new Set<number>();
 if(edition.champion&&!edition.key?.startsWith("permanencia-"))for(const f of edition.fixtures){
   if(!f.result||f.result.administrative)continue;
   for(const map of f.result.maps)for(const stat of map.stats)
     if(map.teams[stat.team].id===edition.champion)winners.add(stat.playerId);
 }
 const abroad=edition.prestige==='Major'||edition.prestige==='Internacional';
 return players.map(p=>{
   const played=participants.has(p.id),won=winners.has(p.id);
   if(!played&&!won)return p;
   const m=p.milestones;
   return {...p,...(played&&p.journey&&!p.journey.debut?{journey:{...p.journey,debut:series.completedDay}}:{}),milestones:{series:(m?.series??0)+Number(played),international:(m?.international??0)+Number(played&&abroad),
     titles:(m?.titles??0)+Number(won),world:(m?.world??0)+Number(won&&abroad)}};
 });
}

function progress(p:Player,day:number){
 const first=p.developmentHistory?.find(h=>h.day>=day-365&&h.day<=day-90&&h.mode===p.mode&&h.role===p.role);
 return first?p.overall-first.overall:0;
}
export function expectedRole(p:Player,day:number,c:Context):SquadRole{
 if(c.academy)return 'prospect';
 const age=athleteAge(p.birthDay,day);
 const wasStarter=p.playingTime?.start===c.start&&p.playingTime.role==='starter'&&p.playingTime.lastPlayed;
 const base=c.role??(c.starter||wasStarter?'starter':age<=20?'prospect':'reserve');
 if((base==='reserve'||base==='prospect')&&day-c.promise>=168&&progress(p,day)>=2&&
   (p.milestones?.series??0)>=4&&(p.personality==='ambitious'||c.starter||p.personalObjective==='starting'))return 'rotation';
 if(base==='rotation'&&c.starter&&day-c.promise>=168&&p.personality==='ambitious'&&(p.milestones?.series??0)>=20)return 'starter';
 return base;
}

export function reviewTime(p:Player,day:number,c:Context,fixtures:ReturnType<typeof contractFixtures>,loans:readonly Loan[]=[]):Player{
 const old=p.playingTime;
 const prev=old?.start===c.start&&old.promise===c.promise&&old.academy===c.academy?old:undefined;
 if(prev&&prev.day>=day)return p;
 const role=expectedRole(p,day,c);
 // A window closes before today's games. Carry a small sample forward, never score it twice.
 const from=Math.max(p.mainSquadSince??1,c.start,c.promise+1,day-84,prev?.state==='waiting'?prev.from:prev?.day??day-28);
 const recent=fixtures.filter(f=>f.day<day&&f.day>=from&&f.mode===p.mode&&f.appearances.size>0);
 const usage=c.academy?{played:0,available:0}:contractParticipation(recent,p.id,p.mode,from,loans);
 const {played,available}=usage;
 const fresh=!prev||contractParticipation(recent,p.id,p.mode,prev.day,loans).available>0;
 const lastPlayed=recent.reduce((last,f)=>f.mode===p.mode&&f.day>=from&&f.appearances.has(p.id)?Math.max(last,f.day):last,prev?.lastPlayed??0);
 const time:PlayingTime={start:c.start,promise:c.promise,role,day,from,played,available,academy:c.academy,
   lastPlayed:lastPlayed||undefined,state:'waiting',misses:prev?.misses??0};
 if(c.academy||available<4||!fresh)return {...p,playingTime:time};
 let change=expectationDelta(role,usage,false,p.personalObjective);
 if(role==='reserve'&&!played)time.state='accepted';
 else if(change<0){
   const patient=p.personality==='adaptable'||p.personalObjective==='stay'||role==='prospect';
   if(patient||!time.misses)change=-1;
   time.misses++;
   time.state=time.misses>=(patient?3:2)&&played/available<.4?'serious':'concern';
 }else{
   time.state=time.misses?'return':'content';
   time.misses=0;
 }
 const updated={...p,playingTime:time};
 if(!change)return updated;
 const condition=playerCondition(p,day);
 const morale=Math.min(100,Math.max(0,condition.morale+change));
 return recordMorale({...updated,condition:{...condition,morale,day}},condition.morale,
   {day,kind:'role',ref:'role:'+c.start+':'+day,played,available});
}

export function reviewAmbition(player:Player,day:number,c?:Context):Player{
 if(player.status==='retired')return player;
 const p=withPersonalObjective(player,day),current=p.personalObjective!;
 const age=athleteAge(p.birthDay,day),m=p.milestones,t=c?p.playingTime:undefined;
 const previous=p.ambitionHistory?.at(-1);
 const choose=(to:PersonalObjective,why:AmbitionChange['why'],milestone=false):Player=>{
   if(to===current||previous&&(previous.day>=day||(!milestone&&day-previous.day<112)))return p;
   return {...p,personalObjective:to,ambitionHistory:[...(p.ambitionHistory??[]),{day,from:current,to,why}].slice(-8)};
 };
 if(p.status==='ranked'&&!c&&!m?.series)return choose('opportunity','first');
 if(t?.state==='serious')return p.personality==='ambitious'&&t.misses>=3?choose('challenge','repeated'):choose('recover','lost');
 if(t?.state==='concern'&&t.role!=='prospect'&&t.lastPlayed&&t.misses>=2)return choose('recover','lost');
 if(c&&c.end-day<=90&&(p.personality==='methodical'||age>=27))return choose('stability','contract');
 if(c&&day-c.start>=730&&p.personality==='methodical')return choose('stay','loyalty');
 if(age>=31&&(m?.series??0)>=30&&p.personality!=='ambitious')return choose('finish','veteran');
 if(m?.world)return choose('legacy','champion',current==='world');
 if(m?.international&&(m.titles||p.personality==='ambitious'))return choose('world','abroad',current==='international');
 if(m?.titles&&!m.international)return choose('international','winner',current==='titles');
 if(!c&&p.aiTransferredOn&&day-p.aiTransferredOn<112)return choose(p.personality==='methodical'?'stability':'starting','move');
 if(!c&&!p.organization&&!p.team){
   if(m?.series||p.history?.length)return choose('stability','contract');
   return age<=21?choose('opportunity','first'):p;
 }
 if(c?.academy||age<=21&&!m?.series&&c&&!c.starter&&current!=='recover'&&current!=='challenge')return choose('potential','training');
 if(t?.state==='return'||t?.state==='content'&&t.played/t.available>=.7){
   if((c?.reputation??0)>=70&&m&&m.series>=12&&!m.international&&p.personality==='ambitious')return choose('international','prestige');
   return choose('titles','team');
 }
 if(c&&day-c.start<112&&(current==='challenge'||current==='recover')&&(!previous||previous.day<c.start))return choose('starting','move');
 if(c&&!c.starter&&m?.series&&p.personality!=='methodical'&&t?.role!=='reserve'&&current!=='recover'&&current!=='challenge')return choose('starting','regular');
 if(m?.series&&['opportunity','potential','recognition','starting'].includes(current))return choose(m.series>=8?'titles':'starting',m.series>=8?'team':'regular');
 return p;
}
