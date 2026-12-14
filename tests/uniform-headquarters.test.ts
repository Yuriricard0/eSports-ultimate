import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appHarness} from './helpers/component-harness.ts';
import {defaultUniform,type Uniform} from '../src/game-core/uniform.ts';

const club={id:'u',name:'Clube',code:'ABC',color:'#112233',symbol:'animals_wolf',day:10,mode:'MOBA'};
test('a seleção respeita os dois limites inclusivos dos contratos ativos',async()=>{
 const sponsors=[['Primeiro dia',10],['Último dia',1],['Futuro',11],['Encerrado',0]].map(([company,accepted_day])=>({company,accepted_day,state:'accepted',duration:10}));
 const app=appHarness({listFinances:async()=>({sponsors})},[],'UniformEditor',{career:club});
 app.render();await app.flush();
 assert.match(app.text(),/Primeiro dia.*Último dia/);
 assert.doesNotMatch(app.text(),/Futuro|Encerrado/);
});
test('cancelar restaura somente a versão selecionada e salvar confirma o modelo exibido',async()=>{
 const home={...defaultUniform(club.color,'#ffffff','home'),pattern:'raio' as const};
 const career={...club,uniforms:{home}};
 let saves=0;
 const app=appHarness({listFinances:async()=>({sponsors:[]}),saveUniform:async(id:string,variant:string,config:Uniform)=>{
   saves++;assert.equal(id,club.id);assert.equal(variant,'away');assert.equal(config.pattern,'ondas');
   return {...career,uniforms:{home,away:config}};
 }},[],'UniformEditor',{career,onUpdated:async(value:typeof career)=>Object.assign(career,value)});
 app.render();await app.flush();
 app.button('Diagonal').props.onClick();app.render();
 assert.match(app.text(),/Alterações não salvas/);
 app.button('Alternativa').props.onClick();app.render();
 app.button('Ondas').props.onClick();app.render();
 app.button('Principal').props.onClick();app.render();
 app.button('Cancelar').props.onClick();app.render();
 assert.equal(app.button('Raio').props['aria-pressed'],true);
 assert.equal(career.uniforms.home.pattern,'raio');assert.equal(saves,0);
 app.button('Alternativa').props.onClick();app.render();
 assert.equal(app.button('Ondas').props['aria-pressed'],true);
 app.button('Salvar uniforme').props.onClick();await app.flush();
 assert.equal(saves,1);assert.match(app.text(),/Uniforme alternativo salvo/);
 assert.equal(app.button('Cancelar').props.disabled,true);
});
test('camisa compacta usa o mesmo tecido e mantém a marca apenas na frente',()=>{
 const uniform={...defaultUniform(club.color,'#ffffff','home'),sponsor:'Marca'};
 for(const back of [false,true]){
   const app=appHarness({},[],'UniformEditor',{uniform,code:club.code,back},new Map(),'Jersey');
   app.render();assert.equal(app.component('JerseyFabric')?.props.uniform,uniform);
   assert.equal(app.text().includes('Marca'),!back);
 }
});
test('sede distingue o nível disponível do próximo investimento e respeita o limite',()=>{
 for(const level of [1,3]){
   const app=appHarness({},[],'Headquarters',{career:club,data:{facilities:[{kind:'training',level},{kind:'academy',level:2}]}});
   app.render();assert.match(app.text(),/Atual/);
   if(level===1)assert.match(app.text(),/6000000/);
   else assert.match(app.text(),/Nível máximo/);
 }
});
