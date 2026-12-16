import type {Career} from './career.ts';
import {regionalLeague,type Competition,type Season} from './competitions.ts';
import {eligibleRegionalChallengers} from './competition-pyramid.ts';

export const regionalAccessRequirement='A primeira organização elegível conquista acesso direto. A segunda pode disputar a permanência.';

export function competitionPath(season:Season,career:Pick<Career,'mode'|'country'|'entry'>){
 const editions=season.editions.filter(event=>event.mode===career.mode);
 const event=(key:string|undefined)=>editions.find(row=>row.key===key);
 const enrolled=(edition:Competition|undefined)=>!!edition?.participants.some(team=>team.id==='career');
 const stages:{name:string;edition?:Competition;status:string;requirement:string}[]=[];
 const add=(name:string,edition:Competition|undefined,requirement:string,possible=false)=>{
   const status=!edition?'Sem edição':enrolled(edition)?(edition.champion?'Participou':'Vaga confirmada'):possible?'Em disputa':'Sem vaga nesta edição';
   stages.push({name,edition,status,requirement});
 };
 const elite=event(season.pyramid?.elite??regionalLeague(career.country));
 const access=event(season.pyramid?.access??career.entry?.leagueId);
 const regional=event('cs_regional');
 const home=career.mode==='FPS'?regional:enrolled(elite)?elite:access??elite;
 if(career.mode==='FPS'){
   add('Circuito regional',regional,'Inscrição regional com elenco elegível.');
   const closed=editions.find(row=>row.qualifierSource===regional?.key&&!!row.qualifierSource);
   if(closed){
     const alive=(edition:Competition|undefined)=>enrolled(edition)&&!edition?.champion&&!edition?.fixtures.some(game=>
       (game.home==='career'||game.away==='career')&&game.result&&game.result.winner!=='career');
     const qualifying=alive(regional)&&!closed.fixtures.length;
     add('Classificatória fechada',closed,'Quatro semifinalistas do regional se juntam às equipes convidadas.',qualifying);
     add('Liga internacional',event(closed.qualifierTarget),'A campeã da classificatória fechada conquista uma vaga.',alive(closed)||qualifying);
   }
   const major=event('cs_major');
   const position=season.fpsRanking?.findIndex(row=>row.organization==='career')??-1;
   add('Major',major,season.fpsRanking?(position<0?'Sem posição no corte de abertura.':'Posição no corte de abertura: '+(position+1)+'º.')+' Oito vagas. Os resultados desta temporada contam para o próximo corte.':major?.qualification??'Participação conforme a lista registrada desta edição.');
 }else{
   if(access&&access!==elite)add('Divisão de acesso',access,season.pyramid?regionalAccessRequirement:'Acesso conforme o regulamento desta edição.');
   const candidates=elite&&access&&season.pyramid?eligibleRegionalChallengers(elite,access):[];
   const survival=event(season.pyramid?.playIn);
   if(survival&&enrolled(survival))add('Disputa de permanência',survival,survival.champion?(survival.champion==='career'?'Vitória na série de acesso e permanência.':'A adversária venceu a série de acesso e permanência.'):'A série decide a vaga para a próxima temporada.');
   add('Divisão principal',elite,season.pyramid?(candidates[0]==='career'?'Sua equipe terminou como primeira desafiante elegível. ':'')+'A troca de divisão acontece na abertura da próxima temporada. A última colocada cai e a penúltima pode disputar a permanência.':'Confira a lista de participantes e o regulamento da edição.');
   const world=event('moba_world');
   const source=!!elite&&!!world?.internationalSources?.includes(elite.key);
   const slots=elite&&source?(world?.internationalSlots?.[elite.key]??2):0;
   const place=elite?.finalOrder.indexOf('career')??-1;
   add('Mundial',world,source?elite!.region+' tem '+slots+(slots===1?' vaga':' vagas')+' pela classificação final da liga principal.':world?.qualification??'Nenhuma classificatória mundial registrada para esta região.',source&&enrolled(elite)&&!world?.participants.length&&(!elite?.champion||place>=0&&place<slots));
 }
 return {home:enrolled(home)?home:undefined,stages};
}
