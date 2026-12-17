import {philosophyFor} from './philosophy.ts';
import type {Career} from './career.ts';
import type {Player,Contract} from './recruitment.ts';
import type {Commitment} from './smart-advance.ts';
import {availableSponsors,type TalentAgenda} from './career-agenda.ts';
import {expiryLevel} from './contract-expectations.ts';
import {competitionLineup} from './competition-registration.ts';
import {regionalAccessRequirement} from './competition-path.ts';
import {fixtureStageName,leaguePlayoffPlaces,optionalEventConflicts,optionalEventDays,pendingUserFixtures,regionalLeague,standings,type Season} from './competitions.ts';
import {competitionLabel,type Mode} from './modalities.ts';
import {leagueMobaRegion} from './moba-eligibility.ts';
import {formatCareerDay} from './calendar.ts';
import {fanExpectations} from './news-social.ts';

const priorities=['Urgente','Importante','Informativa'] as const;
export type Decision=Commitment & {priority:typeof priorities[number];reason:string;action:string;mode?:string};
const enrolled=(e:Season['editions'][number])=>e.participants.some(p=>p.id==='career');
type Training={mode:Mode;day:number}[];
function openForEntry(season:Season,e:Season['editions'][number],day:number,training:Training){
 const w=e.entryWindow;
 return w?.eligible&&w.opens<=day&&day<=w.closes&&!e.champion&&!enrolled(e)&&
   season.editions.some(other=>other.mode===e.mode&&enrolled(other))&&
   !e.fixtures.some(f=>f.result)&&!optionalEventConflicts(season,e).length&&
   !training.some(t=>t.mode===e.mode&&optionalEventDays(e).includes(t.day));
}
type Sponsor=Parameters<typeof availableSponsors>[0][number]&{id:string;company:string;offered_day?:number};

// The plan also contains forecasts and automatic events. Only expose actions available today.
export function careerDecisions(career:Career,players:Player[],plan:Commitment[],finance:{sponsors:Sponsor[];reputation:number},season?:Season,training:Training=[]){
 const {day}=career;
 const athletes=new Map(players.map(p=>[p.id,p]));
 const decisions=new Map<string,Decision>();
 for(const item of plan){
   const {id,deadline,playerId}=item;
   const kind=id.split(':')[0],key=id.slice(kind.length+1);
   const days=deadline-day;
   if(days<0&&kind!=='fixture')continue;
   const player=playerId===undefined?undefined:athletes.get(playerId);
   const name=player?.nickname??'Atleta '+playerId;
   const priority=days<=1?'Urgente':'Importante';
   const base={...item,priority,mode:player?.mode} as const;
   if(kind==='expiry'&&player&&(item.notify||expiryLevel(days)==='Urgência')){
     decisions.set(id,{...base,label:(item.notify?'Pedido de renovação · ':'Contrato de ')+name,priority:days<=7?'Urgente':'Importante',
       reason:item.notify?'O atleta solicitou uma renovação.':'Revise o vínculo antes que o atleta fique livre.',action:'Revisar contrato',target:(item.notify?'market:renew:':'roster:renew:')+playerId});
   }else if(kind==='offer'||kind==='incoming'){
     decisions.set(id,{...base,label:item.label+' · '+name,target:'market:'+id,action:'Abrir negociação',
       reason:kind==='incoming'?'Analise a oferta pela saída do atleta.':'Confira os termos antes de confirmar a contratação.'});
   }else if(kind==='fixture'&&days<=0){
     const edition=season?.editions.find(e=>e.fixtures.some(f=>f.id===item.fixtureId));
     decisions.set(id,{...base,mode:edition?.mode,reason:'Resolva o confronto para avançar o calendário.',action:'Abrir confronto'});
   }else if(kind==='registration'||kind==='roster'){
     const edition=season?.editions.find(e=>e.id===key);
     if(!season||!edition||edition.champion||kind==='registration'&&!openForEntry(season,edition,day,training))continue;
     decisions.set(id,{...base,mode:edition.mode,target:(kind==='roster'?'competition-rules:':'competition-entry:')+season.number+':'+key,action:kind==='roster'?'Ver regulamento':'Ver inscrição',
       reason:kind==='roster'?'Confira o elenco antes de a lista ser fechada.':'Decida se a equipe vai disputar esta edição.'});
   }else if(kind==='trip'){
     decisions.set(id,{...base,target:id,mode:season?.editions.find(e=>e.fixtures.some(f=>f.id===key))?.mode,action:'Planejar viagem',reason:'Confira o deslocamento antes da partida.'});
   }
 }
 // The calendar only stops for the nearest sponsor deadline. Show every eligible offer here.
 for(const row of availableSponsors(finance.sponsors,day,finance.reputation)){
   if(row.offered_day!==undefined&&row.offered_day>day)continue;
   const id='sponsor:'+row.id;
   decisions.set(id,{id,target:id,deadline:row.expires_day,label:'Patrocínio · '+row.company,
     priority:row.expires_day<=day+1?'Urgente':'Informativa',action:'Analisar proposta',reason:'Confira o valor e a duração do acordo.'});
 }
 return [...decisions.values()].sort((a,b)=>priorities.indexOf(a.priority)-priorities.indexOf(b.priority)||a.deadline-b.deadline||
   Number(!!b.fixtureId)-Number(!!a.fixtureId)||a.id.localeCompare(b.id));
}

export type CareerGoal={title:string;reason:string;detail?:string;target:string;action:string;missing?:string[];fan?:string};
type Context={career:Career;players:Player[];contracts:Contract[];mode:Mode;season?:Season;outstanding:number;training?:Training;fanGoal?:TalentAgenda['fanGoal']};
export function careerGoal({career,players,contracts,mode,season,outstanding,fanGoal,training=[]}:Context):CareerGoal{
 const next=pendingUserFixtures(season).find(({edition:e})=>e.mode===mode&&!e.champion&&enrolled(e));
 const {day}=career;
 const open=season?.editions.find(e=>e.mode===mode&&openForEntry(season,e,day,training));
 const upcoming=next?.edition??open;
 const importRegion=mode==='MOBA'?leagueMobaRegion((mode===career.mode&&career.entry?.leagueId)||regionalLeague(career.country)):undefined;
 const lineup=competitionLineup(upcoming??{mode,importRegion},players,contracts,day);
 const urgentGame=next&&(next.fixture.day<=day||next.fixture.phase==='final'||next.edition.key===season?.pyramid?.playIn);
 if(outstanding>0&&!urgentGame)return {title:'Regularizar a folha',reason:'Salários em atraso bloqueiam novas contratações.',target:'finances',action:'Ver finanças'};
 if(!lineup.valid){
   const locked=!!upcoming?.registration;
   const initialRoster=mode===career.mode&&(!season||season.number===1)&&!lineup.eligible.length&&lineup.missingRoles.length===5;
   if(initialRoster&&!next&&!locked&&!lineup.overImport){
     const {challenge,advice,target,action}=philosophyFor(career.philosophy);
     return {title:challenge,reason:advice,target,action,missing:lineup.missingRoles};
   }
   const reason=lineup.overImport?'A escalação excede o limite regional de importados.':locked?'Confira os atletas inscritos e disponíveis.':
     lineup.missingRoles.length===5?'Escale um titular elegível por função.':lineup.missingRoles.length?'':'Revise os cinco titulares elegíveis.';
   return {title:next?'Ajustar a escalação':season&&season.number>1?'Preparar o elenco':'Preparar a estreia',reason,missing:lineup.missingRoles,
     target:locked?'competition-rules:'+season!.number+':'+upcoming!.id:'roster',action:locked?'Ver regulamento':'Gerir elenco'};
 }
 if(!next||!season){
   if(open)return {title:'Avaliar a inscrição',reason:competitionLabel(open.name)+' · até '+formatCareerDay(open.entryWindow!.closes),target:'competition-entry:'+season!.number+':'+open.id,action:'Ver inscrição'};
   const entry=season?.editions.find(e=>e.mode===mode&&!e.champion&&enrolled(e));
   return entry?{title:'Acompanhar a competição',reason:competitionLabel(entry.name)+' · Sem próximo confronto confirmado.',target:'competition:'+season!.number+':'+entry.id,action:'Ver competição'}:
     {title:'Preparar a próxima competição',reason:'Elenco completo. Confira os circuitos e as inscrições disponíveis.',target:'competitions',action:'Ver competições'};
 }
 const {edition:e,fixture:f}=next;
 const name=competitionLabel(e.name);
 const stage=fixtureStageName(e,f);
 const path=(f.phase==='regular'?'competition-table:':'competition-agenda:')+season.number+':'+e.id;
 const date=f.day<day?'Jogo em atraso':f.day===day?'Jogo hoje':'Jogo em '+formatCareerDay(f.day).slice(0,5);
 const league=f.phase==='regular'&&(e.format==='league'||e.openingStage);
 const group=e.openingStage?.system==='groups'?e.openingStage.groups.find(g=>g.includes('career')):undefined;
 const table=league?standings(e).filter(r=>!group||group.includes(r.team)):[];
 const position=table.findIndex(r=>r.team==='career'),row=table[position];
 const places=e.openingStage?(e.openingStage.system==='groups'?e.openingStage.advancePerGroup:e.openingStage.advance):leaguePlayoffPlaces;
 const gamesLeft=e.openingStage?.system==='swiss'?e.openingStage.rounds-(row?.played??0):
   e.fixtures.filter(g=>g.phase==='regular'&&!g.result&&(g.home==='career'||g.away==='career')).length;
 const detail=[row?.played?(position+1)+'º · '+row.wins+'V '+row.losses+'D':stage,date].filter(Boolean).join(' · ');
 const goal:CareerGoal={title:'Vencer a próxima série',reason:name,detail,target:path,action:league?'Ver classificação':'Ver agenda'};
 if(fanGoal?.season===season.number&&mode===career.mode)goal.fan=fanExpectations[fanGoal.expectation];
 if(row&&table.filter(r=>r.wins>row.wins+gamesLeft).length>=places)return goal;
 const pyramid=season.pyramid;
 const elite=pyramid&&season.editions.find(t=>t.key===pyramid.elite);
 if(pyramid&&e.key===pyramid.playIn)return {...goal,title:elite&&enrolled(elite)?'Manter a divisão':'Conquistar o acesso',reason:'A série decide a vaga da próxima temporada.'};
 if(pyramid&&e.key===pyramid.access&&elite&&!elite.participants.some(p=>p.organization==='career'||p.id==='career')){
   return {...goal,title:'Conquistar o acesso',reason:regionalAccessRequirement};
 }
 if(league&&row&&places<table.length)return {...goal,title:'Alcançar os playoffs',reason:name+' · Avançam os '+places+' primeiros'+(group?' do grupo':'')+'.'};
 if(f.phase==='quarterfinal'&&e.key&&season.editions.some(t=>t.qualifierSource===e.key&&!t.fixtures.length))
   return {...goal,title:'Chegar à classificatória fechada',reason:name+' · Avançam os semifinalistas.'};
 if(f.phase==='final')return {...goal,title:e.qualifierTarget?'Garantir a classificação':'Conquistar o título'};
 if(f.phase==='semifinal'&&!e.doubleElimination)return {...goal,title:'Chegar à final'};
 return goal;
}
