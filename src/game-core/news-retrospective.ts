import {competitionTitles} from './competition-history.ts';
import type {Competition,Season} from './competitions.ts';
import type {NewsItem} from './news.ts';

export function academyChampions(edition:Competition,organizationId:string,careerName:string,academy:ReadonlyMap<number,number>){
 const history=edition.championship;
 if(!history||organizationId==='career'||!['moba_world','cs_major'].includes(edition.key))return [];
 return history.roster.filter(athlete=>(academy.get(athlete.id)??Infinity)<history.day).map(athlete=>({
   id:'academy-champion:'+edition.id+':'+athlete.id,day:history.day,category:'Jogadores',kind:'confirmed',mode:edition.mode,
   title:athlete.nickname+' conquista '+edition.name+' após passagem pela Academy de '+careerName,
   summary:athlete.nickname+' integra o elenco campeão registrado de '+history.champion.name+'.',
   organizationId,relatedOrganizationIds:[organizationId,'career'],season:edition.season,competitionId:edition.id,fixtureId:history.finalId,
   relatedStoryIds:['champion:'+edition.season+':'+edition.id],playerId:athlete.id,relevance:94,
   visual:{kind:'trophy',label:edition.name},
 } satisfies NewsItem));
}

export function retrospectiveDay(season:Season){
 if(!season.editions.length||season.editions.some(event=>!event.champion))return;
 return Math.max(...season.editions.map(event=>event.championship?.day??
   (event.fixtures.filter(game=>game.result).map(game=>game.result!.completedDay).sort((a,b)=>b-a)[0]??event.endDay)));
}

export function seasonRetrospective(season:Season,previous:Season|undefined,day:number,careerName:string,stories:NewsItem[],academy:ReadonlyMap<number,number>){
 const finished=retrospectiveDay(season);
 if(finished===undefined||finished>day)return;
 const titles=competitionTitles([season]);
 const events=season.editions.filter(edition=>edition.key!==season.pyramid?.playIn);
 if(!events.length)return;
 const partial=titles.length!==events.length||titles.some(({edition,history})=>!edition.championship||history.rosterCoverage!=='complete');
 const recorded=stories.filter(item=>item.day>=season.startDay&&item.day<=finished&&item.kind==='confirmed'&&(item.channel??'public')==='public');
 const ordered=titles.slice().sort((a,b)=>b.edition.reputationGain-a.edition.reputationGain||b.edition.prize-a.edition.prize||a.edition.id.localeCompare(b.edition.id));
 const paragraphs:string[]=[];
 const add=(label:string,values:string[])=>{if(values.length)paragraphs.push(label+'\n'+values.join('\n'));};
 const own=events.filter(event=>event.participants.some(team=>team.id==='career'));
 const name=own.map(event=>event.participants.find(team=>team.id==='career')?.name).find(Boolean)??(partial?'sua organização':careerName);
 const ownTitles=own.filter(event=>event.champion==='career').length;
 const total=ownTitles+(ownTitles===1?' título':' títulos');
 const changes=recorded.filter(item=>item.organizationId==='career'&&['contract','loan','expiry','renewal','departure'].includes(item.origin??'')).slice(0,6).sort((a,b)=>a.day-b.day);
 const appearances=new Map<number,string>();
 for(const event of own)for(const game of event.fixtures){
   if(!game.result||game.result.administrative||(game.home!=='career'&&game.away!=='career'))continue;
   for(const map of game.result.maps)for(const stat of map.stats){
     if(map.teams[stat.team].id==='career')appearances.set(stat.playerId,stat.nickname);
   }
 }
 add('Campanha de '+name,own.length?[total+'.',...own.map(event=>{
   const place=event.finalOrder.indexOf('career');
   return event.name+' — '+(place>=0?(place+1)+'º lugar':event.champion==='career'?'título confirmado':'participação registrada')+'.';
 })]:['Sem participação registrada nas competições deste arquivo.']);
 if(appearances.size)add('Atletas em mapas oficiais',[[...appearances.values()].join(' · ')]);
 add('Movimentações do elenco',changes.map(item=>item.title+'.'));
 if(partial)add('Arquivo parcial',['Os registros disponíveis não permitem reconstruir todos os elencos e resultados.']);
 add('Campeões',ordered.slice(0,6).map(({edition,history})=>edition.name+' — '+history.champion.name+'.'));
 add('Resultados internacionais',ordered.filter(({edition})=>edition.prestige!=='Regional').slice(0,3).map(({edition,history})=>{
   const score=history.score,runner=history.runnerUp;
   const final=history.finalId&&edition.fixtures.find(game=>game.id===history.finalId);
   const championScore=score&&final?(final.home===history.champion.id?score[0]:score[1]):undefined;
   return runner&&score&&championScore!==undefined
     ?edition.name+' — '+history.champion.name+' '+championScore+' × '+(score[0]+score[1]-championScore)+' '+runner.name+'.'
     :edition.name+' — título de '+history.champion.name+'.';
 }));
 const honors=new Map<number,{text:string;academy:boolean}>();
 for(const {edition,history} of ordered)for(const honor of history.honors){
   if(honor.kind==='Destaque por função'||honors.has(honor.athlete.id))continue;
   honors.set(honor.athlete.id,{text:honor.athlete.nickname+' — '+honor.kind+' em '+edition.name+'.',
     academy:(academy.get(honor.athlete.id)??Infinity)<=history.day});
 }
 add('Destaques individuais',[...honors.values()].slice(0,4).map(row=>row.text));
 const academyStories=recorded.filter(item=>item.origin==='academy-champion').slice(0,3);
 add('Atletas com passagem pela Academy',[
   ...academyStories.map(item=>item.title+'.'),
   ...[...honors.entries()].filter(([id,row])=>row.academy&&!academyStories.some(item=>item.playerId===id)).map(([,row])=>row.text),
 ].slice(0,3));
 const market=recorded.filter(item=>item.organizationId!=='career'&&item.category==='Mercado'&&['contract','ai','ai-transfer','departure'].includes(item.origin??'')).slice(0,3);
 const rivalries=recorded.filter(item=>item.origin==='rivalry').slice(0,2);
 const milestones=recorded.filter(item=>['foundation','retirement','organization'].includes(item.origin??'')).slice(0,3);
 add('Mercado',market.map(item=>item.title+'.'));
 add('Rivalidades',rivalries.map(item=>item.title+'.'));
 add('Histórias da temporada',milestones.map(item=>item.title+'.'));
 const rises:string[]=[],falls:string[]=[];
 for(const {edition} of ordered){
   const prior=previous?.editions.find(event=>event.key===edition.key&&event.finalOrder.length===edition.finalOrder.length);
   if(!prior)continue;
   for(const team of edition.participants.filter(team=>team.id!=='career')){
     const priorTeam=prior.participants.find(candidate=>candidate.organization===team.organization);
     if(!priorTeam)continue;
     const before=prior.finalOrder.indexOf(priorTeam.id),after=edition.finalOrder.indexOf(team.id);
     if(before<0||after<0||Math.abs(before-after)<2)continue;
     (before>after?rises:falls).push(team.name+' em '+edition.name+' — de '+(before+1)+'º para '+(after+1)+'º.');
   }
 }
 add('Organizações em ascensão',rises.slice(0,3));
 add('Organizações que perderam posições',falls.slice(0,3));
 return {id:'retrospective:'+season.number,day:finished,category:'Campeonatos',kind:'confirmed',channel:'public',origin:'retrospective',
   outlet:'uem',season:season.number,mode:own[0]?.mode??events[0].mode,organizationId:'career',relevance:99,
   title:'Retrospectiva '+season.year+' · Temporada '+season.number,
   summary:(partial?'Arquivo parcial · ':'')+events.length+(events.length===1?' competição concluída. ':' competições concluídas. ')+(own.length?name+' conquistou '+total+'.':'Sem participação registrada da organização.'),
   content:paragraphs.join('\n\n'),relatedStoryIds:[...new Set([...academyStories.map(item=>item.id),...changes.map(item=>item.id),...titles.map(({edition})=>'champion:'+season.number+':'+edition.id),...market.map(item=>item.id),...rivalries.map(item=>item.id),...milestones.map(item=>item.id)])].slice(0,12),
   visual:{kind:'trophy',label:'Edição de fim de temporada'}} satisfies NewsItem;
}
