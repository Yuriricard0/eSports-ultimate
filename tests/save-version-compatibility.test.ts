import {gameVersion} from '../src/version.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';

test('abre e restaura um backup web V1.0 sem metadados de versão',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'uem-save-version-'));
 const filePath=join(directory,'careers.sqlite');
 let db=new DatabaseSync(filePath);
 const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
 const connect=()=>workerHarness(db,catalog,{filePath,scratchDirectory:directory});
 try{
   await connect()('list');
   db.exec(`DROP TABLE web_career_philosophy; DROP TABLE web_save_metadata; DROP TABLE web_save_versions;
     INSERT INTO careers VALUES('legacy','Antiga','ANT','BR','MOBA','Normal',21500000,'#ef123b','animals_wolf','2026-10-01',38);
     PRAGMA user_version=10;`);
   db.close();
   const bytes=new Uint8Array(readFileSync(filePath));
   db=new DatabaseSync(filePath);
   const request=connect();
   const [original]=await request('list');
   assert.equal(original.philosophy,'equilibrada');
   assert.equal(original.createdVersion,null);assert.equal(original.lastGameVersion,null);assert.equal(original.foundedDay,null);
   const restored=await request('import',{bytes:bytes.buffer,kind:'web'});
   assert.equal(restored.length,2);
   const copy=restored.find((save:{id:string})=>save.id!=='legacy');
   assert.ok(copy);
   assert.equal(copy.philosophy,'equilibrada');
   assert.equal(copy.createdVersion,null);
   assert.equal(copy.balance,21500000);
   assert.equal(copy.day,38);assert.equal(copy.lastGameVersion,null);
   await request('rename',{careerId:copy.id,name:'Cópia'});
   const saved=await request('list');assert.equal(saved.find((c:any)=>c.id===copy.id).lastGameVersion,gameVersion);assert.equal(saved.find((c:any)=>c.id==='legacy').lastGameVersion,null);
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();rmSync(directory,{recursive:true,force:true});}
});

test('fundação, aniversário e última gravação sobrevivem à recuperação de uma carreira isolada',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-anniversary-'));
 const filePath=join(dir,'careers.sqlite');
 const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
 const players=JSON.parse(readFileSync('public/data/players-v1.json','utf8'));
 let db=new DatabaseSync(filePath);
 const connect=()=>workerHarness(db,catalog,{players,seed:17,filePath,scratchDirectory:dir});
 try{
   let request=connect();
   const career=await request('create',{name:'Aurora',code:'AUR',country:'BR',mode:'FPS',difficulty:'Fácil',color:'#aa2255',symbol:'animals_wolf'});
   assert.equal(career.foundedDay,1);
   db.prepare('UPDATE careers SET day=365 WHERE id=?').run(career.id);
   const {career:advanced}=await request('advance',{careerId:career.id,expectedDay:365,days:7});
   assert.equal(advanced.day,372);
   const story=(id:string)=>db.prepare("SELECT day,data FROM web_news WHERE career_id=? AND news_key='anniversary:367'").all(id);
   assert.equal(story(career.id).length,1);assert.match(String(story(career.id)[0].data),/Aurora celebra 1 ano/);
   const bytes=await request('export-career',career.id);
   db.close();db=new DatabaseSync(filePath);request=connect();
   const restored=await request('import',{kind:'web',bytes:bytes.buffer});
   const copy=restored.find((row:any)=>row.id!==career.id);
   assert.equal(copy.foundedDay,1);assert.equal(copy.lastGameVersion,career.lastGameVersion);
   await request('advance',{careerId:copy.id,expectedDay:372,days:1});
   assert.equal(story(copy.id).length,1);assert.equal(story(career.id).length,1);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
