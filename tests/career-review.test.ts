import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {validateWebBackup} from '../src/game-core/backup.ts';
import {contractFixtures,contractParticipation,expectationDelta} from '../src/game-core/contract-expectations.ts';
import {marketUsage} from '../src/game-core/market-overview.ts';
import type {Season} from '../src/game-core/competitions.ts';
import {organizationSchedule} from '../src/game-core/career-agenda.ts';
import type {Career} from '../src/game-core/career.ts';

async function setup(){
 const db=new DatabaseSync(':memory:');
 const request=workerHarness(db,{organizations:[],teams:[],leagues:[]},{players:[]});
 await request('list');
 db.exec(`INSERT INTO careers VALUES('a','Aurora','AUR','BR','FPS','Normal',5000,'#ef123b','animals_wolf','2026',20);
 INSERT INTO web_career_world VALUES('a',123,1,'[]');
 INSERT INTO web_finance_state VALUES('a',1,5000);
 INSERT INTO web_contracts VALUES('a',42,'entry',1,10000,100,1,365);
 INSERT INTO web_sponsors VALUES('a','test','Aurora',12000,180,0,1,12,'accepted',11);`);
 return {db,request};
}

test('falha ao atualizar versão desfaz tanto a renomeação como o avanço e os pagamentos',async()=>{
 const {db,request}=await setup();
 db.exec("CREATE TRIGGER fail BEFORE INSERT ON web_save_metadata BEGIN SELECT RAISE(ABORT,'falha induzida'); END;");
 await assert.rejects(request('rename',{careerId:'a',name:'Nova Aurora'}),/falha induzida/);
 assert.equal(db.prepare('SELECT * FROM web_save_names').get(),undefined);
 const input={careerId:'a',expectedDay:20,days:30};
 await assert.rejects(request('advance',input),/falha induzida/);
 assert.equal(db.prepare('SELECT day FROM careers').get()?.day,20);
 assert.equal(db.prepare('SELECT * FROM web_cash_events').get(),undefined);
 assert.equal(db.prepare('SELECT * FROM web_payroll').get(),undefined);
 db.exec('DROP TRIGGER fail');
 await request('advance',input);
 assert.equal(db.prepare('SELECT day FROM careers').get()?.day,50);
 assert.ok(db.prepare('SELECT last_version FROM web_save_metadata').get()?.last_version);
 db.close();
});

test('a folha paga o disponível no vencimento e quita o restante na data do patrocínio',async()=>{
 for(const days of [30,1]){
   const {db,request}=await setup();
   for(let day=20;day<50;day+=days)await request('advance',{careerId:'a',expectedDay:day,days});
   const rows=db.prepare("SELECT day,amount FROM web_cash_events WHERE category='salary' ORDER BY day").all();
   assert.deepEqual(rows.map(r=>[r.day,r.amount]),[[30,-5000],[40,-5000]]);
   assert.equal(db.prepare('SELECT balance FROM careers').get()?.balance,7000);
   db.close();
 }
});

test('verificador rejeita atleta repetido dentro do mesmo universo',async()=>{
 const {db}=await setup();
 const validate=()=>validateWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind));
 db.prepare('UPDATE web_career_world SET players=?').run(JSON.stringify([{id:7},{id:7}]));
 assert.throws(validate,/repetidos/);
 db.prepare('UPDATE web_career_world SET players=?').run(JSON.stringify([{id:7},{id:8}]));
 assert.doesNotThrow(validate);
 db.close();
});

test('a proposta permanece válida no último dia e o resumo registra quando vence',async()=>{
 const {db,request}=await setup();
 db.exec("INSERT INTO web_negotiations VALUES('n','a',43,20,23,'counter',1000,1000,365,2000,2000,'counter')");
 const agenda=await request('dashboard-talent-agenda','a');
 const events=organizationSchedule({day:20} as Career,[],[],[],[{id:43,nickname:'Lua',mode:'FPS'}],[],agenda);
 assert.equal(events.find(event=>event.target==='market:pending')?.day,23);
 for(let day=20;day<23;day++)await request('advance',{careerId:'a',expectedDay:day,days:1});
 assert.equal(db.prepare('SELECT state FROM web_negotiations').get()?.state,'counter');
 await request('advance',{careerId:'a',expectedDay:23,days:7});
 const digest=await request('news-digest',{careerId:'a',from:23});
 assert.equal(digest.expiredOffers[0].id,'n');
 assert.equal(digest.expiredOffers.length,1);
 assert.equal((await request('news-digest',{careerId:'a',from:24})).expiredOffers.length,0);
 db.close();
});

test('W.O. sem mapa disputado não gera ausência contratual ou de mercado',()=>{
 const games=Array.from({length:5},(_,i)=>({home:'career',away:'x',result:{winner:'career',completedDay:i+1,
   ...(i===4?{administrative:'ineligible-lineup',maps:[]}:{maps:[{teams:[{id:'career'},{id:'x'}],stats:[{team:0,playerId:7,kills:2,assists:0,deaths:1}]}]})}}));
 const season={editions:[{mode:'FPS',registration:{players:[7]},fixtures:games}]} as unknown as Season;
 const usage=contractParticipation(contractFixtures(season,28),7,'FPS',1);
 assert.equal(usage.available,4);
 assert.equal(expectationDelta('star',usage,false),1);
 assert.equal(marketUsage([season],28,[{id:7,team:'career'}])[0][1].available,4);
});
