import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {appHarness} from './helpers/component-harness.ts';

test('Central abre o confronto pelo ID fora da gestão e o histórico recupera a súmula selecionada',async()=>{
 const career={id:'a',name:'Aurora',code:'AUR',country:'BR',mode:'MOBA',day:1};
 const app=appHarness({initialize:async()=>{},listCareers:async()=>[career],listContracts:async()=>[],listWorldPlayers:async()=>[]});
 app.render();await app.flush();app.button('Continuar').props.onClick();await app.flush();
 app.component('CareerDashboard').props.onNewsFixture('final-3');await app.flush();
 assert.equal(app.component('Matches').props.fixtureId,'final-3');
 assert.equal(app.component('CareerBar'),undefined);
 app.button('Histórico').props.onClick();app.render();
 app.component('MatchArchive').props.onOpen({id:'am-1',kind:'friendly',label:'Amistoso'});app.render();
 assert.equal(app.component('ArchivedPlayback').props.row.id,'am-1');
 assert.equal(app.component('ArchivedPlayback').props.firstWatch,false);
 app.button('Voltar à carreira').props.onClick();app.render();
 assert.equal(app.component('CareerDashboard').props.career.id,'a');
});

test('súmulas consultam a temporada e o tipo corretos sem escrever na carreira',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,{organizations:[],leagues:[],teams:[]});
   await request('list');
   db.exec("INSERT INTO careers VALUES('test','Aurora','AUR','BR','FPS','Normal',100000,'#123456','animals_wolf','2026',7)");
   const result={teams:[{name:'Aurora'},{name:'Rival'}],day:7,mode:'FPS',score:[13,9]};
   db.prepare("INSERT INTO web_matches VALUES('test','am','rival','FPS',7,3,?)").run(JSON.stringify(result));
   db.prepare("INSERT INTO web_training_events VALUES('test','FPS',7,?,1,?)").run('{"kind":"scrim"}',JSON.stringify(result));
   for(const season of [1,2]){
     const fixture={id:'serie-'+season,home:'career',away:'rival',day:7,result:{score:[2,1],completedDay:7,maps:[]}};
     const edition={name:'Liga',mode:'FPS',participants:[{id:'career',name:'Aurora'},{id:'rival',name:'Rival'}],
       fixtures:[fixture,{...fixture,id:'terceiros',home:'other'},{...fixture,id:'futura',result:null}]};
     db.prepare("INSERT INTO web_competition_seasons VALUES('test',?,?)").run(season,JSON.stringify({editions:[edition]}));
   }
   const changes=()=>db.prepare('SELECT total_changes() n').get()?.n,before=changes();
   const page=(kind:string,season?:number)=>request('match-archive',{careerId:'test',kind,season,page:0});
   assert.equal((await page('official')).rows[0].id,'serie-2');
   const old=await page('official',1);
   assert.equal(old.rows.length,1);assert.equal(old.rows[0].id,'serie-1');
   for(const kind of ['friendly','scrim']){
     const archived=await page(kind);
     assert.equal(archived.rows.length,1);
     const restored=await request('match-archive-record',{careerId:'test',kind,id:archived.rows[0].id});
     assert.equal(JSON.stringify(restored),JSON.stringify(result));
   }
   assert.equal(changes(),before);
 }finally{db.close();}
});

test('a transmissão percorre a série sem mostrar o relatório até o pós-jogo',()=>{
 const maps=[0,1].map(i=>({mode:'FPS',mapId:i?'inferno':'nuke',events:[],stats:[],score:[13,i]}));
 const app=appHarness({},[],'MatchPlayback',{maps,label:'Liga · MD3',firstWatch:true});
 app.render();
 assert.ok(app.component('TacticalBoard'));assert.equal(app.component('MatchResultView'),undefined);
 app.component('TacticalBoard').props.onFinished();app.render();
 app.button('Acompanhar próximo').props.onClick();app.render();
 assert.equal(app.component('TacticalBoard').props.result,maps[1]);
 app.component('TacticalBoard').props.onFinished();app.render();app.button('Abrir pós-jogo').props.onClick();app.render();
 assert.equal(app.component('MatchResultView').props.result,maps[1]);
 app.button('Rever transmissão').props.onClick();app.render();assert.equal(app.component('TacticalBoard').props.result,maps[1]);
});
