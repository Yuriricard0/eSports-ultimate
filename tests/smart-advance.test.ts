import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {agendaHighlights,organizationSchedule} from '../src/game-core/career-agenda.ts';
import {careerDecisions} from '../src/game-core/career-guidance.ts';
import {runAdvance} from '../src/game-core/smart-advance.ts';
import type {Career} from '../src/game-core/career.ts';
import {appHarness} from './helpers/component-harness.ts';
import {digestStories} from '../src/game-core/news-communications.ts';

async function setup(mode='FPS'){
 const db=new DatabaseSync(':memory:');
 const reload=()=>workerHarness(db,{organizations:[],teams:[],leagues:[]},{players:[]});
 const request=reload();
 await request('list');
 db.prepare("INSERT INTO careers VALUES('a','Aurora','AUR','BR',?,'Normal',5000,'#ef123b','animals_wolf','2026',20)").run(mode);
 db.exec("INSERT INTO web_career_world VALUES('a',123,1,'[]'); INSERT INTO web_finance_state VALUES('a',1,5000);");
 db.prepare('INSERT INTO web_career_entry VALUES(?,?,?,?)').run('a',mode==='FPS'?'vrs_americas':'cblol_academy',mode==='FPS'?'open_circuit':'career_slot',mode==='FPS'?null:'reserve');
 const daily=(id:string,day:number)=>request('advance',{careerId:id,expectedDay:day,days:1});
 const plan=(id:string,day:number)=>request('advance-plan',{careerId:id,expectedDay:day});
 const start={id:'a',day:20,balance:5000,mode} as Career;
 const go=(limit=30,cancel=()=>false)=>runAdvance(start,limit,daily,plan,cancel,()=>{});
 return {db,request,reload,daily,go,plan};
}

for(const mode of ['FPS','MOBA'])test(mode+' · sem elenco, treinos interrompem o avanço no dia correto e sobrevivem à recarga',async()=>{
 const {db,go,reload}=await setup(mode);
 try{
   db.prepare('INSERT INTO web_training_events(career_id,mode,day,data) VALUES(?,?,?,?)').run('a',mode,24,JSON.stringify({kind:'individual'}));
   const {career,report}=await go();
   assert.equal(career.day,24);
   assert.equal(report.advancedDays,4);
   assert.equal(report.stops[0].target,'training');
   const again=reload();
   assert.equal((await again('advance-plan',{careerId:'a',expectedDay:24}))[0].deadline,24);
   assert.equal((await again('list'))[0].day,24);
 }finally{db.close();}
});
test('resposta de negociação interrompe na chegada e continua válida até o último dia',async()=>{
 const {db,go,plan,reload}=await setup();
 try{
   db.exec("INSERT INTO web_negotiations VALUES('n','a',43,20,26,'counter',1000,1000,365,2000,2000,'counter'); INSERT INTO web_offer_delivery VALUES('a','n',23,0)");
   assert.ok(!(await plan('a',20)).some((s:any)=>s.id==='offer:n'));
   const {report,career}=await go();
   assert.equal(career.day,23);
   assert.equal(report.stops[0].id,'offer:n');
   assert.equal(report.stops[0].deadline,26);
   const project=(entries:any)=>careerDecisions(career,[],entries,{sponsors:[],reputation:40});
   const decisions=project(await plan('a',23));
   assert.equal(decisions.filter(item=>item.target==='market:offer:n').length,1);
   const again=reload();
   await again('list');
   assert.deepEqual(project(await again('advance-plan',{careerId:'a',expectedDay:23})),decisions);
   assert.equal(db.prepare('SELECT state FROM web_negotiations').get()!.state,'counter');
 }finally{db.close();}
});
test('amistoso pendente bloqueia o automático sem movimentar o caixa',async()=>{
 const {db,go}=await setup();
 try{
   db.exec("INSERT INTO web_matches VALUES('a','f','rival','FPS',20,42,'')");
   const {report}=await go();
   assert.equal(report.advancedDays,0);
   assert.equal(report.stops[0].target,'friendly');
   assert.equal(db.prepare('SELECT count(*) n FROM web_cash_events').get()!.n,0);
 }finally{db.close();}
});
test('cancelamento só entre dias confirmados e limite máximo de 30 dias',async()=>{
 const {db,go}=await setup();
 try{
   await assert.rejects(go(31),/30/);
   const {report}=await go(30,()=>Number(db.prepare('SELECT day FROM careers').get()!.day)>=22);
   assert.equal(report.cancelled,true);
   assert.equal(report.day,22);
   assert.equal(report.advancedDays,2);
 }finally{db.close();}
});
test('mesma seed e folha em atraso produzem o mesmo mundo, pagamentos e resumo sem duplicação',async()=>{
 const a=await setup(),b=await setup();
 const rows=(db:DatabaseSync,table:string)=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all();
 try{
   for(const {db} of [a,b])db.exec("INSERT INTO web_contracts VALUES('a',42,'entry',1,10000,100,1,365); INSERT INTO web_sponsors VALUES('a','test','Aurora',12000,180,0,1,12,'accepted',11);");
   const {report}=await a.go();
   assert.equal(report.day,50);
   assert.equal(report.paid,10000);
   for(let day=20;day<50;day++)await b.daily('a',day);
   for(const table of ['careers','web_career_world','web_payroll','web_cash_events','web_meta_releases','web_solo_weeks'])
     assert.deepEqual(rows(a.db,table),rows(b.db,table));
   const digest=()=>a.request('news-digest',{careerId:'a',from:20});
   const summary=await digest();
   assert.equal(summary.income,12000);
   assert.equal(summary.expenses,10000);
   assert.equal(JSON.stringify(await digest()),JSON.stringify(summary));
   assert.equal(rows(a.db,'web_cash_events').length,3);
 }finally{a.db.close();b.db.close();}
});

test('a agenda respeita a data da partida mesmo com outro compromisso no mesmo dia',async()=>{
 const {db,go,plan}=await setup();
 try{
   const fixture={id:'final',phase:'final',day:23,home:'career',away:'rival',bestOf:3,status:'scheduled',result:null};
   const edition={id:'cup',key:'cup',name:'Copa',mode:'FPS',startDay:22,participants:[{id:'career'},{id:'rival',name:'Lobos'}],fixtures:[fixture]};
   const season={year:2027,number:1,startDay:1,endDay:23,editions:[edition],rosterRegistration:true};
   const store=()=>db.prepare('INSERT OR REPLACE INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify(season));
   store();
   assert.equal((await plan('a',20))[0].deadline,21);
   season.rosterRegistration=false;store();
   db.exec("INSERT INTO web_contracts VALUES('a',42,'entry',1,10000,100,1,23)");
   const {report}=await go();
   assert.equal(report.day,23);
   assert.equal(report.blockedFixtureId,'final');
   assert.equal(report.stops.length,2);
   assert.equal(report.expired,0);
   assert.equal(JSON.parse(String(db.prepare('SELECT data FROM web_competition_seasons').get()!.data)).editions[0].fixtures[0].result,null);
 }finally{db.close();}
});
test('uma falha no meio do avanço preserva os dias anteriores e reverte o dia com falha',async()=>{
 const {db,go}=await setup();
 try{
   db.exec("CREATE TRIGGER limit_day BEFORE UPDATE OF day ON careers WHEN NEW.day=24 BEGIN SELECT RAISE(ABORT,'falha no dia 24'); END;");
   await assert.rejects(go(),/falha no dia 24/);
   assert.equal(db.prepare('SELECT day FROM careers').get()!.day,23);
 }finally{db.close();}
});

test('abertura das inscrições interrompe o automático antes do prazo de encerramento',async()=>{
 const {db,go}=await setup();
 try{
   const edition={id:'cup',name:'Copa',key:'cup',mode:'FPS',fixtures:[],participants:[],entryWindow:{eligible:true,opens:22,closes:27}};
   db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify({number:1,year:2027,startDay:1,endDay:120,editions:[edition]}));
   const {report}=await go();
   assert.equal(report.day,22);
   assert.equal(report.stops[0].target,'competition:1:cup');
 }finally{db.close();}
});

test('avaliação da Academy continua visível no dia em que o teste termina',async()=>{
 const {db,plan}=await setup();
 try{
   db.exec("INSERT INTO web_tryouts VALUES('a',7,13,20,'completed','{}','{}')");
   assert.equal((await plan('a',20))[0]?.target,'academy');
 }finally{db.close();}
});
test('resumo apresenta a decisão uma vez e abre a notícia de transferência exata',async()=>{
 const next={id:'sponsor:abc',target:'finances',label:'Marca Aurora',deadline:24};
 const report={day:22,advancedDays:2,requestedDays:7,paid:0,expired:0,balance:5000,next,stops:[]};
 const opened:string[]=[];
 const story={id:'transfer:45',title:'Luna chega',day:22,category:'Mercado',kind:'confirmed',visual:{kind:'transfer'}};
 const view=appHarness({getAdvanceDigest:async()=>({income:0,expenses:0,decisions:[next],stories:[story]})},[],'AdvanceSummary',
   {careerId:'a',report,names:new Map(),navigate:(target:string)=>opened.push(target),onArticle:(item:any)=>opened.push(item.id)});
 await view.flush();
 assert.equal(view.text().split('Marca Aurora').length,2);
 view.button('Luna chega').props.onClick();view.button('Marca Aurora').props.onClick();
 assert.deepEqual(opened,['transfer:45','sponsor:abc']);
});

test('só uma proposta de patrocínio elegível interrompe o calendário',async()=>{
 const {db,go}=await setup();
 try{
   db.exec("INSERT INTO web_sponsors VALUES('a','locked','Sem reputação',1000,180,99,1,21,'pending',0); INSERT INTO web_sponsors VALUES('a','open','Disponível',2000,180,1,1,23,'pending',0);");
   const {report}=await go();
   assert.equal(report.day,23);
   assert.deepEqual(Array.from(report.stops,s=>s.id),['sponsor:open']);
 }finally{db.close();}
});

test('duas ações no botão não disparam dois avanços simultâneos',async()=>{
 const career={id:'a',name:'Aurora',country:'BR',code:'AUR',day:20,mode:'FPS',balance:5000};
 const calls:number[]=[];
 const view=appHarness({initialize:async()=>{},listCareers:async()=>[career],listContracts:async()=>[],listWorldPlayers:async()=>[],listImportedPlayers:async()=>[],
   advancePlan:async()=>[{id:'f',label:'Final',deadline:22,target:'calendar',fixtureId:'f'}],
   advanceDays:async(id:string,day:number,days:number)=>{
     calls.push(day);assert.equal(days,1);
     return {career:{...career,day:day+1},report:{day:day+1,paid:0,expired:0,outstanding:0}};
   }});
 await view.flush();view.button('Continuar').props.onClick();await view.flush();
 const click=view.component('CareerDashboard').props.advanceNext;
 await Promise.all([click(),click()]);await view.flush();
 assert.deepEqual(calls,[20,21]);
 assert.equal(view.component('CareerCalendar').props.report.blockedFixtureId,'f');
});

test('o resumo preserva o placar e não conta a final duas vezes por causa da notícia do título',()=>{
 const game={id:'series:cup1',day:9,category:'Campeonatos' as const,title:'A supera B',summary:'A 2 × 1 B',fixtureId:'cup1',origin:'series'};
 const title={...game,id:'champion:cup',title:'A conquista a copa',origin:'champion'};
 const next={...game,id:'series:cup2',fixtureId:'cup2',day:10};
 const selected=digestStories([title,game,next]);
 assert.deepEqual(selected.map(item=>item.id),['series:cup2','series:cup1']);
});

test('duas modalidades avançam até a data real e a recarga mantém ambos os confrontos intactos',async()=>{
 const {db,go,reload}=await setup();
 try{
   const editions=['FPS','MOBA'].map(mode=>({id:mode,key:mode,mode,name:'Liga '+mode,startDay:22,
     participants:[{id:'career',organization:'career'},{id:'rival',name:'Lobos',organization:'opp'}],
     fixtures:[{id:'game:'+mode,phase:'final',day:23,home:'career',away:'rival',bestOf:3,status:'scheduled',result:null}]}));
   const season={number:1,year:2027,startDay:1,endDay:23,editions};
   db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify(season));
   const {career,report}=await go();
   assert.equal(report.day,23);
   assert.deepEqual(report.stops.filter(x=>x.fixtureId).map(x=>x.fixtureId).sort(),['game:FPS','game:MOBA']);
   const again=reload();await again('list');
   const {seasons}=await again('competition-state',{careerId:'a'});
   const agenda=organizationSchedule(career,seasons,[],[],[],[]);
   const [group]=agendaHighlights(agenda,career.day);
   assert.equal(group.level,'Coincidência de agenda');
   assert.equal(group.events.length,2);
   assert.ok(seasons[0].editions.every((e:any)=>e.fixtures[0].result===null));
 }finally{db.close();}
});
