import {fixtureStageName,isScheduledFixture,type Fixture,type Season} from './competitions.ts';
import {competitionLabel} from './modalities.ts';
import type {NewsItem} from './news.ts';

export const interviewAnswers={
 humble:'O mérito é de todo o elenco. Ainda temos muito a aprender.',
 confident:'Confiamos na preparação e nas decisões que trouxeram a equipe até aqui.',
 diplomatic:'Vamos avaliar o momento com calma e manter o foco no trabalho.',
 ambitious:'Queremos usar este momento para elevar o nível da organização.',
} as const;
export type InterviewTone=keyof typeof interviewAnswers|'ignore'|'delegate';
export const delegatedInterviewAnswer='A organização agradece o interesse. A equipe segue concentrada na preparação e vai falar sobre os próximos passos no momento adequado.';
export type Interview={id:string;question:string;day:number;mode?:string;fixtureId?:string;playerId?:number;competitionId?:string;season?:number};
export type InboxDecision={id:string;label:string;deadline:number;target:string;playerId?:number;fixtureId?:string};
export type Inbox={interviews:Interview[];decisions:InboxDecision[]};
export type NewsDigest={income:number;expenses:number;expiredOffers?:{id:string;player_id:number;expires_day:number}[];stories:NewsItem[];decisions:InboxDecision[]};

export function interviewCandidates(day:number,seasons:Season[],stories:NewsItem[],handled:Set<string>):Interview[]{
 const candidates:Interview[]=[];
 const recentResults=new Map<string,Fixture[]>();
 for(const season of seasons)for(const edition of season.editions)for(const fixture of edition.fixtures){
   if(fixture.home!=='career'&&fixture.away!=='career')continue;
   if(fixture.result?.administrative)continue;
   if(fixture.result&&fixture.result.completedDay<=day){
     const results=recentResults.get(edition.mode)??[];
     results.push(fixture);
     recentResults.set(edition.mode,results);
   }
   if(!['quarterfinal','semifinal','final'].includes(fixture.phase))continue;
   const upcoming=isScheduledFixture(fixture)&&fixture.day>=day&&fixture.day<=day+3;
   const finished=fixture.phase==='final'&&!!fixture.result&&fixture.result.completedDay<=day&&fixture.result.completedDay>=day-7;
   if(!upcoming&&!finished)continue;
   const opponent=edition.participants?.find(team=>team.id===(fixture.home==='career'?fixture.away:fixture.home));
   const event=competitionLabel(edition.name);
   const stage=fixtureStageName(edition,fixture);
   candidates.push({id:(upcoming?'before:':'after:')+fixture.id,day:fixture.result?.completedDay??fixture.day,mode:edition.mode,fixtureId:fixture.id,
     competitionId:edition.id,season:season.number,
     question:upcoming?`${event} · ${stage}. O que espera do confronto${opponent?' contra '+opponent.name:''}?`:
       edition.champion==='career'&&fixture.result?.winner==='career'?`O que o título em ${event} representa para a organização?`:
       `${event} · ${stage}. Como avalia o desempenho do elenco${opponent?' contra '+opponent.name:''}?`});
 }
 for(const story of stories){
   if(story.organizationId!=='career'||story.day<day-7||story.day>day||
     (story.channel&&story.channel!=='public')||(story.kind&&story.kind!=='confirmed'))continue;
   if(story.origin==='contract'&&(story.relevance??0)>=80)candidates.push({
     id:'market:'+story.id,day:story.day,mode:story.mode,playerId:story.playerId,
     question:`${story.title}. O que essa contratação muda para o elenco?`});
   if(story.origin==='champion'&&!candidates.some(item=>item.id.startsWith('after:')&&item.competitionId===story.competitionId&&item.season===story.season))candidates.push({
     id:'trophy:'+story.id,day:story.day,mode:story.mode,competitionId:story.competitionId,season:story.season,
     question:`${story.title}. O que essa conquista representa para a organização?`});
 }
 for(const [mode,results] of recentResults){
   const ordered=results.sort((a,b)=>a.result!.completedDay-b.result!.completedDay||a.id.localeCompare(b.id));
   let streak=0;
   let thirdLoss:Fixture|undefined;
   for(const item of ordered){
     if(item.result!.winner==='career'){streak=0;thirdLoss=undefined;}
     else if(++streak===3)thirdLoss=item;
   }
   if(thirdLoss&&thirdLoss.result!.completedDay>=day-7)candidates.push({id:'crisis:'+thirdLoss.id,day:thirdLoss.result!.completedDay,mode,
     fixtureId:thirdLoss.id,question:'Após três derrotas oficiais seguidas, como o elenco pretende reagir?'});
 }
 return candidates.filter(item=>!handled.has(item.id)).sort((a,b)=>Math.abs(a.day-day)-Math.abs(b.day-day)||a.id.localeCompare(b.id)).slice(0,3);
}

const groupLabels:Record<string,string>={growth:'Evolução no treinamento',prospect:'Promessas da ranked',mood:'Informes de moral'};
export function groupInboxMessages(items:NewsItem[]){
 const groups=new Map<string,{label?:string;items:NewsItem[]}>();
 for(const item of items){
   const label=groupLabels[item.id.split(':')[0]];
   const key=label?label+':'+Math.floor((item.day-1)/7):item.id;
   const group=groups.get(key)??{label,items:[]};
   group.items.push(item);
   groups.set(key,group);
 }
 return [...groups.values()];
}

export function groupInboxDecisions(items:InboxDecision[]){
 const groups:InboxDecision[][]=[];
 for(const item of items){
   const last=groups.at(-1);
   if(last?.[0].deadline===item.deadline&&last[0].label===item.label)last.push(item);
   else groups.push([item]);
 }
 return groups;
}

export function digestStories(records:NewsItem[]){
 // A final and its title can have separate articles linking to the same match.
 const unique=new Map<string,NewsItem>();
 for(const story of records){
   if(story.kind==='rumor'||story.channel==='social')continue;
   const key=story.fixtureId?'fixture:'+story.fixtureId:'story:'+story.id;
   if(!unique.has(key)||story.origin==='series')unique.set(key,story);
 }
 const stories=[...unique.values()];
 const buckets=[
   stories.filter(story=>story.origin==='series'||story.origin==='round'),
   stories.filter(story=>story.visual?.kind==='transfer'&&story.kind!=='rumor'),
   stories.filter(story=>story.organizationId==='career'||story.relatedOrganizationIds?.includes('career')),
   stories.filter(story=>story.origin==='patch'),
 ];
 const selected=new Set(buckets.flatMap(bucket=>bucket.slice(0,2)));
 for(const bucket of buckets)if(bucket.length>2&&selected.size<8)selected.add(bucket[2]);
 for(const story of stories){
   if(selected.size>=8)break;
   selected.add(story);
 }
 return [...selected].sort((a,b)=>b.day-a.day);
}
