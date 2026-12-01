import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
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
   let request=open();
   let state=await request('recovery-points');
   assert.equal(state.points.length,1);
   assert.equal(state.points[0].reason,'migration');
   assert.equal(state.points[0].schemaVersion,1);
   assert.equal(await request('verify-point',state.points[0].id),true);
   assert.equal(main.prepare('PRAGMA user_version').get()?.user_version,10);
   assert.equal(main.prepare('SELECT COUNT(*) n FROM web_contracts').get()?.n,1);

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
   assert.equal(await request('verify-point',older.id),true);
   assert.ok((await request('export-point',latest.id)).byteLength>100);
   const restored=await request('restore-point',older.id);
   assert.equal(restored.length,3);
   assert.equal(restored.find((career:{id:string})=>career.id==='older').day,47);
   assert.equal(restored.find((career:{id:string;name:string})=>career.id!=='older'&&career.name==='Aurora').day,46);
   main.exec("PRAGMA ignore_check_constraints=ON; UPDATE careers SET day=0 WHERE id='older'; PRAGMA ignore_check_constraints=OFF;");
   await assert.rejects(request('create-point','older'),/inválid/);
   main.exec("UPDATE careers SET day=47 WHERE id='older'");
   assert.deepEqual((await request('recovery-points')).points.map((point:{id:string})=>point.id),state.points.map((point:{id:string})=>point.id));
   recovery.prepare('UPDATE snapshots SET data=? WHERE id=?').run(new Uint8Array(120),damaged.id);
   await assert.rejects(request('restore-point',damaged.id),/SQLite válido/);
   assert.equal((await request('list')).length,3);
 }finally{main.close();recovery.close();rmSync(dir,{recursive:true,force:true});}
});
