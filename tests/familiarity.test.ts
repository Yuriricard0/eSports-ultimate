import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {definitions,roles,type Mode} from '../src/game-core/attributes.ts';
import {affinity,affinityFactors,chemistryPairs,collectiveScore} from '../src/game-core/team-analysis.ts';
import {teamChemistry} from '../src/game-core/development.ts';
import {recordPartnerships,closestPartners,sharedRecord,rosterLinks} from '../src/game-core/familiarity.ts';
import {matchStrength,simulateMatch,type MatchSide,type MatchResult} from '../src/game-core/matches.ts';
import {reinforcementPreview} from '../src/game-core/reinforcement-preview.ts';
import type {Player,Contract} from '../src/game-core/recruitment.ts';

function team(mode:Mode,offset=0,rating=65){
 return roles[mode].map((role,i)=>({id:offset+i,nickname:'P'+(offset+i),role,mode,overall:rating,birthDay:-7300,country:'BR',portraitIndex:0,
  attributes:Object.fromEntries(definitions[mode].map(k=>[mode.toLowerCase()+'_'+k,rating]))} as Player));
}
const lineup=(players:Player[],startDay=1)=>players.map(player=>({player,startDay,role:player.role}));
const side=(players:Player[],id='home',start=1):MatchSide=>({id,name:id,logo:'',code:id,lineup:lineup(players,start)});
const map=(players:Player[],day:number)=>({day,mode:players[0].mode,stats:players.map((p,i)=>({playerId:p.id,team:i<5?0:1}))} as MatchResult);

for(const mode of ['MOBA','FPS'] as const){
 test(mode+' · dez pares por time, simetria, adversários e mapas de uma série',()=>{
  const pool=[...team(mode),...team(mode,10)];
  const game=simulateMatch(mode,10,[side(pool.slice(0,5)),side(pool.slice(5),'ai')],471);
  const updated=recordPartnerships(pool,[game,game,game],'s1:g1',10);
  assert.equal(recordPartnerships(updated,[game],'s1:g1',10),updated);
  assert.equal(updated.reduce((n,p)=>n+Object.keys(p.partnerships??{}).length,0),20);
  assert.equal(sharedRecord(updated[0],updated[5],10),undefined);
  assert.equal(sharedRecord(updated[1],updated[0],10)?.[0],1);
  assert.equal(sharedRecord(updated[1],updated[0],9),undefined);
  assert.equal(closestPartners(updated,10,10).length,4);
  assert.equal(closestPartners(updated,14,10).length,4);
  assert.equal(affinity(updated[1],updated[0],9,10),affinity(updated[0],updated[1],9,10));
  const links=chemistryPairs(lineup(updated.slice(0,5)),10);
  assert.equal(links.length,10);
  assert.equal(links.filter(r=>r.roleBonus===8).length,2);
  assert.ok(links.every(r=>r.series===1&&r.practice<1.4&&r.level==='Em desenvolvimento'));
  assert.equal(collectiveScore(links),teamChemistry(lineup(updated.slice(0,5)),10));
  assert.deepEqual(updated.map(p=>p.overall),pool.map(p=>p.overall));
  assert.ok(pool.every(p=>!p.partnerships));
 });
 test(mode+' · 1, 5, 10 e 25 temporadas, equilíbrio e retornos decrescentes',()=>{
  const fresh=team(mode);
  let pool=fresh,atTen=0,previous=0;
  const checkpoints:number[]=[];
  for(let year=1;year<=25;year++)for(let week=1;week<=30;week++){
   const day=(year-1)*365+week*10;
   pool=recordPartnerships(pool,[map(pool,day)],year+':'+week,day);
   const r=affinityFactors(pool[0],pool[1],day-1,day);
   assert.ok(r.practice>=previous&&r.practice<42&&r.practice+r.tenure<=55);
   if(year===1&&week===10){atTen=r.practice;assert.equal(r.familiarity,'Desenvolvida');}
   if(year===1&&week===20)assert.ok(r.practice-atTen<atTen);
   previous=r.practice;
   if(week===30&&[1,5,10,25].includes(year)){
     const pairs=chemistryPairs(lineup(pool),day);
     assert.ok(pairs.every(r=>r.series===year*30&&r.score<=100&&r.score===Math.min(100,Math.round(25+r.collective+r.roleBonus+r.styleBonus+r.tenure+r.practice))));
     const established=matchStrength(side(pool),mode,day),newTeam=matchStrength(side(fresh,'home',day),mode,day);
     assert.ok(established-newTeam<=2.751);
     assert.ok(matchStrength(side(team(mode,20,75),'rival',day),mode,day)>established);
     checkpoints.push(teamChemistry(lineup(pool),day)!);
     pool=JSON.parse(JSON.stringify(pool));
   }
  }
  assert.equal(checkpoints[2],checkpoints[3]);
  const pairs=chemistryPairs(lineup(pool),9500);
  assert.ok(pairs.every(r=>r.weight<120&&r.weight>0&&r.series===750));
  assert.ok(chemistryPairs(lineup(fresh),9500).every(r=>r.practice===0&&r.tenure<=13));
  const game=()=>simulateMatch(mode,9500,[side(pool),side(team(mode,20),'rival')],56);
  assert.deepEqual(game(),game());
 });
}
test('atletas sem mapa compartilhado, aposentados e outras modalidades ficam de fora',()=>{
 const players=team('MOBA');
 const source=[...players,{...players[0],id:7,status:'retired' as const},team('FPS',8)[0]];
 const a=map([source[0],source[1],source[5],source[6]],1),b=map([source[1],source[2]],1);
 const pool=recordPartnerships(source,[a,b],'a',1);
 assert.equal(sharedRecord(pool[0],pool[2],1),undefined);
 assert.equal(sharedRecord(pool[0],pool[5],1),undefined);
 assert.equal(affinity(pool[0],pool[6],900),0);
 assert.equal(recordPartnerships(pool,[map(players,3)],'future',2),pool);
 assert.equal(closestPartners(pool,1,1).length,2);
 assert.equal(chemistryPairs(lineup([source[0],source[6]]),1).length,0);
});
test('trocas preservam somente os vínculos relevantes e a prévia do mercado reconhece o retorno',()=>{
 const base=team('MOBA',-5);
 let pool=base;
 for(let i=1;i<=40;i++)pool=recordPartnerships(pool,[map(pool,i)],'game'+i,i);
 for(const changes of [1,2]){
   const mixed=[...team('MOBA',10).slice(0,changes),...pool.slice(changes)];
   const links=chemistryPairs(lineup(mixed),41);
   assert.equal(links.filter(r=>r.series===40).length,changes===1?6:3);
   assert.ok(links.every(r=>r.series===40||r.series===0));
 }
 const candidate=pool[0],owned=pool.slice(1);
 const contracts=owned.map(p=>({player_id:p.id,starter:1,start_day:1,end_day:1500,salary:1000})) as Contract[];
 const preview=reinforcementPreview('MOBA',1000,pool,contracts,candidate,{salary:5000,days:365,bonus:0});
 const returning=affinityFactors(candidate,owned[0],0,1000);
 assert.ok(returning.weight>0&&returning.weight<40);
 assert.equal(preview?.projectedChemistry,teamChemistry([...lineup(owned),...lineup([candidate],1000)],1000));
 assert.equal(Object.keys(rosterLinks(candidate,new Set([owned[0].id]))!).length,1);
 assert.equal(rosterLinks(candidate,new Set()),undefined);
});
test('compatibilidade baixa não recebe excelência por longevidade ou Overall',()=>{
 const pool=team('MOBA',0,15).map(p=>({...p,overall:99}));
 const [a,b]=pool;
 const low=affinityFactors({...a,partnerships:{'MOBA:1':[120,1000,120,['x']]}},b,999,1000);
 assert.equal(low.level,'Moderada');
 assert.equal(low.collective,-8.4);
 const high=team('MOBA',0,85);
 assert.equal(affinityFactors({...high[3],partnerships:{'MOBA:4':[120,1000,120,['x']]}},high[4],999,1000).level,'Excelente');
});
test('atualização localizada entre milhares de jogadores',()=>{
 const pool=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];
 const starters=pool.filter(p=>p.mode==='MOBA').slice(0,10);
 const start=performance.now();
 const result=recordPartnerships(pool,[map(starters,1)],'local',1);
 assert.equal(result.filter((p,i)=>p!==pool[i]).length,8);
 console.log(pool.length,'jogadores, uma série em',Math.round(performance.now()-start),'ms');
});
