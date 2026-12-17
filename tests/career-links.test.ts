import {test} from 'node:test';
import assert from 'node:assert/strict';
import {affiliation,teamEditions} from '../src/game-core/career-links.ts';
import {appHarness} from './helpers/component-harness.ts';
const career:any={id:'a',day:20,mode:'MOBA',country:'BR',name:'Aurora'};
const player:any={id:1,mode:'FPS',organization:'org',team:'red',aiContractEnd:24,aiContractSalary:5600,role:'awper',nickname:'Sol',country:'BR',overall:80,attributes:{}};
const contract:any={player_id:1,start_day:1,end_day:24,salary:1000,starter:1};
const catalog:any={organizations:[{id:'org',name:'Alfa',country:'BR',code:'ALF'}],
 teams:['blue','red'].map(id=>({id,organization:'org',league:id,name:id})),leagues:[{id:'blue',discipline:'MOBA'},{id:'red',discipline:'FPS'}]};
test('identidade ativa substitui vínculos antigos, empréstimo e aposentadoria não concedem gestão',()=>{
 assert.equal(affiliation(player,[],20,catalog).organization,'org');
 assert.equal(affiliation(player,[],25,catalog).organization,undefined);
 assert.equal(affiliation({...player,status:'retired'},[],20,catalog).organization,undefined);
 assert.equal(affiliation(player,[contract],20,catalog).organization,'career');
 assert.equal(affiliation(player,[contract],20,catalog).manageable,true);
 assert.equal(affiliation(player,[{...contract,loan:true}],20,catalog).manageable,false);
 assert.equal(affiliation(player,[contract],25,catalog).manageable,false);
 assert.equal(affiliation(player,[],20,{...catalog,organizations:[]}).organization,undefined);
 const out=affiliation({...player,organization:null,team:null,onLoan:true},[],20,catalog,[{player_id:1,start_day:12,end_day:31,destination:'red'} as any]);
 assert.equal(out.organization,'org');assert.equal(out.manageable,false);
});
const edition:any={id:'a:1',key:'league',mode:'FPS',name:'Liga',participants:[{id:'red',organization:'org',name:'Equipe vermelha'}],fixtures:[],finalOrder:[],prestige:'Regional',format:'league',startDay:15,endDay:50};
const season:any={number:2,year:2028,editions:[edition]};
test('histórico de participação exige temporada, equipe, modalidade e organização corretas',()=>{
 const old={number:1,year:2027,editions:[{...edition,id:'a:0',champion:'red'},{...edition,id:'wrong',mode:'MOBA'}]};
 const rows=teamEditions([season,old],'org','red','FPS');
 assert.deepEqual(rows.map(r=>r.id),['a:1','a:0']);
 assert.deepEqual(teamEditions([season],'org','blue','FPS'),[]);
 assert.deepEqual(teamEditions([season],'unknown','red','FPS'),[]);
});

test('perfil abre a equipe exata e só um contrato próprio exibe a gestão',async()=>{
 const opened:any[]=[];
 const props={career,player,players:[player],contracts:[] as any[],organizations:{org:'Alfa'},links:{catalog,loans:[],open:(v:any)=>opened.push(v)}};
 const app=appHarness({},[],'PlayerProfilePanel',props);
 app.render();await app.flush();
 app.button('Alfa').props.onClick();assert.equal(opened[0].team,'red');assert.equal(opened[0].mode,'FPS');
 assert.match(app.text(),/Contrato/);assert.doesNotMatch(app.text(),/Gerenciar contrato/);
 props.contracts=[contract];app.render();
 app.button('Gerenciar contrato').props.onClick();assert.equal(opened[1].id,1);assert.equal(opened[1].kind,'renew');
 props.contracts=[{...contract,loan:true}];app.render();assert.doesNotMatch(app.text(),/Gerenciar contrato/);
});
test('organização mantém equipe selecionada ao abrir e fechar o perfil',async()=>{
 const app=appHarness({},[],'WorldDirectory',{catalog,players:[player],career,contracts:[],view:'organizations',initialOrganizationId:'org',initialTeamId:'red',links:{catalog,loans:[]}});
 app.render();await app.flush();
 app.control('Perfil de Sol').props.onClick();app.render();
 assert.equal(app.component('PlayerProfilePanel').props.player.id,1);
 app.component('PlayerProfilePanel').props.onClose();app.render();
 assert.equal(app.component('TeamCompetitions').props.team,'red');
 assert.ok(app.control('Perfil de Sol'));
});
test('histórico da organização abre a temporada indicada sem confundir nomes de torneios',async()=>{
 const opened:any[]=[];
 const app=appHarness({listCompetitions:async()=>({seasons:[season,{number:1,year:2027,editions:[{...edition,id:'old',champion:'red'}]}]})},[],'TeamCompetitions',
 {careerId:'a',organization:'org',team:'red',mode:'FPS',history:true,links:{open:(v:any)=>opened.push(v)}});
 app.render().props.onToggle({currentTarget:{open:true}});app.render();await app.flush();
 app.button('2027').props.onClick();
 assert.equal(opened[0].season,1);assert.equal(opened[0].id,'old');
});
test('tabela, calendário e resultado preservam a referência exata da equipe',async()=>{
 const hits:string[][]=[];
 const home={id:'career',organization:'career',name:'Aurora'};
 const game={id:'g',home:'career',away:'red',phase:'regular',round:1,bestOf:3,day:18,result:{score:[1,2],winner:'red',completedDay:18}};
 const cup={...edition,participants:[home,...edition.participants],fixtures:[game],prize:0};
 const app=appHarness({},[],'CompetitionEdition',{edition:cup,season,seasons:[season],day:20,openOrganization:(...args:string[])=>hits.push(args)});
 app.render();await app.flush();
 for(const tab of ['Tabela','Agenda']){
   app.button(tab).props.onClick();app.render();app.button('Equipe vermelha').props.onClick();
 }
 assert.deepEqual(hits,[['org','red','FPS'],['org','red','FPS']]);
});
test('referência removida não abre outra organização nem outra edição',async()=>{
 const club=appHarness({},[],'WorldDirectory',{catalog,players:[],career,view:'organizations',initialOrganizationId:'old',embedded:true});
 club.render();assert.match(club.text(),/indisponível/);
 const app=appHarness({listCompetitions:async()=>({seasons:[season],awards:[]})},[],'Competitions',
  {career,embedded:true,initialSeason:1,initialEditionId:'a:1'});
 app.render();await app.flush();
 assert.match(app.text(),/indisponível/);
});

test('notícia usa referências válidas e mantém a leitura ao consultar um atleta',async()=>{
 const opened:any[]=[];
 const props={career,players:[player],catalog,contracts:[],onPlayer:(id:number)=>opened.push(id),onNavigate:(s:string)=>opened.push(s),onClose:()=>opened.push('close'),
  item:{id:'news',day:7,season:2,playerId:1,organizationId:'org',competitionId:'a:1',category:'Jogadores',title:'Sol e Alfa',summary:'Resumo'}};
 const app=appHarness({listRelatedNews:async()=>({items:[]}),listCompetitions:async()=>({seasons:[season]})},[],'News',props,new Map(),'NewsReader');
 app.render();await app.flush();
 app.button('Perfil atual').props.onClick();app.button('Alfa').props.onClick();app.button('Ver competição').props.onClick();
 assert.deepEqual(opened,[1,'organization:org','competition:2:a:1']);
 props.item={...props.item,id:'missing',organizationId:'unknown',competitionId:'other',playerId:9};app.render();await app.flush();
 assert.doesNotMatch(app.text(),/Perfil atual|Ver competição|Alfa →/);
});
