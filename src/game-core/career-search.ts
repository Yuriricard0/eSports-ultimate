import {newsChannelSql,type NewsItem} from './news.ts';
import type {Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';

export type SearchHit={id:string;title:string;detail:string;target:string;article?:NewsItem};
export type SearchGroups={players:SearchHit[];organizations:SearchHit[];staff:SearchHit[];competitions:SearchHit[];news:SearchHit[]};
export const searchLimit=6;
export const normalizeSearch=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().slice(0,80);

export function searchableCareerDirectory(players:Pick<Player,'id'|'nickname'|'name'|'mode'|'status'>[],catalog:WorldCatalog|null,careerName:string,careerCode:string){
 const indexed=(results:SearchHit[])=>results.map(hit=>({hit,search:normalizeSearch(hit.title+' '+hit.detail)}));
 return {
   players:indexed(players.filter(player=>player.status!=='ranked').map(player=>({id:String(player.id),title:player.nickname,
     detail:player.name+' · '+(player.mode==='FPS'?'CS2':player.mode),target:'player:'+player.id}))),
   organizations:indexed([{id:'career',title:careerName,detail:careerCode,target:'dashboard'},...(catalog?.organizations??[]).map(org=>({id:org.id,title:org.name,detail:org.code+' · '+org.country,target:'organization:'+org.id}))]),
 };
}

export function directoryMatches(index:ReturnType<typeof searchableCareerDirectory>,query:string){
 const find=(rows:typeof index.players)=>{
   const hits:SearchHit[]=[];
   for(const row of rows)if(row.search.includes(query)){hits.push(row.hit);if(hits.length===searchLimit)break;}
   return hits;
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
   json_extract(s.data,'$.year') year,json_extract(e.value,'$.region') region FROM web_competition_seasons s JOIN json_each(s.data,'$.editions') e
   WHERE s.career_id=? ORDER BY s.number DESC,e.key`,[careerId]).map(row=>({
   hit:{id:String(row.id),title:String(row.title),detail:`${row.year} · ${row.region}`,target:`competition:${row.season}:${row.id}`},
   search:normalizeSearch(row.title+' '+row.region+' '+row.year),
 }));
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
