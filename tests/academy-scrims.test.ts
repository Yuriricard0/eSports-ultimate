import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {definitions,roles,type Mode} from '../src/game-core/attributes.ts';

async function setup(mode:Mode){
 const db=new DatabaseSync(':memory:');
 const ids=[1,2,3,4,5,6,7,8,9,10];
 const catalog={
   organizations:ids.map(i=>({id:'org'+i,name:'Org '+i,country:i===6?'AR':'BR',code:'O'+i,logo:'',reputation:50})),
   teams:ids.map(i=>({id:'team'+i,organization:'org'+i,name:'Team '+i,league:'league',academy:i>=7&&i!==8})),
   leagues:[{id:'league',discipline:mode}]
 };
 const request=workerHarness(db,catalog);
 await request('list');
 db.prepare('INSERT INTO careers VALUES(?,?,?,?,?,?,?,?,?,?,?)')
   .run('a','Aurora','AUR','BR',mode,'Normal',5000000,'#aabbcc','animals_wolf','2026',7);
 const attributes=Object.fromEntries(definitions[mode].map(key=>[mode.toLowerCase()+'_'+key,55]));
 const players=roles[mode].flatMap((role,index)=>{
   const p={id:index+1,nickname:'Titular '+index,mode,role,overall:55,attributes,organization:null,team:null,birthDay:-7100};
   return [p,{...p,id:index+11,nickname:'Jovem '+index},...ids.map(i=>({...p,id:i*100+index,nickname:'Rival '+i+' '+index,organization:'org'+i,team:'team'+i}))];
 });
 for(const p of players.filter(p=>!p.team)){
   db.prepare('INSERT INTO web_contracts VALUES(?,?,?,?,?,?,?,?)').run('a',p.id,p.role,Number(p.id<10),10000,0,1,90);
 }
 db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',10,1,JSON.stringify(players));
 const invite=(opponent:string,period:string,format='bo3')=>request('training-event-plan',{careerId:'a',start:7,slot:{
   kind:'scrim',offset:0,objective:'Treino',intensity:'normal',players:[1,2,3,4,5],opponent,period,format
 }});
 return {db,request,invite,catalog};
}

for(const mode of ['MOBA','FPS'] as const)test('Copa Academy e partida profissional coexistem na mesma data em '+mode,async()=>{
 const {db,request,catalog}=await setup(mode);
 try{
   await assert.rejects(request('play-academy-cup','a'),/Complete/);
   for(let playerId=11;playerId<=15;playerId++)await request('assign-academy',{careerId:'a',playerId,academy:true});
   const friendly=await request('prepare-match',{careerId:'a',opponentId:'team1'});
   const cup=await request('play-academy-cup','a');
   assert.equal(cup.matches.length,3);
   assert.equal(cup.matches[0].stats.filter((s:any)=>s.playerId>=11&&s.playerId<=15).length,5);
   const pro=await request('play-match',{careerId:'a',id:friendly.id});
   assert.equal(cup.day,pro.result.day);
   assert.equal(pro.result.stats.filter((s:any)=>s.playerId<=5).length,5);
   const reload=workerHarness(db,catalog);
   assert.equal(JSON.stringify(await reload('academy-cup','a')),JSON.stringify(cup));
   await assert.rejects(reload('play-academy-cup','a'),/já foi disputada/);
   const links=await reload('player-partners',{careerId:'a',playerId:11});
   assert.equal(links.length,4);
   assert.ok(links.every((p:any)=>p.id>=12&&p.id<=15&&p.series===(cup.matches[0].winner===0?2:1)));
   assert.equal((await reload('player-partners',{careerId:'a',playerId:1})).length,0);
 }finally{db.close();}
});

test('scrims respeitam a recusa, país, turnos, limite diário, formatos e ordem dos mapas',async()=>{
 const {db,request,invite}=await setup('MOBA');
 try{
   await assert.rejects(invite('team6','morning'),/país/);
   assert.equal(await invite('team8','morning'),false);
   await assert.rejects(invite('team8','afternoon'),/outra/);
   assert.equal(await invite('team2','afternoon','bo5'),true);
   await assert.rejects(invite('team1','afternoon'),/ocupado/);
   assert.equal(await invite('team1','morning'),true);
   await assert.rejects(invite('team3','morning'),/Limite/);
   await request('training-event-complete',{careerId:'a',day:7});
   const week=await request('training-week','a');
   assert.equal(week.invites.length,3);
   const first=week.events[0].result,maps=[first,...first.practiceMaps];
   assert.equal(first.teams[1].id,'team1');
   const [entry]=(await request('match-archive',{careerId:'a',kind:'scrim'})).rows;
   assert.equal(entry.away,'Team 1 / Team 2');
   assert.equal(entry.score[0]+entry.score[1],maps.length);
   for(const [id,target] of [['team1',2],['team2',3]] as const){
     const series=maps.filter(m=>m.teams[1].id===id);
     assert.equal(series.filter(m=>m.winner===series.at(-1).winner).length,target);
   }
 }finally{db.close();}
});
test('dia inteiro reserva os dois períodos, arquiva seis mapas e não dispensa o convite',async()=>{
 const {db,request,invite}=await setup('FPS');
 try{
   assert.equal(await invite('team2','day','block'),true);
   await assert.rejects(invite('team1','morning'),/ocupado/);
   await request('training-event-complete',{careerId:'a',day:7});
   const [event]=(await request('training-week','a')).events;
   assert.equal(event.result.practiceMaps.length,5);
 }finally{db.close();}
});

for(const mode of ['MOBA','FPS'] as const)test(mode+' · preparação concluída treina a prioridade só uma vez sem mudar OVR',async()=>{
 const {db,request}=await setup(mode);
 try{
   const focus=mode==='MOBA'?'nyxara':'mirage';
   await request('meta-focus',{careerId:'a',playerId:3,focus});
   const read=()=>JSON.parse(String(db.prepare('SELECT players FROM web_career_world').get()!.players));
   const athlete=()=>read().find((p:any)=>p.id===3);
   const schedule={careerId:'a',start:7,slot:{kind:'preparation',offset:0,intensity:'normal',objective:'Praticar o meta'}};
   await request('training-event-plan',schedule);
   assert.equal(athlete().proficiency.pool,undefined);
   await request('training-event-complete',{careerId:'a',day:7});
   const record=athlete().proficiency.pool?.[focus];
   assert.ok(record?.xp>0);
   assert.equal(record.games,0);
   assert.equal(athlete().overall,55);
   assert.ok(!read().find((p:any)=>p.id===100).proficiency);
   await assert.rejects(request('training-event-complete',{careerId:'a',day:7}),/encerrada/);
   assert.deepEqual(athlete().proficiency.pool[focus],record);
 }finally{db.close();}
});
