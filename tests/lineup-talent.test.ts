import {test} from 'node:test';
import assert from 'node:assert/strict';
import {definitions,roles,type Mode} from '../src/game-core/attributes.ts';
import {lineupIssues,previewLineup} from '../src/game-core/lineup-favorites.ts';
import {teamChemistry} from '../src/game-core/development.ts';
import {rankedReady,leavesRanked,talentMove} from '../src/game-core/talent-development.ts';
import {maintainRosters} from '../src/game-core/market.ts';
import {recordSeries} from '../src/game-core/career-motivation.ts';
import {playerMilestones} from '../src/game-core/player-milestones.ts';
import type {Player} from '../src/game-core/recruitment.ts';

function roster(mode:Mode){
 return Array.from({length:7},(_,i)=>({
   id:i+1,nickname:'P'+i,country:'BR',mode,role:roles[mode][i%5],overall:i<5?60:70,
   birthDay:-6400,organization:null,team:null,
   attributes:Object.fromEntries(definitions[mode].map(k=>[mode.toLowerCase()+'_'+k,i<5?60:70])),
   partnerships:i===0?{[mode+':2']:[75,10,75,[]]}:{}
 } as Player));
}
for(const mode of ['MOBA','FPS'] as const){
 const players=roster(mode);
 const contracts=players.map(p=>({player_id:p.id,starter:Number(p.id<=5),start_day:1,end_day:500,salary:100,academy:0}));
 test(mode+' · prévias individuais e coletivas preservam a carreira e usam a química real',()=>{
   const snapshot=structuredClone({players,contracts});
   for(const ids of [[1,2,3,4,5],[6,2,3,4,5],[6,7,3,4,5]]){
     const result=previewLineup(mode,50,players,contracts,ids);
     assert.equal(result.changes.length,ids.filter(id=>id>5).length);
     assert.equal(result.before.chemistry,teamChemistry(players.slice(0,5).map(player=>({player,startDay:1})),50));
     assert.equal(result.after.chemistry,teamChemistry(ids.map(id=>({player:players[id-1],startDay:1})),50));
     if(ids.includes(6))assert.ok(result.differences.some(d=>d.was?.left.id===1&&d.pair.left.id===6));
   }
   const comparison=previewLineup(mode,50,players,contracts,[6,7,3,4,5],[6,2,3,4,5]);
   assert.equal(comparison.changes.length,1);
   assert.equal(comparison.changes[0].incoming.id,7);
   assert.deepEqual({players,contracts},snapshot);
 });
 test(mode+' · elegibilidade por função, vínculo, situação e modalidade',()=>{
   const ids=[1,2,3,4,5];
   const issues=(p=players,c=contracts)=>lineupIssues(ids,mode,p,c,50).join(' ');
   assert.equal(issues(),'');
   assert.match(issues(players,contracts.slice(1)),/fora do elenco/);
   assert.match(issues(players,[{...contracts[0],end_day:40},...contracts.slice(1)]),/ativo/);
   assert.match(issues([{...players[0],status:'retired'},...players.slice(1)]),/aposentado/);
   assert.match(issues([{...players[0],mode:mode==='MOBA'?'FPS':'MOBA'},...players.slice(1)]),/modalidade/);
   assert.match(issues([{...players[0],role:players[1].role},...players.slice(1)]),/função/);
   assert.ok(lineupIssues([1,2,3,4,4],mode,players,contracts,50).length);
 });
}

const prospect={...roster('MOBA')[0],status:'ranked',journey:{entered:1,initial:60},rankedPerformance:{points:2100,winRate:59}} as Player;
test('exposição precoce, gradual, tardia e permanência sem crescimento',()=>{
 const quiet={...prospect,rankedPerformance:{points:1500,winRate:52}};
 assert.equal(rankedReady(prospect,89),false);
 assert.ok(rankedReady(prospect,91));
 assert.ok(rankedReady({...quiet,overall:62},181));
 assert.equal(rankedReady(quiet,1400),false);
 assert.ok(rankedReady({...quiet,overall:61},1400));
 assert.equal(leavesRanked(quiet,22),false);
 assert.equal(leavesRanked(quiet,24),true);
});
test('IA respeita vaga, orçamento e prioridade. Apenas participação registra estreia',()=>{
 const catalog={leagues:[{id:'l',discipline:'MOBA'}],organizations:[{id:'a',reputation:60}],teams:[{id:'t',organization:'a',name:'Alpha',tier:3,league:'l'}]};
 const hire=(ok:boolean)=>maintainRosters([prospect,{...prospect,id:8}],catalog as any,new Set(),100,()=>ok,(_,p)=>p.id===8?3:0);
 assert.equal(hire(false)[1].status,'ranked');
 const team=hire(true);
 assert.deepEqual(team,hire(true));
 assert.equal(team[0].status,'ranked');
 assert.equal(team[1].journey?.firstHire,100);
 assert.deepEqual(maintainRosters(team,catalog as any,new Set(),120),team);
 const played=recordSeries(team,{} as any,{maps:[{stats:[{playerId:8}]}],completedDay:150} as any);
 assert.equal(played[0].journey?.debut,undefined);
 assert.equal(played[1].journey?.debut,150);
 const move=talentMove(played[1],300,'b','Transferência',1,true);
 assert.equal(move.journey?.transfer,300);
 assert.equal(move.journey?.firstHire,100);
 assert.equal(move.journey?.bestTier,1);
 const history=playerMilestones({...played[1],...move},[],301);
 assert.ok(history.some(row=>row.text.includes('3 → 1')));
 assert.equal(history.filter(row=>row.text.includes('Entrada na Ranked')).length,1);
});
