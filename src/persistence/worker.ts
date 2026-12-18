import {divisionEntry,summarizeSeason,type Legacy} from '../game-core/legacy';
import {defaultPhilosophy} from '../game-core/philosophy';
import {academyCup,academyCupSchema} from '../game-core/academy-cup';
import {learnMatch,practiceMeta} from '../game-core/competitive-meta';
import {betweenPatches,metaSchema,patchAt,rulesFor,type Rulebook,type Release} from '../game-core/patches';
import {checkInvitation,scrimPool,type ScrimBlock,type Invitation} from '../game-core/scrims';
import {archivePageSize,officialMatchArchive} from '../game-core/match-archive';
import {saveActions} from '../game-core/save-status';
import {nextAnniversary} from '../game-core/calendar';
import {marketTargetsSchema,marketUsage} from '../game-core/market-overview';
import {observeRanked,talentSchema} from '../game-core/talent-development';
import {academyEvaluationSchema,athleteSnapshot,tryoutAvailable,tryoutDurations} from '../game-core/academy-evaluation';
import {activityNames,trainingWeekSchema,validateWeekSlots,type TrainingSlot} from '../game-core/training-week';
import {resetSoloPoints,soloQueueSchema,soloSeasonDays,soloStandings,weeklyClimbers,type WeeklyRankings} from '../game-core/solo-queue';
import {loanSchema,loanPeriods,activeLoans,loanPlayers,loanContracts,type Loan} from '../game-core/loans';
import {eligibleMobaLineup,isMobaImport,leagueMobaRegion,mobaImports,regionalPolicies} from '../game-core/moba-eligibility';
import {approachSchema,competitiveEvidence,marketApproaches,marketInterest,marketLimits,marketManagement,resaleCooldown,rivalAskingPrice,type Approach} from '../game-core/market-interest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import {schema,careerInput,deleteCareer,validateSaveName,saveVersionSchema,type Career} from '../game-core/career';
import {careerCreationVersion} from '../version';
import {contractSchema,updateStarter,terms,type Contract,type Player} from '../game-core/recruitment';
import {contractFixtures,contractParticipation,expectationDelta,expiryLevel,renewalBaseline,renewalGrounds,type SquadRole} from '../game-core/contract-expectations';
import {sportingDeadlines,type Commitment} from '../game-core/smart-advance';
import {sponsorDeadline} from '../game-core/career-agenda';
import {advanceCareerDay,calendarVersion,migrateCalendar,salaryDue} from '../game-core/calendar';
import {cashProjection,paymentPeriods,realizedCash,type ScheduledCash} from '../game-core/finance-projection';
import {countryRegions} from '../game-core/countries';
import {defaultTravelPolicy,isTripScheduled,operationsSchema,recordTravel,travelBudgetRemaining,travelOptions,validateTravelPolicy,type TravelPolicy,type TravelRecord} from '../game-core/operations';
import {equipmentCatalog,equipmentCategories,setupTraining,sponsorCashOnlyValue,type EquipmentAssignment} from '../game-core/equipment';
import {defaultIdentity,phaseOneSchema,validateIdentity} from '../game-core/identity';
import {validateUniform,uniformVariants,type Uniforms} from '../game-core/uniform';
import {expiredRecoveryPoints,recoveryBudget,recoveryLimits} from '../game-core/recovery';
import {assertBackupFile,copyCareerTables,maxBackupBytes,readGodotCareer,readGodotRoster,restoreWebBackup,validateWebBackup} from '../game-core/backup';
import {gameVersion} from '../version';
import {indexCompetitionSearch,normalizeSearch,searchSavedCareer} from '../game-core/career-search';
import {inspectCareer} from '../game-core/career-diagnostics';
import {moraleEvidenceDays,recentMoraleEvidence} from '../game-core/player-morale';
import {overall,roles,type Mode} from '../game-core/attributes';
import {startingEntry} from '../game-core/entry';
import type {WorldCatalog} from '../game-core/world';
import {addRankedProspects,addWorldTraits,generateWorld,generationVersion} from '../game-core/generation';
import {publicTraits} from '../game-core/traits';
import {publicPerkInfluences,withPersonalObjective} from '../game-core/player-identity';
import {trainingEfficiency} from '../game-core/training';
import {developPlayer,playerCondition} from '../game-core/development';
import {observeOverall} from '../game-core/player-analysis';
import {applyFavorite,favoriteData,lineupIssues,favoriteIds,favoriteLineupSchema,favoriteName,validateFavoritePlayers} from '../game-core/lineup-favorites';
import {competitionMilestones,participated,rosterEventNames,type PlayerMilestone} from '../game-core/player-milestones';
import {applyAdaptation,renewWorld,seasonBoundaries} from '../game-core/renewal';
import {applyPerkEvent} from '../game-core/perk-events';
import {confirmOffer,migrateNegotiationBonus,negotiationSchema,submitOffer} from '../game-core/negotiation';
import {departPlayer,maintainRosters,renewContract,saleOptions,sellerAskingPrice} from '../game-core/market';
import {assignAcademy,setTrainingFocus} from '../game-core/academy';
import type {PlayerTraining,TrainingPlan} from '../game-core/training';
import {matchSchema,prepareMatch,completeMatch} from '../game-core/match-store';
import {careerLineup,rivalLineup,matchStrength,applyMatchConditions,simulateMatch,type MatchResult,type MatchSide} from '../game-core/matches';
import {defaultCompetitionConfig,enrollOptionalEvent,generateSeason,hashSeed,simulateSeries,isScheduledFixture,optionalEventDays,planCompetitionAdvance,playCompetitionFixture,validateCompetitionConfig,type Competition,type Participant,type Season} from '../game-core/competitions';
import {competitionSchema,latestSeason,nextSeasonStart,storeNewSeason,persistSeason} from '../game-core/competition-store';
import {buildCompetitionRankings} from '../game-core/competition-rankings';
import {checkCompetitionStarters,competitionLineup,lockCompetitionRosters,rivalCompetitionLineup,registrationWindows} from '../game-core/competition-registration';
import {commercialRecognition,initializeFinance,refreshSponsorOffers,acceptSponsor,rejectSponsor,paySponsors,upgradeFacility,facilityEfficiency,recordCash,type FacilityLevels} from '../game-core/finance';
import {syncAiAccounts,payAiSalaries,aiCommercialProfiles,aiCanBuy,aiPurchase,aiHire,aiReceiveTransfer,aiReleasePayroll} from '../game-core/ai-finance';
import {managementSchema,managementPlans,planManagement,reviewManagement,managementCandidateScore} from '../game-core/ai-management';
import {latestFanGoal,newsSchema,synchronizeNews,listNews,relatedNews,dailyActivity,processMoodEvent,recordDevelopmentNews,recordFanExpectation,recordNews,type NewsItem} from '../game-core/news';
import {delegatedInterviewAnswer,digestStories,interviewAnswers,interviewCandidates,type InterviewTone} from '../game-core/news-communications';
import {recordedRivalries} from '../game-core/news-stories';
import {dynamicWorldSchema,extendCatalog,planWorldClub,popularityAdjustment,popularityRules,updatePopularity,type DynamicWorld} from '../game-core/dynamic-world';
import {migrateZeroSigningBonus} from '../game-core/contract-migration';

import {reviewTime,reviewAmbition,recordSeries} from '../game-core/career-motivation';
import {isMode} from '../game-core/modalities';
import {talentMove} from '../game-core/talent-development';
import {closestPartners,recordPartnerships,rosterLinks} from '../game-core/familiarity';
const webVersion=11;
function publicPlayer({ceiling:_,temperament:__,perkEvents:___,moraleLog:____,perkInfluences,...player}:Player,discovered:boolean){
 const perks=publicTraits(player.perks??[],discovered);
 return {...player,perks,playingTime:discovered?player.playingTime:undefined,perkInfluences:publicPerkInfluences(perkInfluences,perks),
   perkHistory:discovered?player.perkHistory:player.perkHistory?.filter(event=>perks.some(perk=>perk.id===event.id))};
}
const careerQuery=`SELECT careers.*, w.config, p.philosophy,
 (SELECT json_group_array(company) FROM web_sponsors WHERE career_id=careers.id AND state='accepted' AND careers.day BETWEEN accepted_day AND accepted_day+duration-1) AS activeBrands, (SELECT config FROM web_uniforms u WHERE u.career_id=careers.id AND u.variant='home') AS uniformHome,
 (SELECT config FROM web_uniforms u WHERE u.career_id=careers.id AND u.variant='away') AS uniformAway, COALESCE(s.name,'') AS saveName, v.created_version AS createdVersion, m.last_version AS lastGameVersion, m.founded_day AS foundedDay,
 e.league_id AS entryLeague,e.kind AS entryKind,e.displaced_team_id AS displacedTeam,
 EXISTS(SELECT 1 FROM web_godot_source g WHERE g.career_id=careers.id) AS hasGodotSource,
 MIN(100,40+COALESCE((SELECT SUM(reputation) FROM web_competition_awards a WHERE a.career_id=careers.id AND a.organization='career'),0)) AS reputation
 FROM careers LEFT JOIN web_identity w ON w.career_id=careers.id
 LEFT JOIN web_save_names s ON s.career_id=careers.id LEFT JOIN web_career_entry e ON e.career_id=careers.id
 LEFT JOIN web_career_philosophy p ON p.career_id=careers.id
 LEFT JOIN web_save_metadata m ON m.career_id=careers.id LEFT JOIN web_save_versions v ON v.career_id=careers.id`;
function hydrate(row:Record<string,unknown>|undefined){
 if(!row)return undefined;
 const {config,entryLeague,entryKind,displacedTeam,uniformHome,uniformAway,activeBrands,...data}=row;
 const career=data as Career&{uniforms?:Uniforms};
 career.philosophy??=defaultPhilosophy;
 for(const [variant,value] of [['home',uniformHome],['away',uniformAway]] as const)if(typeof value==='string'){
   try{
     const shirt=validateUniform(JSON.parse(value));
     if(shirt.sponsor&&!JSON.parse(String(activeBrands)).includes(shirt.sponsor))shirt.sponsor='';
     (career.uniforms??={})[variant]=shirt;
   }catch{}
 }
 if(typeof entryLeague==='string'&&(entryKind==='career_slot'||entryKind==='open_circuit')){
   career.entry={leagueId:entryLeague,kind:entryKind,displacedTeamId:typeof displacedTeam==='string'?displacedTeam:null};
 }
 if(typeof config==='string'){
   try{career.identity=validateIdentity(JSON.parse(config));}
   catch{career.identity={...defaultIdentity,primary:career.color,symbol:career.symbol};}
 }
 return career;
}
let playerCatalog:Promise<Player[]> | undefined;
let worldCatalog:Promise<WorldCatalog>|undefined;
function loadWorld(){
 return worldCatalog??=fetch('/data/real_teams_2026.json').then(response=>{
   if(!response.ok)throw Error('Catálogo competitivo indisponível.');
   return response.json() as Promise<WorldCatalog>;
 }).catch(error=>{worldCatalog=undefined;throw error;});
}
function loadPlayers() {
 return playerCatalog ??= fetch('/data/players-v1.json').then(response=>{
  if(!response.ok)throw Error('Catálogo de jogadores indisponível.');
  return response.json() as Promise<Player[]>;
 }).catch(error=>{playerCatalog=undefined;throw error;});
}
function persistenceMessage(error:unknown){
 const message=error instanceof Error?error.message:String(error);
 const name=(error as {name?:string})?.name;
 return name==='QuotaExceededError'||/SQLITE_FULL|database or disk is full|quota exceeded/i.test(message)
   ?'Espaço insuficiente no armazenamento local. A operação foi interrompida.'
   :message;
}

// An empty array is still a bind operation in SQLite WASM.
function bindings<T>(values:T){return Array.isArray(values)&&values.length===0?undefined:values;}
const initialized=(async()=>{
 self.postMessage({diagnostic:'Carregando SQLite…'});
 const sqlite=await sqlite3InitModule();
 self.postMessage({diagnostic:'Abrindo armazenamento persistente…'});
 const pool=await sqlite.installOpfsSAHPoolVfs({directory:'/uem-web',initialCapacity:6});
 const db=new pool.OpfsSAHPoolDb('/careers.sqlite');
 const transferPath='/backup-transfer.sqlite',copyPath='/backup-export.sqlite';
 const each=(source:typeof db,sql:string,bind:Parameters<typeof source.selectObjects>[1],visit:(row:Record<string,unknown>)=>void)=>{
   source.exec({sql,bind:bindings(bind),rowMode:'object',callback:visit});
 };
 const byteStream=(bytes:Uint8Array)=>{
   let offset=0;
   return new ReadableStream<Uint8Array<ArrayBuffer>>({pull(controller){
     if(offset>=bytes.byteLength){controller.close();return;}
     const end=Math.min(offset+64*1024,bytes.byteLength);
     controller.enqueue(bytes.subarray(offset,end) as Uint8Array<ArrayBuffer>);
     offset=end;
   }});
 };
 const openBackup=async(file:Blob|Uint8Array,allowCompressed=true)=>{
   const header=file instanceof Blob?new Uint8Array(await file.slice(0,100).arrayBuffer()):file.subarray(0,100);
   const gzip=header[0]===31&&header[1]===139;
   if(gzip&&!allowCompressed)throw Error('Selecione o arquivo SQLite original do Godot.');
   if(!gzip)assertBackupFile(header);
   const raw=file instanceof Blob?file.stream():byteStream(file);
   const stream=gzip?raw.pipeThrough(new DecompressionStream('gzip')):raw;
   const reader=stream.getReader();
   pool.unlink(transferPath);
   try{
     let first=true;
     await pool.importDb(transferPath,async()=>{
       const chunk=await reader.read();
       if(chunk.done){if(first)assertBackupFile(new Uint8Array());return;}
       if(first){
         first=false;
         if(chunk.value.byteLength>=100){assertBackupFile(chunk.value);return chunk.value;}
         const prefix=new Uint8Array(100);
         let length=chunk.value.byteLength;
         prefix.set(chunk.value);
         while(length<100){
           const next=await reader.read();
           if(next.done){assertBackupFile(prefix.subarray(0,length));return;}
           const needed=Math.min(100-length,next.value.byteLength);
           prefix.set(next.value.subarray(0,needed),length);
           length+=needed;
           if(length===100){
             assertBackupFile(prefix);
             const combined=new Uint8Array(100+next.value.byteLength-needed);
             combined.set(prefix);
             combined.set(next.value.subarray(needed),100);
             return combined;
           }
         }
       }
       return chunk.value;
     });
     const source=new pool.OpfsSAHPoolDb(transferPath);
     try{source.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');return source;}
     catch(error){source.close();throw error;}
   }catch(error){pool.unlink(transferPath);throw error;}
   finally{await reader.cancel().catch(()=>{});}
 };
 const closeBackup=(source:typeof db)=>{source.close();pool.unlink(transferPath);};
 const exportCareer=async(careerId:string)=>{
   if(!db.selectValue('SELECT 1 FROM careers WHERE id=?',[careerId]))throw Error('Carreira não encontrada.');
   pool.unlink(copyPath);
   try{
     db.exec({sql:'ATTACH DATABASE ? AS career_copy',bind:[copyPath]});
     try{copyCareerTables((sql,bind)=>db.selectObjects(sql,bindings(bind)),(sql,bind)=>db.exec({sql,bind:bindings(bind)}),careerId,Number(db.selectValue('PRAGMA user_version')));}
     finally{db.exec('DETACH DATABASE career_copy');}
     return await pool.exportFile(copyPath);
   }finally{pool.unlink(copyPath);}
 };
 let recovery:typeof db|undefined;
 const recoveryDb=()=>{
   if(recovery)return recovery;
   const store=new pool.OpfsSAHPoolDb('/recovery.sqlite');
   try{
     store.exec(`PRAGMA auto_vacuum=FULL;
       CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,career_id TEXT NOT NULL,name TEXT NOT NULL,
       day INTEGER,created TEXT NOT NULL,version TEXT NOT NULL,schema_version INTEGER NOT NULL,
       reason TEXT NOT NULL,data BLOB NOT NULL);`);
     return recovery=store;
   }catch(error){store.close();throw error;}
 };
 const savePoint=async(careerId:string,reason:'season'|'migration'|'manual')=>{
   const original=careerId?await exportCareer(careerId):await pool.exportFile('/careers.sqlite');
   const source=await openBackup(original);
   let validated:ReturnType<typeof validateWebBackup>;
   try{validated=validateWebBackup((sql,bind)=>source.selectObjects(sql,bindings(bind)),(sql,bind,visit)=>each(source,sql,bind,visit));}
   finally{closeBackup(source);}
   const bytes=new Uint8Array(await new Response(byteStream(original).pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
   if(bytes.byteLength>recoveryBudget)throw Error('Esta cópia compactada excede os '+recoveryLimits.storageMiB+' MiB reservados aos pontos locais. Exporte a carreira para um arquivo externo.');
   const career=validated.careers.find(row=>row.id===careerId);
   if(careerId&&!career)throw Error('Carreira não encontrada.');
   const store=recoveryDb();
   store.transaction(()=>{
     const retained=store.selectObjects('SELECT id,career_id,length(data) bytes FROM snapshots ORDER BY created DESC,rowid DESC');
     const expired=expiredRecoveryPoints(retained,careerId,bytes.byteLength);
     for(const id of expired)store.exec({sql:'DELETE FROM snapshots WHERE id=?',bind:[id]});
     store.exec({sql:'INSERT INTO snapshots VALUES(?,?,?,?,?,?,?,?,?)',bind:[crypto.randomUUID(),careerId,String(career?.name??'Todas as carreiras'),
       Number(career?.day??0),new Date().toISOString(),gameVersion,validated.version,reason,bytes]});
   });
 };
 db.exec('PRAGMA foreign_keys=ON');
 const version=Number(db.selectValue('PRAGMA user_version'));
 if(version>webVersion)throw Error('Save de uma versão mais recente.');
 const legacyContracts=/CHECK\s*\(\s*bonus\s*>\s*0\s*\)/i.test(String(db.selectValue("SELECT sql FROM sqlite_schema WHERE name='web_contracts'")));
 const legacyOffers=/CHECK\s*\(\s*bonus\s*>\s*0\s*\)/i.test(String(db.selectValue("SELECT sql FROM sqlite_schema WHERE name='web_negotiations'")));
 const needsMigration=version<webVersion||legacyContracts||legacyOffers;
 let recoveryWarning='';
 if(version>0&&needsMigration&&db.selectValue('SELECT 1 FROM careers LIMIT 1')){
   try{await savePoint('','migration');}catch(error){recoveryWarning=persistenceMessage(error);}
 }
 if(version===0)db.exec(schema);
 if(version<calendarVersion){
   db.exec(contractSchema);
   migrateCalendar(sql=>{db.exec(sql);},1);
 }
 if(version>=calendarVersion&&legacyContracts){
   migrateZeroSigningBonus(sql=>{db.exec(sql);});
 }
 db.transaction(()=>{
   db.exec(contractSchema+phaseOneSchema+negotiationSchema+matchSchema+competitionSchema+newsSchema+dynamicWorldSchema+saveVersionSchema+favoriteLineupSchema+approachSchema+marketTargetsSchema+loanSchema+talentSchema+soloQueueSchema+academyEvaluationSchema+trainingWeekSchema+metaSchema+academyCupSchema+operationsSchema+managementSchema);
   if(legacyOffers)db.exec(migrateNegotiationBonus);
   for(const row of db.selectObjects('SELECT id FROM careers'))initializeFinance((sql,bind)=>{db.exec({sql,bind:bindings(bind)});},(sql,bind)=>db.selectObject(sql,bindings(bind)),(sql,bind)=>db.selectObjects(sql,bindings(bind)),String(row.id));
   if(needsMigration){
     if(db.selectValue('PRAGMA quick_check(1)')!=='ok'||db.selectObjects('PRAGMA foreign_key_check').length)throw Error('A migração não passou na verificação de integridade.');
     db.exec('PRAGMA user_version='+webVersion);
   }
 });
 self.postMessage({diagnostic:'Banco conectado'});return {db,pool,openBackup,closeBackup,each,exportCareer,recoveryDb,savePoint,getRecoveryWarning:()=>recoveryWarning,
   warnRecovery:(warning:string)=>{recoveryWarning=warning;}};
})();
// Serialize entire requests, including catalog awaits, so each operation reads
// the world committed by the previous one before it mutates a roster.
let requests=Promise.resolve();
const newsChanges=new Set(['create','import','restore-point','delete','world-players','identity','advance','play-competition','start-season',
 'facility-upgrade','confirm-offer','depart-player','renew-contract','start-tryout','create-loan']);
let newsHistory:ReturnType<typeof synchronizeNews>|undefined;
let editorialContext:{careerId:string;day:number;players:Pick<Player,'id'|'mode'>[]}|undefined;
const competitionSearchChanges=new Set(['advance','play-competition','start-season','enroll-competition','import','restore-point','delete']);
let competitionSearch:{careerId:string;editions:ReturnType<typeof indexCompetitionSearch>}|undefined;
self.onmessage=(event)=>{requests=requests.then(()=>handleRequest(event));};
async function handleRequest(event:MessageEvent){
 const {id,action,input}=event.data;
 try{const {db,pool,openBackup,closeBackup,each,exportCareer,recoveryDb,savePoint,getRecoveryWarning,warnRecovery}=await initialized;let result:unknown;
 // Requests are serialized. Mark the writer only after a successful change to this career.
 const owner=typeof input==='string'?input:input?.careerId;
 const trackWriter=typeof owner==='string'&&saveActions.has(action)&&!['create-point','delete','restore-point','import'].includes(action)
   &&db.selectValue('SELECT 1 FROM careers c WHERE id=? AND NOT EXISTS(SELECT 1 FROM web_save_metadata m WHERE m.career_id=c.id AND m.last_version=?)',[owner,gameVersion]);
 let seasonBackup=false;
 if(trackWriter)db.exec('SAVEPOINT career_write');
 try{
 const atomic=(fn:()=>void)=>trackWriter?db.savepoint(fn):db.transaction(fn);
 const initialChanges=trackWriter?db.selectValue('SELECT total_changes()'):0;
 const list=()=>db.selectObjects(careerQuery+' ORDER BY created DESC').map(hydrate);
 const get=(careerId:string)=>hydrate(db.selectObject(careerQuery+' WHERE careers.id=?',[careerId]));
 const savedPlayers=(careerId:string)=>db.selectValue('SELECT players FROM web_career_world WHERE career_id=?',[careerId]);
 // Core transactions can retry when the calendar discovers another fixture.
 const run=(sql:string,bind:(string|number)[])=>{
   if(trackWriter){
     if(sql==='BEGIN IMMEDIATE')sql='SAVEPOINT core_step';
     else if(sql==='COMMIT')sql='RELEASE core_step';
     else if(sql==='ROLLBACK'){db.exec('ROLLBACK TO core_step');sql='RELEASE core_step';}
   }
   db.exec({sql,bind:bindings(bind)});
 };
 const read=(sql:string,bind:(string|number)[])=>db.selectObject(sql,bindings(bind));
 const all=(sql:string,bind:(string|number)[])=>db.selectObjects(sql,bindings(bind));
 const activeBids=(id:string,day:number)=>all(`SELECT n.player_id,CASE WHEN d.reply_day>? THEN d.reply_day END AS waiting
   FROM web_negotiations n LEFT JOIN web_offer_delivery d ON n.id=d.negotiation_id
   WHERE n.career_id=? AND n.expires_day>=? AND (n.state IN ('accepted','counter') OR (n.state='rejected' AND d.reply_day>?))`,[day,id,day,day]);
 const worldSeed=(id:string)=>Number(read('SELECT seed FROM web_career_world WHERE career_id=?',[id])?.seed??0);
 const remember=(id:string,patch:Release)=>run('INSERT OR IGNORE INTO web_meta_releases VALUES(?,?,?,?)',
   [id,patch.mode,patch.day,JSON.stringify(rulesFor(patch))]);
 const rulesOn=(id:string,mode:Mode,day:number):Rulebook=>{
   const row=read('SELECT data FROM web_meta_releases WHERE career_id=? AND mode=? AND day<=? ORDER BY day DESC LIMIT 1',[id,mode,day]);
   const patch=patchAt(mode,day,worldSeed(id));
   if(row){
     const stored=JSON.parse(String(row.data)) as Rulebook;
     if(stored.patch.day>=patch.day)return stored;
   }
   return rulesFor(patch);
 };
 const lockMeta=(id:string,event:Competition)=>event.rules??=rulesOn(id,event.mode,event.startDay||1);
 const actionableOffers=(id:string,day:number)=>all(`SELECT n.id,n.player_id,n.expires_day,n.state FROM web_negotiations n
   LEFT JOIN web_offer_delivery d ON d.negotiation_id=n.id
   WHERE n.career_id=? AND n.expires_day>=? AND n.state IN ('accepted','counter') AND COALESCE(d.reply_day,0)<=?
   ORDER BY n.expires_day,n.id`,[id,day,day]);
 const dynamicWorld=(careerId:string):DynamicWorld=>{
   const row=read('SELECT data FROM web_dynamic_world WHERE career_id=?',[careerId]);
   return row?JSON.parse(String(row.data)):{clubs:[],popularity:[]};
 };
 const careerCatalog=async(careerId:string)=>extendCatalog(await loadWorld(),dynamicWorld(careerId).clubs);
 const travelPolicy=(career:Career):TravelPolicy=>{
   const data=read('SELECT data FROM web_travel_policy WHERE career_id=?',[career.id])?.data;
   return typeof data==='string'?validateTravelPolicy(JSON.parse(data),career.mode):defaultTravelPolicy(career.mode);
 };
 const travelRecords=(careerId:string):TravelRecord[]=>all('SELECT booked_day,automatic,applied,data FROM web_travel_bookings WHERE career_id=? ORDER BY booked_day DESC,fixture_id',[careerId])
   .map(row=>({...JSON.parse(String(row.data)),bookedDay:Number(row.booked_day),automatic:Boolean(row.automatic),applied:Boolean(row.applied)}));
 const logisticsReady=(id:string)=>Boolean(read("SELECT 1 FROM web_facilities WHERE career_id=? AND kind='training' AND level>=1",[id]));
 const ownedIds=(careerId:string)=>new Set([
   ...db.selectObjects('SELECT player_id FROM web_current_contracts WHERE career_id=?',[careerId]),
   ...db.selectObjects('SELECT player_id FROM web_imported_players p WHERE career_id=? AND member=1 AND NOT EXISTS(SELECT 1 FROM web_contracts c WHERE c.career_id=p.career_id AND c.player_id=p.player_id)',[careerId]),
 ].map(row=>Number(row.player_id)));
 const contractsFor=(careerId:string)=>all(`SELECT c.player_id,c.salary,c.bonus,c.start_day,c.end_day,c.starter,COALESCE(t.academy,0) academy,e.squad_role
   FROM web_current_contracts c LEFT JOIN web_player_training t ON t.career_id=c.career_id AND t.player_id=c.player_id
   LEFT JOIN web_contract_expectations e ON e.career_id=c.career_id AND e.player_id=c.player_id AND e.start_day=c.start_day WHERE c.career_id=?
   UNION ALL SELECT p.player_id,0,0,0,0,p.starter,COALESCE(t.academy,0),NULL FROM web_imported_players p
   LEFT JOIN web_player_training t ON t.career_id=p.career_id AND t.player_id=p.player_id
   WHERE p.career_id=? AND p.member=1 AND NOT EXISTS(SELECT 1 FROM web_contracts c WHERE c.career_id=p.career_id AND c.player_id=p.player_id)
   ORDER BY starter DESC`,[careerId,careerId]) as unknown as Contract[];
 const importRegionFor=(id:string,season=latestSeason(read,id))=>{
   const career=get(id);
   if(career?.mode!=='MOBA')return null;
   return season?.editions.find(edition=>edition.importRegion&&edition.participants.some(team=>team.id==='career'))?.importRegion??
     (career.entry?leagueMobaRegion(career.entry.leagueId):null);
 };
 const loansFor=(id:string)=>all('SELECT player_id,origin,destination,club,start_day,end_day,starter FROM web_loans WHERE career_id=? ORDER BY start_day DESC,player_id',[id]) as unknown as Loan[];
 const registrationIds=(id:string,day:number,loans:Loan[],pool:Player[],mode:Mode)=>{
   const active=activeLoans(loans,day);
   const outgoing=new Set(active.filter(loan=>loan.origin==='career').map(loan=>loan.player_id));
   const rows=all(`SELECT c.player_id FROM web_contracts c WHERE c.career_id=? AND c.start_day<=? AND c.end_day>=?
     AND NOT EXISTS(SELECT 1 FROM web_contract_closures x WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day AND x.day<=?)
     UNION SELECT p.player_id FROM web_imported_players p WHERE p.career_id=? AND p.member=1 AND NOT EXISTS(SELECT 1 FROM web_contracts c WHERE c.career_id=p.career_id AND c.player_id=p.player_id)`,
     [id,day,day,day,id]);
   const academy=new Set(all('SELECT player_id FROM web_player_training WHERE career_id=? AND academy=1',[id]).map(row=>Number(row.player_id)));
   const players=rows.map(row=>Number(row.player_id)).filter(player=>!outgoing.has(player)&&!academy.has(player));
   const ids=new Set([...players,...active.filter(loan=>loan.destination==='career').map(loan=>loan.player_id)]);
   return pool.filter(player=>player.mode===mode&&ids.has(player.id)).map(player=>player.id).sort((a,b)=>a-b);
 };
 const trainingRows=(id:string)=>all(`SELECT t.player_id,t.academy,COALESCE(o.focus,t.focus) focus,t.changed_day FROM web_player_training t
   LEFT JOIN web_training_focus_overrides o ON o.career_id=t.career_id AND o.player_id=t.player_id WHERE t.career_id=? ORDER BY t.player_id`,[id]);
 const watched=(id:string)=>all('SELECT player_id FROM web_ranked_watch WHERE career_id=? AND active=1 ORDER BY player_id',[id]).map(row=>Number(row.player_id));
 const rankedHistoryQuery=`SELECT h.player_id,h.day,h.position,h.points,s.start_day AS season FROM web_ranked_history h LEFT JOIN web_solo_seasons s ON s.career_id=h.career_id AND h.day BETWEEN s.start_day AND s.end_day WHERE h.career_id=?`;
 const rankedWatch=(id:string)=>({ids:watched(id),history:all(rankedHistoryQuery+' ORDER BY h.day,h.player_id',[id])});
 const recordAcademy=(id:string,day:number,players:Player[],academy:ReadonlySet<number>)=>{
   if(!academy.size)return;
   const plans=new Map(trainingRows(id).map(row=>[Number(row.player_id),row.focus]));
   for(const player of players)if(academy.has(player.id))run('INSERT OR IGNORE INTO web_academy_snapshots VALUES(?,?,?,?)',
     [id,player.id,day,JSON.stringify({...athleteSnapshot(player),focus:plans.get(player.id)??'balanced'})]);
 };
 const recordRanked=(id:string,players:Player[],ids:ReadonlySet<number>,day:number)=>{
   for(const row of observeRanked(players,ids,day))run('INSERT OR IGNORE INTO web_ranked_history VALUES(?,?,?,?,?)',[id,row.player_id,day,row.position,row.points]);
 };
 const readPlayers=async(careerId:string)=>{
   const stored=savedPlayers(careerId);
   const world=typeof stored==='string'?JSON.parse(stored) as Player[]:await loadPlayers();
   const imported=db.selectObjects('SELECT data FROM web_imported_players WHERE career_id=?',[careerId]).map(row=>JSON.parse(String(row.data)) as Player);
   return [...world,...imported];
 };
 const marketPlayers=async(careerId:string)=>{
   const players=await readPlayers(careerId);
   if(!read('SELECT 1 FROM web_ai_finances WHERE career_id=? LIMIT 1',[careerId])){
     const catalog=await careerCatalog(careerId);atomic(()=>syncAiAccounts(run,read,all,careerId,players,catalog.organizations.map(org=>org.id),Number(get(careerId)?.day)));
   }
   return players;
 };
 const aiHiring=(careerId:string,day:number)=>(organization:string,player:Player,outgoing?:Player)=>{
   if(player.journey&&(read("SELECT 1 FROM web_tryouts WHERE career_id=? AND player_id=? AND state='active' AND end_day>=?",[careerId,player.id,day])||
     read("SELECT 1 FROM web_negotiations WHERE career_id=? AND player_id=? AND state IN ('accepted','counter') AND expires_day>=?",[careerId,player.id,day])))return false;
   return aiHire(run,read,careerId,organization,player,day,outgoing);
 };
 const aiPriority=(careerId:string)=>managementCandidateScore(managementPlans(all,careerId));
 const writeMarketPlayers=(careerId:string,players:Player[],day=get(careerId)?.day??1)=>{
   if(!read("SELECT 1 FROM web_career_world WHERE career_id=? AND typeof(players)='text'",[careerId]))throw Error('Carregue o mundo da carreira antes de negociar.');
   const world:Player[]=[],imported:Player[]=[];
   for(const player of players)(player.id>=0?world:imported).push(withPersonalObjective(player,day));
   run('UPDATE web_career_world SET players=? WHERE career_id=?',[JSON.stringify(world),careerId]);
   for(const player of imported)run('UPDATE web_imported_players SET data=? WHERE career_id=? AND player_id=?',[JSON.stringify(player),careerId,player.id]);
 };
 const approaches=(careerId:string,day:number,playerId?:number)=>{
   const rows=all('SELECT data FROM web_ai_approaches WHERE career_id=? AND day>=?'+(playerId===undefined?'':' AND player_id=?')+' ORDER BY day DESC,buyer',
     playerId===undefined?[careerId,day-resaleCooldown]:[careerId,day-marketLimits.refused,playerId]);
   return rows.map(row=>JSON.parse(String(row.data)) as Approach);
 };
 const setApproach=(careerId:string,offer:Approach,state:Approach['state'])=>{
   run('UPDATE web_ai_approaches SET data=? WHERE career_id=? AND day=? AND buyer=? AND player_id=?',
     [JSON.stringify({...offer,state}),careerId,offer.day,offer.organization,offer.playerId]);
 };
 const offersFor=(id:string,day:number,player:Player,catalog:WorldCatalog,players:Player[],requested=true)=>{
   const history=approaches(id,day,player.id);
   const open=history.filter(offer=>offer.seller==='career'&&offer.state==='open'&&offer.expires>=day);
   if(!requested||open.length)return open;
   if(read("SELECT 1 FROM web_negotiations WHERE career_id=? AND player_id=? AND expires_day>=? AND state IN ('accepted','counter')",[id,player.id,day]))return [];

   const evidence=competitiveEvidence(latestSeason(read,id),day).get(player.id);
   const quotes=saleOptions(player,catalog,players,(org,fee)=>aiCanBuy(read,id,org,player,fee));
   const buyers=new Set<string>();
   return quotes.filter(quote=>{
     const org=catalog.organizations.find(org=>org.id===quote.organization)!;
     const team=catalog.teams.find(team=>team.id===quote.team)!;
     const rival=players.filter(p=>p.id!==player.id&&p.team===team.id&&p.role===player.role&&p.status!=='retired');
     const incumbent=rival.length?Math.max(...rival.map(p=>p.overall))-3:undefined;
     if(buyers.has(org.id)||!marketInterest(player,{reputation:org.reputation,academy:team.academy},incumbent,day,evidence,true)||
       history.some(row=>row.organization===org.id&&row.state==='declined'&&day-row.day<marketLimits.refused))return false;
     buyers.add(org.id);return true;
   }).slice(0,marketLimits.athlete);
 };
 const matchContext=async(careerId:string,opponentId:string,selected?:number[],at?:number,loadRoster=marketPlayers)=>{
   const current=get(careerId);
   if(!current)throw Error('Carreira não encontrada.');
   const catalog=await careerCatalog(careerId),players=await loadRoster(careerId);
   const team=catalog.teams.find(team=>team.id===opponentId);
   const org=catalog.organizations.find(org=>org.id===team?.organization);
   if(!team||!org||catalog.leagues.find(league=>league.id===team.league)?.discipline!==current.mode)throw Error('Equipe adversária ou modalidade incompatível.');
   const day=at??current.day,loans=loansFor(careerId),sport=loanPlayers(players,loans,day);
   const contracts=loanContracts(sport,contractsFor(careerId).filter(row=>!row.loan&&(!row.end_day||row.end_day>=day)),loans,day);
   if(selected)validateFavoritePlayers(selected,current.mode as Mode,sport,contracts);
   const lineup=careerLineup(sport,selected?contracts.map(row=>({...row,starter:Number(selected.includes(row.player_id))})):contracts);
   const sides:[MatchSide,MatchSide]=[
     {id:'career:'+current.id,region:countryRegions[current.country],name:current.name,code:current.code,logo:'',identity:current.identity??{...defaultIdentity,primary:current.color,symbol:current.symbol},lineup},
     {id:team.id,region:countryRegions[org.country],name:team.name,code:org.code,logo:org.logo,lineup:rivalLineup(sport,team.id,current.mode as Mode,day)},
   ];
   const owned=ownedIds(careerId);
   const outgoing=new Set(activeLoans(loans,day).filter(loan=>loan.destination===team.id).map(loan=>loan.player_id));
   if(sides[1].lineup.some(slot=>owned.has(slot.player.id)&&!outgoing.has(slot.player.id)))throw Error('O adversário possui vínculo conflitante com o seu elenco.');
   sides.forEach(side=>matchStrength(side,current.mode as Mode,day));
   return {sides,players};
 };
 const inTransit=(trip:TravelRecord,mode:string,day:number)=>trip.mode===mode&&trip.departure<=day&&day<=trip.arrival;
 const opponentBusy=(careerId:string,mode:string,team:string|undefined,day:number)=>latestSeason(read,careerId)?.editions.some(edition=>edition.mode===mode&&edition.fixtures.some(game=>(game.home===team||game.away===team)&&(game.result?.completedDay===day||isScheduledFixture(game)&&game.day===day)));
 const trainingConflict=(id:string,mode:string,day:number)=>{
   const season=latestSeason(read,id);
   return travelRecords(id).some(trip=>inTransit(trip,mode,day)&&isTripScheduled(trip,season))||season?.editions.some(edition=>{
     if(edition.mode!==mode)return false;
     const games=edition.fixtures.filter(game=>game.home==='career'||game.away==='career');
     return games.some(game=>game.result?.completedDay===day||isScheduledFixture(game)&&(game.day===day||day===get(id)?.day&&game.day<day))||
       !!edition.entryWindow&&!edition.champion&&games.length>0&&optionalEventDays(edition).includes(day)&&
       !games.some(game=>game.result&&game.result.winner!=='career');
   })||
     !!read('SELECT 1 FROM web_matches WHERE career_id=? AND mode=? AND day=?',[id,mode,day]);
 };
 const competitionSide=(participant:Participant,players:Player[],edition:Competition,day:number,careerId:string,protectedIds=ownedIds(careerId)):MatchSide=>{
   const loans=loansFor(careerId),sport=loanPlayers(players,loans,day);
   const lineup=participant.id==='career'
     ?competitionLineup(edition,sport,loanContracts(sport,contractsFor(careerId),loans,day),day).lineup
     :rivalCompetitionLineup(edition,sport,participant.id,day);
   const outgoing=new Set(activeLoans(loans,day).filter(loan=>loan.destination===participant.id).map(loan=>loan.player_id));
   if(participant.id!=='career'&&lineup.some(slot=>protectedIds.has(slot.player.id)&&!outgoing.has(slot.player.id)))throw Error('Vínculo conflitante no elenco rival.');
   if(participant.id!=='career')return {...participant,lineup};
   const current=get(careerId)!;
   const variant=participant.id==='career'&&current.uniforms?.home;
   return {...participant,identity:current.identity??{...defaultIdentity,primary:current.color,symbol:current.symbol},...(variant?{uniform:variant}:{}),lineup};
 };
 const processAI=(season:Season|undefined,day:number,source:Player[],careerId:string,protectedIds:Set<number>,seed:number,catalog:WorldCatalog)=>{
   let players=source;if(!season)return players;
   while(true){
     const edition=season.editions.find(e=>e.fixtures.some(g=>isScheduledFixture(g)&&g.day<=day&&g.home!=='career'&&g.away!=='career'));
     const game=edition?.fixtures.find(g=>isScheduledFixture(g)&&g.day<=day&&g.home!=='career'&&g.away!=='career');
     if(!edition||!game)break;
     const teams=[game.home,game.away].map(id=>competitionSide(edition.participants.find(p=>p.id===id)!,players,edition,day,careerId,protectedIds)) as [MatchSide,MatchSide];
     lockMeta(careerId,edition);
     const result=playCompetitionFixture(season,game.id,day,teams,seed);
     for(const [i,map] of result.maps.entries())players=applyMatchConditions(players,map,true,game.id+':'+i);
     players=recordSeries(players,edition,result);
     if(!result.administrative)players=recordPartnerships(players,result.maps,game.id,day);
   }
   persistSeason(run,read,careerId,season,day,players);
   reviewManagement(run,all,careerId,season,catalog,players);
   return players;
 };
 const writeEntry=(careerId:string,entry:ReturnType<typeof startingEntry>)=>db.exec({
   sql:'INSERT OR IGNORE INTO web_career_entry VALUES(?,?,?,?)',
   bind:[careerId,entry.leagueId,entry.kind,entry.displacedTeamId],
 });
 const inboxDecisions=(current:Career,seasons:Season[],planning=false)=>{
   const decisions:Commitment[]=[];
   const owned=ownedIds(current.id);
   for(const bid of approaches(current.id,current.day)){
     if(bid.seller==='career'&&bid.state==='open'&&bid.day<=current.day&&bid.expires>=current.day&&owned.has(bid.playerId)){
       decisions.push({notify:true,id:'incoming:'+bid.day+':'+bid.organization+':'+bid.playerId,label:'Proposta recebida pelo atleta',deadline:bid.expires,target:'roster',playerId:bid.playerId});
     }
   }
   const renewals=new Set(all(`SELECT r.player_id FROM web_renewal_requests r JOIN web_current_contracts c
     ON c.career_id=r.career_id AND c.player_id=r.player_id AND c.start_day=r.start_day
     WHERE r.career_id=? AND r.state='pending' AND r.day<=?`,[current.id,current.day]).map(row=>Number(row.player_id)));
   for(const row of actionableOffers(current.id,current.day)){
     decisions.push({notify:true,id:'offer:'+row.id,label:row.state==='counter'?'Contraproposta de jogador':'Proposta aceita pelo jogador',deadline:Number(row.expires_day),target:'market:negotiations',playerId:Number(row.player_id)});
   }
   for(const row of all("SELECT id,company,expires_day,min_reputation FROM web_sponsors WHERE career_id=? AND expires_day>=? AND state='pending'",[current.id,current.day])){
     if(planning&&Number(row.min_reputation)>(current.reputation??40))continue;
     decisions.push({id:'sponsor:'+row.id,label:'Proposta de patrocínio · '+row.company,deadline:Number(row.expires_day),target:'finances'});
   }
   for(const contract of contractsFor(current.id)){
     const renewal=renewals.has(contract.player_id);
     if(contract.end_day>=current.day&&(planning||renewal||contract.end_day<=current.day+7))decisions.push({notify:renewal,id:'expiry:'+contract.player_id,label:renewal?'Pedido de renovação · fim do contrato':'Contrato perto do vencimento',deadline:contract.end_day,target:'roster',playerId:contract.player_id});
   }
   for(const edition of seasons[0]?.editions??[]){
     const window=edition.entryWindow;
     if(window?.eligible&&window.opens<=current.day&&window.closes>=current.day&&!edition.participants.some(team=>team.id==='career')){
       decisions.push({notify:true,id:'registration:'+edition.id,label:'Inscrição · '+edition.name,deadline:window.closes,target:'competition:'+seasons[0].number+':'+edition.id});
     }
     if(!planning)for(const fixture of edition.fixtures){
       if(isScheduledFixture(fixture)&&fixture.day<=current.day+3&&(fixture.home==='career'||fixture.away==='career')){
         decisions.push({id:'fixture:'+fixture.id,label:'Confronto oficial · '+edition.name,deadline:fixture.day,target:'calendar',fixtureId:fixture.id});
       }
     }
   }
   decisions.sort((a,b)=>a.deadline-b.deadline||a.label.localeCompare(b.label)||a.id.localeCompare(b.id));
   return decisions;
 };
 const startSeason=async(input:string)=>{
 const current=get(input)!;if(!current)throw Error('Carreira não encontrada.');
 const old=latestSeason(read,input);
 if(old?.editions.some(event=>!event.champion))throw Error('Conclua as competições da temporada atual.');
 let players=await marketPlayers(input),catalog=await careerCatalog(input);
 const config=JSON.parse(String(read('SELECT data FROM web_competition_config WHERE career_id=?',[input])?.data??JSON.stringify(defaultCompetitionConfig)));
 const bonuses=Object.fromEntries(all('SELECT organization,SUM(reputation) gain FROM web_competition_awards WHERE career_id=? GROUP BY organization',[input]).map(row=>[String(row.organization),Number(row.gain)]));
 const start=nextSeasonStart(old,current.day),loans=loansFor(input);
 const world=dynamicWorld(input),number=(old?.number??0)+1;
 const commercial=old?Number(read(`SELECT COUNT(*) total FROM web_cash_events
   WHERE career_id=? AND day BETWEEN ? AND ? AND category IN ('facility','sponsor','equipment')`,[input,old.startDay,current.day])?.total??0):0;
 if(old)world.popularity=updatePopularity(world.popularity,old,catalog,current.country,commercial*popularityRules.pointsPerCashEvent);
 const proposal=old&&current.createdVersion===careerCreationVersion&&current.entry&&typeof savedPlayers(input)==='string'?
   planWorldClub(catalog,world.clubs,old,current.country,current.entry.leagueId,players,
     new Set([...ownedIds(input),...activeLoans(loans,current.day).map(loan=>loan.player_id)]),current.day,current):undefined;
 const recruitIds=new Set(proposal?.recruits.map(player=>player.id));
 const recruited=proposal?players.map(player=>recruitIds.has(player.id)?{...player,organization:proposal.club.organization.id,team:proposal.club.team.id,
   ...talentMove(player,current.day,proposal.club.organization.id,'Contratado por '+proposal.club.organization.name+' na fundação do clube.',proposal.club.team.tier)}:player):players;
 const history=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number',[input]).map(row=>JSON.parse(String(row.data)) as Season);
 const generate=(worldCatalog:WorldCatalog,roster:Player[])=>{
   const sport=loanPlayers(roster,loans,start);
   return generateSeason(current,worldCatalog,sport,loanContracts(sport,contractsFor(input),loans,start),number,start,config,bonuses,old,true,history);
 };
 const trial=proposal?generate(extendCatalog(catalog,[proposal.club]),recruited):undefined;
 const debut=proposal&&trial?.editions.find(edition=>edition.key===(proposal.club.mode==='MOBA'?trial.pyramid?.access:'cs_regional')&&
   edition.participants.some(team=>team.id===proposal.club.team.id));
 const founded=debut?proposal:undefined;
 const season=founded?trial!:generate(catalog,players);
 storeNewSeason(run,read,input,season,()=>{
   recordFanExpectation(run,read,current,season,history);
   if(founded&&debut){
     const {club}=founded;
     world.clubs.push(club);
     run('INSERT INTO web_ai_finances(career_id,organization,balance,last_day,payroll) VALUES(?,?,?,?,0)',[input,club.organization.id,club.budget,current.day]);
     for(const player of founded.recruits)if(!aiHire(run,read,input,club.organization.id,player,current.day))throw Error('Orçamento insuficiente para o elenco fundador.');
     writeMarketPlayers(input,recruited,current.day);
     recordNews(run,read,input,{id:'foundation:'+club.organization.id,day:current.day,category:'Organizações',kind:'confirmed',channel:'public',
       mode:club.mode,organizationId:club.organization.id,competitionId:debut.id,season:season.number,
       origin:'foundation',relevance:85,title:'Nasce a '+club.organization.name+', com vaga em “'+debut.name+'”',
       summary:'A nova organização contratou '+founded.recruits.length+' agentes livres para a temporada '+season.number+'.',
       content:'O elenco fundador reúne '+new Intl.ListFormat('pt-BR').format(founded.recruits.map(player=>player.nickname))+'.',
       visual:{kind:'organization'}});
   }
   if(old)run('INSERT INTO web_dynamic_world VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET data=excluded.data',[input,JSON.stringify(world)]);
   if(old)reviewManagement(run,all,input,old,catalog,players);
   planManagement(run,all,input,season,founded?extendCatalog(catalog,[founded.club]):catalog,founded?recruited:players,old);
 });
 if(old)seasonBackup=true;
 return season;
 };
 if(action==='list'){
   const pending=db.selectObjects('SELECT id,country,mode FROM careers WHERE id NOT IN(SELECT career_id FROM web_career_entry)');
   if(pending.length){
     const catalog=await loadWorld();
     atomic(()=>{for(const row of pending)writeEntry(String(row.id),startingEntry(catalog,String(row.country),String(row.mode)));});
   }
   result=list();
 }
 else if(action==='create'){
 const identity=validateIdentity(input.identity??{...defaultIdentity,primary:input.color,symbol:input.symbol});
 const c=careerInput({...input,color:identity.primary,symbol:identity.symbol});const careerId=crypto.randomUUID();
 const entry=startingEntry(await loadWorld(),c.country,c.mode);
 const seed=crypto.getRandomValues(new Uint32Array(1))[0];
 const world=addRankedProspects(generateWorld(await loadPlayers(),seed),seed).map(player=>withPersonalObjective(player,1));
 atomic(()=>{
   db.exec({sql:'INSERT INTO careers(id,name,code,country,mode,difficulty,balance,color,symbol,created) VALUES(?,?,?,?,?,?,?,?,?,?)',bind:[careerId,c.name,c.code,c.country,c.mode,c.difficulty,c.balance,c.color,c.symbol,new Date().toISOString()]});
   db.exec({sql:'INSERT INTO web_career_philosophy VALUES(?,?)',bind:[careerId,c.philosophy]});
   db.exec({sql:'INSERT INTO web_save_versions VALUES(?,?)',bind:[careerId,careerCreationVersion]});
   db.exec({sql:'INSERT INTO web_identity VALUES(?,?)',bind:[careerId,JSON.stringify(identity)]});
   db.exec({sql:'INSERT INTO web_save_metadata VALUES(?,?,1)',bind:[careerId,gameVersion]});
   writeEntry(careerId,entry);
   db.exec({sql:'INSERT INTO web_career_world VALUES(?,?,?,?)',bind:[careerId,seed,generationVersion,JSON.stringify(world)]});
   remember(careerId,patchAt(c.mode as Mode,1,seed));
   initializeFinance(run,read,all,careerId);
 });
 result=get(careerId);
 }else if(action==='uniform'){
 const current=get(input.careerId);
 if(!current||!uniformVariants.includes(input.variant))throw Error('Uniforme inválido.');
 const uniform=validateUniform(input.config);
 if(uniform.sponsor&&!read("SELECT 1 FROM web_sponsors WHERE career_id=? AND company=? AND state='accepted' AND ? BETWEEN accepted_day AND accepted_day+duration-1",[current.id,uniform.sponsor,current.day]))
   throw Error('Escolha um patrocinador ativo.');
 run('INSERT INTO web_uniforms VALUES(?,?,?) ON CONFLICT(career_id,variant) DO UPDATE SET config=excluded.config',[current.id,input.variant,JSON.stringify(uniform)]);
 result=get(current.id);
 }else if(action==='identity'){
 const identity=validateIdentity(input.identity);
 if(!get(input.careerId))throw Error('Carreira não encontrada.');
 atomic(()=>{
   db.exec({sql:'UPDATE careers SET color=?,symbol=? WHERE id=?',bind:[identity.primary,identity.symbol,input.careerId]});
   db.exec({sql:'INSERT INTO web_identity VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET config=excluded.config',bind:[input.careerId,JSON.stringify(identity)]});
 });
 result=get(input.careerId);
 }else if(action==='rename'){
 const name=validateSaveName(input.name);
 db.exec({sql:'INSERT INTO web_save_names VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET name=excluded.name',bind:[input.careerId,name]});
 result=list();
 }else if(action==='career-search'){
 if(!get(input.careerId)||typeof input.query!=='string')throw Error('Busca de carreira inválida.');
 const query=normalizeSearch(input.query);
 if(query.length>=2&&competitionSearch?.careerId!==input.careerId)
   competitionSearch={careerId:input.careerId,editions:indexCompetitionSearch(all,input.careerId)};
 result=searchSavedCareer(read,all,input.careerId,query,competitionSearch?.editions??[]);
 }else if(action==='player-partners'){
 const current=get(input.careerId);
 if(!current||!Number.isSafeInteger(input.playerId))throw Error('Atleta ou carreira inválidos.');
 result=closestPartners(await readPlayers(current.id),input.playerId,current.day);
 }else if(action==='player-morale'){
 const current=get(input.careerId);
 if(!current||!Number.isSafeInteger(input.playerId))throw Error('Atleta ou carreira inválidos.');
 const from=Math.max(1,current.day-moraleEvidenceDays+1);
 const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC LIMIT 2',[current.id]).map(row=>JSON.parse(String(row.data)) as Season);
 const friendlies=all("SELECT result FROM web_matches WHERE career_id=? AND day BETWEEN ? AND ? AND result<>''",[current.id,from,current.day])
   .map(row=>JSON.parse(String(row.result)) as MatchResult);
 const events=all("SELECT day,delta FROM web_world_events WHERE career_id=? AND player_id=? AND kind='morale' AND day BETWEEN ? AND ? ORDER BY day DESC LIMIT 6",
   [current.id,input.playerId,from,current.day]).map(row=>({day:Number(row.day),delta:Number(row.delta)}));
 const logRow=input.playerId<0?
   read("SELECT json_extract(data,'$.moraleLog') log FROM web_imported_players WHERE career_id=? AND player_id=?",[current.id,input.playerId]):
   read("SELECT json_extract(j.value,'$.moraleLog') log FROM web_career_world w,json_each(w.players) j WHERE w.career_id=? AND json_extract(j.value,'$.id')=? LIMIT 1",[current.id,input.playerId]);
 const log=logRow?.log?JSON.parse(String(logRow.log)):undefined;
 result={...recentMoraleEvidence(input.playerId,current.day,seasons,friendlies,events),...(log?{log}:{})};
 }else if(action==='career-diagnostics'){
 const career=read('SELECT c.*, v.created_version createdVersion FROM careers c LEFT JOIN web_save_versions v ON v.career_id=c.id WHERE c.id=?',[input]);
 if(!career)throw Error('Carreira não encontrada.');
 result=inspectCareer({career:career as unknown as Career,gameVersion,schemaVersion:Number(db.selectValue('PRAGMA user_version')),all,
   catalog:await loadWorld(),basePlayers:read('SELECT 1 FROM web_career_world WHERE career_id=?',[input])?[]:await loadPlayers()});
 }else if(action==='recovery-points'){
 result={warning:getRecoveryWarning(),points:recoveryDb().selectObjects(
   'SELECT id,career_id careerId,name,day,created,version,schema_version schemaVersion,reason,length(data) bytes FROM snapshots ORDER BY created DESC,rowid DESC')};
 }else if(action==='create-point'){
 await savePoint(String(input),'manual');result=true;
 }else if(action==='import'||action==='verify-point'||action==='restore-point'||action==='export-point'){
 const point=action==='import'?undefined:recoveryDb().selectObject('SELECT career_id,data FROM snapshots WHERE id=?',[String(input)]);
 if(action!=='import'&&!point)throw Error('Esta cópia de segurança não está mais disponível.');
 const file=point?point.data as Uint8Array:input.file instanceof Blob?input.file:new Uint8Array(input.bytes as ArrayBuffer);
 const godot=action==='import'&&input.kind==='godot';
 if(godot&&(file instanceof Blob?file.size:file.byteLength)>maxBackupBytes)throw Error('Importações do Godot aceitam até 128 MiB.');
 const source=await openBackup(file,!godot);
 try{
   const sourceRead=(sql:string,bind:Parameters<typeof source.selectObjects>[1])=>source.selectObjects(sql,bindings(bind));
   const sourceEach=(sql:string,bind:Parameters<typeof source.selectObjects>[1],visit:(row:Record<string,unknown>)=>void)=>each(source,sql,bind,visit);
   if(action==='verify-point'||action==='export-point'){
     const {careers}=validateWebBackup(sourceRead,sourceEach);
     if(point?.career_id&&!careers.some(career=>career.id===point.career_id))throw Error('A carreira não existe nesta cópia.');
     result=action==='export-point'?file:true;
   }else if(godot){
     const bytes=file instanceof Blob?new Uint8Array(await file.arrayBuffer()):file;
     assertBackupFile(bytes);
     const c=readGodotCareer(sourceRead);
     const roster=readGodotRoster(sourceRead,c.mode as Mode,c.day);
     const careerId=crypto.randomUUID();
     atomic(()=>{
       db.exec({sql:'INSERT INTO careers VALUES(?,?,?,?,?,?,?,?,?,?,?)',
         bind:[careerId,c.name,c.code,c.country,c.mode,c.difficulty,c.balance,c.identity.primary,c.identity.symbol,new Date().toISOString(),c.day]});
       db.exec({sql:'INSERT INTO web_identity VALUES(?,?)',bind:[careerId,JSON.stringify(c.identity)]});
       db.exec({sql:'INSERT INTO web_godot_source VALUES(?,?)',bind:[careerId,bytes]});
       for(const {player,member,starter,contract} of roster){
         db.exec({sql:'INSERT INTO web_imported_players VALUES(?,?,?,?,?)',bind:[careerId,player.id,JSON.stringify(withPersonalObjective(player,c.day)),Number(member),Number(starter)]});
         if(contract)db.exec({sql:'INSERT INTO web_contracts VALUES(?,?,?,?,?,?,?,?)',
           bind:[careerId,player.id,player.role,Number(starter),Number(contract.salary_cents),Number(contract.signing_bonus_cents),Number(contract.start_day),Number(contract.end_day)]});
       }
       initializeFinance(run,read,all,careerId);
     });
   }else{
     restoreWebBackup(sourceRead,(sql,bind)=>{db.exec({sql,bind:bindings(bind)});},()=>crypto.randomUUID(),String(point?.career_id||'')||undefined,
       careerId=>initializeFinance(run,read,all,careerId),sourceEach);
   }
   if(action==='import'||action==='restore-point'){
     result=list();
   }
 }finally{closeBackup(source);}
 }else if(action==='godot-source'){
 result=db.selectValue('SELECT file FROM web_godot_source WHERE career_id=?',[input]);
 }else if(action==='delete'){
 deleteCareer((sql,bind)=>{db.exec({sql,bind:bindings(bind)});},input);
 result=list();
 }else if(action==='imported-players'){
 const roster=ownedIds(input);
 for(const loan of activeLoans(loansFor(input),get(input)?.day??1))if(loan.destination==='career')roster.add(loan.player_id);
 result=db.selectObjects('SELECT data,member FROM web_imported_players WHERE career_id=?',[input]).map(row=>{
   const player=JSON.parse(String(row.data)) as Player;
   return {...publicPlayer(player,Boolean(row.member)),partnerships:rosterLinks(player,roster)};
 });
 }else if(action==='world-players'){
 const stored=db.selectObject('SELECT seed,version,players FROM web_career_world WHERE career_id=?',[input]);
 if(!stored&&!get(input))throw Error('Carreira não encontrada.');
 const seed=stored?Number(stored.seed):Array.from(String(input)).reduce((acc,char)=>(Math.imul(acc,31)+char.charCodeAt(0))>>>0,0);
 const source=stored?JSON.parse(String(stored.players)) as Player[]:await loadPlayers();
 const day=Number(db.selectValue('SELECT day FROM careers WHERE id=?',[input]));
 let players=stored?.version===generationVersion?source:addRankedProspects(addWorldTraits(source,seed),seed,day);
 if(stored?.version!==generationVersion){
   if(!stored)players=players.map(player=>withPersonalObjective(player,day));
   db.exec({sql:'INSERT INTO web_career_world VALUES(?,?,?,?) ON CONFLICT(career_id) DO UPDATE SET version=excluded.version,players=excluded.players',
     bind:[input,seed,generationVersion,JSON.stringify(players)]});
 }
 const discovered=new Set(db.selectObjects('SELECT DISTINCT player_id FROM web_contracts WHERE career_id=?',[input]).map(row=>Number(row.player_id)));
 const loaned=new Set(activeLoans(loansFor(input),day).map(loan=>loan.player_id));
 const roster=ownedIds(input);
 for(const id of loaned)roster.add(id);
 result=players.map(player=>({...publicPlayer(player,discovered.has(player.id)),partnerships:rosterLinks(player,roster),onLoan:loaned.has(player.id),condition:{...playerCondition(player,day),day}}));
 }else if(action==='contracts'){
 const loans=loansFor(input),day=get(input)!.day;
 result=activeLoans(loans,day).length?loanContracts(await marketPlayers(input),contractsFor(input),loans,day):contractsFor(input);
 }else if(action==='loans'){
 result=loansFor(input);
 }else if(action==='dynamic-world'){
 if(!get(input))throw Error('Carreira não encontrada.');
 result=dynamicWorld(input);
 }else if(action==='loan-clubs'){
 const catalog=await careerCatalog(input),career=get(input)!;
 const leagues=new Set(catalog.leagues.filter(league=>league.discipline===career.mode).map(league=>league.id));
 result=catalog.teams.filter(team=>!team.academy&&team.id!==career.entry?.displacedTeamId&&leagues.has(team.league)).map(({id,name})=>({id,name}));
 }else if(action==='import-region'){
 result=importRegionFor(input);
 }else if(action==='create-loan'){
 const {careerId,playerId,teamId,days}=input;
 if(!loanPeriods.includes(days))throw Error('Escolha 30, 60 ou 90 dias para o empréstimo.');
 const players=await marketPlayers(careerId),catalog=await careerCatalog(careerId),career=get(careerId)!;
 const player=players.find(row=>row.id===playerId),team=catalog.teams.find(row=>row.id===teamId&&!row.academy);
 const start=career.day,end=start+days-1,loans=loansFor(careerId),active=activeLoans(loans,start);
 if(!player||player.status||player.mode!==career.mode||!team||team.id===career.entry?.displacedTeamId||catalog.leagues.find(row=>row.id===team.league)?.discipline!==career.mode)
   throw Error('Atleta ou equipe incompatível.');
 if(active.some(row=>row.player_id===playerId))throw Error('Este atleta já está emprestado.');
 const contracts=contractsFor(careerId),owned=contracts.find(row=>row.player_id===playerId);
 const sport=loanPlayers(players,loans,start);
 if(owned){
   if(owned.starter||owned.academy||owned.end_day<end)throw Error('Empreste um reserva com contrato válido durante todo o período.');
   if(sport.filter(row=>row.team===teamId&&!row.status).length>=10)throw Error('O clube de destino já tem dez atletas.');
 }else{
   if(player.aiContractEnd!==undefined&&player.aiContractEnd<end)throw Error('O contrato de origem termina antes do fim do empréstimo.');
   if(player.team!==teamId||!player.organization)throw Error('O clube indicado não possui este atleta.');
   const remaining=sport.filter(row=>row.team===teamId&&!row.status&&row.id!==playerId);
   if(!remaining.some(row=>row.role===player.role)||
      (player.mode==='MOBA'&&eligibleMobaLineup(remaining.map(row=>({player:row,role:row.role,startDay:start})),leagueMobaRegion(team.league)).length!==5))
     throw Error('O clube de origem precisa manter uma escalação elegível.');
   if(loanContracts(sport,contracts,loans,start).filter(row=>!row.academy).length>=10)throw Error('Seu elenco principal já tem dez atletas.');
 }
 const season=latestSeason(read,careerId);
 if(season&&start<=season.endDay&&end>season.endDay)throw Error('O empréstimo deve terminar dentro da temporada atual.');
 run('INSERT INTO web_loans VALUES(?,?,?,?,?,?,?,0)',[careerId,playerId,owned?'career':teamId,owned?teamId:'career',team.name,start,end]);
 result=get(careerId);
 }else if(action==='lineup-favorites'){
 const current=get(input)!;
 result=all('SELECT id,name,players FROM web_lineup_favorites WHERE career_id=? ORDER BY name,id',[input])
   .map(row=>({id:row.id,name:row.name,...favoriteData(JSON.parse(String(row.players)),current.mode)}));
 }else if(['lineup-favorite-create','lineup-favorite-rename','lineup-favorite-delete','lineup-favorite-apply','lineup-favorite-edit'].includes(action)){
 const {careerId,id}=input;
 const create=action==='lineup-favorite-create',apply=action==='lineup-favorite-apply',edit=action==='lineup-favorite-edit';
 const players=create||apply||edit?await readPlayers(careerId):[];
 const current=get(careerId);
 if(!current)throw Error('Carreira não encontrada.');
 const row=!create&&read('SELECT players FROM web_lineup_favorites WHERE career_id=? AND id=?',[careerId,id]);
 if(!create&&!row)throw Error('Escalação favorita não encontrada.');
 const saved=row?favoriteData(JSON.parse(String(row.players)),current.mode):undefined;
 if(action==='lineup-favorite-rename')run('UPDATE web_lineup_favorites SET name=? WHERE career_id=? AND id=?',[favoriteName(input.name),careerId,id]);
 else if(action==='lineup-favorite-delete')run('DELETE FROM web_lineup_favorites WHERE career_id=? AND id=?',[careerId,id]);
 else{
   const mode=input.mode??current.mode;
   if(!isMode(mode)||saved&&saved.mode!==mode)throw Error('Modalidade incorreta para este modelo.');
   const eligible=new Set(players.filter(p=>p.mode===mode).map(p=>p.id));
   const contracts=()=>contractsFor(careerId).filter(c=>eligible.has(c.player_id));
   const available=loanContracts(players,contracts(),loansFor(careerId),current.day).filter(c=>eligible.has(c.player_id));
   const ids=create?available.filter(c=>c.starter&&!c.academy).map(c=>c.player_id):edit?favoriteIds(input.playerIds):saved!.playerIds;
   if(apply&&input.playerIds&&JSON.stringify(input.playerIds)!==JSON.stringify(ids))throw Error('O modelo mudou. Confira a prévia novamente.');
   const issues=lineupIssues(ids,mode,players,available,current.day,mode==='MOBA'?importRegionFor(careerId):null);
   if(issues.length)throw Error('Escalação indisponível. Escolha um atleta elegível por função. '+issues.join(' · '));
   validateFavoritePlayers(ids,mode,players,available,current.day);
   if(create){
     const count=all('SELECT players FROM web_lineup_favorites WHERE career_id=?',[careerId]).filter(r=>favoriteData(JSON.parse(String(r.players)),current.mode).mode===mode).length;
     if(count>=12)throw Error('Limite de 12 modelos por modalidade.');
     run('INSERT INTO web_lineup_favorites VALUES(?,?,?,?)',[careerId,crypto.randomUUID(),favoriteName(input.name),JSON.stringify({mode,playerIds:ids})]);
   }else if(edit)run('UPDATE web_lineup_favorites SET players=? WHERE career_id=? AND id=?',[JSON.stringify({mode,playerIds:ids}),careerId,id]);
   else applyFavorite(run,read,careerId,ids,contracts);
 }
 result=create?true:get(careerId);
 }else if(action==='starter'){
 const id=input.careerId,day=get(id)!.day,loans=activeLoans(loansFor(id),day);
 const assignment=loans.find(row=>row.player_id===input.playerId);
 if(assignment?.origin==='career')throw Error('O atleta está emprestado.');
 const region=importRegionFor(id);
 const players=await readPlayers(id),athlete=players.find(row=>row.id===input.playerId);
 if(!athlete||athlete.status)throw Error('Atleta indisponível para a escalação.');
 if(region&&athlete.mode==='MOBA'){
   const current=careerLineup(players,loanContracts(players,contractsFor(id),loans,day)).filter(s=>s.player.mode==='MOBA');
   const projected=[...current.filter(slot=>slot.role!==athlete.role),{player:athlete,role:athlete.role,startDay:day}];
   const count=mobaImports(projected,region);
   if(count>regionalPolicies[region].limit&&count>=mobaImports(current,region))throw Error('A escalação MOBA ficaria acima do limite regional de importados.');
 }
 if(assignment){
   atomic(()=>{
     for(const other of loans.filter(row=>row.destination==='career'&&players.find(p=>p.id===row.player_id)?.role===athlete?.role))
       run('UPDATE web_loans SET starter=? WHERE career_id=? AND player_id=? AND start_day=?',[Number(other.player_id===input.playerId),id,other.player_id,other.start_day]);
   });
 }else{
   atomic(()=>{
     updateStarter(run,read,id,input.playerId);
     for(const other of loans.filter(row=>row.destination==='career'&&players.find(p=>p.id===row.player_id)?.role===athlete.role))
       run('UPDATE web_loans SET starter=0 WHERE career_id=? AND player_id=? AND start_day=?',[id,other.player_id,other.start_day]);
   });
 }
 result=true;
 }else if(action==='training'){
 const owned=ownedIds(input);
 result=trainingRows(input).filter(row=>owned.has(Number(row.player_id)));
 }else if(action==='dashboard-talent-agenda'){
 const {day,reputation}=get(input)!;
 result={
   fanGoal:latestFanGoal(read,input),
   sponsorship:sponsorDeadline(db.selectObjects("SELECT state,accepted_day,duration,expires_day,min_reputation FROM web_sponsors WHERE career_id=? AND state IN ('pending','accepted')",[input]) as unknown as Parameters<typeof sponsorDeadline>[0],day,reputation??40),
   offers:actionableOffers(input,day),
   trials:all("SELECT player_id,end_day FROM web_tryouts WHERE career_id=? AND state='active' AND end_day>=? ORDER BY end_day,player_id",[input,day]),
   observations:Number(read('SELECT COUNT(*) n FROM web_ranked_history WHERE career_id=? AND day=?',[input,day])?.n??0),
 };
 }else if(action==='training-agenda'){
 const career=get(input)!;
 result=all('SELECT mode,day,data FROM web_training_events WHERE career_id=? AND day>=? AND done=0 ORDER BY day',[input,career.day])
   .map(row=>({day:row.day,mode:row.mode,kind:JSON.parse(String(row.data)).kind}));
 }else if(action==='training-week'){
 const catalog=await careerCatalog(input),career=get(input)!;
 const names=new Map(catalog.teams.map(team=>[team.id,team.name]));
 const season=latestSeason(read,input);
 const official=(season?.editions??[]).flatMap(edition=>edition.fixtures.filter(game=>game.home==='career'||game.away==='career').map(game=>({
   day:game.result?.completedDay??game.day,mode:edition.mode,name:edition.name,done:!!game.result,fixture:game.id,kind:'official',
 })));
 const friendlies=all('SELECT day,mode,id,result FROM web_matches WHERE career_id=?',[input]).map(row=>({
   day:row.day,mode:row.mode,name:'Amistoso',done:!!row.result,fixture:row.id,kind:'friendly',
 }));
 result={
   invites:all('SELECT day,opponent,period,accepted FROM web_scrim_invites WHERE career_id=? AND day>=?',[input,career.day]),
   events:all('SELECT mode,day,data,done,result FROM web_training_events WHERE career_id=? ORDER BY day',[input]).map(row=>{
     const data=JSON.parse(String(row.data));
     return {...data,mode:row.mode,day:row.day,done:!!row.done,result:row.result?JSON.parse(String(row.result)):null,opponentName:names.get(data.opponent)};
   }),
   schedule:[...official,...friendlies],
   trips:travelRecords(input).filter(trip=>isTripScheduled(trip,season)).map(({mode,departure,arrival,destination})=>({mode,departure,arrival,destination})),
   gear:all('SELECT player_id,category,sku,unit FROM web_equipment_setup WHERE career_id=?',[input]),
   stock:Number(read('SELECT SUM(quantity) n FROM web_equipment_stock WHERE career_id=?',[input])?.n??0),
   coach:!!read('SELECT 1 FROM web_youth_coach WHERE career_id=?',[input]),
   models:all('SELECT id,name,data FROM web_training_weeks WHERE career_id=? ORDER BY name,id',[input]).map(row=>({id:row.id,name:row.name,slots:JSON.parse(String(row.data))})),
   opponents:scrimPool(catalog,career,season)
     .map(team=>({id:team.id,name:team.name})),
   facilities:Object.fromEntries(all('SELECT kind,level FROM web_facilities WHERE career_id=?',[input]).map(row=>[row.kind,row.level])),
 };
 }else if(action==='training-model-save'||action==='training-model-rename'||action==='training-model-delete'){
 const {careerId,id}=input;
 if(action==='training-model-save')run('INSERT INTO web_training_weeks VALUES(?,?,?,?)',[careerId,crypto.randomUUID(),favoriteName(input.name),JSON.stringify(validateWeekSlots(input.slots))]);
 if(action==='training-model-rename')run('UPDATE web_training_weeks SET name=? WHERE career_id=? AND id=?',[favoriteName(input.name),careerId,id]);
 if(action==='training-model-delete')run('DELETE FROM web_training_weeks WHERE career_id=? AND id=?',[careerId,id]);
 result=true;
 }else if(action==='training-week-apply'||action==='training-event-plan'||action==='training-preview'){
 const {careerId,start}=input;
 const byModel=action==='training-week-apply'||action==='training-preview'&&input.modelId!==undefined;
 const model=byModel?read('SELECT data FROM web_training_weeks WHERE career_id=? AND id=?',[careerId,input.modelId]):null;
 if(byModel&&!model)throw Error('Modelo de semana não encontrado.');
 const slots=validateWeekSlots(model?JSON.parse(String(model.data)):[input.slot]);
 const career=get(careerId)!;
 if(!Number.isSafeInteger(start)||start<career.day||start>career.day+90)throw Error('Planeje entre hoje e os próximos 90 dias.');
 const checkDate=(day:number)=>{
   const current=get(careerId)!;
   if(day<current.day||trainingConflict(careerId,current.mode,day))throw Error('Há um compromisso de partida ou viagem nesta data. Escolha outro dia.');
   const existing=read('SELECT done FROM web_training_events WHERE career_id=? AND mode=? AND day=?',[careerId,current.mode,day]);
   if(existing&&(byModel||existing.done))throw Error('Já existe uma atividade nessa data.');
 };
 const invites:{day:number;block:ScrimBlock;accepted:boolean}[]=[];
 const pool=slots.some(slot=>slot.kind==='scrim')?scrimPool(await careerCatalog(careerId),career,latestSeason(read,careerId)):[];
 const issues:{offset:number;reason:string}[]=[];
 for(const slot of slots){
   try{
     const day=start+slot.offset;
     checkDate(day);
     const previous=read('SELECT data FROM web_training_events WHERE career_id=? AND mode=? AND day=?',[careerId,career.mode,day]);
     const prior=previous?JSON.parse(String(previous.data)) as TrainingSlot:undefined;
     if(prior?.blocks&&slot.kind!=='scrim')throw Error('Cancele as scrims antes de alterar o plano.');
     if(slot.kind==='scrim'){
       if(!slot.opponent||!pool.some(team=>team.id===slot.opponent))throw Error('Escolha uma equipe do mesmo país e liga.');
       if(opponentBusy(careerId,career.mode,slot.opponent,day))throw Error('O adversário tem uma partida oficial nessa data.');
       await matchContext(careerId,slot.opponent,slot.players,day,readPlayers);
       const block:ScrimBlock={period:slot.period??'morning',format:slot.format??'bo3',opponent:slot.opponent,players:slot.players!};
       const sent=all('SELECT * FROM web_scrim_invites WHERE career_id=? AND day=?',[careerId,day]) as unknown as Invitation[];
       checkInvitation(block,prior,sent);
       const threshold=block.period==='day'?40:block.format==='bo5'?28:18;
       const accepted=hashSeed([day,block.opponent,block.period].join(':'))%100>=threshold;
       invites.push({day,block,accepted});
       slot.blocks=[...(prior?.blocks??[]),block].sort((a,b)=>Number(a.period==='afternoon')-Number(b.period==='afternoon'));
       Object.assign(slot,slot.blocks[0]);
     }
   }catch(error){
     if(action!=='training-preview')throw error;
     issues.push({offset:slot.offset,reason:error instanceof Error?error.message:String(error)});
   }
 }
 if(action==='training-preview')result=issues;
 else{
 const refused=invites.find(item=>!item.accepted);
 atomic(()=>{
   for(const {day,block,accepted} of invites){
     if(refused&&accepted)continue;
     run('INSERT INTO web_scrim_invites VALUES(?,?,?,?,?)',[careerId,day,block.opponent,block.period,Number(accepted)]);
   }
   if(refused)return;
   for(const slot of slots){
     const day=start+slot.offset;
     checkDate(day);
     run(`INSERT INTO web_training_events(career_id,mode,day,data) VALUES(?,?,?,?)
       ON CONFLICT(career_id,mode,day) DO UPDATE SET data=excluded.data`,[careerId,career.mode,day,JSON.stringify(slot)]);
   }
 });
 result=!refused;
 }
 }else if(action==='training-event-cancel'||action==='training-event-complete'){
 const {careerId,day}=input,career=get(careerId)!;
 const key=[careerId,career.mode,day];
 const row=read('SELECT data,done FROM web_training_events WHERE career_id=? AND mode=? AND day=?',key);
 if(!row||row.done||day<career.day)throw Error('A atividade já está encerrada.');
 if(action==='training-event-cancel'){
   run('DELETE FROM web_training_events WHERE career_id=? AND mode=? AND day=? AND done=0',key);result=career;
 }else{
   if(day!==career.day||trainingConflict(careerId,career.mode,day))throw Error('A atividade só pode ser realizada na data planejada e sem conflito.');
   const slot=JSON.parse(String(row.data)) as TrainingSlot;
   const practice=slot.kind!=='rest'&&slot.kind!=='scrim'?await readPlayers(careerId):undefined;
   const blocks:ScrimBlock[]=slot.kind==='scrim'?slot.blocks??[{opponent:slot.opponent!,players:slot.players!,format:'block',period:'morning'}]:[];
   const sessions=await Promise.all(blocks.map(async block=>{
     if(opponentBusy(careerId,career.mode,block.opponent,day))throw Error('O adversário tem uma partida oficial nessa data.');
     return {block,context:await matchContext(careerId,block.opponent,block.players,day)};
   }));
   atomic(()=>{
     const current=read('SELECT data,done FROM web_training_events WHERE career_id=? AND mode=? AND day=?',key);
     if(!current||current.done||current.data!==row.data||get(careerId)!.day!==day||trainingConflict(careerId,career.mode,day))throw Error('A atividade não está mais disponível.');
     const fatigue=new Map<number,number>();
     const rules=rulesOn(careerId,career.mode as Mode,day);
     if(practice){
       const roster=new Set(loanContracts(practice,contractsFor(careerId),loansFor(careerId),day).map(c=>c.player_id));
       writeMarketPlayers(careerId,practice.map(p=>roster.has(p.id)&&!p.status&&p.mode===career.mode?practiceMeta(p,rules):p));
     }
     const games=sessions.flatMap(({block,context},period)=>{
       const mode=career.mode as Mode;
       const seed=hashSeed(careerId+':scrim:'+day+(slot.blocks?':'+period:''));
       const rotation=rules.maps;
       const maps=!slot.blocks?[simulateMatch(mode,day,context.sides,seed,{rules})]:
         block.format==='block'?Array.from({length:block.period==='day'?6:3},(_,i)=>
           simulateMatch(mode,day,context.sides,hashSeed(seed+':'+i),{rules,mapId:rotation[i%rotation.length]?.id})):
         simulateSeries(context.sides,mode,day,block.format==='bo5'?5:3,seed,{rules}).maps;
       for(const {player} of context.sides[0].lineup)fatigue.set(player.id,(fatigue.get(player.id)??0)+4+(maps.length-1)*2);
       return maps;
     });
     const [first,...practiceMaps]=games;
     const match=first&&practiceMaps.length?{...first,practiceMaps}:first;
     run("UPDATE web_training_events SET done=1,result=NULLIF(?,'') WHERE career_id=? AND mode=? AND day=?",[match?JSON.stringify(match):'',...key]);
     if(match){
       writeMarketPlayers(careerId,sessions[0].context.players.map(player=>{
         const load=fatigue.get(player.id);
         player=games.reduce(learnMatch,player);
         if(!load)return player;
         const condition=playerCondition(player,day);
         return {...player,condition:{...condition,day,fatigue:Math.min(100,condition.fatigue+load)}};
       }));
     }
   });
   result=get(careerId);
 }
 }else if(action==='meta-rules'||action==='meta-state'||action==='meta-focus'){
 const {careerId}=input,current=get(careerId)!;
 const mode=current.mode as Mode,rules=rulesOn(careerId,mode,current.day);
 if(action==='meta-rules'){
   const edition=input.fixtureId&&latestSeason(read,careerId)?.editions.find(e=>e.fixtures.some(f=>f.id===input.fixtureId));
   result=edition?edition.rules??rulesOn(careerId,mode,Math.min(current.day,edition.startDay??current.day)):rules;
 }
 else if(action==='meta-focus'){
   const players=await readPlayers(careerId),p=players.find(row=>row.id===input.playerId);
   if(!p||p.mode!==mode||!loanContracts(players,contractsFor(careerId),loansFor(careerId),current.day).some(c=>c.player_id===p.id)||p.status)throw Error('Atleta fora do elenco ativo.');
   const choices=mode==='MOBA'?rules.catalog.filter(c=>c.role===p.role):rules.maps;
   if(input.focus!==''&&!choices.some(c=>c.id===input.focus))throw Error('Especialidade indisponível nesta versão.');
   p.proficiency={...p.proficiency,focus:input.focus};
   atomic(()=>writeMarketPlayers(careerId,players));
   result=get(careerId);
 }else{
   const seasons=all('SELECT number FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC',[careerId]).map(r=>Number(r.number));
   const number=input.season??seasons[0]??0;
   const stored=read('SELECT data FROM web_competition_seasons WHERE career_id=? AND number=?',[careerId,number]);
   const season:Season|undefined=stored?JSON.parse(String(stored.data)):undefined;
   const releases=all('SELECT data FROM web_meta_releases WHERE career_id=? AND mode=? AND day<=? ORDER BY day DESC',[careerId,mode,current.day])
     .map(row=>(JSON.parse(String(row.data)) as Rulebook).patch);
   if(releases[0]?.day!==rules.patch.day)releases.unshift(rules.patch);
   result={rules,releases,seasons,number,samples:season?.editions.flatMap(event=>event.fixtures.flatMap(f=>
     (f.result?.maps??[]).flatMap((m,index)=>m.meta?[{version:m.meta.patch.version,day:m.day,edition:event.name,international:event.prestige!=='Regional',
       map:m.mapId,teams:m.meta.teams,picks:m.meta.picks.map(p=>({id:p.champion.id,name:p.champion.name,side:p.side})),
       bans:m.meta.bans,firstVeto:m.meta.firstVeto,vetoes:index?[]:m.meta.vetoes,strategies:m.strategies,winner:m.winner}]:[])))??[]};
 }
 }else if(action==='academy-cup'||action==='play-academy-cup'){
 const career=get(input)!;
 const season=latestSeason(read,input)?.number??Math.floor((career.day-1)/365)+1;
 const played=read('SELECT data FROM web_academy_cups WHERE career_id=? AND season=?',[input,season]);
 const play=action==='play-academy-cup';
 if(played){
   if(play)throw Error('A Copa Academy desta temporada já foi disputada.');
   result=JSON.parse(String(played.data));
 }else{
   const players=loanPlayers(await readPlayers(input),loansFor(input),career.day);
   const catalog=await careerCatalog(input);
   if(get(input)?.day!==career.day)throw Error('Atualize a data da carreira.');
   const cup=academyCup(career,season,players,contractsFor(input),catalog,hashSeed(input+':academy:'+season)>>>0,play,rulesOn(input,career.mode as Mode,career.day));
   if(play){
     const raw=await readPlayers(input);
     atomic(()=>{
       run('INSERT INTO web_academy_cups VALUES(?,?,?)',[input,season,JSON.stringify(cup)]);
       const trained=raw.map(p=>cup.matches.reduce(learnMatch,p));
       writeMarketPlayers(input,cup.matches.reduce((pool,map,i)=>recordPartnerships(pool,[map],'academy:'+season+':'+i,career.day),trained));
     });
   }
   result=cup;
 }
 }else if(action==='assign-academy'||action==='set-training'){
 const pool=await marketPlayers(input.careerId);
 const player=pool.find(p=>p.id===input.playerId);
 if(!player)throw Error('Atleta não encontrado.');
 if(action==='assign-academy'){
   const previous=!!read('SELECT 1 FROM web_player_training WHERE career_id=? AND player_id=? AND academy=1',[input.careerId,player.id]);
   assignAcademy(run,read,input.careerId,player,input.academy,day=>{
     if(input.academy)recordAcademy(input.careerId,day,[player],new Set([player.id]));
     if(previous!==input.academy){
       delete player.playingTime;
       player.mainSquadSince=input.academy?undefined:day+1;
       writeMarketPlayers(input.careerId,pool,day);
     }
   });
 }
 else setTrainingFocus(run,read,input.careerId,player,input.focus);
 result=get(input.careerId);
 }else if(action==='academy-evaluation'){
 const career=get(input)!;
 const snapshots=all('SELECT player_id,day,data FROM web_academy_snapshots WHERE career_id=? ORDER BY day,player_id',[input])
   .map(({player_id,day,data})=>({player_id,day,snapshot:JSON.parse(String(data))}));
 const tryouts=all('SELECT player_id,start_day,end_day,state,opening,final FROM web_tryouts WHERE career_id=? ORDER BY start_day DESC,player_id',[input])
   .map(row=>({...row,opening:JSON.parse(String(row.opening)),final:row.final==null?null:JSON.parse(String(row.final))}));
 const tracked=new Set(snapshots.map(row=>Number(row.player_id)));
 const competitive=tracked.size?all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number',[input])
   .flatMap(({data})=>contractFixtures(JSON.parse(String(data)),career.day,1).flatMap(row=>{
     const appearances=[...row.appearances].filter(([id])=>tracked.has(id));
     return appearances.length?[{day:row.day,mode:row.mode,won:row.won,appearances}]:[];
   })):[];
 result={snapshots,tryouts,competitive,coach:!!read('SELECT 1 FROM web_youth_coach WHERE career_id=?',[input]),
   coachAvailable:Number(read("SELECT level FROM web_facilities WHERE career_id=? AND kind='academy'",[input])?.level??0)>=1};
 }else if(action==='youth-coach'){
 if(typeof input.enabled!=='boolean')throw Error('Selecione a especialização.');
 if(input.enabled){
   if(Number(read("SELECT level FROM web_facilities WHERE career_id=? AND kind='academy'",[input.careerId])?.level??0)<1)
     throw Error('A especialização requer a instalação Academy no nível 1.');
   run('INSERT OR IGNORE INTO web_youth_coach VALUES(?)',[input.careerId]);
 }else run('DELETE FROM web_youth_coach WHERE career_id=?',[input.careerId]);
 result=true;
 }else if(action==='start-tryout'){
 const {careerId,playerId,days}=input;
 if(!tryoutDurations.includes(days))throw Error('Escolha 7, 14 ou 21 dias.');
 const player=(await marketPlayers(careerId)).find(row=>row.id===playerId),career=get(careerId)!;
 if(!player||!tryoutAvailable(player,career.mode)||ownedIds(careerId).has(playerId))throw Error('O candidato não está disponível para avaliação.');
 if(read("SELECT 1 FROM web_tryouts WHERE career_id=? AND player_id=? AND state IN ('active','completed')",[careerId,playerId]))
   throw Error('O candidato já tem uma avaliação aberta.');
 if(Number(read("SELECT COUNT(*) total FROM web_tryouts WHERE career_id=? AND state='active'",[careerId])?.total)>=3)
   throw Error('Finalize uma das três avaliações em andamento.');
 atomic(()=>{
   run("INSERT INTO web_tryouts VALUES(?,?,?,?,'active',?,NULL)",[careerId,playerId,career.day,career.day+days,JSON.stringify(athleteSnapshot(player))]);
   const stored=savedPlayers(careerId);
   if(player.status==='ranked'&&typeof stored==='string')recordRanked(careerId,JSON.parse(stored) as Player[],new Set([playerId]),career.day);
 });
 result=true;
 }else if(action==='dismiss-tryout'){
 const {careerId,playerId,startDay}=input;
 const player=(await marketPlayers(careerId)).find(row=>row.id===playerId);
 atomic(()=>{
   if(!read("SELECT 1 FROM web_tryouts WHERE career_id=? AND player_id=? AND start_day=? AND state IN ('active','completed')",[careerId,playerId,startDay]))
     throw Error('Essa avaliação já está encerrada.');
   run("UPDATE web_tryouts SET state='dismissed' WHERE career_id=? AND player_id=? AND start_day=?",[careerId,playerId,startDay]);
   if(player?.status==='ranked')run("UPDATE web_negotiations SET state='cancelled' WHERE career_id=? AND player_id=? AND state IN ('accepted','counter')",[careerId,playerId]);
 });
 result=true;
 }else if(action==='social-limit'){
 const current=get(input.careerId);
 if(!current||!Number.isInteger(input.limit)||input.limit<0||input.limit>3)throw Error('Limite de publicações inválido.');
 run("INSERT INTO web_news_marks VALUES(?,'social-limit','feed',?,?) ON CONFLICT(career_id,kind,entity_id) DO UPDATE SET day=excluded.day,value=excluded.value",[current.id,current.day,input.limit]);
 result=true;
 }else if(action==='news-related'||action==='news-rivalries'){
 const current=get(input.careerId);
 if(!current)throw Error('Carreira não encontrada.');
 if(action==='news-related'){
   if(typeof input.newsId!=='string'||!input.newsId||input.newsId.length>1024)throw Error('Publicação inválida.');
   result=relatedNews(read,all,current,input.newsId);
 }else{
   const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number',[current.id]).map(row=>JSON.parse(String(row.data)) as Season);
   result=recordedRivalries(seasons,current.day).slice(0,20);
 }
 }else if(['news','news-day','news-inbox','news-interview','news-digest'].includes(action)){
 const current=get(input.careerId);if(!current)throw Error('Carreira não encontrada.');
 if(action==='news-day'&&(!Number.isInteger(input.day)||input.day<1||input.day>current.day))throw Error('Data fora do calendário da carreira.');
 const from=action==='news-digest'?input.from:current.day-8;
 if(action==='news-digest'&&(!Number.isInteger(from)||from<0||current.day-from<2||current.day-from>30))throw Error('Período do resumo inválido.');
 if(editorialContext?.careerId!==current.id||editorialContext.day!==current.day){
   const catalog=await careerCatalog(current.id),stored=savedPlayers(current.id);
   const world=typeof stored==='string'?JSON.parse(stored) as Player[]:await loadPlayers();
   const imported=all('SELECT data FROM web_imported_players WHERE career_id=?',[current.id]).map(row=>JSON.parse(String(row.data)) as Player);
   const players=[...world,...imported];
   let nextHistory:typeof newsHistory;
   atomic(()=>{nextHistory=synchronizeNews(run,read,all,current,players,catalog,newsHistory);});
   newsHistory=nextHistory;
   editorialContext={careerId:current.id,day:current.day,players:players.map(({id,mode})=>({id,mode}))};
 }
 if(action==='news'){
   result=listNews(read,all,current.id,input.filter??{},editorialContext.players);
 }else if(action==='news-day'){
   result=dailyActivity(all,current.id,input.day);
 }else{
   const stories=all(`SELECT data FROM web_news WHERE career_id=? AND day>? AND day<=?
     AND COALESCE(json_extract(data,'$.channel'),'public')!='social' AND COALESCE(json_extract(data,'$.kind'),'')!='rumor'
     ORDER BY json_extract(data,'$.relevance') DESC,day DESC,sequence DESC`,[current.id,from,current.day]).map(row=>JSON.parse(String(row.data)) as NewsItem);
   const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC LIMIT 2',[current.id]).map(row=>JSON.parse(String(row.data)) as Season);
   const handled=new Set(all("SELECT entity_id FROM web_news_marks WHERE career_id=? AND kind='interview-answer'",[current.id]).map(row=>String(row.entity_id)));
   const interviews=interviewCandidates(current.day,seasons,stories,handled);
   if(action==='news-interview'){
     const tone=input.tone as InterviewTone;
     const interview=interviews.find(item=>item.id===input.interviewId);
     if(!interview||(tone!=='ignore'&&tone!=='delegate'&&!Object.hasOwn(interviewAnswers,tone)))throw Error('Esta entrevista não está mais disponível.');
     atomic(()=>{
       const choice=tone==='ignore'?0:tone==='delegate'?5:Object.keys(interviewAnswers).indexOf(tone)+1;
       run("INSERT INTO web_news_marks VALUES(?,'interview-answer',?,?,?)",[current.id,interview.id,current.day,choice]);
       if(tone!=='ignore')recordNews(run,read,current.id,{id:'interview:'+interview.id,day:current.day,category:'Organizações',
         channel:'messages',origin:'interview',organizationId:'career',mode:interview.mode,fixtureId:interview.fixtureId,playerId:interview.playerId,
         competitionId:interview.competitionId,season:interview.season,
         title:tone==='delegate'?'Resposta delegada à assessoria':'Entrevista registrada',
         summary:interview.question,content:tone==='delegate'?delegatedInterviewAnswer:interviewAnswers[tone]});
     });
     result=true;
   }else{
     const decisions=inboxDecisions(current,seasons);
     result=action==='news-digest'?{
       ...read('SELECT COALESCE(SUM(MAX(amount,0)),0) income,COALESCE(SUM(MAX(-amount,0)),0) expenses FROM web_cash_events WHERE career_id=? AND day>? AND day<=?',[current.id,from,current.day]),
       expiredOffers:all("SELECT id,player_id,expires_day FROM web_negotiations WHERE career_id=? AND state='expired' AND expires_day>=? AND expires_day<? ORDER BY expires_day,id",[current.id,from,current.day]),
       stories:digestStories(stories.filter(item=>item.kind||item.origin==='patch'||item.visual?.kind==='transfer'||item.fixtureId||item.organizationId==='career'||item.id.startsWith('growth:'))),decisions}:{interviews,decisions};
   }
 }
 }else if(action==='finance-state'){
 const current=get(input.careerId);if(!current)throw Error('Carreira não encontrada.');
 initializeFinance(run,read,all,current.id);
 const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number',[current.id]).map(row=>JSON.parse(String(row.data)) as Season);
 const exposure=seasons.reduce((sum,season)=>sum+season.editions.reduce((points,event)=>points+
   event.fixtures.filter(game=>game.result?.maps.length&&(game.home==='career'||game.away==='career')).length*(event.prestige==='Regional'?1:2),0),0);
 const partners=Number(read("SELECT COUNT(DISTINCT company) total FROM web_sponsors WHERE career_id=? AND state='accepted'",[current.id])?.total??0);
 const popularity=popularityAdjustment(dynamicWorld(current.id).popularity,current.mode,countryRegions[current.country]??current.country);
 const recognition=Math.max(0,Math.min(100,commercialRecognition(current.day,exposure,partners)+popularity));
 refreshSponsorOffers(run,read,current.id,current.day,current.reputation??40,current.mode,countryRegions[current.country],recognition,Number(read('SELECT seed FROM web_career_world WHERE career_id=?',[current.id])?.seed??0));
 const selected=seasons.find(s=>s.number===input.season)||[...seasons].reverse().find(s=>s.startDay<=current.day);
 const periodStart=selected?.startDay??1,next=selected?seasons.find(s=>s.number>selected.number):undefined;
 const periodEnd=Math.min(current.day,next?next.startDay-1:current.day);
 const totals=read(`SELECT COALESCE(SUM(CASE WHEN amount>0 THEN amount ELSE 0 END),0) income,
   COALESCE(SUM(CASE WHEN amount<0 THEN -amount ELSE 0 END),0) expenses FROM web_cash_events WHERE career_id=? AND day BETWEEN ? AND ?`,[current.id,periodStart,periodEnd])!;
 const realized=all(`SELECT day,SUM(CASE WHEN amount>0 THEN amount ELSE 0 END) income,
   SUM(CASE WHEN amount<0 THEN -amount ELSE 0 END) expenses,
   SUM(CASE WHEN category IN ('sponsor','salary','travel') THEN amount ELSE 0 END) operating FROM web_cash_events
   WHERE career_id=? AND day BETWEEN ? AND ? GROUP BY day`,[current.id,Math.max(1,current.day-179),current.day])
   .map(row=>({day:Number(row.day),income:Number(row.income),expenses:Number(row.expenses),operating:Number(row.operating)}));
 const sponsors=all('SELECT * FROM web_sponsors WHERE career_id=? ORDER BY offered_day DESC,id',[current.id]);
 const outstanding=Number(read('SELECT COALESCE(SUM(amount-paid),0) total FROM web_payroll WHERE career_id=?',[current.id])?.total??0);
 const equipmentPlayers=ownedIds(current.id);
 const horizon=current.day+360;
 const schedule:ScheduledCash[]=sponsors.filter(row=>row.state==='accepted'&&sponsorCashOnlyValue(String(row.id),Number(row.payment))>0).flatMap(row=>paymentPeriods(
   Number(row.accepted_day),Number(row.accepted_day)+Number(row.duration)-1,current.day,horizon
 ).map(period=>({day:period.day,income:Math.round(Number(row.payment)*(period.day-period.start+1)/30)})));
 const deals=all(`SELECT c.* FROM web_contracts c WHERE c.career_id=? AND c.end_day>? AND c.start_day<=?
   AND NOT EXISTS(SELECT 1 FROM web_contract_closures x WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day)`,[current.id,current.day,horizon]);
 for(const contract of deals)for(const period of paymentPeriods(Number(contract.start_day),Number(contract.end_day),current.day,horizon)){
   const expense=salaryDue(all,current.id,contract,period.start,period.day);
   const recorded=Number(read('SELECT COALESCE(SUM(amount),0) total FROM web_payroll WHERE career_id=? AND player_id=? AND start_day=? AND due_day BETWEEN ? AND ?',
     [current.id,Number(contract.player_id),Number(contract.start_day),period.start,period.day])?.total??0);
   schedule.push({day:period.day,expense:Math.max(0,expense-recorded)});
 }
 const scopes=new Map<string,string>();
 for(const season of seasons)for(const event of season.editions)scopes.set('award:'+season.number+':'+event.id,event.mode);
 for(const trip of travelRecords(current.id))scopes.set('travel:'+trip.fixtureId,trip.mode);
 result={balance:current.balance,reputation:current.reputation??40,recognition,brandSources:{partners,exposure,popularity},periodStart,periodEnd,seasons:seasons.map(s=>({number:s.number,year:s.year,startDay:s.startDay})),
   income:Number(totals.income),expenses:Number(totals.expenses),result:Number(totals.income)-Number(totals.expenses),
   payroll:Number(read('SELECT COALESCE(SUM(salary),0) total FROM web_current_contracts WHERE career_id=?',[current.id])?.total??0),
   outstanding,projection:cashProjection(current.day,current.balance,outstanding,schedule),realized:realizedCash(current.day,current.balance,realized),
   openingBalance:Number(read('SELECT opening_balance FROM web_finance_state WHERE career_id=?',[current.id])?.opening_balance),
   ledgerTotal:Number(read('SELECT COALESCE(SUM(amount),0) total FROM web_cash_events WHERE career_id=?',[current.id])?.total??0),
   sponsors,equipment:all('SELECT sku,quantity FROM web_equipment_stock WHERE career_id=? ORDER BY sku',[current.id]),
   equipmentPlayers:[...equipmentPlayers],setups:all('SELECT player_id,category,sku,unit FROM web_equipment_setup WHERE career_id=?',[current.id]).filter(row=>equipmentPlayers.has(Number(row.player_id))),
   facilities:all('SELECT kind,level,upgraded_day FROM web_facilities WHERE career_id=?',[current.id]),
   facilityInvestment:Number(read("SELECT COALESCE(-SUM(amount),0) total FROM web_cash_events WHERE career_id=? AND category='facility'",[current.id])?.total??0),
   investments:all("SELECT event_key,day,amount,description FROM web_cash_events WHERE career_id=? AND category IN ('facility','equipment') AND amount<0 ORDER BY day DESC,rowid DESC LIMIT 30",[current.id]),
   transactions:all('SELECT event_key,day,category,amount,description FROM web_cash_events WHERE career_id=? AND day BETWEEN ? AND ? ORDER BY day DESC,rowid DESC',[current.id,periodStart,periodEnd])
     .map(row=>({...row,mode:scopes.get(String(row.event_key))??(row.category==='equipment'?current.mode:undefined)}))};
 }else if(action==='sponsor-accept'){
 acceptSponsor(run,read,input.careerId,input.id,get(input.careerId)?.reputation??40);result=get(input.careerId);
 }else if(action==='sponsor-reject'){
 rejectSponsor(run,read,input.careerId,input.id);result=true;
 }else if(action==='equipment-assign'){
 const current=get(input.careerId);
 if(!current||!Object.hasOwn(equipmentCategories,input.category)||!Number.isSafeInteger(input.playerId)||typeof input.sku!=='string')
   throw Error('Atribuição de equipamento inválida.');
 const athlete=(await readPlayers(current.id)).find(player=>player.id===input.playerId);
 if(!athlete||athlete.status||!ownedIds(current.id).has(athlete.id))throw Error('Atleta indisponível no elenco.');
 atomic(()=>{
   const owned=ownedIds(current.id);
   if(!owned.has(athlete.id))throw Error('Atleta indisponível no elenco.');
   const assignments=all('SELECT player_id,category,sku,unit FROM web_equipment_setup WHERE career_id=?',[current.id]);
   for(const row of assignments)if(!owned.has(Number(row.player_id)))
     run('DELETE FROM web_equipment_setup WHERE career_id=? AND player_id=? AND category=?',[current.id,Number(row.player_id),String(row.category)]);
   const key=[current.id,athlete.id,input.category] as [string,number,string];
   if(!input.sku){
     run('DELETE FROM web_equipment_setup WHERE career_id=? AND player_id=? AND category=?',key);
     return;
   }
   const item=equipmentCatalog.find(row=>row.id===input.sku&&row.mode===athlete.mode&&row.slots.includes(input.category));
   if(!item)throw Error('Este produto é incompatível com o atleta ou a categoria.');
   const stock=Number(read('SELECT quantity FROM web_equipment_stock WHERE career_id=? AND sku=?',[current.id,item.id])?.quantity??0);
   const reserved=new Set(assignments.filter(row=>row.sku===item.id&&row.category===input.category&&Number(row.player_id)!==athlete.id&&owned.has(Number(row.player_id))).map(row=>Number(row.unit)));
   const unit=Array.from({length:stock},(_,index)=>index+1).find(number=>!reserved.has(number));
   if(!unit)throw Error('Nenhuma unidade livre neste inventário.');
   run('INSERT INTO web_equipment_setup VALUES(?,?,?,?,?) ON CONFLICT(career_id,player_id,category) DO UPDATE SET sku=excluded.sku,unit=excluded.unit',[...key,item.id,unit]);
 });
 result=get(current.id);
 }else if(action==='equipment-buy'){
 const current=get(input.careerId),item=equipmentCatalog.find(row=>row.id===input.sku);
 if(!current||!item||!item.price||item.mode!==current.mode||!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>10||
   typeof input.orderId!=='string'||!/^[-a-f0-9]{36}$/.test(input.orderId))throw Error('Compra de equipamento inválida.');
 const cost=item.price*input.quantity,key='equipment:'+input.orderId;
 atomic(()=>{
   if(read('SELECT 1 FROM web_cash_events WHERE career_id=? AND event_key=?',[current.id,key]))return;
   if(input.expectedPrice!==undefined&&input.expectedPrice!==item.price)throw Error('O preço mudou. Confira o valor e confirme novamente.');
   if(get(current.id)!.balance<cost)throw Error('Caixa insuficiente para a compra.');
   const stock=Number(read('SELECT quantity FROM web_equipment_stock WHERE career_id=? AND sku=?',[current.id,item.id])?.quantity??0);
   if(stock+input.quantity>10)throw Error('O inventário aceita até dez unidades por modelo.');
   run('INSERT INTO web_equipment_stock VALUES(?,?,?) ON CONFLICT(career_id,sku) DO UPDATE SET quantity=quantity+excluded.quantity',[current.id,item.id,input.quantity]);
   run('UPDATE careers SET balance=balance-? WHERE id=?',[cost,current.id]);
   recordCash(run,current.id,key,current.day,'equipment',-cost,input.quantity+' × '+item.name+' '+item.label);
 });
 result=get(current.id);
 }else if(action==='facility-upgrade'){
 upgradeFacility(run,read,input.careerId,input.kind,input.expectedLevel);result=get(input.careerId);
 }else if(action==='legacy'){
 const history:Legacy={latest:0,campaigns:[],recordedPhilosophy:!!read('SELECT 1 FROM web_career_philosophy WHERE career_id=?',[input])};
 const awards=new Map<string,number>();
 for(const a of all("SELECT season,competition_id,reputation FROM web_competition_awards WHERE career_id=? AND organization='career'",[input]))
   awards.set(a.season+':'+a.competition_id,Number(a.reputation));
 let next:ReturnType<typeof divisionEntry>;
 each(db,'SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC',[input],row=>{
   const season=JSON.parse(String(row.data)) as Season;
   history.latest=Math.max(history.latest,season.number);
   history.campaigns.push(...summarizeSeason(season,awards,next));
   next=divisionEntry(season);
 });
 result=history;
 }else if(action==='competition-state'){
 if(typeof input!=='string'){
   const season=latestSeason(read,input.careerId);
   result={seasons:season?[season]:[]};
 }else{
 const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC',[input]).map(row=>JSON.parse(String(row.data)) as Season);
 const current=get(input);
 result={seasons,...(current?{rankings:buildCompetitionRankings(seasons,current,await careerCatalog(input))}:{}),
   config:validateCompetitionConfig(JSON.parse(String(read('SELECT data FROM web_competition_config WHERE career_id=?',[input])?.data??JSON.stringify(defaultCompetitionConfig)))),
   awards:all('SELECT * FROM web_competition_awards WHERE career_id=? ORDER BY season DESC,day DESC,competition_id',[input])};
 }
 }else if(action==='competition-config'){
 const config=validateCompetitionConfig(input.config);
 run('INSERT INTO web_competition_config VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET data=excluded.data',[input.careerId,JSON.stringify(config)]);result=true;
 }else if(action==='start-season'){
 result=await startSeason(input);
 }else if(action==='enroll-competition'){
 const current=get(input.careerId),players=await marketPlayers(input.careerId);
 if(!current)throw Error('Carreira não encontrada.');
 atomic(()=>{
   const season=latestSeason(read,input.careerId),event=season?.editions.find(e=>e.id===input.id);
   const own=season?.editions.flatMap(e=>e.participants).find(p=>p.id==='career');
   if(!season||!event?.entryWindow||!own)throw Error('Torneio opcional não encontrado.');
   if(!event.participants.some(p=>p.id==='career')){
     const side=competitionSide(own,players,event,current.day,current.id);
     matchStrength(side,event.mode,current.day);
     if(event.importRegion&&mobaImports(side.lineup,event.importRegion)>regionalPolicies[event.importRegion].limit)
       throw Error('A escalação supera o limite de importados do torneio.');
     if(optionalEventDays(event).some(day=>read('SELECT 1 FROM web_training_events WHERE career_id=? AND mode=? AND day=?',[current.id,event.mode,day])))
       throw Error('Há treinamento agendado em uma das datas do torneio.');
     enrollOptionalEvent(season,event.id,current.day,own);
     run('UPDATE web_competition_seasons SET data=? WHERE career_id=? AND number=?',[JSON.stringify(season),current.id,season.number]);
   }
   result=season;
 });
 }else if(action==='play-competition'){
 const season=latestSeason(read,input.careerId),current=get(input.careerId)!;
 const edition=season?.editions.find(e=>e.fixtures.some(g=>g.id===input.id)),game=edition?.fixtures.find(g=>g.id===input.id);
 if(!season||!edition||!game||!current)throw Error('Confronto não encontrado.');
 if(game.result||game.status==='completed')throw Error('Este confronto já foi concluído.');
 if(!isScheduledFixture(game))throw Error('Este confronto não está disponível.');
 if(game.home!=='career'&&game.away!=='career')throw Error('Os confrontos da IA são automáticos.');
 const catalog=await careerCatalog(input.careerId);let players=await marketPlayers(input.careerId);
 const seed=Number(db.selectValue('SELECT seed FROM web_career_world WHERE career_id=?',[input.careerId]));
 atomic(()=>{
   players=maintainRosters(players,catalog,ownedIds(input.careerId),current.day,aiHiring(input.careerId,current.day),aiPriority(input.careerId));
   const loans=loansFor(current.id);
   lockCompetitionRosters(season,current.day,(day,event)=>registrationIds(current.id,day,loans,players,event.mode),day=>loanPlayers(players,loans,day));
   const teams=[game.home,game.away].map(id=>competitionSide(edition.participants.find(p=>p.id===id)!,players,edition,current.day,input.careerId)) as [MatchSide,MatchSide];
   if(game.away==='career'&&current.uniforms?.away)teams[1].uniform=current.uniforms.away;
   const submitted=teams.find(team=>team.id==='career')!;
   if(!input.forfeit&&!checkCompetitionStarters(edition,submitted.lineup).valid)
     throw Error('A escalação contém atletas inelegíveis ou funções sem titular. Confira a inscrição e as reservas no elenco.');
   const booking=travelRecords(current.id).find(row=>row.fixtureId===game.id&&!row.applied&&isTripScheduled(row,season));
   if(booking&&!input.forfeit&&current.day>=booking.matchDay){
     const own=teams.find(team=>team.id==='career')!;
     const updates=new Map(own.lineup.map(slot=>{
       const condition=playerCondition(slot.player,current.day);
       const athlete={...slot.player,condition:{...condition,day:current.day,fatigue:Math.min(100,condition.fatigue+booking.fatigue)}};
       slot.player=athlete;
       return [athlete.id,athlete];
     }));
     players=players.map(player=>updates.get(player.id)??player);
     run('UPDATE web_travel_bookings SET applied=1 WHERE career_id=? AND fixture_id=?',[current.id,game.id]);
   }
   lockMeta(current.id,edition);
   const series=playCompetitionFixture(season,input.id,current.day,teams,seed,{strategy:input.strategy,ban:input.ban,veto:input.veto},input.forfeit===true);
   for(const [i,map] of series.maps.entries())players=applyMatchConditions(players,map,true,game.id+':'+i);
   players=recordSeries(players,edition,series);
   if(!series.administrative)players=recordPartnerships(players,series.maps,game.id,current.day);
   players=processAI(season,current.day,players,input.careerId,ownedIds(input.careerId),seed,catalog);
   writeMarketPlayers(input.careerId,players);
 });
 result={career:get(input.careerId),season};
 }else if(action==='travel-state'||action==='travel-policy'||action==='travel-book'){
   const current=get(input.careerId);
   if(!current)throw Error('Carreira não encontrada.');
   if(action==='travel-policy'){
     const policy=validateTravelPolicy(input.policy,current.mode);
     if(policy.mode==='automatic'&&!logisticsReady(current.id))throw Error('A automação exige um centro de treinamento de nível 1 para a coordenação operacional.');
     run('INSERT INTO web_travel_policy VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET data=excluded.data',[current.id,JSON.stringify(policy)]);
     result=policy;
   }else{
     const bookings=travelRecords(current.id),season=latestSeason(read,current.id);
     const options=travelOptions(current,season,current.day,bookings);
     if(action==='travel-book'){
       const trip=options.find(item=>item.fixtureId===input.fixtureId&&item.standard===input.standard);
       if(!trip)throw Error('Viagem indisponível, já reservada ou em conflito com outro compromisso.');
       if(input.total!==trip.total)throw Error('O custo mudou. Atualize a cotação antes de reservar.');
       if(input.matchDay!==trip.matchDay)throw Error('A data mudou. Atualize a cotação antes de reservar.');
       atomic(()=>{
         if(!recordTravel(run,read,current.id,trip,current.day,false,trip.total))throw Error('Saldo insuficiente ou viagem já reservada.');
       });
       result=get(current.id);
     }else{
       const policy=travelPolicy(current),recommendations:Partial<Record<keyof NonNullable<TravelPolicy['recommend']>,string>>={};
       const currentContracts=contractsFor(current.id).filter(contract=>!contract.academy);
       const count=(sql:string,bind:(string|number)[])=>Number(read(sql,bind)?.n??0);
       if(policy.recommend?.training){
         const upcoming=count("SELECT COUNT(*) n FROM web_training_events WHERE career_id=? AND mode=? AND day BETWEEN ? AND ? AND done=0",[current.id,current.mode,current.day,current.day+6]);
         recommendations.training=upcoming?`${upcoming} atividade(s) de treino nos próximos sete dias. Revise as datas.`:'Nenhum treino planejado para os próximos sete dias.';
       }
       if(policy.recommend?.lineup){
         const missing=Math.max(0,5-currentContracts.filter(contract=>contract.starter).length);
         recommendations.lineup=missing?`${missing} vaga(s) entre os titulares. Consulte os reservas elegíveis.`:'O elenco principal tem cinco vagas preenchidas. Confira a cobertura.';
       }
       if(policy.recommend?.scouting)recommendations.scouting=`${watched(current.id).length} atleta(s) da ranked acompanhados.`;
       if(policy.recommend?.market){
         const pending=actionableOffers(current.id,current.day).length;
         recommendations.market=`${pending} proposta(s) ou contraproposta(s) válidas para revisar.`;
       }
       if(policy.recommend?.equipment){
         const equipped=new Set(all('SELECT DISTINCT player_id FROM web_equipment_setup WHERE career_id=?',[current.id]).map(row=>Number(row.player_id)));
         recommendations.equipment=`${currentContracts.filter(contract=>!equipped.has(contract.player_id)).length} atleta(s) do elenco principal sem item atribuído.`;
       }
       result={options,bookings:bookings.map(trip=>({...trip,scheduled:isTripScheduled(trip,season)})),
         policy,recommendations,logisticsReady:logisticsReady(current.id),balance:current.balance};
     }
   }
 }else if(action==='calendar'){
 result=db.selectObjects('SELECT player_id, due_day, amount, paid FROM web_payroll WHERE career_id=? ORDER BY due_day DESC,player_id',[input]);
 }else if(action==='match-archive'){
 const {careerId,kind}=input,offset=Math.max(0,Number(input.page)||0)*archivePageSize;
 if(!Number.isSafeInteger(offset)||!['official','friendly','scrim'].includes(kind))throw Error('Consulta de histórico inválida.');
 const seasons=all('SELECT number FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC',[careerId]).map(row=>Number(row.number));
 const season=input.season??seasons[0]??0;
 if(kind==='official'){
   const data=read('SELECT data FROM web_competition_seasons WHERE career_id=? AND number=?',[careerId,season]);
   const rows=data?officialMatchArchive(JSON.parse(String(data.data))):[];
   result={season,seasons,rows:rows.slice(offset,offset+archivePageSize),more:rows.length>offset+archivePageSize};
 }else{
   const source=kind==='friendly'?'web_matches':'web_training_events';
   const id=kind==='friendly'?'id':"mode||':'||day";
   const rows=all(`SELECT ${id} id,day,mode,json_extract(result,'$.teams[0].name') home,
     json_extract(result,'$.teams[1].name') away,json_extract(result,'$.score') score,
     json_extract(result,'$.practiceMaps[#-1].teams[1].name') lastOpponent,
     json_array_length(result,'$.practiceMaps') extra,
     json_extract(result,'$.winner')+(SELECT SUM(json_extract(value,'$.winner')) FROM json_each(result,'$.practiceMaps')) losses FROM ${source}
     WHERE career_id=? AND result IS NOT NULL AND result<>'' ORDER BY day DESC,id LIMIT ? OFFSET ?`,[careerId,archivePageSize+1,offset]);
   result={seasons,season,more:rows.length>archivePageSize,rows:rows.slice(0,archivePageSize).map(({extra,lastOpponent,losses,...row})=>({
     ...row,kind,label:kind==='friendly'?'Amistoso':extra?'Scrim · mapas':'Scrim',
     away:lastOpponent&&lastOpponent!==row.away?row.away+' / '+lastOpponent:row.away,
     score:extra?[Number(extra)+1-Number(losses),Number(losses)]:JSON.parse(String(row.score))}))};
 }
 }else if(action==='match-archive-record'){
 const {careerId,id,kind}=input;
 const row=kind==='friendly'?read('SELECT result FROM web_matches WHERE career_id=? AND id=?',[careerId,id]):
   kind==='scrim'?read("SELECT result FROM web_training_events WHERE career_id=? AND mode||':'||day=?",[careerId,id]):undefined;
 if(!row?.result)throw Error('Registro de partida indisponível.');
 result=JSON.parse(String(row.result));
 }else if(action==='matches'){
 result=typeof input==='string'?all('SELECT id,opponent_team_id,mode,day,result FROM web_matches WHERE career_id=? ORDER BY day DESC,rowid DESC LIMIT 100',[input])
   .map(row=>({...row,result:row.result?JSON.parse(String(row.result)):null})):
   all("SELECT id,opponent_team_id,mode,day,NULL result FROM web_matches WHERE career_id=? AND result=''",[input.careerId]);
 }else if(action==='prepare-match'||action==='preview-friendly'){
 const friendlyCareer=get(input.careerId)!;
 if(read('SELECT 1 FROM web_training_events WHERE career_id=? AND mode=? AND day=?',[input.careerId,friendlyCareer.mode,friendlyCareer.day]))
   throw Error('Já existe uma atividade de treinamento nesta data.');
 if(opponentBusy(input.careerId,friendlyCareer.mode,input.opponentId,friendlyCareer.day))throw Error('O adversário tem uma partida oficial nessa data.');
 if(read("SELECT 1 FROM web_matches WHERE career_id=? AND result=''",[input.careerId]))throw Error('Já há uma partida pendente.');
 await matchContext(input.careerId,input.opponentId,undefined,undefined,action==='preview-friendly'?readPlayers:marketPlayers);
 if(action==='preview-friendly')result=true;
 else{
 const matchId=crypto.randomUUID();
 prepareMatch(run,read,input.careerId,matchId,input.opponentId,crypto.getRandomValues(new Uint32Array(1))[0]);
 result={...read('SELECT id,opponent_team_id,mode,day FROM web_matches WHERE id=?',[matchId]),result:null};
 }
 }else if(action==='cancel-match'){
 run("DELETE FROM web_matches WHERE career_id=? AND id=? AND result=''",[input.careerId,input.id]);result=true;
 }else if(action==='play-match'){
 const friendlyCareer=get(input.careerId)!;
 if(read('SELECT 1 FROM web_training_events WHERE career_id=? AND mode=? AND day=?',[input.careerId,friendlyCareer.mode,friendlyCareer.day]))
   throw Error('Já existe uma atividade de treinamento nesta data.');
 const match=read('SELECT opponent_team_id,result FROM web_matches WHERE career_id=? AND id=?',[input.careerId,input.id]);
 if(!match)throw Error('Partida não encontrada.');
 if(match.result)throw Error('Esta partida já foi concluída.');
 const {sides,players}=await matchContext(input.careerId,String(match.opponent_team_id));
 const rules=rulesOn(input.careerId,friendlyCareer.mode as Mode,friendlyCareer.day);
 const completed=completeMatch(run,read,input.careerId,input.id,sides,result=>writeMarketPlayers(input.careerId,applyMatchConditions(players,result,true,"friendly:"+input.id)),{strategy:input.strategy,mapId:input.mapId,ban:input.ban,rules});
 result={career:get(input.careerId),result:completed};
 }else if(action==='timeline'||action==='player-milestones'){
 const personal=action==='player-milestones';
 const careerId=personal?input.careerId:input;
 if(personal&&!Number.isSafeInteger(input.playerId))throw Error('Atleta inválido.');
 const rows=db.selectObjects(`SELECT * FROM (
   SELECT start_day AS day,player_id,'hired' AS kind FROM web_contracts WHERE career_id=?
   UNION ALL SELECT end_day+1,player_id,'expired' FROM web_contracts c
     WHERE career_id=? AND end_day<(SELECT day FROM careers WHERE id=?)
       AND NOT EXISTS(SELECT 1 FROM web_contract_closures x WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day)
   UNION ALL SELECT day,player_id,'starter' FROM web_lineup_history WHERE career_id=?
   UNION ALL SELECT day,player_id,kind FROM web_market_moves WHERE career_id=? AND kind IN ('sold','released','renewed')
   UNION ALL SELECT day,0,'match' FROM web_matches WHERE career_id=? AND result<>''
   ) ${personal?'WHERE player_id=?':''} ORDER BY day DESC,player_id,kind ${personal?'':'LIMIT 200'}`,
   personal?[careerId,careerId,careerId,careerId,careerId,careerId,input.playerId]:[careerId,careerId,careerId,careerId,careerId,careerId]);
 if(!personal)result=rows;
 else{
   const events:PlayerMilestone[]=rows.map(row=>({day:Number(row.day),kind:'Vínculo',text:rosterEventNames[row.kind as keyof typeof rosterEventNames]}));
   const today=get(careerId)!.day;
   for(const loan of loansFor(careerId).filter(row=>row.player_id===input.playerId&&row.start_day<=today)){
     const direction=loan.origin==='career'?'cedido a ':'recebido de ';
     events.push({day:loan.start_day,kind:'Vínculo',text:'Empréstimo · '+direction+loan.club});
     if(loan.end_day<today)events.push({day:loan.end_day+1,kind:'Vínculo',text:'Retorno do empréstimo · '+loan.club});
   }
   for(const row of all("SELECT id,result FROM web_matches WHERE career_id=? AND result<>'' AND EXISTS(SELECT 1 FROM json_each(result,'$.stats') WHERE json_extract(value,'$.playerId')=?)",[careerId,input.playerId])){
     const match=JSON.parse(String(row.result)) as MatchResult;
     if(participated(match,input.playerId))events.push({id:`friendly:${row.id}`,day:match.day,kind:'Partida',text:`Amistoso · ${match.teams[0].name} × ${match.teams[1].name}${match.mvp===input.playerId?' · MVP':''}`});
   }
   const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=?',[careerId]).map(row=>JSON.parse(String(row.data)) as Season);
   result=[...events,...competitionMilestones(seasons,input.playerId)];
 }
 }else if(action==='advance-plan'){
   const current=get(input.careerId);
   if(!current||current.day!==input.expectedDay)throw Error('O calendário mudou. Confira a data da carreira.');
   const {id,day}=current,season=latestSeason(read,id);
   const stops=sportingDeadlines(season,day);
   const sponsors=all("SELECT state,accepted_day,duration,expires_day,min_reputation FROM web_sponsors WHERE career_id=? AND state IN ('pending','accepted')",[id]);
   const sponsorship=sponsorDeadline(sponsors as unknown as Parameters<typeof sponsorDeadline>[0],day,current.reputation??40);
   for(const decision of inboxDecisions(current,season?[season]:[],true)){
     if(decision.id.startsWith('sponsor:')){
       if(!sponsorship||decision.deadline!==sponsorship.deadline)continue;
       decision.target=decision.id;
     }
     stops.push(decision);
   }
   for(const row of all("SELECT id,day FROM web_matches WHERE career_id=? AND result=''",[id]))
     stops.push({id:'friendly:'+row.id,deadline:Number(row.day),label:'Amistoso preparado',target:'friendly'});
   for(const row of all("SELECT mode,day,data FROM web_training_events WHERE career_id=? AND day>=? AND done=0 ORDER BY day",[id,day])){
     const slot=JSON.parse(String(row.data)) as TrainingSlot;
     stops.push({id:'training:'+row.mode+':'+row.day,deadline:Number(row.day),label:activityNames[slot.kind],target:'training'});
   }
   for(const trial of all("SELECT player_id,end_day FROM web_tryouts WHERE career_id=? AND ((state='active' AND end_day>=?) OR (state='completed' AND end_day=?))",[id,day,day]))
     stops.push({id:'trial:'+trial.player_id,deadline:Number(trial.end_day),playerId:Number(trial.player_id),label:'Fim do período de testes',target:'academy'});
   for(const loan of activeLoans(loansFor(id),day))
     stops.push({id:'loan:'+loan.player_id,deadline:loan.end_day,playerId:loan.player_id,label:'Fim do empréstimo',target:'market'});
   const bookings=travelRecords(id);
   if(travelPolicy(current).mode!=='automatic'){
     const seen=new Set<string>();
     for(const trip of travelOptions(current,season,day,bookings).sort((a,b)=>a.departure-b.departure)){
       if(seen.has(trip.fixtureId))continue;
       seen.add(trip.fixtureId);
       stops.push({id:'trip:'+trip.fixtureId,deadline:trip.departure,label:'Viagem · '+trip.edition,target:'operations'});
     }
   }
   result=stops.sort((a,b)=>a.deadline-b.deadline||Number(!!b.fixtureId)-Number(!!a.fixtureId)||a.id.localeCompare(b.id));
 }else if(action==='advance'){
 const observe=(self as typeof self & {observeCalendarStage?:(stage:string,milliseconds:number)=>void}).observeCalendarStage;
 let lastTime=observe?performance.now():0;
 const checkpoint=(stage:string)=>{
   if(!observe)return;
   const now=performance.now();
   observe(stage,now-lastTime);
   lastTime=now;
 };
 if(![1,7,30].includes(input.days))throw Error('Escolha 1, 7 ou 30 dias.');
 const advancingCareer=get(input.careerId);
 if(!advancingCareer)throw Error('Carreira não encontrada.');
 if(advancingCareer.day!==input.expectedDay)throw Error('O calendário já foi atualizado. Confira a nova data.');
 const marketCatalog=await careerCatalog(input.careerId);
 const commercialProfiles=aiCommercialProfiles(marketCatalog);
 let competition=latestSeason(read,input.careerId);
 if(!competition&&advancingCareer.createdVersion===careerCreationVersion&&advancingCareer.entry)
   competition=await startSeason(input.careerId);
 const seasonLoans=loansFor(input.careerId);
 const strategyPlans=managementPlans(all,input.careerId);
 const managementPriority=managementCandidateScore(strategyPlans);
 let solo=read('SELECT start_day,end_day FROM web_solo_seasons WHERE career_id=? ORDER BY start_day DESC LIMIT 1',[input.careerId]);
 const observedRanked=new Set(watched(input.careerId));
 const regionalTeams=new Map(marketCatalog.teams.filter(team=>marketCatalog.leagues.some(league=>league.id===team.league&&league.discipline==='MOBA')).map(team=>[team.id,leagueMobaRegion(team.league)]));
 const careerRegion=importRegionFor(input.careerId,competition);
 let {days,stoppedAt}=planCompetitionAdvance(competition,input.expectedDay,input.days);
 if(!days)throw Error('Nenhum dia avançado. Dispute o confronto pendente antes de avançar.');
 let players=await marketPlayers(input.careerId);
 const seed=Number(db.selectValue('SELECT seed FROM web_career_world WHERE career_id=?',[input.careerId]));
 class NewFixtureDeadline extends Error{
   readonly fixture:NonNullable<typeof stoppedAt>;
   constructor(fixture:NonNullable<typeof stoppedAt>){super('Novo compromisso oficial');this.fixture=fixture;}
 }
 const advanceTo=()=>advanceCareerDay(run,read,all,input.careerId,input.expectedDay,days,(from,to)=>{
   const mode=advancingCareer.mode as Mode;
   if(!read('SELECT 1 FROM web_meta_releases WHERE career_id=? LIMIT 1',[input.careerId]))remember(input.careerId,patchAt(mode,from,seed));
   for(const patch of betweenPatches(mode,from+1,to,seed)){
     remember(input.careerId,patch);
     recordNews(run,read,input.careerId,{id:'patch:'+patch.version,day:patch.day,category:'Campeonatos',origin:'patch',mode,kind:'confirmed',channel:'public',
       title:patch.version+' · '+patch.kind,summary:patch.notes.slice(0,3).join(' · '),content:patch.notes.join('\n')});
   }
   run("UPDATE web_negotiations SET state='expired' WHERE career_id=? AND expires_day<? AND state IN ('accepted','counter')",[input.careerId,to]);
   const contracts=all(`SELECT player_id,start_day,salary,starter,MIN(end_day,COALESCE((SELECT day-1 FROM web_contract_closures x
     WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day),end_day)) end_day
     FROM web_contracts c WHERE career_id=? AND start_day<=? AND end_day>=?`,[input.careerId,to,from])
     .map(row=>({player_id:Number(row.player_id),start_day:Number(row.start_day),end_day:Number(row.end_day),starter:!!row.starter,salary:Number(row.salary)})).filter(c=>c.end_day>=from);
   const training=new Map(trainingRows(input.careerId)
     .map(row=>[Number(row.player_id),row as unknown as PlayerTraining]));
   const facilityLevels=Object.fromEntries(all('SELECT kind,level FROM web_facilities WHERE career_id=?',[input.careerId]).map(row=>[String(row.kind),Number(row.level)])) as Partial<FacilityLevels>;
   const coach=!!read('SELECT 1 FROM web_youth_coach WHERE career_id=?',[input.careerId]);
   const academy=new Set([...training].filter(([,row])=>row.academy).map(([id])=>id));
   const gear=all('SELECT player_id,category,sku,unit FROM web_equipment_setup WHERE career_id=?',[input.careerId]) as unknown as EquipmentAssignment[];
   const needsBaseline=new Set([...academy].filter(id=>!read('SELECT 1 FROM web_academy_snapshots WHERE career_id=? AND player_id=? LIMIT 1',[input.careerId,id])));
   recordAcademy(input.careerId,from,players,needsBaseline);
   const activeTryouts=all("SELECT player_id,start_day,end_day FROM web_tryouts WHERE career_id=? AND state='active'",[input.careerId]);
   const legacy=new Set(all(`SELECT player_id FROM web_imported_players p WHERE career_id=? AND member=1
     AND NOT EXISTS(SELECT 1 FROM web_contracts c WHERE c.career_id=p.career_id AND c.player_id=p.player_id)`,[input.careerId]).map(row=>Number(row.player_id)));
   const plansFor=(id:number):TrainingPlan[]=>{
     const config=training.get(id),focus=config?.focus??'balanced';
     const efficiency=trainingEfficiency(facilityEfficiency(facilityLevels,!!config?.academy),coach&&!!config?.academy,setupTraining(advancingCareer.mode as Mode,gear,id));
     return legacy.has(id)?[{focus,fromDay:config?.changed_day??1,toDay:to,efficiency}]:contracts.filter(c=>c.player_id===id)
       .map(c=>({focus,fromDay:Math.max(config?.changed_day??1,c.start_day),toDay:c.end_day,efficiency}));
   };
   const trainingPlans=new Map([...new Set([...legacy,...contracts.map(c=>c.player_id)])].map(id=>[id,plansFor(id)]));
   const noTraining:TrainingPlan[]=[];
   players=players.map(player=>withPersonalObjective(player,from+1));
   const annual=seasonBoundaries(from,to);
   const anniversary=nextAnniversary(advancingCareer.foundedDay,from+1);
   if(anniversary&&anniversary.day<=to)recordNews(run,read,input.careerId,{id:'anniversary:'+anniversary.day,day:anniversary.day,category:'Organizações',kind:'confirmed',channel:'public',organizationId:'career',origin:'anniversary',title:advancingCareer.name+' celebra '+anniversary.age+(anniversary.age===1?' ano':' anos'),summary:'Aniversário de fundação da organização.'});
   // Cada tentativa tem sua própria referência. Uma reversão descarta também o cache.
   const growthMarks=new Map<number,number>();
   checkpoint('preparação');
   for(let day=from+1;day<=to;day++){
     if(competition&&lockCompetitionRosters(competition,day,(cutoff,event)=>registrationIds(input.careerId,cutoff,seasonLoans,players,event.mode),cutoff=>loanPlayers(players,seasonLoans,cutoff)))
       persistSeason(run,read,input.careerId,competition,day);
     if(!solo||day>Number(solo.end_day)){
       if(solo){
         run("UPDATE web_solo_seasons SET final=? WHERE career_id=? AND start_day=? AND final=''",
           [JSON.stringify(soloStandings(players)),input.careerId,Number(solo.start_day)]);
         players=resetSoloPoints(players);
       }
       solo={start_day:day,end_day:day+soloSeasonDays-1};
       run('INSERT INTO web_solo_seasons(career_id,start_day,end_day) VALUES(?,?,?)',[input.careerId,day,Number(solo.end_day)]);
     }
     if(day%7===0){
       const rules=rulesOn(input.careerId,mode,day);
       const squad=new Set([...trainingPlans].filter(([,plans])=>plans.some(plan=>plan.fromDay<=day&&day<=plan.toDay)).map(([id])=>id));
       for(const loan of activeLoans(seasonLoans,day)){
         if(loan.destination==='career')squad.add(loan.player_id);
         else squad.delete(loan.player_id);
       }
       players=players.map(p=>p.mode===mode&&!p.status&&squad.has(p.id)?practiceMeta(p,rules):p);
     }
     const beforeDevelopment=players;
     const monthly=(day-1)%30===0;
     const adaptation=new Map(contracts.filter(c=>c.start_day<=day&&c.end_day>=day&&[30,60].includes(day-c.start_day)).map(c=>[c.player_id,c]));
     if(monthly||adaptation.size)players=players.map(player=>{
       let updated=monthly?developPlayer(player,day-1,day,trainingPlans.get(player.id)??noTraining,true):player;
       const contract=adaptation.get(player.id);
       if(contract)updated=applyAdaptation(updated,contract,day,seed);
       return monthly?observeOverall(updated,day):updated;
     });
     if(players.some(player=>player.aiContractEnd===day-1))players=players.map(player=>{
       if(player.aiContractEnd!==day-1||!player.organization||!player.team||player.status||player.organization==='career')return player;
       aiReleasePayroll(run,input.careerId,player.organization,player);
       return {...player,organization:null,team:null,aiContractEnd:undefined,aiContractSalary:undefined,
         history:[{day,description:'Encerrou o contrato com a organização.'},...(player.history??[])]};
     });
     if(day%30===0){syncAiAccounts(run,read,all,input.careerId,players,marketCatalog.organizations.map(org=>org.id),day);payAiSalaries(run,all,input.careerId,day,commercialProfiles);}
     const currentLoans=activeLoans(seasonLoans,day);
     const loaned=new Set(currentLoans.map(row=>row.player_id));
     if(annual.includes(day))players=renewWorld(players,seed,day,[...contracts,...currentLoans,...activeTryouts.map(t=>({player_id:Number(t.player_id),start_day:Number(t.start_day),end_day:Number(t.end_day)}))],aiHiring(input.careerId,day),managementPriority,marketCatalog.teams);
     const protectedIds=new Set([...legacy,...contracts.filter(c=>c.start_day<=day&&c.end_day>=day).map(c=>c.player_id)]);
     recordDevelopmentNews(run,read,{...advancingCareer,day},beforeDevelopment,players,day,protectedIds,growthMarks);
     players=processMoodEvent(run,read,input.careerId,players,protectedIds,day,seed);
     checkpoint('desenvolvimento e rotinas diárias');
     if(competition?.editions.some(e=>e.fixtures.some(g=>isScheduledFixture(g)&&g.day<=day&&g.home!=='career'&&g.away!=='career'))){
       players=maintainRosters(players,marketCatalog,protectedIds,day,aiHiring(input.careerId,day),managementPriority);
       players=processAI(competition,day,players,input.careerId,protectedIds,seed,marketCatalog);
       const deadline=planCompetitionAdvance(competition,from,to-from).stoppedAt;
       checkpoint('competições');
       if(deadline)throw new NewFixtureDeadline(deadline);
     }
     if(day%28===0){
       const fixtures=contractFixtures(competition,day,day-84),indexed=new Map(players.map(player=>[player.id,player]));
       const reviewed=new Set<number>();
       for(const contract of contracts){
         const athlete=indexed.get(contract.player_id);
         if(!athlete||day<contract.start_day||day>contract.end_day)continue;
         const key=[input.careerId,contract.player_id,contract.start_day];
         const expectation=read('SELECT squad_role,promised_day FROM web_contract_expectations WHERE career_id=? AND player_id=? AND start_day=?',key);
         const context={start:contract.start_day,end:contract.end_day,starter:contract.starter,academy:academy.has(athlete.id),
           promise:Number(expectation?.promised_day??contract.start_day),role:expectation?.squad_role as SquadRole|undefined,reputation:advancingCareer.reputation};
         const reviewedPlayer=reviewAmbition(reviewTime(athlete,day,context,fixtures,seasonLoans),day,context);
         reviewed.add(athlete.id);
         indexed.set(athlete.id,reviewedPlayer);
         const objective=reviewedPlayer.personalObjective;
         const previous=read('SELECT day,state FROM web_renewal_requests WHERE career_id=? AND player_id=? AND start_day=? ORDER BY day DESC LIMIT 1',key);
         if(previous?.state==='pending')continue;
         const lastRenewal=read("SELECT MAX(day) day FROM web_market_moves WHERE career_id=? AND player_id=? AND day>=? AND kind='renewed'",key);
         const since=Math.max(contract.start_day,Number(lastRenewal?.day??0),Number(previous?.day??0));
         if(day-since<90)continue;
         const baseline=renewalBaseline(athlete.developmentHistory??[],athlete.role,athlete.mode,since,day);
         if(!baseline)continue;
         const participation=contractParticipation(fixtures,athlete.id,athlete.mode,Math.max(since+1,day-59),seasonLoans);
         const gain=Math.round((athlete.overall-baseline.overall)*100)/100;
         const benchmark=terms(athlete.overall).salary;
         if(renewalGrounds({...participation,gain,elapsed:day-since,salary:contract.salary,benchmark})&&
            (!expectation||expectationDelta(expectation.squad_role as SquadRole,participation,!!training.get(athlete.id)?.academy,objective)>=0)&&
            (objective!=='stability'||contract.end_day-day<=180||gain>=4)){
           run("INSERT OR IGNORE INTO web_renewal_requests VALUES(?,?,?,?,?,?,?,?,'pending')",
             [...key,day,gain,participation.played,participation.available,benchmark]);
         }
       }
       players=Array.from(indexed.values(),p=>reviewed.has(p.id)||legacy.has(p.id)?p:reviewAmbition(p.playingTime?{...p,playingTime:undefined}:p,day));
     }
     checkpoint('contratos');
     if(day%marketLimits.interval===0&&!read('SELECT 1 FROM web_ai_market_days WHERE career_id=? AND day=?',[input.careerId,day])){
       const id=input.careerId;
       run('INSERT INTO web_ai_market_days VALUES(?,?)',[id,day]);
       const owners=new Map([...protectedIds].map(playerId=>[playerId,(contracts.find(c=>c.player_id===playerId&&c.end_day>=day)?.end_day??day+365)-day]));
       const blocked=new Set(activeBids(id,day).map(row=>Number(row.player_id)));
       for(const playerId of loaned)blocked.add(playerId);
       const accounts=new Map(all('SELECT organization,balance,arrears,payroll FROM web_ai_finances WHERE career_id=?',[id])
         .map(row=>[String(row.organization),{balance:Number(row.balance),arrears:Number(row.arrears),payroll:Number(row.payroll)}]));
       const plans=marketManagement({plans:strategyPlans,accounts},marketCatalog,players);
       const bids=marketApproaches(players,marketCatalog,owners,competitiveEvidence(competition,day),approaches(id,day),seed,day,
         (org,player,fee)=>aiCanBuy(read,id,org,player,fee),marketLimits,blocked,{plans,accounts});
       const indexed=new Map(players.map(player=>[player.id,player]));
       let changed=false;
       for(const bid of bids){
         const athlete=indexed.get(bid.playerId)!;
         if(bid.seller==='career'){
           run('INSERT INTO web_ai_approaches VALUES(?,?,?,?,?)',[id,day,bid.organization,bid.playerId,JSON.stringify(bid)]);
           continue;
         }
         const available=[...indexed.values()].filter(player=>player.id!==athlete.id&&!loaned.has(player.id)&&
           !owners.has(player.id)&&player.team===athlete.team&&!player.status);
         const region=athlete.mode==='MOBA'&&athlete.team&&competition?.editions.some(edition=>edition.importRegion&&edition.participants.some(team=>team.id===athlete.team))?regionalTeams.get(athlete.team):undefined;
         const covered=available.some(player=>player.role===athlete.role)&&(!region||eligibleMobaLineup(available.map(player=>({player,role:player.role,startDay:day})),region).length===5);
         const seller=read('SELECT balance,arrears,payroll FROM web_ai_finances WHERE career_id=? AND organization=?',[id,bid.seller]);
         const asking=rivalAskingPrice(athlete,available,day,plans.get(bid.seller),
           seller?{balance:Number(seller.balance),arrears:Number(seller.arrears),payroll:Number(seller.payroll)}:undefined);
         if(!seller||athlete.organization!==bid.seller||blocked.has(athlete.id))bid.decision='vinculo';
         else if(!covered||asking===undefined)bid.decision='elenco';
         else if(bid.fee<asking)bid.decision='preco';
         else if(!aiCanBuy(read,id,bid.organization,athlete,bid.fee))bid.decision='orcamento';
         if(bid.decision)bid.state='declined';
         else{
           aiPurchase(run,read,id,bid.organization,athlete,bid.fee,day);
           aiReceiveTransfer(run,id,bid.seller,athlete,bid.fee,'ai:'+bid.organization+':'+athlete.id+':'+day,day);
           const contract=terms(athlete.overall);
           bid.state='signed';bid.salary=contract.salary;bid.contractEnd=day+contract.days-1;
           indexed.set(athlete.id,{...athlete,organization:bid.organization,team:bid.team,aiContractEnd:bid.contractEnd,aiContractSalary:bid.salary,aiTransferredOn:day,aiTransferFrom:bid.seller,
             ...talentMove(athlete,day,bid.organization,'Transferido para '+bid.name+'.',marketCatalog.teams.find(t=>t.id===bid.team)?.tier,true)});
           changed=true;
         }
         run('INSERT INTO web_ai_approaches VALUES(?,?,?,?,?)',[id,day,bid.organization,bid.playerId,JSON.stringify(bid)]);
       }
       if(changed)players=[...indexed.values()];
     }
     checkpoint('mercado');
     if(competition&&day>=competition.startDay&&competition.editions.some(edition=>edition.importRegion)){
       const assigned=new Map(currentLoans.map(loan=>[loan.player_id,loan.destination]));
       players=players.map(player=>{
         if(player.mode!=='MOBA'||player.status||training.get(player.id)?.academy)return player;
         const team=assigned.get(player.id)??(protectedIds.has(player.id)?'career':player.team);
         const region=team==='career'?careerRegion:team?regionalTeams.get(team):undefined;
         if(!region||(player.mobaTenure?.[region]??0)>=regionalPolicies[region].days)return player;
         return {...player,mobaTenure:{...player.mobaTenure,[region]:(player.mobaTenure?.[region]??0)+1}};
       });
     }
     if(day%7===0)recordRanked(input.careerId,players,new Set([...observedRanked,
       ...activeTryouts.filter(row=>Number(row.end_day)>=day).map(row=>Number(row.player_id))]),day);
     if(monthly)recordAcademy(input.careerId,day,players,new Set([...academy].filter(id=>protectedIds.has(id))));
     for(const evaluation of activeTryouts.filter(row=>Number(row.end_day)===day)){
       recordRanked(input.careerId,players,new Set([Number(evaluation.player_id)]),day);
       const candidate=players.find(row=>row.id===evaluation.player_id);
       const available=!!candidate&&tryoutAvailable(candidate,advancingCareer.mode)&&!protectedIds.has(candidate.id);
       run("UPDATE web_tryouts SET state=?,final=CASE WHEN ?='' THEN NULL ELSE ? END WHERE career_id=? AND player_id=? AND start_day=? AND state='active'",
         [available?'completed':'unavailable',available?'yes':'',available?JSON.stringify(athleteSnapshot(candidate!)):'',input.careerId,Number(evaluation.player_id),Number(evaluation.start_day)]);
     }
     if((day-Number(solo.start_day))%7===0){
       run('INSERT OR IGNORE INTO web_solo_weeks VALUES(?,?,?)',[input.careerId,day,JSON.stringify(soloStandings(players))]);
       run('DELETE FROM web_solo_weeks WHERE career_id=? AND day<?',[input.careerId,day-14]);
     }
     checkpoint('inscrições, Academy e Solo Queue');
   }
   const owned=ownedIds(input.careerId);
   players=maintainRosters(players,marketCatalog,owned,to,aiHiring(input.careerId,to),managementPriority);
   writeMarketPlayers(input.careerId,players,to);
   for(const row of all('SELECT player_id FROM web_player_training WHERE career_id=?',[input.careerId])){
     if(!owned.has(Number(row.player_id))){
       const key=[input.careerId,Number(row.player_id)];
       run('DELETE FROM web_player_training WHERE career_id=? AND player_id=?',key);
       run('DELETE FROM web_training_focus_overrides WHERE career_id=? AND player_id=?',key);
     }
   }
   checkpoint('gravação de atletas');
 },(from,to)=>{
   paySponsors(run,read,all,input.careerId,from,to);
   const policy=travelPolicy(advancingCareer);
   if(policy.mode!=='automatic'||!logisticsReady(advancingCareer.id))return;
   const reserve=contractsFor(advancingCareer.id).reduce((sum,contract)=>sum+contract.salary,0)+Number(read(
     'SELECT COALESCE(SUM(amount-paid),0) n FROM web_payroll WHERE career_id=? AND paid<amount',[advancingCareer.id])?.n??0);
   const bookings=travelRecords(advancingCareer.id);
   const contracts=contractsFor(advancingCareer.id),mode=advancingCareer.mode as Mode;
   const availableFor=(matchDay:number)=>{
     const available=loanContracts(players,contracts,seasonLoans,matchDay).filter(contract=>contract.end_day===0||contract.end_day>=matchDay);
     const lineup=careerLineup(players,available);
     return lineup.length===roles[mode].length&&roles[mode].every(role=>lineup.some(slot=>slot.role===role&&slot.player.mode===mode&&
       !slot.player.status&&overall(slot.player.attributes,mode,role)>=1));
   };
   for(let day=from+1;day<=to;day++){
     const trips=travelOptions(advancingCareer,competition,day,bookings).filter(item=>item.departure===day&&item.standard===policy.standard);
     for(const trip of trips){
       if(!availableFor(trip.matchDay))continue;
       if(!travelOptions(advancingCareer,competition,day,bookings).some(item=>item.fixtureId===trip.fixtureId&&item.standard===trip.standard))continue;
       if(recordTravel(run,read,advancingCareer.id,trip,day,true,travelBudgetRemaining(policy,bookings,day),reserve))
         bookings.push({...trip,bookedDay:day,automatic:true,applied:false});
     }
   }
 });
 let report;
 while(true){
   try{report=advanceTo();checkpoint('finanças e finalização');break;}
   catch(error){
     if(!(error instanceof NewFixtureDeadline))throw error;
     // The calendar transaction rolled back. Replay only through the new
     // fixture so payroll, development and results share the same cutoff.
     stoppedAt=error.fixture;
     days=stoppedAt.day-input.expectedDay;
     competition=latestSeason(read,input.careerId);
     solo=read('SELECT start_day,end_day FROM web_solo_seasons WHERE career_id=? ORDER BY start_day DESC LIMIT 1',[input.careerId]);
     players=await marketPlayers(input.careerId);
     checkpoint('recarga após reversão');
   }
 }
 report.balance=Number(get(input.careerId)?.balance);
 result={report:{...report,advancedDays:days,requestedDays:input.days,blockedFixtureId:stoppedAt?.id},career:get(input.careerId)};
 }else if(action==='contact-talent'||action==='talent-chats'){
   const {careerId,playerId}=input;
   const career=get(careerId)!;
   if(action==='contact-talent'){
     const athlete=(await readPlayers(careerId)).find(p=>p.id===playerId);
     if(!athlete||athlete.status!=='ranked'||!tryoutAvailable(athlete,career.mode))throw Error('O talento não está disponível nesta modalidade.');
     const previous=read('SELECT sent FROM web_talent_chats WHERE career_id=? AND player_id=?',[careerId,playerId]);
     if(previous&&career.day-Number(previous.sent)<14)throw Error('Aguarde 14 dias antes de fazer outro contato.');
     const interested=athlete.overall<=(career.reputation??40)+25||hashSeed(playerId+':'+career.day)%3!==0;
     run('INSERT OR REPLACE INTO web_talent_chats VALUES(?,?,?,?,?)',[careerId,playerId,career.day,career.day+1+Math.abs(playerId)%2,Number(interested)]);
   }
   result=all('SELECT * FROM web_talent_chats WHERE career_id=? ORDER BY sent DESC,player_id',[careerId])
     .map(row=>({...row,interested:Number(row.reply_day)>career.day?null:!!row.interested}));
 }else if(action==='negotiations'){
   const today=get(input)!.day;
   result=all(`SELECT n.*,COALESCE(q.fee,0) transfer_fee,t.squad_role,t.estimated_fee,t.asking_fee,d.reply_day,d.offered_fee
     FROM web_negotiations n LEFT JOIN web_transfer_quotes q ON q.negotiation_id=n.id
     LEFT JOIN web_negotiation_terms t ON t.negotiation_id=n.id LEFT JOIN web_offer_delivery d ON d.negotiation_id=n.id
     WHERE n.career_id=? ORDER BY opened_day DESC,n.rowid DESC`,[input]).map(row=>{
       if(row.reply_day==null||Number(row.reply_day)<=today)return row;
       return {...row,state:row.state==='cancelled'?'cancelled':'waiting',counter_bonus:0,counter_salary:0,expires_day:0,
         transfer_fee:row.offered_fee,asking_fee:null,reason:row.state==='cancelled'?'Proposta retirada.':'Proposta em análise.'};
     });
 }else if(action==='sale-options'){
 const players=await marketPlayers(input.careerId);
 const player=players.find(p=>p.id===input.playerId);
 if(!player||!ownedIds(input.careerId).has(player.id))throw Error('O atleta não faz parte deste elenco.');
 result=offersFor(input.careerId,get(input.careerId)!.day,player,await careerCatalog(input.careerId),players);
 }else if(action==='market-overview'){
 const current=get(input);if(!current)throw Error('Carreira não encontrada.');
 const players=await marketPlayers(input);
 const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? ORDER BY number',[input]).map(row=>JSON.parse(String(row.data)) as Season);
 result={bids:activeBids(input,current.day),targets:all('SELECT player_id FROM web_market_targets WHERE career_id=? ORDER BY player_id',[input]).map(row=>Number(row.player_id)),
   region:importRegionFor(input,seasons.at(-1)),registrations:registrationWindows(seasons.at(-1)),
   payroll:contractsFor(input).filter(row=>row.end_day>=current.day).reduce((sum,row)=>sum+row.salary,0),
   usage:marketUsage(seasons,current.day,players)};
 }else if(action==='ranked-watch'){
 result=rankedWatch(input);
 }else if(action==='club-plan'){
 const row=read('SELECT data FROM web_ai_management WHERE career_id=? AND organization=?',[input.careerId,input.organization]);
 result=row?JSON.parse(String(row.data)):null;
 }else if(action==='solo-queue'){
 const seasons=all("SELECT start_day,end_day,final<>'' closed FROM web_solo_seasons WHERE career_id=? ORDER BY start_day DESC",[input]);
 const weeks=seasons.length?all('SELECT day,standings FROM web_solo_weeks WHERE career_id=? AND day>=? ORDER BY day DESC LIMIT 3',[input,Number(seasons[0].start_day)]):[];
 result={seasons:seasons.map(row=>({...row,closed:!!row.closed})),
   comparison:weeks.length>=2?{from:Number(weeks[1].day),to:Number(weeks[0].day),
     climbers:weeklyClimbers(JSON.parse(String(weeks[1].standings)) as WeeklyRankings,JSON.parse(String(weeks[0].standings)) as WeeklyRankings,weeks[2]?JSON.parse(String(weeks[2].standings)):undefined)}:null};
 }else if(action==='solo-final'){
 const archive=read("SELECT final FROM web_solo_seasons WHERE career_id=? AND start_day=? AND final<>''",[input.careerId,input.startDay]);
 if(!archive)throw Error('A temporada ainda não possui classificação final.');
 result=JSON.parse(String(archive.final));
 }else if(action==='ranked-player-history'){
 result=all(rankedHistoryQuery+' AND h.player_id=? ORDER BY h.day',[input.careerId,input.playerId]);
 }else if(action==='set-ranked-watch'){
 const {careerId,playerId,tracked}=input;
 if(!Number.isSafeInteger(playerId)||typeof tracked!=='boolean'||!get(careerId))throw Error('Acompanhamento inválido.');
 const players=tracked?await marketPlayers(careerId):[];
 if(tracked&&!players.some(player=>player.id===playerId&&player.status==='ranked'))throw Error('Atleta indisponível na Solo Queue.');
 atomic(()=>{
   run('INSERT INTO web_ranked_watch VALUES(?,?,?) ON CONFLICT(career_id,player_id) DO UPDATE SET active=excluded.active',[careerId,playerId,Number(tracked)]);
   if(tracked)recordRanked(careerId,players,new Set([playerId]),get(careerId)!.day);
 });
 result=rankedWatch(careerId);
 }else if(action==='market-target'){
 const {careerId,playerId,tracked}=input;
 if(!get(careerId)||!Number.isSafeInteger(playerId)||typeof tracked!=='boolean')throw Error('Alvo inválido.');
 if(tracked){
   if(!(await marketPlayers(careerId)).some(player=>player.id===playerId))throw Error('Atleta indisponível.');
   run('INSERT OR IGNORE INTO web_market_targets VALUES(?,?)',[careerId,playerId]);
 }else run('DELETE FROM web_market_targets WHERE career_id=? AND player_id=?',[careerId,playerId]);
 result=all('SELECT player_id FROM web_market_targets WHERE career_id=? ORDER BY player_id',[careerId]).map(row=>Number(row.player_id));
 }else if(action==='incoming-approach-history'){
 const career=get(input);if(!career)throw Error('Carreira não encontrada.');
 const owned=ownedIds(input);
 result=all("SELECT data FROM web_ai_approaches WHERE career_id=? AND json_extract(data,'$.seller')='career' ORDER BY day DESC,buyer",[input])
   .map(row=>JSON.parse(String(row.data)) as Approach)
   .map(offer=>offer.state==='open'&&(offer.expires<career.day||!owned.has(offer.playerId))?{...offer,state:'expired'}:offer);
 }else if(action==='incoming-approaches'){
 const day=get(input)!.day,owned=ownedIds(input);
 result=approaches(input,day).filter(row=>row.seller==='career'&&row.state==='open'&&row.expires>=day&&owned.has(row.playerId));
 }else if(action==='decline-approach'){
 const day=get(input.careerId)!.day;
 const offer=approaches(input.careerId,day,input.playerId).find(row=>row.team===input.team&&row.seller==='career'&&row.state==='open'&&row.expires>=day&&
   (input.offerDay===undefined||input.offerDay===row.day));
 if(!offer)throw Error('Proposta indisponível.');
 setApproach(input.careerId,offer,'declined');result=true;
 }else if(action==='market-moves'){
 result=all('SELECT player_id,day,kind,amount,description FROM web_market_moves WHERE career_id=? ORDER BY day DESC,rowid DESC LIMIT 100',[input]);
 }else if(action==='contract-alerts'){
 const day=get(input)!.day;
 result=all(`SELECT c.player_id,c.start_day,c.end_day FROM web_contracts c
   WHERE c.career_id=? AND c.start_day<=? AND c.end_day BETWEEN ? AND ?
   AND NOT EXISTS(SELECT 1 FROM web_contract_closures x WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day)
   AND NOT EXISTS(SELECT 1 FROM web_contracts n WHERE n.career_id=c.career_id AND n.player_id=c.player_id AND n.start_day>c.start_day)
   ORDER BY c.end_day,c.player_id`,[input,day,day-30,day+180])
   .map(row=>({...row,level:expiryLevel(Number(row.end_day)-day)}));
 }else if(action==='renewal-requests'){
 result=all(`SELECT r.* FROM web_renewal_requests r JOIN web_current_contracts c
   ON c.career_id=r.career_id AND c.player_id=r.player_id AND c.start_day=r.start_day
   WHERE r.career_id=? AND r.state='pending' ORDER BY r.day DESC,r.player_id`,[input]);
 }else if(action==='decline-renewal'){
 const {careerId,playerId,startDay,day}=input;
 run("UPDATE web_renewal_requests SET state='declined' WHERE career_id=? AND player_id=? AND start_day=? AND day=? AND state='pending'",
   [careerId,playerId,startDay,day]);
 result=true;
 }else if(action==='renew-contract'){
 renewContract(run,read,all,input.careerId,input.playerId,input.salary,input.days,input.squadRole);
 result=get(input.careerId);
 }else if(action==='depart-player'){
 const players=await marketPlayers(input.careerId),catalog=await careerCatalog(input.careerId);
 const player=players.find(p=>p.id===input.playerId);
 if(!player)throw Error('Atleta não encontrado.');
 const day=get(input.careerId)!.day;
 if(activeLoans(loansFor(input.careerId),day).some(row=>row.player_id===player.id))throw Error('Aguarde o fim do empréstimo.');
 const buyer=input.offerDay!==undefined
   ?approaches(input.careerId,day,player.id).find(offer=>offer.team===input.team&&offer.seller==='career'&&offer.state==='open'&&offer.day===input.offerDay&&offer.expires>=day)
   :input.team?offersFor(input.careerId,day,player,catalog,players).find(option=>option.team===input.team):undefined;
 if(input.team&&!buyer)throw Error('A proposta de compra não está mais disponível.');
 departPlayer(run,read,all,input.careerId,player,buyer,day=>{
   if(buyer){
     const current=players.filter(candidate=>candidate.team===buyer.team&&candidate.role===player.role&&!candidate.status);
     if(current.some(candidate=>candidate.overall>player.overall+3))throw Error('O clube comprador já reforçou esta função.');
     aiPurchase(run,read,input.careerId,buyer.organization,player,buyer.fee,day);
   }
   for(const offer of approaches(input.careerId,day,player.id))if(offer.state==='open')
     setApproach(input.careerId,offer,offer.team===buyer?.team?'signed':'expired');
   run('DELETE FROM web_player_training WHERE career_id=? AND player_id=?',[input.careerId,player.id]);
   run('DELETE FROM web_training_focus_overrides WHERE career_id=? AND player_id=?',[input.careerId,player.id]);
   const updated=players.map(p=>p.id===player.id?{...p,organization:buyer?.organization??null,team:buyer?.team??null,
     aiContractEnd:buyer?day+terms(p.overall).days-1:undefined,aiContractSalary:buyer?terms(p.overall).salary:undefined,
     aiTransferredOn:buyer?day:p.aiTransferredOn,
     aiTransferFrom:buyer?'career':p.aiTransferFrom,
     ...(buyer?talentMove(p,day,buyer.organization,'Vendido para '+buyer.name+'.',catalog.teams.find(t=>t.id===buyer.team)?.tier,true):
       {history:[{day,description:'Dispensado pela organização.'},...(p.history??[])]})}:p);
   writeMarketPlayers(input.careerId,updated);
 });
 result=get(input.careerId);
 }else if(action==='cancel-offer'){
 const day=get(input.careerId)?.day;
 if(day===undefined||!read("SELECT 1 FROM web_negotiations n LEFT JOIN web_offer_delivery d ON n.id=d.negotiation_id WHERE n.career_id=? AND n.id=? AND n.expires_day>=? AND (n.state IN ('accepted','counter') OR (n.state='rejected' AND d.reply_day>?))",[input.careerId,input.id,day,day]))throw Error('A proposta não está mais disponível.');
 run("UPDATE web_negotiations SET state='cancelled' WHERE career_id=? AND id=?",[input.careerId,input.id]);
 result=true;
 }else if(action==='submit-offer'||action==='confirm-offer'){
 const playerId=action==='confirm-offer'?db.selectValue('SELECT player_id FROM web_negotiations WHERE career_id=? AND id=?',[input.careerId,input.id]):input.playerId;
 const world=await marketPlayers(input.careerId);
 const catalog=await careerCatalog(input.careerId);
 const athlete=world.find(candidate=>candidate.id===playerId);
 if(activeLoans(loansFor(input.careerId),get(input.careerId)!.day).some(row=>row.player_id===playerId))throw Error('Aguarde o fim do empréstimo.');
 if(!athlete)throw Error('Jogador não encontrado.');
 const completedTryout=read("SELECT 1 FROM web_tryouts WHERE career_id=? AND player_id=? AND state='completed'",[input.careerId,athlete.id]);
 const player=athlete.status==='ranked'&&completedTryout&&tryoutAvailable(athlete,get(input.careerId)!.mode)?{...athlete,status:undefined}:athlete;
 const legacy=db.selectObjects(`SELECT p.player_id,p.data,p.starter FROM web_imported_players p
   WHERE p.career_id=? AND p.member=1 AND NOT EXISTS(SELECT 1 FROM web_contracts c WHERE c.career_id=p.career_id AND c.player_id=p.player_id)`,[input.careerId]);
 if(legacy.some(row=>row.player_id===player.id))throw Error('O atleta já faz parte do elenco importado.');
 const region=player.mode==='MOBA'?importRegionFor(input.careerId):null;
 const lineup=region?careerLineup(world,loanContracts(world,contractsFor(input.careerId),loansFor(input.careerId),get(input.careerId)!.day)):[];
 const reserveOnly=!!region&&isMobaImport(player,region)&&mobaImports(lineup,region)>=regionalPolicies[region].limit;
 const legacyStarter=reserveOnly||lineup.some(slot=>slot.role===player.role)||legacy.some(row=>row.starter===1&&JSON.parse(String(row.data)).role===player.role);
 const onSigned=(day:number)=>{
   run("UPDATE web_tryouts SET state='signed' WHERE career_id=? AND player_id=? AND state IN ('active','completed')",[input.careerId,player.id]);
   const seed=Number(db.selectValue('SELECT seed FROM web_career_world WHERE career_id=?',[input.careerId]));
   const updated=applyPerkEvent({...player,organization:null,team:null,aiContractEnd:undefined,aiContractSalary:undefined,
     ...talentMove(player,day,'career','Assinou contrato com '+get(input.careerId)?.name+'.',catalog.leagues.find(l=>l.id===get(input.careerId)?.entry?.leagueId)?.tier,!!player.organization)},
     {id:'hire:'+day,kind:'new_team',day,metrics:{moves:1}},seed);
   if(player.organization){
     const fee=Number(read('SELECT fee FROM web_transfer_quotes WHERE career_id=? AND negotiation_id=?',[input.careerId,input.id])?.fee??0);
     aiReceiveTransfer(run,input.careerId,player.organization,player,fee,input.id,day);
   }
   writeMarketPlayers(input.careerId,maintainRosters(world.map(candidate=>candidate.id===player.id?updated:candidate),catalog,ownedIds(input.careerId),day,aiHiring(input.careerId,day),aiPriority(input.careerId)));
 };
 if(action==='submit-offer'){
   const displaced=catalog.teams.find(team=>team.id===get(input.careerId)?.entry?.displacedTeamId);
   const reputation=Math.max(get(input.careerId)?.reputation??40,catalog.organizations.find(org=>org.id===displaced?.organization)?.reputation??40);
   result=submitOffer(run,read,input.careerId,crypto.randomUUID(),player,input.offer,{reputation,viaInbox:input.viaInbox===true,replyTo:input.replyTo,askingFee:sellerAskingPrice(player,world)});
 }else{
   confirmOffer(run,read,input.careerId,input.id,player,legacyStarter,onSigned);
   result=get(input.careerId);
 }
 }else if(action==='export')result=await pool.exportFile('/careers.sqlite');
 else if(action==='export-career')result=await exportCareer(String(input));
 else throw Error('Operação desconhecida.');
 if(trackWriter&&db.selectValue('SELECT total_changes()')!==initialChanges){
   db.exec({sql:'INSERT INTO web_save_metadata(career_id,last_version) VALUES(?,?) ON CONFLICT(career_id) DO UPDATE SET last_version=excluded.last_version',bind:[owner,gameVersion]});
   const refresh=(value:unknown)=>{if(value&&typeof value==='object'&&'id' in value&&value.id===owner&&'createdVersion' in value)Object.assign(value,{lastGameVersion:gameVersion});};
   if(Array.isArray(result))result.forEach(refresh);
   else{refresh(result);if(result&&typeof result==='object'&&'career' in result)refresh(result.career);}
 }
 if(trackWriter)db.exec('RELEASE career_write');
 }catch(error){
   if(trackWriter){
     try{db.exec('ROLLBACK TO career_write');db.exec('RELEASE career_write');}catch{/* SQLite may have rolled back automatically. */}
     editorialContext=undefined;newsHistory=undefined;competitionSearch=undefined;
   }
   throw error;
 }
 if(seasonBackup){try{await savePoint(String(owner),'season');}catch(error){warnRecovery(persistenceMessage(error));}}
 if(newsChanges.has(action))editorialContext=undefined;
 if(['create','delete','import','restore-point'].includes(action))newsHistory=undefined;
 if(competitionSearchChanges.has(action))competitionSearch=undefined;
 const transferable=result instanceof Uint8Array&&['export','export-career','export-point'].includes(action)?[result.buffer as ArrayBuffer]:[];
 self.postMessage({id,result},{transfer:transferable});
 }catch(error){self.postMessage({id,error:persistenceMessage(error)});}
};
