import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewTime,reviewAmbition,recordSeries,expectedRole,type Context} from '../src/game-core/career-motivation.ts';
import {recordMorale} from '../src/game-core/player-morale.ts';
import type {Player} from '../src/game-core/recruitment.ts';
import {withPersonalObjective} from '../src/game-core/player-identity.ts';
import {playerCondition} from '../src/game-core/development.ts';

const p={id:1,mode:'MOBA',role:'mid',overall:75,birthDay:-8600,personality:'ambitious',personalObjective:'recognition'} as Player;
const c:Context={starter:true,start:1,promise:1,end:1500,role:'starter',academy:false};
function games(day:number,played:number,count=4){
 return Array.from({length:count},(_,i)=>({day:day-count+i,mode:'MOBA' as const,appearances:new Map([[i<played?1:2,2]]),won:false,registration:undefined}));
}
test('promessa da Ranked, estreia, crescimento, titularidade e estabilidade dos objetivos',()=>{
 const youth=withPersonalObjective({...p,personalObjective:undefined,status:'ranked',birthDay:-6200},1);
 assert.equal(youth.personalObjective,'opportunity');
 const junior=reviewAmbition({...youth,status:undefined},28,{...c,academy:true,starter:false});
 assert.equal(junior.personalObjective,'potential');
 const athlete={...junior,milestones:{series:5,titles:0,world:0,international:0}};
 assert.equal(reviewAmbition(athlete,56,c).personalObjective,'potential');
 const starter=reviewAmbition(athlete,168,c);
 assert.equal(starter.personalObjective,'starting');
 const established=reviewAmbition(reviewTime(starter,308,c,games(308,4)),308,c);
 assert.equal(established.personalObjective,'titles');
 assert.equal(reviewAmbition(established,308,c),established);
});
test('conquistas, participação internacional e apenas vencedores com aparição real',()=>{
 const data={maps:[{teams:[{id:'a'},{id:'b'}],stats:[{team:0,playerId:1},{team:1,playerId:2}]}]} as any;
 const league={prestige:'Regional',champion:'a',fixtures:[{result:data}]} as any;
 const [winner,loser,reserve]=recordSeries([{...p,personalObjective:'titles'}, {...p,id:2},{...p,id:3}],league,data);
 assert.equal(winner.milestones?.titles,1);
 assert.equal(loser.milestones?.titles,0);
 assert.equal(reserve.milestones,undefined);
 const ready=reviewAmbition(winner,28,c);
 assert.equal(ready.personalObjective,'international');
 const [visitor]=recordSeries([ready],{...league,champion:null,prestige:'Internacional'},data);
 const finalist=reviewAmbition(visitor,56,c);
 assert.equal(finalist.personalObjective,'world');
 const [champion]=recordSeries([finalist],{...league,prestige:'Major'},data);
 assert.equal(reviewAmbition(champion,84,c).personalObjective,'legacy');
 assert.equal(champion.milestones?.titles,2);
});
test('veteranos, permanência, mercado e mudança de organização',()=>{
 const veteran={...p,birthDay:-12000,milestones:{series:65,international:0,titles:0,world:0}};
 assert.equal(reviewAmbition({...veteran,personality:'balanced'},840,c).personalObjective,'finish');
 assert.equal(reviewAmbition({...veteran,personality:'methodical'},840,c).personalObjective,'stay');
 assert.equal(reviewAmbition(veteran,840,{...c,reputation:40,end:865}).personalObjective,'stability');
 assert.equal(reviewAmbition({...p,organization:'next',aiTransferredOn:834},840).personalObjective,'starting');
 assert.equal(reviewAmbition({...veteran,personality:'ambitious'},840,c).personalObjective,'titles');
});
test('avaliação exige quatro oportunidades elegíveis e não reaplica a amostra',()=>{
 const absent=reviewTime(p,28,c,[]);
 assert.equal(absent.condition,undefined);
 const sample=games(56,0,2);
 const two=reviewTime(absent,56,c,sample);
 assert.equal(two.moraleLog,undefined);
 const four=reviewTime(two,84,c,[...sample,...games(84,0,2)]);
 assert.equal(four.moraleLog?.[0].delta,-1);
 const next=reviewTime(four,112,c,[...sample,...games(84,0,2)]);
 assert.equal(next.playingTime?.state,'waiting');
 assert.equal(next.moraleLog?.length,1);
 assert.equal(reviewTime(next,112,c,[]),next);
});
test('ausência de inscrição, outra modalidade, empréstimo, promoção e Academy ficam fora',()=>{
 const fixtures=games(28,0);
 for(const player of [reviewTime(p,28,c,fixtures.map(f=>({...f,registration:{players:[2],closes:1}}))),
    reviewTime({...p,mode:'FPS'},28,c,fixtures),reviewTime(p,28,c,fixtures,[{player_id:1,origin:'career',start_day:1,end_day:50} as any]),
    reviewTime({...p,mainSquadSince:27},28,c,fixtures),reviewTime(p,28,{...c,academy:true},fixtures)]){
   assert.equal(player.moraleLog,undefined);
   assert.ok(player.playingTime!.available<4);
 }
});
test('titular perde espaço e recupera participação sem reclamações diárias',()=>{
 const first=reviewTime(p,28,c,games(28,0));
 assert.equal(first.playingTime?.state,'concern');
 const second=reviewTime(first,56,c,games(56,0));
 assert.equal(second.playingTime?.state,'serious');
 assert.equal(reviewAmbition(second,56,c).personalObjective,'recover');
 const playing=reviewTime(second,84,c,games(84,4));
 assert.equal(playing.playingTime?.state,'return');
 assert.deepEqual(playing.moraleLog?.map(e=>e.delta),[-1,-2,1]);
 assert.equal(playing.moraleLog?.at(-1)?.after,playerCondition(playing,84).morale);
 assert.equal(playing.overall,p.overall);
 assert.equal(reviewTime(first,56,{...c,start:35,promise:35},games(56,0)).playingTime?.misses,1);
});
test('reserva, rotação, estrela, promessa e paciência individual',()=>{
 const role=(role:Context['role'],n:number)=>reviewTime(p,28,{...c,role},games(28,n));
 assert.equal(role('reserve',0).playingTime?.state,'accepted');
 assert.equal(role('reserve',0).moraleLog,undefined);
 assert.equal(role('prospect',1).playingTime?.state,'content');
 assert.equal(role('prospect',0).playingTime?.state,'concern');
 assert.equal(role('star',3).playingTime?.state,'concern');
 assert.equal(role('starter',3).playingTime?.state,'content');
 assert.equal(role('rotation',2).playingTime?.state,'content');
 const first=reviewTime({...p,personality:'adaptable'},28,c,games(28,0));
 assert.equal(reviewTime(first,56,c,games(56,0)).playingTime?.state,'concern');
 assert.equal(expectedRole({...p,developmentHistory:[{day:1,overall:70,mode:p.mode,role:p.role}],milestones:{series:5,titles:0,world:0,international:0}},196,{...c,role:'prospect'}),'rotation');
});
test('limites, cronologia, referência única e retenção de moral',()=>{
 const event={day:1,kind:'win' as const,ref:'final:0'};
 const capped=recordMorale({...p,condition:{day:1,morale:100,fatigue:0,form:50}},99.7,event);
 assert.equal(capped.moraleLog?.[0].delta,.3);
 assert.equal(recordMorale(capped,99.7,event),capped);
 let player=capped;
 for(let day=2;day<=32;day++)player=recordMorale({...player,condition:{day,morale:0,fatigue:0,form:50}},.5,{day,kind:'loss',ref:String(day)});
 assert.equal(player.moraleLog?.length,24);
 assert.equal(player.moraleLog?.[0].day,9);
 assert.equal(player.moraleLog?.at(-1)?.delta,-.5);
});
test('três temporadas de avaliações sem calendário não geram moral fictícia',()=>{
 let pool=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];
 const start=performance.now();
 for(let day=28;day<=1095;day+=28)pool=pool.map(a=>reviewAmbition(a,day));
 assert.ok(pool.length>4000);
 assert.ok(pool.every(a=>!a.moraleLog&&(!a.ambitionHistory||a.ambitionHistory.length<=8)));
 assert.ok(new Set(pool.map(a=>a.personalObjective)).size>=3);
 console.log('39 avaliações de',pool.length,'atletas em',Math.round(performance.now()-start),'ms');
});

import {appHarness} from './helpers/component-harness.ts';
test('Central exibe um alerta grave por vez, abre o perfil e expira após sete dias',async()=>{
 const athletes=[1,2].map(id=>({...p,id,nickname:'Teste'+id,playingTime:{start:1,day:56,state:'serious',played:0,available:4}}));
 const contracts=athletes.map(a=>({player_id:a.id,start_day:1,end_day:365,starter:0}));
 const props={career:{id:'a',mode:'MOBA',day:56},players:athletes,contracts,onNewsPlayer:(id:number)=>opened.push(id)};
 const opened:number[]=[];
 const app=appHarness({listCompetitions:async()=>({seasons:[]}),listMatches:async()=>[],advancePlan:async()=>[],
   listFinances:async()=>({reputation:40,sponsors:[]})},[],'CareerDashboard',props);
 app.render();await app.flush();
 assert.equal(app.text().match(/Atenção ao elenco/g)?.length,1);
 app.button('Atenção ao elenco').props.onClick();
 assert.deepEqual(opened,[1]);
 props.career.day=63;app.render();await app.flush();
 assert.doesNotMatch(app.text(),/Atenção ao elenco/);
});
