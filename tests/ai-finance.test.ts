import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {schema} from '../src/game-core/career.ts';
import {contractSchema,type Player} from '../src/game-core/recruitment.ts';
import {competitionSchema} from '../src/game-core/competition-store.ts';
import {syncAiAccounts,payAiSalaries,aiCommercialProfiles,aiCanBuy,aiPurchase,aiHire,creditAiPrize} from '../src/game-core/ai-finance.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';

test('IA tem capital finito, paga folha sem duplicar, recebe prêmio uma vez e bloqueia compras impossíveis',()=>{
 const db=new DatabaseSync(':memory:');db.exec(schema+contractSchema+competitionSchema);
 db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',25000000,'#aabbcc','animals_wolf','2026',1)");
 const run=(sql:string,bind:(string|number)[]=[])=>{db.prepare(sql).run(...bind);};
 const read=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).get(...bind);
 const all=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).all(...bind);
 const player={id:7,organization:'rival',overall:45} as Player;
 syncAiAccounts(run,read,all,'a',[player],['rival'],1);
 const original=Number(read('SELECT balance FROM web_ai_finances')!.balance);
 payAiSalaries(run,all,'a',30);payAiSalaries(run,all,'a',30);
 assert.equal(read('SELECT balance FROM web_ai_finances')!.balance,original-220000);
 creditAiPrize(run,read,'a','rival','award1',30,1000000);creditAiPrize(run,read,'a','rival','award1',30,1000000);
 assert.equal(read('SELECT balance FROM web_ai_finances')!.balance,original-220000+1000000);
 assert.equal(aiCanBuy(read,'a','rival',player,100000000),false);
 assert.throws(()=>aiPurchase(run,read,'a','rival',player,100000000,31),/orçamento|Saldo/i);
 db.exec('UPDATE web_ai_finances SET balance=1');
 assert.equal(aiHire(run,read,'a','rival',player,31),false);
 payAiSalaries(run,all,'a',60);assert.equal(read('SELECT balance FROM web_ai_finances')!.balance,0);assert.ok(Number(read('SELECT arrears FROM web_ai_finances')!.arrears)>0);
 syncAiAccounts(run,read,all,'a',[player],['rival'],60);assert.equal(read('SELECT balance FROM web_ai_finances')!.balance,0);
 db.close();
});

test('receitas prospectivas priorizam folha e recuperam dívida sem duplicar o fechamento',()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-ai-finance-')),path=join(dir,'career.sqlite');
 let db=new DatabaseSync(path);db.exec(schema+contractSchema+competitionSchema);
 try{
   db.exec(`INSERT INTO careers VALUES('a','Aurora','AUR','BR','FPS','Normal',25000000,'#aabbcc','animals_wolf','2026',31);
     INSERT INTO web_ai_finances VALUES('a','rival',0,10000,45,220000);
     INSERT INTO web_ai_finances VALUES('a','elite',500000000,0,45,220000);
     INSERT INTO web_ai_finances VALUES('a','idle',0,0,45,0);`);
   const run=(sql:string,bind:(string|number)[]=[])=>{db.prepare(sql).run(...bind);};
   const read=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).get(...bind);
   const all=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).all(...bind);
   const catalog={organizations:[{id:'rival',reputation:30},{id:'elite',reputation:90},{id:'idle',reputation:30}],
     teams:[{organization:'rival',tier:4},{organization:'elite',tier:1}]} as WorldCatalog;
   const profiles=aiCommercialProfiles(catalog),close=()=>payAiSalaries(run,all,'a',60,profiles);
   close();
   const entries=all('SELECT * FROM web_ai_cash_events ORDER BY event_key');
   db.close();db=new DatabaseSync(path);
   close();
   assert.deepEqual(all('SELECT * FROM web_ai_cash_events ORDER BY event_key'),entries);
   assert.equal(read("SELECT arrears FROM web_ai_finances WHERE organization='rival'")?.arrears,0);
   assert.ok(entries.every(row=>row.day===60&&row.organization!=='idle'));
   assert.ok(Number(read("SELECT amount FROM web_ai_cash_events WHERE event_key='sponsor:elite:60'")?.amount)>
     Number(read("SELECT amount FROM web_ai_cash_events WHERE event_key='sponsor:rival:60'")?.amount));
   assert.equal(read('SELECT balance FROM careers')?.balance,25000000);
   run("UPDATE web_ai_finances SET balance=500000000 WHERE organization='rival'");
   assert.equal(aiCanBuy(read,'a','rival',{overall:99},0),false,'o caixa não autoriza folha incompatível com receitas');
   assert.equal(aiHire(run,read,'a','elite',{id:42,overall:45},61,{overall:45}),true);
   assert.equal(read("SELECT payroll FROM web_ai_finances WHERE organization='elite'")?.payroll,220000);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
