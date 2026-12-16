import {test} from 'node:test';
import assert from 'node:assert/strict';
import {careerDecisions,careerGoal} from '../src/game-core/career-guidance.ts';
import {roles} from '../src/game-core/attributes.ts';
import {sportingDeadlines} from '../src/game-core/smart-advance.ts';
import {appHarness} from './helpers/component-harness.ts';

const career:any={id:'a',day:10,mode:'MOBA',country:'BR',name:'Aurora',balance:0};
const players:any[]=roles.MOBA.map((role,id)=>({id,role,nickname:'Lua'+id,mode:'MOBA',country:'BR'}));
const contracts:any[]=players.map(p=>({player_id:p.id,start_day:1,end_day:90,starter:1,salary:10}));
const base={career,mode:'MOBA' as const,players,contracts,outstanding:0};
const league:any={id:'e:1',key:'access',mode:'MOBA',name:'Liga Aurora',format:'league',startDay:8,participants:['career','b','c','d','e','f'].map(id=>({id,organization:id,name:id})),
 fixtures:[{id:'r1',home:'career',away:'b',day:8,phase:'regular',result:{score:[2,0],winner:'career'}},{id:'r2',home:'c',away:'career',day:12,phase:'regular',round:2,bestOf:3}]};
const season:any={number:3,pyramid:{access:'access',elite:'elite'},editions:[league,{key:'elite',mode:'MOBA',participants:[],fixtures:[]}]};
test('estreia, elenco completo, inscrição travada e modalidades independentes',()=>{
 assert.equal(careerGoal({...base,contracts:[]}).missing?.length,5);
 assert.equal(careerGoal(base).target,'competitions');
 assert.equal(careerGoal({...base,mode:'FPS'}).missing?.length,5);
 const locked={...league,registration:{players:[1,2,3,4]}};
 assert.deepEqual(careerGoal({...base,season:{...season,editions:[locked]}}).missing,[roles.MOBA[0]]);
});
test('acesso só para desafiante elegível, posição real e corte de playoffs',()=>{
 const goal=careerGoal({...base,season});
 assert.match(goal.title,/acesso/);assert.match(goal.detail!,/1º/);assert.equal(goal.target,'competition-table:3:e:1');
 const playoffs=careerGoal({...base,season:{...season,pyramid:undefined}});
 assert.match(playoffs.title,/playoffs/);assert.match(playoffs.reason,/4/);
 assert.doesNotMatch(careerGoal({...base,season:{...season,editions:[{...league,participants:[]}]}}).title,/playoffs|acesso/);
});
test('dívida real orienta a organização, mas não apaga uma final e não há título após eliminação',()=>{
 assert.equal(careerGoal({...base,outstanding:100}).target,'finances');
 const cup={...league,key:'cup',fixtures:[{...league.fixtures[1],phase:'final'}]};
 const final={...season,editions:[cup]};
 assert.match(careerGoal({...base,season:final,outstanding:200}).title,/título/);
 assert.doesNotMatch(careerGoal({...base,season:{...final,editions:[{...cup,champion:'c'}]}}).title,/título/);
});
const expiry={id:'expiry:1',deadline:17,playerId:1,label:'Contrato',target:'roster'};
const offer={id:'offer:n:2',deadline:19,playerId:2,label:'Contraproposta',target:'market'};
const sponsor:any={id:'a',company:'Solar',state:'pending',min_reputation:33,expires_day:25};
const finance={reputation:40,sponsors:[sponsor],outstanding:0};
test('urgência, proposta, patrocínio, filtros e remoção de duplicatas',()=>{
 assert.deepEqual(careerDecisions(career,players,[],{...finance,sponsors:[]}),[]);
 const items=careerDecisions(career,players,[offer,expiry,expiry,{...offer,deadline:8,id:'offer:old'},...sportingDeadlines(season,10)],finance,season);
 assert.deepEqual(items.map(i=>i.priority),['Urgente','Importante','Informativa']);
 assert.match(items[0].label,/Lua1/);
 assert.deepEqual(items.map(i=>i.target),['roster:renew:1','market:offer:n:2','sponsor:a']);
});
test('Central atualiza após avanço, elimina repetição na agenda e abre a renovação correta',async()=>{
 const links:string[]=[];
 const props={career,contracts:[contracts[1]],players,navigate:(s:string)=>links.push(s)};
 const app=appHarness({listCompetitions:async()=>({seasons:[]}),listMatches:async()=>[],listFinances:async()=>({...finance,sponsors:[]}),
   advancePlan:async(_:string,day:number)=>day===10?[expiry]:[]},[],'CareerDashboard',props);
 app.render();await app.flush();assert.match(app.text(),/Urgente/);
 app.button('Revisar contrato').props.onClick();assert.deepEqual(links,['roster:renew:1']);
 props.career={...career,day:18};app.render();await app.flush();assert.match(app.text(),/Sem decisões pendentes/);
});

test('a Central separa dois jogos no mesmo dia, o prazo da lista e o pedido de renovação',()=>{
 const editions=['MOBA','FPS'].map(mode=>({...league,id:mode,mode,startDay:11,
   fixtures:[{...league.fixtures[1],day:10,id:'game'+mode}]}));
 const world={...season,editions,rosterRegistration:true};
 const plan=[...sportingDeadlines(world,10),{...expiry,notify:true,deadline:80}];
 const items=careerDecisions(career,players,plan,{...finance,sponsors:[]},world);
 assert.deepEqual(items.slice(0,2).map(d=>d.fixtureId).sort(),['gameFPS','gameMOBA']);
 assert.equal(items.filter(d=>d.priority==='Urgente').length,4);
 assert.equal(items.at(-1)?.target,'market:renew:1');
 assert.ok(items.some(d=>d.target==='competition-rules:3:FPS'));
});
test('as inscrições só entram no objetivo durante a janela elegível e sem conflito',()=>{
 const cup={...league,id:'opt',participants:[],fixtures:[],startDay:12,endDay:26,entryWindow:{opens:9,closes:11,eligible:true}};
 const prior={...league,champion:'b',fixtures:[]};
 const world={...season,editions:[cup,prior]};
 const registration={id:'registration:opt',label:'Inscrição',target:'competition-entry:3:opt',deadline:11};
 assert.equal(careerGoal({...base,season:world}).target,registration.target);
 assert.equal(careerDecisions(career,players,[registration],finance,world)[0].target,registration.target);
 assert.notEqual(careerGoal({...base,season:world,training:[{day:12,mode:'MOBA'}]}).target,registration.target);
 for(const editions of [[cup],[cup,league],[{...cup,entryWindow:{...cup.entryWindow,eligible:false}},prior]]){
   const other={...world,editions};
   assert.notEqual(careerGoal({...base,season:other}).target,registration.target);
   assert.ok(!careerDecisions(career,players,[registration],finance,other).some(d=>d.id===registration.id));
 }
});
test('grupos e suíço respeitam os cortes e a expectativa gravada pertence à temporada',()=>{
 const fanGoal={season:3,expectation:2 as const};
 const grouped={...league,openingStage:{system:'groups',groups:[['career','b','c'],['d','e','f']],advancePerGroup:2}};
 const swiss={...league,openingStage:{system:'swiss',rounds:5,advance:3}};
 const goal=(e:any)=>careerGoal({...base,season:{...season,pyramid:undefined,editions:[e]},fanGoal});
 assert.match(goal(grouped).reason,/2 primeiros do grupo/);
 assert.match(goal(swiss).reason,/3 primeiros/);
 assert.match(goal(swiss).fan!,/final/);
 assert.equal(careerGoal({...base,season,fanGoal:{...fanGoal,season:2}}).fan,undefined);
});
test('sem chances matemáticas a orientação é a próxima série, sem promessa de playoffs',()=>{
 const games=['b','c','d','e'].flatMap(home=>[1,2].map(day=>({day,phase:'regular',home,away:'career',result:{score:[1,0],winner:home}})));
 const e={...league,fixtures:[...games,league.fixtures[1]]};
 const goal=careerGoal({...base,season:{...season,editions:[e]}});
 assert.doesNotMatch(goal.title,/playoffs|acesso/);
});
test('ação da negociação destaca e abre exclusivamente a proposta vinculada',async()=>{
 const app=appHarness({listNegotiations:async()=>[{id:'n:2',player_id:2,state:'accepted',expires_day:12}],
  listIncomingApproachHistory:async()=>[{team:'c',organization:'org',day:9,playerId:1,state:'open',expires:13,name:'Clube',fee:1000}],
  listMarketMoves:async()=>[],listRenewalRequests:async()=>[]},[],'MarketNegotiations',
  {career,players,contracts,focusDeal:'incoming:9:org:1',initialPending:true});
 app.render();await app.flush();
 const find=(node:any):any[]=>Array.isArray(node)?node.flatMap(find):node?.props?[node,...find(node.props.children)]:[];
 const selected=find(app.render()).filter(el=>el.type==='details'&&el.props.ref);
 assert.equal(selected.length,1);assert.equal(selected[0].key,'c:1:9');
 const row={open:false,scrollIntoView(){}};
 selected[0].props.ref(row);assert.ok(row.open);
});

test('atalhos da Central selecionam a edição e a aba, mesmo com outra edição salva',async()=>{
 const other={...league,id:'e:2'};
 for(const [destination,tab] of [['competition-table','Tabela'],['competition-agenda','Agenda'],['competition-rules','Regulamento']]){
   const app=appHarness({listCompetitions:async()=>({seasons:[{...season,editions:[other,league]}],awards:[]})},[],'Competitions',
     {career,initialEditionId:league.id,initialSeason:season.number,destination});
   app.render();await app.flush();
   const detail=app.component('CompetitionEdition');
   assert.equal(detail.props.edition.id,league.id);assert.equal(detail.props.initialTab,tab);
 }
});
test('atalho abre o contrato do atleta certo, sem aceitar a renovação',async()=>{
 const app=appHarness({listIncomingApproaches:async()=>[],listContractAlerts:async()=>[],listImportRegion:async()=>'cblol'},
  [],'Players',{career,players,contracts,organizations:{},view:'roster',initialRenewalId:1});
 app.render();await app.flush();
 const panel=app.component('RosterContracts');
 assert.equal(panel.props.player.id,1);assert.equal(panel.props.contract.player_id,1);assert.equal(panel.props.action,'renew');
});
test('viagem manual mantém o confronto selecionado no calendário',async()=>{
 const trip={id:'trip:r2',deadline:11,target:'operations',label:'Viagem · Liga Aurora'};
 const [item]=careerDecisions(career,players,[trip],finance,season);
 assert.equal(item.target,trip.id);
 const app=appHarness({listCompetitions:async()=>({seasons:[]}),listMatches:async()=>[],listPayroll:async()=>[]},
  [],'CareerCalendar',{career,players,contracts,initialTrip:'r2',onOperationsUpdate:()=>{},navigate:()=>{}});
 app.render();await app.flush();
 assert.equal(app.component('CareerOperations').props.initialTrip,'r2');
});
