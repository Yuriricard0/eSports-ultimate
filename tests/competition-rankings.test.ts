import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCompetitionRankings,worldRegionalSlots} from '../src/game-core/competition-rankings.ts';
import {generateSeason,type Competition,type Participant,type Season} from '../src/game-core/competitions.ts';
import type {Career} from '../src/game-core/career.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';

const catalog:WorldCatalog={organizations:[],leagues:[],teams:[
 {id:'eu',organization:'eu',name:'Europa',league:'lec',academy:false,tier:1,global_rank:0},
 {id:'br',organization:'br',name:'Brasil',league:'cblol',academy:false,tier:1,global_rank:0},
]};
const team=(id:string):Participant=>({id,organization:id,name:id,code:id,logo:'',strength:99,reputation:100});
function edition(key:string,day:number,ids:string[],prestige:Competition['prestige']='Regional'):Competition{
 const [home,away]=ids;
 return {id:key,key,mode:'MOBA',region:'Global',name:key,prestige,prize:0,reputationGain:0,season:1,finalBestOf:3,format:'knockout',
   participants:ids.map(team),finalOrder:ids,champion:home,startDay:day,endDay:day,
   fixtures:[{id:key+':final',competitionId:key,day,season:1,home,away,phase:'final',round:1,bestOf:3,status:'completed',result:{winner:home,score:[2,0],maps:[],completedDay:day}}]};
}
const season=(number:number,startDay:number,editions:Competition[]):Season=>({number,year:2026+number,startDay,endDay:startDay+364,editions,notices:[]});
const career={mode:'MOBA',country:'BR',day:400};

test('ranking usa resultados datados, decai e separa escopo regional, mundial e prestígio',()=>{
 const first=season(1,1,[edition('cblol',30,['career','br']),edition('lec',40,['eu','br'])]);
 const second=season(2,366,[edition('moba_world',390,['eu','career','br'],'Internacional')]);
 const ranking=buildCompetitionRankings([second,first],career,catalog);
 assert.equal(ranking.regional.rows[0].organization,'career');
 assert.equal(ranking.world.rows[0].organization,'eu');
 assert.equal(ranking.world.rows.find(row=>row.organization==='career')!.results[0].name,'moba_world');
 assert.equal(ranking.regional.history.length,0);
 assert.equal(ranking.world.rows[0].previous,null);
 assert.equal(ranking.prestige[0].id,'lec');
 assert.ok(ranking.prestige[0].value<=100);
 assert.ok(ranking.prestige.every(row=>row.history.length===0));
 assert.equal(buildCompetitionRankings([second,first],{...career,day:1200},catalog).world.rows.length,0);
 const withoutWorld=buildCompetitionRankings([second,first],{...career,day:389},catalog);
 assert.ok(withoutWorld.prestige.every(row=>row.value===0));
});

test('a abertura persiste as posições observadas e as leituras preservam o quadro após recarga',()=>{
 const first=season(1,1,[edition('moba_world',350,['career','br'],'Internacional')]);
 const second=season(2,366,[edition('lec',720,['eu','br'])]);
 const fullCareer:Career={...career,id:'test',name:'Carreira',code:'CAR',difficulty:'Normal',balance:0,color:'#ffffff',symbol:'',created:'',day:730};
 const third=generateSeason(fullCareer,catalog,[],[],3,731,undefined,{},second,false,[first,second]);
 assert.ok(third.openingRankings);
 const reloaded:Season=JSON.parse(JSON.stringify(third));
 const before=JSON.stringify(reloaded.openingRankings);
 reloaded.editions=[edition('moba_world',735,['career','new','eu'],'Internacional')];
 const table=buildCompetitionRankings([reloaded,second,first],{...career,day:735},catalog);
 assert.equal(table.world.reference?.day,731);
 assert.equal(table.world.rows.find(row=>row.organization==='career')?.previous,2);
 assert.equal(table.world.rows.find(row=>row.organization==='eu')?.previous,1);
 assert.equal(table.world.rows.find(row=>row.organization==='new')?.previous,null);
 assert.equal(table.regional.rows.find(row=>row.organization==='career')?.previous,1);
 assert.equal(table.world.history.length,1);
 const archived=buildCompetitionRankings([reloaded],{...career,day:735},catalog);
 assert.equal(archived.world.rows.find(row=>row.organization==='career')?.previous,2);
 assert.equal(JSON.stringify(reloaded.openingRankings),before);
});

test('prestígio discrimina a melhor colocação de cada região por edição internacional',()=>{
 const world=edition('moba_world',390,['eu','career','br'],'Internacional');
 const s=season(1,1,[world,edition('cblol',389,['career','br'])]);
 const ranking=buildCompetitionRankings([s],{...career,day:390},catalog);
 const brazil=ranking.prestige.find(region=>region.id==='cblol')!;
 assert.equal(brazil.results?.length,1);
 assert.deepEqual(brazil.results.map(row=>[row.id,row.team,row.place,row.day]),[['moba_world','career',2,390]]);
 assert.equal(brazil.value,19);
 assert.equal(ranking.prestige[0].value,44);
 assert.equal(ranking.prestige.find(region=>region.id==='lck')!.results.length,0);
 assert.equal(buildCompetitionRankings([s],{...career,day:1121},catalog).prestige[0].results.length,0);
});

test('amistosos, classificações abertas e permanência não fabricam pontos',()=>{
 const unfinished=edition('cblol',200,['career','br']);
 unfinished.champion=null;
 const staged=season(1,1,[unfinished,edition('permanencia',201,['career','br'])]);
 staged.pyramid={elite:'cblol',access:'circuito_desafiante',playIn:'permanencia'};
 assert.deepEqual(buildCompetitionRankings([staged],career,catalog).world.rows,[]);
});

test('CS2 usa a região do circuito e ignora resultados de MOBA',()=>{
 const major={...edition('cs_major',390,['eu','career','br'],'Major'),mode:'FPS' as const};
 const regional={...catalog,teams:catalog.teams.map(team=>({...team,league:team.id==='eu'?'vrs_europa':'vrs_americas'}))};
 const ranking=buildCompetitionRankings([season(1,1,[major,edition('moba_world',399,['br','career'],'Internacional')])],{...career,mode:'FPS'},regional);
 assert.equal(ranking.region,'Américas');
 assert.equal(ranking.world.rows[0].organization,'eu');
 assert.equal(ranking.regional.rows[0].organization,'career');
 assert.ok(ranking.world.rows.every(row=>row.results.every(result=>result.id==='cs_major')));
});

test('prestígio só transfere uma vaga e mantém o total e a presença de cada região',()=>{
 const leagues=['cblol','lec','lck','lpl','lcs','lcp'];
 const fixed=worldRegionalSlots(leagues,[]);
 assert.ok(Object.values(fixed).every(slots=>slots===2));
 const results=[{id:'lec',value:100},{id:'cblol',value:72},{id:'lcp',value:10},{id:'lck',value:8},{id:'lpl',value:3},{id:'lcs',value:2}];
 const slots=worldRegionalSlots(leagues,results);
 assert.equal(slots.lec,3);
 assert.equal(slots.lcs,1);
 assert.equal(Object.values(slots).reduce((sum,count)=>sum+count,0),12);
 assert.deepEqual(worldRegionalSlots(leagues,[...results].reverse()),slots);
});
