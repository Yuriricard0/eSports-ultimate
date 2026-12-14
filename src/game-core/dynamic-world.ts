import {roles,type Mode} from './attributes.ts';
import {hashSeed,type Season} from './competitions.ts';
import {countryRegions} from './countries.ts';
import {startingEntry} from './entry.ts';
import {defaultIdentity} from './identity.ts';
import {isMobaImport,leagueMobaRegion} from './moba-eligibility.ts';
import {terms,type Player} from './recruitment.ts';
import type {Organization,Team,WorldCatalog} from './world.ts';

export type WorldClub={organization:Organization;team:Team;mode:Mode;region:string;day:number;season:number;budget:number;strategy:string};
type PopularityFactors={baseline:number;organizations:number;matches:number;international:number;commercial:number};
export type Popularity={mode:Mode;region:string;index:number;season:number;factors?:PopularityFactors};
export const popularityRules={
 initial:50,min:25,max:85,maxChange:3,smoothing:5,
 base:40,organizationsCap:16,matchesCap:14,matchesPerPoint:4,internationalCap:8,pointsPerTitle:2,
 commercialCap:8,pointsPerCashEvent:6,commercialPerPoint:12,recognitionCap:4,recognitionStep:10,
} as const;

export function popularitySummary(row?:Popularity){
 if(!row)return 'Base inicial · sem temporada registrada';
 const {season,index,factors}=row;
 if(!factors)return 'Temporada '+season+' · sem detalhamento';
 const change=index-factors.baseline;
 return 'Temporada '+season+' · '+(change>0?'+':'')+change+
   ' · '+factors.organizations+(factors.organizations===1?' organização':' organizações')+
   ' · '+factors.matches+(factors.matches===1?' série disputada':' séries disputadas')+
   ' · '+factors.international+(factors.international===1?' título internacional':' títulos internacionais')+' · Contribuição comercial de '+
   factors.commercial.toLocaleString('pt-BR')+' / '+popularityRules.commercialCap;
}
export type DynamicWorld={clubs:WorldClub[];popularity:Popularity[]};
export const dynamicWorldSchema=`CREATE TABLE IF NOT EXISTS web_dynamic_world (
 career_id TEXT PRIMARY KEY REFERENCES careers(id) ON DELETE CASCADE,data TEXT NOT NULL
);`;

export function extendCatalog(base:WorldCatalog,clubs:WorldClub[]):WorldCatalog{
 if(!clubs.length)return base;
 return {...base,organizations:[...base.organizations,...clubs.map(club=>club.organization)],teams:[...base.teams,...clubs.map(club=>club.team)]};
}

const stems=['Brumavex','Ardencor','Veltrama','Ferronexo','Orbivela','Cinerastro','Torvalume','Nivaforte','Solvértice','Riscobravo','Nebulária','Alvorrix'];
const colors=['#ad66ed','#2ec4a0','#eb7842','#448beb'];
const symbols=['animals_wolf','animals_panda','animals_scorpion','animals_butterfly'];

export function planWorldClub(catalog:WorldCatalog,clubs:WorldClub[],previous:Season,country:string,entryId:string,players:Player[],owned:ReadonlySet<number>,day:number,reserved?:Pick<Organization,'name'|'code'|'identity'>){
 const season=previous.number+1;
 if(season%3!==0||clubs.length>=8||clubs.some(club=>club.season===season)||previous.editions.some(event=>!event.champion))return;
 const league=catalog.leagues.find(item=>item.id===entryId);
 if(!league||(league.discipline==='MOBA'&&(league.tier!==2||previous.pyramid?.access!==entryId)))return;
 const mode=league.discipline,region=countryRegions[country]??country;
 if(mode==='FPS'&&(league.kind!=='ranking'||startingEntry(catalog,country,mode).leagueId!==entryId))return;
 if(clubs.filter(club=>club.region===region&&club.mode===mode).length>=2)return;
 const hash=hashSeed(country+':'+entryId+':'+season);
 const candidates=stems.flatMap((_,offset)=>{
   const index=(hash+offset)%stems.length,stem=stems[index];
   return [{name:stem+' Esports',id:'uem-fiction-'+index,code:stem.slice(0,2).toUpperCase()+String.fromCharCode(65+index)}];
 });
 const normalize=(value:string)=>value.trim().normalize('NFC').toLowerCase();
 const identities=[...catalog.organizations,...clubs.map(club=>club.organization),...(reserved?[{...reserved,id:'career'}]:[])];
 const teamName=candidates.find(candidate=>!identities.some(org=>org.id===candidate.id||
   normalize(org.name)===normalize(candidate.name)||normalize(org.code)===normalize(candidate.code))&&
   !catalog.teams.some(team=>team.id===candidate.id||normalize(team.name)===normalize(candidate.name)));
 if(!teamName)return;
 // The worker assigns by id. Ambiguous rows must never count as two free agents.
 const seen=new Set<number>(),duplicates=new Set<number>();
 for(const player of players){if(seen.has(player.id))duplicates.add(player.id);else seen.add(player.id);}
 const free=players.filter(player=>player.mode===mode&&!player.organization&&!player.team&&!player.status&&!player.onLoan&&
   !owned.has(player.id)&&!duplicates.has(player.id)&&(player.aiContractEnd===undefined||player.aiContractEnd<day));
 const reputation=34+hash%7;
 const recruits=roles[mode].flatMap(role=>{
   const available=free.filter(player=>player.role===role&&(mode==='MOBA'?!isMobaImport(player,leagueMobaRegion(league.id)):countryRegions[player.country]===region));
   if(available.length<3)return [];
   const pick=available.filter(player=>player.overall<=55).sort((a,b)=>Math.abs(a.overall-reputation)-Math.abs(b.overall-reputation)||a.id-b.id)[0];
   return pick?[pick]:[];
 });
 if(recruits.length!==roles[mode].length)return;
 const budget=recruits.reduce((total,player)=>{const cost=terms(player.overall);return total+cost.bonus+cost.salary*12;},0);
 const identity=Array.from({length:colors.length*symbols.length},(_,offset)=>({
   ...defaultIdentity,primary:colors[(hash+offset)%colors.length],
   symbol:symbols[((hash>>>3)+Math.floor(offset/colors.length))%symbols.length],
 })).find(badge=>!identities.some(org=>org.identity?.primary===badge.primary&&org.identity.symbol===badge.symbol));
 if(!identity)return;
 const organization={...teamName,country,logo:'',reputation,identity};
 const team={id:organization.id,organization:organization.id,name:organization.name,league:league.id,academy:false,tier:Math.max(2,league.tier),global_rank:1000000,foundedSeason:season};
 return {club:{organization,team,mode,region,day,season,budget,strategy:'Agentes livres da região por função'} satisfies WorldClub,recruits};
}

export function updatePopularity(existing:Popularity[],season:Season,catalog:WorldCatalog,careerCountry:string,commercial:number){
 if(season.editions.some(event=>!event.champion))return existing;
 const rules=popularityRules;
 const output=existing.slice();
 const countries=new Map(catalog.organizations.map(org=>[org.id,org.country]));
 countries.set('career',careerCountry);
 for(const mode of ['MOBA','FPS'] as const){
   const editions=season.editions.filter(edition=>edition.mode===mode&&edition.champion);
   if(!editions.length)continue;
   const scopes=new Map<string,typeof editions>([['Mundo',editions]]);
   for(const edition of editions)for(const region of new Set(edition.participants.flatMap(team=>{
     const country=countries.get(team.organization),region=country&&countryRegions[country];
     return region?[region]:[];
   }))){
     const local=scopes.get(region)??[];
     local.push(edition);
     scopes.set(region,local);
   }
   for(const [region,events] of scopes){
     const position=output.findIndex(row=>row.mode===mode&&row.region===region);
     const previous=output[position];
     if(previous&&previous.season>=season.number)continue;
     const organizations=new Set(events.flatMap(event=>event.participants.filter(team=>region==='Mundo'||countryRegions[countries.get(team.organization)??'']===region).map(team=>team.organization)));
     const matches=events.reduce((total,event)=>{
       const teams=new Set(event.participants.filter(team=>organizations.has(team.organization)).map(team=>team.id));
       return total+event.fixtures.filter(fixture=>fixture.result?.maps.length&&(teams.has(fixture.home)||teams.has(fixture.away))).length;
     },0);
     const international=events.filter(event=>event.prestige!=='Regional'&&organizations.has(event.participants.find(team=>team.id===event.champion)?.organization??'')).length;
     const contribution=organizations.has('career')?Math.min(rules.commercialCap,commercial/rules.commercialPerPoint):0;
     const target=rules.base+Math.min(rules.organizationsCap,organizations.size)+Math.min(rules.matchesCap,matches/rules.matchesPerPoint)+
       Math.min(rules.internationalCap,international*rules.pointsPerTitle)+contribution;
     const baseline=previous?.index??rules.initial;
     const change=Math.max(-rules.maxChange,Math.min(rules.maxChange,Math.round((target-baseline)/rules.smoothing)));
     const index=Math.max(rules.min,Math.min(rules.max,baseline+change));
     const row={mode,region,index,season:season.number,factors:{baseline,organizations:organizations.size,matches,international,commercial:contribution}};
     if(position<0)output.push(row);else output[position]=row;
   }
 }
 return output;
}

export function popularityAdjustment(rows:Popularity[],mode:string,region:string){
 const {initial,recognitionCap,recognitionStep}=popularityRules;
 const global=rows.find(row=>row.mode===mode&&row.region==='Mundo')?.index??initial;
 const local=rows.find(row=>row.mode===mode&&row.region===region)?.index??initial;
 return Math.max(-recognitionCap,Math.min(recognitionCap,Math.round((global+local-2*initial)/recognitionStep)));
}
