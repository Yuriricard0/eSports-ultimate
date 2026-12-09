import {nextAnniversary} from '../src/game-core/calendar.ts';
import {organizationSchedule} from '../src/game-core/career-agenda.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appHarness} from './helpers/component-harness.ts';
import {careerAgenda} from '../src/game-core/career-agenda.ts';
import {seasonBoundaries} from '../src/game-core/renewal.ts';

const career={id:'a',foundedDay:1,name:'Alpha',code:'A',country:'BR',mode:'MOBA',difficulty:'Normal',balance:25000000,color:'#ef123b',symbol:'animals_wolf',created:'2026',day:360};
const edition=(mode:string,id:string,day:number)=>({mode,name:id,participants:[],fixtures:[{id,home:'career',away:'Rival',day,bestOf:3,result:null}]});
const seasons=[{editions:[edition('MOBA','Liga MOBA',364),edition('FPS','Copa CS2',361)]}];

test('agenda ordena compromissos conhecidos e marca o aniversário no calendário da carreira',()=>{
 const entries=careerAgenda(career,seasons as any,[],[{player_id:7,salary:100,end_day:362} as any],new Map([[7,'Nova']]));
 assert.deepEqual(entries.map(event=>event.day),[361,362,364,367]);
 assert.match(entries[1].label,/Nova/);
 assert.equal(entries[3].mode,null);
 assert.deepEqual(seasonBoundaries(366,367),[367]);
 assert.deepEqual(seasonBoundaries(367,370),[]);
});

test('calendário filtra as duas modalidades sem alterar os compromissos',async()=>{
 const opened:string[]=[];
 const app=appHarness({listPayroll:async()=>[],listMatches:async()=>[],listCompetitions:async()=>({seasons})},[],'CareerCalendar',{
   career,players:[],contracts:[],onOpenFixture:(id:string)=>opened.push(id),
 });
 app.render();await app.flush();
 assert.match(app.text(),/Copa CS2/);assert.match(app.text(),/Liga MOBA/);
 assert.match(app.text(),/Strike Division/);assert.match(app.text(),/Legends of Eternity/);
 app.control('Modalidade da agenda').props.onChange({target:{value:'FPS'}});app.render();
 assert.match(app.text(),/Copa CS2/);assert.doesNotMatch(app.text(),/Liga MOBA/);
 app.button('Abrir confronto').props.onClick();assert.deepEqual(opened,['Copa CS2']);
});

test('avançar pela data de fundação mostra aviso somente na carreira ativa',async()=>{
 const updated={...career,day:368};
 const app=appHarness({initialize:async()=>{},listCareers:async()=>[career],listWorldPlayers:async()=>[],listContracts:async()=>[],listImportedPlayers:async()=>[],
   advanceDays:async()=>({career:updated,report:{day:368}})});
 app.render();await app.flush();app.button('Continuar').props.onClick();await app.flush();
 assert.doesNotMatch(app.text(),/Feliz aniversário/);
 app.component('CareerDashboard').props.advance();await app.flush();
 assert.match(app.text(),/Feliz aniversário/);
 app.control('Fechar aviso de aniversário').props.onClick();app.render();
 assert.doesNotMatch(app.text(),/Feliz aniversário/);
});

test('fundação ausente não cria aniversário; fundação em 29/02 usa o último dia de fevereiro',()=>{
 assert.equal(nextAnniversary(null,1),undefined);
 const day=(date:string)=>(Date.parse(date)-Date.UTC(2027,2,14))/86400000;
 const founded=day('2028-02-29');
 assert.deepEqual(nextAnniversary(founded,founded),{day:day('2029-02-28'),age:1});
 assert.deepEqual(nextAnniversary(founded,day('2031-03-01')),{day:day('2032-02-29'),age:4});
});
test('compromissos simultâneos conservam modalidade e compromissos distantes continuam disponíveis',()=>{
 const events=organizationSchedule({...career,day:1},[],[],[{player_id:8,salary:1,end_day:40} as any],
 [{id:8,mode:'FPS',nickname:'Rio'}],[],{observations:0,trials:[{player_id:8,end_day:40}]});
 assert.deepEqual(events.slice(0,2).map(e=>[e.id,e.day,e.mode]),[['contract:8',40,'FPS'],['trial:8',40,'FPS']]);
});

test('Central e calendário concordam sobre três amistosos e atualizam a prévia após o avanço',async()=>{
 const props={career:{...career,day:20},players:[],contracts:[],navigate:(screen:string)=>destinations.push(screen)};
 const destinations:string[]=[];
 const data={listCompetitions:async()=>({seasons:[]}),listMatches:async()=>[52,31,40,32].map(day=>({id:'m'+day,day,mode:'FPS'})),
 listFinances:async()=>({sponsors:[]}),listPayroll:async()=>[],listNegotiations:async()=>[],getTrainingAgenda:async()=>[],getDashboardTalentAgenda:async()=>({trials:[],observations:0})};
 const central=appHarness(data,[],'CareerDashboard',props),calendar=appHarness(data,[],'CareerCalendar',props);
 central.render();calendar.render();await central.flush();await calendar.flush();
 assert.equal(central.text().match(/Amistoso preparado/g)?.length,3);
 assert.match(central.text(),/Em 11 dias/);assert.match(central.text(),/Em 12 dias/);assert.match(central.text(),/Em 20 dias/);assert.doesNotMatch(central.text(),/Em 32 dias/);
 assert.equal(calendar.text().match(/Amistoso preparado/g)?.length,4);
 central.button('Amistoso preparado').props.onClick();assert.deepEqual(destinations,['friendly']);
 props.career={...props.career,day:33};central.render();await central.flush();
 assert.match(central.text(),/Em 7 dias/);assert.match(central.text(),/Em 19 dias/);
});
