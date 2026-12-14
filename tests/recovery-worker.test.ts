import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,openAsBlob,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {schema} from '../src/game-core/career.ts';
import {contractSchema} from '../src/game-core/recruitment.ts';
import {workerHarness} from './helpers/worker-harness.ts';

test('ponto pré-migração e rotação persistem; restauração preserva o principal e rejeita corrupção',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-recovery-'));
 const mainPath=join(dir,'main.sqlite'),recoveryPath=join(dir,'recovery.sqlite');
 let main=new DatabaseSync(mainPath),recovery=new DatabaseSync(recoveryPath);
 const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
 const open=()=>workerHarness(main,catalog, {filePath:mainPath,scratchDirectory:dir,recoveryDatabase:recovery});
 try{
   main.exec(schema+contractSchema);
   main.exec(`INSERT INTO careers VALUES('older','Aurora','AUR','BR','MOBA','Normal',25000000,'#ef123b','animals_wolf','2026',43);
     INSERT INTO careers VALUES('other','Outra','OUT','BR','FPS','Normal',25000000,'#ef123b','animals_wolf','2026',8);
     INSERT INTO web_contracts VALUES('older',42,'Mid',1,10000,25000,1,100);`);
   const legacyBytes=readFileSync(mainPath);
   let request=open();
   let state=await request('recovery-points');
   assert.equal(state.points.length,1);
   assert.equal(state.points[0].reason,'migration');
   assert.equal(state.points[0].schemaVersion,1);
   assert.equal(await request('verify-point',state.points[0].id),true);
   recovery.prepare('UPDATE snapshots SET data=? WHERE id=?').run(legacyBytes,state.points[0].id);
   assert.equal(await request('verify-point',state.points[0].id),true);
   assert.deepEqual(await request('export-point',state.points[0].id),new Uint8Array(legacyBytes));
   assert.equal(main.prepare('PRAGMA user_version').get()?.user_version,11);
   assert.equal(main.prepare('SELECT COUNT(*) n FROM web_contracts').get()?.n,1);
   const strategy=JSON.stringify({season:2,base:'formadora',profile:'formadora',objective:'crescer',tier:2,openingOverall:62,misses:0});
   main.prepare('INSERT INTO web_ai_management VALUES(?,?,?)').run('older','rival',strategy);

   for(let day=44;day<=47;day++){
     main.prepare("UPDATE careers SET day=? WHERE id='older'").run(day);
     assert.equal(await request('create-point','older'),true);
   }
   main.close();recovery.close();main=new DatabaseSync(mainPath);recovery=new DatabaseSync(recoveryPath);request=open();
   state=await request('recovery-points');
   const points=state.points.filter((point:{careerId:string})=>point.careerId==='older');
   assert.deepEqual(points.map((point:{day:number})=>point.day),[47,46,45]);
   assert.equal(state.points.length,4);
   const [latest,older,damaged]=points;
   const ids=()=>recovery.prepare('SELECT id FROM snapshots ORDER BY rowid').all();
   const originalIds=ids();
   recovery.exec("CREATE TRIGGER fail_write BEFORE INSERT ON snapshots BEGIN SELECT RAISE(ABORT,'write failed'); END");
   await assert.rejects(request('create-point','older'));
   recovery.exec('DROP TRIGGER fail_write');
   assert.deepEqual(ids(),originalIds);
   main.exec("INSERT INTO web_career_world(career_id,seed,version,players) VALUES('older',42,1,'{}')");
   await assert.rejects(request('create-point','older'),/atletas/);
   assert.deepEqual(ids(),originalIds);
   main.exec("DELETE FROM web_career_world WHERE career_id='older'");
   assert.equal(await request('verify-point',older.id),true);
   assert.ok((await request('export-point',latest.id)).byteLength>100);
   const restored=await request('restore-point',older.id);
   assert.equal(restored.length,3);
   assert.equal(restored.find((career:{id:string})=>career.id==='older').day,47);
   const copy=restored.find((career:{id:string;name:string})=>career.id!=='older'&&career.name==='Aurora');
   assert.equal(copy.day,46);
   assert.equal(main.prepare('SELECT data FROM web_ai_management WHERE career_id=?').get(copy.id)?.data,strategy);
   main.exec("PRAGMA ignore_check_constraints=ON; UPDATE careers SET day=0 WHERE id='older'; PRAGMA ignore_check_constraints=OFF;");
   await assert.rejects(request('create-point','older'),/inválid/);
   main.exec("UPDATE careers SET day=47 WHERE id='older'");
   assert.deepEqual((await request('recovery-points')).points.map((point:{id:string})=>point.id),state.points.map((point:{id:string})=>point.id));
   recovery.prepare('UPDATE snapshots SET data=? WHERE id=?').run(new Uint8Array(120),damaged.id);
   await assert.rejects(request('restore-point',damaged.id),/SQLite válido/);
   assert.equal((await request('list')).length,3);
   assert.equal((await request('restore-point',state.points.find((point:{reason:string})=>point.reason==='migration').id)).length,5);
 }finally{main.close();recovery.close();rmSync(dir,{recursive:true,force:true});}
});

test('carreira acima de 128 MiB é exportada, importada, recuperada e reaberta com histórico íntegro',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-large-recovery-'));
 const mainPath=join(dir,'main.sqlite'),recoveryPath=join(dir,'recovery.sqlite'),exportPath=join(dir,'export.sqlite');
 let main=new DatabaseSync(mainPath),recovery=new DatabaseSync(recoveryPath);
 const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
 let quotaExceeded=false;
 const open=()=>workerHarness(main,catalog,{filePath:mainPath,scratchDirectory:dir,recoveryDatabase:recovery,
   beforeBackupWrite:()=>{if(quotaExceeded)throw new DOMException('Cota de teste','QuotaExceededError');}});
 const history=(id:string)=>main.prepare('SELECT count(*) total,sum(length(data)) size,max(news_key) last FROM web_news WHERE career_id=?').get(id);
 const competitiveHistory=(id:string)=>main.prepare('SELECT number,data FROM web_competition_seasons WHERE career_id=? ORDER BY number').all(id);
 try{
   let request=open();
   await request('list');
   main.exec(`INSERT INTO careers VALUES('long','Carreira longa','LNG','BR','MOBA','Normal',25000000,'#ef123b','animals_wolf','2026',9130);
     INSERT INTO careers VALUES('other','Carreira independente','IND','BR','FPS','Normal',25000000,'#ef123b','animals_wolf','2026',8);
     INSERT INTO web_news VALUES('other','sentinel',8,'world',0,'{"title":"Separada"}');`);
   main.exec(`BEGIN;
     WITH RECURSIVE seasons(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seasons WHERE n<66)
     INSERT INTO web_news SELECT 'long',printf('archive-%03d',n),n*100,'world',n,
       json_object('title',printf('Edição %d',n),'content',printf('%*s',2097152,'')) FROM seasons;
     COMMIT;`);
   const insertSeason=main.prepare("INSERT INTO web_competition_seasons VALUES('long',?,?)");
   for(let number=1;number<=25;number++){
     const startDay=(number-1)*365+1;
     insertSeason.run(number,JSON.stringify({number,startDay,
       editions:[{id:'league',fixtures:[{id:'final-'+number,day:startDay+10,home:'rivals-a',away:'rivals-b',score:[3,1]}]}]}));
   }
   const seasons=competitiveHistory('long');
   const expected=history('long'),other=history('other');
   assert.equal(expected?.total,66);
   const exportFile=async()=>{
     const bytes=await request('export-career','long');
     assert.ok(bytes.byteLength>128*1024*1024);
     writeFileSync(exportPath,bytes);
     return openAsBlob(exportPath);
   };
   const file=await exportFile();
   const exported=new DatabaseSync(exportPath,{readOnly:true});
   try{assert.equal(exported.prepare('SELECT count(*) n FROM careers').get()?.n,1);}
   finally{exported.close();}
   quotaExceeded=true;
   await assert.rejects(request('import',{file,kind:'web'}),/espaço|cota/i);
   assert.equal((await request('list')).length,2);
   assert.deepEqual(history('long'),expected);
   assert.deepEqual(history('other'),other);
   quotaExceeded=false;
   const pages=Number(main.prepare('PRAGMA page_count').get()?.page_count);
   main.exec('PRAGMA max_page_count='+pages);
   await assert.rejects(request('import',{file,kind:'web'}),/espaço|cota/i);
   assert.equal((await request('list')).length,2);
   assert.deepEqual(history('long'),expected);
   assert.deepEqual(history('other'),other);
   main.exec('PRAGMA max_page_count=1073741823');
   const imported=await request('import',{file,kind:'web'});
   const importedId=imported.find((row:{id:string})=>!['long','other'].includes(row.id)).id;
   assert.deepEqual(history(importedId),expected);
   assert.equal(await request('create-point','long'),true);
   const point=(await request('recovery-points')).points[0];
   assert.ok(point.bytes<96*1024*1024);
   assert.equal(await request('verify-point',point.id),true);
   const restored=await request('restore-point',point.id);
   const restoredId=restored.find((row:{id:string})=>!['long','other',importedId].includes(row.id)).id;
   main.close();recovery.close();main=new DatabaseSync(mainPath);recovery=new DatabaseSync(recoveryPath);request=open();
   assert.equal((await request('list')).length,4);
   for(const id of ['long',importedId,restoredId]){
     assert.deepEqual(history(id),expected);
     assert.deepEqual(competitiveHistory(id),seasons);
   }
   assert.deepEqual(history('other'),other);
 }finally{main.close();recovery.close();rmSync(dir,{recursive:true,force:true});}
});

test('a rotação preserva a última cópia das outras carreiras inclusive antes da migração',async()=>{
 const {expiredRecoveryPoints}=await import('../src/game-core/recovery.ts');
 const points=['a','a','a','b','b',''].map((career_id,id)=>({career_id,id:String(id),bytes:10}));
 assert.deepEqual(expiredRecoveryPoints(points,'a',10,70),['2']);
 assert.deepEqual(expiredRecoveryPoints(points,'a',10,40),['1','2','4']);
 assert.throws(()=>expiredRecoveryPoints(points,'a',25,40),/outras carreiras/);
});

test('trocar a carreira cancela a restauração pendente sem ocultar cópias de saves excluídos',async()=>{
 const {appHarness}=await import('./helpers/component-harness.ts');
 const points=[{id:'1',careerId:'x',name:'Clube antigo',reason:'manual',created:'2026-11-01',bytes:100,day:33}];
 const view=appHarness({listRecoveryPoints:async()=>({points,warning:''})},[],'RecoveryPoints',{
   careers:[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}],
 });
 view.render();await view.flush();
 view.button('Restaurar').props.onClick();view.render();
 assert.match(view.text(),/Confirmar restauração/);
 view.control('Carreira para nova cópia').props.onChange({target:{value:'b'}});view.render();
 assert.doesNotMatch(view.text(),/Confirmar restauração/);
 assert.match(view.text(),/Clube antigo/);
});
