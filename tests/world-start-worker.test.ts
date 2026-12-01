import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';
import {roles} from '../src/game-core/attributes.ts';
import {isMobaImport} from '../src/game-core/moba-eligibility.ts';
import {terms,type Player} from '../src/game-core/recruitment.ts';
import {type Season} from '../src/game-core/competitions.ts';

const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
const players=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];

for(const mode of ['MOBA','FPS'] as const)test(mode+' inicia o mundo sem elenco, recarrega e inscreve apenas na temporada seguinte',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-world-start-')),path=join(dir,'career.sqlite');
 let db=new DatabaseSync(path);
 const open=()=>workerHarness(db,catalog,{players,seed:20261121,filePath:path,scratchDirectory:dir});
 try{
   let request=open();
   const career=await request('create',{name:'Aurora',code:'AUR',country:'BR',mode,difficulty:'Fácil',color:'#aa2255',symbol:'animals_wolf'});
   const id=career.id;
   await assert.rejects(request('advance',{careerId:id,expectedDay:2,days:30}),/calendário já foi atualizado/);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM web_competition_seasons').get()?.n,0);
   const advanced=await request('advance',{careerId:id,expectedDay:1,days:30});
   assert.equal(advanced.career.day,31);assert.equal(advanced.report.advancedDays,30);
   assert.equal((await request('contracts',id)).length,0);
   const state=await request('competition-state',id);
   const plans=()=>db.prepare('SELECT organization,data FROM web_ai_management WHERE career_id=? ORDER BY organization').all(id);
   const initialPlans=plans();
   assert.ok(initialPlans.length>0);
   assert.ok(initialPlans.every(row=>row.organization!=='career'&&JSON.parse(String(row.data)).season===1));
   assert.equal(state.seasons.length,1);
   const season=state.seasons[0] as Season;
   const fixtures=season.editions.flatMap(e=>e.fixtures);
   assert.ok(fixtures.some(game=>game.result?.maps.length));
   const completedDay=fixtures.find(game=>game.result?.maps.length)!.result!.completedDay;
   const daily=(day:number)=>request('news-day',{careerId:id,day});
   const activity=await daily(completedDay);
   assert.deepEqual(Array.from(activity.results,(row:{id:string})=>row.id).sort(),
     Array.from(fixtures.filter(game=>game.result?.completedDay===completedDay),game=>game.id).sort());
   assert.ok(activity.stories.some((item:{category:string})=>item.category==='Campeonatos'));
   const quietDay=Array.from({length:30},(_,index)=>index+2).find(day=>!fixtures.some(game=>game.result?.completedDay===day))!;
   assert.ok(quietDay);
   assert.equal((await daily(quietDay)).results.length,0);
   assert.equal((await daily(quietDay)).day,quietDay);
   await assert.rejects(daily(32),/Data/);
   assert.equal(new Set(fixtures.map(game=>game.id)).size,fixtures.length);
   for(const edition of season.editions){
     const ids=new Set(edition.participants.map(team=>team.id));
     assert.equal(ids.has('career'),false);
     assert.ok(edition.fixtures.every(game=>ids.has(game.home)&&ids.has(game.away)&&game.home!==game.away));
   }
   const persisted=JSON.stringify(season);
   db.close();db=new DatabaseSync(path);request=open();
   assert.equal(JSON.stringify((await request('competition-state',{careerId:id})).seasons[0]),persisted);
   assert.equal((await request('list'))[0].day,31);
   assert.deepEqual(plans(),initialPlans);
   assert.equal(JSON.stringify(await daily(completedDay)),JSON.stringify(activity));
   const universe=await request('world-players',id) as Player[];
   for(const role of roles[mode]){
     const athlete=universe.filter(p=>p.role===role&&p.mode===mode&&!p.organization&&!p.status&&p.overall<=45&&
       (mode!=='MOBA'||!isMobaImport(p,'cblol'))).sort((a,b)=>b.overall-a.overall||a.id-b.id)[0];
     assert.ok(athlete,role);
     const quote=terms(athlete.overall);
     await request('submit-offer',{careerId:id,playerId:athlete.id,offer:{...quote,days:730,salary:Math.ceil(quote.salary*1.12/100)*100}});
     const offer=(await request('negotiations',id)).find((row:{player_id:number;state:string})=>row.player_id===athlete.id&&['accepted','counter'].includes(row.state));
     assert.ok(offer);await request('confirm-offer',{careerId:id,id:offer.id});
   }
   assert.equal((await request('contracts',id)).filter((row:{starter:number})=>row.starter).length,5);
   assert.equal(JSON.stringify((await request('competition-state',{careerId:id})).seasons[0]),persisted);
   const hiringDay=await daily(31);
   assert.equal(hiringDay.stories.filter((item:{origin:string;organizationId:string})=>item.origin==='contract'&&item.organizationId==='career').length,5);
   const activeGame=fixtures.find(game=>!game.result);
   assert.ok(activeGame);
   await assert.rejects(request('play-competition',{careerId:id,id:activeGame.id}),/IA são automáticos/);
   await assert.rejects(request('start-season',id),/Conclua/);
   const withRoster=await request('advance',{careerId:id,expectedDay:31,days:30});
   assert.equal(withRoster.report.advancedDays,30);
   assert.equal((await daily(61)).day,61);
   let current=(await request('competition-state',id)).seasons[0] as Season,day=61,steps=0;
   while(current.editions.some(event=>!event.champion)){
     assert.ok(++steps<40,'o mundo precisa concluir a primeira temporada');
     day=(await request('advance',{careerId:id,expectedDay:day,days:30})).career.day;
     current=(await request('competition-state',{careerId:id})).seasons[0];
   }
   const archive=JSON.stringify(current);
   const closedPlans=plans();
   assert.ok(closedPlans.every(row=>JSON.parse(String(row.data)).review?.season===1));
   const next=await request('start-season',id) as Season;
   assert.equal(next.number,2);
   assert.ok(next.editions.some(event=>event.key===(mode==='FPS'?'cs_regional':career.entry.leagueId)&&event.participants.some(team=>team.id==='career')));
   const final=await request('competition-state',id);
   assert.equal(final.seasons.length,2);assert.equal(JSON.stringify(final.seasons[1]),archive);
   assert.ok(final.rankings.world.rows.length>0);
   const previous=new Map(closedPlans.map(row=>[row.organization,JSON.parse(String(row.data))]));
   assert.ok(plans().some(row=>JSON.parse(String(row.data)).season===2&&
     JSON.parse(String(row.data)).review?.season===previous.get(row.organization)?.review.season));
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
