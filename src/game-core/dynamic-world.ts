import {roles,type Mode} from './attributes.ts';
import {hashSeed,type Season} from './competitions.ts';
import {countryRegions} from './countries.ts';
import {defaultIdentity} from './identity.ts';
import {isMobaImport,leagueMobaRegion} from './moba-eligibility.ts';
import {terms,type Player} from './recruitment.ts';
import type {Organization,Team,WorldCatalog} from './world.ts';

export type WorldClub={organization:Organization;team:Team;mode:Mode;region:string;day:number;season:number;budget:number;strategy:string};
export type Popularity={mode:Mode;region:string;index:number;season:number};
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

export function planWorldClub(catalog:WorldCatalog,clubs:WorldClub[],previous:Season,country:string,entryId:string,players:Player[],owned:ReadonlySet<number>,day:number,reserved?:{name:string;code:string}){
 const season=previous.number+1;
 if(season%3!==0||clubs.length>=8)return;
 const league=catalog.leagues.find(item=>item.id===entryId);
 if(!league||(league.discipline==='MOBA'&&(league.tier!==2||previous.pyramid?.access!==entryId)))return;
 const mode=league.discipline,region=countryRegions[country]??country;
 if(clubs.filter(club=>club.region===region&&club.mode===mode).length>=2)return;
 const hash=hashSeed(country+':'+entryId+':'+season);
 const candidates=stems.flatMap((_,offset)=>{
   const index=(hash+offset)%stems.length,stem=stems[index];
   return [{name:stem+' Esports',id:'uem-fiction-'+index,code:stem.slice(0,2).toUpperCase()+String.fromCharCode(65+index)}];
 });
 const teamName=candidates.find(candidate=>candidate.name.toLocaleLowerCase()!==reserved?.name.toLocaleLowerCase()&&candidate.code!==reserved?.code&&
   !catalog.organizations.some(org=>org.id===candidate.id||org.name.toLocaleLowerCase()===candidate.name.toLocaleLowerCase()||org.code===candidate.code)&&
   !catalog.teams.some(team=>team.id===candidate.id||team.name.toLocaleLowerCase()===candidate.name.toLocaleLowerCase()));
 if(!teamName)return;
 const free=players.filter(player=>player.mode===mode&&!player.organization&&!player.team&&!player.status&&!owned.has(player.id));
 const reputation=34+hash%7;
 const recruits=roles[mode].flatMap(role=>{
   const available=free.filter(player=>player.role===role&&(mode==='MOBA'?!isMobaImport(player,leagueMobaRegion(league.id)):countryRegions[player.country]===region));
   if(available.length<3)return [];
   const pick=available.filter(player=>player.overall<=55).sort((a,b)=>Math.abs(a.overall-reputation)-Math.abs(b.overall-reputation)||a.id-b.id)[0];
   return pick?[pick]:[];
 });
 if(recruits.length!==roles[mode].length)return;
 const budget=recruits.reduce((total,player)=>{const cost=terms(player.overall);return total+cost.bonus+cost.salary*12;},0);
 const identity={...defaultIdentity,primary:colors[hash%colors.length],symbol:symbols[(hash>>>3)%symbols.length]};
 const organization={...teamName,country,logo:'',reputation,identity};
 const team={id:organization.id,organization:organization.id,name:organization.name,league:league.id,academy:false,tier:Math.max(2,league.tier),global_rank:1000000,foundedSeason:season};
 return {club:{organization,team,mode,region,day,season,budget,strategy:'Agentes livres da região por função'} satisfies WorldClub,recruits};
}

export function updatePopularity(existing:Popularity[],season:Season,catalog:WorldCatalog,careerCountry:string,commercial:number){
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
     const target=40+Math.min(16,organizations.size)+Math.min(14,matches/4)+Math.min(8,international*2)+
       (organizations.has('career')?Math.min(8,commercial/12):0);
     const baseline=previous?.index??50;
     const index=Math.max(25,Math.min(85,baseline+Math.max(-3,Math.min(3,Math.round((target-baseline)/5)))));
     const row={mode,region,index,season:season.number};
     if(position<0)output.push(row);else output[position]=row;
   }
 }
 return output;
}

export function popularityAdjustment(rows:Popularity[],mode:string,region:string){
 const global=rows.find(row=>row.mode===mode&&row.region==='Mundo')?.index??50;
 const local=rows.find(row=>row.mode===mode&&row.region===region)?.index??50;
 return Math.max(-4,Math.min(4,Math.round((global+local-100)/10)));
}
