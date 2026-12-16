import type {Competition,Season} from './competitions.ts';
import type {Contract,Player} from './recruitment.ts';
import {mobaImports,regionalPolicies,registeredMobaLineup} from './moba-eligibility.ts';
import {careerLineup,rivalLineup,type MatchStarter} from './matches.ts';
import {roles} from './attributes.ts';

export function registrationDeadline(edition:Competition){
 return edition.entryWindow?.closes??edition.startDay-1;
}

export function registrationWindows(season?:Season){
 if(!season?.rosterRegistration)return [];
 return season.editions.filter(event=>!event.champion&&event.participants.some(team=>team.id==='career')).map(event=>({
   id:event.id,name:event.name,mode:event.mode,closes:registrationDeadline(event),registered:event.registration?.players,
 })).sort((a,b)=>a.closes-b.closes);
}

export function lockCompetitionRosters(season:Season,day:number,eligibleAt:(day:number,edition:Competition)=>number[],rivalsAt?:(day:number)=>Player[]){
 if(!season.rosterRegistration)return false;
 let changed=false;
 for(const event of season.editions){
   if(event.champion||!event.fixtures.length)continue;
   const closes=registrationDeadline(event);
   if(day<=closes)continue;
   if(!event.registration&&event.participants.some(team=>team.id==='career')){
     event.registration={closes,players:eligibleAt(closes,event)};
     changed=true;
   }
   if(season.rivalRosterRegistration&&!event.registeredRivals&&rivalsAt){
     const rosters:Record<string,number[]>=Object.fromEntries(event.participants.filter(team=>team.id!=='career').map(team=>[team.id,[]]));
     for(const player of rivalsAt(closes)){
       if(player.team&&Object.hasOwn(rosters,player.team)&&player.mode===event.mode&&hasRivalContract(player,closes))rosters[player.team].push(player.id);
     }
     for(const ids of Object.values(rosters))ids.sort((a,b)=>a-b);
     event.registeredRivals=rosters;
     changed=true;
   }
 }
 return changed;
}

export function hasRivalContract(player:Player,day:number){
 return !player.status&&(player.aiContractEnd===undefined||player.aiContractEnd>=day);
}

export function rivalCompetitionLineup(edition:Competition,players:Player[],team:string,day:number){
 const registered=edition.registeredRivals?.[team];
 const pool=players.filter(player=>player.team===team&&hasRivalContract(player,day)&&(!registered||registered.includes(player.id)));
 return edition.mode==='MOBA'&&edition.importRegion?registeredMobaLineup(pool,team,day,edition.importRegion):rivalLineup(pool,team,edition.mode,day);
}

export function checkCompetitionStarters(edition:Pick<Competition,'mode'|'importRegion'>,lineup:MatchStarter[]){
 const overImport=edition.mode==='MOBA'&&!!edition.importRegion&&mobaImports(lineup,edition.importRegion)>regionalPolicies[edition.importRegion].limit;
 const missingRoles=roles[edition.mode].filter(role=>!lineup.some(slot=>slot.role===role));
 const valid=lineup.length===5&&new Set(lineup.map(slot=>slot.player.id)).size===5&&
   !missingRoles.length&&!overImport&&lineup.every(slot=>slot.player.mode===edition.mode&&!slot.player.status);
 return {valid,overImport,missingRoles};
}

export function activeMainContracts(contracts:Contract[],day:number){
 return contracts.filter(row=>!row.academy&&row.start_day<=day&&(!row.end_day||row.end_day>=day));
}

export function competitionLineup(edition:Pick<Competition,'mode'|'importRegion'|'registration'>,players:Player[],contracts:Contract[],day:number){
 const pool=players.filter(player=>player.mode===edition.mode);
 const active=activeMainContracts(contracts,day);
 const locked=edition.registration&&new Set(edition.registration.players);
 const allowed=active.filter(row=>!locked||locked.has(row.player_id));
 const lineup=careerLineup(pool.filter(player=>!player.status),allowed);
 const starters=new Set(lineup.map(slot=>slot.player.id));
 const eligible=pool.filter(player=>allowed.some(row=>row.player_id===player.id)&&!player.status);
 const reserve=eligible.filter(player=>!starters.has(player.id));
 const unavailable=pool.flatMap(player=>{
   const linked=active.some(row=>row.player_id===player.id);
   if((!linked&&!locked?.has(player.id))||eligible.includes(player))return [];
   return [{player,reason:!linked?'Sem vínculo ativo no elenco principal ou emprestado a outro clube':
     player.status?'Atleta indisponível':'Fora da lista registrada até o prazo'}];
 });
 return {lineup,reserve,eligible,unavailable,...checkCompetitionStarters(edition,lineup)};
}
