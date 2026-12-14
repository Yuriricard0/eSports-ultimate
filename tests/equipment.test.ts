import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {equipmentArtPaths,equipmentCatalog,equipmentCategories,setupTraining,sponsorKit} from '../src/game-core/equipment.ts';
import {developPlayer} from '../src/game-core/development.ts';
import {definitions} from '../src/game-core/attributes.ts';
import type {Player} from '../src/game-core/recruitment.ts';

test('catálogo mantém SKUs antigos, nomes únicos e progressão de preço por categoria',()=>{
 assert.equal(equipmentCatalog.length,250);
 assert.equal(new Set(equipmentCatalog.map(product=>product.id)).size,250);
 assert.equal(new Set(equipmentCatalog.map(product=>product.name)).size,250);
 for(const product of equipmentCatalog)for(const path of equipmentArtPaths(product))assert.ok(existsSync('public/'+path),path);
 for(const mode of ['moba','fps'])for(const category of Object.keys(equipmentCategories)){
   const line=equipmentCatalog.filter(product=>product.id.startsWith(mode+'-'+category+'-'));
   assert.equal(line.length,20);
   assert.equal(new Set(line.flatMap(equipmentArtPaths)).size,20);
   const models=line.filter(product=>!product.id.endsWith('-lan')).sort((a,b)=>a.price-b.price);
   const lan=line.find(product=>product.id.endsWith('-lan'))!;
   const equivalent=models.find(product=>product.id===lan.id.slice(0,-4))!;
   assert.equal(lan.price,equivalent.price);
   assert.equal(lan.training,equivalent.training);
   assert.deepEqual([...new Set(models.map(product=>product.tier))],[1,2,3,4]);
   assert.ok(models.every((product,i)=>product.training>(models[i-1]?.training??0)));
   assert.ok(models.every((product,i)=>Number.isSafeInteger(product.price)&&product.price>(models[i-1]?.price??0)));
 }
 assert.deepEqual(equipmentCatalog.filter(product=>product.price===0).map(product=>product.id),['moba-5','fps-5']);
 assert.equal(sponsorKit('s1:loomgear'),'moba-5');
 assert.equal(sponsorKit('s1:arcgear'),'fps-5');
});

test('eficiência usa a fração por peça e respeita modalidade, atleta e teto existente',()=>{
 const mouse={player_id:7,category:'mouse' as const,sku:'fps-mouse-4',unit:1};
 assert.equal(setupTraining('FPS',[mouse],7),.026/6);
 assert.equal(setupTraining('MOBA',[mouse],7),0);
 assert.equal(setupTraining('FPS',[mouse],8),0);
 assert.equal(setupTraining('FPS',Array.from({length:10},()=>mouse),7),.026/6);
 assert.equal(setupTraining('FPS',[{...mouse,category:'chair'}],7),0);
 assert.equal(setupTraining('FPS',[{...mouse,unit:0}],7),0);
 const kit=['mouse','keyboard','headset'] as const;
 const rows=kit.map(category=>({...mouse,category,sku:'fps-5'}));
 assert.equal(setupTraining('FPS',[...rows,...rows,mouse],7),.015);
});

test('compra revalida cotação e saldo, reverte falha no lançamento e ignora reenvio',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,[]);
   await request('list');
   db.exec("INSERT INTO careers(id,name,code,country,mode,difficulty,balance,color,symbol,created,day) VALUES('a','Aurora','AUR','BR','FPS','Normal',50000,'#aabbcc','animals_wolf','2026',1)");
   const order={careerId:'a',sku:'fps-mouse-3',quantity:2,expectedPrice:24960,orderId:'00000000-0000-0000-0000-000000000001'};
   const buy=(changes={})=>request('equipment-buy',{...order,...changes});
   const snapshot=()=>[db.prepare("SELECT balance FROM careers WHERE id='a'").get()!.balance,
     db.prepare('SELECT COALESCE(SUM(quantity),0) n FROM web_equipment_stock').get()!.n,
     db.prepare("SELECT COALESCE(SUM(amount),0) n FROM web_cash_events WHERE category='equipment'").get()!.n];
   await assert.rejects(buy({expectedPrice:24959}),/preço/i);
   await assert.rejects(buy({quantity:3}),/insuficiente/);
   await assert.rejects(buy({quantity:1.5}),/inválida/);
   db.exec("CREATE TEMP TRIGGER fail_purchase BEFORE INSERT ON web_cash_events BEGIN SELECT RAISE(ABORT,'falha simulada'); END");
   await assert.rejects(buy(),/falha simulada/);
   assert.deepEqual(snapshot(),[50000,0,0]);
   db.exec('DROP TRIGGER fail_purchase');
   await buy();await buy();
   assert.deepEqual(snapshot(),[80,2,-49920]);
 }finally{db.close();}
});

test('peças de um kit ficam reservadas por categoria e retornam ao estoque após saída',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,[],{players:[{id:7,mode:'FPS'},{id:8,mode:'FPS'}]});
   await request('list');
   db.exec(`INSERT INTO careers(id,name,code,country,mode,difficulty,balance,color,symbol,created,day) VALUES('a','Aurora','AUR','BR','FPS','Normal',50000,'#aabbcc','animals_wolf','2026',1);
   INSERT INTO web_contracts VALUES('a',7,'entry',0,10000,0,1,5),('a',8,'entry',0,10000,0,1,30);
   INSERT INTO web_equipment_stock VALUES('a','fps-5',1);`);
   const assign=(playerId:number,category:string,sku='fps-5')=>request('equipment-assign',{careerId:'a',playerId,category,sku});
   await assign(7,'mouse');
   await assert.rejects(assign(8,'mouse'),/unidade livre/);
   await assign(8,'keyboard');
   await assert.rejects(assign(8,'chair'),/incompatível/);
   db.exec("UPDATE careers SET day=6 WHERE id='a'");
   await assign(8,'mouse');
   assert.equal(db.prepare('SELECT COUNT(*) n FROM web_equipment_setup WHERE player_id=7').get()!.n,0);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM web_equipment_setup WHERE player_id=8').get()!.n,2);
   await assign(8,'mouse','');
   assert.equal(db.prepare('SELECT COUNT(*) n FROM web_equipment_setup').get()!.n,1);
   assert.equal(db.prepare('SELECT quantity FROM web_equipment_stock').get()!.quantity,1);
 }finally{db.close();}
});

test('setup melhora apenas o desenvolvimento nos ciclos de treino',()=>{
 const player={id:7,mode:'FPS',role:'entry',overall:50,ceiling:88,birthDay:-6800,
   attributes:Object.fromEntries(definitions.FPS.map(key=>['fps_'+key,50]))} as Player;
 const rows=Object.keys(equipmentCategories).map(category=>({
   player_id:7,category:category as keyof typeof equipmentCategories,unit:1,
   sku:['mouse','keyboard','headset'].includes(category)?'fps-5':'fps-'+category+'-4',
 }));
 const modifier=setupTraining('FPS',rows,7);
 assert.ok(modifier>0&&modifier<=.03);
 const plan={focus:'balanced' as const,fromDay:1,toDay:181,efficiency:1+modifier};
 assert.equal(developPlayer(player,1,1,[plan]),player);
 assert.ok(developPlayer(player,1,181,[plan]).overall>developPlayer(player,1,181).overall);
});
