import {competitionTitles} from './competition-history.ts';
import type {Competition,Season} from './competitions.ts';
import type {NewsItem} from './news.ts';

export function academyChampions(edition:Competition,organizationId:string,careerName:string,academy:ReadonlyMap<number,number>){
 const history=edition.championship;
 if(!history||organizationId==='career'||!['moba_world','cs_major'].includes(edition.key))return [];
 return history.roster.filter(athlete=>(academy.get(athlete.id)??Infinity)<history.day).map(athlete=>({
   id:'academy-champion:'+edition.id+':'+athlete.id,day:history.day,category:'Jogadores',kind:'confirmed',mode:edition.mode,
   title:athlete.nickname+' conquista '+edition.name+' após passagem pela Academy de '+careerName,
   summary:athlete.nickname+' disputou a decisão com '+history.champion.name+' e integra o elenco campeão registrado.',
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
 if(!titles.length)return;
 const recorded=stories.filter(item=>item.day>=season.startDay&&item.day<=finished&&item.kind==='confirmed'&&(item.channel??'public')==='public');
 const ordered=titles.slice().sort((a,b)=>b.edition.reputationGain-a.edition.reputationGain||b.edition.prize-a.edition.prize||a.edition.id.localeCompare(b.edition.id));
 const paragraphs:string[]=[];
 const add=(label:string,values:string[])=>{if(values.length)paragraphs.push(label+'\n'+values.join('\n'));};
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
 const market=recorded.filter(item=>item.category==='Mercado'&&['contract','ai','departure'].includes(item.origin??'')).slice(0,3);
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
 const own=ordered.filter(({edition})=>edition.finalOrder.includes('career'));
 const ownTitles=own.filter(({edition})=>edition.champion==='career').length;
 const priorOwnTitles=previous?.editions.filter(event=>event.key!==previous.pyramid?.playIn&&event.champion==='career').length;
 add('Campanha de '+careerName,[
   ownTitles+' título(s)'+(priorOwnTitles===undefined?'':'; '+priorOwnTitles+' na temporada anterior')+'.',
   ...own.slice(0,4).map(({edition})=>edition.name+' — '+(edition.finalOrder.indexOf('career')+1)+'º lugar.'),
 ]);
 return {id:'retrospective:'+season.number,day:finished,category:'Campeonatos',kind:'confirmed',channel:'public',origin:'retrospective',
   outlet:'uem',season:season.number,mode:ordered[0].edition.mode,organizationId:'career',relevance:99,
   title:'Retrospectiva '+season.year+' · Temporada '+season.number,
   summary:titles.length+' campeonato(s) concluído(s). '+careerName+' terminou a temporada com '+ownTitles+' título(s).',
   content:paragraphs.join('\n\n'),relatedStoryIds:[...new Set([...academyStories.map(item=>item.id),...titles.map(({edition})=>'champion:'+season.number+':'+edition.id),...market.map(item=>item.id),...rivalries.map(item=>item.id),...milestones.map(item=>item.id)])].slice(0,12),
   visual:{kind:'trophy',label:'Edição de fim de temporada'}} satisfies NewsItem;
}
