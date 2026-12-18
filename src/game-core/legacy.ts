import type {Competition,Season} from './competitions.ts';
import type {HistoricalAthlete} from './competition-history.ts';
import {eligibleRegionalChallengers} from './competition-pyramid.ts';
import {isMode,competitionLabel,modalityLabel} from './modalities.ts';
import type {Career} from './career.ts';

type Appearance=HistoricalAthlete&{first:number;last:number;series:number;maps:number;won:number;title:boolean};
export type Campaign=Pick<Competition,'id'|'key'|'mode'|'prestige'|'season'> & {
 name:string;year:number;division:string;change?:string;place?:number;winner?:string;day?:number;first?:number;
 played:number;wins:number;playoffs:boolean;reputation?:number;athletes:Appearance[];
 final?:{day:number;id:string};win?:{day:number;id:string};
};
export type Legacy={latest:number;campaigns:Campaign[];recordedPhilosophy:boolean};
// Only a confirmed slot exchange between consecutive seasons proves a move.
export function divisionEntry(s:Season){
 const division=s.editions.find(e=>(e.key===s.pyramid?.elite||e.key===s.pyramid?.access)&&e.participants?.some(p=>p.id==='career'));
 return division?{number:s.number,key:division.key}:undefined;
}
function changeOfTier(s:Season,next:ReturnType<typeof divisionEntry>){
 const p=s.pyramid;
 if(!p||!next||next.number!==s.number+1)return;
 const elite=s.editions.find(e=>e.key===p.elite),access=s.editions.find(e=>e.key===p.access);
 if(!elite?.champion||!access?.champion||!elite.finalOrder?.length||!access.finalOrder?.length)return;
 const [top,second]=eligibleRegionalChallengers(elite,access);
 const survival=s.editions.find(e=>e.key===p.playIn);
 const swapped=second&&survival?.champion===second;
 if(next.key===p.elite&&(top==='career'||swapped&&second==='career'))return {key:p.access,label:'Acesso à divisão principal'};
 if(next.key===p.access&&(top&&elite.finalOrder.at(-1)==='career'||swapped&&elite.finalOrder.at(-2)==='career'))return {key:p.elite,label:'Rebaixamento'};
}
export function summarizeSeason(season:Season,awards:Map<string,number>,next?:ReturnType<typeof divisionEntry>){
 const change=changeOfTier(season,next);
 const rows:Campaign[]=[];
 // Read winner snapshots directly. Older results may omit maps needed by the full awards calculator.
 const seen=new Set<string>();
 for(const e of season.editions){
   if(seen.has(e.id)||!isMode(e.mode)||!e.name)continue;
   const games=e.fixtures.filter(f=>f.result&&!f.result.administrative&&(f.home==='career'||f.away==='career'))
     .sort((a,b)=>a.result!.completedDay-b.result!.completedDay||a.id.localeCompare(b.id));
   const title=e.champion==='career'&&e.key!==season.pyramid?.playIn&&(!e.championship||e.championship.champion?.id==='career')
     ?e.championship?.champion??e.participants?.find(t=>t.id==='career'):undefined;
   const place=e.champion&&e.finalOrder?e.finalOrder.indexOf('career')+1:0;
   if(!games.length&&!title&&!place)continue;
   seen.add(e.id);
   const people=new Map<number,Appearance>();
   const athlete=(p:HistoricalAthlete)=>{
     let row=people.get(p.id);
     if(!row){
       row={id:p.id,nickname:p.nickname,role:p.role,portraitIndex:p.portraitIndex,series:0,maps:0,won:0,first:0,last:0,title:false};
       people.set(p.id,row);
     }
     return row;
   };
   const fixtures=new Set<string>();
   const played=games.filter(f=>!fixtures.has(f.id)&&fixtures.add(f.id));
   for(const game of played){
     const participants=new Set<number>();
     for(const map of game.result!.maps??[]){
       const counted=new Set<number>();
       for(const p of map.stats??[]){
         if(map.teams?.[p.team]?.id!=='career'||counted.has(p.playerId))continue;
         counted.add(p.playerId);
         const person=athlete({...p,id:p.playerId});
         person.maps++;
         if(map.winner===p.team)person.won++;
         if(participants.has(p.playerId))continue;
         participants.add(p.playerId);
         if(game.result!.completedDay){
           person.first||=game.result!.completedDay;
           person.last=game.result!.completedDay;
         }
         person.series++;
       }
     }
   }
   if(title){
     for(const p of e.championship?.roster??[])athlete(p);
     for(const person of people.values())person.title=true;
   }
   const final=played.find(g=>g.phase==='final'),wins=played.filter(g=>g.result!.winner==='career');
   const pyramid=season.pyramid;
   rows.push({id:e.id,key:e.key,season:season.number,year:season.year,mode:e.mode,name:competitionLabel(e.name),prestige:e.prestige,
     division:e.key===pyramid?.elite?'Divisão principal':e.key===pyramid?.access?'Divisão de acesso':e.key===pyramid?.playIn?'Permanência':e.format==='league'?'Liga':'Eliminatória',
     change:change?.key===e.key?change?.label:undefined,place:place||undefined,played:played.length,wins:wins.length,first:played[0]?.result?.completedDay,
     playoffs:e.format==='league'&&played.some(g=>g.phase!=='regular'),
     winner:title?.name,day:title?(e.championship?.day??played.filter(f=>f.phase==='final').at(-1)?.result?.completedDay):undefined,reputation:awards.get(season.number+':'+e.id),
     final:final?.result?.completedDay?{id:final.id,day:final.result.completedDay}:undefined,win:wins[0]?.result?.completedDay?{id:wins[0].id,day:wins[0].result!.completedDay}:undefined,
     athletes:[...people.values()]});
 }
 return rows;
}

export type Memory={label:string;detail:string;category:string;day?:number;row?:Campaign;fixture?:string;special?:boolean;aggregate?:boolean};
export function legacyView(data:Legacy,career:Career,mode:string,season:number){
 const all=data.campaigns.filter(c=>!mode||c.mode===mode);
 const rows=all.filter(c=>!season||c.season===season);
 const events:Memory[]=[];
 if(career.foundedDay&&!season&&(!mode||mode===career.mode))events.push({label:'Fundação da organização',day:career.foundedDay,
   detail:modalityLabel(career.mode),category:'Fundação',special:true});
 const first=new Set<string>();
 function milestone(key:string,label:string,row:Campaign,day:number,category:string,fixture?:string){
   if(first.has(key))return;
   first.add(key);
   if(!season||row.season===season)events.push({label,row,detail:row.name,category,day,fixture,special:true});
 }
 const by=(field:(r:Campaign)=>number|undefined)=>[...all].sort((a,b)=>a.season-b.season||(field(a)??Infinity)-(field(b)??Infinity));
 for(const r of by(r=>r.first)){
   if(!r.first)continue;
   milestone(r.mode,'Primeira série registrada · '+modalityLabel(r.mode),r,r.first,r.mode===career.mode?'Competições':'Multigaming');
   if(r.prestige==='Internacional'||r.prestige==='Major')milestone('world','Estreia internacional registrada',r,r.first,'Competições');
 }
 for(const r of by(r=>r.win?.day))if(r.win)milestone('win','Primeira vitória oficial registrada',r,r.win.day,'Competições',r.win.id);
 for(const r of by(r=>r.final?.day))if(r.final&&r.division!=='Permanência')milestone('final','Primeira final registrada',r,r.final.day,'Competições',r.final.id);
 const titles=by(r=>r.day).filter(r=>r.winner);
 const firstWorld=titles.find(t=>t.prestige==='Major'||t.prestige==='Internacional');
 for(const r of titles){
   if(season&&r.season!==season)continue;
   const world=r===firstWorld;
   events.push({label:r===titles[0]?'Primeiro título registrado'+(world?' · Internacional':''):world?'Primeiro título internacional registrado':'Campeão · '+r.name,
     detail:world||r===titles[0]?r.name:r.prestige+' · '+r.winner,day:r.day,row:r,category:'Conquistas',special:world||r===titles[0]});
 }
 const people=new Map<string,Appearance&{mode:string;titles:number;start:number;end:number}>();
 const years=new Map<number,number>();
 for(const r of all)if(r.winner)years.set(r.season,(years.get(r.season)??0)+1);
 const record=Math.max(0,...years.values());
 for(const r of rows){
   if(r.change)events.push({label:r.change,detail:r.name+' · confirmado na T'+(r.season+1),category:'Divisões',row:r,special:true});
   if(!r.winner)events.push({label:r.name,detail:r.division,category:'Competições',row:r,day:r.first});
   for(const a of r.athletes){
     const key=r.mode+':'+a.id;
     const p=people.get(key);
     if(!p)people.set(key,{...a,mode:r.mode,titles:Number(a.title),start:r.season,end:r.season});
     else{
       p.series+=a.series;p.maps+=a.maps;p.won+=a.won;p.titles+=Number(a.title);
       p.start=Math.min(p.start,r.season);p.end=Math.max(p.end,r.season);
       if(a.first&&(!p.first||a.first<p.first))p.first=a.first;
       p.last=Math.max(p.last,a.last);
     }
   }
 }
 const best=[...years].filter(([,count])=>count===record).map(([n])=>n).sort((a,b)=>a-b);
 const highlight=season||best[0];
 if(record>1&&best.includes(highlight)){
   const row=titles.filter(t=>t.season===highlight).at(-1)!;
   events.push({label:'Recorde de títulos na temporada',detail:record+' conquistas'+(best.length>1?' · Marca alcançada em '+best.length+' temporadas':''),category:'Conquistas',day:row.day,row,special:true,aggregate:true});
 }
 return {rows,events:events.sort((a,b)=>(b.row?.season??0)-(a.row?.season??0)||(b.day??Infinity)-(a.day??Infinity)),titles:titles.filter(t=>!season||t.season===season).reverse(),
   firstTitle:titles[0],people:[...people.values()].sort((a,b)=>b.series-a.series||b.titles-a.titles||a.id-b.id)};
}
