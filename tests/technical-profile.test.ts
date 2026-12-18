import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {definitions,roles,overall,type Mode} from '../src/game-core/attributes.ts';
import {technicalRules,technicalProfile,technicalLabel} from '../src/game-core/technical-profile.ts';
import {developPlayer} from '../src/game-core/development.ts';
import type {Player} from '../src/game-core/recruitment.ts';

function athlete(mode:Mode,role:string,keys:string[],bonus=16){
 const attributes=Object.fromEntries(definitions[mode].map(k=>[mode.toLowerCase()+'_'+k,60+(keys.includes(k)?bonus:0)]));
 return {mode,role,attributes,birthDay:-6900,ceiling:95,overall:overall(attributes,mode,role)} as Player;
}
for(const mode of ['MOBA','FPS'] as const)for(const role of roles[mode])test(mode+' · '+role+' · critérios, equilíbrio e dados ausentes',()=>{
 const balanced=athlete(mode,role,[]);
 assert.equal(technicalLabel(balanced),'Perfil equilibrado');
 assert.equal(technicalProfile({...balanced,attributes:{}}),undefined);
 for(const rule of technicalRules[role]){
   const p=athlete(mode,role,rule.keys);
   assert.equal(technicalLabel(p),rule.name);
   assert.equal(technicalProfile(p)?.secondary,undefined);
   p.attributes[mode.toLowerCase()+'_'+rule.keys[1]]-=0.1;
   assert.equal(technicalLabel(p),rule.name);
 }
});
test('mesma função e OVR, perfis distintos e segunda aptidão independente',()=>{
 const [a,b]=technicalRules.mid;
 const x=athlete('MOBA','mid',a.keys),y=athlete('MOBA','mid',b.keys);
 const shift=x.overall-y.overall;
 for(const key in y.attributes)y.attributes[key]+=shift;
 assert.ok(Math.abs(overall(y.attributes,'MOBA','mid')-x.overall)<0.01);
 assert.notEqual(technicalLabel(x),technicalLabel(y));
 const both=technicalProfile(athlete('MOBA','mid',[...a.keys,...b.keys]));
 assert.equal(both?.primary?.name,a.name);
 assert.equal(both?.secondary?.name,b.name);
});
test('treino muda especialização, registra valores reais e limita detalhes',()=>{
 const p=athlete('MOBA','mid',technicalRules.mid[0].keys,5.1);
 const plan=[{focus:'role' as const,fromDay:1,toDay:365,efficiency:1.1}];
 const next=developPlayer(p,1,31,plan);
 const cycle=next.developmentHistory![0].cycle!;
 assert.equal(cycle.before,Number(p.overall.toFixed(2)));
 assert.equal(cycle.morale,55);
 assert.equal(cycle.potentialLimited,undefined);
 assert.equal(developPlayer({...p,ceiling:p.overall+1},1,31).developmentHistory![0].cycle!.potentialLimited,true);
 assert.equal(cycle.focus,'role');
 assert.equal(cycle.efficiency,1.1);
 assert.deepEqual(cycle.changes,Object.keys(p.attributes).map(k=>Math.round((next.attributes[k]-p.attributes[k])*100)));
 const end=developPlayer(p,1,241,plan);
 assert.equal(end.developmentHistory!.filter(h=>h.cycle).length,3);
 assert.deepEqual(end.developmentHistory!.find(h=>h.transition)?.transition,['Perfil equilibrado','Assassino Mecânico']);
});
test('regressão ignora treino e limite individual explica estabilidade',()=>{
 const p=athlete('FPS','igl',[]);
 const older=developPlayer({...p,birthDay:-12000},1,31,[{focus:'maintenance',fromDay:1,toDay:31,efficiency:1.1}]);
 const cycle=older.developmentHistory![0].cycle!;
 assert.ok(older.overall<p.overall);
 assert.equal(cycle.focus,undefined);
 assert.equal(cycle.morale,undefined);
 assert.equal(cycle.efficiency,undefined);
 assert.equal(developPlayer({...p,ceiling:p.overall},1,31,[],true).developmentPause?.reason,'ceiling');
});
test('catálogo completo · classificação reproduzível sem mutação',()=>{
 const players=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];
 const original=JSON.stringify(players);
 const start=performance.now();
 const labels=players.map(technicalLabel);
 console.log('Classificação de',players.length,'atletas em',Math.round(performance.now()-start),'ms');
 assert.ok(players.length>4000);
 assert.ok(!labels.includes('Dados insuficientes'));
 assert.deepEqual(players.map(technicalLabel),labels);
 assert.equal(JSON.stringify(players),original);
});

import {appHarness} from './helpers/component-harness.ts';
test('Ranked externa protege a especialização e o relatório nos dois modos de perfil',()=>{
 const player={...athlete('MOBA','mid',technicalRules.mid[0].keys),id:1,status:'ranked',country:'BR',nickname:'Teste'};
 const props={career:{id:'a',day:31,mode:'MOBA',country:'BR'},player,players:[player],contracts:[] as any[],organizations:{}};
 const app=appHarness({listRankedPlayerHistory:async()=>[]},[],'PlayerProfilePanel',props);
 app.render();
 assert.equal(app.component('TechnicalTag'),undefined);
 app.button('Ver perfil completo').props.onClick();app.render();
 assert.equal(app.component('TechnicalProfile'),undefined);
 assert.equal(app.component('DevelopmentReport'),undefined);
 props.contracts=[{player_id:1,start_day:1,end_day:365,salary:1000,starter:1}];
 app.render();
 assert.equal(app.component('TechnicalProfile').props.player.id,1);
 assert.equal(app.component('DevelopmentReport').props.day,31);
});
