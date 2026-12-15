import {samplePlayer} from '../src/game-core/moba-tracking.ts';
import {projectArena,roundPositions,valleyTrack,valleyEvent} from '../src/app/arena-projection.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {definitions,roles,type Mode} from '../src/game-core/attributes.ts';
import {simulateSeries} from '../src/game-core/competitions.ts';
import {simulateMatch,type MatchSide} from '../src/game-core/matches.ts';
import type {Player} from '../src/game-core/recruitment.ts';
import {mapAffinity,mobaPhaseAt,opponentHistory,preferredStrategy,roleRatings,tacticalMaps} from '../src/game-core/match-tactics.ts';

function side(mode:Mode,id:string,offset:number,strong:string[]=[]):MatchSide{
 return {id,name:id,code:id,logo:'',lineup:roles[mode].map((role,index)=>({role,startDay:1,player:{
   id:offset+index,nickname:role,role,mode,overall:60,portraitIndex:-1,
   attributes:Object.fromEntries(definitions[mode].map(key=>[mode.toLowerCase()+'_'+key,strong.includes(key)?85:60])),
 } as Player}))};
}

test('MOBA registra apenas as fases alcançadas, objetivos e o plano escolhido',()=>{
 const teams:[MatchSide,MatchSide]=[side('MOBA','career',1),side('MOBA','rival',100,['vision','objectives'])];
 assert.equal(preferredStrategy(teams[1],'MOBA'),'objectives');
 const results=[...Array(40)].map((_,seed)=>[
   simulateMatch('MOBA',30,teams,seed,{strategy:'early'}),simulateMatch('MOBA',30,teams,seed,{strategy:'scaling'}),
 ]);
 assert.ok(results.some(([early,late])=>JSON.stringify(early.phases)!==JSON.stringify(late.phases)));
 const result=results[0][0];
 assert.ok(results.some(([row])=>row.phases?.length===2));
 assert.ok(results.some(([row])=>row.phases?.length===3));
 for(const [row] of results){
   assert.equal(row.phases?.at(-1)?.phase,mobaPhaseAt(row.durationMinutes));
   assert.ok(row.mobaFrames?.every(frame=>frame.phase===mobaPhaseAt(frame.at)));
   const counts=[0,0];let leader:number|null=null;
   for(const event of row.events.filter(event=>event.kind==='objective')){
     counts[event.team]++;
     const changed=counts[event.team]>counts[1-event.team]&&leader!==null&&leader!==event.team;
     assert.equal(row.events.some(e=>e.kind==='comeback'&&e.at===event.at),changed);
     if(counts[event.team]>counts[1-event.team])leader=event.team;
   }
 }
 assert.equal(result.mobaFrames?.filter(row=>row.objective).length,5);
 assert.ok(result.stats.every(row=>row.rating!==undefined&&row.rating>=1&&row.rating<=10));
 assert.ok(result.stats.filter(row=>row.role==='jungle').some(row=>row.contribution!>0));
 for(const row of result.stats)assert.equal(row.contribution,result.roleActions?.filter(action=>action.playerId===row.playerId).length);
 assert.ok(result.roleActions?.every(action=>result.events.some(event=>event.at===action.at&&event.kind==='objective')));
});

test('preferência histórica considera a modalidade, a data e o lado da equipe sem alterar os registros',()=>{
 const teams:[MatchSide,MatchSide]=[side('FPS','career',1),side('FPS','rival',100)];
 const old=simulateMatch('FPS',10,teams,1,{mapId:'nuke'});
 const future=simulateMatch('FPS',20,teams,2,{mapId:'mirage'});
 const archived={...old,day:7,mapId:'removed',mapSnapshot:{...old.mapSnapshot!,id:'removed',name:'Mapa arquivado'},strategies:undefined};
 const games=[future,old,archived,{...old,mode:'MOBA' as const}],before=JSON.stringify(games);
 const history=opponentHistory(games,'rival','FPS',12);
 assert.equal(history.played,2);assert.equal(history.knownPlans,1);
 assert.deepEqual([history.first,history.last],[7,10]);
 assert.deepEqual(history.strategies,[[old.strategies![1],1]]);
 assert.ok(history.maps.some(map=>map.name==='Mapa arquivado'));
 assert.equal(JSON.stringify(games),before);
});

test('o mapa desempata escolhas da IA com encaixe equivalente, sem mudar atributos ou somar bônus',()=>{
 const lineup=side('FPS','rival',10,['aim','angles','coordination','execution']);
 const mirage=tacticalMaps.find(m=>m.id==='mirage')!,inferno=tacticalMaps.find(m=>m.id==='inferno')!;
 assert.equal(preferredStrategy(lineup,'FPS',mirage),'picks');
 assert.equal(preferredStrategy(lineup,'FPS',inferno),'execution');
});

test('a nota registrada corresponde às contribuições individuais e oportunidades da partida',()=>{
 for(const mode of ['MOBA','FPS'] as const){
   const result=simulateMatch(mode,1,[side(mode,'career',1),side(mode,'rival',100)],9);
   for(const stat of result.stats){
     const [k,a,d,r]=roleRatings[stat.role],scale=mode==='FPS'?24/result.roundFrames!.length:1;
     const contribution=result.roleActions!.filter(event=>event.playerId===stat.playerId).length;
     const raw=5.5+scale*(stat.kills*k+stat.assists*a-stat.deaths*d+contribution*r)+(stat.team===result.winner?.3:0);
     assert.equal(stat.rating,Math.round(Math.max(1,Math.min(10,raw))*100)/100);
   }
 }
});

test('CS2 usa afinidade real, registra todos os rounds e varia mapas sem repetir na série',()=>{
 const teams:[MatchSide,MatchSide]=[side('FPS','career',1,['map','reading','execution']),side('FPS','rival',100)];
 const nuke=tacticalMaps.find(row=>row.id==='nuke')!,mirage=tacticalMaps.find(row=>row.id==='mirage')!;
 assert.ok(mapAffinity(teams[0],nuke)>mapAffinity(teams[0],mirage));
 for(const bestOf of [1,3,5] as const){
   const series=simulateSeries(teams,'FPS',31,bestOf,42,{strategy:'control'});
   assert.equal(new Set(series.maps.map(row=>row.mapId)).size,series.maps.length);
   assert.ok(series.maps.length<=bestOf);
   for(const map of series.maps){
     assert.equal(map.strategies?.[0],'control');
     assert.equal(map.roundFrames?.length,map.score[0]+map.score[1]);
     assert.ok(map.roundFrames!.every(row=>new Set(row.alive).size===row.alive.length));
     for(const frame of map.roundFrames!){
       const moments=frame.moments!;
       assert.equal(moments[0].alive.length,10);
       assert.deepEqual(moments.at(-1)?.alive,frame.alive);
       assert.equal(moments.at(-1)?.bomb,frame.bomb);
       assert.equal(moments.at(-1)!.score.reduce((sum,n)=>sum+n,0),frame.round);
       assert.equal(moments.some(moment=>moment.label==='Plant'),frame.bomb!=='não plantada');
     }
     assert.ok(map.events.every((row,index)=>index===0||map.events[index-1].at<=row.at));
     for(const action of map.roleActions??[]){
       const athlete=map.stats.find(row=>row.playerId===action.playerId)!;
       const round=map.roundFrames!.find(row=>row.round===action.at)!;
       if(action.kind==='utility')assert.equal(round.utility,athlete.team);
       if(action.kind==='anchor'||action.kind==='utility')assert.ok(round.alive.includes(athlete.playerId));
     }
   }
 }
});

test('todos os mapas FPS reproduzem dez trajetórias e vida coerente com o round',()=>{
 for(const map of tacticalMaps){
   const match=simulateMatch('FPS',7,[side('FPS','career',1),side('FPS','rival',100)],107,{mapId:map.id});
   for(const frame of match.roundFrames!){
     const start=roundPositions(map,frame,match.stats,0,0)!;
     const mid=roundPositions(map,frame,match.stats,0,.5)!;
     const end=roundPositions(map,frame,match.stats,frame.moments!.length-1,0)!;
     assert.equal(start.length,10);
     assert.equal(new Set(start.map(p=>p.stat.playerId)).size,10);
     for(const actors of [start,mid,end])actors.forEach((a,i)=>{
       for(const b of actors.slice(0,i))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=24,map.id+' · marcadores sobrepostos');
     });
     start.forEach((p,i)=>{
       assert.equal(p.hp,100);
       assert.ok(p.x!==mid[i].x||p.y!==mid[i].y);
       assert.equal(end[i].hp>0,frame.alive.includes(p.stat.playerId));
       assert.ok(end[i].x>=0&&end[i].x<=640&&end[i].y>=0&&end[i].y<=400);
     });
     assert.equal(roundPositions(map,{...frame,tracks:undefined},match.stats,0,0),undefined);
   }
 }
});

test('FPS reproduz cada acerto, recuo e eliminação sem revelar o resultado antes do contato',()=>{
 for(const map of tacticalMaps){
   const teams:[MatchSide,MatchSide]=[side('FPS','home',1),side('FPS','away',100)];
   const match=simulateMatch('FPS',1,teams,975,{mapId:map.id});
   const kills=match.stats.map(()=>0);
   for(const frame of match.roundFrames!){
     const contact=frame.moments!.findIndex(m=>m.label==='Contato');
     const hp=match.stats.map(()=>100);
     const death=new Map<number,number>();
     for(const [time,source,target,damage] of frame.hits!){
       assert.notEqual(match.stats[source].team,match.stats[target].team);
       assert.ok((death.get(source)??100)>=time);
       assert.ok(damage>0&&hp[target]>=damage);
       hp[target]-=damage;
       if(!hp[target]){death.set(target,time);kills[source]++;}
     }
     assert.deepEqual(hp,frame.tracks!.map(t=>t[2]));
     const snapshot=(fraction:number)=>roundPositions(map,frame,match.stats,contact,fraction)!;
     const mid=snapshot(.5);
     assert.ok(mid.some(p=>p.hp>0&&p.hp<100));
     for(const [i,actor] of mid.entries()){
       const damage=frame.hits!.filter(h=>h[0]<=50&&h[2]===i).reduce((sum,h)=>sum+h[3],0);
       assert.equal(actor.hp,100-damage);
     }
     assert.deepEqual(snapshot(1).map(p=>p.hp),hp);
     assert.deepEqual(snapshot(.5),mid);
   }
   assert.deepEqual(kills,match.stats.map(p=>p.kills));
 }
});

test('MOBA aplica os acertos registrados no relógio da partida e preserva a recuperação na volta à base',()=>{
 for(const seed of [3,7,43,96]){
   const teams:[MatchSide,MatchSide]=[side('MOBA','home',1),side('MOBA','away',100)];
   const match=simulateMatch('MOBA',1,teams,seed);
   const hits=match.mobaHits!;
   assert.ok(hits.every(([at,source,target,damage],i)=>damage>0&&(!i||at>=hits[i-1][0])&&match.stats[source].team!==match.stats[target].team));
   match.mobaTracks!.forEach((track,i)=>{
     const received=hits.filter(hit=>hit[2]===i);
     assert.ok(track.samples.every((sample,j)=>!j||sample[0]>track.samples[j-1][0]));
     for(const time of new Set(received.map(hit=>hit[0]))){
       const before=samplePlayer(track,time-.01).hp;
       const damage=received.filter(hit=>hit[0]===time).reduce((sum,hit)=>sum+hit[3],0);
       assert.equal(samplePlayer(track,time).hp,before-damage);
     }
     assert.ok(track.samples.some(s=>s[3]>0&&s[3]<100));
   });
   assert.deepEqual(simulateMatch('MOBA',1,teams,seed).mobaHits,hits);
 }
});


test('Inferno usa os dois trajetos da planta e mantém os pinos nas ruas durante a aproximação',()=>{
 const map=tacticalMaps.find(item=>item.id==='inferno')!;
 const result=simulateMatch('FPS',7,[side('FPS','career',1),side('FPS','rival',100)],107,{mapId:map.id});
 const replay=JSON.parse(JSON.stringify(result)) as typeof result;
 const projection=projectArena(replay.mapSnapshot);
 assert.equal(projection.width,400);
 const [a,b]=projection.sites;
 assert.ok(a[0]>315&&a[1]>270&&b[0]<200&&b[1]<110);
 for(const site of [0,1]){
   const frame=replay.roundFrames!.find(f=>f.site===site)!;
   const path=projection.paths[site];
   const previous=new Map<number,[number,number]>();
   for(let tick=0;tick<=46;tick++){
     const actors=roundPositions(map,frame,replay.stats,0,tick/46)!;
     assert.equal(actors.length,10);
     for(const actor of actors){
       const {stat,pinX:x,pinY:y}=actor;
       assert.ok(x!=null&&y!=null);
       assert.ok(actor.x>=14&&actor.x<=386&&actor.y>=19&&actor.y<=388);
       assert.ok(path.slice(1).some(([u,v],i)=>{
         const [p,q]=path[i];
         return Math.abs(Math.hypot(x-p,y-q)+Math.hypot(x-u,y-v)-Math.hypot(u-p,v-q))<1e-6;
       }));
       const last=previous.get(stat.playerId);
       if(last)assert.ok(Math.hypot(x-last[0],y-last[1])<20);
       previous.set(stat.playerId,[x,y]);
     }
   }
 }
 assert.deepEqual(replay,JSON.parse(JSON.stringify(result)));
});

test('Eternity projeta os covis e preserva deslocamento, vida, dano e retorno de todos os atletas',()=>{
 const result=simulateMatch('MOBA',7,[side('MOBA','career',1),side('MOBA','rival',100)],107);
 const before=JSON.stringify(result);
 assert.equal(projectArena().width,510);
 for(const objective of ['dragon','baron']){
   const frame=result.mobaFrames!.find(f=>f.objective===objective)!;
   const [x,y]=valleyEvent(frame);
   assert.deepEqual(valleyEvent({...frame,location:undefined}),[x,y]);
   assert.ok(objective==='dragon'?Math.hypot(x-319,y-275)<2:Math.hypot(x-165,y-124)<2);
 }
 assert.equal(result.mobaTracks!.length,10);
 for(const source of result.mobaTracks!){
   const stat=result.stats.find(s=>s.playerId===source.playerId)!;
   const track=valleyTrack(source,stat);
   const start=samplePlayer(track,0),moving=samplePlayer(track,14);
   assert.ok(Math.hypot(start.x-moving.x,start.y-moving.y)>5);
   for(const [time] of source.samples){
     for(const at of [time-.01,time,time+.5]){
       const raw=samplePlayer(source,at),visual=samplePlayer(track,at);
       assert.equal(raw.hp,visual.hp);
       assert.equal(raw.damage,visual.damage);
       assert.ok(visual.x>=14&&visual.x<=496&&visual.y>=19&&visual.y<=388);
     }
   }
 }
 assert.equal(JSON.stringify(result),before);
});
