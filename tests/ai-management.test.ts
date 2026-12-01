import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {schema} from '../src/game-core/career.ts';
import {contractSchema,type Player} from '../src/game-core/recruitment.ts';
import {managementSchema,managementPlans,planManagement,reviewManagement,managementCandidateScore} from '../src/game-core/ai-management.ts';
import {maintainRosters} from '../src/game-core/market.ts';
import {aiHire} from '../src/game-core/ai-finance.ts';
import {roles} from '../src/game-core/attributes.ts';
import type {Season} from '../src/game-core/competitions.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';

test('clubes escolhem reforços diferentes e duas temporadas ruins mudam o plano sem ignorar o caixa',()=>{
 const db=new DatabaseSync(':memory:');
 try{
   db.exec(schema+contractSchema+managementSchema);
   db.exec("INSERT INTO careers VALUES('id','Teste','T','BR','FPS','Normal',0,'#aabbcc','animals_wolf','2026',1)");
   const run=(sql:string,bind:(string|number)[])=>{db.prepare(sql).run(...bind);};
   const read=(sql:string,bind:(string|number)[])=>db.prepare(sql).get(...bind);
   const all=(sql:string,bind:(string|number)[])=>db.prepare(sql).all(...bind);
   const orgs=['elite','academy','debt'];
   const catalog={organizations:orgs.map(id=>({id,reputation:id==='debt'?35:80})),
     teams:[...orgs.map(id=>({id,organization:id,league:'league',tier:id==='debt'?3:1})),
       {id:'youth',organization:'academy',league:'inactive',tier:4,academy:true}],
     leagues:[{id:'league',discipline:'FPS'}]} as WorldCatalog;
   for(const org of orgs)run('INSERT INTO web_ai_finances VALUES(?,?,?,?,?,?)',
     ['id',org,org==='debt'?0:100_000_000,org==='debt'?100_000:0,1,1_000_000]);
   const season=(number:number,titles?:string):Season=>({number,editions:[{id:'league',key:'league',mode:'FPS',
     prestige:'Regional',participants:orgs.map(id=>({id,organization:id,reputation:id==='debt'?35:80})),
     fixtures:[],champion:titles??null,finalOrder:titles?[titles,...orgs.filter(org=>org!==titles)]:[]}]} as Season);
   const player=(id:number,birthDay:number,team:string|null,role:string):Player=>({id,birthDay,team,organization:team,role,mode:'FPS',overall:75,country:'BR'} as Player);
   const vacancy=roles.FPS[0];
   const squad=orgs.flatMap((org,index)=>roles.FPS.slice(1).map((role,i)=>player(10+10*index+i,-9000,org,role)));
   const first=season(1);
   planManagement(run,all,'id',first,catalog,squad);
   const initial=managementPlans(all,'id');
   assert.equal(initial.get('academy')?.profile,'formadora');
   assert.equal(initial.get('elite')?.objective,'titulo');
   assert.equal(initial.get('debt')?.objective,'estabilizar');
   const youth=player(1,-6900,null,vacancy),veteran=player(2,-10300,null,vacancy);
   const pick=(org:string)=>{
     const subset={...catalog,teams:catalog.teams.filter(team=>team.id===org)};
     return maintainRosters([...squad,youth,veteran],subset,new Set(),1,
       (buyer,athlete)=>aiHire(run,read,'id',buyer,athlete,1),managementCandidateScore(initial))
       .find(athlete=>athlete.role===vacancy&&athlete.organization===org)?.id;
   };
   assert.equal(pick('academy'),1);
   assert.equal(pick('elite'),2);
   assert.equal(pick('debt'),undefined);
   const poor=season(1,'academy');
   const results=JSON.stringify(poor);
   reviewManagement(run,all,'id',poor,catalog,squad);
   reviewManagement(run,all,'id',poor,catalog,squad);
   assert.equal(JSON.stringify(poor),results);
   assert.equal(managementPlans(all,'id').get('elite')?.misses,1);
   planManagement(run,all,'id',season(2),catalog,squad,poor);
   assert.equal(managementPlans(all,'id').get('elite')?.profile,'competitiva');
   reviewManagement(run,all,'id',season(2,'academy'),catalog,squad);
   planManagement(run,all,'id',season(3),catalog,squad,season(2,'academy'));
   const adapted=managementPlans(all,'id').get('elite');
   assert.equal(adapted?.profile,'reconstrucao');
   assert.equal(adapted?.review?.season,2);
   assert.ok(adapted?.review?.weakRoles.includes(vacancy));
 }finally{db.close();}
});
