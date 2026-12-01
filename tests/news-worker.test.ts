import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';
import {schema} from '../src/game-core/career.ts';
import {contractSchema,terms,type Player} from '../src/game-core/recruitment.ts';
import {migrateCalendar} from '../src/game-core/calendar.ts';
import {phaseOneSchema} from '../src/game-core/identity.ts';
import {negotiationSchema} from '../src/game-core/negotiation.ts';
import {competitionSchema} from '../src/game-core/competition-store.ts';
import {matchSchema} from '../src/game-core/match-store.ts';
import {generationVersion} from '../src/game-core/generation.ts';
import {definitions} from '../src/game-core/attributes.ts';
import {transferValue} from '../src/game-core/market.ts';
import {restoreWebBackup} from '../src/game-core/backup.ts';
import {currentPlayerSituation} from '../src/game-core/news.ts';
import {groupInboxDecisions,groupInboxMessages,interviewCandidates} from '../src/game-core/news-communications.ts';
import type {Fixture,Season} from '../src/game-core/competitions.ts';
import type {NewsItem} from '../src/game-core/news.ts';

test('convites respeitam resultados reais e agrupamentos preservam todos os avisos',()=>{
 const match=(id:string,day:number,phase:Fixture['phase'],winner?:string):Fixture=>({
   id,day,phase,home:'career',away:'rival',competitionId:'liga',season:1,bestOf:3,round:1,
   status:winner?'completed':'scheduled',result:winner?{winner,score:[0,2],completedDay:day,maps:[]}:null,
 });
 const seasons=[{number:1,editions:[{id:'liga',name:'Liga',mode:'MOBA',fixtures:[
   match('a',15,'regular','rival'),match('b',16,'regular','rival'),match('c',17,'final','rival'),
   match('d',20,'semifinal'),match('e',25,'semifinal'),
 ]}]}] as Season[];
 assert.deepEqual(interviewCandidates(18,seasons,[],new Set()).map(item=>item.id),['after:c','crisis:c','before:d']);
 assert.deepEqual(interviewCandidates(18,seasons,[],new Set(['after:c','crisis:c'])).map(item=>item.id),['before:d']);
 const news=(id:string,day:number):NewsItem=>({id,day,category:'Jogadores',title:id,summary:id});
 assert.deepEqual(groupInboxMessages([news('growth:1:10',10),news('growth:2:9',9),news('growth:3:5',5)]).map(group=>group.items.length),[2,1]);
 const decisions=[1,2,3].map(index=>({id:String(index),label:'Renovar',deadline:index===3?20:18,target:'roster'}));
 assert.deepEqual(groupInboxDecisions(decisions).map(group=>group.map(item=>item.id)),[['1','2'],['3']]);
});

const player:Player={id:7,nickname:'Nyx',name:'Nyx Silva',mode:'MOBA',role:'top',overall:45,organization:'rival',team:'team',country:'BR',birthDay:-6900,portraitIndex:0,estimateLow:70,estimateHigh:80,ceiling:80,attributes:Object.fromEntries(definitions.MOBA.map(key=>['moba_'+key,45]))};
const catalog={organizations:[{id:'rival',name:'Rival',code:'RIV',country:'BR',logo:'',reputation:50}],teams:[{id:'team',organization:'rival',name:'Rival',league:'league',academy:false,tier:2,global_rank:50}],leagues:[{id:'league',name:'Liga',discipline:'MOBA',tier:2,season:'2027',kind:'league',source:''}]};

test('notícias reais após compra/dispensa, perfil atual, recarga, backup e eventos sem repetição',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-news-')),path=join(dir,'career.sqlite');let db=new DatabaseSync(path);
 try{
   db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);db.exec(phaseOneSchema+negotiationSchema+competitionSchema+matchSchema+'PRAGMA user_version=8');
   db.prepare('INSERT INTO careers VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#ef123b','animals_wolf','2026',1);
   const world=[player,{...player,id:8,nickname:'Free',organization:null,team:null},...['jungle','mid','adc','support_moba'].map((role,index)=>({...player,id:10+index,role,organization:null,team:null}))];
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',42,generationVersion,JSON.stringify(world));
   let request=workerHarness(db,catalog);
   const list=()=>request('news',{careerId:'a',filter:{}});
   assert.equal((await list()).total,0);
   await request('submit-offer',{careerId:'a',playerId:7,offer:{...terms(45),transferFee:transferValue(player)}});
   const offered=(await request('negotiations','a'))[0];
   const inbox=await request('news-inbox',{careerId:'a'});
   assert.ok(inbox.decisions.some((item:any)=>item.id==='offer:'+offered.id&&item.target==='market:negotiations'));
   assert.deepEqual(inbox.decisions.map((item:any)=>item.deadline),inbox.decisions.map((item:any)=>item.deadline).sort((a:number,b:number)=>a-b));
   await request('confirm-offer',{careerId:'a',id:offered.id});
   const bought=await list();assert.ok(bought.items.some((n:any)=>n.playerId===7&&n.title.includes('transferido')));
   assert.ok(bought.items.some((n:any)=>n.summary.includes('Rival')));
   const daily=await request('news-day',{careerId:'a',day:1});
   assert.equal(daily.stories.filter((n:NewsItem)=>n.playerId===7&&n.origin==='contract').length,1);
   assert.ok(daily.stories.some((n:NewsItem)=>n.playerId===7&&n.kind==='confirmed'&&n.summary.includes('Rival')));
   await request('depart-player',{careerId:'a',playerId:7});
   const released=await list();assert.equal(released.items.filter((n:any)=>n.playerId===7).length,2);
   let players=await request('world-players','a');assert.equal(currentPlayerSituation(players.find((p:Player)=>p.id===7),await request('contracts','a'),{rival:'Rival'},'Aurora'),'Livre no mercado');
   await request('advance',{careerId:'a',expectedDay:1,days:1});
   await request('submit-offer',{careerId:'a',playerId:7,offer:terms(45)});
   const renewed=(await request('negotiations','a')).find((n:any)=>n.player_id===7&&['accepted','counter'].includes(n.state));
   await request('confirm-offer',{careerId:'a',id:renewed.id});
   players=await request('world-players','a');assert.equal(currentPlayerSituation(players.find((p:Player)=>p.id===7),await request('contracts','a'),{rival:'Rival'},'Aurora'),'Aurora');
   let day=2;for(let index=0;index<4;index++){day=(await request('advance',{careerId:'a',expectedDay:day,days:30})).career.day;}
   const before=await list();assert.deepEqual(await list(),before);const count=Number(db.prepare('SELECT COUNT(*) n FROM web_world_events').get()!.n);
   const transfer={id:'contract:star:'+day,day,category:'Mercado',title:'Chega um novo titular',summary:'Contratação confirmada',
     playerId:7,organizationId:'career',origin:'contract',kind:'confirmed',relevance:83};
   db.prepare('INSERT INTO web_news VALUES(?,?,?,?,?,?)').run('a',transfer.id,day,transfer.category,100000,JSON.stringify(transfer));
   const interviewId='market:'+transfer.id;
   assert.ok((await request('news-inbox',{careerId:'a'})).interviews.some((item:any)=>item.id===interviewId));
   const digest=await request('news-digest',{careerId:'a',from:day-2});
   assert.ok(digest.stories.some((item:any)=>item.id===transfer.id));
   await request('news-interview',{careerId:'a',interviewId,tone:'delegate'});
   await assert.rejects(request('news-interview',{careerId:'a',interviewId,tone:'ignore'}),/não está mais disponível/);
   const afterInterview=await list();
   db.close();db=new DatabaseSync(path);request=workerHarness(db,catalog);
   assert.deepEqual(JSON.parse(JSON.stringify(await list())),JSON.parse(JSON.stringify(afterInterview)));
   assert.ok(!(await request('news-inbox',{careerId:'a'})).interviews.some((item:any)=>item.id===interviewId));
   assert.ok((await request('news',{careerId:'a',filter:{channel:'messages'}})).items.some((item:any)=>item.id==='interview:'+interviewId&&item.title.includes('assessoria')));
   assert.equal(Number(db.prepare('SELECT COUNT(*) n FROM web_world_events').get()!.n),count);
   restoreWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind),(sql,bind=[])=>{db.prepare(sql).run(...bind);},()=>'copy');
   const restored=await request('news',{careerId:'copy',filter:{}});assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(afterInterview)));
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();if(!resolve(dir).startsWith(resolve(tmpdir(),'uem-news-')))throw Error('Diretório temporário inesperado.');rmSync(dir,{recursive:true,force:true});}
});
