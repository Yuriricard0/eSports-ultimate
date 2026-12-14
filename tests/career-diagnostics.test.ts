import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {appHarness} from './helpers/component-harness.ts';

test('diagnóstico localiza falhas cruzadas sem reparar o save ou exportar conteúdo privado',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,{organizations:[],teams:[],leagues:[]},{players:[]});
   await request('list');
   db.exec(`INSERT INTO careers VALUES('a','Nome privado','ORG','BR','FPS','Normal',25000000,'#ef123b','animals_wolf','2026',42);
     INSERT INTO web_save_versions VALUES('a','1.7.0');
     INSERT INTO web_equipment_stock VALUES('a','fps-mouse-1',1);
     INSERT INTO web_equipment_setup VALUES('a',42,'keyboard','fps-mouse-1',2);
     INSERT INTO web_finance_state VALUES('a',1,25000000);
     UPDATE careers SET balance=26000000 WHERE id='a';
     INSERT INTO web_contracts VALUES('a',42,'entry',0,10000,0,1,80),('a',42,'entry',0,11000,0,20,90);
     INSERT INTO web_market_moves VALUES('a',42,38,'bought',2000,'Detalhe privado');
     INSERT INTO web_news VALUES('a','mood:42:40',40,'Jogadores',1,'Notícia privada inválida');
   `);
   const editions=[{id:'s1:regional',mode:'FPS',champion:null,endDay:70,participants:[{id:'career'},{id:'rival'}],finalOrder:[],registration:{players:[42,42]},
     fixtures:[{id:'s1:match',day:40,home:'career',away:'rival',status:'scheduled',result:null}]},
     {id:'s1:copa',mode:'FPS',champion:null,endDay:15,participants:[],finalOrder:[],fixtures:[]}];
   db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify({number:1,startDay:1,endDay:95,editions}));
   const before=db.prepare('SELECT total_changes() n').get()?.n;
   const report=await request('career-diagnostics','a');
   assert.equal(db.prepare('SELECT total_changes() n').get()?.n,before);
   const codes=new Set(report.issues.map((issue:{code:string})=>issue.code));
   for(const code of ['equipment-unit','equipment-slot','overlapping-contracts','transfer-move','ledger-balance','overdue-fixture','invalid-registration','possible-competition-block','news-json'])
     assert.ok(codes.has(code),code);
   assert.equal(report.issues.find((issue:{code:string})=>issue.code==='overdue-fixture').severity,'Atenção');
   assert.equal(report.issues.find((issue:{code:string})=>issue.code==='ledger-balance').severity,'Erro');
   assert.equal(report.careerCreationVersion,'1.7.0');
   assert.doesNotMatch(JSON.stringify(report),/Nome privado|Detalhe privado|Notícia privada|26000000/);
   db.prepare("UPDATE careers SET balance='inválido' WHERE id='a'").run();
   assert.ok((await request('career-diagnostics','a')).issues.some((issue:{code:string})=>issue.code==='invalid-balance'));
 }finally{db.close();}
});

test('diagnóstico mantém a contagem completa e limita os detalhes exportados',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,{organizations:[],teams:[],leagues:[]},{players:[]});
   await request('list');
   db.exec("INSERT INTO careers VALUES('a','Aurora','ORG','BR','MOBA','Normal',25000000,'#ef123b','animals_wolf','2026',42)");
   const insert=db.prepare("INSERT INTO web_market_moves VALUES('a',?,38,'bought',1000,'')");
   for(let id=1;id<=100;id++)insert.run(id);
   const diagnostic=await request('career-diagnostics','a');
   assert.equal(diagnostic.issues.length,80);
   assert.equal(diagnostic.totals.errors,100);
   assert.equal(diagnostic.omitted,20);
 }finally{db.close();}
});

test('tela de diagnóstico executa sob demanda e exporta somente o relatório técnico',async()=>{
 const report={gameVersion:'v1.8.0',schemaVersion:10,day:42,checked:['Save'],totals:{errors:0,warnings:0},issues:[],omitted:0};
 let requested='',file:{name:string;bytes:Uint8Array;type:string}|undefined;
 const view=appHarness({diagnoseCareer:async(id:string)=>{requested=id;return report;}},[],'CareerDiagnostics',{
   careerId:'a',download:(bytes:Uint8Array,name:string,type:string)=>{file={bytes,name,type};},
 });
 view.render();
 assert.equal(requested,'');
 view.button('Executar diagnóstico').props.onClick();await view.flush();
 assert.equal(requested,'a');
 assert.match(view.text(),/Nenhum problema encontrado/);
 view.button('Exportar relatório JSON').props.onClick();
 assert.equal(file?.name,'uem-diagnostico-dia-42.json');
 assert.equal(file?.type,'application/json');
 assert.deepEqual(JSON.parse(new TextDecoder().decode(file?.bytes)),report);
});

test('filtro do diagnóstico separa avisos de erros sem alterar a exportação',async()=>{
 const report={schemaVersion:11,day:42,checked:['Save'],totals:{errors:1,warnings:1},omitted:0,
   issues:[{code:'a',system:'Save',severity:'Erro',references:[],detail:'Falha A'},
     {code:'b',system:'Save',severity:'Atenção',references:[],detail:'Alerta B'}]};
 let json='';
 const view=appHarness({diagnoseCareer:async()=>report},[],'CareerDiagnostics',{
   careerId:'a',download:(bytes:Uint8Array)=>{json=new TextDecoder().decode(bytes);},
 });
 view.render();view.button('Executar diagnóstico').props.onClick();await view.flush();
 view.button('Avisos').props.onClick();view.render();
 assert.match(view.text(),/Alerta B/);assert.doesNotMatch(view.text(),/Falha A/);
 view.button('Exportar relatório JSON').props.onClick();
 assert.deepEqual(JSON.parse(json),report);
});
