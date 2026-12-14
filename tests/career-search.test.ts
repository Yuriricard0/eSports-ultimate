import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {directoryMatches,normalizeSearch,searchableCareerDirectory} from '../src/game-core/career-search.ts';
import {workerHarness} from './helpers/worker-harness.ts';

test('a busca indexa somente dados públicos do diretório e preserva os destinos',()=>{
 const directory=searchableCareerDirectory([
   {id:1,nickname:'Áquila',name:'João',mode:'FPS'},
   {id:2,nickname:'Áquila em scouting',name:'João',mode:'FPS',status:'ranked'},
 ],null,'São Paulo eSports','SP');
 const result=directoryMatches(directory,normalizeSearch('aquila'));
 assert.deepEqual(result.players,[{id:'1',title:'Áquila',detail:'João · Strike Division',target:'player:1'}]);
 assert.equal(directoryMatches(directory,'strike division').players[0]?.target,'player:1');
 assert.equal(directoryMatches(directory,'cs2').players[0]?.target,'player:1');
 assert.equal(directoryMatches(directory,'sao paulo').organizations[0].target,'dashboard');
});

test('busca salva limita resultados, abre campeonatos antigos e protege notícias privadas e outras carreiras',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const request=workerHarness(db,{});
   await request('list');
   const insert=db.prepare("INSERT INTO careers VALUES(?,'Aurora','AUR','BR','MOBA','Normal',25000000,'#ef123b','animals_wolf','2026',91)");
   insert.run('a');insert.run('b');
   const news=db.prepare("INSERT INTO web_news VALUES(?,?,?,?,?,?)");
   const add=(career:string,id:string,title:string,day:number,channel?:string)=>news.run(career,id,day,'Jogadores',1,JSON.stringify({id,title,day,channel,category:'Jogadores',summary:'São Paulo'}));
   for(let day=1;day<=8;day++)add('a','public:'+day,'São Paulo '+day,day,'public');
   add('a','public:other','Sem resultado',95,'public');
   db.prepare(`UPDATE web_news SET data=json_set(data,'$.summary','Outra notícia') WHERE news_key='public:other'`).run();
   add('a','private','Informação privada',96,'messages');
   add('a','social','Publicação social',97,'social');
   add('a','growth:1','Relatório legado privado',98);
   add('b','other-career','Outro save',99,'public');
   db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)').run('a',1,JSON.stringify({year:2027,editions:[
     {id:'s1:liga',name:'Liga São Paulo',region:'Brasil'},
     {id:'s1:cs_regional',name:'Circuito Regional CS2',mode:'FPS',region:'Brasil'},
   ]}));
   const result=await request('career-search',{careerId:'a',query:' SAO   PAULO '});
   assert.equal(result.competitions[0].target,'competition:1:s1:liga');
   const branded=await request('career-search',{careerId:'a',query:'strike division'});
   assert.equal(branded.competitions[0].title,'Circuito Regional de Strike Division');
   assert.equal(branded.competitions[0].target,'competition:1:s1:cs_regional');
   assert.match(String(db.prepare('SELECT data FROM web_competition_seasons').get()?.data),/Circuito Regional CS2/);
   assert.equal(result.news.length,6);
   assert.equal(result.news.map((hit:{id:string})=>hit.id).join(','),'public:8,public:7,public:6,public:5,public:4,public:3');
   assert.equal((await request('career-search',{careerId:'a',query:'treinador academy'})).staff[0].target,'academy:staff');
   assert.equal((await request('career-search',{careerId:'a',query:'x'})).news.length,0);
 }finally{db.close();}
});

test('a busca prioriza o apelido exato e encontra termos além dos 80 caracteres do índice',()=>{
 const players=Array.from({length:8},(_,id)=>({id,nickname:'Orion '+id,name:'João',mode:'FPS'}));
 players.push({id:42,nickname:'Órion',name:'A'.repeat(75)+' Silva',mode:'FPS'});
 const index=searchableCareerDirectory(players,null,'São Paulo','SP');
 const hits=directoryMatches(index,'orion').players;
 assert.equal(hits.length,6);
 assert.equal(hits[0].target,'player:42');
 assert.equal(directoryMatches(index,'silva').players[0]?.id,'42');
 assert.equal(normalizeSearch(' São    Paulo  '),'sao paulo');
});
