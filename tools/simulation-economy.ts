import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {schema} from '../src/game-core/career.ts';
import {contractSchema,type Player} from '../src/game-core/recruitment.ts';
import {competitionSchema} from '../src/game-core/competition-store.ts';
import {aiCommercialProfiles,aiHire,payAiSalaries,syncAiAccounts} from '../src/game-core/ai-finance.ts';
import {addRankedProspects,generateWorld} from '../src/game-core/generation.ts';
import {developPlayer} from '../src/game-core/development.ts';
import {maintainRosters} from '../src/game-core/market.ts';
import {renewWorld,seasonBoundaries} from '../src/game-core/renewal.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import {measureAiEconomy} from './simulation-report.ts';

export function simulateAiEconomy(seeds:number[]){
 const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8')) as WorldCatalog;
 const base=JSON.parse(readFileSync('public/data/players-v1.json','utf8')) as Player[];
 const profiles=aiCommercialProfiles(catalog);
 const checkpoints=[1,5,10,25];
 return seeds.map(seed=>{
   const db=new DatabaseSync(':memory:');
   try{
     db.exec(schema+contractSchema+competitionSchema);
     db.exec("INSERT INTO careers VALUES('lab','Laboratório','LAB','BR','FPS','Fácil',0,'#aabbcc','animals_wolf','2026',1)");
     type Bind=(string|number)[];
     const statements=new Map<string,ReturnType<typeof db.prepare>>();
     const statement=(sql:string)=>{
       let prepared=statements.get(sql);
       if(!prepared){prepared=db.prepare(sql);statements.set(sql,prepared);}
       return prepared;
     };
     const run=(sql:string,bind:Bind)=>{statement(sql).run(...bind);};
     const read=(sql:string,bind:Bind)=>statement(sql).get(...bind);
     const all=(sql:string,bind:Bind)=>statement(sql).all(...bind);
     const orgs=catalog.organizations.map(org=>org.id);
     const boundaries=new Set(seasonBoundaries(1,25*365));
     let players=addRankedProspects(generateWorld(base,seed),seed),previousDebt=new Set<string>(),from=0;
     const results=[];
     syncAiAccounts(run,read,all,'lab',players,orgs,1);
     for(let month=1;month<=300;month++){
       const day=month*30;
       db.exec('BEGIN');
       for(let current=day-29;current<=day;current++){
         if(current%30===1)players=players.map(player=>developPlayer(player,current-1,current));
         if(current===day){
           syncAiAccounts(run,read,all,'lab',players,orgs,day);
           payAiSalaries(run,all,'lab',day,profiles);
         }
         const hire=(org:string,player:Player,outgoing?:Player)=>aiHire(run,read,'lab',org,player,current,outgoing);
         if(boundaries.has(current))players=renewWorld(players,seed,current,[],hire);
         if(current===day)players=maintainRosters(players,catalog,new Set(),current,hire);
       }
       db.exec('COMMIT');
       if(checkpoints.includes(month/12)){
         results.push({seasons:month/12,day,...measureAiEconomy(db,'lab',from,previousDebt)});
         from=day;
         previousDebt=new Set(all("SELECT organization FROM web_ai_finances WHERE career_id=? AND arrears>0",['lab']).map(row=>String(row.organization)));
       }
     }
     return {seed,scenario:'Ciclos de 360 dias, desenvolvimento e reposição, sem partidas, prêmios ou intervenção do usuário',results};
   }finally{db.close();}
 });
}
