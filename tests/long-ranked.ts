// Isolated longitudinal run. One representative official fixture per eligible team/year.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {schema} from '../src/game-core/career.ts';
import {contractSchema,type Player} from '../src/game-core/recruitment.ts';
import {competitionSchema} from '../src/game-core/competition-store.ts';
import {syncAiAccounts,payAiSalaries,aiCommercialProfiles,aiHire} from '../src/game-core/ai-finance.ts';
import {managementBase,managementCandidateScore} from '../src/game-core/ai-management.ts';
import {maintainRosters} from '../src/game-core/market.ts';
import {generateWorld,addRankedProspects} from '../src/game-core/generation.ts';
import {athleteAge,developPlayer} from '../src/game-core/development.ts';
import {renewWorld,seasonBoundaries} from '../src/game-core/renewal.ts';
import {recordSeries} from '../src/game-core/career-motivation.ts';
import {simulateMatch,rivalLineup,type MatchSide} from '../src/game-core/matches.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import {resetSoloPoints} from '../src/game-core/solo-queue.ts';
import {roles,type Mode} from '../src/game-core/attributes.ts';
const seed=20261119;
const data=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'));
const catalog=data('real_teams_2026') as WorldCatalog;
let players=addRankedProspects(generateWorld(data('players-v1'),seed),seed);
const db=new DatabaseSync(':memory:');
db.exec(schema+contractSchema+competitionSchema);
db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','FPS','Normal',25000000,'#aabbcc','animals_wolf','2026',1)");
const cache=new Map();
function query(sql:string){if(!cache.has(sql))cache.set(sql,db.prepare(sql));return cache.get(sql)}
const run=(sql:string,bind:any[])=>query(sql).run(...bind);
const read=(sql:string,bind:any[])=>query(sql).get(...bind);
const all=(sql:string,bind:any[])=>query(sql).all(...bind);
const profiles=aiCommercialProfiles(catalog),orgs=catalog.organizations.map(o=>o.id);
const priority=managementCandidateScore(new Map(catalog.organizations.map(o=>{
 const teams=catalog.teams.filter(t=>t.organization===o.id),tier=Math.min(...teams.map(t=>t.tier));
 const base=managementBase(o.id,tier,o.reputation,teams.some(t=>t.academy));
 return [o.id,{base,profile:base,season:1,objective:'crescer',tier,openingOverall:null,misses:0}];
})));
const lateGrowth=new Set<number>();
let day=1,hires=0,previous=new Set(players.filter(p=>p.team).map(p=>p.id));
const hire=(org:string,p:Player,out?:Player)=>{const ok=aiHire(run,read,'a',org,p,day,out);if(ok)hires++;return ok};
const mean=(v:number[])=>v.length?Number((v.reduce((x,y)=>x+y,0)/v.length).toFixed(2)):null;
for(const [i,end] of seasonBoundaries(1,9200).entries()){
 const year=i+1;
 for(let due=Math.floor(day/30)*30+30;due<=end;due+=30){
   syncAiAccounts(run,read,all,'a',players,orgs,due);payAiSalaries(run,all,'a',due,profiles);
 }
 players=players.map(p=>{
   const next=developPlayer(p,day,end);
   if(p.journey&&!p.journey.firstHire&&athleteAge(p.birthDay,day)>=21&&next.overall-p.overall>=1)lateGrowth.add(p.id);
   return next;
 });day=end;
 players=renewWorld(players,seed,day,[],hire,priority,catalog.teams);
 players=maintainRosters(players,catalog,new Set(),day,hire,priority);
 const teams=new Map<string,Player[]>();
 for(const p of players)if(p.team){const rows=teams.get(p.team)??[];rows.push(p);teams.set(p.team,rows)}
 const updated=new Map<number,Player>();
 for(const mode of Object.keys(roles) as Mode[]){
   const sides:MatchSide[]=[];
   for(const [id,pool] of teams){
     const lineup=rivalLineup(pool,id,mode,day);
     if(lineup.length===5)sides.push({id,name:id,code:id,logo:'',lineup});
   }
   for(let k=1;k<sides.length;k+=2){
     const a=sides[k-1],b=sides[k],map=simulateMatch(mode,day,[a,b],seed+year*1000+k);
     const result=recordSeries([...a.lineup,...b.lineup].map(s=>s.player),{prestige:'Regional',champion:null} as any,
       {completedDay:day,maps:[map],winner:map.teams[map.winner].id,score:map.winner?[0,1]:[1,0]});
     for(const p of result)updated.set(p.id,p);
   }
 }
 players=resetSoloPoints(players.map(p=>updated.get(p.id)??p));
 const active=players.filter(p=>p.team);
 const newPlayers=active.filter(p=>!previous.has(p.id)).length;
 previous=new Set(active.map(p=>p.id));
 if([1,5,10,25].includes(year)){
   const pool=players.filter(p=>p.journey),signed=pool.filter(p=>p.journey!.firstHire),played=pool.filter(p=>p.journey!.debut);
   const ratings=pool.filter(p=>!p.status||p.status==='ranked').map(p=>p.overall).sort((a,b)=>a-b);
   const ages=signed.map(p=>athleteAge(p.birthDay,p.journey!.firstHire!));
   console.log(JSON.stringify({year,world:players.length,origin:pool.length,ranked:pool.filter(p=>p.status==='ranked').length,
    lateGrowth:lateGrowth.size,grownAndSigned:signed.filter(p=>lateGrowth.has(p.id)).length,
    retiredUnsigned:pool.filter(p=>p.status==='retired'&&!p.journey!.firstHire).length,
    freeUnsigned:pool.filter(p=>!p.status&&!p.team&&!p.journey!.firstHire).length,
    signed:signed.length,hire:mean(ages),debut:mean(played.map(p=>athleteAge(p.birthDay,p.journey!.debut!))),played:played.length,
    early:ages.filter(a=>a<=18).length,late:ages.filter(a=>a>=22).length,tier1:signed.filter(p=>p.journey!.bestTier===1).length,
    ovr:[.1,.5,.9].map(q=>Math.round(ratings[Math.floor(q*ratings.length)])),newPlayers,active:active.length,retired:players.filter(p=>p.status==='retired').length,hires}));
   assert.ok(players.every(p=>!p.journey?.debut||p.journey.firstHire!<=p.journey.debut));
   assert.equal(new Set(players.map(p=>p.id)).size,players.length);
 }
}
db.close();
