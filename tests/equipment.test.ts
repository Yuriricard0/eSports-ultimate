import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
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
 assert.equal(setupTraining('FPS',Array.from({length:10},()=>mouse),7),.03);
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
