import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appHarness} from './helpers/component-harness.ts';
import {tacticalMaps} from '../src/game-core/match-tactics.ts';
import type {MatchResult,RoundFrame} from '../src/game-core/matches.ts';

const teams=[{id:'one',name:'Nova Wolves',code:'NW',logo:''},{id:'two',name:'Iron Ravens',code:'IR',logo:''}];
const stats=[{playerId:1,team:0,nickname:'Kael',role:'entry'},{playerId:2,team:1,nickname:'Raven',role:'igl'}];
const round:RoundFrame={round:1,site:1,attack:0,winner:1,alive:[2],utility:0,bomb:'desarmada',moments:[
 {label:'Entrada',alive:[1,2],bomb:'não plantada',score:[0,0],text:'A equipe avança.'},
 {label:'Plant',alive:[1,2],bomb:'plantada',score:[0,0],text:'Plant registrado.'},
 {label:'Fim do round',alive:[2],bomb:'desarmada',score:[0,1],text:'O defensor vence.'},
]};

test('replay CS2 usa o momento selecionado para bomba, placar e sobreviventes',()=>{
 const result={mode:'FPS',mapId:'nuke',teams,stats,roundFrames:[round],events:[]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.match(view.text(),/Nuke.*Round 1 · Ponto B/);
 assert.match(view.text(),/Bomba não plantada/);
 assert.doesNotMatch(view.text(),/Eliminado/);
 view.component('ChoiceGroup').props.onChange(1);view.render();
 assert.match(view.text(),/Bomba plantada.*Plant registrado/);
 view.component('ChoiceGroup').props.onChange(2);view.render();
 assert.match(view.text(),/Bomba desarmada.*O defensor vence/);
 assert.match(view.text(),/Eliminado/);
 assert.equal(view.control('Iron Ravens · 1').props.children,1);
 view.button('Efeitos reduzidos').props.onClick();view.render();
 assert.equal(view.control('Transmissão tática 2D').props['data-light'],true);
});

test('mapas registrados mostram os dois pontos e o estado de plant sem marcadores de jogadores',()=>{
 for(const map of tacticalMaps){
   const view=appHarness({},[],'TacticalMap',{round,map,moment:round.moments![1]});
   const tree=view.render();
   assert.equal(tree.type,'svg');
   assert.equal(tree.props['data-arena'],map.id);
   assert.match(view.text(),/A\s+B\s+PLANTADA/);
 }
});

test('controle compartilhado expõe o estado selecionado e permite mudar a opção',()=>{
 let speed=1;
 const view=appHarness({},[],'ChoiceGroup',{label:'Velocidade do replay',value:1,options:[{value:1,label:'1×'},{value:2,label:'2×'}],onChange:(value:number)=>{speed=value;}});
 view.render();
 assert.equal(view.control('Velocidade do replay').props.role,'group');
 assert.equal(view.button('1×').props['aria-pressed'],true);
 assert.equal(view.button('2×').props['aria-pressed'],false);
 view.button('2×').props.onClick();
 assert.equal(speed,2);
});

test('replay MOBA mostra a zona e o objetivo registrados e aceita resultado antigo sem marcos',()=>{
 const result={mode:'MOBA',teams,stats,events:[{at:19,score:[2,1],text:'Dragão conquistado'}],
   mobaFrames:[{phase:'Mid Game',at:19,lane:'river',team:0,objective:'dragon'}]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.match(view.text(),/19 min · Rio.*Objetivo: dragão.*Dragão conquistado/);
 assert.doesNotMatch(view.text(),/Eliminado|vivos/);
 const legacy=appHarness({},[],'MatchTactical',{result:{...result,mobaFrames:undefined}},new Map(),'TacticalBoard');
 legacy.render();
 assert.match(legacy.text(),/partidas com marcos registrados/);
});

test('replay MOBA mantém objetivos acumulados e inclui a vitória sem inventar uma zona',()=>{
 const result={mode:'MOBA',teams,stats,events:[
   {at:19,score:[2,1],kind:'objective',text:'Dragão conquistado'},{at:31,score:[8,3],kind:'victory',text:'Nova Wolves vence.'},
 ],mobaFrames:[{phase:'Mid Game',at:19,lane:'river',team:0,objective:'dragon'}]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.match(view.text(),/Dragões\s+1\s+×\s+0/);
 view.button('Próximo').props.onClick();view.render();
 assert.match(view.text(),/Nova Wolves vence\./);
 assert.equal(view.component('TacticalMap').props.moba,undefined);
 assert.equal(view.component('TacticalMap').props.mode,'MOBA');
});

test('resultado do round só aparece no histórico quando o round termina',()=>{
 const result={mode:'FPS',mapId:'nuke',teams,stats,roundFrames:[round],events:[]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.doesNotMatch(view.text(),/Vitória no round/);
 view.component('ChoiceGroup').props.onChange(2);view.render();
 assert.match(view.text(),/Vitória no round/);
 assert.equal(view.control('Round 1 · Iron Ravens venceu').props['aria-current'],'step');
});
