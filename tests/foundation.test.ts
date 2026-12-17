import {startingEntry} from '../src/game-core/entry.ts';
import {appHarness} from './helpers/component-harness.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workerHarness} from './helpers/worker-harness.ts';
import {budgets,careerInput,type Career} from '../src/game-core/career.ts';
import {careerGoal} from '../src/game-core/career-guidance.ts';

const draft={name:'Aurora',code:'AUR',country:'BR',mode:'MOBA',difficulty:'Normal',color:'#aa2255',symbol:'animals_wolf'};
const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));

test('filosofia é opcional para clientes antigos e independente do caixa',()=>{
 assert.equal(careerInput(draft).philosophy,'equilibrada');
 for(const invalid of [null,'','investidora','constructor',{}])
   assert.throws(()=>careerInput({...draft,philosophy:invalid}),/filosofia/i);
 for(const [difficulty,balance] of Object.entries(budgets))
   for(const philosophy of ['equilibrada','formadora','competitiva','sustentavel'])
     assert.equal(careerInput({...draft,difficulty,philosophy}).balance,balance);
});

test('fundação, recarga, exportação isolada e recuperação preservam a visão da diretoria',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'uem-foundation-'));
 const filePath=join(dir,'main.sqlite');
 let db=new DatabaseSync(filePath);
 const recovery=new DatabaseSync(':memory:');
 const players=JSON.parse(readFileSync('public/data/players-v1.json','utf8'));
 const connect=()=>workerHarness(db,catalog,{filePath,scratchDirectory:dir,recoveryDatabase:recovery,players,seed:17});
 try{
   let request=connect();
   await request('list');
   db.exec("CREATE TRIGGER reject_foundation BEFORE INSERT ON web_career_philosophy BEGIN SELECT RAISE(ABORT,'sem espaço'); END");
   await assert.rejects(request('create',{...draft,philosophy:'formadora'}));
   assert.equal((await request('list')).length,0);
   db.exec('DROP TRIGGER reject_foundation');
   const ids=new Map<string,string>();
   for(const [philosophy,mode] of [['formadora','MOBA'],['competitiva','FPS'],['sustentavel','FPS'],['equilibrada','MOBA']]){
     const c=await request('create',{...draft,mode,philosophy});
     assert.equal(c.philosophy,philosophy);
     assert.equal(c.day,1);
     assert.equal(c.balance,25000000);
     assert.equal(c.difficulty,'Normal');
     assert.equal(c.mode,mode);
     ids.set(c.id,philosophy);
   }
   assert.equal(db.prepare('SELECT count(*) n FROM web_contracts').get()?.n,0);
   db.close();db=new DatabaseSync(filePath);request=connect();
   const saves:Career[]=await request('list');
   assert.equal(saves.length,4);
   for(const save of saves)assert.equal(save.philosophy,ids.get(save.id));
   const source=saves.find(c=>c.philosophy==='competitiva')!;
   const bytes=await request('export-career',source.id);
   const imported:Career[]=await request('import',{kind:'web',bytes:bytes.buffer});
   const copy=imported.find(c=>!ids.has(c.id))!;
   assert.equal(copy.philosophy,source.philosophy);
   await request('create-point',copy.id);
   const point=(await request('recovery-points')).points[0];
   assert.equal(await request('verify-point',point.id),true);
   const restored:Career[]=await request('restore-point',point.id);
   assert.equal(restored.find(c=>c.id!==copy.id&&!ids.has(c.id))?.philosophy,source.philosophy);
   const advanced=await request('advance',{careerId:copy.id,expectedDay:1,days:1});
   assert.equal(advanced.career.philosophy,source.philosophy);
   assert.equal(advanced.career.day,2);
   const scores=async(id:string)=>{
     await request('advance',{careerId:id,expectedDay:1,days:30});
     const {seasons}=await request('competition-state',{careerId:id});
     return seasons.flatMap((s:any)=>s.editions.flatMap((e:any)=>e.fixtures.filter((f:any)=>f.result).map((f:any)=>[e.key,f.home,f.away,f.result.score])));
   };
   for(const mode of ['MOBA','FPS']){
     const [first,second]=saves.filter(c=>c.mode===mode);
     const results=await scores(first.id);
     assert.ok(results.length>0,mode);
     assert.deepEqual(await scores(second.id),results);
   }
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();recovery.close();rmSync(dir,{recursive:true,force:true});}
});

test('a diretoria orienta o início sem ocultar folha em atraso ou mudar de modalidade',()=>{
 for(const mode of ['MOBA','FPS'] as const){
   for(const [philosophy,target] of Object.entries({equilibrada:'roster',formadora:'ranked:scouting',competitiva:'market',sustentavel:'finances'})){
     const context={mode,career:{...draft,philosophy,mode,day:1} as Career,players:[],contracts:[],outstanding:0};
     assert.equal(careerGoal(context).target,target);
     assert.equal(careerGoal({...context,outstanding:1}).title,'Regularizar a folha');
     assert.equal(careerGoal({...context,mode:mode==='FPS'?'MOBA':'FPS'}).target,'roster');
   }
 }
});

test('revisão, falha ao salvar, duplo clique, apresentação única e entrada na Central',async()=>{
 let calls=0;
 let saves:Career[]=[];
 const view=appHarness({
   initialize:async()=>{},listCareers:async()=>saves,listContracts:async()=>[],listWorldPlayers:async()=>[],
   createCareer:async(input:any)=>{
     if(++calls===1)throw Error('Falha de gravação');
     saves=[{...input,day:1,id:'aur',balance:25000000,entry:startingEntry(catalog,input.country,input.mode)}];
     return saves[0];
   },
 },[],'App',{},new Map(),'App',catalog);
 const click=(name:string)=>{const b=view.button(name);assert.ok(!b.props.disabled);b.props.onClick();view.render();};
 await view.flush();click('Nova carreira');
 view.input('Como sua organização será conhecida?').props.onChange({target:{value:'Aurora'}});
 view.render();view.input('UEM').props.onChange({target:{value:'AUR'}});
 view.render();
 for(let i=0;i<4;i++)click('Próximo');
 assert.equal(view.component('PhilosophyChoices').props.value,'equilibrada');
 view.component('PhilosophyChoices').props.onChange('formadora');view.render();click('Próximo');
 for(const label of ['Aurora','Brasil','Legends of Eternity','Formação de Talentos','Padrão','25000000','Circuito Desafiante'])assert.ok(view.text().includes(label),label);
 click('filosofia');assert.equal(view.component('PhilosophyChoices').props.value,'formadora');click('Próximo');
 await view.button('Criar carreira').props.onClick();await view.flush();
 assert.ok(!view.component('CareerFoundation'));assert.match(view.text(),/Falha de gravação/);
 const submit=view.button('Criar carreira').props.onClick;
 const pending=submit();view.render();assert.ok(!view.component('CareerFoundation'));
 await Promise.all([pending,submit()]);await view.flush();
 assert.equal(calls,2);
 const intro=view.component('CareerFoundation').props;
 assert.equal(intro.career.philosophy,'formadora');
 const page=appHarness({},[],'CareerFoundation',intro);
 page.render();
 for(const label of ['Aurora','AUR','2027','Formação de Talentos','Circuito Desafiante','Descobrir a primeira geração'])assert.ok(page.text().includes(label),label);
 page.button('Começar minha história').props.onClick();await view.flush();
 assert.equal(view.component('CareerDashboard').props.career.day,1);
 view.remount();await view.flush();click('Continuar');await view.flush();
 assert.ok(!view.component('CareerFoundation'));assert.equal(view.component('CareerDashboard').props.career.philosophy,'formadora');
});
