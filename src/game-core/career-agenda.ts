import {activityNames,type Activity} from './training-week.ts';
import {competitionLabel,isMode} from './modalities.ts';
import type {Mode} from './attributes.ts';
import type {Career} from './career.ts';
import {fixtureStageName,isScheduledFixture,optionalEventConflicts,optionalEventDays,type Season} from './competitions.ts';
import type {StoredMatch} from './match-store.ts';
import type {Contract} from './recruitment.ts';
import {nextAnniversary} from './calendar.ts';
import {nextSeasonStart} from './competition-store.ts';
import {registrationDeadline} from './competition-registration.ts';

export type AgendaEvent={id:string;day:number;mode:Mode|null;label:string;own:boolean;target:'fixture'|'matches'|'roster'|'training'|'competitions'|'academy'|'ranked:scouting'|'market:pending'|'finances'|null;fixtureId?:string;link?:string;deadline?:boolean;conflict?:string;status?:'confirmed'|'forecast'};

export function careerAgenda(career:Pick<Career,'name'|'mode'|'day'|'foundedDay'>,seasons:Season[],matches:StoredMatch[],contracts:Contract[],names:Map<number,string>,playerModes=new Map<number,string>()){
 const entries:AgendaEvent[]=(seasons[0]?.editions??[]).flatMap(edition=>{
   const teams=new Map(edition.participants.map(team=>[team.id,team.name]));
   return edition.fixtures.filter(isScheduledFixture).map(game=>{
     const own=game.home==='career'||game.away==='career';
     const teamName=(id:string)=>id==='career'?career.name:teams.get(id)??id;
     return {id:`official:${game.id}`,day:game.day,mode:edition.mode,own,target:own?'fixture':null,fixtureId:game.id,link:'competition-agenda:'+seasons[0].number+':'+edition.id,
       label:`${competitionLabel(edition.name)} · ${teamName(game.home)} × ${teamName(game.away)} · ${fixtureStageName(edition,game)} · MD${game.bestOf}`} satisfies AgendaEvent;
   });
 });
 for(const edition of seasons[0]?.editions??[]){
   const window=edition.entryWindow;
   if(edition.champion||!window?.eligible||window.closes<career.day||edition.participants.some(team=>team.id==='career'))continue;
   if(window.opens>=career.day)entries.push({id:edition.id+':entry-open',link:'competition-entry:'+seasons[0].number+':'+edition.id,day:window.opens,mode:edition.mode,own:true,target:'competitions',label:'Abertura das inscrições · '+competitionLabel(edition.name)});
   entries.push({id:edition.id+':entry-close',day:window.closes,deadline:true,link:'competition-entry:'+seasons[0].number+':'+edition.id,mode:edition.mode,own:true,target:'competitions',label:'Último dia de inscrição · '+competitionLabel(edition.name)});
 }
 for(const match of matches)if(!match.result)entries.push({id:`friendly:${match.id}`,day:match.day,mode:match.mode,own:true,target:'matches',label:'Amistoso preparado'});
 for(const contract of contracts)if(contract.salary>0&&contract.end_day>=career.day){
   const known=playerModes.get(contract.player_id);
   entries.push({id:`contract:${contract.player_id}`,day:contract.end_day,deadline:true,link:'roster:renew:'+contract.player_id,mode:isMode(known)?known:null,own:true,target:'roster',label:`Fim do contrato · ${names.get(contract.player_id)??'Atleta '+contract.player_id}`});
 }
 const anniversary=nextAnniversary(career.foundedDay,career.day)?.day;
 if(anniversary!==undefined)entries.push({id:`anniversary:${anniversary}`,day:anniversary,mode:null,own:true,target:null,label:`Aniversário de ${career.name}`});
 return entries.sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id));
}

export function competitionCalendar(career:Pick<Career,'day'>,season:Season|undefined):AgendaEvent[]{
 if(!season)return [];
 const events:AgendaEvent[]=[];
 const add=(id:string,day:number,mode:Mode|null,label:string,own:boolean,status:NonNullable<AgendaEvent['status']>)=>{
   if(day>=career.day)events.push({id,day,mode,label,own,status,target:'competitions'});
 };
 add('season-open:'+season.number,season.startDay,null,'Abertura da temporada '+season.year,true,'confirmed');
 const transition=nextSeasonStart(season,Math.max(career.day,season.endDay+1));
 add('season-next:'+season.number,transition,null,'Transição para a próxima temporada',true,'forecast');
 for(const event of season.editions){
   const own=event.participants.some(team=>team.id==='career');
   const pending=event.qualifierSource&&!event.fixtures.length||event.internationalSources&&!event.participants.length;
   const offset=events.length;
   if(!event.champion){
     add(event.id+':start',event.startDay,event.mode,'Início · '+competitionLabel(event.name),own,pending?'forecast':'confirmed');
     add(event.id+':end',event.endDay,event.mode,'Fase final · '+competitionLabel(event.name),own,event.fixtures.some(g=>g.phase==='final'&&g.day===event.endDay)?'confirmed':'forecast');
     if(own){
       add(event.id+':prep',Math.max(season.startDay,event.startDay-7),event.mode,'Início da preparação · '+competitionLabel(event.name),true,'forecast');
       if(season.rosterRegistration&&!event.registration)add(event.id+':roster',registrationDeadline(event),event.mode,'Prazo de inscrição do elenco · '+competitionLabel(event.name),true,'confirmed');
     }
     const splits=new Set(event.fixtures.flatMap(game=>game.split&&game.split>1?[game.split]:[]));
     for(const split of splits){
       const day=Math.min(...event.fixtures.filter(game=>game.split===split).map(game=>game.day));
       add(event.id+':split:'+split,day,event.mode,'Início da etapa '+split+' · '+competitionLabel(event.name),own,'confirmed');
     }
   }
   for(let i=offset;i<events.length;i++){
     const entry=events[i];
     entry.deadline=entry.id===event.id+':roster';
     entry.link=(entry.deadline?'competition-rules:':'competition:')+season.number+':'+event.id;
   }
   if(season.pyramid?.playIn!==event.key)
     add(event.id+':projected',transition+(event.startDay-season.startDay),event.mode,'Próxima temporada · '+competitionLabel(event.name),own,'forecast');
 }
 return events;
}

type SponsorOffer={state:string;accepted_day:number;duration:number;expires_day:number;min_reputation:number};
export function availableSponsors<T extends SponsorOffer>(sponsors:T[],day:number,reputation:number){
 const occupied=sponsors.filter(s=>s.state==='accepted'&&s.accepted_day+s.duration-1>=day);
 if(occupied.length>=2)return [];
 return sponsors.filter(s=>s.state==='pending'&&s.expires_day>=day&&s.min_reputation<=reputation);
}
export function sponsorDeadline(sponsors:SponsorOffer[],day:number,reputation:number){
 const pending=availableSponsors(sponsors,day,reputation);
 if(!pending.length)return;
 const deadline=Math.min(...pending.map(s=>s.expires_day));
 return {deadline,count:pending.filter(s=>s.expires_day===deadline).length,total:pending.length};
}

export type TalentAgenda={fanGoal?:{season:number;expectation:import('./news-social.ts').FanExpectation};sponsorship?:ReturnType<typeof sponsorDeadline>;trials:{player_id:number;end_day:number}[];observations:number;
 offers?:{id:string;player_id:number;expires_day:number;state:'accepted'|'counter'}[]};
export function organizationSchedule(career:Career,seasons:Season[],matches:StoredMatch[],contracts:Contract[],
 players:{id:number;nickname:string;mode:string}[],training:{mode:Mode;day:number;kind:Activity}[],
 talents?:TalentAgenda|null):AgendaEvent[]{
 const athletes=new Map(players.map(p=>[p.id,p]));
 const events=careerAgenda(career,seasons,matches,contracts,new Map(players.map(p=>[p.id,p.nickname])),new Map(players.map(p=>[p.id,p.mode])));
 const athleteMode=(id:number)=>{const mode=athletes.get(id)?.mode;return mode==='FPS'||mode==='MOBA'?mode:null;};
 for(const row of training)events.push({id:'training:'+row.mode+':'+row.day,day:row.day,mode:row.mode,label:activityNames[row.kind]+' · Planejado',own:true,target:'training'});
 if(talents?.sponsorship){
   const {deadline,count}=talents.sponsorship;
   events.push({id:'sponsorship:'+deadline,day:deadline,mode:null,own:true,target:'finances',
     label:count===1?'Vence uma proposta de patrocínio':'Vencem '+count+' propostas de patrocínio'});
 }
 for(const offer of talents?.offers??[]){
   if(offer.expires_day<career.day)continue;
   const name=athletes.get(offer.player_id)?.nickname??'atleta';
   events.push({id:'offer:'+offer.id,day:offer.expires_day,deadline:true,link:'market:offer:'+offer.id,mode:athleteMode(offer.player_id),own:true,target:'market:pending',
     label:(offer.state==='counter'?'Último dia da contraproposta':'Último dia da proposta aceita')+' · '+name});
 }
 for(const row of talents?.trials??[]){
   events.push({id:'trial:'+row.player_id,day:row.end_day,deadline:true,mode:athleteMode(row.player_id),own:true,target:'academy',label:'Avaliação de '+(athletes.get(row.player_id)?.nickname??'atleta em teste')});
 }
 const season=seasons[0];
 events.push(...competitionCalendar(career,season));
 const byId=new Map(events.map(event=>[event.id,event]));
 for(const edition of season?.editions??[]){
   const entry=byId.get(edition.id+':entry-close');
   if(entry){
     const clashes=optionalEventConflicts(season,edition);
     if(clashes.length)entry.conflict='Inscrição incompatível com '+clashes.map(e=>competitionLabel(e.name)).join(', ')+'.';
     else if(training.some(t=>t.mode===edition.mode&&optionalEventDays(edition).includes(t.day)))
       entry.conflict='Há treino da mesma modalidade em uma data do torneio.';
   }
 }
 return events.sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id));
}

export type AgendaGroup={events:AgendaEvent[];level?:'Coincidência de agenda'|'Atenção necessária'|'Conflito real'};
const planningDays=2;

// Only dated commitments count. A season milestone is not a second match.
export function agendaHighlights(rows:AgendaEvent[],today:number):AgendaGroup[]{
 const dates=new Map<number,AgendaEvent[]>();
 const seen=new Set<string>();
 for(const event of rows){
   if(!event.own||!event.mode||event.status==='forecast'||seen.has(event.id))continue;
   if(event.day<today&&!event.fixtureId)continue;
   if(!event.fixtureId&&!event.deadline&&event.target!=='matches'&&event.target!=='training')continue;
   seen.add(event.id);
   const group=dates.get(event.day)??[];
   group.push(event);
   dates.set(event.day,group);
 }
 const days=[...dates.keys()].sort((a,b)=>a-b);
 const result:AgendaGroup[]=[];
 const mixed=(events:AgendaEvent[])=>events.some(e=>e.mode!==events[0].mode);
 const used=new Set<number>();
 for(const day of days){
   if(used.has(day))continue;
   const events=[...dates.get(day)!];
   if(!mixed(events)){
     // Prioritize exact dates over nearby deadlines and never join unrelated games.
     for(let delta=1;delta<=planningDays;delta++){
       const other=dates.get(day+delta);
       if(!other||used.has(day+delta)||mixed(other)||other[0].mode===events[0].mode)continue;
       if(![...events,...other].some(e=>e.deadline))continue;
       events.push(...other);
       used.add(day+delta);
       break;
     }
   }
   if(!mixed(events))continue;
   result.push({events,level:events.some(e=>e.conflict)?'Conflito real':
     events.some(e=>e.deadline)?'Atenção necessária':'Coincidência de agenda'});
 }
 return result;
}

export function agendaPages(rows:AgendaEvent[],today:number){
 const groups=agendaHighlights(rows,today);
 const byEvent=new Map(groups.flatMap(group=>group.events.map(e=>[e.id,group] as const)));
 const pages:AgendaGroup[][]=[[]];
 const seen=new Set<string>();
 let size=0;
 for(const event of rows){
   if(seen.has(event.id))continue;
   const group=byEvent.get(event.id)??{events:[event]};
   if(size&&size+group.events.length>12){pages.push([]);size=0;}
   pages[pages.length-1].push(group);
   for(const row of group.events)seen.add(row.id);
   size+=group.events.length;
 }
 return pages;
}
