import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appHarness} from './helpers/component-harness.ts';
import {createDoubleElimination,progressDoubleElimination} from '../src/game-core/competition-formats.ts';
import {defaultCompetitionConfig,type Competition,type Season} from '../src/game-core/competitions.ts';

test('histórico de títulos pagina o acervo sem perder as temporadas antigas',async()=>{
 const awards=Array.from({length:22},(_,index)=>({season:22-index,competition_id:'award:'+index,
   team_id:'career',name:'Acervo-'+String(index).padStart(3,'0'),prestige:'Regional',prize:100}));
 const app=appHarness({listCompetitions:async()=>({seasons:[],awards,config:defaultCompetitionConfig})},[],'Competitions',{
   career:{id:'archive',mode:'MOBA',day:20},onOpenFixture:()=>{},
 });
 app.render();await app.flush();
 assert.match(app.text(),/Acervo-000/);
 assert.doesNotMatch(app.text(),/Acervo-020/);
 app.button('Próxima').props.onClick();app.render();
 assert.match(app.text(),/Acervo-020/);
 assert.doesNotMatch(app.text(),/Acervo-000/);
 app.button('Anterior').props.onClick();app.render();
 assert.match(app.text(),/Acervo-000/);
});

test('chave visível segue o motor e abre a série escolhida pelo ID',()=>{
 const participants=['Nova Wolves','Iron Ravens','Aurora','Titan'].map((name,index)=>({id:'t'+index,organization:'org'+index,name,code:'E'+index,logo:'',strength:50,reputation:50}));
 const edition:Competition={id:'s1:major',key:'cs_major',name:'Major',region:'Global',mode:'FPS',season:1,prestige:'Major',prize:0,reputationGain:0,
   finalBestOf:5,format:'knockout',participants,fixtures:[],champion:null,finalOrder:[],startDay:10,endDay:70,
   doubleElimination:createDoubleElimination(participants.map(team=>team.id),{upper:3,lower:3,final:5,grandFinal:'reset'})};
 progressDoubleElimination(edition);
 const first=edition.fixtures[0];
 first.result={winner:first.home,score:[2,1],maps:[],completedDay:first.day};
 let selected='';
 const app=appHarness({},[],'CompetitionBracket',{edition,open:(id:string)=>{selected=id;}});
 app.render();
 assert.match(app.text(),/Chave superior/);
 assert.match(app.text(),/Chave inferior/);
 assert.match(app.text(),/Grande final/);
 assert.match(app.text(),/Série de desempate/);
 const card=app.button('Nova Wolves');
 assert.match(card.props.children.props.children[1][0].props.className,/bracket-winner/);
 card.props.onClick();
 assert.equal(selected,first.id);
});

function portalFixture(){
 const participants=['Nova Wolves','Iron Ravens'].map((name,index)=>({id:'t'+index,organization:'o'+index,name,code:'T'+index,logo:'',strength:50,reputation:50}));
 const edition:Competition={id:'s1:major',key:'cs_major',name:'Major',region:'Global',mode:'FPS',season:1,prestige:'Major',prize:10000,reputationGain:5,
   finalBestOf:3,format:'knockout',participants,fixtures:[],champion:null,finalOrder:[],startDay:10,endDay:24};
 edition.fixtures.push({id:'series-1',competitionId:edition.id,day:10,season:1,home:'t0',away:'t1',phase:'final',round:1,bestOf:3,status:'scheduled',result:null});
 const regional:Competition={...edition,id:'s1:regional',key:'regional',name:'Liga Regional',prestige:'Regional',region:'Brasil',mode:'MOBA',fixtures:[]};
 const season:Season={number:1,year:2027,startDay:1,endDay:24,notices:[],editions:[edition,regional]};
 return {season,edition};
}

test('editor de uniformes alterna duas versões independentes e mantém o escudo na prévia',async()=>{
 const app=appHarness({listFinances:async()=>({sponsors:[]})},[],'UniformEditor',{
   career:{id:'uniform-test',name:'Nova Wolves',code:'NVW',mode:'MOBA',color:'#aa1133',symbol:'animals_wolf',day:10},onUpdated:async()=>{},
 });
 app.render();await app.flush();
 assert.match(app.text(),/Editor de Uniformes/);
 assert.match(app.text(),/Exportar PNG/);
 app.button('Alternativa').props.onClick();app.render();
 assert.match(app.text(),/Alternativa.*NVW/);
 app.button('Principal').props.onClick();app.render();
 assert.match(app.text(),/Principal.*NVW/);
});

test('loja filtra o catálogo, abre o produto correto e mantém inventário e setups acessíveis',()=>{
 let bought='';
 const app=appHarness({},[],'EquipmentShop',{career:{mode:'FPS'},players:[],busy:false,data:{balance:9999999,equipment:[],setups:[],equipmentPlayers:[]},
   buy:(id:string)=>{bought=id;},assign:()=>{}});
 app.render();
 assert.match(app.text(),/Divisão ativa ·\s+Strike Division/);
 app.button('Maré Oficina').props.onClick();app.render();
 assert.match(app.text(),/Coral Glide Strike/);
 assert.match(app.text(),/Maré Oficina 6\s+modelos/);
 app.button('Ver todas as marcas').props.onClick();app.render();
 app.button('Computador').props.onClick();app.render();
 assert.match(app.text(),/Núcleo Station/);
 assert.doesNotMatch(app.text(),/Vector One/);
 app.control('Preço').props.onChange({target:{value:'150000'}});app.render();
 assert.doesNotMatch(app.text(),/Núcleo Prism.*Comprar equipamento/);
 app.control('Preço').props.onChange({target:{value:''}});app.render();
 app.button('Núcleo Air').props.onClick();app.render();
 app.control('Segundo modelo').props.onChange({target:{value:'fps-computer-4'}});app.render();
 assert.match(app.text(),/Treino por peça/);
 app.button('Comprar equipamento').props.onClick();assert.equal(bought,'fps-computer-3');
 app.button('Inventário').props.onClick();app.render();
 assert.match(app.text(),/Nenhum equipamento/);
 app.button('Ver setups').props.onClick();app.render();
 assert.match(app.text(),/primeiro setup/);
});

test('loja compara com a peça equipada, pagina a vitrine e abre a marca escolhida',()=>{
 const data={balance:9999999,equipment:[{sku:'fps-mouse-1',quantity:1}],equipmentPlayers:[7],
   setups:[{player_id:7,category:'mouse',sku:'fps-mouse-1',unit:1}]};
 const app=appHarness({},[],'EquipmentShop',{career:{mode:'FPS'},data,players:[{id:7,nickname:'Nyx',mode:'FPS'}],
   busy:false,buy:()=>{},assign:()=>{}});
 app.render();
 assert.match(app.text(),/Comparar com o setup de\s+Nyx/);
 assert.match(app.text(),/Mouse\s+Vector One/);
 app.button('Próxima').props.onClick();app.render();
 assert.match(app.text(),/Página\s+2\s+de/);
 app.button('Fornecedores').props.onClick();app.render();
 app.control('Ver produtos de Sonara').props.onClick();app.render();
 assert.match(app.text(),/Sonara 4\s+modelos/);
 assert.match(app.text(),/Signal Comms/);
 assert.doesNotMatch(app.text(),/Vector Carbon/);
});

test('sala de troféus exibe somente conquistas da organização e abre o arquivo da edição',async()=>{
 const {season,edition}=portalFixture();
 edition.participants[0]={...edition.participants[0],id:'career',organization:'career'};
 edition.champion='career';
 edition.fixtures[0]={...edition.fixtures[0],home:'career',status:'completed',result:{winner:'career',score:[2,0],maps:[],completedDay:10}};
 const other=season.editions[1];other.champion='t1';
 const app=appHarness({listCompetitions:async()=>({seasons:[season],awards:[],config:defaultCompetitionConfig})},[],'TrophyRoom',{
   career:{id:'gallery-test',name:'Nova Wolves',code:'NVW',mode:'FPS',color:'#ee4371',symbol:'animals_wolf'},
   onOpenFixture:()=>{},
 });
 app.render();await app.flush();
 assert.match(app.text(),/Sala de Troféus/);
 assert.doesNotMatch(app.text(),/Liga Regional/);
 app.button('Major').props.onClick();app.render();
 app.button('Voltar à galeria').props.onClick();app.render();
 assert.ok(app.button('Major'));
});

test('portal filtra competições de terceiros e conserva favoritos ao reabrir',async()=>{
 const {season}=portalFixture(),storage=new Map<string,string>();
 const repo={listCompetitions:async()=>({seasons:[season],awards:[],config:defaultCompetitionConfig})};
 const props={career:{id:'portal-test',mode:'FPS',day:5,balance:0},onOpenFixture:()=>{}};
 const app=appHarness(repo,[],'Competitions',props,storage);
 app.render();await app.flush();
 assert.match(app.text(),/Major/);assert.match(app.text(),/Liga Regional/);
 app.control('Favoritar Major').props.onClick();app.render();
 app.button('Internacionais').props.onClick();app.render();
 assert.doesNotMatch(app.text(),/Liga Regional/);
 app.button('Major').props.onClick();app.render();
 const detail=app.component('CompetitionEdition');assert.equal(detail.props.edition.id,'s1:major');
 assert.equal(detail.props.favorite,true);
 detail.props.back();app.render();
 const reopened=appHarness(repo,[],'Competitions',props,storage);
 reopened.render();await reopened.flush();
 reopened.button('Favoritas').props.onClick();reopened.render();
 assert.equal(reopened.control('Favoritar Major').props['aria-pressed'],true);
 assert.doesNotMatch(reopened.text(),/Liga Regional/);
});

test('página de campeonato abre organizações, séries e os regulamentos pelos dados da edição',()=>{
 const {season,edition}=portalFixture();
 let fixture='',organization='';
 const page=appHarness({},[],'CompetitionEdition',{edition,season,seasons:[season],day:8,favorite:false,
   openFixture:(id:string)=>{fixture=id;},openOrganization:(id:string)=>{organization=id;}});
 page.render();
 assert.match(page.text(),/Próximos confrontos/);
 page.button('Ver confronto').props.onClick();assert.equal(fixture,'series-1');
 page.button('Nova Wolves').props.onClick();assert.equal(organization,'o0');
 page.button('Playoffs').props.onClick();page.render();
 assert.match(page.text(),/Nova Wolves.*Iron Ravens/);
 page.button('Estatísticas').props.onClick();page.render();
 assert.match(page.text(),/0\s+séries concluídas/);
 page.button('Regulamento').props.onClick();page.render();
 assert.match(page.text(),/Pináculo do Major/);
});

test('Academy navega entre visão geral, atletas e a mesma central de scouting',async()=>{
 let opened=false;
 const app=appHarness({
   listTraining:async()=>[],getAcademyEvaluation:async()=>({snapshots:[],tryouts:[],competitive:[],coach:false,coachAvailable:false}),
   listRankedWatch:async()=>({ids:[],history:[]}),
 },[],'Academy',{career:{id:'a',mode:'MOBA',day:20},players:[],contracts:[],view:'academy',onScouting:()=>{opened=true;}});
 app.render();await app.flush();
 assert.ok(app.component('AcademyOverview'));
 assert.equal(app.component('AcademyEvaluation'),undefined);
 app.button('Atletas').props.onClick();app.render();
 assert.equal(app.component('AcademyEvaluation').props.section,'reports');
 app.button('Scouting').props.onClick();app.render();
 assert.equal(app.component('AcademyEvaluation').props.section,'tryouts');
 app.button('Abrir Central de scouting').props.onClick();
 assert.equal(opened,true);
});

test('Central de negociações filtra propostas que vencem em breve e separa as expiradas',async()=>{
 const app=appHarness({
   listNegotiations:async()=>[
     {id:'1',player_id:1,state:'counter',expires_day:12,reason:'Salário abaixo da expectativa'},
     {id:'2',player_id:2,state:'accepted',expires_day:9,reason:'Termos aceitos'},
   ],
   listIncomingApproachHistory:async()=>[
     {team:'buyer',day:8,playerId:3,state:'open',expires:16,name:'Clube comprador',fee:1000},
   ],
   listMarketMoves:async()=>[],
   listRenewalRequests:async()=>[],
 },[],'MarketNegotiations',{career:{id:'a',day:10},players:[
   {id:1,nickname:'Alpha'},{id:2,nickname:'Bravo'},{id:3,nickname:'Charlie'},
 ],draft:null,initialPending:true});
 app.render();await app.flush();
 assert.match(app.text(),/Alpha/);assert.match(app.text(),/Charlie/);assert.doesNotMatch(app.text(),/Bravo/);
 app.control('Filtrar negociações').props.onChange({target:{value:'Vencem em até 3 dias'}});app.render();
 assert.match(app.text(),/Alpha.*Contraproposta/);
 assert.doesNotMatch(app.text(),/Bravo|Charlie/);
 app.control('Filtrar negociações').props.onChange({target:{value:'Recusadas ou expiradas'}});app.render();
 assert.match(app.text(),/Bravo.*Expirada/);
 assert.doesNotMatch(app.text(),/Alpha|Charlie/);
 app.control('Filtrar negociações').props.onChange({target:{value:'Recebidas'}});app.render();
 assert.match(app.text(),/Charlie.*Recebida/);
 assert.doesNotMatch(app.text(),/Alpha|Bravo/);
});

test('apresentação exige confirmação concluída e abre somente quando solicitada',async()=>{
 let finish:()=>void=()=>{};
 const signed=new Promise<void>(resolve=>{finish=resolve;});
 const app=appHarness({
   listNegotiations:async()=>[{id:'offer',player_id:1,state:'accepted',expires_day:12,reason:'Termos aceitos'}],
   listIncomingApproachHistory:async()=>[],listMarketMoves:async()=>[],listRenewalRequests:async()=>[],
 },[],'MarketNegotiations',{career:{id:'a',day:10},players:[{id:1,nickname:'Alpha'}],contracts:[],draft:null,onFinish:()=>signed});
 app.render();await app.flush();
 app.button('Assinar contrato').props.onClick();await app.flush();
 assert.doesNotMatch(app.text(),/Ver apresentação/);
 finish();await app.flush();
 assert.match(app.text(),/Ver apresentação de\s+Alpha/);
 assert.equal(app.component('SigningPresentation'),undefined);
 app.button('Ver apresentação').props.onClick();app.render();
 assert.equal(app.component('SigningPresentation').props.player.id,1);
 app.component('SigningPresentation').props.onClose();app.render();
 assert.equal(app.component('SigningPresentation'),undefined);
});

test('vitrine reserva a folha comprometida antes de indicar um agente livre',async()=>{
 const athlete={id:1,nickname:'Alpha',name:'Alpha',mode:'MOBA',role:'mid',country:'BR',overall:45,birthDay:-7300};
 const career={id:'a',mode:'MOBA',day:1,balance:1600000};
 const make=(payroll:number)=>appHarness({loadMarketOverview:async()=>({targets:[],usage:[],payroll})},[],'Players',
   {career,players:[athlete],contracts:[],organizations:{},view:'market'});
 const affordable=make(0);affordable.render();await affordable.flush();
 assert.match(affordable.text(),/Agente livre · sem taxa de transferência/);
 const expensive=make(100000);expensive.render();await expensive.flush();
 assert.match(expensive.text(),/Nenhuma oportunidade dentro do caixa/);
});

test('perfil rápido fecha sem perder busca nem ordenação na lista',()=>{
 const player={id:1,nickname:'Alpha',name:'Atleta Alpha',mode:'MOBA',role:'mid',country:'BR',birthDay:-7300,overall:70};
 const app=appHarness({loadMarketOverview:async()=>({targets:[],usage:[]})},[],'Players',{career:{id:'a',mode:'MOBA',day:1},players:[player],contracts:[],organizations:{},view:'market'});
 app.render();app.control('Buscar jogador').props.onChange({target:{value:'Alpha'}});app.control('Ordenar jogadores').props.onChange({target:{value:'age'}});app.render();
 app.control('Perfil de Alpha').props.onClick();app.render();
 assert.equal(app.component('PlayerProfilePanel').props.player.id,1);
 app.component('PlayerProfilePanel').props.onClose();app.render();
 assert.equal(app.component('PlayerProfilePanel'),undefined);
 assert.equal(app.control('Buscar jogador').props.value,'Alpha');
 assert.equal(app.control('Ordenar jogadores').props.value,'age');
});

test('ranked em ascensão exige histórico e mantém a classificação original',async()=>{
 const base={name:'Jogador',mode:'MOBA',role:'mid',country:'BR',birthDay:-7000,overall:70,status:'ranked'};
 const players=[{...base,id:1,nickname:'Em Progresso',developmentHistory:[{day:60,overall:69}],rankedPerformance:{points:1000,winRate:50}},
   {...base,id:2,country:'US',nickname:'Sem Histórico',rankedPerformance:{points:2000,winRate:50}}];
 const app=appHarness({getSoloQueue:async()=>({seasons:[],comparison:{from:113,to:120,climbers:[{id:1,mode:'MOBA',position:2,rise:1}]}}),loadMarketOverview:async()=>({targets:[],usage:[]}),listRankedWatch:async()=>({ids:[],history:[]})},[],'Players',{career:{id:'a',mode:'MOBA',day:120},players,contracts:[],organizations:{},view:'ranked'});
 app.render();await app.flush();app.control('Em ascensão').props.onChange({target:{checked:true}});app.render();
 assert.match(app.text(),/#2 ·\s*Em Progresso/);
 assert.doesNotMatch(app.text(),/Sem Histórico/);
 app.control('País da ranked').props.onChange({target:{value:'BR'}});app.render();
 assert.match(app.text(),/#2 ·\s*Em Progresso/);
 assert.match(app.text(),/posição\s+no ranking mundial/);
});

test('filtros e ordenação da lista sobrevivem à volta e respeitam a carreira e a tela',()=>{
 const career={id:'a',mode:'MOBA',day:1};
 const players=[
   {id:1,nickname:'Alpha',name:'Equipe A',mode:'MOBA',role:'mid',country:'BR',birthDay:-7300,overall:70},
   {id:2,nickname:'Bravo',name:'Equipe B',mode:'MOBA',role:'mid',country:'BR',birthDay:-9000,overall:40},
 ];
 const props={career,players,contracts:[],organizations:{},view:'players'};
 const app=appHarness({loadMarketOverview:async()=>({targets:[],usage:[]})},[],'Players',props);
 app.render();
 assert.ok(app.text().indexOf('Alpha')<app.text().indexOf('Bravo'));
 app.control('Ordenar jogadores').props.onChange({target:{value:'age'}});
 app.control('Buscar jogador').props.onChange({target:{value:'Equipe'}});
 app.remount();
 assert.equal(app.control('Buscar jogador').props.value,'Equipe');
 assert.equal(app.control('Ordenar jogadores').props.value,'age');
 assert.ok(app.text().indexOf('Bravo')<app.text().indexOf('Alpha'));
 props.view='market';app.remount();
 assert.equal(app.control('Buscar jogador').props.value,'');
 props.view='players';props.career={...career,id:'b'};app.remount();
 assert.equal(app.control('Ordenar jogadores').props.value,'overall');
});

test('Central conta apenas decisões disponíveis no dia da carreira',async()=>{
 const finance={reputation:40,sponsors:[
   {id:'solar',company:'Solar',state:'pending',expires_day:20,min_reputation:30},
   {state:'pending',expires_day:20,min_reputation:70},
 ]};
 const destinations:string[]=[];
 const app=appHarness({
   listCompetitions:async()=>({seasons:[{editions:[{mode:'MOBA',name:'Liga',participants:[],fixtures:[{id:'g1',home:'career',away:'rival',day:10}]}]}]}),
   listMatches:async()=>[],
   advancePlan:async()=>[{id:'fixture:g1',fixtureId:'g1',deadline:10,label:'Liga'}, {id:'offer:n',playerId:7,label:'Contraproposta',deadline:11},{id:'offer:old',deadline:9}],
   listFinances:async()=>finance,
 },[],'CareerDashboard',{career:{id:'a',mode:'MOBA',day:10},players:[],contracts:[],navigate:(screen:string)=>destinations.push(screen)});
 app.render();await app.flush();
 assert.match(app.text(),/Decisões pendentes\s+3/);
 assert.match(app.text(),/Patrocínio · Solar/);
 app.button('Contraproposta').props.onClick();
 assert.deepEqual(destinations,['market:offer:n']);
});

test('Central apresenta as duas partidas pendentes e abre a escolhida pelo ID após reabrir',async()=>{
 const opened:string[]=[];
 const editions=['MOBA','FPS'].map(mode=>({mode,name:'Liga '+mode,participants:[{id:'career',name:'Aurora'},{id:mode,name:'Rival '+mode,code:mode}],
  fixtures:[{id:'g-'+mode,home:'career',away:mode,day:10,phase:'regular',round:1,bestOf:3,status:'scheduled'}]}));
 const app=appHarness({
   listCompetitions:async()=>({seasons:[{editions}]}),listMatches:async()=>[],
   listNegotiations:async()=>[],listFinances:async()=>({reputation:40,sponsors:[]}),
 },[],'CareerDashboard',{career:{id:'a',name:'Aurora',mode:'MOBA',day:10},players:[],contracts:[],onNewsFixture:(id:string)=>opened.push(id)});
 app.render();await app.flush();
 assert.match(app.text(),/Rival MOBA/);assert.match(app.text(),/Rival FPS/);
 assert.match(app.text(),/Dia de jogo/);assert.doesNotMatch(app.text(),/Disputar amistoso/);
 app.button('Disputar partida').props.onClick();
 assert.deepEqual(opened,['g-FPS']);
 app.remount();await app.flush();assert.match(app.text(),/Rival MOBA/);
});
test('Central avança e volta entre grupos de notícias públicas',async()=>{
 const items=Array.from({length:5},(_,id)=>({id:String(id),title:'Manchete '+id,kind:'confirmed'}));
 const panel=appHarness({listCareerNews:async()=>({items})},[],'News',{career:{id:'a'}},new Map(),'NewsPanel');
 panel.render();await panel.flush();
 assert.match(panel.text(),/1\s+\/\s+2/);
 panel.control('Próximas notícias').props.onClick();panel.render();
 assert.match(panel.text(),/2\s+\/\s+2/);
 panel.control('Notícias anteriores').props.onClick();panel.render();
 assert.match(panel.text(),/1\s+\/\s+2/);
});

test('portal restaura os filtros combinados e a ordem ao retornar e permite limpar a seleção',async()=>{
 const calls:any[]=[];
 const app=appHarness({listCareerNews:async(_id:string,filters:any)=>{
   calls.push(filters);return {total:0,items:[],available:{modes:['FPS'],organizations:['rival'],categories:['Mercado']}};
 }},[],'News',{career:{id:'noticias',name:'Aurora',day:4}},new Map(),'NewsPageView');
 const settle=async()=>{await new Promise(r=>setTimeout(r,210));await app.flush();};
 app.render();await settle();
 app.button('Mercado').props.onClick();
 app.control('Filtrar notícias por modalidade').props.onChange({target:{value:'FPS'}});
 app.control('Filtrar notícias por organização').props.onChange({target:{value:'rival'}});
 app.control('Ordenação das notícias').props.onChange({target:{value:'relevance'}});
 app.render();await settle();app.remount();await settle();
 assert.match(app.text(),/Filtros ativos/);assert.match(app.text(),/Nenhuma notícia encontrada/);
 const last=calls.at(-1);assert.deepEqual([last.mode,last.organizationId,last.category,last.order],['FPS','rival','Mercado','relevance']);
 app.button('Limpar filtros').props.onClick();app.render();await settle();
 assert.equal(calls.at(-1).organizationId,'');assert.doesNotMatch(app.text(),/Filtros ativos/);
});

test('setup abre a categoria da peça ausente sem efetuar compra',()=>{
 const app=appHarness({},[],'EquipmentShop',{career:{mode:'FPS'},players:[{id:7,nickname:'Nyx',mode:'FPS'}],busy:false,
 data:{balance:900000,equipmentPlayers:[7],equipment:[],setups:[]},buy:()=>assert.fail(),assign:()=>assert.fail()});
 app.render();app.button('Setups').props.onClick();app.render();
 app.control('Buscar Monitor na loja').props.onClick();app.render();
 assert.match(app.text(),/Lumera Pivot/);
 assert.doesNotMatch(app.text(),/Vector One/);
});


test('mercado mantém a nacionalidade ao negociar diretamente no perfil e filtra os alvos',async()=>{
 const base={id:1,nickname:'Alpha',name:'Alpha',mode:'MOBA',role:'mid',country:'BR',birthDay:-7300,overall:70};
 const players=[base,{...base,id:2,nickname:'Pulse6',country:'DE'}];
 const app=appHarness({loadMarketOverview:async()=>({targets:[1,2],usage:[],bids:[],payroll:0})},[],'Players',
  {career:{id:'a',mode:'MOBA',day:1,balance:50000000},players,contracts:[],organizations:{},view:'market'});
 app.render();await app.flush();
 app.control('Nacionalidade').props.onChange({target:{value:'DE'}});app.render();
 assert.doesNotMatch(app.text(),/Alpha/);
 app.control('Perfil de Pulse6').props.onClick();app.render();
 const profile=()=>app.component('PlayerProfilePanel').props;
 profile().marketAction.props.onClick();app.render();
 assert.equal(profile().marketAction.props.player.id,2);
 profile().marketAction.props.cancel();app.render();
 assert.equal(profile().player.id,2);
 profile().onClose();app.render();
 assert.equal(app.control('Nacionalidade').props.value,'DE');
 app.button('Alvos (').props.onClick();app.render();
 assert.match(app.text(),/Pulse6/);
 assert.doesNotMatch(app.text(),/Alpha/);
 app.button('Limpar filtros').props.onClick();app.render();
 assert.match(app.text(),/Alpha/);
});
