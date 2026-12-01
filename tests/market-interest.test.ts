import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marketInterest} from '../src/game-core/market-interest.ts';

test('histórico oficial aumenta interesse e potencial oculto não altera a avaliação',()=>{
 const player={id:7,mode:'MOBA',role:'top',overall:70,estimateLow:null,estimateHigh:null,birthDay:-7000,organization:'career'};
 const buyer={reputation:65,academy:false};
 const unknown=marketInterest(player,buyer,60,7);
 const observed=marketInterest(player,buyer,60,7,{games:4,impact:2});
 assert.ok(observed>unknown);
 const hiddenTalent={...player,ceiling:100};
 assert.equal(marketInterest(hiddenTalent,buyer,60,7),unknown);
 assert.ok(marketInterest({...player,rankedPerformance:{points:2000,winRate:.6}},buyer,60,7)>unknown);
 assert.ok(marketInterest(player,buyer,60,7,{games:0,impact:0,priorGames:2})>unknown);
 assert.equal(marketInterest(player,buyer,80,7,{games:4,impact:2}),0);
});
import {marketApproaches,marketLimits,type Approach} from '../src/game-core/market-interest.ts';
import type {Player} from '../src/game-core/recruitment.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import type {ManagementPlan} from '../src/game-core/ai-management.ts';

test('limites valem para atleta da IA e do usuário e respeitam recusa e orçamento',()=>{
 const player={id:7,mode:'MOBA',role:'top',overall:70,estimateLow:70,birthDay:-7000,organization:'seller',team:'origin'} as Player;
 const catalog:WorldCatalog={
  leagues:[{id:'league',name:'Liga',discipline:'MOBA',tier:2,season:'2027',kind:'league',source:''}],
  organizations:[{id:'buyer',name:'Buyer',code:'BUY',country:'BR',logo:'',reputation:65}],
  teams:[{id:'target',name:'Buyer',organization:'buyer',league:'league',academy:false,tier:2,global_rank:0}],
 };
 const evidence=new Map([[7,{games:8,impact:2}]]);
 const simulate=(seed:number,owners:Map<number,number>,history:Approach[]=[],funded=true,day=70)=>
   marketApproaches([player],catalog,owners,evidence,history,seed,day,()=>funded,marketLimits);
 const seed=Array.from({length:10000},(_,i)=>i).find(i=>simulate(i,new Map()).length)!;
 assert.ok(Number.isInteger(seed));
 const ai=simulate(seed,new Map())[0],user=simulate(seed,new Map([[7,365]]))[0];
 assert.equal(ai.fee,user.fee);assert.equal(ai.seller,'seller');assert.equal(user.seller,'career');
 assert.equal(ai.expires-ai.day,7);
 assert.equal(simulate(seed,new Map(),[],false).length,0);
 assert.equal(simulate(seed,new Map(),[{...ai,day:20,state:'declined'}]).length,0);
 assert.equal(simulate(seed,new Map(),[{...ai,day:20,state:'expired'}]).length,1);
 assert.equal(simulate(seed,new Map(),[{...ai,day:68,state:'open',expires:82}]).length,0);
});

test('perfis disputam atletas diferentes e a carência crítica vem antes de buscar um reserva',()=>{
 const athlete=(id:number,org:string,role:string,overall:number,birthDay=-7200)=>({
   id,organization:org,team:org,mode:'MOBA',role,overall,estimateLow:overall,birthDay,country:'BR',
 }) as Player;
 const young=athlete(1,'seller','top',65,-6600),experienced=athlete(2,'seller','top',65,-10100);
 const squad=[young,experienced,athlete(3,'seller','top',77),...['jungle','mid','adc','support_moba']
   .map((role,index)=>athlete(10+index,'buyer',role,60)),
   athlete(30,'seller','jungle',63),athlete(31,'seller','jungle',72)];
 const catalog={organizations:[{id:'buyer',reputation:60},{id:'seller',reputation:70}],teams:[
   {id:'buyer',organization:'buyer',league:'l',tier:2},{id:'seller',organization:'seller',league:'l',tier:2}],
   leagues:[{id:'l',discipline:'MOBA'}]} as WorldCatalog;
 const accounts=new Map(['buyer','seller'].map(org=>[org,{balance:100_000_000,payroll:7_000_000,arrears:0}]));
 const evidence=new Map([[1,{games:2,impact:0}],[2,{games:6,impact:0}]]);
 const choose=(seed:number,profile:'formadora'|'competitiva',world=squad)=>{
   const plan:ManagementPlan={season:1,base:profile,profile,objective:'crescer',tier:2,openingOverall:60,misses:0};
   return marketApproaches(world,catalog,new Map(),evidence,[],seed,70,org=>org==='buyer',marketLimits,new Set(),
     {plans:new Map([['buyer',plan]]),accounts}).find(bid=>bid.organization==='buyer');
 };
 const seed=Array.from({length:2000},(_,index)=>index).find(index=>choose(index,'formadora')?.playerId===1&&choose(index,'competitiva')?.playerId===2);
 assert.notEqual(seed,undefined);
 const alternative=squad.filter(p=>!(p.organization==='buyer'&&p.role==='jungle')).concat(athlete(40,'buyer','top',80));
 assert.ok(Array.from({length:2000},(_,index)=>index).some(index=>choose(index,'formadora',alternative)?.playerId===30));
 assert.notEqual(choose(seed!,'formadora',squad.map(p=>p.id===1?{...p,aiTransferredOn:60}:p))?.playerId,1);
});
