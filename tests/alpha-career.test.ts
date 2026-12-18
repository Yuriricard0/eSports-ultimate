import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';
import {terms,type Player,type Contract} from '../src/game-core/recruitment.ts';
import {roles,type Mode} from '../src/game-core/attributes.ts';
import {athleteAge} from '../src/game-core/development.ts';
import {nextUserFixture,type Season} from '../src/game-core/competitions.ts';
import type {Career} from '../src/game-core/career.ts';
import {careerCreationVersion} from '../src/version.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import {isMobaImport} from '../src/game-core/moba-eligibility.ts';

const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8')) as WorldCatalog;
const base=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];
const baseline=process.env.UEM_BASELINE==='1';
const seasonCount=baseline?1:process.env.UEM_TWO_SEASONS==='1'?2:6;
for(const mode of ['MOBA','FPS'] as Mode[])test(`Alpha ${mode}: joga ${seasonCount} temporadas e restaura exportação binária`,async t=>{
 const directory=mkdtempSync(join(tmpdir(),'uem-alpha-')),filePath=join(directory,'careers.sqlite');let db=new DatabaseSync(filePath);
 const durations=new Map<string,number[]>();
 const calendarStages=new Map<string,number>();
 const seasonsMs:number[]=[];
 const started=performance.now();
 const initialMemory=process.memoryUsage().rss;
 const harness=()=>workerHarness(db,catalog,{players:base,filePath,scratchDirectory:directory,seed:20261119,observe:(action,duration)=>{
   const list=durations.get(action)??[];list.push(duration);durations.set(action,list);
 },observeCalendarStage:baseline?(stage,ms)=>calendarStages.set(stage,(calendarStages.get(stage)??0)+ms):undefined});
 let request=harness();
 try{
   let career=await request('create',{name:'Alpha '+mode,code:mode==='MOBA'?'ALM':'ALF',country:'BR',mode,difficulty:'Fácil',color:'#ef123b',symbol:'animals_wolf'}) as Career;
   assert.equal(career.createdVersion,careerCreationVersion);
   const id=career.id;let players=await request('world-players',id) as Player[];
   assert.equal(new Set(players.map(p=>p.id)).size,players.length);assert.ok(players.length>base.length);
   const prospect=players.find(player=>player.mode===mode&&player.status==='ranked'&&!player.organization);
   assert.ok(prospect);
   await request('set-ranked-watch',{careerId:id,playerId:prospect.id,tracked:true});
   await request('start-tryout',{careerId:id,playerId:prospect.id,days:7});
   const sign=async(player:Player)=>{
     await request('submit-offer',{careerId:id,playerId:player.id,offer:{...terms(player.overall),days:730,salary:Math.ceil(terms(player.overall).salary*1.12/100)*100}});
     const proposal=(await request('negotiations',id)).find((n:any)=>n.player_id===player.id&&['accepted','counter'].includes(n.state));assert.ok(proposal);
     career=await request('confirm-offer',{careerId:id,id:proposal.id});
   };
   for(const role of roles[mode]){
     const player=players.filter(p=>p.mode===mode&&p.role===role&&!p.organization&&!p.status&&p.overall<=45&&athleteAge(p.birthDay,1)<=24)
       .sort((a,b)=>(mode==='MOBA'?Number(isMobaImport(a,'cblol'))-Number(isMobaImport(b,'cblol')):0)||b.overall-a.overall)[0];assert.ok(player,'livre para '+role);await sign(player);
   }
   let contracts=await request('contracts',id) as Contract[];
   const own=new Set(contracts.map(c=>c.player_id));
   const student=players.filter(p=>p.mode===mode&&!p.organization&&!p.status&&!own.has(p.id)&&p.overall<=45&&athleteAge(p.birthDay,1)>=16&&athleteAge(p.birthDay,1)<=21&&(p.estimateHigh??0)>p.overall+5)[0];assert.ok(student);
   await sign(student);await request('assign-academy',{careerId:id,playerId:student.id,academy:true});
   await request('set-training',{careerId:id,playerId:student.id,focus:'communication'});
   await request('assign-academy',{careerId:id,playerId:student.id,academy:false});
   await request('starter',{careerId:id,playerId:student.id});
   const original=players.find(p=>own.has(p.id)&&p.role===student.role)!;
   await request('starter',{careerId:id,playerId:original.id});await request('assign-academy',{careerId:id,playerId:student.id,academy:true});
   const spare=players.find(p=>p.mode===mode&&!p.organization&&!p.status&&!own.has(p.id)&&p.id!==student.id&&p.overall<40)!;assert.ok(spare);
   await sign(spare);await request('depart-player',{careerId:id,playerId:spare.id});
   for(const playerId of own)await request('set-training',{careerId:id,playerId,focus:'mechanics'});
   await request('facility-upgrade',{careerId:id,kind:'training',expectedLevel:0});
   await request('facility-upgrade',{careerId:id,kind:'academy',expectedLevel:0});
   const sponsors=async()=>{
     let finances=await request('finance-state',{careerId:id});
     const active=finances.sponsors.filter((s:any)=>s.state==='accepted'&&s.accepted_day+s.duration-1>=career.day).length;
     for(const offer of finances.sponsors.filter((s:any)=>s.state==='pending'&&s.expires_day>=career.day).slice(0,2-active))await request('sponsor-accept',{careerId:id,id:offer.id});
     finances=await request('finance-state',{careerId:id});assert.equal(finances.openingBalance+finances.ledgerTotal,finances.balance);
   };
   await sponsors();
   if(baseline){
     for(const days of [1,30]){
       const before=performance.now();
       const advanced=await request('advance',{careerId:id,expectedDay:career.day,days});
       const actual=advanced.career.day-career.day;
       assert.equal(actual,advanced.report.advancedDays);
       if(actual<days)assert.ok(advanced.report.blockedFixtureId);
       career=advanced.career;
       t.diagnostic(`Avanço de ${actual}/${days} dia(s): ${Math.round(performance.now()-before)} ms`);
     }
   }
   const opponent=catalog.teams.find(team=>catalog.leagues.find(l=>l.id===team.league)?.discipline===mode&&!team.academy)!;
   const friendly=await request('prepare-match',{careerId:id,opponentId:opponent.id});
   const friendlyPlayed=await request('play-match',{careerId:id,id:friendly.id});career=friendlyPlayed.career;assert.equal(friendlyPlayed.result.stats.length,10);
   await assert.rejects(()=>request('play-match',{careerId:id,id:friendly.id}),/concluída/);
   for(let year=1;year<=seasonCount;year++){
     const seasonStarted=performance.now();
     let season=(baseline&&year===1?(await request('competition-state',{careerId:id})).seasons[0]:await request('start-season',id)) as Season;
     assert.equal(season.number,year);
     let steps=0;
     while(season.editions.some(e=>!e.champion)){
       assert.ok(++steps<100,'calendário precisa progredir');
       const next=nextUserFixture(season);
       if(next&&next.day<=career.day){
         const completed=await request('play-competition',{careerId:id,id:next.id});career=completed.career;season=completed.season;
       }else{
         for(const contract of await request('contracts',id) as Contract[]){
           if(contract.end_day-career.day<60){
             await request('renew-contract',{careerId:id,playerId:contract.player_id,salary:contract.salary,days:365});
           }
         }
         const advanced=await request('advance',{careerId:id,expectedDay:career.day,days:30});career=advanced.career;
         await sponsors();season=(await request('competition-state',id)).seasons[0];
       }
     }
     const state=await request('competition-state',id);assert.equal(state.seasons.length,year);assert.ok(state.seasons.every((s:Season)=>s.editions.every(e=>e.champion&&e.finalOrder.length===e.participants.length)));
     const cash=await request('finance-state',{careerId:id});assert.equal(cash.openingBalance+cash.ledgerTotal,cash.balance);assert.equal(cash.outstanding,0);
     assert.ok(cash.income>=0&&cash.expenses>0);
     const news=await request('news',{careerId:id,filter:{pageSize:3}});assert.equal(news.items.length,3);
     const archive=await request('news',{careerId:id,filter:{channel:'public',retrospectives:true}});
     assert.equal(archive.total,year);
     assert.equal(new Set(archive.items.map((item:any)=>item.id)).size,year);
     assert.ok(archive.items.every((item:any)=>item.day<=career.day&&JSON.stringify(item).length<12000));
     assert.ok(Number(db.prepare(`SELECT COALESCE(MAX(n),0) most FROM (
       SELECT COUNT(*) n FROM web_news WHERE career_id=? AND news_key LIKE 'social:%' GROUP BY day
     )`).get(id)?.most)<=2);
     const versionedDay=career.day,balance=career.balance;
     db.close();db=new DatabaseSync(filePath);request=harness();
     career=(await request('list')).find((c:Career)=>c.id===id);assert.equal(career.day,versionedDay);assert.equal(career.balance,balance);
     assert.equal((await request('competition-state',id)).seasons.length,year);
     if(year===1){
       const evaluation=(await request('academy-evaluation',id)).tryouts.find((row:{player_id:number})=>row.player_id===prospect.id);
       assert.equal(evaluation?.state,'completed');
       assert.ok(evaluation.final);
       assert.ok((await request('ranked-player-history',{careerId:id,playerId:prospect.id})).length>=2);
       assert.ok((durations.get('play-competition')?.length??0)>0);
     }
     seasonsMs.push(Math.round(performance.now()-seasonStarted));
   }
   players=await request('world-players',id);assert.equal(new Set(players.map(p=>p.id)).size,players.length);
   assert.ok((await request('contracts',id)).some((c:Contract)=>c.player_id===student.id&&c.academy));
   const currentNews=await request('news',{careerId:id,filter:{pageSize:50}}),financial=await request('finance-state',{careerId:id}),training=await request('training',id);
   const historySize=db.prepare('SELECT COUNT(*) n,SUM(LENGTH(data)) bytes FROM web_news WHERE career_id=?').get(id)!;
   assert.ok(Number(historySize.n)<6000&&Number(historySize.bytes)<12*1024*1024,'histórico editorial deve continuar compacto após seis temporadas');
   const bytes=await request('export') as Uint8Array;assert.equal(new TextDecoder().decode(bytes.subarray(0,16)),'SQLite format 3\0');
   const restored=await request('import',{bytes:new Uint8Array(bytes).buffer,kind:'web'});
   assert.equal(restored.length,2);const copy=restored.find((c:Career)=>c.id!==id)!;assert.ok(copy);
   assert.equal(copy.day,career.day);assert.equal(copy.balance,financial.balance);assert.equal(copy.createdVersion,career.createdVersion);
   assert.equal((await request('competition-state',copy.id)).seasons.length,seasonCount);
   const veteran=players.find(p=>p.milestones?.series);
   assert.ok(veteran);
   const peerQuery={careerId:id,playerId:veteran.id};
   const peers=await request('player-partners',peerQuery);
   assert.ok(peers.length>0&&peers.length<=5);
   assert.ok(peers.every((peer:any)=>peer.series>0&&peer.last<=career.day&&peer.id!==veteran.id));
   assert.equal(JSON.stringify(await request('player-partners',{...peerQuery,careerId:copy.id})),JSON.stringify(peers));
   const moral=await request('player-morale',{careerId:id,playerId:veteran.id});
   assert.ok(moral.log?.length&&moral.log.length<=24);
   assert.equal(JSON.stringify(await request('player-morale',{careerId:copy.id,playerId:veteran.id})),JSON.stringify(moral));
   const originalMeta=await request('meta-state',{careerId:id,season:1});
   const restoredMeta=await request('meta-state',{careerId:copy.id,season:1});
   assert.ok(originalMeta.releases.length>=3&&originalMeta.samples.length>0);
   assert.equal(JSON.stringify(restoredMeta),JSON.stringify(originalMeta));
   for(const sample of originalMeta.samples)assert.ok(originalMeta.releases.some((p:{version:string})=>p.version===sample.version));
   assert.deepEqual(JSON.parse(JSON.stringify(await request('training',copy.id))),JSON.parse(JSON.stringify(training)));
   assert.deepEqual(JSON.parse(JSON.stringify(await request('news',{careerId:copy.id,filter:{pageSize:50}}))),JSON.parse(JSON.stringify(currentNews)));
   const archiveFilter={channel:'public',retrospectives:true};
   assert.equal(JSON.stringify(await request('news',{careerId:copy.id,filter:archiveFilter})),
     JSON.stringify(await request('news',{careerId:id,filter:archiveFilter})));
   const copiedFinances=await request('finance-state',{careerId:copy.id});assert.equal(copiedFinances.ledgerTotal,financial.ledgerTotal);assert.equal(copiedFinances.balance,financial.balance);
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(db.prepare('PRAGMA quick_check').get()!.quick_check,'ok');
   if(baseline){
     await request('start-season',id);
     const {points,warning}=await request('recovery-points');
     assert.equal(warning,'');
     assert.equal(points[0]?.reason,'season');
     assert.equal(points[0]?.careerId,id);
     assert.equal(await request('verify-point',points[0].id),true);
     const measure=async(thunk:()=>Promise<unknown>)=>{
       const times:number[]=[];let value:any;
       for(let sample=0;sample<5;sample++){
         const start=performance.now();value=await thunk();times.push(performance.now()-start);
       }
       return {value,medianMs:Math.round(times.sort((a,b)=>a-b)[2]),bytes:Buffer.byteLength(JSON.stringify(value))};
     };
     const full=await measure(()=>request('competition-state',id));
     const latest=await measure(()=>request('competition-state',{careerId:id}));
     assert.equal(full.value.seasons.length,2);
     assert.equal(JSON.stringify(latest.value.seasons),JSON.stringify([full.value.seasons[0]]));
     assert.ok(latest.bytes<full.bytes);
     await request('prepare-match',{careerId:id,opponentId:opponent.id});
     const pending=await request('matches',{careerId:id});
     assert.equal(pending.length,1);
     assert.equal(JSON.stringify(pending),JSON.stringify((await request('matches',id)).filter((match:{result:unknown})=>!match.result)));
     t.diagnostic(JSON.stringify({mode,agenda:{full:{medianMs:full.medianMs,bytes:full.bytes},latest:{medianMs:latest.medianMs,bytes:latest.bytes}}}));
   }
   t.diagnostic(JSON.stringify({mode,day:career.day,seasons:seasonCount,players:players.length,backupMiB:Math.round(bytes.byteLength/1048576*100)/100,
     commands:Object.fromEntries([...durations].filter(([name])=>['create','world-players','advance','play-match','play-competition','start-season','export','import'].includes(name))
       .map(([name,list])=>[name,{count:list.length,averageMs:Math.round(list.reduce((a,b)=>a+b,0)/list.length),maxMs:Math.round(Math.max(...list))}]))}));
   if(baseline)t.diagnostic(JSON.stringify({mode,seed:20261119,seasonsMs,elapsedMs:Math.round(performance.now()-started),
     loadCareerMs:Math.round(durations.get('list')?.[0]??0),
     rssStartMiB:Math.round(initialMemory/1048576),rssEndMiB:Math.round(process.memoryUsage().rss/1048576),
     calendarStagesMs:Object.fromEntries([...calendarStages].map(([stage,ms])=>[stage,Math.round(ms)]))}));
 }finally{db.close();if(!resolve(directory).startsWith(resolve(tmpdir(),'uem-alpha-')))throw Error('Diretório temporário inesperado.');rmSync(directory,{recursive:true,force:true});}
});
