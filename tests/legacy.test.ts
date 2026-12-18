import {appHarness} from './helpers/component-harness.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';
import {legacyView,summarizeSeason} from '../src/game-core/legacy.ts';
import type {Season} from '../src/game-core/competitions.ts';
import type {Career} from '../src/game-core/career.ts';

const career={name:'Aurora',code:'AUR',country:'BR',mode:'MOBA',difficulty:'Normal',color:'#ef123b',symbol:'animals_wolf',foundedDay:1} as Career;
function sample(number:number){
 const startDay=1+365*(number-1);
 const editions=['MOBA','FPS'].map((mode,i)=>{
   const day=startDay+30+i;
   const id='s'+number+':'+mode;
   const teams=[{id:'career',name:'Aurora'},{id:'rival',name:'Rival'}];
   const stats=[{playerId:1+i,team:0,role:i?'awper':'mid',nickname:i?'Raven':'Luna',portraitIndex:i},
     {playerId:12,team:1,role:'mid',nickname:'Rival'}];
   const map={teams,stats,winner:0};
   return {id,key:i?'cs_major':'access',mode,name:i?'Major de Counter-Strike':'Circuito Desafiante',format:i?'knockout':'league',
     prestige:i?'Major':'Regional',season:number,participants:teams,champion:'career',finalOrder:['career','rival'],
     registration:{players:[1+i,99]},fixtures:[{id:id+':final',day,phase:'final',home:'career',away:'rival',
       result:{winner:'career',score:[2,0],completedDay:day,maps:[map,map]}}]};
 });
 return {number,year:2026+number,startDay,editions,pyramid:{access:'access',elite:'elite',playIn:'playin'}} as unknown as Season;
}

test('fundação, lacunas e recorte histórico sem inventar conquistas',()=>{
 const empty={latest:0,campaigns:[],recordedPhilosophy:false};
 assert.equal(legacyView(empty,career,'',0).events.length,1);
 assert.equal(legacyView(empty,{...career,foundedDay:null},'',0).events.length,0);
 const s=sample(1);
 const e=s.editions[0];
 e.champion='rival';e.finalOrder=['rival','career'];e.fixtures[0].result!.winner='rival';
 s.editions[1].key='playin';
 const view=legacyView({...empty,campaigns:summarizeSeason(s,new Map())},career,'',0);
 assert.equal(view.titles.length,0);assert.equal(view.rows[0].place,2);
 assert.equal(view.people[0].titles,0);
 assert.ok(!legacyView({...empty,campaigns:view.rows},career,'MOBA',0).events.some(e=>e.label.includes('vitória')));
 assert.equal(view.events.find(e=>e.label.includes('vitória'))?.row?.mode,'FPS');
});

for(const count of [1,5,10,25,51])test('legado de '+count+' temporadas, sem duplicar séries ou títulos',()=>{
 const campaigns=Array.from({length:count},(_,i)=>{
   const s=sample(i+1);s.editions.push(s.editions[0]);
   return summarizeSeason(s,new Map());
 }).flat();
 const data={latest:count,campaigns,recordedPhilosophy:true};
 const all=legacyView(data,career,'',0);
 assert.equal(all.titles.length,count*2);
 assert.equal(all.people.length,2);
 assert.equal(all.people[0].series,count);assert.equal(all.people[0].maps,count*2);
 assert.equal(all.people[0].titles,count);
 assert.equal(all.rows[0].division,'Divisão de acesso');
 assert.equal(all.events.filter(e=>e.label.startsWith('Primeiro título registrado')).length,1);
 const one=legacyView(data,career,'FPS',count);
 assert.equal(one.titles.length,1);assert.equal(one.people[0].nickname,'Raven');
 assert.equal(one.rows[0].playoffs,false);
 assert.equal(one.events.some(e=>e.label.startsWith('Primeira vitória')),count===1);
 assert.ok(!JSON.stringify(data).includes('"fixtures"'));
});

test('SQLite, recarga e backup preservam a consulta sem gravar dados novos',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-legacy-')),filePath=join(dir,'legacy.sqlite');
 const db=new DatabaseSync(filePath);
 try{
   const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
   const request=workerHarness(db,catalog,{filePath,scratchDirectory:dir,players:[],seed:17});
   const c=await request('create',career);
   assert.equal((await request('legacy',c.id)).campaigns.length,0);
   const add=db.prepare('INSERT INTO web_competition_seasons VALUES(?,?,?)');
   for(let i=1;i<=51;i++)add.run(c.id,i,JSON.stringify(sample(i)));
   const before=db.prepare('SELECT total_changes() n').get()?.n;
   const history=await request('legacy',c.id);
   assert.equal(history.latest,51);assert.equal(history.campaigns.length,102);
   assert.equal(db.prepare('SELECT total_changes() n').get()?.n,before);
   const bytes=await request('export-career',c.id);
   const saves=await request('import',{kind:'web',bytes:bytes.buffer});
   const copy=saves.find((s:Career)=>s.id!==c.id);
   assert.deepEqual(await request('legacy',copy.id),history);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('acesso exige posição elegível e divisão confirmada no ano seguinte',()=>{
 const s=sample(1);
 const access=s.editions[0];
 const elite={...access,key:'elite',id:'elite',participants:[{id:'other',organization:'other'}],finalOrder:['other'],champion:'other',fixtures:[]};
 s.editions.push(elite as typeof access);
 const change=(number:number)=>summarizeSeason(s,new Map(),{key:'elite',number})[0].change;
 assert.equal(change(3),undefined);assert.equal(change(2),'Acesso à divisão principal');
 access.finalOrder=['rival','career'];access.champion='rival';
 access.participants[1].organization='rival';
 assert.equal(change(2),undefined);
 elite.finalOrder=['other','career'];elite.participants.push({id:'career',organization:'career'});
 access.participants=access.participants.slice(1);
 const relegated=summarizeSeason(s,new Map(),{number:2,key:'access'}).find(r=>r.key==='elite');
 assert.equal(relegated?.change,'Rebaixamento');
});

test('não atribui títulos a inscritos ausentes e não contabiliza séries administrativas',()=>{
 const s=sample(1);
 const e=s.editions[0];
 e.fixtures[0].result!.administrative='ineligible-lineup';
 const row=summarizeSeason(s,new Map([['1:'+e.id,3]]))[0];
 assert.equal(row.played,0);assert.deepEqual(row.athletes,[]);
 assert.equal(row.reputation,3);
});

test('filtros, histórico de ex-atletas, perfis disponíveis e retornos contextuais',async()=>{
 const c={...career,id:'legacy',day:300};
 const data={latest:1,recordedPhilosophy:true,campaigns:summarizeSeason(sample(1),new Map())};
 const targets:any[]=[];
 const view=appHarness({loadLegacy:async()=>data},[],'LegacyPage',{
   career:c,players:[{id:1}],open:(item:unknown)=>targets.push(item),fixture:(id:string)=>targets.push(id),back:()=>targets.push('central')
 });
 await view.flush();
 const click=(name:string)=>{view.button(name).props.onClick();view.render();};
 click('Atletas');assert.match(view.text(),/Raven/);assert.match(view.text(),/Luna/);
 click('Abrir perfil');assert.equal(targets[0].id,1);
 click('Strike Division');assert.doesNotMatch(view.text(),/Luna/);
 assert.throws(()=>view.button('Abrir perfil'));
 click('Evolução');click('Ver competição');assert.equal(targets[1].season,1);
 click('Final');assert.equal(targets[2],'s1:FPS:final');
 view.remount();await view.flush();
 assert.equal(view.button('Strike Division').props['aria-pressed'],true);
 assert.equal(view.button('Evolução').props['aria-pressed'],true);
 click('Central da carreira');assert.equal(targets.at(-1),'central');
});

test('arquivo parcial mantém a campanha comprovada sem inventar estatísticas, datas ou atletas',()=>{
 const s=sample(1);
 const e=s.editions[0];
 const result=e.fixtures[0].result!;
 Reflect.deleteProperty(result,'maps');
 Reflect.deleteProperty(result,'completedDay');
 const row=summarizeSeason(s,new Map())[0];
 assert.equal(row.winner,'Aurora');assert.equal(row.day,undefined);
 assert.equal(row.played,1);assert.equal(row.first,undefined);
 assert.deepEqual(row.athletes,[]);assert.equal(row.final,undefined);
});
