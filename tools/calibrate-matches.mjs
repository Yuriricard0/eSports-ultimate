import {definitions,roles} from '../src/game-core/attributes.ts';
import assert from 'node:assert/strict';
import {simulateSeries} from '../src/game-core/competitions.ts';
import {strategyNames,tacticalMaps} from '../src/game-core/match-tactics.ts';
import {simulateMatch} from '../src/game-core/matches.ts';

const samples=Number(process.argv[2]??500);
if(!Number.isSafeInteger(samples)||samples<1)throw Error('Informe uma quantidade inteira e positiva de confrontos por cenário.');
const percent=(count,total)=>Math.round(10000*count/total)/100;
const mean=values=>Math.round(100*values.reduce((sum,value)=>sum+value,0)/values.length)/100;
const distribution=values=>{
 const sorted=values.slice().sort((a,b)=>a-b);
 return {min:sorted[0],p10:sorted[Math.floor((sorted.length-1)*.1)],median:sorted[Math.floor((sorted.length-1)*.5)],
   p90:sorted[Math.floor((sorted.length-1)*.9)],max:sorted.at(-1),mean:mean(values)};
};
const day=150;
function side(mode,index,overall,settings={}){
 return {id:index===0?'career:calibration':'side-'+index,name:'Equipe '+index,code:'E'+index,logo:'',
   lineup:roles[mode].map((role,i)=>({role,startDay:settings.startDay??day,player:{
     id:index*10+i+1,nickname:role,mode,role,overall,
     attributes:Object.fromEntries(definitions[mode].map(key=>[mode.toLowerCase()+'_'+key,settings.strengths?.includes(key)?overall+12:overall])),
     condition:{day,morale:settings.morale??55,form:settings.form??50,fatigue:settings.fatigue??0},
     perks:settings.perks??[],
   }}))};
}
const scenarios=[
 ...[-30,-15,-5,0,5,15,30].map(gap=>({name:'Overall '+gap,homeRating:60+gap/2,awayRating:60-gap/2})),
 {name:'Moral 85 × 35',home:{morale:85},away:{morale:35}},
 {name:'Forma 80 × 30',home:{form:80},away:{form:30}},
 {name:'Entrosamento 149 × 0 dias',home:{startDay:1}},
 {name:'Perk Sangue Frio',home:{perks:[{id:'cold_blood',intensity:1,known:true}]}},
];
const firstSeed=Number(process.argv[3]??1);
if(!Number.isSafeInteger(firstSeed)||firstSeed<0||firstSeed+samples-1>0xffffffff)throw Error('Intervalo de seeds fora de uint32.');
const focus=process.argv[4]??'all';
if(!['all','equivalent'].includes(focus))throw Error('Filtro de cenários desconhecido.');
const output={samples,focus,seeds:[firstSeed,firstSeed+samples-1],day,simulations:0,seriesCount:0,
 definitions:{order:'A mesma equipe A joga nas duas posições, com o mesmo rival e seed.',
   comeback:'Vitória de quem perdeu o primeiro confronto ou round.',
   dominance:'FPS: perdedor com até quatro rounds. MOBA: vencedor com pelo menos três vezes os abates do perdedor.'},modes:{},series:{}};

function verify(result){
 const {mode,winner,events,kills,stats,score}=result;
 const last=events.at(-1);
 assert.equal(events.filter(event=>event.kind==='victory').length,1);
 assert.equal(last.kind,'victory');
 assert.equal(last.team,winner);
 assert.deepEqual(last.score,mode==='FPS'?score:kills);
 assert.ok(score[winner]>score[1-winner]);
 assert.ok(result.durationMinutes>0);
 assert.ok(events.every((event,i)=>i===0||(events[i-1].at<=event.at&&events[i-1].score.every((n,team)=>n<=event.score[team]))));
 for(const team of [0,1]){
   const rows=stats.filter(stat=>stat.team===team);
   assert.equal(rows.reduce((sum,stat)=>sum+stat.kills,0),kills[team]);
   assert.equal(rows.reduce((sum,stat)=>sum+stat.deaths,0),kills[1-team]);
   assert.ok(rows.every(stat=>stat.rating>=1&&stat.rating<=10));
 }
 if(mode==='MOBA'){
   assert.equal(last.at,result.durationMinutes);
   assert.deepEqual(score.map((_,team)=>Number(team===winner)),score);
   for(const frame of result.mobaFrames){
     assert.ok(result.phases.some(phase=>phase.phase===frame.phase));
     assert.ok(events.some(event=>event.at===frame.at&&event.team===frame.team&&
       (frame.objective?event.kind==='objective':['early','fight'].includes(event.kind))));
   }
   for(const team of [0,1])assert.equal(result.phases.reduce((sum,phase)=>sum+phase.objectives[team],0),
     events.filter(event=>event.team===team&&event.kind==='objective').length);
 }else{
   const rounds=events.filter(event=>event.kind==='round');
   assert.equal(rounds.length,score[0]+score[1]);
   assert.equal(result.roundFrames.length,rounds.length);
   const running=[0,0],deaths=new Map(stats.map(stat=>[stat.playerId,0]));
   for(const [i,frame] of result.roundFrames.entries()){
     const event=rounds[i];
     assert.equal(event.at,i+1);
     assert.equal(frame.round,event.at);
     assert.equal(frame.winner,event.team);
     assert.deepEqual(frame.moments[0].score,running);
     running[event.team]++;
     assert.deepEqual(frame.moments.at(-1).score,running);
     assert.deepEqual(event.score,running);
     for(const id of deaths.keys())if(!frame.alive.includes(id))deaths.set(id,deaths.get(id)+1);
   }
   assert.ok(stats.every(stat=>stat.deaths===deaths.get(stat.playerId)));
   assert.equal(score[winner],score[1-winner]>=12?16:13);
 }
}

function count(hist,key){hist[key]=(hist[key]??0)+1;}
for(const mode of ['MOBA','FPS']){
 const profile={strengths:mode==='MOBA'?['laning','mechanics']:['reaction','space']};
 const modeScenarios=[...scenarios,{name:'Descanso × fadiga 60',away:{fatigue:60}},
   ...Object.keys(strategyNames[mode]).flatMap(strategy=>[
     {name:'Perfil especializado · '+strategy,home:profile,strategy},
     {name:'Perfil coordenado · '+strategy,home:{strengths:mode==='MOBA'?['coordination','teamfights']:['coordination','execution']},strategy}]),
   ...(mode==='FPS'?tacticalMaps.map(map=>({name:'Especialista Mirage em '+map.name,home:{strengths:tacticalMaps[0].traits},mapId:map.id})):[])];
 const selected=focus==='equivalent'?modeScenarios.filter(scenario=>scenario.name==='Overall 0'):modeScenarios;
 output.modes[mode]=selected.map(scenario=>{
   const a=side(mode,0,scenario.homeRating??60,scenario.home),b=side(mode,1,scenario.awayRating??60,scenario.away);
   let comebacks=0,dominance=0;
   const wins=[0,0],strengths=[],durations=[],probabilities=[],notes=new Map(),scoreCounts={},attackRounds=[0,0],attackingWins=[0,0];
   const options={strategy:scenario.strategy,mapId:scenario.mapId};
   for(let seed=firstSeed;seed<firstSeed+samples;seed++)for(const aIndex of [0,1]){
     const teams=aIndex===0?[a,b]:[b,a];
     const result=simulateMatch(mode,day,teams,seed,options);
     try{verify(result);}catch(error){throw Error(JSON.stringify({mode,scenario:scenario.name,seed,aIndex}),{cause:error});}
     output.simulations++;
     wins[aIndex]+=Number(result.winner===aIndex);
     comebacks+=Number(result.events.find(event=>event.kind===(mode==='MOBA'?'early':'round')).team!==result.winner);
     const winnerKills=result.kills[result.winner],loserKills=result.kills[1-result.winner];
     dominance+=Number(mode==='FPS'?result.score[1-result.winner]<=4:winnerKills>=Math.max(1,loserKills)*3);
     strengths.push(result.strengths[aIndex]-result.strengths[1-aIndex]);
     durations.push(result.durationMinutes);
     probabilities.push(100*(aIndex===0?result.homeWinProbability:1-result.homeWinProbability));
     const scoreboard=mode==='FPS'?result.score:result.kills;
     count(scoreCounts,scoreboard[aIndex]+'-'+scoreboard[1-aIndex]);
     for(const frame of result.roundFrames??[]){
       attackRounds[frame.attack]++;
       attackingWins[frame.attack]+=Number(frame.winner===frame.attack);
     }
     for(const stat of result.stats)if(stat.team===aIndex){
       const values=notes.get(stat.role)??[];values.push(stat.rating);notes.set(stat.role,values);
     }
   }
   const total=samples*2;
   return {name:scenario.name,total,options,winA:percent(wins[0]+wins[1],total),winAWhenFirst:percent(wins[0],samples),
     winAWhenSecond:percent(wins[1],samples),winFirst:percent(wins[0]+samples-wins[1],total),
     expectedWinA:mean(probabilities),meanStrengthGapA:mean(strengths),comeback:percent(comebacks,total),dominance:percent(dominance,total),
     duration:distribution(durations),scoreCounts,ratingsByRole:Object.fromEntries([...notes].map(([role,values])=>[role,distribution(values)])),
     ...(mode==='FPS'?{attackRounds,attackingWins}: {})};
 });
 if(focus==='equivalent')continue;
 output.series[mode]=[];
 for(const bestOf of [1,3,5]){
   let maps=0;
   const seriesScores={};
   for(let seed=firstSeed;seed<firstSeed+samples;seed++)for(const reverse of [false,true]){
     const teams=[side(mode,0,60),side(mode,1,60)];
     if(reverse)teams.reverse();
     const series=simulateSeries(teams,mode,day,bestOf,seed);
     const score=[0,0];
     for(const result of series.maps){verify(result);score[result.winner]++;}
     assert.deepEqual(score,series.score);
     assert.equal(Math.max(...score),Math.ceil(bestOf/2));
     assert.equal(teams[score[0]>score[1]?0:1].id,series.winner);
     if(mode==='FPS')assert.equal(new Set(series.maps.map(result=>result.mapId)).size,series.maps.length);
     count(seriesScores,score.join('-'));
     maps+=series.maps.length;
     output.seriesCount++;
   }
   output.simulations+=maps;
   output.series[mode].push({bestOf,series:samples*2,maps,seriesScores});
 }
}
process.stdout.write(JSON.stringify(output,null,2)+'\n');