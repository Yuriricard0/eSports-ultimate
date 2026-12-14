import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {schema,type Career} from '../src/game-core/career.ts';
import {contractSchema,hire,type Player} from '../src/game-core/recruitment.ts';
import {migrateCalendar} from '../src/game-core/calendar.ts';
import {phaseOneSchema} from '../src/game-core/identity.ts';
import {academyEvaluationSchema} from '../src/game-core/academy-evaluation.ts';
import {negotiationSchema} from '../src/game-core/negotiation.ts';
import {competitionSchema} from '../src/game-core/competition-store.ts';
import {departPlayer,renewContract} from '../src/game-core/market.ts';
import {approachSchema} from '../src/game-core/market-interest.ts';
import {newsSchema,synchronizeNews,listNews,recordNews,relatedNews,dailyActivity,processMoodEvent,recordDevelopmentNews,currentPlayerSituation} from '../src/game-core/news.ts';
import {definitions} from '../src/game-core/attributes.ts';
import {editorialOutlet,editorialQuota,seriesHeadline} from '../src/game-core/news-editorial.ts';
import {interviewCandidates} from '../src/game-core/news-communications.ts';
import {recordFanExpectation} from '../src/game-core/news.ts';
import {fanExpectation,socialFromNews} from '../src/game-core/news-social.ts';
import {recordedRivalries,resolveRumor,rivalryHistory} from '../src/game-core/news-stories.ts';
import {academyChampions,seasonRetrospective} from '../src/game-core/news-retrospective.ts';
import type {Competition,Season} from '../src/game-core/competitions.ts';

test('retrospectiva legada usa a data jogada e inclui só fatos públicos da temporada',()=>{
 const event={id:'s1:liga',key:'liga',season:1,mode:'MOBA',name:'Liga',prestige:'Regional',champion:'career',finalOrder:['career','r'],
   participants:[{id:'career',name:'Aurora'},{id:'r',name:'Rival'}],endDay:100,
   fixtures:[{id:'final',phase:'final',home:'career',away:'r',result:{winner:'career',completedDay:90,score:[3,1],maps:[]}}]} as Competition;
 const season={number:1,year:2027,startDay:10,editions:[event]} as Season;
 const make=(id:string,day:number,kind:'confirmed'|'rumor',channel:'public'|'messages')=>
   ({id,day,kind,channel,category:'Mercado',origin:'contract',title:id} as const);
 const stories=[make('Contrato válido',50,'confirmed','public'),make('Fora do período',95,'confirmed','public'),
   make('Informação privada',52,'confirmed','messages'),make('Apenas rumor',55,'rumor','public'),
   {...make('Nyx venceu o Mundial',82,'confirmed','public'),origin:'academy-champion' as const,playerId:7}];
 assert.equal(seasonRetrospective(season,undefined,89,'Aurora',stories,new Map()),undefined);
 const archive=seasonRetrospective(season,undefined,90,'Aurora',stories,new Map())!;
 assert.equal(archive.day,90);
 assert.match(archive.content,/Contrato válido/);
 assert.match(archive.content,/Atletas com passagem pela Academy\nNyx venceu o Mundial/);
 assert.ok(archive.relatedStoryIds.includes('Nyx venceu o Mundial'));
 assert.doesNotMatch(archive.content,/Fora do período|Informação privada|Apenas rumor/);
});

test('trajetória da Academy exige passagem anterior e presença comprovada na final mundial',()=>{
 const event={id:'s4:moba_world',key:'moba_world',season:4,mode:'MOBA',name:'Mundial de MOBA',championship:{
   day:100,finalId:'final',champion:{id:'r',name:'Rival'},roster:[{id:7,nickname:'Nyx'},{id:8,nickname:'Lynx'}],
 }} as Competition;
 const stories=academyChampions(event,'r','Aurora',new Map([[7,10],[8,101],[9,20]]));
 assert.equal(stories.length,1);
 assert.match(stories[0].title,/Nyx.*Mundial.*Academy de Aurora/);
 assert.equal(stories[0].fixtureId,'final');
 assert.deepEqual(stories[0].relatedStoryIds,['champion:4:s4:moba_world']);
 assert.deepEqual(academyChampions(event,'career','Aurora',new Map([[7,10]])),[]);
});

test('rumor nasce de fim público de contrato e liga apenas fatos posteriores verificáveis',()=>{
 const {db,run,read,all}=setup();
 try{
   hire(run,read,'a',player);
   run('UPDATE web_contracts SET end_day=5 WHERE player_id=7');
   run("UPDATE careers SET day=6 WHERE id='a'");
   synchronizeNews(run,read,all,{...career,day:6},[player],catalog);
   const [rumor]=listNews(read,all,'a',{kind:'rumor',channel:'public'}).items;
   assert.ok(rumor);assert.equal(rumor.credibility,'baixa');
   assert.equal(relatedNews(read,all,{...career,day:6},rumor.id).rumor?.status,'open');
   const archived=JSON.stringify(rumor);
   recordNews(run,read,'a',{id:'private-option',channel:'messages',origin:'contract',day:7,category:'Mercado',playerId:7,title:'Oferta privada',summary:'Não publicada'});
   assert.equal(relatedNews(read,all,{...career,day:7},rumor.id).rumor?.status,'open');
   assert.equal(relatedNews(read,all,{...career,day:37},rumor.id).rumor?.status,'stale');
   run("UPDATE careers SET day=9 WHERE id='a'");hire(run,read,'a',player);
   synchronizeNews(run,read,all,{...career,day:9},[player],catalog);
   const resolution=relatedNews(read,all,{...career,day:9},rumor.id);
   assert.equal(resolution.rumor?.status,'confirmed');
   assert.equal(resolution.rumor?.evidence?.id,'contract:7:9');
   assert.ok(resolution.items.some(item=>item.id===rumor.sourceNewsId));
   assert.ok(!resolution.items.some(item=>item.id==='private-option'));
   assert.equal(JSON.stringify(listNews(read,all,'a',{kind:'rumor',channel:'public'}).items[0]),archived);
   assert.equal(resolveRumor(rumor,[{...rumor,id:'retired:7',kind:'confirmed',day:8,origin:'retirement'}],9).status,'denied');
 }finally{db.close();}
});

test('rivalidade exige jogos disputados e gera uma história a partir das séries registradas',()=>{
 const {db,run,read,all}=setup();
 try{
   const participants=[{id:'career',organization:'career',name:'Aurora',reputation:60},{id:'r',organization:'rival',name:'Rival',reputation:60}];
   const make=(id:string,day:number,phase:string,winner:string)=>({id,phase,home:'career',away:'r',round:1,bestOf:3,result:{winner,completedDay:day,score:winner==='career'?[2,1]:[0,2]}});
   const regular=[make('a-1',2,'regular','career'),make('a-2',3,'regular','r')];
   const final=make('a-3',4,'final','career');
   const edition={id:'cup',name:'Copa',mode:'MOBA',prestige:'Regional',participants,fixtures:[...regular,final]} as unknown as Season['editions'][number];
   const seasons=[{number:1,editions:[edition]}] as Season[];
   assert.equal(recordedRivalries(seasons,3).length,0);
   const rows=recordedRivalries(seasons,4);
   assert.deepEqual(rows[0].wins,[2,1]);
   assert.ok(recordedRivalries(seasons,200)[0].score<rows[0].score);
   run('INSERT INTO web_competition_seasons VALUES(?,?,?)',['a',1,JSON.stringify(seasons[0])]);
   synchronizeNews(run,read,all,{...career,day:4},[player],catalog);
   synchronizeNews(run,read,all,{...career,day:4},[player],catalog);
   const archive=listNews(read,all,'a',{channel:'public'}).items.filter(item=>item.origin==='rivalry');
   assert.equal(archive.length,1);
   assert.deepEqual(archive[0].relatedFixtureIds,['a-1','a-2','a-3']);
   assert.match(archive[0].content!,/Dia 4 · Aurora 2 × 1 Rival/);
   const split=structuredClone(seasons);
   split[0].editions[0].fixtures.pop();
   split[0].editions.push({...edition,mode:'FPS',fixtures:[edition.fixtures[2]]});
   assert.deepEqual(recordedRivalries(split,4),[]);
   const first={...seasons[0],editions:[{...edition,fixtures:regular}]};
   const second={...seasons[0],number:2,editions:[{...edition,fixtures:[final]}]};
   const history=rivalryHistory([first],4);
   assert.deepEqual(recordedRivalries([second],4,history),rows);
   assert.deepEqual(recordedRivalries([second],4,history),rows);
   assert.deepEqual(relatedNews(read,all,{...career,day:4},archive[0].id).items.map(item=>item.id),['series:a-1','series:a-2','series:a-3']);
 }finally{db.close();}
});

test('rede social limita volume, persiste IDs e fica fora das notícias e mensagens',()=>{
 const {db,run,read,all}=setup();
 try{
   run("INSERT INTO web_news_marks VALUES('a','social-limit','feed',1,1)");
   const recruits=[player,{...player,id:8,nickname:'Iris'}];
   for(const recruit of recruits)hire(run,read,'a',recruit);
   synchronizeNews(run,read,all,career,recruits,catalog);
   const first=listNews(read,all,'a',{channel:'social'});
   assert.equal(first.total,1);
   assert.equal(first.social?.limit,1);
   assert.equal(first.items[0].socialAuthor?.kind,'player');
   assert.equal(first.items[0].kind,'opinion');
   assert.equal(relatedNews(read,all,career,first.items[0].id).items[0].id,first.items[0].sourceNewsId);
   assert.match(first.items[0].id,/^social:contract:/);
   synchronizeNews(run,read,all,career,recruits,catalog);
   assert.deepEqual(listNews(read,all,'a',{channel:'social'}),first);
   assert.equal(listNews(read,all,'a',{channel:'public'}).total,2);
   assert.equal(listNews(read,all,'a',{channel:'messages'}).total,0);
 }finally{db.close();}
});

test('expectativa usa patamar, elenco e histórico e a reação não transforma derrota comum em crise',()=>{
 const base={reputation:80,recognition:62,titles:1,international:true,starters:5};
 assert.equal(fanExpectation(base),3);
 assert.equal(fanExpectation({...base,access:true}),1);
 assert.equal(fanExpectation({...base,starters:3}),0);
 assert.equal(fanExpectation({...base,recognition:20}),2);
 const loss={id:'series:1',day:20,category:'Campeonatos' as const,title:'Série oficial',summary:'Rival venceu',
   mode:'MOBA',origin:'series',organizationId:'rival',relatedOrganizationIds:['career','rival'],visual:{kind:'match' as const}};
 const routine=socialFromNews({...loss,relevance:45},'Aurora',3);
 const important=socialFromNews({...loss,relevance:90},'Aurora',3);
 assert.equal(routine?.socialAuthor?.kind,'fans');
 assert.notEqual(routine?.summary,important?.summary);
 assert.equal(socialFromNews({...loss,kind:'rumor'},'Aurora',3),null);
 assert.equal(socialFromNews({...loss,channel:'messages'},'Aurora',3),null);
});

test('meta registrada não muda com o elenco e o progresso ignora outras modalidades e resultados administrativos',()=>{
 const {db,run,read,all}=setup();
 try{
   const game={id:'cup-final',home:'career',away:'r',phase:'final',result:{completedDay:6,winner:'career',score:[2,1]}};
   const event={id:'cup',name:'Copa',mode:'MOBA',participants:[{id:'career'},{id:'r',name:'Rival'}],fixtures:[game]};
   const other={...event,mode:'FPS',champion:'career',fixtures:[{...structuredClone(game),id:'fps-final'}]};
   const season={number:1,startDay:1,endDay:20,editions:[event,other]} as unknown as Season;
   run('INSERT INTO web_competition_seasons VALUES(?,?,?)',['a',1,JSON.stringify(season)]);
   run("INSERT INTO web_news_marks VALUES('a','fan-expectation','1',1,2)");
   assert.equal(recordFanExpectation(run,read,{...career,day:6},season,[]),2);
   const progress=()=>listNews(read,all,'a',{channel:'social'}).social?.progress??'';
   assert.match(progress(),/Meta em aberto/);
   run('UPDATE careers SET day=6');
   assert.match(progress(),/Meta alcançada.*Vitórias: 1 de 1.*Títulos: 0/);
   season.editions[0].fixtures[0].result!.administrative='ineligible-lineup';
   run('UPDATE web_competition_seasons SET data=?',[JSON.stringify(season)]);
   assert.match(progress(),/Meta em aberto/);
   const privateStory={id:'private',channel:'messages' as const,day:6,category:'Mercado' as const,title:'Interno',summary:'',organizationId:'career',origin:'contract',relevance:90};
   assert.deepEqual(interviewCandidates(6,[season],[privateStory],new Set()).map(item=>item.id),['after:fps-final']);
 }finally{db.close();}
});

test('manchetes de séries variam sem perder participantes, fase ou competição',()=>{
 const make=(id:number)=>seriesHeadline(String(id),'Aurora','Rival','Copa','quartas de final',false);
 const titles=Array.from({length:60},(_,i)=>make(i));
 assert.equal(new Set(titles).size,3);
 titles.forEach((title,i)=>{
   assert.equal(title,make(i));
   for(const name of ['Aurora','Rival','Copa','quartas de final'])assert.ok(title.includes(name));
 });
});

test('edição distingue informação, rumor e opinião sem reescrever artigos anteriores',()=>{
 const {db,run,read,all}=setup();
 try{
   const base={day:1,category:'Mercado' as const,title:'Atleta em pauta',summary:'Registro'};
   recordNews(run,read,'a',{...base,id:'old'});
   recordNews(run,read,'a',{...base,id:'rumor',kind:'rumor',outlet:'market'});
   recordNews(run,read,'a',{...base,id:'opinion',kind:'opinion',outlet:'desk'});
   assert.deepEqual(listNews(read,all,'a',{channel:'public',kind:'confirmed'}).items.map(item=>item.id),['old']);
   assert.deepEqual(listNews(read,all,'a',{kind:'rumor'}).items.map(item=>item.id),['rumor']);
   assert.deepEqual(listNews(read,all,'a',{kind:'opinion'}).items.map(item=>item.id),['opinion']);
   assert.equal(editorialOutlet('Campeonatos','MOBA','confirmed'),'nexus');
   assert.equal(editorialOutlet('Campeonatos','FPS','confirmed'),'round');
 }finally{db.close();}
});

test('limites reservam espaço para coberturas relevantes de cada modalidade',()=>{
 const accept=editorialQuota();
 assert.equal(Array.from({length:12},()=>accept(5,'MOBA','confirmed','routine')).filter(Boolean).length,4);
 assert.equal(Array.from({length:12},()=>accept(5,'MOBA','confirmed','major')).filter(Boolean).length,3);
 assert.equal(Array.from({length:12},()=>accept(5,'MOBA','opinion','own')).filter(Boolean).length,1);
 assert.ok(accept(5,'MOBA','confirmed','own'));
 assert.ok(accept(5,'FPS','confirmed','routine'));
 assert.ok(accept(6,'MOBA','confirmed','routine'));
});

test('final surpreendente ganha uma análise rotulada e decisão administrativa não vira vitória jogada',()=>{
 const {db,run,read,all}=setup();
 try{
   run('UPDATE careers SET day=12');
   const teams=[{id:'career',organization:'career',name:'Aurora',reputation:45},{id:'r',organization:'rival',name:'Rival',reputation:80}];
   const game={id:'final-a',phase:'final',home:'career',away:'r',bestOf:3,round:1,result:{winner:'career',score:[2,1],completedDay:11}};
   const administrative={...game,id:'final-b',result:{...game.result,score:[0,0],completedDay:12,administrative:'ineligible-lineup'}};
   const edition={id:'edition',name:'Copa',mode:'MOBA',prestige:'Internacional',participants:teams,fixtures:[game,administrative]};
   run('INSERT INTO web_competition_seasons VALUES(?,?,?)',['a',1,JSON.stringify({number:1,editions:[edition]})]);
   for(let i=0;i<2;i++)synchronizeNews(run,read,all,{...career,day:12},[player],catalog);
   const facts=listNews(read,all,'a',{kind:'confirmed'}).items;
   assert.equal(facts.length,2);
   const final=facts.find(item=>item.fixtureId==='final-a')!;
   assert.match(final.title,/Copa.*Aurora.*Rival.*final/);
   assert.match(final.summary,/Aurora 2 × 1 Rival/);
   assert.equal(final.day,11);
   assert.match(facts.find(item=>item.id==='series:final-b')!.title,/administrativa/);
   const opinion=listNews(read,all,'a',{kind:'opinion'}).items;
   assert.equal(opinion.length,1);
   assert.equal(opinion[0].fixtureId,'final-a');
   assert.equal(opinion[0].outlet,'desk');
   assert.equal(listNews(read,all,'a',{kind:'rumor'}).total,0);
 }finally{db.close();}
});

test('portal pesquisa conteúdo, respeita modalidade histórica e preserva registros legados',()=>{
 const {db,run,read,all}=setup();
 try{
   const legacy={id:'legacy',day:1,category:'Mercado' as const,title:'Registro antigo',summary:'Dados verificáveis'};
   recordNews(run,read,'a',legacy);
   recordNews(run,read,'a',{id:'snapshot',day:2,category:'Mercado',title:'Nyx assina',summary:'Transferência confirmada',content:'Sai da Aurora e chega à Rival.',mode:'FPS',organizationId:'rival',relatedOrganizationIds:['career','rival']});
   const result=listNews(read,all,'a',{mode:'FPS',query:'chega',organizationId:'career',channel:'public'},[player]);
   assert.deepEqual(result.items.map(n=>n.id),['snapshot']);
   assert.deepEqual(listNews(read,all,'a',{query:'antigo'}).items,[legacy]);
   assert.equal(recordNews(run,read,'a',{...legacy,title:'Não deve substituir'}),false);
   assert.equal(listNews(read,all,'a',{query:'antigo'}).items[0].title,legacy.title);
   assert.ok(result.available.categories.includes('Mercado'));
 }finally{db.close();}
});

test('notícias públicas não expõem moral, treino ou potencial, inclusive em saves antigos',()=>{
 const {db,run,read,all}=setup();
 try{
   for(const id of ['mood:7','growth:7:8','prospect:9'])recordNews(run,read,'a',{id,day:8,category:'Jogadores',title:'Interno',summary:'Informação reservada'});
   recordNews(run,read,'a',{id:'retired:7',day:8,category:'Jogadores',title:'Nyx encerra a carreira',summary:'Aposentadoria'});
   assert.equal(listNews(read,all,'a',{channel:'public'}).total,1);
   assert.equal(listNews(read,all,'a',{channel:'messages'}).total,3);
   assert.equal(listNews(read,all,'a',{}).total,4);
 }finally{db.close();}
});

test('volume, relevância e paginação não duplicam nem perdem acontecimentos',()=>{
 const {db,run,read,all}=setup();
 try{
   run('UPDATE careers SET day=1000');
   for(let i=0;i<1000;i++)recordNews(run,read,'a',{id:'bulk:'+i,day:1+i,category:'Mercado',title:'Notícia '+i,summary:'Confirmada',relevance:i===970?100:20});
   assert.equal(listNews(read,all,'a',{page:19,pageSize:50,channel:'public'}).items.length,50);
   assert.equal(listNews(read,all,'a',{page:20,pageSize:50}).items.length,0);
   assert.equal(listNews(read,all,'a',{order:'relevance',pageSize:3}).items[0].id,'bulk:970');
   const portal=listNews(read,all,'a',{includeHighlights:true,pageSize:20});
   assert.equal(portal.highlights?.[0].id,'bulk:970');
   assert.equal(portal.items[0].id,'bulk:999');
 }finally{db.close();}
});

const player:Player={id:7,nickname:'Nyx',name:'Nyx Silva',mode:'MOBA',role:'top',overall:50,organization:null,team:null,country:'BR',birthDay:-6900,portraitIndex:0,estimateLow:70,estimateHigh:80,ceiling:80,attributes:Object.fromEntries(definitions.MOBA.map(key=>['moba_'+key,50]))};
const career:Career={id:'a',name:'Aurora',code:'AUR',country:'BR',mode:'MOBA',difficulty:'Normal',balance:100000000,color:'#ef123b',symbol:'animals_wolf',created:'2026',day:1};
const catalog={organizations:[],teams:[],leagues:[]};
test('filtros combinam modalidade, organização e assunto antes da paginação',()=>{
 const {db,run,read,all}=setup();
 try{
   recordNews(run,read,'a',{id:'fps',day:2,category:'Mercado',title:'Contratação CS2',summary:'Contrato',playerId:8,organizationId:'rival'});
   recordNews(run,read,'a',{id:'moba',day:3,category:'Mercado',title:'Contratação MOBA',summary:'Contrato',playerId:7,organizationId:'rival'});
   recordNews(run,read,'a',{id:'n',day:4,category:'Organizações',title:'Instalações',summary:'Melhoria',organizationId:'career'});
   const players=[player,{id:8,mode:'FPS' as const}];
   assert.deepEqual(listNews(read,all,'a',{mode:'FPS',organizationId:'rival',category:'Mercado',pageSize:1},players).items.map(item=>item.id),['fps']);
   assert.equal(listNews(read,all,'a',{mode:'MOBA',organizationId:'career'},players).total,1);
 }finally{db.close();}
});
function setup(){
 const db=new DatabaseSync(':memory:');db.exec(schema+contractSchema);migrateCalendar(sql=>db.exec(sql),1);db.exec(phaseOneSchema+negotiationSchema+competitionSchema+newsSchema+academyEvaluationSchema+approachSchema);
 db.prepare('INSERT INTO careers VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('a','Aurora','AUR','BR','MOBA','Normal',100000000,'#ef123b','animals_wolf','2026',1);
 const run=(sql:string,bind:(string|number)[]=[])=>{db.prepare(sql).run(...bind);};
 const read=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).get(...bind);
 const all=(sql:string,bind:(string|number)[]=[])=>db.prepare(sql).all(...bind);
 return {db,run,read,all};
}
test('contratos, renovação e dispensa viram fatos curtos sem notícias inventadas ou repetidas',()=>{
 const {db,run,read,all}=setup();
 synchronizeNews(run,read,all,career,[player],catalog);
 assert.equal(listNews(read,all,'a',{}).total,0);
 hire(run,read,'a',player);renewContract(run,read,all,'a',7,370000,180);departPlayer(run,read,all,'a',player);
 synchronizeNews(run,read,all,career,[player],catalog);synchronizeNews(run,read,all,career,[player],catalog);
 const news=listNews(read,all,'a',{});assert.equal(news.total,3);assert.ok(news.items.every(n=>n.playerId===7));
 assert.ok(news.items.some(n=>n.title.includes('dispensado')));assert.ok(news.items.every(n=>n.category==='Mercado'));
 assert.equal(currentPlayerSituation(player,[],{},career.name),'Livre no mercado');
 assert.equal(currentPlayerSituation({...player,organization:'rival'},[],{rival:'Rival'},career.name),'Rival');
 assert.equal(currentPlayerSituation(player,[{player_id:7,starter:0,salary:370000,bonus:100,start_day:1,end_day:365}],{},career.name),'Aurora');db.close();
});
test('data descrescente, limite de três e filtros consultam o mesmo histórico',()=>{
 const {db,run,read,all}=setup();hire(run,read,'a',player);
 run('UPDATE careers SET day=8',[]);renewContract(run,read,all,'a',7,370000,180);run('UPDATE careers SET day=15',[]);departPlayer(run,read,all,'a',player);
 synchronizeNews(run,read,all,{...career,day:15},[player],catalog);
 const first=listNews(read,all,'a',{pageSize:3});assert.equal(first.items.length,3);assert.deepEqual(first.items.map(n=>n.day),[15,8,1]);
 assert.equal(listNews(read,all,'a',{category:'Campeonatos'}).total,0);assert.equal(listNews(read,all,'a',{query:'Nyx'}).total,3);db.close();
});
test('eventos raros alteram só moral em até três pontos e não repetem o efeito',()=>{
 const {db,run,read,all}=setup();let players=[player],lastEvent=-100,count=0;
 for(let day=2;day<=366;day++){
   const before=players;players=processMoodEvent(run,read,'a',players,new Set([7]),day,42);
   if(players!==before){
     assert.ok(day-lastEvent>=30);lastEvent=day;count++;
     assert.equal(players[0].overall,50);assert.deepEqual(players[0].attributes,player.attributes);
     const event=read('SELECT delta FROM web_world_events ORDER BY day DESC LIMIT 1')!;assert.ok(Math.abs(Number(event.delta))<=3);
     assert.deepEqual(processMoodEvent(run,read,'a',players,new Set([7]),day,42),players);
   }
 }
 assert.ok(count>0&&count<=8);assert.equal(all('SELECT * FROM web_world_events').length,count);db.close();
});
test('notícia de evolução usa ganho real registrado sem alterar atributos ou reputação',()=>{
 const {db,run,read,all}=setup();const unchanged=[player];
 recordDevelopmentNews(run,read,career,unchanged,unchanged,1,new Set([7]));
 assert.equal(read("SELECT value FROM web_news_marks WHERE kind='growth'")?.value,player.overall);
 recordDevelopmentNews(run,read,career,[player],[{...player,overall:51.1}],91,new Set([7]));
 recordDevelopmentNews(run,read,career,[player],[{...player,overall:51.1}],91,new Set([7]));
 const result=listNews(read,all,'a',{category:'Jogadores'});assert.equal(result.total,1);assert.ok(result.items[0].summary.includes('51,1'));
 assert.equal(read('SELECT balance FROM careers')!.balance,100000000);db.close();
});

test('recontratação livre não reutiliza o vendedor de uma negociação antiga',()=>{
 const {db,run,read,all}=setup();hire(run,read,'a',player);
 run("INSERT INTO web_negotiations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",['old','a',7,1,8,'signed',10000,370000,365,0,0,'Aceita']);
 run('INSERT INTO web_transfer_quotes VALUES(?,?,?,?,?)',['a','old','rival','team',1000]);
 run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',['a','transfer:old','rival',1,1000,'Venda do atleta 7.']);
 departPlayer(run,read,all,'a',player);run('UPDATE careers SET day=2');hire(run,read,'a',player);
 synchronizeNews(run,read,all,{...career,day:2},[player],catalog);
 const news=listNews(read,all,'a',{}).items;
 assert.ok(news.find(n=>n.id==='contract:7:1')!.title.includes('transferido'));
 assert.ok(news.find(n=>n.id==='contract:7:2')!.title.includes('assina'));db.close();
});

test('contratação guarda contexto, texto estável e modalidade mesmo após mudança de clube',()=>{
 const {db,run,read,all}=setup();
 try{
   hire(run,read,'a',player);synchronizeNews(run,read,all,career,[player],catalog);
   const original=listNews(read,all,'a',{}).items[0];
   assert.equal(original.mode,'MOBA');assert.equal(original.visual?.destination,'Aurora');
   assert.ok(original.content);assert.ok(original.origin);assert.ok(original.relevance!>0);
   assert.ok(!original.summary.includes('registrado na carreira'));
   synchronizeNews(run,read,all,{...career,day:20,name:'Outro nome'},[{...player,organization:'rival',nickname:'Novo nome'}],catalog);
   assert.deepEqual(listNews(read,all,'a',{}).items[0],original);
 }finally{db.close();}
});

test('potencial e métricas internas são mensagens; aposentadoria é pública',()=>{
 const {db,run,read,all}=setup();
 try{
   recordDevelopmentNews(run,read,career,[player],[{...player,overall:52}],2,new Set([7]));
   recordDevelopmentNews(run,read,career,[],[{...player,id:9,status:'ranked',estimateLow:90,estimateHigh:95}],2,new Set());
   recordDevelopmentNews(run,read,career,[player],[{...player,status:'retired',retiredDay:2}],2,new Set());
   const publicNews=listNews(read,all,'a',{channel:'public'});
   assert.deepEqual(publicNews.items.map(n=>n.id),['retired:7']);
   assert.ok(listNews(read,all,'a',{channel:'messages'}).items.every(n=>n.channel==='messages'));
 }finally{db.close();}
});

test('rodada do cenário agrupa placares reais por data sem duplicar jogos da carreira',()=>{
 const {db,run,read,all}=setup();
 try{
   const participants=['a','b','career','d'].map(id=>({id,organization:id,name:id.toUpperCase(),reputation:50}));
   const result={winner:'a',score:[1,0],completedDay:8,maps:[]};
   const fixtures=[{id:'world',home:'a',away:'b',round:1,phase:'regular',bestOf:1,result},{id:'own',home:'career',away:'d',round:1,phase:'regular',bestOf:1,result:{...result,winner:'career'}}];
   run('INSERT INTO web_competition_seasons VALUES(?,?,?)',['a',1,JSON.stringify({number:1,editions:[{id:'s1:br',name:'Liga Brasil',mode:'MOBA',participants,fixtures}]})]);
   synchronizeNews(run,read,all,{...career,day:8},[],catalog);
   const initial=listNews(read,all,'a',{channel:'public'});
   const round=initial.items.find(n=>n.id.startsWith('round:'))!;
   assert.ok(round.content?.includes('A 1 × 0 B'));assert.equal(round.day,8);
   assert.deepEqual(round.relatedFixtureIds,['world']);
   assert.ok(!round.content?.includes('CAREER'));assert.equal(initial.items.filter(n=>n.id.startsWith('series:')).length,1);
   assert.ok(listNews(read,all,'a',{organizationId:'b'}).items.some(n=>n.id===round.id));
   assert.ok(initial.available.organizations.includes('b'));
   assert.equal(listNews(read,all,'a',{scope:'world'}).total,1);
   synchronizeNews(run,read,all,{...career,day:8},[],catalog);
   assert.deepEqual(listNews(read,all,'a',{channel:'public'}),initial);
 }finally{db.close();}
});

test('resumo diário expõe somente fatos públicos e mantém links explícitos nos dois sentidos',()=>{
 const {db,run,read,all}=setup();
 try{
   const base={day:4,category:'Mercado',title:'Movimento registrado',summary:'Registro'} as const;
   recordNews(run,read,'a',{...base,id:'fact',kind:'confirmed'});
   recordNews(run,read,'a',{...base,id:'rumor',kind:'rumor'});
   recordNews(run,read,'a',{...base,id:'analysis',kind:'opinion'});
   recordNews(run,read,'a',{...base,id:'social',channel:'social'});
   recordNews(run,read,'a',{...base,id:'growth:7:4'});
   recordNews(run,read,'a',{...base,id:'follow-up',day:5,relatedStoryIds:['fact']});
   assert.deepEqual(dailyActivity(all,'a',4).stories.map(item=>item.id),['fact']);
   assert.deepEqual(dailyActivity(all,'a',6),{day:6,results:[],upcoming:[],stories:[],signings:0});
   assert.deepEqual(relatedNews(read,all,{...career,day:5},'fact').items.map(item=>item.id),['follow-up']);
   assert.deepEqual(relatedNews(read,all,{...career,day:5},'follow-up').items.map(item=>item.id),['fact']);
   assert.deepEqual(relatedNews(read,all,{...career,day:4},'fact').items,[]);
 }finally{db.close();}
});

test('pesquisa reconhece letras maiúsculas acentuadas do título e do conteúdo',()=>{
 const {db,run,read,all}=setup();
 try{
   recordNews(run,read,'a',{id:'accent',day:2,category:'Mercado',title:'ÁGUIAS reforça elenco',summary:'Assinatura',content:'Ótima estreia'});
   assert.equal(listNews(read,all,'a',{query:'águias'}).total,1);
   assert.equal(listNews(read,all,'a',{query:'ÓTIMA'}).total,1);
 }finally{db.close();}
});

test('títulos usam modelos editoriais variados, determinísticos e apenas dados do evento',()=>{
 const {db,run,read,all}=setup();
 try{
   for(let i=0;i<8;i++)run('INSERT INTO web_competition_awards VALUES(?,?,?,?,?,?,?,?,?,?,?)',['a',1,'cup:'+i,'winner','career',8,'Copa '+i,'MOBA','Regional',1000,2]);
   synchronizeNews(run,read,all,{...career,day:8},[],catalog);
   const first=listNews(read,all,'a',{channel:'public'});
   assert.ok(new Set(first.items.map(n=>n.title.replace(/Copa \d/g,'Copa'))).size>1);
   assert.ok(first.items.every(n=>n.content?.includes('Aurora')&&!n.content.includes('undefined')));
   synchronizeNews(run,read,all,{...career,day:8},[],catalog);
   assert.deepEqual(listNews(read,all,'a',{channel:'public'}),first);
 }finally{db.close();}
});

test('avanço em lote consulta a referência de evolução uma vez por atleta e atualiza o patamar após o aviso',()=>{
 const {db,run,read,all}=setup();
 try{
   const marks=new Map<number,number>(),owned=new Set([7]);
   let queries=0;
   const observed:typeof read=(sql,bind)=>{if(sql.includes('FROM web_news_marks'))queries++;return read(sql,bind);};
   let previous=[player];
   for(const [i,gain] of [0,0,1.2,1.3,2.3].entries()){
     const current=[{...player,overall:player.overall+gain}];
     recordDevelopmentNews(run,observed,career,previous,current,i+2,owned,marks);
     previous=current;
   }
   assert.equal(queries,1);
   assert.equal(listNews(read,all,'a',{category:'Jogadores'}).total,2);
 }finally{db.close();}
});
