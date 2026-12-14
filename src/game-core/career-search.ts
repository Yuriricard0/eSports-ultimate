import {newsChannelSql,type NewsItem} from './news.ts';
import type {Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';
import {competitionLabel,modalityLabel} from './modalities.ts';

export type SearchHit={id:string;title:string;detail:string;target:string;article?:NewsItem};
export type SearchGroups={players:SearchHit[];organizations:SearchHit[];staff:SearchHit[];competitions:SearchHit[];news:SearchHit[]};
export const searchLimit=6;
const fold=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
export const normalizeSearch=(value:string)=>fold(value).slice(0,80);
const searchAliases:Record<string,string>={MOBA:'MOBA League of Legends',FPS:'FPS CS2 Counter-Strike 2'};

export function searchableCareerDirectory(players:Pick<Player,'id'|'nickname'|'name'|'mode'|'status'>[],catalog:WorldCatalog|null,careerName:string,careerCode:string){
 const indexed=(results:SearchHit[])=>results.map(hit=>({hit,title:fold(hit.title),search:fold(hit.title+' '+hit.detail)}));
 return {
   players:players.filter(player=>player.status!=='ranked').map(player=>{
     const hit={id:String(player.id),title:player.nickname,detail:player.name+' · '+modalityLabel(player.mode),target:'player:'+player.id};
     const aliases=searchAliases[player.mode]??'';
     return {hit,title:fold(hit.title),search:fold(hit.title+' '+hit.detail)+' '+normalizeSearch(aliases)};
   }),
   organizations:indexed([{id:'career',title:careerName,detail:careerCode,target:'dashboard'},...(catalog?.organizations??[]).map(org=>({id:org.id,title:org.name,detail:org.code+' · '+org.country,target:'organization:'+org.id}))]),
 };
}

export function directoryMatches(index:ReturnType<typeof searchableCareerDirectory>,query:string){
 const find=(rows:typeof index.players)=>{
   const exact:SearchHit[]=[],prefix:SearchHit[]=[],other:SearchHit[]=[];
   for(const row of rows){
     if(row.title===query)exact.push(row.hit);
     else if(prefix.length<searchLimit&&row.title.startsWith(query))prefix.push(row.hit);
     else if(other.length<searchLimit&&row.search.includes(query))other.push(row.hit);
     if(exact.length===searchLimit)break;
   }
   return [...exact,...prefix,...other].slice(0,searchLimit);
 };
 return {players:find(index.players),organizations:find(index.organizations)};
}

type Read=(sql:string,bind:(string|number)[])=>Record<string,unknown>|undefined;
type All=(sql:string,bind:(string|number)[])=>Record<string,unknown>[];
const sqlSearch=(expression:string)=>{
 let sql='lower('+expression+')';
 for(const char of 'ÁÀÂÃÄÉÊÈÍÌÓÔÕÒÖÚÙÜÇáàâãäéêèíìóôõòöúùüç')sql=`replace(${sql},'${char}','${normalizeSearch(char)}')`;
 return sql;
};
const newsText=sqlSearch("COALESCE(json_extract(data,'$.title'),'')||' '||COALESCE(json_extract(data,'$.summary'),'')");

export function indexCompetitionSearch(all:All,careerId:string){
 return all(`SELECT s.number season,json_extract(e.value,'$.id') id,json_extract(e.value,'$.name') title,
   json_extract(s.data,'$.year') year,json_extract(e.value,'$.region') region,json_extract(e.value,'$.mode') mode
   FROM web_competition_seasons s JOIN json_each(s.data,'$.editions') e
   WHERE s.career_id=? ORDER BY s.number DESC,e.key`,[careerId]).map(row=>{
   const title=competitionLabel(String(row.title)),mode=typeof row.mode==='string'?modalityLabel(row.mode):'';
   const detail=[row.year,row.region,mode].filter(Boolean).join(' · ');
   return {
     hit:{id:String(row.id),title,detail,target:`competition:${row.season}:${row.id}`},
     search:fold(row.title+' '+row.region+' '+row.year)+' '+fold(title+' '+mode),
   };
 });
}

export function searchSavedCareer(read:Read,all:All,careerId:string,text:string,editions:ReturnType<typeof indexCompetitionSearch>):Pick<SearchGroups,'staff'|'competitions'|'news'>{
 const query=normalizeSearch(text);
 if(query.length<2)return {staff:[],competitions:[],news:[]};
 const staff:SearchHit[]=[];
 if(query.split(/\s+/).every(word=>normalizeSearch('Treinador equipe técnica Academy jovens').includes(word))){
   const specialist=read('SELECT 1 FROM web_youth_coach WHERE career_id=?',[careerId]);
   staff.push({id:'academy-coach',title:'Equipe técnica da Academy',detail:specialist?'Especialização em jovens ativa':'Treinamento padrão',target:'academy:staff'});
 }
 const competitions:SearchHit[]=[];
 for(const entry of editions)if(entry.search.includes(query)){
   competitions.push(entry.hit);
   if(competitions.length===searchLimit)break;
 }
 const news=all(`SELECT data FROM web_news WHERE career_id=? AND
   ${newsChannelSql}='public'
   AND instr(${newsText},?)>0 ORDER BY day DESC,sequence DESC LIMIT ?`,[careerId,query,searchLimit]).map(row=>{
   const article=JSON.parse(String(row.data)) as NewsItem;
   return {id:article.id,title:article.title,detail:article.category,target:'news',article};
 });
 return {staff,competitions,news};
}
