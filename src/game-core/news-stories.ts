import type {Season} from './competitions.ts';
import type {NewsItem} from './news.ts';

export type RivalMatch={id:string;day:number;names:[string,string];winner:0|1;score:[number,number];decisive:boolean};
export type Rivalry={id:string;mode:string;organizations:[string,string];wins:[number,number];score:number;milestone:RivalMatch[];recent:RivalMatch[]};

export function rivalryHistory(seasons:Season[],day:number){
 const pairs=new Map<string,{mode:string;organizations:[string,string];matches:RivalMatch[]}>();
 const seen=new Set<string>();
 for(const season of seasons)for(const edition of season.editions){
   const participants=new Map(edition.participants.map(team=>[team.id,team]));
   for(const match of edition.fixtures){
     const result=match.result;
     if(!result||result.administrative||result.completedDay>day||seen.has(match.id))continue;
     const home=participants.get(match.home),away=participants.get(match.away);
     if(!home||!away||home.organization===away.organization||(result.winner!==home.id&&result.winner!==away.id))continue;
     seen.add(match.id);
     const reverse=away.organization<home.organization,[left,right]=reverse?[away,home]:[home,away];
     const organizations:[string,string]=[left.organization,right.organization];
     const id=[edition.mode,...organizations.map(encodeURIComponent)].join(':');
     if(!pairs.has(id))pairs.set(id,{mode:edition.mode,organizations,matches:[]});
     pairs.get(id)!.matches.push({id:match.id,day:result.completedDay,names:[left.name,right.name],winner:result.winner===left.id?0:1,
       score:reverse?[result.score[1],result.score[0]]:result.score,decisive:match.phase!=='regular'});
   }
 }
 return pairs;
}

export function recordedRivalries(seasons:Season[],day:number,prior?:ReturnType<typeof rivalryHistory>):Rivalry[]{
 const pairs=rivalryHistory(seasons,day);
 return [...pairs].flatMap(([id,{mode,organizations,matches:current}])=>{
   const before=prior?.get(id);
   const matches=before?[...before.matches,...current]:current;
   if(matches.length<3||!matches.some(match=>match.decisive))return [];
   matches.sort((a,b)=>a.day-b.day||a.id.localeCompare(b.id));
   const decisive=matches.findIndex(match=>match.decisive);
   const milestone=matches.slice(0,Math.max(2,decisive)+1);
   const wins:[number,number]=[0,0];
   for(const match of matches)wins[match.winner]++;
   const score=Math.min(100,matches.reduce((sum,match)=>sum+Math.max(0,(match.decisive?18:8)-Math.floor((day-match.day)/90)),0));
   return [{id,mode,organizations,wins,score,milestone:milestone.slice(-3),recent:matches.slice(-5).reverse()}];
 }).sort((a,b)=>b.score-a.score||b.recent[0].day-a.recent[0].day||a.id.localeCompare(b.id));
}

export const rumorLabels={open:'Sem confirmação',confirmed:'Assinatura confirmada',denied:'Desmentido por aposentadoria',stale:'Encerrado sem confirmação'} as const;
export const rumorWindow=30;
export function resolveRumor(rumor:NewsItem,publicFacts:NewsItem[],day:number){
 const deadline=rumor.day+rumorWindow;
 const evidence=publicFacts.filter(item=>rumor.kind==='rumor'&&rumor.playerId!==undefined&&item.playerId===rumor.playerId&&
   item.day>rumor.day&&item.day<=Math.min(day,deadline)&&(!item.mode||!rumor.mode||item.mode===rumor.mode)&&
   (item.channel??'public')==='public'&&(item.kind??'confirmed')==='confirmed'&&
   ['contract','ai','ai-transfer','retirement'].includes(item.origin??''))
   .sort((a,b)=>a.day-b.day)[0];
 if(evidence)return {status:evidence.origin==='retirement'?'denied' as const:'confirmed' as const,evidence};
 return {status:day>deadline?'stale' as const:'open' as const};
}
