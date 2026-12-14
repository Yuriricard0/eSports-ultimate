import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline';
import {setImmediate} from 'node:timers/promises';
import {workerHarness} from '../tests/helpers/worker-harness.ts';
import {maximumTrainingEfficiency,athleteAge} from '../src/game-core/development.ts';
import {marketLimits,marketTuning} from '../src/game-core/market-interest.ts';
import {gameVersion} from '../src/version.ts';
import {nextUserFixture,type Season} from '../src/game-core/competitions.ts';
import {roles,type Mode} from '../src/game-core/attributes.ts';
import {terms,type Contract,type Player} from '../src/game-core/recruitment.ts';
import {isMobaImport,mobaRegion,regionalPolicies} from '../src/game-core/moba-eligibility.ts';
import type {Career} from '../src/game-core/career.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import {compareSeasons,measureSeason,thresholds,type SeasonMetrics} from './simulation-report.ts';
import type {CompetitionRankings} from '../src/game-core/competition-rankings.ts';
import {simulateAiEconomy} from './simulation-economy.ts';

const allowed=[1,5,10,25,50,100];
type Config={seasons:number;mode:Mode;seed:number;country:'BR';difficulty:'Fácil'};
type Report={configuration:Config;gameVersion:string;parameterRevision:string;status:'running'|'complete'|'cancelled'|'failed';
 seasonsExecuted:number;results:SeasonMetrics[];timing:{season:number;elapsedMs:number;advanceMs:number;advancedDays:number;stagesMs:Record<string,number>}[];
 partial?:{season:number;day:number;stage:string};
 errors:{season:number;day:number;stage:string;message:string}[]};

async function simulate(configuration:Config,report:Report,catalog:WorldCatalog,base:Player[]){
 const db=new DatabaseSync(':memory:');
 let sequence=0,cancelled=false,number=1,career:Career|undefined,season:Season|undefined;
 const cancel=()=>{cancelled=true;};
 process.on('SIGINT',cancel);
 const terminal=process.stdin.isTTY?createInterface({input:process.stdin,terminal:false}):undefined;
 terminal?.on('line',line=>{if(line.trim().toLowerCase()==='q')cancel();});
 if(terminal)console.error('Para cancelar e guardar o relatório parcial, digite Q e pressione Enter.');
 let stagesMs:Record<string,number>={};
 const request=workerHarness(db,catalog,{players:base,seed:configuration.seed,
   observeCalendarStage:(stage,ms)=>{stagesMs[stage]=(stagesMs[stage]??0)+ms;},
   randomUUID:()=>`00000000-0000-4000-8000-${String(++sequence).padStart(12,'0')}`});
 let before:Player[]=[],from=0,previousDebt=new Set<string>();
 let stage='criação da carreira';
 const management={blockedSignings:0,blockedRenewals:0,forfeits:0};
 try{
   const {mode,country,difficulty}=configuration;
   let current:Career=await request('create',{name:'Clube de Simulação',code:'SIM',country,mode,difficulty,color:'#ef123b',symbol:'animals_wolf'});
   career=current;
   const id=current.id;
   const region=mode==='MOBA'?mobaRegion(country):undefined;
   const ensureLineup=async()=>{
     const contracts=await request('contracts',id) as Contract[];
     const players=await request('world-players',id) as Player[];
     const starters=new Set(contracts.filter(c=>c.starter&&(c.end_day===0||c.end_day>=current.day)).map(c=>c.player_id));
     let imports=region?players.filter(player=>starters.has(player.id)&&isMobaImport(player,region)).length:0;
     for(const role of roles[mode]){
       if(contracts.some(contract=>contract.role===role&&contract.starter&&(contract.end_day===0||contract.end_day>=current.day)))continue;
       const candidates=players.filter(p=>p.mode===mode&&p.role===role&&!p.organization&&!p.status&&p.overall<=45&&
         athleteAge(p.birthDay,current.day)<=24&&!contracts.some(c=>c.player_id===p.id)&&
         (!region||imports<regionalPolicies[region].limit||!isMobaImport(p,region)))
         .sort((a,b)=>(region?Number(isMobaImport(a,region))-Number(isMobaImport(b,region)):0)||b.overall-a.overall||a.id-b.id);
       const [first,...alternatives]=candidates;
       if(!first)continue;
       for(const athlete of [first,...alternatives.reverse().slice(0,9)]){
         const quote=terms(athlete.overall);
         try{
           await request('submit-offer',{careerId:id,playerId:athlete.id,offer:{...quote,days:730,salary:Math.ceil(quote.salary*1.12/100)*100}});
           const proposals=await request('negotiations',id) as {player_id:number;id:string;state:string}[];
           const proposal=proposals.find(p=>p.player_id===athlete.id&&['accepted','counter'].includes(p.state));
           if(!proposal)continue;
           current=await request('confirm-offer',{careerId:id,id:proposal.id});career=current;
           if(region&&isMobaImport(athlete,region))imports++;
           break;
         }
         catch(error){
           if(!/Saldo insuficiente para (as luvas|a transferência)/.test(String(error)))throw error;
           management.blockedSignings++;
         }
       }
     }
   };
   for(number=1;number<=configuration.seasons&&!cancelled;number++){
     const started=performance.now();
     stagesMs={};
     let advanceMs=0,advancedDays=0;
     season=undefined;
     from=report.results.at(-1)?.day??(current.day-1);
     stage='montagem do elenco';
     management.blockedSignings=management.blockedRenewals=management.forfeits=0;
     before=await request('world-players',id);
     await ensureLineup();
     stage='abertura da temporada';
     season=await request('start-season',id) as Season;
     if(!season.editions.length)throw Error('A temporada abriu sem edições competitivas elegíveis. Confira o catálogo e a disponibilidade de elencos.');
     let steps=0;
     while(season.editions.some(event=>!event.champion)&&!cancelled){
       if(++steps>160)throw Error('Limite de 160 operações por temporada sem concluir os campeonatos.');
       const next=nextUserFixture(season);
       if(next&&next.day<=current.day){
         stage='série '+next.id;
         let result;
         try{result=await request('play-competition',{careerId:id,id:next.id});}
         catch(error){
           if(!String(error).includes('A escalação contém atletas inelegíveis ou funções sem titular.'))throw error;
           result=await request('play-competition',{careerId:id,id:next.id,forfeit:true});
           management.forfeits++;
         }
         current=result.career;season=result.season;
       }else{
         stage='avanço do calendário';
         for(const c of await request('contracts',id) as Contract[]){
           if(c.end_day>0&&c.end_day-current.day<60){
             try{await request('renew-contract',{careerId:id,playerId:c.player_id,salary:c.salary,days:365});}
             catch(error){
               if(!String(error).includes('Saldo insuficiente ou folha salarial em atraso.'))throw error;
               management.blockedRenewals++;
             }
           }
         }
         const advanceStarted=performance.now();
         const result=await request('advance',{careerId:id,expectedDay:current.day,days:30});
         advanceMs+=performance.now()-advanceStarted;
         advancedDays+=result.career.day-current.day;
         if(result.career.day<=current.day)throw Error('Avanço sem progresso do calendário.');
         current=result.career;season=(await request('competition-state',{careerId:id})).seasons[0];
         const finances=await request('finance-state',{careerId:id});
         const active=finances.sponsors.filter((s:{state:string;accepted_day:number;duration:number})=>s.state==='accepted'&&s.accepted_day+s.duration-1>=current.day).length;
         for(const offer of finances.sponsors.filter((s:{state:string;expires_day:number})=>s.state==='pending'&&s.expires_day>=current.day).slice(0,Math.max(0,2-active)))
           await request('sponsor-accept',{careerId:id,id:offer.id});
       }
       career=current;
       if(steps%10===0)console.error(`Temporada ${number}/${configuration.seasons} · dia ${current.day} · ${season.editions.filter(event=>event.champion).length}/${season.editions.length} campeonatos concluídos`);
       await setImmediate();
     }
     if(cancelled)break;
     stage='fechamento do relatório';
     await request('news',{careerId:id,filter:{pageSize:1}});
     const {rankings}=await request('competition-state',id) as {rankings?:CompetitionRankings};
     const metrics=measureSeason(db,current,season,catalog,before,await request('world-players',id),from,management,rankings,previousDebt);
     previousDebt=new Set(db.prepare('SELECT organization FROM web_ai_finances WHERE career_id=? AND arrears>0').all(id).map(row=>String(row.organization)));
     const previous=report.results.at(-1);
     report.results.push(previous?{...metrics,...compareSeasons(metrics,previous)}:metrics);
     report.seasonsExecuted++;
     report.timing.push({season:number,elapsedMs:Math.round(performance.now()-started),advanceMs:Math.round(advanceMs),advancedDays,stagesMs});
     console.error(`Temporada ${number}/${configuration.seasons} concluída · dia ${current.day}`);
   }
   if(cancelled)report.partial={season:number,day:career?.day??0,stage};
   report.status=cancelled?'cancelled':'complete';
 }catch(error){
   report.status='failed';
   report.errors.push({season:number,day:career?.day??0,stage,message:error instanceof Error?error.message:String(error)});
   if(career&&season){
     try{report.results.push(measureSeason(db,career,season,catalog,before,await request('world-players',career.id),from,management));}
     catch(diagnosticError){report.errors.push({season:number,day:career.day,stage:'leitura para diagnóstico',message:String(diagnosticError)});}
   }
 }finally{
   terminal?.close();
   process.off('SIGINT',cancel);db.close();
 }
 return report;
}

function compare(left:Report,right:Report){
 const comparable=left.configuration.mode===right.configuration.mode&&left.configuration.country===right.configuration.country&&left.configuration.difficulty===right.configuration.difficulty;
 if(!comparable)throw Error('Compare relatórios com a mesma modalidade, país e dificuldade.');
 const inputs=[left,right].map(report=>({seed:report.configuration.seed,requestedSeasons:report.configuration.seasons,
   seasonsExecuted:report.seasonsExecuted,parameterRevision:report.parameterRevision,status:report.status}));
 const seasons=left.results.slice(0,Math.min(left.seasonsExecuted,right.seasonsExecuted)).map((a,index)=>{
   const b=right.results[index];
   const leftAi=a.economy.ai,rightAi=b.economy.ai;
   return {season:a.season,sameMetrics:JSON.stringify(a)===JSON.stringify(b),rightMinusLeft:{balance:b.economy.balance-a.economy.balance,
     newTalent:b.players.newTalent-a.players.newTalent,trades:b.market.trades-a.market.trades,
     titles:b.competitions.editions.filter(e=>e.champion==='career').length-a.competitions.editions.filter(e=>e.champion==='career').length,
     storageBytes:b.storage.bytes-a.storage.bytes,organizations:b.organizations.total-a.organizations.total,
     ...(leftAi&&rightAi?{ai:{medianBalance:(rightAi.balance.median??0)-(leftAi.balance.median??0),
       arrears:rightAi.arrears-leftAi.arrears,hires:rightAi.hires-leftAi.hires,recovered:rightAi.recovered-leftAi.recovered,
       excessiveReserves:rightAi.excessiveReserves-leftAi.excessiveReserves}}:{})}};
 });
 return {inputs,sameParameters:left.parameterRevision===right.parameterRevision,seasons};
}

const args=process.argv.slice(2);
try{
 if(args[0]==='--economy'&&args.length>1){
   const seeds=args.slice(1).map(Number);
   if(seeds.some((seed,index)=>!/^\d+$/.test(args[index+1])||!Number.isInteger(seed)||seed>0xffffffff))throw Error('Informe seeds uint32.');
   console.log(JSON.stringify(simulateAiEconomy(seeds),null,2));
 }else if(args[0]==='--compare'&&args.length===3){
   const files=args.slice(1).map(path=>JSON.parse(readFileSync(path,'utf8')) as Report);
   console.log(JSON.stringify(compare(files[0],files[1]),null,2));
 }else if(args.length===0||args.includes('--help')){
   console.log('npm run lab -- <MOBA|CS2> <1|5|10|25|50|100> <seed uint32> [relatorio.json]\nnpm run lab -- --compare esquerda.json direita.json\nnpm run lab -- --economy <seed uint32> [outras seeds]');
 }else{
   const [sport,count,seedText,path]=args;
   const mode=sport==='CS2'?'FPS':sport, seasons=Number(count),seed=Number(seedText);
   if(!['MOBA','FPS'].includes(mode)||!allowed.includes(seasons)||!/^\d+$/.test(seedText??'')||!Number.isSafeInteger(seed)||seed>0xffffffff||args.length>4)
     throw Error('Cenário inválido. Use --help para ver os argumentos.');
   const configuration:Config={mode:mode as Mode,seasons,seed,country:'BR',difficulty:'Fácil'};
   const parameters={marketLimits,marketTuning,maximumTrainingEfficiency,thresholds,managementPolicy:mode==='MOBA'?'laboratório-4':'laboratório-3'};
   const worldFile=readFileSync('public/data/real_teams_2026.json'),playersFile=readFileSync('public/data/players-v1.json');
   const revision=createHash('sha256').update(JSON.stringify(parameters)).update(worldFile).update(playersFile);
   for(const file of readdirSync('src/game-core').filter(name=>name.endsWith('.ts')).sort())revision.update(file).update(readFileSync('src/game-core/'+file));
   revision.update(readFileSync('src/persistence/worker.ts'));
   const extra={parameters,catalogHash:createHash('sha256').update(worldFile).update(playersFile).digest('hex')};
   const report:Report={configuration,gameVersion,parameterRevision:revision.digest('hex'),status:'running',seasonsExecuted:0,results:[],timing:[],errors:[]};
   if(path&&existsSync(path))throw Error('Já existe um arquivo nesse caminho. Escolha outro nome para o relatório.');
   await simulate(configuration,report,JSON.parse(worldFile.toString()),JSON.parse(playersFile.toString()));
   const json=JSON.stringify({...report,...extra},null,2);
   if(path){writeFileSync(path,json+'\n',{flag:'wx'});console.error(`Relatório salvo em ${path}`);}else console.log(json);
   if(report.status==='failed'){console.error(report.errors.at(-1)?.message);process.exitCode=1;}
   if(report.status==='cancelled')process.exitCode=130;
   if(process.stdin.isTTY){
     // Windows consoles can keep their input handle open after readline closes.
     await new Promise<void>(resolve=>process.stdout.write('',()=>resolve()));
     process.exit(process.exitCode??0);
   }
 }
}catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
