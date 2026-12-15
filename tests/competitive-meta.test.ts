import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {definitions,roles,type Mode} from '../src/game-core/attributes.ts';
import {adaptation,mastery,practiceMeta,observeRegion,type RegionForm} from '../src/game-core/competitive-meta.ts';
import {arenas,betweenPatches,patchAt,rulesFor,quarterOf} from '../src/game-core/patches.ts';
import {applyMatchConditions,simulateMatch,type MatchSide} from '../src/game-core/matches.ts';
import {playCompetitionFixture,simulateSeries,type Season,type Competition} from '../src/game-core/competitions.ts';
import {report} from '../src/game-core/meta-report.ts';
import {roundPositions} from '../src/app/arena-projection.ts';
import {workerHarness} from './helpers/worker-harness.ts';
import {restoreWebBackup} from '../src/game-core/backup.ts';
import type {Player} from '../src/game-core/recruitment.ts';

function teams(mode:Mode){
 return ['career','rival'].map((id,i)=>({id,name:id,code:id,region:i?'Europa':'América do Sul',logo:'',
   lineup:roles[mode].map((role,j)=>({role,startDay:1,player:{
     id:i*10+j+1,nickname:role,role,mode,overall:65,country:i?'PT':'BR',birthDay:-7600,portraitIndex:0,
     attributes:Object.fromEntries(definitions[mode].map(k=>[mode.toLowerCase()+'_'+k,65])),
     team:i?'rival':null,organization:i?'org':null,
   } as Player}))})) as [MatchSide,MatchSide];
}
test('vetos por região, integridade da rotação após treino e independência do registro',()=>{
 const sides=teams('FPS').reverse() as [MatchSide,MatchSide];
 const rules=rulesFor(patchAt('FPS',1,2)),before=JSON.stringify(rules);
 for(const slot of sides[0].lineup)practiceMeta(slot.player,rules);
 assert.equal(JSON.stringify(rules),before);
 const m=simulateSeries(sides,'FPS',1,3,7,{rules}).maps[0];
 const meta=m.meta!;
 assert.equal(meta.firstVeto,1);
 const sample={day:1,edition:'A',international:true,version:rules.patch.version,map:m.mapId,teams:meta.teams,winner:m.winner,
   strategies:m.strategies!,picks:[],bans:[],vetoes:meta.vetoes,firstVeto:meta.firstVeto};
 const stats=report([sample],'América do Sul','');
 assert.equal(stats.maps.get(meta.vetoes[0])?.bans,1);
 assert.equal(stats.maps.has(meta.vetoes[1]),false);
 rules.patch.notes.push('Alteração posterior');
 assert.ok(!meta.patch.notes.includes('Alteração posterior'));
});
test('meta trimestral pelo calendário civil, com ajustes reproduzíveis, lançamentos e correções limitadas',()=>{
 assert.equal(quarterOf(92),0);assert.equal(quarterOf(93),1);
 const last=15*365;
 const all=betweenPatches('MOBA',1,last,17);
 assert.deepEqual(all,betweenPatches('MOBA',1,last,17));
 assert.ok(all.some(p=>p.kind==='Correção emergencial'));
 assert.equal(new Set(all.map(p=>p.version)).size,all.length);
 assert.equal(rulesFor(all[0]).catalog.length,25);
 assert.equal(rulesFor(all.at(-1)!).catalog.length,35);
 assert.ok(all.every(p=>Object.values(p.boost).every(v=>Math.abs(v)<=6)));
 for(const p of all){
   const date=new Date(Date.UTC(2027,2,14+p.start));
   assert.equal(date.getUTCDate(),15);
   assert.equal(quarterOf(p.next),p.quarter+1);
   assert.equal(quarterOf(p.next-1),p.quarter);
 }
 assert.notDeepEqual(all[0],patchAt('MOBA',1,188));
});
test('draft aplica o ban, prioriza o domínio e guarda dez escolhas exclusivas sem alterar OVR',()=>{
 const sides=teams('MOBA'),rules=rulesFor(patchAt('MOBA',1,28));
 const mid=sides[0].lineup[2].player;
 mid.proficiency={focus:'nyxara',pool:{nyxara:{xp:68,wins:16,games:16}}};
 const result=simulateMatch('MOBA',1,sides,60,{rules,ban:'orvann'});
 const meta=result.meta!;
 assert.deepEqual(meta.bans,['orvann','nyxara']);
 assert.equal(new Set([...meta.bans,...meta.picks.map(p=>p.champion.id)]).size,12);
 const athlete=meta.picks.find(c=>c.playerId===mid.id)!;
 assert.equal(athlete.champion.role,'mid');
 const [trained]=applyMatchConditions([mid],result);
 assert.equal(trained.overall,mid.overall);
 assert.equal(trained.proficiency?.pool?.[athlete.champion.id].games,1);
 assert.equal(mid.proficiency?.pool?.[athlete.champion.id],undefined);
 assert.ok(adaptation(trained,rules.patch,1)>adaptation(mid,rules.patch,1));
 const form:RegionForm={};observeRegion(form,result,true);
 assert.ok(form.global&&form.Europa&&form['América do Sul']);
 assert.equal(mastery(mid,'nyxara'),100);
});
test('rotação FPS cobre sete arenas, vetos, MD5 e créditos independentes por round',()=>{
 const sides=teams('FPS'),seen=new Set<string>();
 for(const day of [1,190,370,560,750,940,1120]){
   const rules=rulesFor(patchAt('FPS',day,31));
   assert.equal(rules.maps.length,5);
   rules.maps.forEach(map=>seen.add(map.id));
   const veto=rules.maps[0].id;
   const series=simulateSeries(sides,'FPS',day,3,11,{rules,veto});
   assert.ok(series.maps.every(m=>m.mapId!==veto&&m.meta!.vetoes.includes(veto)));
   const final=simulateSeries(sides,'FPS',day,5,87,{rules});
   assert.equal(new Set(final.maps.map(m=>m.mapId)).size,final.maps.length);
   assert.throws(()=>simulateMatch('FPS',day,sides,9,{rules,mapId:arenas.find(m=>!rules.maps.includes(m))!.id}),/rotação/);
   for(const map of rules.maps){
     const m=simulateMatch('FPS',day,sides,1,{rules,mapId:map.id});
     for(const frame of m.roundFrames!){
       assert.equal(roundPositions(map,frame,m.stats,0,.6)?.length,10);
       for(const p of frame.purchases!){
         assert.ok(p.cost<=p.start);
         assert.equal(p.end,Math.min(12000,p.start-p.cost+p.reward));
         if([1,13].includes(frame.round))assert.equal(p.start,rules.patch.economy.initial);
       }
     }
   }
 }
 assert.equal(seen.size,7);
});
test('campeonato conserva o regulamento da estreia mesmo após rotação e mudança de temporada',()=>{
 const sides=teams('FPS');
 const game={id:'f',day:200,home:'career',away:'rival',phase:'final',round:1,bestOf:3,status:'scheduled',result:null};
 const edition={id:'cup',mode:'FPS',startDay:1,fixtures:[game],format:'knockout',participants:sides,finalOrder:[],champion:null} as unknown as Competition;
 const season={editions:[edition]} as Season;
 const result=playCompetitionFixture(season,'f',200,sides,16);
 assert.equal(result.maps[0].meta?.patch.version,'SD 1.1.0');
 const copy=JSON.stringify(result);
 assert.notDeepEqual(edition.rules!.patch.rotation,patchAt('FPS',200,16).rotation);
 simulateSeries(sides,'FPS',5500,5,16);
 assert.equal(JSON.stringify(result),copy);
});
for(const mode of ['MOBA','FPS'] as const)test(mode+' · treino individual, restauração de versão e caixa intacto',async()=>{
 const sides=teams(mode);
 const db=new DatabaseSync(':memory:');
 try{
   const catalog={teams:[{id:'rival',name:'Rival',organization:'org',league:'league',academy:false}],
     organizations:[{id:'org',name:'Rival',reputation:50,country:'PT',code:'RIV',logo:''}],leagues:[{id:'league',discipline:mode}]};
   const req=workerHarness(db,catalog);
   await req('list');
   const players=sides.flatMap(s=>s.lineup.map(l=>l.player));
   db.prepare("INSERT INTO careers VALUES('a','Aurora','AUR','BR',?,'Normal',5000000,'#aabbcc','animals_wolf','2026',1)").run(mode);
   db.prepare("INSERT INTO web_career_world VALUES('a',12,1,?)").run(JSON.stringify(players));
   for(const p of players.slice(0,5))db.prepare("INSERT INTO web_contracts VALUES('a',?,?,1,10000,0,1,365)").run(p.id,p.role);
   const rules=await req('meta-rules',{careerId:'a'});
   const focus=mode==='MOBA'?'nyxara':'mirage';
   await req('meta-focus',{careerId:'a',playerId:3,focus});
   await assert.rejects(req('meta-focus',{careerId:'a',playerId:3,focus:'inexistente'}),/indisponível/);
   const read=()=>JSON.parse(String(db.prepare("SELECT players FROM web_career_world WHERE career_id='a'").get()!.players));
   const p=read()[2],trained=practiceMeta(p,rules);
   assert.ok(mastery(trained,focus)>mastery(p,focus));
   const match=await req('prepare-match',{careerId:'a',opponentId:'rival'});
   const {result}=await req('play-match',{careerId:'a',id:match.id});
   assert.equal(result.meta.patch.version,rules.patch.version);
   assert.equal(db.prepare("SELECT balance FROM careers").get()!.balance,5000000);
   db.prepare('INSERT INTO web_meta_releases VALUES(?,?,?,?)').run('a',mode,1,JSON.stringify(rules));
   restoreWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind),(sql,bind=[])=>{db.prepare(sql).run(...bind);},()=> 'copy','a');
   const restored=await req('meta-state',{careerId:'copy'});
   assert.equal(JSON.stringify(restored.rules),JSON.stringify(rules));
   assert.equal(report(restored.samples,'','').games,0);
   assert.equal((await req('matches','copy'))[0].result.meta.patch.version,rules.patch.version);
 }finally{db.close();}
});

import {transferValue} from '../src/game-core/market.ts';

test('um mid só recebe vantagem por conhecer campeões da sua função',()=>{
 const mid=teams('MOBA')[0].lineup[2].player;
 const stats={xp:68,games:10,wins:7};
 mid.proficiency={pool:{nyxara:stats,orvann:stats}};
 const patch={...patchAt('MOBA',1),boost:{}};
 assert.equal(adaptation(mid,{...patch,boost:{orvann:3}},1),adaptation(mid,patch,1));
 assert.ok(adaptation(mid,{...patch,boost:{nyxara:3}},1)>adaptation(mid,patch,1));
});

test('o mercado valoriza domínio diversificado comprovado em jogos oficiais e ignora volume de amistosos',()=>{
 const p=teams('MOBA')[0].lineup[2].player,base=transferValue(p);
 const games={xp:68,games:40,wins:22};
 const tested={...games,official:5};
 p.proficiency={pool:{nyxara:games,iskell:games,virelo:games}};
 assert.equal(transferValue(p),base);
 p.proficiency={pool:{nyxara:tested,iskell:tested,virelo:tested}};
 assert.ok(transferValue(p)>base&&transferValue(p)<=base*1.08);
});

test('a escolha de ban da equipe visitante tem prioridade quando as duas equipes miram o mesmo campeão',()=>{
 const sides=teams('MOBA').reverse() as [MatchSide,MatchSide];
 const target=simulateMatch('MOBA',1,sides,19).meta!.bans[0];
 const meta=simulateMatch('MOBA',1,sides,19,{ban:target}).meta!;
 assert.equal(meta.bans[1],target);
 assert.notEqual(meta.bans[0],target);
});

test('domínio em mapas contabiliza separadamente a participação oficial',()=>{
 const sides=teams('FPS');
 const game={id:'play',day:1,home:'career',away:'rival',phase:'final',round:1,bestOf:1,status:'scheduled',result:null};
 const edition={id:'cup',mode:'FPS',startDay:1,fixtures:[game],format:'knockout',participants:sides,finalOrder:[],champion:null} as unknown as Competition;
 const result=playCompetitionFixture({editions:[edition]} as Season,'play',1,sides,16).maps[0];
 const [p]=applyMatchConditions([sides[0].lineup[0].player],result);
 assert.equal(p.proficiency?.pool?.[result.mapId!].official,1);
});

test('correção emergencial do FPS resolve custo superior a duas derrotas sem trocar mapas',()=>{
 const releases=betweenPatches('FPS',1,365*15,17);
 const corrections=releases.filter(p=>p.kind==='Correção emergencial');
 assert.ok(corrections.length);
 for(const patch of corrections){
   const before=releases[releases.indexOf(patch)-1];
   assert.ok(before.economy.full>2*before.economy.loss);
   assert.deepEqual(patch.rotation,before.rotation);
   assert.ok(patch.economy.full<=2*patch.economy.loss);
   assert.ok(patch.day-before.day<=7);
 }
});

test('estatística de mapa diferencia disputa doméstica de desempenho contra outra região',()=>{
 const teams=['Sul','Sul'].map(region=>({region,composition:'',edge:0,adaptation:60}));
 const sample={day:1,edition:'A',international:false,version:'1',map:'mirage',teams,winner:0,
   strategies:[],picks:[],bans:[],vetoes:[]};
 const visitor={...sample,international:true,teams:[teams[0],{...teams[1],region:'Norte'}]};
 const stats=report([sample,visitor],'Sul','').maps.get('mirage')!;
 assert.equal(stats.uses,2);
 assert.equal(stats.wins,1);
 assert.equal(stats.contested,1);
 assert.equal(report([sample,visitor],'Norte','').maps.get('mirage')!.wins,0);
});

test('treino automático desenvolve uma alternativa depois de atingir o teto',()=>{
 const p=teams('MOBA')[0].lineup[2].player;
 p.proficiency={pool:{nyxara:{xp:68,games:40,wins:27}}};
 const next=practiceMeta(p,rulesFor(patchAt('MOBA',1)));
 assert.equal(Object.keys(next.proficiency!.pool!).length,2);
 assert.equal(mastery(next,'nyxara'),100);
});
