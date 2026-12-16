import {activityNames,type Activity} from './training-week.ts';
import {competitionLabel,isMode} from './modalities.ts';
import type {Mode} from './attributes.ts';
import type {Career} from './career.ts';
import {fixtureStageName,isScheduledFixture,type Season} from './competitions.ts';
import type {StoredMatch} from './match-store.ts';
import type {Contract} from './recruitment.ts';
import {nextAnniversary} from './calendar.ts';
import {nextSeasonStart} from './competition-store.ts';
import {registrationDeadline} from './competition-registration.ts';

export type AgendaEvent={id:string;day:number;mode:Mode|null;label:string;own:boolean;target:'fixture'|'matches'|'roster'|'training'|'competitions'|'academy'|'ranked:scouting'|'market:pending'|'finances'|null;fixtureId?:string;status?:'confirmed'|'forecast'};

export function careerAgenda(career:Pick<Career,'name'|'mode'|'day'|'foundedDay'>,seasons:Season[],matches:StoredMatch[],contracts:Contract[],names:Map<number,string>,playerModes=new Map<number,string>()){
 const entries:AgendaEvent[]=(seasons[0]?.editions??[]).flatMap(edition=>{
   const teams=new Map(edition.participants.map(team=>[team.id,team.name]));
   return edition.fixtures.filter(isScheduledFixture).map(game=>{
     const own=game.home==='career'||game.away==='career';
     const teamName=(id:string)=>id==='career'?career.name:teams.get(id)??id;
     return {id:`official:${game.id}`,day:game.day,mode:edition.mode,own,target:own?'fixture':null,fixtureId:game.id,
       label:`${competitionLabel(edition.name)} · ${teamName(game.home)} × ${teamName(game.away)} · ${fixtureStageName(edition,game)} · MD${game.bestOf}`} satisfies AgendaEvent;
   });
 });
 for(const edition of seasons[0]?.editions??[]){
   const window=edition.entryWindow;
   if(!window?.eligible||window.closes<career.day||edition.participants.some(team=>team.id==='career'))continue;
   if(window.opens>=career.day)entries.push({id:edition.id+':entry-open',day:window.opens,mode:edition.mode,own:true,target:'competitions',label:'Abertura das inscrições · '+competitionLabel(edition.name)});
   entries.push({id:edition.id+':entry-close',day:window.closes,mode:edition.mode,own:true,target:'competitions',label:'Último dia de inscrição · '+competitionLabel(edition.name)});
 }
 for(const match of matches)if(!match.result)entries.push({id:`friendly:${match.id}`,day:match.day,mode:match.mode,own:true,target:'matches',label:'Amistoso preparado'});
 for(const contract of contracts)if(contract.salary>0&&contract.end_day>=career.day){
   const known=playerModes.get(contract.player_id);
   entries.push({id:`contract:${contract.player_id}`,day:contract.end_day,mode:isMode(known)?known:null,own:true,target:'roster',label:`Fim do contrato · ${names.get(contract.player_id)??'Atleta '+contract.player_id}`});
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
   if(!event.champion){
     add(event.id+':start',event.startDay,event.mode,'Início · '+competitionLabel(event.name),own,pending?'forecast':'confirmed');
     add(event.id+':end',event.endDay,event.mode,'Fase final · '+competitionLabel(event.name),own,event.fixtures.some(g=>g.phase==='final'&&g.day===event.endDay)?'confirmed':'forecast');
     if(own){
       add(event.id+':prep',Math.max(season.startDay,event.startDay-7),event.mode,'Início da preparação · '+competitionLabel(event.name),true,'forecast');
       if(season.rosterRegistration)add(event.id+':roster',registrationDeadline(event),event.mode,'Prazo de inscrição do elenco · '+competitionLabel(event.name),true,'confirmed');
     }
     const splits=new Set(event.fixtures.flatMap(game=>game.split&&game.split>1?[game.split]:[]));
     for(const split of splits){
       const day=Math.min(...event.fixtures.filter(game=>game.split===split).map(game=>game.day));
       add(event.id+':split:'+split,day,event.mode,'Início da etapa '+split+' · '+competitionLabel(event.name),own,'confirmed');
     }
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
   events.push({id:'offer:'+offer.id,day:offer.expires_day,mode:athleteMode(offer.player_id),own:true,target:'market:pending',
     label:(offer.state==='counter'?'Último dia da contraproposta':'Último dia da proposta aceita')+' · '+name});
 }
 for(const row of talents?.trials??[]){
   events.push({id:'trial:'+row.player_id,day:row.end_day,mode:athleteMode(row.player_id),own:true,target:'academy',label:'Avaliação de '+(athletes.get(row.player_id)?.nickname??'atleta em teste')});
 }
 return [...events,...competitionCalendar(career,seasons[0])].sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id));
}
