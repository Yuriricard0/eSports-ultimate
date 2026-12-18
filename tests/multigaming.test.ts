import {test} from 'node:test';
import assert from 'node:assert/strict';
import {organizationSchedule,agendaHighlights,agendaPages} from '../src/game-core/career-agenda.ts';
import {appHarness} from './helpers/component-harness.ts';

const career:any={id:'u',mode:'MOBA',day:5,country:'BR',name:'Aurora'};
const edition=(mode:string,day=10)=>({id:'s:'+mode,mode,key:mode,name:'Liga '+mode,startDay:8,endDay:30,
 participants:[{id:'career',organization:'career'},{id:'rival',organization:'club',name:'Rival'}],
 fixtures:[{id:'g:'+mode,day,phase:'regular',round:1,home:'career',away:'rival',bestOf:3}]});
const season:any={number:1,startDay:1,endDay:50,editions:[edition('MOBA'),edition('FPS')]};
const schedule=(editions:any[],training:any[]=[])=>organizationSchedule(career,[{...season,editions}],[],[],[],training);
const alerts=(editions:any[])=>agendaHighlights(schedule(editions),5);
test('duas partidas em modalidades distintas são coincidência e conservam seus IDs',()=>{
 const events=schedule(season.editions);
 const [alert]=agendaHighlights([...events,...events],5);
 assert.equal(alert.level,'Coincidência de agenda');
 assert.deepEqual(alert.events.map(e=>e.fixtureId).sort(),['g:FPS','g:MOBA']);
 assert.equal(alerts([edition('FPS')]).length,0);
 assert.equal(alerts([edition('FPS'),edition('MOBA',11)]).length,0);
 assert.equal(alerts([edition('FPS'),{...edition('MOBA'),fixtures:[]}]).length,0);
 assert.equal(agendaHighlights(events.filter(e=>e.mode==='FPS'),5).length,0);
});
test('previsões, rivais, partidas concluídas e prazos vencidos ficam fora dos alertas',()=>{
 const fps=edition('FPS'),game=fps.fixtures[0];
 for(const row of [{...game,home:'other'},{...game,result:{winner:'career'}},{...game,status:'completed'}])
   assert.equal(alerts([edition('MOBA'),{...fps,fixtures:[row]}]).length,0);
 const events=schedule(season.editions);
 const only=events.filter(x=>x.mode==='FPS');
 for(const change of [{status:'forecast' as const},{own:false},{day:3,target:'roster' as const}]){
   assert.deepEqual(agendaHighlights([...only,...events.filter(e=>e.mode==='MOBA').map(e=>({...e,...change}))],5),[]);
 }
});
test('inscrição próxima pede atenção, impedimento depende de regra da própria modalidade',()=>{
 const cup={...edition('FPS'),key:'cup',id:'cup',participants:[],fixtures:[],entryWindow:{opens:2,closes:11,eligible:true},startDay:12};
 const editions=[edition('MOBA'),cup];
 assert.equal(alerts(editions)[0].level,'Atenção necessária');
 assert.equal(alerts([edition('MOBA',6),cup]).length,0);
 const planned=(mode:string)=>agendaHighlights(schedule(editions,[{mode,day:12,kind:'team'}]),5);
 assert.equal(planned('FPS')[0].level,'Conflito real');
 assert.doesNotMatch(planned('MOBA')[0].level,/Conflito/);
});
test('paginação mantém compromissos relacionados juntos na virada de página',()=>{
 const games=schedule(season.editions).filter(e=>e.fixtureId);
 const rows=[...Array.from({length:11},(_,i)=>({...games[0],id:String(i),day:6,own:false})),...games];
 const pages=agendaPages(rows,5);
 assert.equal(pages.length,2);
 assert.equal(pages[1][0].events.length,2);
});

const repo={listCompetitions:async()=>({seasons:[season]}),listPayroll:async()=>[],listMatches:async()=>[],
 advancePlan:async()=>[],listFinances:async()=>({sponsors:[],reputation:40,outstanding:0})};
test('filtrar e restaurar a agenda preserva modalidade e remove o agrupamento escondido',async()=>{
 const opened:string[]=[];
 const app=appHarness(repo,[],'CareerCalendar',{career,players:[],contracts:[],onOpenFixture:(id:string)=>opened.push(id)});
 app.render();await app.flush();
 assert.match(app.text(),/Coincidência de agenda/);assert.match(app.text(),/2\s+compromissos/);
 app.control('Modalidade da agenda').props.onChange({target:{value:'FPS'}});app.render();
 app.remount();await app.flush();
 assert.doesNotMatch(app.text(),/Coincidência de agenda|Liga MOBA/);
 app.button('Abrir confronto').props.onClick();assert.deepEqual(opened,['g:FPS']);
});
test('Central abre os dois confrontos futuros pelo ID sem desabilitar o avanço',async()=>{
 const opened:string[]=[];
 const props={career,players:[],contracts:[],onNewsFixture:(id:string)=>opened.push(id),busy:false};
 const app=appHarness(repo,[],'CareerDashboard',props);
 app.render();await app.flush();
 assert.match(app.text(),/Coincidência de agenda/);
 app.button('Liga MOBA').props.onClick();app.button('Liga FPS').props.onClick();
 assert.deepEqual(opened,['g:MOBA','g:FPS']);
 assert.equal(app.button('Avançar dia').props.disabled,false);
});
test('ao atualizar a data, só a partida ainda em aberto permanece',async()=>{
 let editions=season.editions;
 const props={career,players:[],contracts:[]};
 const app=appHarness({...repo,listCompetitions:async()=>({seasons:[{...season,editions}]})},[],'CareerCalendar',props);
 app.render();await app.flush();assert.match(app.text(),/Coincidência/);
 editions=[edition('MOBA')];props.career={...career,day:10};app.render();await app.flush();
 assert.doesNotMatch(app.text(),/Coincidência|Liga FPS/);assert.match(app.text(),/Liga MOBA/);
});
test('ao sair da transmissão, o botão da agenda devolve a tela original',async()=>{
 const app=appHarness({initialize:async()=>{},listCareers:async()=>[career],listWorldPlayers:async()=>[],listContracts:async()=>[],listImportedPlayers:async()=>[]});
 app.render();await app.flush();app.button('Continuar').props.onClick();await app.flush();
 app.component('CareerDashboard').props.navigate('calendar');app.render();
 app.component('CareerCalendar').props.onOpenFixture('g:FPS');app.render();
 assert.equal(app.component('Matches').props.fixtureId,'g:FPS');
 app.button('Voltar à agenda').props.onClick();app.render();
 assert.ok(app.component('CareerCalendar'));
});

test('Central conserva a divisão consultada sem mostrar a liga de outra modalidade',async()=>{
 const opened:string[]=[];
 const view=appHarness(repo,[],'CareerDashboard',{career,contracts:[],players:[],leagueName:'Liga inicial',
   followNews:(target:string,mode:string)=>opened.push(target+':'+mode)});
 await view.flush();
 view.button('FPS').props.onClick();view.render();
 assert.doesNotMatch(view.text(),/Liga inicial/);
 view.control('Ver meu elenco').props.onClick();
 assert.deepEqual(opened,['organization:career:FPS']);
 view.remount();await view.flush();
 assert.equal(view.button('FPS').props['aria-pressed'],true);
});
