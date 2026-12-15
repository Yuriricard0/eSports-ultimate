import {restoreWebBackup} from '../src/game-core/backup.ts';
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
import {generationVersion} from '../src/game-core/generation.ts';
import {transferValue} from '../src/game-core/market.ts';
import {marketApproaches,marketLimits,rivalAskingPrice} from '../src/game-core/market-interest.ts';

const base:Player={id:1,nickname:'A',name:'Player A',mode:'MOBA',role:'top',overall:45,organization:'rival',team:'team',country:'BR',birthDay:-7000,portraitIndex:0,estimateLow:50,estimateHigh:60,attributes:{},personality:'balanced'};
const players=[base,{...base,id:2,nickname:'B',role:'jungle'},...['top','jungle','mid','adc','support_moba'].map((role,index)=>({...base,id:10+index,role,organization:null,team:null})),{...base,id:20,nickname:'Livre',overall:40,organization:null,team:null}];
const catalog={organizations:[{id:'rival',name:'Rival',code:'RIV',country:'BR',logo:'',reputation:50}],teams:[{id:'team',organization:'rival',name:'Rival',league:'league',academy:false,tier:2,global_rank:50}],leagues:[{id:'league',name:'Liga',discipline:'MOBA',tier:2,season:'2027',kind:'league',source:''}]};

test('operações reais do worker preservam duas compras simultâneas e sobrevivem à reabertura',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-market-'));const path=join(dir,'test.sqlite');let db=new DatabaseSync(path);
 try{
   db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);db.exec(phaseOneSchema+negotiationSchema+'PRAGMA user_version=4');
   db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#aabbcc','animals_wolf','2026',1)");
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',42,generationVersion,JSON.stringify(players));
   let request=workerHarness(db,catalog);
   await Promise.all([1,2].map(playerId=>request('submit-offer',{careerId:'a',playerId,offer:{...terms(45),transferFee:transferValue(base)}})));
   const offers=await request('negotiations','a');
   await Promise.all(offers.map((offer:any)=>request('confirm-offer',{careerId:'a',id:offer.id})));
   const world=await request('world-players','a');
   assert.equal(world.find((p:Player)=>p.id===1).organization,null);
   assert.equal(world.find((p:Player)=>p.id===2).organization,null);
   assert.equal(world.filter((p:Player)=>p.team==='team').length,5);
   assert.equal((await request('contracts','a')).length,2);
   await request('renew-contract',{careerId:'a',playerId:1,salary:300000,days:180});
   const before=await request('market-moves','a');
   db.close();db=new DatabaseSync(path);request=workerHarness(db,catalog);
   assert.equal((await request('contracts','a')).find((c:any)=>c.player_id===1).end_day,545);
   assert.deepEqual(JSON.parse(JSON.stringify(await request('market-moves','a'))),JSON.parse(JSON.stringify(before)));
   const buyers=await request('sale-options',{careerId:'a',playerId:1});
   assert.ok(buyers.length);
   // Refusing/closing sale options has no side effects.
   assert.equal((await request('contracts','a')).length,2);
   await request('depart-player',{careerId:'a',playerId:1,team:buyers[0].team});
   assert.equal((await request('contracts','a')).length,1);
   assert.equal((await request('world-players','a')).find((p:Player)=>p.id===1).organization,'rival');
   const balance=Number(db.prepare('SELECT balance FROM careers').get()!.balance);
   db.exec('UPDATE careers SET balance=100');
   await assert.rejects(()=>request('submit-offer',{careerId:'a',playerId:20,offer:terms(40)}),/Saldo insuficiente/);
   assert.equal(Number(db.prepare('SELECT balance FROM careers').get()!.balance),100);
   db.prepare('UPDATE careers SET balance=?').run(balance);
   await request('submit-offer',{careerId:'a',playerId:20,offer:terms(40)});
   const open=(await request('negotiations','a')).find((n:any)=>n.player_id===20);
   await request('cancel-offer',{careerId:'a',id:open.id});
   assert.equal((await request('negotiations','a')).find((n:any)=>n.id===open.id).state,'cancelled');
   assert.equal((await request('contracts','a')).length,1);
   await request('submit-offer',{careerId:'a',playerId:20,offer:terms(40)});
   const next=(await request('negotiations','a')).find((n:any)=>n.player_id===20&&n.state==='accepted');
   await request('confirm-offer',{careerId:'a',id:next.id});
   assert.equal((await request('contracts','a')).length,2);
   await request('depart-player',{careerId:'a',playerId:20});
   assert.equal((await request('contracts','a')).length,1);
   assert.equal((await request('world-players','a')).find((p:Player)=>p.id===20).organization,null);
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{
   db.close();
   if(!resolve(dir).startsWith(resolve(tmpdir(),'uem-market-')))throw Error('Diretório temporário inesperado.');
   rmSync(dir,{recursive:true,force:true});
 }
});
test('ciclo de mercado é único por dia e a recusa sobrevive à recarga',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);db.exec(phaseOneSchema+negotiationSchema);
   db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#aabbcc','animals_wolf','2026',1)");
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',42,generationVersion,JSON.stringify(players));
   const request=workerHarness(db,catalog);
   await request('submit-offer',{careerId:'a',playerId:20,offer:terms(40)});
   const negotiation=(await request('negotiations','a'))[0];
   await request('confirm-offer',{careerId:'a',id:negotiation.id});
   await request('advance',{careerId:'a',expectedDay:1,days:7});
   await assert.rejects(()=>request('advance',{careerId:'a',expectedDay:1,days:7}));
   assert.equal(db.prepare('SELECT COUNT(*) count FROM web_ai_market_days').get()!.count,1);
   const data={organization:'rival',team:'team',name:'Rival',fee:20000,day:8,expires:22,seller:'career',role:'top',playerId:20,state:'open'};
   db.prepare('INSERT INTO web_ai_approaches VALUES(?,?,?,?,?)').run('a',8,'rival',20,JSON.stringify(data));
   assert.equal((await request('incoming-approaches','a')).length,1);
   await request('decline-approach',{careerId:'a',playerId:20,team:'team'});
   assert.equal((await workerHarness(db,catalog)('incoming-approaches','a')).length,0);
   assert.equal(JSON.parse(String(db.prepare('SELECT data FROM web_ai_approaches WHERE day=8').get()!.data)).state,'declined');
 }finally{db.close();}
});

test('transferência paga entre rivais debita e credita uma vez, preserva o elenco e publica só a venda concluída',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-rival-transfer-')),path=join(dir,'test.sqlite');
 let db=new DatabaseSync(path);
 try{
   db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);db.exec(phaseOneSchema+negotiationSchema);
   db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#aabbcc','animals_wolf','2026',6)");
   const buyer={...catalog.organizations[0],id:'buyer',name:'Buyer',reputation:55};
   const second={...buyer,id:'second-buyer',name:'Second'};
   const market={...catalog,organizations:[...catalog.organizations,buyer,second],teams:[...catalog.teams,
     {...catalog.teams[0],id:'buy-team',name:'Buyer',organization:'buyer'},
     {...catalog.teams[0],id:'second-team',name:'Second',organization:second.id}]};
   const reserve={...base,id:40,nickname:'Nova',overall:65,estimateLow:65};
   const starter={...base,id:41,nickname:'Titular',overall:75,estimateLow:75};
   const other=['jungle','mid','adc','support_moba'].map((role,index)=>({...base,id:50+index,role}));
   const squad=[reserve,starter,...other,...other.map(player=>({...player,id:player.id+10,team:'buy-team',organization:'buyer'})),
     ...other.map(player=>({...player,id:player.id+20,team:'second-team',organization:second.id}))];
   const accounts=new Map(market.organizations.map(org=>[org.id,{balance:100_000_000,arrears:0,payroll:7_000_000}]));
   const seed=Array.from({length:50000},(_,index)=>index).find(candidate=>{
     const bids=marketApproaches(squad,market,new Map(),new Map(),[],candidate,7,()=>true,marketLimits,new Set(),{plans:new Map(),accounts});
     return bids.some(bid=>bid.playerId===reserve.id&&bid.organization==='buyer')&&bids.some(bid=>bid.playerId===starter.id&&bid.organization===second.id);
   });
   assert.notEqual(seed,undefined);
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',seed!,generationVersion,JSON.stringify(squad));
   let request=workerHarness(db,market);
   await request('contracts','a');
   for(const [org,account] of accounts)db.prepare('INSERT INTO web_ai_finances VALUES(?,?,?,?,?,?)')
     .run('a',org,account.balance,account.arrears,6,account.payroll);
   assert.equal(rivalAskingPrice(starter,[reserve],7,{season:1,base:'competitiva',profile:'competitiva',
     objective:'titulo',tier:1,openingOverall:75,misses:0}),undefined);
   assert.equal(rivalAskingPrice(reserve,[],7),undefined);
   await request('advance',{careerId:'a',expectedDay:6,days:1});
   const rows=()=>db.prepare("SELECT * FROM web_ai_cash_events WHERE event_key LIKE 'purchase:%' OR event_key LIKE 'transfer:%' ORDER BY amount").all();
   const ledger=rows();
   assert.equal(ledger.length,2);assert.equal(Number(ledger[0].amount)+Number(ledger[1].amount),0);
   const balance=(org:string)=>Number(db.prepare('SELECT balance FROM web_ai_finances WHERE organization=?').get(org)?.balance);
   assert.equal(balance('buyer'),100_000_000+Number(ledger[0].amount));
   assert.equal(balance('rival'),100_000_000+Number(ledger[1].amount));
   const world=await request('world-players','a') as Player[];
   const signed=world.find(player=>player.id===reserve.id)!;
   assert.equal(world.filter(player=>player.id===reserve.id).length,1);
   assert.equal(signed.organization,'buyer');assert.equal(signed.aiContractEnd,371);
   assert.equal(signed.aiContractSalary,terms(signed.overall).salary);
   const payroll=(org:string)=>Number(db.prepare('SELECT payroll FROM web_ai_finances WHERE organization=?').get(org)?.payroll);
   assert.equal(payroll('buyer'),7_000_000+signed.aiContractSalary!);
   assert.equal(payroll('rival'),7_000_000-signed.aiContractSalary!);
   assert.ok(signed.history?.[0].description.includes('Buyer'));
   assert.equal(world.find(player=>player.id===starter.id)?.team,'team');
   const completed=JSON.parse(String(db.prepare('SELECT data FROM web_ai_approaches WHERE buyer=?').get(buyer.id)?.data));
   assert.ok(completed.profile);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM web_ai_management').get()?.n,0);
   const refusal=JSON.parse(String(db.prepare('SELECT data FROM web_ai_approaches WHERE buyer=?').get(second.id)?.data));
   assert.equal(refusal.state,'declined');assert.equal(refusal.decision,'elenco');
   assert.equal(balance(second.id),100_000_000);
   const news=()=>request('news',{careerId:'a',filter:{channel:'public'}});
   assert.equal((await news()).items.filter((item:{origin:string})=>item.origin==='ai-transfer').length,1);
   db.close();db=new DatabaseSync(path);request=workerHarness(db,market);
   await assert.rejects(request('advance',{careerId:'a',expectedDay:6,days:1}),/calendário já foi atualizado/);
   await request('advance',{careerId:'a',expectedDay:7,days:7});
   assert.deepEqual(rows(),ledger);
   assert.equal((await news()).items.filter((item:{origin:string})=>item.origin==='ai-transfer').length,1);
   db.exec("UPDATE careers SET day=371 WHERE id='a'");
   await request('advance',{careerId:'a',expectedDay:371,days:1});
   const afterExpiry=(await request('world-players','a') as Player[]).find(player=>player.id===reserve.id)!;
   assert.equal(afterExpiry.aiContractEnd,undefined);
   assert.equal(afterExpiry.aiContractSalary,undefined);
   assert.ok(afterExpiry.history?.some(entry=>entry.day===372&&entry.description.includes('Encerrou o contrato')));
   assert.deepEqual(rows(),ledger);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('propostas e contatos só revelam a resposta na data combinada, mesmo após recarga',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   let request=workerHarness(db,catalog);
   await request('list');
   db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#aabbcc','animals_wolf','2026',1)");
   const talent={...players.at(-1),id:21,status:'ranked'};
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',42,generationVersion,JSON.stringify([...players,talent]));
   const offer={careerId:'a',playerId:20,offer:terms(40),viaInbox:true};
   assert.equal(await request('submit-offer',offer),'waiting');
   const contact={careerId:'a',playerId:21};
   assert.equal((await request('contact-talent',contact))[0].interested,null);
   await assert.rejects(request('contact-talent',contact),/14 dias/);
   await assert.rejects(request('submit-offer',offer),/Aguarde/);
   const [row]=await request('negotiations','a');
   assert.equal(row.state,'waiting');assert.equal(row.counter_salary,0);
   assert.equal(row.reply_day,3);
   const sign=()=>request('confirm-offer',{careerId:'a',id:row.id});
   await assert.rejects(sign(),/Aguarde/);
   restoreWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind),(sql,bind=[])=>{db.prepare(sql).run(...bind);},()=> 'copy','a');
   const [restored]=await request('negotiations','copy');
   assert.equal(restored.state,'waiting');
   assert.equal(restored.reply_day,row.reply_day);
   assert.equal((await request('talent-chats',{careerId:'copy'}))[0].interested,null);
   request=workerHarness(db,catalog);
   db.exec('UPDATE careers SET day=2');
   assert.equal((await request('negotiations','a'))[0].state,'waiting');
   db.exec('UPDATE careers SET day=3');
   assert.equal((await request('talent-chats',contact))[0].interested,true);
   assert.equal((await request('negotiations','a'))[0].state,'accepted');
   await sign();assert.equal((await request('contracts','a')).length,1);
 }finally{db.close();}
});


test('save antigo mantém propostas abertas e permite assinar sem luvas pela caixa de entrada',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);
   db.exec(phaseOneSchema+negotiationSchema.replace('CHECK(bonus>=0)','CHECK(bonus>0)')+'PRAGMA user_version=4');
   db.exec(`INSERT INTO careers VALUES('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#aabbcc','animals_wolf','2026',1);
     INSERT INTO web_negotiations VALUES('prev','a',1,1,10,'accepted',1350000,260000,365,0,0,'ok');
     INSERT INTO web_offer_delivery VALUES('a','prev',3,500000);
     INSERT INTO web_transfer_quotes VALUES('a','prev','rival','team',500000);
     INSERT INTO web_negotiation_terms VALUES('a','prev','starter',450000,500000);`);
   db.prepare('INSERT INTO web_career_world VALUES(?,?,?,?)').run('a',42,generationVersion,JSON.stringify(players));
   const request=workerHarness(db,catalog);
   await request('submit-offer',{careerId:'a',playerId:20,offer:{...terms(40),days:730,bonus:0},viaInbox:true});
   const list=await request('negotiations','a');
   assert.equal(list.find((n:any)=>n.id==='prev').state,'waiting');
   const offer=list.find((n:any)=>n.player_id===20);
   assert.equal(offer.state,'waiting');
   db.exec('UPDATE careers SET day=4');
   await request('confirm-offer',{careerId:'a',id:offer.id});
   assert.equal(db.prepare('SELECT balance FROM careers').get()!.balance,100000000);
   assert.equal(db.prepare('SELECT bonus FROM web_contracts WHERE player_id=20').get()!.bonus,0);
   await request('confirm-offer',{careerId:'a',id:'prev'});
   assert.equal(db.prepare('SELECT balance FROM careers').get()!.balance,98150000);
   assert.equal(db.prepare('SELECT squad_role FROM web_contract_expectations WHERE player_id=1').get()!.squad_role,'starter');
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
});
