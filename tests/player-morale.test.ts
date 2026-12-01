import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';

test('perfil lê somente partidas disputadas pelo atleta e mudanças registradas na carreira ativa',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,{organizations:[],teams:[],leagues:[]});
   await request('list');
   const insert=db.prepare("INSERT INTO careers VALUES(?,'Aurora','AUR','BR','FPS','Normal',25000000,'#ef123b','animals_wolf','2026',100)");
   insert.run('a');insert.run('b');
   const match=(day:number,winner:number,playerId=42)=>({day,winner,stats:[{playerId,team:0}]});
   const friendly=db.prepare("INSERT INTO web_matches VALUES(?,?,'rival','FPS',?,0,?)");
   friendly.run('a','f1',42,JSON.stringify(match(42,0)));
   friendly.run('a','f2',40,JSON.stringify(match(40,0)));
   friendly.run('a','f3',70,JSON.stringify(match(70,0,99)));
   friendly.run('b','f4',80,JSON.stringify(match(80,0)));
   const fixtures=[{result:{completedDay:92,maps:[match(92,1),match(92,0)]}},
     {result:{completedDay:93,administrative:'ineligible-lineup',maps:[]}},
     {result:{completedDay:101,maps:[match(101,1)]}}];
   db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify({editions:[{fixtures}]}));
   db.exec("INSERT INTO web_world_events VALUES('a','mood:55',55,42,'morale',-2),('a','mood:70',70,99,'morale',3),('b','mood:71',71,42,'morale',3)");
   const before=db.prepare('SELECT total_changes() changes').get()?.changes;
   const result=await request('player-morale',{careerId:'a',playerId:42});
   assert.deepEqual(JSON.parse(JSON.stringify(result)),{wins:2,losses:1,events:[{day:55,delta:-2}]});
   assert.equal(db.prepare('SELECT total_changes() changes').get()?.changes,before);
   assert.deepEqual(JSON.parse(JSON.stringify(await request('player-morale',{careerId:'a',playerId:1}))),{wins:0,losses:0,events:[]});
 }finally{db.close();}
});
