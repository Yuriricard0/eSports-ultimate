import type {Career} from './career.ts';
import type {CalendarResult} from './calendar.ts';
import type {InboxDecision} from './news-communications.ts';
import {pendingUserFixtures,type Season} from './competitions.ts';
import {registrationWindows} from './competition-registration.ts';
import {nextSeasonStart} from './competition-store.ts';
import {competitionLabel} from './modalities.ts';

export type Commitment=InboxDecision&{notify?:boolean};
export type AdvanceReport=CalendarResult&{stops:Commitment[];next?:Commitment;cancelled:boolean};
export type Progress={from:number;day:number;limit:number;next?:Commitment};
export const advanceLimit=30;

export function sportingDeadlines(season:Season|undefined,day:number):Commitment[]{
 if(!season)return [];
 const events:Commitment[]=pendingUserFixtures(season).map(({fixture,edition})=>{
   const rival=edition.participants.find(t=>t.id===(fixture.home==='career'?fixture.away:fixture.home));
   return {id:'fixture:'+fixture.id,fixtureId:fixture.id,label:competitionLabel(edition.name)+' · '+(rival?.name??'Confronto oficial')+' · MD'+fixture.bestOf,
     deadline:fixture.day,target:'calendar'};
 });
 for(const window of registrationWindows(season))if(!window.registered&&window.closes>=day)
   events.push({id:'roster:'+window.id,deadline:window.closes,label:'Inscrever elenco · '+competitionLabel(window.name),target:'competition:'+season.number+':'+window.id});
 for(const e of season.editions){
   const w=e.entryWindow;
   if(w?.eligible&&w.opens>day&&!e.participants.some(p=>p.id==='career'))
     events.push({id:'opening:'+e.id,label:'Abertura de inscrições · '+competitionLabel(e.name),deadline:w.opens,target:'competition:'+season.number+':'+e.id});
 }
 if(season.editions.length&&season.editions.every(e=>e.champion)){
   const transition=nextSeasonStart(season,season.endDay+1);
   if(transition>=day)events.push({id:'season:'+season.number,label:'Transição de temporada',deadline:transition,target:'competitions'});
 }
 return events;
}

type Step=(id:string,day:number,days:number)=>Promise<{career:Career;report:CalendarResult}>;
type Check=(id:string,day:number)=>Promise<Commitment[]>;

// Each call uses the normal one-day transaction. A stop never aborts a write in progress.
export async function runAdvance(start:Career,limit:number,step:Step,check:Check,cancel:()=>boolean,
 onProgress:(progress:Progress)=>void,onSaved?:(career:Career,report:AdvanceReport)=>void){
 if(!Number.isInteger(limit)||limit<1||limit>advanceLimit)throw Error('Avance de 1 a 30 dias por vez.');
 let career=start,paid=0,expired=0,outstanding=0;
 const snapshot=(stops:Commitment[],cancelled:boolean,next?:Commitment):AdvanceReport=>({
   day:career.day,balance:career.balance,advancedDays:career.day-start.day,requestedDays:limit,
   paid,expired,outstanding,stops,next,cancelled,blockedFixtureId:stops.find(s=>s.fixtureId)?.fixtureId,
 });
 let pending=await check(start.id,start.day);
 const known=new Set(pending.filter(p=>p.notify).map(p=>p.id));
 for(;;){
   const elapsed=career.day-start.day;
   const stops=pending.filter(p=>p.deadline<=career.day||p.notify&&!known.has(p.id));
   const next=pending.find(p=>p.deadline>career.day&&!stops.includes(p));
   const cancelled=cancel();
   if(stops.length||cancelled||elapsed>=limit)return {career,report:snapshot(stops,cancelled,next)};
   onProgress({from:start.day,day:career.day,limit,next});
   const saved=await step(start.id,career.day,1);
   career=saved.career;
   paid+=saved.report.paid;expired+=saved.report.expired;outstanding=saved.report.outstanding;
   onSaved?.(career,snapshot([],true));
   pending=await check(start.id,career.day);
 }
}
