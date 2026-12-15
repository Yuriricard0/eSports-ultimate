import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {projectArena} from '../src/app/arena-projection.ts';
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

test('mapas antigos sem trajetórias mostram os dois pontos e o estado de plant sem marcadores de jogadores',()=>{
 for(const map of tacticalMaps){
   const view=appHarness({},[],'TacticalMap',{round,map,moment:round.moments![1]});
   const tree=view.render();
   assert.equal(tree.type,'svg');
   assert.equal(tree.props['data-arena'],map.id);
   assert.match(view.text(),/A\s+B\s+PLANTADA/);
 }
});

test('novos replays FPS mostram as barras de vida dos dez atletas e as baixas no confronto',()=>{
 const roster=Array.from({length:10},(_,i)=>({...stats[Number(i>=5)],playerId:i+1,nickname:'Atleta'+(i+1)}));
 const frame={...round,tracks:roster.map((_,i)=>[5,60,i?65:0]),alive:roster.slice(1).map(p=>p.playerId)};
 frame.moments=[{...round.moments![0],alive:roster.map(p=>p.playerId)},{...round.moments![2],label:'Confronto',alive:frame.alive}];
 const result={mode:'FPS',mapId:'nuke',teams,stats:roster,roundFrames:[frame],events:[]};
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 const projected=()=>view.component('TacticalMap').props.positions;
 assert.equal(projected().length,10);
 assert.equal(projected()[0].hp,100);
 view.component('ChoiceGroup').props.onChange(1);view.render();
 assert.equal(projected()[0].hp,0);
 assert.equal(projected()[1].hp,65);
 assert.match(view.text(),/Trajetórias e vida/);
 const map=appHarness({},[],'TacticalMap',{map:tacticalMaps.find(m=>m.id==='nuke'),round:frame,positions:projected()});
 map.render();
 assert.ok(map.control('Atleta2 · 65% de vida'));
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

test('transmissão oculta rounds futuros e libera eventos do round na ordem registrada',()=>{
 const events=[
   {at:1,kind:'plant',text:'Evento de plant registrado'},
   {at:1,kind:'defuse',text:'Evento de desarme registrado'},
   {at:1,kind:'round',text:'Evento de vitória registrado'},
   {at:2,kind:'round',text:'Evento futuro'},
 ];
 const result={mode:'FPS',mapId:'nuke',teams,stats,events,roundFrames:[round,{...round,round:2}]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.throws(()=>view.control('Round 2'));
 const timeline=()=>view.control('Cronologia da partida');
 assert.equal(timeline().type,'details');
 assert.doesNotMatch(view.text(),/Evento de plant registrado|Evento futuro/);
 view.component('ChoiceGroup').props.onChange(1);view.render();
 assert.match(view.text(),/Evento de plant registrado/);
 assert.doesNotMatch(view.text(),/Evento de desarme registrado/);
 view.component('ChoiceGroup').props.onChange(2);view.render();
 assert.match(view.text(),/Evento de plant registrado.*Evento de desarme registrado.*Evento de vitória registrado/);
 view.button('Evento de plant registrado').props.onClick();view.render();
 assert.match(view.text(),/Bomba plantada/);
 assert.doesNotMatch(view.text(),/Evento de desarme registrado|Evento futuro/);
});

test('a tela de transmissão sinaliza o fim só uma vez e libera partidas sem marcos',()=>{
 const result={mode:'FPS',mapId:'nuke',teams,stats,events:[],roundFrames:[round]} as MatchResult;
 let finishes=0;
 const view=appHarness({},[],'MatchTactical',{result,onFinished:()=>finishes++},new Map(),'TacticalBoard');
 view.render();
 assert.equal(finishes,0);
 view.component('ChoiceGroup').props.onChange(2);view.render();view.render();
 assert.equal(finishes,1);
 view.component('ChoiceGroup').props.onChange(0);view.render();
 view.component('ChoiceGroup').props.onChange(2);view.render();
 assert.equal(finishes,1);
 const legacy=appHarness({},[],'MatchTactical',{result:{...result,roundFrames:undefined},onFinished:()=>finishes++},new Map(),'TacticalBoard');
 legacy.render();assert.equal(finishes,2);
});

test('mapa histórico preserva a configuração e o nome gravados na partida',()=>{
 const mapSnapshot={...tacticalMaps[0],name:'Mirage · edição anterior',sites:[[35,48],[70,55]]};
 const result={mode:'FPS',mapId:'mirage',mapSnapshot,teams,stats,events:[],roundFrames:[round]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 assert.equal(view.component('TacticalMap').props.map,mapSnapshot);
 assert.match(view.text(),/edição anterior/);
});

test('pausa e velocidade alteram apenas a reprodução dos momentos armazenados',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const result={mode:'FPS',mapId:'nuke',teams,stats,events:[],roundFrames:[round]} as MatchResult;
 const before=JSON.stringify(result);
 let finishes=0;
 const view=appHarness({},[],'MatchTactical',{result,autoPlay:true,onFinished:()=>finishes++},new Map(),'TacticalBoard');
 view.render();view.button('Pausar').props.onClick();view.render();
 t.mock.timers.tick(2500);view.render();
 assert.match(view.text(),/Bomba não plantada/);
 // ChoiceGroup is rendered as a component in the lightweight harness.
 const findSpeed=(node:any):any=>{
   if(Array.isArray(node))return node.map(findSpeed).find(Boolean);
   if(!node?.props)return;
   return node.props.label==='Velocidade do replay'?node:findSpeed(node.props.children);
 };
 findSpeed(view.render()).props.onChange(4);view.render();
 view.button('Reproduzir eventos').props.onClick();view.render();
 t.mock.timers.tick(275);view.render();assert.match(view.text(),/Bomba plantada/);
 t.mock.timers.tick(275);view.render();assert.equal(finishes,1);
 assert.equal(JSON.stringify(result),before);
});

test('replay MOBA usa o relógio dos marcos para deslocamento, vida e pausa',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const result={mode:'MOBA',teams,stats,events:[{at:1,kind:'fight',team:0,score:[1,0],text:'Confronto'}],
  mobaFrames:[{at:1,phase:'Early Game',lane:'top',team:0}],mobaTracks:stats.map(stat=>({playerId:stat.playerId,samples:[[0,100,200,100],[60,160,200,stat.team===1?0:75]]}))} as unknown as MatchResult;
 const copy=JSON.stringify(result),v=appHarness({},[],'MatchTactical',{result,autoPlay:true},new Map(),'TacticalBoard');
 const actors=()=>v.component('TacticalMap').props.positions;
 v.render();assert.equal(actors()[0].x,100);
 t.mock.timers.tick(80);v.render();assert.equal(actors()[0].x,102);assert.equal(actors()[1].hp,100);
 v.button('Pausar').props.onClick();v.render();t.mock.timers.tick(1000);v.render();assert.equal(actors()[0].x,102);
 v.button('Próximo').props.onClick();v.render();assert.equal(actors()[1].hp,0);
 v.button('Anterior').props.onClick();v.render();assert.equal(actors()[1].hp,100);
 assert.equal(JSON.stringify(result),copy);
});

test('o seletor de arenas ilustra as cinco opções e conserva a escolha automática',()=>{
 let choice='inferno';
 const props={mode:'FPS',opponent:'two',lineup:[],matches:[],strategy:'balanced',mapId:choice,onMap:(id:string)=>{choice=id;},asOfDay:1};
 const view=appHarness({},[],'MatchTactical',props,new Map(),'MatchPreparation');
 view.render();
 for(const map of tacticalMaps){
   const option=view.button(map.name);
   assert.equal(option.props['aria-pressed'],map.id===props.mapId);
   option.props.onClick();assert.equal(choice,map.id);
 }
 view.button('Automática').props.onClick();assert.equal(choice,'');
 const locked=appHarness({},[],'MatchTactical',{...props,onMap:undefined},new Map(),'MatchPreparation');
 locked.render();assert.throws(()=>locked.button('Automática'));
});

test('alternar as rotas preserva o mapa histórico, o momento e o resultado',()=>{
 const map={...tacticalMaps[0],paths:[[[10,25],[35,37]]]};
 const result={mode:'FPS',mapId:map.id,mapSnapshot:map,teams,stats,roundFrames:[round],events:[]} as MatchResult;
 const copy=JSON.stringify(result);
 const view=appHarness({},[],'MatchTactical',{result},new Map(),'TacticalBoard');
 view.render();
 const props=()=>view.component('TacticalMap').props;
 assert.equal(props().routes,false);
 view.button('Rotas').props.onClick();view.render();
 assert.equal(props().routes,true);
 assert.equal(props().map,map);
 assert.equal(props().moment,round.moments![0]);
 assert.equal(JSON.stringify(result),copy);
});

test('o cenário segue a geometria gravada quando a edição tem uma planta diferente',()=>{
 const map={...tacticalMaps[0],paths:[[[10,25],[35,37]]]};
 const view=appHarness({},[],'ArenaScenery',{arena:map.id,map});
 const tree=view.render();
 assert.equal(tree.props['data-terrain'],'schematic');
 const current=appHarness({},[],'ArenaScenery',{arena:map.id,map:tacticalMaps[0]});
 assert.equal(current.render().props['data-terrain'],'illustrated');
});

test('cada arte tem rotas conectadas aos pontos e preserva o desenho de versões antigas',()=>{
 assert.ok(existsSync('public/arenas/atlas/eternity.webp'));
 assert.equal(projectArena().paths.length,3);
 for(const map of tacticalMaps){
   assert.ok(existsSync('public/arenas/atlas/'+map.id+'.webp'));
   const current=projectArena(structuredClone(map));
   assert.ok(current.illustrated);
   for(const [x,y] of current.sites){
     assert.ok(current.paths.some(path=>path.some(([a,b])=>x===a&&y===b)));
     assert.ok(y>35&&y<340&&x>46&&x<594);
   }
   const archived=structuredClone(map);
   archived.sites[0]=[35,50];
   const fallback=projectArena(archived);
   assert.equal(fallback.illustrated,false);
   assert.deepEqual(fallback.sites[0],[224,200]);
 }
});

test('transmissão automática não revela Plant na entrada do round',()=>{
 const result={mode:'FPS',mapId:'nuke',teams,stats,roundFrames:[round],events:[]} as MatchResult;
 const view=appHarness({},[],'MatchTactical',{result,autoPlay:true},new Map(),'TacticalBoard');
 view.render();
 const options=()=>view.component('ChoiceGroup').props.options.map((item:{label:string})=>item.label).join(',');
 assert.equal(options(),'Entrada');
 view.button('Próximo').props.onClick();view.render();
 assert.equal(options(),'Entrada,Plant');
});

import {patchAt,rulesFor} from '../src/game-core/patches.ts';
import {definitions,roles} from '../src/game-core/attributes.ts';
for(const mode of ['MOBA','FPS'] as const)test(mode+' · preparação compara as especialidades de ambos os elencos mesmo sem histórico',()=>{
 const rules=rulesFor(patchAt(mode,1));
 const roster=(first:number)=>roles[mode].map((role,i)=>({role,player:{nickname:'Atleta'+(first+i),id:first+i,role,mode,overall:60,
   attributes:Object.fromEntries(definitions[mode].map(k=>[mode.toLowerCase()+'_'+k,60]))}}));
 const props={mode,rules,opponent:'two',lineup:roster(11),ownLineup:roster(1),matches:[],strategy:'balanced',asOfDay:1};
 const view=appHarness({},[],'MatchTactical',props,new Map(),'MatchPreparation');
 view.render();
 if(mode==='MOBA'){
   assert.match(view.text(),/Atleta13/);
   assert.match(view.text(),/Atleta3/);
 }else for(const map of rules.maps)assert.ok(view.text().split(map.name).length>2);
});

test('Central identifica os atributos em português e separa mapas em rotação',async()=>{
 const rules=rulesFor(patchAt('FPS',1));
 const view=appHarness({metaState:async()=>({rules,samples:[],releases:[rules.patch],seasons:[],number:0})},[],'MetaHub',
   {career:{id:'a',mode:'FPS',day:1},contracts:[],players:[]});
 await view.flush();view.button('Mapas e economia').props.onClick();view.render();
 assert.match(view.text(),/Leitura de jogo/);
 assert.match(view.text(),/Fora da rotação/);
});

test('catálogo encontra o campeão e combina o filtro com a função',async()=>{
 const rules=rulesFor(patchAt('MOBA',1));
 const view=appHarness({metaState:async()=>({rules,samples:[],releases:[rules.patch],seasons:[],number:0})},[],'MetaHub',
   {career:{id:'a',mode:'MOBA',day:1},contracts:[],players:[]});
 await view.flush();view.button('Campeões').props.onClick();view.render();
 view.control('Buscar campeão').props.onChange({target:{value:'NYX'}});
 view.render();assert.match(view.text(),/Nyxara/);assert.doesNotMatch(view.text(),/Orvann/);
 view.button('Top').props.onClick();view.render();assert.doesNotMatch(view.text(),/Nyxara/);
});
