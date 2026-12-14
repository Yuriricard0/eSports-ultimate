import type {NewsItem} from './news.ts';
import {hashSeed} from './competitions.ts';
import type {Season} from './competitions.ts';
import {modalityLabel,competitionLabel} from './modalities.ts';

export type FanExpectation=0|1|2|3;
export const fanExpectations=[
 'Conquistar uma vitória no circuito',
 'Disputar os playoffs',
 'Chegar a uma final',
 'Conquistar um título',
] as const;
export function fanExpectation({reputation,recognition,titles,international,starters,access}:{reputation:number;recognition:number;titles:number;international:boolean;starters:number;access?:boolean}):FanExpectation{
 if(access)return reputation>=48&&starters>=5?1:0;
 if(reputation>=75&&recognition>=60&&international&&titles>0&&starters>=5)return 3;
 if(reputation>=62&&(titles>0||international)&&starters>=5)return 2;
 if(reputation>=48&&starters>=5)return 1;
 return 0;
}

export function fanProgress(season:Season,mode:string,day:number,expectation:FanExpectation,recordedDay:number){
 const events=season.editions.filter(e=>e.mode===mode&&e.participants.some(team=>team.id==='career'));
 const division=events.find(e=>season.pyramid&&(e.key===season.pyramid.access||e.key===season.pyramid.elite));
 const games=events.flatMap(e=>e.fixtures).filter(game=>(game.home==='career'||game.away==='career')&&
   game.result&&!game.result.administrative&&game.result.completedDay<=day);
 const wins=games.filter(g=>g.result!.winner==='career').length;
 const playoffs=games.filter(g=>g.phase!=='regular').length;
 const finals=games.filter(g=>g.phase==='final').length;
 const titles=events.filter(e=>e.champion==='career').length;
 const achieved=[wins,playoffs,finals,titles][expectation]>0;
 const status=achieved?'Meta alcançada':day>season.endDay?'Meta não alcançada':'Meta em aberto';
 const context=[modalityLabel(mode),'Temporada '+season.number,division&&competitionLabel(division.name),'Meta registrada no dia '+recordedDay].filter(Boolean).join(' · ');
 return context+'. '+status+'. Vitórias: '+wins+' de '+games.length+'. Séries de playoffs: '+playoffs+'. Finais: '+finals+'. Títulos: '+titles+'.';
}

export type SocialAuthor={kind:'organization'|'player'|'fans'|'comment';profileId:string;name:string};
const lines=(id:string,options:string[])=>options[hashSeed(id)%options.length];
export function socialFromNews(item:NewsItem,careerName:string,expectation:FanExpectation,nickname?:string):NewsItem|null{
 if(item.kind==='opinion'||item.kind==='rumor'||item.channel==='messages'||!item.mode)return null;
 const own=item.organizationId==='career'||item.relatedOrganizationIds?.includes('career');
 const victory=item.organizationId==='career';
 const id='social:'+item.id;
 let author:SocialAuthor,summary:string;
 if(item.origin==='champion'){
   const organization=item.visual?.destination;
   if(!organization||!item.organizationId)return null;
   author={kind:'organization',profileId:item.organizationId,name:organization};
   summary=lines(id,[`A taça de ${item.visual?.label??'hoje'} é nossa. Obrigado pela torcida!`,'Dia de levantar a taça. Obrigado a quem acompanhou a campanha!']);
 }else if(own&&item.origin==='contract'&&item.playerId!==undefined){
   if(!nickname)return null;
   author={kind:'player',profileId:String(item.playerId),name:nickname};
   summary=lines(id,[`Contrato assinado com ${careerName}. Bora trabalhar com o elenco!`,`Cheguei à ${careerName}. Obrigado a quem acompanha esse novo capítulo.`]);
 }else if(own&&item.origin==='departure'){
   author={kind:'organization',profileId:'career',name:careerName};
   if(!nickname)return null;
   summary=lines(id,[`Hoje nos despedimos de ${nickname}. Obrigado pelo trabalho e boa sorte na próxima etapa.`,`Fim de um ciclo no elenco. Agradecemos a ${nickname} pela passagem e desejamos sucesso.`]);
 }else if(own&&item.origin==='series'&&item.visual?.kind==='match'){
   author={kind:'fans',profileId:'fans:career',name:`Torcida de ${careerName}`};
   if(victory)summary=lines(id,['Vitória confirmada! Boa, equipe!','Boa série. Dá gosto acompanhar esse resultado.']);
   else if(expectation>=2&&(item.relevance??0)>=80)summary=lines(id,['Esse resultado doeu. Esperávamos ir mais longe neste confronto.','É uma derrota importante. Agora é ver como a equipe reage.']);
   else summary=lines(id,['Hoje não deu. Seguimos com a equipe para a próxima.','Uma derrota faz parte. Ainda estamos acompanhando.']);
   const {home,away,score}=item.visual;
   if(home&&away&&score)summary=`${home} ${score[0]} × ${score[1]} ${away}. ${summary}`;
 }else if(own&&item.kind==='confirmed'&&item.origin==='organization'){
   author={kind:'comment',profileId:'community:career',name:'Comentário da comunidade'};
   summary='Gostei de ver o investimento na estrutura. Quero acompanhar como a equipe aproveita o espaço.';
 }else return null;
 return {id,day:item.day,category:item.category,mode:item.mode,channel:'social',title:author.name,summary,socialAuthor:author,
   sourceNewsId:item.id,kind:author.kind==='organization'?'confirmed':'opinion',
   origin:item.origin,organizationId:item.organizationId,relatedOrganizationIds:item.relatedOrganizationIds,fixtureId:item.fixtureId,
   competitionId:item.competitionId,season:item.season,playerId:item.playerId,visual:item.visual};
}
