import {experience,sharedRecord,familiarityLevel} from './familiarity.ts';
import {roles,type Mode} from './attributes.ts';
import type {Player} from './recruitment.ts';

const measure=(player:Player,keys:string[])=>keys.reduce((sum,key)=>sum+(player.attributes[player.mode.toLowerCase()+'_'+key]??player.overall),0)/keys.length;
const styleDimensions={
  MOBA:{Agressivo:['mechanics','reflexes','precision'],Estratégico:['reading','decisions','vision'],Coletivo:['communication','teamwork','coordination'],Adaptável:['adaptation','consistency','meta']},
  FPS:{Agressivo:['aim','reflexes','reaction'],Estratégico:['reading','decisions','map'],Coletivo:['communication','coordination','utility'],Adaptável:['adaptation','consistency','awareness']},
};
export function styleOf(player:Player){
  const scores=Object.entries(styleDimensions[player.mode as Mode]??styleDimensions.MOBA)
    .map(([style,keys])=>({style,score:measure(player,keys)})).sort((a,b)=>b.score-a.score);
  return scores[0].score-scores[1].score<2?'Equilibrado':scores[0].style;
}

const pairedRoles=[['adc','support_moba'],['jungle','mid'],['entry','support_fps'],['awper','igl']];
export function affinityFactors(left:Player,right:Player,sharedDays:number,day:number){
  const social=(measure(left,['communication','coordination','leadership'])+measure(right,['communication','coordination','leadership']))/2;
  const complementary=pairedRoles.some(pair=>pair.includes(left.role)&&pair.includes(right.role)&&left.role!==right.role);
  const styles=[styleOf(left),styleOf(right)];
  const styleBonus=styles.includes('Coletivo')?4:styles.every(style=>style==='Agressivo')?-4:0;
  const roleBonus=left.role===right.role?-8:complementary?8:3;
  const collective=(social-50)*.24;
  const link=sharedRecord(left,right,day);
  const weight=experience(link,day),series=link?.[0]??0;
  const days=Math.max(0,sharedDays);
  const tenure=13*(1-Math.exp(-days/85));
  const practice=42*(1-Math.exp(-weight/32));
  const compatibility=25+collective+roleBonus+styleBonus;
  const score=Math.round(Math.max(0,Math.min(100,compatibility+tenure+practice)));
  const level=weight<4?'Em desenvolvimento':score>=85&&weight>=30&&compatibility>=33?'Excelente':
    score>=65&&compatibility>=28?'Boa':score>=45?'Moderada':'Baixa';
  return {left,right,score,days,series,weight,last:link?.[1],styles,collective,styleBonus,roleBonus,compatibility,
    practice,tenure,level,familiarity:familiarityLevel(weight)};
}
export function affinity(left:Player,right:Player,sharedDays:number,day=sharedRecord(left,right,Infinity)?.[1]??0){
  if(left.mode!==right.mode||left.id===right.id)return 0;
  return affinityFactors(left,right,sharedDays,day).score;
}
export type Relationship=ReturnType<typeof affinityFactors>;
export function chemistryPairs(lineup:{player:Player;startDay:number}[],day:number){
  const eligible=lineup.filter(s=>s.player.status!=='retired'&&s.startDay<=day);
  return eligible.flatMap((a,index)=>eligible.slice(index+1).flatMap(b=>
    a.player.mode!==b.player.mode||a.player.id===b.player.id?[]:
    [affinityFactors(a.player,b.player,day-Math.max(a.startDay,b.startDay),day)]))
    .sort((a,b)=>b.score-a.score||b.weight-a.weight||a.left.id-b.left.id||a.right.id-b.right.id);
}
export function collectiveScore(pairs:Relationship[]){
  return pairs.length?Math.round(pairs.reduce((sum,p)=>sum+p.score,0)/pairs.length):null;
}

export function estimatedStrength(players:Player[],actualStarters?:Player[]){
  if(!players.length)return null;
  const positions=roles[players[0].mode as Mode]??[];
  if(!positions.length)return null;
  const candidates=actualStarters??players;
  const score=positions.reduce((sum,role)=>sum+Math.max(0,...candidates.filter(player=>player.role===role).map(player=>player.overall)),0);
  const starters=positions.filter(role=>candidates.some(player=>player.role===role)).length;
  const depth=Math.min(2,Math.max(0,players.length-starters));
  return Math.round(10*(score/positions.length*0.97+depth*1.5))/10;
}

export function clubPhilosophy(reputation:number,academy:boolean,hasAcademy:boolean){
  if(academy)return 'Formação de talentos';
  if(hasAcademy)return 'Desenvolvimento interno';
  if(reputation>=80)return 'Competitividade imediata';
  if(reputation>=60)return 'Estabilidade de elenco';
  return 'Contratações de baixo custo';
}
