import {DatabaseSync} from 'node:sqlite';
import {createRequire} from 'node:module';
import {readFileSync,unlinkSync,existsSync,openSync,writeSync,closeSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

type HarnessOptions={players?:unknown;filePath?:string;scratchDirectory?:string;seed?:number;observe?:(action:string,milliseconds:number)=>void;
 observeCalendarStage?:(stage:string,milliseconds:number)=>void;recoveryDatabase?:DatabaseSync;randomUUID?:()=>string;beforeBackupWrite?:()=>void};
export function workerHarness(db:DatabaseSync,catalog:unknown,options:HarnessOptions={}){
 const localPath=(path:string)=>{
   if(!options.scratchDirectory)throw Error('Operação de teste requer diretório temporário.');
   return join(options.scratchDirectory,path.slice(1));
 };
 const adapt=(connection:DatabaseSync)=>({
  exec(input:any){
    if(typeof input==='string'){connection.exec(input);return;}
    const statement=connection.prepare(input.sql);
    const bind=input.sql.startsWith('ATTACH DATABASE')?[localPath(input.bind[0])]:input.bind??[];
    if(input.callback){for(const row of statement.iterate(...bind))input.callback(row);}
    else statement.run(...bind);
  },
  selectObject(sql:string,bind?:any[]){
    if(bind?.length===0)throw Error('This statement has no bindable parameters.');
    return connection.prepare(sql).get(...(bind??[]));
  },
  selectObjects(sql:string,bind:any[]=[]){return connection.prepare(sql).all(...bind);},
  selectValue(sql:string,bind:any[]=[]){const row=connection.prepare(sql).get(...bind);return row&&Object.values(row)[0];},
  savepoint(callback:()=>void){
    connection.exec('SAVEPOINT nested');
    try{callback();connection.exec('RELEASE nested');}
    catch(error){connection.exec('ROLLBACK TO nested');connection.exec('RELEASE nested');throw error;}
  },
  transaction(callback:()=>void){connection.exec('BEGIN IMMEDIATE');try{callback();connection.exec('COMMIT');}catch(error){connection.exec('ROLLBACK');throw error;}},
  close(){connection.close();},
 });
 const adapter=adapt(db);
 const sqlite={
   installOpfsSAHPoolVfs:async()=>({OpfsSAHPoolDb:class {constructor(path:string){
     if(path==='/careers.sqlite')return adapter;
     if(path==='/recovery.sqlite')return adapt(options.recoveryDatabase??new DatabaseSync(':memory:'));
     return adapt(new DatabaseSync(localPath(path)));
   }},exportFile:async(path:string)=>{
     if(path!=='/careers.sqlite')return readFileSync(localPath(path));
     if(!options.filePath)throw Error('Exportação de teste requer arquivo SQLite.');return readFileSync(options.filePath);
   },unlink:(name:string)=>{
     if(!options.scratchDirectory)return false;
     const path=localPath(name);if(!existsSync(path))return false;
     unlinkSync(path);return true;
   },importDb:async(name:string,read:()=>Promise<Uint8Array|undefined>)=>{
     const path=localPath(name),handle=openSync(path,'w');let bytes=0;
     try{
       for(let chunk=await read();chunk;chunk=await read()){options.beforeBackupWrite?.();bytes+=writeSync(handle,chunk);}
       return bytes;
     }finally{closeSync(handle);}
   }}),
 };
 let seq=0;const pending=new Map<number,{resolve:(value:any)=>void;reject:(error:Error)=>void}>();
 const self:any={postMessage(data:any){if(!data.id)return;const entry=pending.get(data.id)!;pending.delete(data.id);data.error?entry.reject(Error(data.error)):entry.resolve(data.result);}};
 self.observeCalendarStage=options.observeCalendarStage;
 const require=createRequire(import.meta.url);
 const workerPath=resolve('src/persistence/worker.ts');
 const source=ts.transpileModule(readFileSync(workerPath,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 runInNewContext(source,{
   exports:{},self,performance,Blob,ReadableStream,Response,CompressionStream,DecompressionStream,
   crypto:options.seed===undefined?globalThis.crypto:{randomUUID:options.randomUUID??(()=>globalThis.crypto.randomUUID()),getRandomValues:(array:Uint32Array)=>{array.fill(options.seed!);return array;}},Uint8Array,console,
   fetch:async(url:string)=>({ok:true,json:async()=>url.includes('players-v1')?options.players??catalog:catalog}),
   require:(name:string)=>name==='@sqlite.org/sqlite-wasm'?async()=>sqlite:require(resolve('src/persistence',name)+'.ts'),
 });
 return (action:string,input?:unknown)=>{
   const start=performance.now();return new Promise<any>((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});self.onmessage({data:{id,action,input}});})
     .finally(()=>options.observe?.(action,performance.now()-start));
 };
}

