import type {Career} from './career.ts';
import type {Contract,Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';
import type {Season} from './competitions.ts';
import {fixtureStageName,hashSeed} from './competitions.ts';
import {athleteAge,playerCondition} from './development.ts';
import {commercialRecognition,facilityDefinitions,type FacilityKind} from './finance.ts';
import {editorialOutlet,editorialQuota,seriesHeadline,newsKinds,type NewsKind,type NewsOutlet} from './news-editorial.ts';
import {countryRegions} from './countries.ts';
import {fanExpectation,fanProgress,socialFromNews,type FanExpectation,type SocialAuthor} from './news-social.ts';
import {competitionLabel,modalityLabel} from './modalities.ts';
import {recordedRivalries,rivalryHistory,resolveRumor,rumorWindow} from './news-stories.ts';
import {academyChampions,retrospectiveDay,seasonRetrospective} from './news-retrospective.ts';

type Bind=(string|number)[];
type Row=Record<string,unknown>;
type Run=(sql:string,bind:Bind)=>void;
type Read=(sql:string,bind:Bind)=>Row|undefined;
type All=(sql:string,bind:Bind)=>Row[];
export const newsCategories=['Mercado','Campeonatos','Organizações','Jogadores'] as const;
export type NewsCategory=typeof newsCategories[number];
export type NewsVisual={kind:'match'|'transfer'|'trophy'|'player'|'organization';label?:string;home?:string;away?:string;homeOrganizationId?:string;awayOrganizationId?:string;score?:[number,number];source?:string;destination?:string};
export type NewsItem={id:string;day:number;category:NewsCategory;title:string;summary:string;playerId?:number;organizationId?:string;fixtureId?:string;target?:'finances';
 content?:string;mode?:string;origin?:string;relevance?:number;channel?:'public'|'messages'|'social';competitionId?:string;season?:number;socialAuthor?:SocialAuthor;
 relatedOrganizationIds?:string[];visual?:NewsVisual;kind?:NewsKind;outlet?:NewsOutlet;
 sourceNewsId?:string;relatedFixtureIds?:string[];relatedStoryIds?:string[];credibility?:'baixa'|'média'};
export type NewsFilter={category?:string;query?:string;mode?:string;organizationId?:string;page?:number;pageSize?:number;channel?:'public'|'messages'|'social';scope?:'world';order?:'relevance';kind?:NewsKind;includeHighlights?:boolean;retrospectives?:boolean};
export type NewsPage={items:NewsItem[];total:number;available:{categories:string[];modes:string[];organizations:string[]};highlights?:NewsItem[];social?:{limit:number;expectation:FanExpectation;progress?:string}};
// Legacy private reports remain private when old rows omit the channel.
export const newsChannelSql="COALESCE(json_extract(data,'$.channel'),CASE WHEN news_key LIKE 'mood:%' OR news_key LIKE 'growth:%' OR news_key LIKE 'prospect:%' THEN 'messages' ELSE 'public' END)";

export function dailyActivity(all:All,careerId:string,day:number){
 const rows=all(`SELECT json_extract(f.value,'$.id') id,json_extract(e.value,'$.name') competition,
   json_extract(e.value,'$.mode') mode,json_extract(f.value,'$.day') scheduled,
   json_extract(f.value,'$.result.completedDay') completed,json_extract(f.value,'$.result.score') score,
   json_extract(f.value,'$.result.administrative') administrative,
   json_extract(h.value,'$.name') home,json_extract(a.value,'$.name') away
   FROM web_competition_seasons s, json_each(s.data,'$.editions') e, json_each(e.value,'$.fixtures') f
   JOIN json_each(e.value,'$.participants') h ON json_extract(h.value,'$.id')=json_extract(f.value,'$.home')
   JOIN json_each(e.value,'$.participants') a ON json_extract(a.value,'$.id')=json_extract(f.value,'$.away')
   WHERE s.career_id=? AND json_extract(s.data,'$.startDay')<=?
   AND (completed=? OR (scheduled>? AND scheduled<=?))
   ORDER BY scheduled,competition,id`,[careerId,day+7,day,day,day+7]);
 const match=(row:Row)=>({id:String(row.id),competition:String(row.competition),mode:String(row.mode),
   home:String(row.home),away:String(row.away),day:Number(row.scheduled)});
 const results=rows.filter(row=>row.completed===day).map(row=>({...match(row),day,
   score:row.score?JSON.parse(String(row.score)) as [number,number]:undefined,administrative:!!row.administrative}));
 const upcoming=rows.filter(row=>Number(row.scheduled)>day&&Number(row.completed??Infinity)>day).slice(0,12).map(match);
 const stories=all(`SELECT data FROM web_news WHERE career_id=? AND day=?
   AND ${newsChannelSql}='public' AND COALESCE(json_extract(data,'$.kind'),'confirmed')='confirmed'
   ORDER BY COALESCE(json_extract(data,'$.relevance'),30) DESC,sequence DESC`,[careerId,day])
   .map(row=>JSON.parse(String(row.data)) as NewsItem);
 const signings=Number(all("SELECT COUNT(*) total FROM web_ai_cash_events WHERE career_id=? AND day=? AND event_key LIKE 'hire:%'",[careerId,day])[0]?.total??0);
 return {day,results,upcoming,stories,signings};
}
export const newsSchema=`
CREATE TABLE IF NOT EXISTS web_news (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,news_key TEXT NOT NULL,day INTEGER NOT NULL,
 category TEXT NOT NULL,sequence INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(career_id,news_key)
);
CREATE INDEX IF NOT EXISTS web_news_date ON web_news(career_id,day DESC,sequence DESC);
CREATE TABLE IF NOT EXISTS web_news_marks (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,kind TEXT NOT NULL,entity_id TEXT NOT NULL,
 day INTEGER NOT NULL,value REAL NOT NULL,PRIMARY KEY(career_id,kind,entity_id)
);
CREATE TABLE IF NOT EXISTS web_world_events (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,event_key TEXT NOT NULL,day INTEGER NOT NULL,
 player_id INTEGER NOT NULL,kind TEXT NOT NULL,delta REAL NOT NULL,PRIMARY KEY(career_id,event_key)
);
`;

export function recordNews(run:Run,read:Read,careerId:string,item:NewsItem){
 if(read('SELECT 1 FROM web_news WHERE career_id=? AND news_key=?',[careerId,item.id]))return false;
 const sequence=Number(read('SELECT COALESCE(MAX(sequence),0)+1 next FROM web_news WHERE career_id=?',[careerId])?.next??1);
 run('INSERT INTO web_news VALUES(?,?,?,?,?,?)',[careerId,item.id,item.day,item.category,sequence,JSON.stringify(item)]);return true;
}
export function listNews(read:Read,all:All,careerId:string,filter:NewsFilter,players:Pick<Player,'id'|'mode'>[]=[]):NewsPage{
 const page=filter.page??0,pageSize=filter.pageSize??20;
 if(!Number.isInteger(page)||page<0||page>100000||!Number.isInteger(pageSize)||pageSize<1||pageSize>50||
   (filter.category&&!newsCategories.includes(filter.category as NewsCategory))||
   (filter.channel&&!['public','messages','social'].includes(filter.channel))||
   (filter.scope&&filter.scope!=='world')||(filter.order&&filter.order!=='relevance')||
   (filter.kind&&!Object.hasOwn(newsKinds,filter.kind))||
   (filter.mode&&filter.mode!=='MOBA'&&filter.mode!=='FPS'))throw Error('Filtro de notícias inválido.');
 const bind:Bind=[careerId],where=['career_id=?'];
 // Legacy private reports remain stored and accessible, but never become public news.
 const channel=newsChannelSql;
 if(filter.channel){where.push(channel+'=?');bind.push(filter.channel);}
 else where.push(channel+"!='social'");
 if(filter.retrospectives)where.push("news_key LIKE 'retrospective:%'");
 const playerModes=JSON.stringify(Object.fromEntries(players.map(player=>[player.id,player.mode])));
 const mode="COALESCE(json_extract(data,'$.mode'),json_extract(?, '$.' || json_extract(data,'$.playerId')), (SELECT mode FROM careers WHERE id=?))";
 const facets=all('SELECT DISTINCT category,'+mode+" mode,json_extract(data,'$.organizationId') organizationId,json_extract(data,'$.relatedOrganizationIds') related FROM web_news WHERE "+where.join(' AND '),[playerModes,careerId,...bind]);
 const available={categories:[...new Set(facets.map(r=>String(r.category)))].sort(),modes:[...new Set(facets.map(r=>String(r.mode)))].sort(),organizations:[...new Set(facets.flatMap(r=>[...(r.organizationId?[String(r.organizationId)]:[]),...(r.related?JSON.parse(String(r.related)) as string[]:[])]))].sort()};
 if(filter.category){where.push('category=?');bind.push(filter.category);}
 if(filter.kind){where.push("COALESCE(json_extract(data,'$.kind'),'confirmed')=?");bind.push(filter.kind);}
 if(filter.organizationId){where.push("(json_extract(data,'$.organizationId')=? OR EXISTS(SELECT 1 FROM json_each(json_extract(data,'$.relatedOrganizationIds')) WHERE value=?))");bind.push(filter.organizationId,filter.organizationId);}
 if(filter.scope==='world')where.push("COALESCE(json_extract(data,'$.organizationId'),'')!='career' AND NOT EXISTS(SELECT 1 FROM json_each(json_extract(data,'$.relatedOrganizationIds')) WHERE value='career')");
 if(filter.mode){
   where.push(mode+'=?');
   bind.push(playerModes,careerId,filter.mode);
 }
 if(filter.query?.trim()){
   // SQLite lower() only folds ASCII. Fold Portuguese capitals explicitly for legacy JSON too.
   let text="lower(json_extract(data,'$.title')||' '||json_extract(data,'$.summary')||' '||COALESCE(json_extract(data,'$.content'),''))";
   for(const char of 'ÁÀÂÃÉÊÍÓÔÕÚÜÇ')text="replace("+text+",'"+char+"','"+char.toLowerCase()+"')";
   where.push('instr('+text+',?)>0');bind.push(filter.query.trim().toLowerCase());
 }
 const clause=where.join(' AND '),total=Number(read('SELECT COUNT(*) total FROM web_news WHERE '+clause,bind)?.total??0);
 const relevanceOrder="CASE WHEN day>=(SELECT day-30 FROM careers WHERE id=?) THEN 1 ELSE 0 END DESC,COALESCE(json_extract(data,'$.relevance'),30) DESC,day DESC,sequence DESC";
 const order=filter.order==='relevance'?relevanceOrder:'day DESC,sequence DESC';
 const items=all('SELECT data FROM web_news WHERE '+clause+' ORDER BY '+order+' LIMIT ? OFFSET ?',[...bind,...(filter.order==='relevance'?[careerId]:[]),pageSize,page*pageSize])
   .map(row=>JSON.parse(String(row.data)) as NewsItem);
 const highlights=filter.includeHighlights?all('SELECT data FROM web_news WHERE '+clause+' ORDER BY '+relevanceOrder+' LIMIT 3',[...bind,careerId]).map(row=>JSON.parse(String(row.data)) as NewsItem):undefined;
 const social=filter.channel==='social'?socialSettings(read,careerId,true):undefined;
 return {items,total,available,...(highlights?{highlights}:{}),...(social?{social}:{})};
}

export function currentPlayerSituation(player:Player,contracts:Contract[],organizations:Record<string,string>,careerName:string){
 const contract=contracts.find(c=>c.player_id===player.id);
 if(contract)return contract.academy?careerName+' · Academy':careerName;
 if(player.organization)return organizations[player.organization]??player.organization;
 if(player.status==='retired')return 'Aposentado';if(player.status==='ranked')return 'Ranked · amador';return 'Livre no mercado';
}

export function latestFanGoal(read:Read,careerId:string){
 const mark=read("SELECT value,day,entity_id FROM web_news_marks WHERE career_id=? AND kind='fan-expectation' ORDER BY day DESC,CAST(entity_id AS INTEGER) DESC LIMIT 1",[careerId]);
 return mark?{season:Number(mark.entity_id),expectation:Number(mark.value) as FanExpectation,day:Number(mark.day)}:undefined;
}

export function socialSettings(read:Read,careerId:string,showProgress=false){
 const row=read("SELECT value FROM web_news_marks WHERE career_id=? AND kind='social-limit' AND entity_id='feed'",[careerId]);
 const mark=latestFanGoal(read,careerId);
 const expectation=mark?.expectation??0;
 const season=showProgress&&mark?read('SELECT s.data,c.mode,c.day FROM web_competition_seasons s JOIN careers c ON c.id=s.career_id WHERE s.career_id=? AND s.number=?',[careerId,mark.season]):undefined;
 const progress=season?fanProgress(JSON.parse(String(season.data)),String(season.mode),Number(season.day),expectation,Number(mark!.day)):undefined;
 return {limit:Number(row?.value??2),expectation,progress};
}

export function recordFanExpectation(run:Run,read:Read,career:Career,season:Season,prior:Season[]){
 const existing=read("SELECT value FROM web_news_marks WHERE career_id=? AND kind='fan-expectation' AND entity_id=?",[career.id,String(season.number)]);
 if(existing)return Number(existing.value) as FanExpectation;
 const editions=prior.flatMap(previous=>previous.editions).filter(e=>e.mode===career.mode);
 const entered=season.editions.filter(e=>e.mode===career.mode&&e.participants.some(team=>team.id==='career'));
 const exposure=editions.reduce((total,event)=>total+event.fixtures.filter(game=>game.result&&(game.home==='career'||game.away==='career')).length,0);
 const partners=Number(read("SELECT COUNT(*) n FROM web_sponsors WHERE career_id=? AND state='accepted'",[career.id])?.n??0);
 const starters=Number(read("SELECT COUNT(*) n FROM web_current_contracts WHERE career_id=? AND starter=1",[career.id])?.n??0);
 const expectation=fanExpectation({reputation:career.reputation??40,recognition:commercialRecognition(career.day,exposure,partners),
   titles:editions.filter(edition=>edition.champion==='career').length,
   access:!!season.pyramid&&entered.some(event=>event.key===season.pyramid!.access),
   international:entered.some(event=>event.prestige!=='Regional'),starters});
 run("INSERT INTO web_news_marks VALUES(?,'fan-expectation',?,?,?)",[career.id,String(season.number),career.day,expectation]);
 return expectation;
}

export function relatedNews(read:Read,all:All,career:Career,newsId:string){
 if(newsId.startsWith('social:')){
   const source=read(`SELECT p.data FROM web_news s JOIN web_news p ON p.career_id=s.career_id
     AND p.news_key=COALESCE(json_extract(s.data,'$.sourceNewsId'),substr(s.news_key,8))
     WHERE s.career_id=? AND s.news_key=? AND json_extract(s.data,'$.channel')='social'
     AND COALESCE(json_extract(p.data,'$.channel'),'public')='public' AND p.day<=?
     AND p.news_key NOT LIKE 'mood:%' AND p.news_key NOT LIKE 'growth:%' AND p.news_key NOT LIKE 'prospect:%'`,[career.id,newsId,career.day]);
   return {items:source?[JSON.parse(String(source.data)) as NewsItem]:[],rumor:undefined};
 }
 const row=read("SELECT data FROM web_news WHERE career_id=? AND news_key=? AND COALESCE(json_extract(data,'$.channel'),'public')='public' AND news_key NOT LIKE 'mood:%' AND news_key NOT LIKE 'growth:%' AND news_key NOT LIKE 'prospect:%'",[career.id,newsId]);
 if(!row)return {items:[]};
 const item=JSON.parse(String(row.data)) as NewsItem;
 const fixtures=JSON.stringify([...new Set([...(item.relatedFixtureIds??[]),...(item.fixtureId?[item.fixtureId]:[])])]);
 const matches=all(`SELECT data FROM web_news WHERE career_id=? AND news_key<>? AND day<=?
   AND COALESCE(json_extract(data,'$.channel'),'public')='public'
   AND news_key NOT LIKE 'mood:%' AND news_key NOT LIKE 'growth:%' AND news_key NOT LIKE 'prospect:%'
   AND (news_key=? OR json_extract(data,'$.sourceNewsId')=? OR json_extract(data,'$.playerId')=?
   OR news_key IN (SELECT value FROM json_each(?))
   OR EXISTS(SELECT 1 FROM json_each(data,'$.relatedStoryIds') WHERE value=?)
   OR json_extract(data,'$.fixtureId') IN (SELECT value FROM json_each(?))
   OR EXISTS(SELECT 1 FROM json_each(data,'$.relatedFixtureIds') WHERE value IN (SELECT value FROM json_each(?))))
   ORDER BY day DESC,sequence DESC LIMIT 12`,[career.id,newsId,career.day,item.sourceNewsId??'',newsId,item.playerId??0,JSON.stringify(item.relatedStoryIds??[]),newsId,fixtures,fixtures])
   .map(record=>JSON.parse(String(record.data)) as NewsItem).reverse();
 const rumor=item.kind==='rumor'?resolveRumor(item,item.playerId===undefined?[]:all(`
   SELECT data FROM web_news WHERE career_id=? AND day>? AND day<=? AND json_extract(data,'$.playerId')=?
   AND ${newsChannelSql}='public' AND json_extract(data,'$.origin') IN ('contract','ai','ai-transfer','retirement') ORDER BY day,sequence`,
   [career.id,item.day,Math.min(career.day,item.day+rumorWindow),item.playerId]).map(record=>JSON.parse(String(record.data)) as NewsItem),career.day):undefined;
 // Keep the original report and outcome accessible even after a long career.
 if(rumor){
   const source=item.sourceNewsId&&read(`SELECT data FROM web_news WHERE career_id=? AND news_key=? AND day<=? AND ${newsChannelSql}='public'`,
     [career.id,item.sourceNewsId,item.day]);
   for(const entry of [source?JSON.parse(String(source.data)) as NewsItem:undefined,rumor.evidence]){
     if(entry&&!matches.some(row=>row.id===entry.id))matches.push(entry);
   }
   matches.sort((a,b)=>a.day-b.day);
 }
 return {items:matches,rumor};
}

// One worker-local index of completed series. Never retain player stats, maps or full seasons.
export type EditorialHistory={careerId:string;season:number;day:number;pairs:ReturnType<typeof rivalryHistory>};
export function synchronizeNews(run:Run,read:Read,all:All,career:Career,players:Player[],catalog:WorldCatalog,history?:EditorialHistory){
 const byId=new Map(players.map(p=>[p.id,p])),organizations=new Map(catalog.organizations.map(org=>[org.id,org.name]));
 const nickname=(id:number)=>byId.get(id)?.nickname??'Atleta '+id;
 const allowed=editorialQuota();
 const latest=Number(read('SELECT MAX(number) n FROM web_competition_seasons WHERE career_id=?',[career.id])?.n??0);
 const cached=history?.careerId===career.id&&history.season===latest&&history.day<=career.day?history:undefined;
 const seasons=all('SELECT data FROM web_competition_seasons WHERE career_id=? AND number>=? ORDER BY number',[career.id,cached?latest:0]).map(row=>JSON.parse(String(row.data)) as Season);
 // Revisit the last synchronized day for same-day actions. Stable keys prevent repeat publication.
 const since=cached?.day??1;
 const archived=new Set(all("SELECT news_key FROM web_news WHERE career_id=? AND news_key LIKE 'retrospective:%'",[career.id]).map(row=>Number(String(row.news_key).slice(14))));
 const currentSeason=seasons.at(-1),social=socialSettings(read,career.id);
 const academy=new Map(all('SELECT player_id,MIN(day) day FROM web_academy_snapshots WHERE career_id=? AND day<=? GROUP BY player_id',
   [career.id,career.day]).map(row=>[Number(row.player_id),Number(row.day)]));
 const socialQueue:{entry:NewsItem;priority:number}[]=[];
 const existingStart=read("SELECT day FROM web_news_marks WHERE career_id=? AND kind='social-start' AND entity_id='feed'",[career.id]);
 const socialStart=Number(existingStart?.day??Math.max(1,career.day-7));
 if(!existingStart)run("INSERT INTO web_news_marks VALUES(?,'social-start','feed',?,0)",[career.id,socialStart]);
 if(currentSeason)social.expectation=recordFanExpectation(run,read,career,currentSeason,seasons.slice(0,-1));
 const expectations=new Map(all("SELECT entity_id,value FROM web_news_marks WHERE career_id=? AND kind='fan-expectation'",[career.id]).map(row=>[Number(row.entity_id),Number(row.value) as FanExpectation]));
 const post=(item:NewsItem)=>{
   const player=item.playerId===undefined?undefined:byId.get(item.playerId);
   const mode=item.mode??player?.mode??career.mode,kind=item.kind??'confirmed';
   const knownRating=item.day===career.day?player?.overall:player?.developmentHistory?.filter(point=>point.day<=item.day).at(-1)?.overall;
   const star=item.category==='Mercado'&&(knownRating??0)>=85;
   const own=item.organizationId==='career'||item.relatedOrganizationIds?.includes('career');
   const relevance=item.relevance??(star?83:item.category==='Mercado'?55:35);
   const trophy=item.id.startsWith('champion:');
   if(item.day>career.day||(!trophy&&!allowed(item.day,mode,kind,own?'own':relevance>=80?'major':'routine')))return false;
   const article:NewsItem={origin:item.id.split(':')[0],content:item.summary,
     visual:{kind:item.playerId?'player':'organization'},...item,mode,kind,outlet:editorialOutlet(item.category,mode,kind),relevance};
   const added=recordNews(run,read,career.id,article);
   if(added&&social.limit>0&&item.day>=socialStart){
     const entry=socialFromNews(article,career.name,item.season===undefined?social.expectation:expectations.get(item.season)??0,player?.nickname);
     if(entry)socialQueue.push({entry,priority:relevance});
   }
   return added;
 };
 for(const contract of all('SELECT * FROM web_contracts WHERE career_id=? AND start_day BETWEEN ? AND ? ORDER BY start_day,player_id',[career.id,since,career.day])){
   const id=Number(contract.player_id),day=Number(contract.start_day);
   const transfer=read(`SELECT q.organization FROM web_negotiations n JOIN web_transfer_quotes q ON q.negotiation_id=n.id
     JOIN web_ai_cash_events a ON a.career_id=n.career_id AND a.organization=q.organization AND a.amount=q.fee
       AND a.event_key LIKE 'transfer:%' AND (n.id=substr(a.event_key,10) OR n.id LIKE '%:'||substr(a.event_key,10))
     WHERE n.career_id=? AND n.player_id=? AND n.state='signed' AND a.day=? ORDER BY n.opened_day DESC LIMIT 1`,[career.id,id,day]);
   const source=String(transfer?.organization??'');
   post({id:'contract:'+id+':'+day,day,category:'Mercado',title:source?nickname(id)+' é transferido para '+career.name:[nickname(id)+' assina com '+career.name,career.name+' reforça o elenco: '+nickname(id)+' assina',nickname(id)+' assina e chega para defender '+career.name][hashSeed('contract:'+id+':'+day)%3],
     summary:source?'Transferência confirmada de '+(organizations.get(source)??source)+' para '+career.name+'.':[
       nickname(id)+' passa a integrar o elenco de '+career.name+'.',
       career.name+' reforça seu elenco com a chegada de '+nickname(id)+'.',
       'Novo nome no elenco: '+nickname(id)+' assina com '+career.name+'.',
     ][hashSeed('contract:'+id+':'+day)%3],
     content:source?nickname(id)+' deixa '+(organizations.get(source)??source)+' e assina com '+career.name+'. A transferência está concluída.':nickname(id)+' assina com '+career.name+'. A contratação está confirmada.',
     visual:{kind:'transfer',source:source?organizations.get(source)??source:undefined,destination:career.name},relatedOrganizationIds:source?[source,'career']:['career'],playerId:id,organizationId:'career'});
 }
 if(read("SELECT 1 FROM sqlite_master WHERE type='table' AND name='web_loans'",[])){
   for(const loan of all('SELECT player_id,start_day,end_day,origin,club FROM web_loans WHERE career_id=? AND start_day BETWEEN ? AND ? ORDER BY start_day,player_id',[career.id,since,career.day])){
     const id=Number(loan.player_id),day=Number(loan.start_day);
     const source=loan.origin==='career'?career.name:String(loan.club),destination=loan.origin==='career'?String(loan.club):career.name;
     post({id:'loan:'+id+':'+day,day,category:'Mercado',title:nickname(id)+' chega por empréstimo a '+destination,
       summary:source+' cede o atleta por '+(Number(loan.end_day)-day+1)+' dias e mantém a responsabilidade pelo salário.',
       visual:{kind:'transfer',source,destination},playerId:id,organizationId:'career'});
   }
 }
 const closures=all('SELECT * FROM web_contract_closures WHERE career_id=? AND day BETWEEN ? AND ? ORDER BY day,player_id,start_day',[career.id,since,career.day]);
 const departure=(id:number,day:number,start:number,reason:string)=>post({id:'departure:'+id+':'+day+':'+start,day,category:'Mercado',
   title:nickname(id)+(reason==='sold'?' é vendido por ':' é dispensado por ')+career.name,
   summary:reason==='sold'?career.name+' confirma a saída de '+nickname(id)+' por transferência.':nickname(id)+' deixa o elenco de '+career.name+' após o encerramento do vínculo.',visual:{kind:'transfer',source:career.name},playerId:id,organizationId:'career'});
 for(const closure of closures)departure(Number(closure.player_id),Number(closure.day),Number(closure.start_day),String(closure.reason));
 for(const row of all("SELECT player_id,day,kind,COUNT(*) total FROM web_market_moves WHERE career_id=? AND day>=? AND kind IN ('sold','released') GROUP BY player_id,day,kind ORDER BY day",[career.id,since])){
   const known=closures.filter(c=>c.player_id===row.player_id&&c.day===row.day&&c.reason===row.kind).length;
   if(Number(row.total)>known)departure(Number(row.player_id),Number(row.day),0,String(row.kind));
 }
 for(const row of all("SELECT player_id,day FROM web_market_moves WHERE career_id=? AND day>=? AND kind='renewed' ORDER BY day,player_id",[career.id,since])){
   const id=Number(row.player_id),day=Number(row.day);
   post({id:'renewal:'+id+':'+day,day,category:'Mercado',title:nickname(id)+' renova com '+career.name,summary:'A renovação do contrato foi confirmada pela organização.',playerId:id,organizationId:'career'});
 }
 for(const row of all(`SELECT c.player_id,c.start_day,c.end_day FROM web_contracts c WHERE career_id=? AND end_day>=? AND end_day<?
   AND NOT EXISTS(SELECT 1 FROM web_contract_closures x WHERE x.career_id=c.career_id AND x.player_id=c.player_id AND x.start_day=c.start_day) ORDER BY end_day`,[career.id,since-1,career.day])){
   const id=Number(row.player_id);
   post({id:'expiry:'+id+':'+row.start_day,day:Number(row.end_day)+1,category:'Mercado',title:nickname(id)+' encerra vínculo com '+career.name,
     summary:'Chega ao fim o contrato de '+nickname(id)+' com '+career.name+'.',visual:{kind:'transfer',source:career.name},playerId:id,organizationId:'career'});
 }
 for(const row of all("SELECT * FROM web_ai_cash_events WHERE career_id=? AND day>=? AND event_key LIKE 'hire:%' ORDER BY day,event_key",[career.id,since])){
   const id=Number(String(row.event_key).split(':').at(-2)),org=String(row.organization);
   post({id:'ai:'+row.event_key,day:Number(row.day),category:'Mercado',title:nickname(id)+' assina com '+(organizations.get(org)??org),
     summary:[(organizations.get(org)??org)+' reforça o elenco com '+nickname(id)+'.',nickname(id)+' tem chegada confirmada ao elenco de '+(organizations.get(org)??org)+'.'][hashSeed(String(row.event_key))%2],
     visual:{kind:'transfer',destination:organizations.get(org)??org},playerId:id,organizationId:org});
 }
 for(const row of all(`SELECT day,buyer,player_id,data FROM web_ai_approaches WHERE career_id=? AND day<=?
   AND json_extract(data,'$.state')='signed' AND json_extract(data,'$.seller')<>'career'
   AND json_extract(data,'$.fee')>=1500000 ORDER BY day,buyer,player_id`,[career.id,career.day])){
   const move=JSON.parse(String(row.data)) as {seller:string;fee:number};
   const id=Number(row.player_id),buyer=String(row.buyer);
   const origin=organizations.get(move.seller)??move.seller,destination=organizations.get(buyer)??buyer;
   post({id:'ai-transfer:'+buyer+':'+id+':'+row.day,day:Number(row.day),category:'Mercado',kind:'confirmed',
     title:nickname(id)+' é transferido para '+destination,summary:'Transferência confirmada de '+origin+' para '+destination+'.',
     visual:{kind:'transfer',source:origin,destination},playerId:id,organizationId:buyer,relatedOrganizationIds:[move.seller,buyer],
     relevance:move.fee>=8000000?82:57});
 }
 for(const season of seasons.filter(season=>!archived.has(season.number)))for(const edition of season.editions){
   const event=competitionLabel(edition.name);
   const meetings=new Map<string,number>();
   for(const game of [...edition.fixtures].sort((a,b)=>(a.result?.completedDay??Infinity)-(b.result?.completedDay??Infinity)||a.id.localeCompare(b.id))){
     if(!game.result||game.result.completedDay>career.day)continue;
     const pair=[game.home,game.away].sort().join(':');
     const prior=meetings.get(pair)??0;
     if(!game.result.administrative)meetings.set(pair,prior+1);
     if(!game.result||(game.phase==='regular'&&game.home!=='career'&&game.away!=='career'))continue;
     const home=edition.participants.find(p=>p.id===game.home),away=edition.participants.find(p=>p.id===game.away),winner=edition.participants.find(p=>p.id===game.result!.winner);if(!home||!away||!winner)continue;
     const loser=winner.id===home.id?away:home,phase=fixtureStageName(edition,game).toLowerCase();
     const upset=winner.reputation+15<loser.reputation;
     if(game.result.administrative){
       post({id:'series:'+game.id,day:game.result.completedDay,category:'Campeonatos',title:'Decisão administrativa dá resultado a '+winner.name,
         summary:'Resultado oficial atribuído em '+event+' por escalação inelegível.',mode:edition.mode,competitionId:edition.id,season:season.number,
         relevance:game.phase==='final'?90:60,relatedOrganizationIds:[home.organization,away.organization],organizationId:winner.organization,fixtureId:game.id});
       continue;
     }
     const impact=game.phase==='final'?90:upset?80:game.phase==='regular'?45:65;
     const prestige=edition.prestige==='Major'?8:edition.prestige==='Internacional'?5:0;
     const local=edition.region===countryRegions[career.country]||edition.region==='Brasil'&&career.country==='BR';
     post({id:'series:'+game.id,day:game.result.completedDay,category:'Campeonatos',title:seriesHeadline(game.id,winner.name,loser.name,event,phase,upset),
       summary:home.name+' '+game.result.score[0]+' × '+game.result.score[1]+' '+away.name+' · MD'+game.bestOf+'.',
       content:event+' · '+phase+'. '+winner.name+' venceu '+loser.name+'.\n\n'+home.name+' '+game.result.score[0]+' × '+game.result.score[1]+' '+away.name+'. Série melhor de '+game.bestOf+'.',
       mode:edition.mode,competitionId:edition.id,season:season.number,relevance:Math.min(99,impact+prestige+Math.min(prior,3)+Number(local)*3),
       visual:{kind:'match',label:event,home:home.name,away:away.name,homeOrganizationId:home.organization,awayOrganizationId:away.organization,score:game.result.score},relatedOrganizationIds:[home.organization,away.organization],organizationId:winner.organization,fixtureId:game.id});
     if(upset&&game.phase==='final')post({
       id:'analysis:'+game.id,day:game.result.completedDay,kind:'opinion',category:'Campeonatos',title:'A leitura da Mesa de Jogo: a final de '+event,
       summary:'Na nossa leitura, a final mostra por que a reputação de entrada não decide uma série.',
       content:`${winner.name} venceu ${loser.name}, que tinha maior reputação registrada entre os participantes. ${prior?`As equipes já haviam se enfrentado ${prior} ${prior===1?'vez':'vezes'} nesta edição. `:''}Para a Mesa de Jogo, o contraste torna o desfecho uma surpresa esportiva.`,
       mode:edition.mode,competitionId:edition.id,season:season.number,relevance:77,fixtureId:game.id,relatedOrganizationIds:[home.organization,away.organization],
     });
   }
   // Common results outside the user's organization share one bulletin per completed date/round.
   const groups=new Map<string,typeof edition.fixtures>();
   for(const game of edition.fixtures){
     if(!game.result||game.result.completedDay>career.day||game.phase!=='regular'||game.home==='career'||game.away==='career')continue;
     const key=game.round+':'+game.result.completedDay;groups.set(key,[...(groups.get(key)??[]),game]);
   }
   for(const [key,games] of groups){
     const lines=games.flatMap(game=>{
       const home=edition.participants.find(p=>p.id===game.home),away=edition.participants.find(p=>p.id===game.away);
       return home&&away?[game.result!.administrative?`${home.name} × ${away.name} · Resultado administrativo (${game.result!.winner===home.id?home.name:away.name})`:home.name+' '+game.result!.score[0]+' × '+game.result!.score[1]+' '+away.name]:[];
     });if(!lines.length)continue;
     post({id:'round:'+edition.id+':'+key,day:games[0].result!.completedDay,category:'Campeonatos',title:event+': os resultados da rodada '+games[0].round,
       summary:lines.length+' '+(lines.length===1?'confronto concluído':'confrontos concluídos')+' na temporada regular.',content:lines.join('\n\n'),
       mode:edition.mode,competitionId:edition.id,season:season.number,relevance:30,visual:{kind:'match',label:event},
       relatedFixtureIds:games.map(game=>game.id),
       relatedOrganizationIds:[...new Set(games.flatMap(g=>edition.participants.filter(p=>p.id===g.home||p.id===g.away).map(p=>p.organization)))]});
   }
 }
 for(const award of all('SELECT * FROM web_competition_awards WHERE career_id=? ORDER BY day,competition_id',[career.id])){
   if(archived.has(Number(award.season))||(cached&&Number(award.season)<latest))continue;
   const edition=seasons.find(s=>s.number===award.season)?.editions.find(e=>e.id===award.competition_id),champion=edition?.participants.find(p=>p.id===award.team_id);
   const name=champion?.name??(award.organization==='career'?career.name:organizations.get(String(award.organization))??String(award.organization));
   const eventName=competitionLabel(String(award.name));
   const key='champion:'+award.season+':'+award.competition_id,final=edition?.fixtures.filter(g=>g.phase==='final'&&g.result&&g.result.completedDay<=Number(award.day)&&g.result.winner===award.team_id).sort((a,b)=>a.result!.completedDay-b.result!.completedDay).at(-1);
   const home=edition?.participants.find(p=>p.id===final?.home),away=edition?.participants.find(p=>p.id===final?.away);
   const finalText=final?.result?.administrative?' A decisão foi administrativa.':final?.result&&home&&away?'\n\nNa decisão: '+home.name+' '+final.result.score[0]+' × '+final.result.score[1]+' '+away.name+'. Série melhor de '+final.bestOf+'.':'';
   post({id:key,day:Number(award.day),category:'Campeonatos',title:[name+' vence '+eventName,name+' conquista o título de '+eventName,'A taça de '+eventName+' fica com '+name][hashSeed(key)%3],
     content:name+' conquista '+eventName+', competição de prestígio '+String(award.prestige).toLowerCase()+'.'+finalText,
     summary:name+' conquista '+eventName+' e leva o título '+String(award.prestige).toLowerCase()+'.',mode:String(award.mode),competitionId:String(award.competition_id),season:Number(award.season),relevance:100,
     visual:{kind:'trophy',label:String(eventName),destination:name},organizationId:String(award.organization),fixtureId:final?.id});
   if(edition)for(const story of academyChampions(edition,String(award.organization),career.name,academy))post(story);
 }
 for(const row of all("SELECT event_key,day,description FROM web_cash_events WHERE career_id=? AND day>=? AND category='facility' ORDER BY day,event_key",[career.id,since])){
   const [,kind,level]=String(row.event_key).split(':'),definition=facilityDefinitions[kind as FacilityKind];if(!definition)continue;
   post({id:'organization:'+row.event_key,day:Number(row.day),category:'Organizações',title:career.name+' melhora '+definition.name,
     summary:'A instalação chegou ao nível '+level+'. '+definition.description,organizationId:'career',target:'finances'});
 }
 // An archived, public expiry is evidence of a free athlete, not of buyer interest.
 for(const row of all("SELECT data FROM web_news WHERE career_id=? AND day BETWEEN ? AND ? AND news_key LIKE 'expiry:%' AND COALESCE(json_extract(data,'$.channel'),'public')='public' ORDER BY day,sequence",
   [career.id,Math.max(1,career.day-7),career.day])){
   const source=JSON.parse(String(row.data)) as NewsItem;
   const player=source.playerId===undefined?undefined:byId.get(source.playerId);
   if(!player||player.status||player.organization||read('SELECT 1 FROM web_current_contracts WHERE career_id=? AND player_id=?',[career.id,player.id]))continue;
   if(source.kind!=='confirmed')continue;
   const renewal=read(`SELECT news_key FROM web_news WHERE career_id=? AND news_key LIKE 'renewal:%' AND day>=? AND day<?
     AND ${newsChannelSql}='public' AND json_extract(data,'$.kind')='confirmed' AND json_extract(data,'$.playerId')=? ORDER BY day DESC LIMIT 1`,
     [career.id,Number(source.id.split(':').at(-1))||source.day,source.day,player.id]);
   post({id:'rumor:'+source.id,day:source.day,kind:'rumor',outlet:'market',credibility:renewal?'média':'baixa',category:'Mercado',title:`Futuro de ${player.nickname} segue em aberto`,
     relatedStoryIds:renewal?[String(renewal.news_key)]:undefined,
     summary:(renewal?'O atleta já havia renovado o vínculo que agora chegou ao fim. ':'O fim do contrato é público. ')+'Uma nova assinatura é uma possibilidade, sem destino ou interesse confirmado.',
     sourceNewsId:source.id,playerId:player.id,mode:source.mode??player.mode,organizationId:source.organizationId,relevance:48});
 }
 for(const rivalry of recordedRivalries(seasons,career.day,cached?.pairs)){
   const recent=rivalry.milestone.at(-1)!;
   if(recent.day<socialStart||recent.day<since)continue;
   const facts=rivalry.milestone.map(game=>`Dia ${game.day} · ${game.names[0]} ${game.score[0]} × ${game.score[1]} ${game.names[1]}${game.decisive?' · eliminatória':''}`);
   post({id:'rivalry:'+rivalry.id,day:recent.day,kind:'confirmed',category:'Campeonatos',title:`Confronto recorrente: ${recent.names[0]} × ${recent.names[1]}`,
     summary:'Três séries oficiais, com pelo menos uma disputa de playoffs, sustentam a rivalidade nesta modalidade.',
     content:facts.join('\n\n'),mode:rivalry.mode,relatedOrganizationIds:rivalry.organizations,fixtureId:recent.id,
     relatedFixtureIds:rivalry.milestone.map(game=>game.id),relevance:80});
 }
 for(let index=0;index<seasons.length;index++){
   const season=seasons[index];
   if(archived.has(season.number))continue;
   const finished=retrospectiveDay(season);
   if(finished===undefined||finished>career.day||(season!==currentSeason&&finished<socialStart))continue;
   const stories=all(`SELECT data FROM web_news WHERE career_id=? AND day BETWEEN ? AND ?
     AND COALESCE(json_extract(data,'$.channel'),'public')='public' AND json_extract(data,'$.kind')='confirmed'
     AND json_extract(data,'$.origin') IN ('contract','ai','ai-transfer','departure','expiry','renewal','loan','rivalry','academy-champion','foundation','retirement','organization')
     ORDER BY json_extract(data,'$.relevance') DESC,day DESC,sequence DESC`,
     [career.id,season.startDay,finished]).map(row=>JSON.parse(String(row.data)) as NewsItem);
   const prior=cached&&latest>1?read('SELECT data FROM web_competition_seasons WHERE career_id=? AND number<? ORDER BY number DESC LIMIT 1',[career.id,latest]):undefined;
   const archive=seasonRetrospective(season,prior?JSON.parse(String(prior.data)):seasons[index-1],career.day,career.name,stories,academy);
   if(archive)recordNews(run,read,career.id,{...archive,relatedStoryIds:archive.relatedStoryIds.filter(id=>
     !!read('SELECT 1 FROM web_news WHERE career_id=? AND news_key=?',[career.id,id]))});
 }
 const daily=new Map<number,number>();
 for(const {entry} of socialQueue.sort((a,b)=>a.entry.day-b.entry.day||b.priority-a.priority||a.entry.id.localeCompare(b.entry.id))){
   const count=daily.get(entry.day)??Number(read("SELECT COUNT(*) n FROM web_news WHERE career_id=? AND day=? AND news_key LIKE 'social:%'",[career.id,entry.day])?.n??0);
   if(count>=social.limit){daily.set(entry.day,count);continue;}
   const added=recordNews(run,read,career.id,entry);
   daily.set(entry.day,count+Number(added));
 }
 return {careerId:career.id,season:latest,day:career.day,pairs:cached?.pairs??rivalryHistory(seasons.slice(0,-1),career.day)};
}

import {recordMorale} from './player-morale.ts';
export function processMoodEvent(run:Run,read:Read,careerId:string,players:Player[],owned:Set<number>,day:number,seed:number){
 if(day%7!==0||hashSeed(seed+':mood:'+day)%100>=15||read('SELECT 1 FROM web_world_events WHERE career_id=? AND day>?',[careerId,day-30]))return players;
 const eligible=players.filter(p=>owned.has(p.id)&&p.status!=='retired').sort((a,b)=>a.id-b.id);if(!eligible.length)return players;
 const roll=hashSeed(seed+':athlete:'+day),player=eligible[roll%eligible.length],before=playerCondition(player,day);
 const morale=Math.max(0,Math.min(100,before.morale+(roll%2?3:-3))),delta=Math.round((morale-before.morale)*100)/100;
 if(!delta)return players;
 const key='mood:'+day;
 run('INSERT INTO web_world_events VALUES(?,?,?,?,?,?)',[careerId,key,day,player.id,'morale',delta]);
 recordNews(run,read,careerId,{id:key,day,category:'Jogadores',channel:'messages',mode:player.mode,title:player.nickname+(delta>0?' demonstra motivação':' passa por queda de motivação'),
   summary:'Pequena variação de moral ('+(delta>0?'+':'')+delta.toLocaleString('pt-BR')+'). A recuperação segue o sistema normal da carreira.',playerId:player.id,organizationId:'career'});
 return players.map(p=>p.id===player.id?recordMorale({...p,condition:{...before,morale,day}},before.morale,{day,kind:"mood",ref:key}):p);
}

export function recordDevelopmentNews(run:Run,read:Read,career:Career,before:Player[],after:Player[],day:number,owned:Set<number>,growthMarks=new Map<number,number>()){
 const old=before===after?undefined:new Map(before.map(p=>[p.id,p]));
 for(const player of after){
   if(!owned.has(player.id)||player.status==='retired')continue;
   const previous=old?old.get(player.id):player;if(!previous)continue;
   let baseline=growthMarks.get(player.id);
   if(baseline===undefined){
     const mark=read("SELECT value FROM web_news_marks WHERE career_id=? AND kind='growth' AND entity_id=?",[career.id,String(player.id)]);
     baseline=Number(mark?.value??previous.overall);
     if(!mark)run("INSERT INTO web_news_marks VALUES(?,'growth',?,?,?)",[career.id,String(player.id),Math.max(1,day-1),baseline]);
     growthMarks.set(player.id,baseline);
   }
   if(player.overall<baseline+1)continue;
   recordNews(run,read,career.id,{id:'growth:'+player.id+':'+day,day,category:'Jogadores',channel:'messages',mode:player.mode,title:player.nickname+' registra evolução no treinamento',
     summary:'Overall passou de '+baseline.toLocaleString('pt-BR',{maximumFractionDigits:2})+' para '+player.overall.toLocaleString('pt-BR',{maximumFractionDigits:2})+' nos ciclos de desenvolvimento.',playerId:player.id,organizationId:'career'});
   run("UPDATE web_news_marks SET day=?,value=? WHERE career_id=? AND kind='growth' AND entity_id=?",[day,player.overall,career.id,String(player.id)]);
   growthMarks.set(player.id,player.overall);
 }
 if(!old)return;
 const newcomers=after.filter(p=>!old.has(p.id)&&p.status==='ranked'&&(p.estimateLow??0)>=85&&athleteAge(p.birthDay,day)<=21)
   .sort((a,b)=>(b.estimateLow??0)-(a.estimateLow??0)||a.id-b.id).slice(0,3);
 for(const player of newcomers)recordNews(run,read,career.id,{id:'prospect:'+player.id,day,category:'Jogadores',channel:'messages',mode:player.mode,title:player.nickname+' aparece entre as promessas da ranked',
   summary:'Relatório de observação: atleta de '+athleteAge(player.birthDay,day)+' anos disponível na ranked. Consulte o perfil para as informações de scouting.',playerId:player.id});
 for(const player of after.filter(p=>p.status==='retired'&&old.get(p.id)?.status!=='retired'&&p.retiredDay===day))recordNews(run,read,career.id,{id:'retired:'+player.id,day,category:'Jogadores',kind:'confirmed',channel:'public',
   title:player.nickname+' encerra a carreira',summary:player.nickname+' se despede da carreira de atleta em '+modalityLabel(player.mode)+'.',mode:player.mode,origin:'retirement',relevance:60,visual:{kind:'player'},playerId:player.id});
}
