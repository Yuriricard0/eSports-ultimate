import {tacticalMaps,type TacticalMap,type Strategy} from './match-tactics.ts';
import type {Mode} from './attributes.ts';

export const metaSchema=`CREATE TABLE IF NOT EXISTS web_meta_releases(
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
 mode TEXT NOT NULL, day INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(career_id,mode,day)
);`;
export function mix(key:string){
 let h=2166136261;
 for(const ch of key)h=Math.imul(h^ch.charCodeAt(0),16777619);
 return (Math.imul(h^(h>>>16),2246822507)>>>0);
}
export const bounds=(n:number,lo=0,hi=100)=>Math.max(lo,Math.min(n,hi));

export const championStyles=['Vanguarda','Incursão','Controle','Precisão','Proteção','Cerco'] as const;
export type Champion={id:string;name:string;role:string;style:typeof championStyles[number];title:string;
 power:number;guard:number;control:number;tempo:number;release:number;art:number};
const lines=[
 ['top','Orvann|Muralha de sal','Thalara|Lança das marés','Kromel|Colosso de vidro','Zyrian|Rastro de cinzas','Vaelka|Duque do eclipse','Darsyn|Guardião de âmbar','Solairel|Sol partido'],
 ['jungle','Rhyvox|Fera das dunas','Mireth|Caçadora de ecos','Ossara|Sombra dos brejos','Tarkun|Titã do bosque','Kaivra|Ferrão da alvorada','Urdis|Lobo de cristal','Nevor|Peregrino da névoa'],
 ['mid','Nyxara|Tecelã do vazio','Virelo|Voz do trovão','Iskell|Oráculo do gelo','Auralis|Estrela errante','Draevena|Bruxa de cobre','Kelrin|Mestre das fissuras','Maeli|Chama lunar'],
 ['adc','Elunor|Olho de obsidiana','Saphyr|Sentinela do poente','Kyris|Passo relâmpago','Vellin|Coração de cobalto','Raska|Rosa de ferro','Oryel|Arco solar','Mirva|Luz distante'],
 ['support_moba','Sylune|Farol do norte','Bravik|Escudo dos vales','Naevia|Jardineira astral','Talori|Cantora de auroras','Eldrun|Selo do tempo','Prysm|Véu prismático','Ezrelia|Brisa dourada']
];
const patterns=[[0,1,2,5,0,4,1],[1,3,2,0,1,5,4],[2,5,1,3,2,4,0],[3,5,1,3,2,5,3],[4,0,2,4,5,1,2]];
const profiles=[[58,89,76,44],[84,52,48,91],[67,58,92,58],[94,40,54,73],[46,79,83,62],[85,47,74,50]];
export const champions:Champion[]=lines.flatMap(([role,...items],r)=>items.map((text,i)=>{
 const [name,title]=text.split('|'),style=patterns[r][i],id=name.toLowerCase();
 const [power,guard,control,tempo]=profiles[style].map((v,j)=>v+mix(id+j)%13-6);
 return {id,name,title,role,style:championStyles[style],power,guard,control,tempo,release:i<5?0:1+r+5*(i-5),art:r*7+i};
}));

// Original arenas use the same normalized street graph for drawing and movement.
export const extraMaps:TacticalMap[]=[
 {id:'estuario',name:'Estuário',traits:['reading','space','coordination'],sites:[[68,23],[36,76]],
  paths:[[[8,52],[21,25],[45,25],[68,23],[84,34],[92,54]],[[8,52],[20,68],[36,76],[65,76],[82,67],[92,54]],[[45,25],[47,48],[36,76]],[[47,48],[65,48],[68,23]],[[65,48],[65,76]]]},
 {id:'helios',name:'Hélio',traits:['adaptation','angles','awareness'],sites:[[32,24],[72,71]],
  paths:[[[10,70],[14,37],[32,24],[56,24],[72,36],[91,30]],[[10,70],[30,78],[48,67],[72,71],[87,60],[91,30]],[[32,24],[32,49],[48,67]],[[32,49],[55,49],[72,36]],[[55,49],[72,71]]]}
];
export const arenas=[...tacticalMaps,...extraMaps];
export type Economy={full:number;light:number;win:number;loss:number;initial:number};
export type Release={
 mode:Mode;version:string;day:number;quarter:number;start:number;next:number;
 kind:'Lançamento'|'Balanceamento'|'Intermediária'|'Grande atualização'|'Correção emergencial';
 notes:string[];boost:Record<string,number>;rotation:string[];economy:Economy;pace:number;objective:number;favored:Strategy
};
export type Rulebook={patch:Release;catalog:Champion[];maps:TacticalMap[]};
const epoch=Date.UTC(2027,2,15);
const boundary=(q:number)=>1+(Date.UTC(2027,2+3*q,15)-epoch)/86400000;
export function quarterOf(day:number){
 const d=new Date(epoch+(day-1)*86400000);
 return Math.max(0,Math.floor(((d.getUTCFullYear()-2027)*12+d.getUTCMonth()-2-Number(d.getUTCDate()<15))/3));
}
const rotations=[[],[0,3],[1,5],[2,4],[0,6],[3,5],[1,4]];
function rotation(q:number,seed:number){
 const half=Math.floor(q/2);
 const outside=half?rotations[1+((half-1+(seed>>>0)%6)%6)]:[5,6];
 return arenas.filter((_,i)=>!outside.includes(i)).map(m=>m.id);
}
const strategyPool:Record<Mode,Strategy[]>={MOBA:['early','objectives','scaling','teamfight','side'],FPS:['rush','control','picks','execution','reactive']};
function releases(mode:Mode,q:number,seed:number):Release[]{
 const start=boundary(q),next=boundary(q+1),patches:Release[]=[];
 const pick=(label:string)=>mix([mode,seed,q,label].join('/'));
 const pool=champions.filter(c=>c.release<=q);
 const maps=mode==='FPS'?rotation(q,seed):[];
 const dates=mode==='MOBA'?[start,start+26+pick('week')%8,start+56+pick('late')%9]:[start,start+38+pick('week')%18];
 const boost:Record<string,number>={};
 let economy={full:3200,light:1450,win:3100,loss:1800,initial:1000};
 const favored=strategyPool[mode][pick('strategy')%5];
 const pace=pick('pace')%5-2,objective=pick('objectives')%7-3;
 for(let i=0;i<dates.length;i++){
   const notes:string[]=[];
   const emergency=mode==='MOBA'&&i===3;
   if(!i&&mode==='MOBA'){
     for(const c of pool)if(c.release===q&&q)notes.push('Estreia de '+c.name+' · '+c.title);
     notes.push('Ritmo '+(pace>0?'mais longo em '+pace+' min':pace<0?'mais curto em '+(-pace)+' min':'regular')+' · pressão de objetivos '+(objective>0?'+':'')+objective+'%');
     if(q)notes.push('Revisão trimestral dos bônus de campeões.');
   }
   if(mode==='MOBA'){
     const order=pool.slice().sort((a,b)=>pick(i+a.id)-pick(i+b.id));
     for(const [j,c] of (emergency?order.filter(c=>Math.abs(boost[c.id]??0)>=5):order.slice(0,i?4:8)).entries()){
       const old=boost[c.id]??0;
       const change=emergency?-Math.sign(old)*2:(j%2?-1:1)*(i?2:3);
       boost[c.id]=bounds(old+change,-6,6);
       notes.push(c.name+' '+(change>0?'+':'')+(boost[c.id]-old)+' · força no draft');
     }
     if(i===2&&Object.values(boost).some(v=>Math.abs(v)>=5))dates.push(dates[i]+4);
   }else{
     const old=rotation(Math.max(0,q-1),seed);
     if(!i)for(const m of arenas)if(old.includes(m.id)!==maps.includes(m.id))notes.push(m.name+(maps.includes(m.id)?' entra na rotação':' sai da rotação'));
     economy={full:2950+pick('full'+i)%11*50,light:1300+pick('light'+i)%8*50,win:2950+pick('win'+i)%7*50,loss:1650+pick('loss'+i)%9*50,initial:1000};
     notes.push('Pacote completo '+economy.full+' cr · leve '+economy.light+' cr','Vitória +'+economy.win+' cr · derrota +'+economy.loss+' cr');
   }
   patches.push({mode,day:dates[i],quarter:q,start,next,version:(mode==='MOBA'?'LE':'SD')+' '+(Math.floor(q/4)+1)+'.'+(q%4+1)+'.'+i,
     kind:emergency?'Correção emergencial':i?'Balanceamento':!q?'Lançamento':q%2?'Intermediária':'Grande atualização',
     notes,boost:{...boost},rotation:maps,economy,pace,objective,favored});
   // Guarantee a full buy after two saved rounds. Keep regular version IDs stable.
   if(mode==='FPS'&&economy.full>2*economy.loss){
     const prior=patches.at(-1)!;
     const loss=Math.ceil(economy.full/100)*50;
     patches.push({...prior,day:prior.day+4,version:prior.version+'.1',kind:'Correção emergencial',
       economy:{...economy,loss},notes:['Recuperação após duas derrotas · recompensa de '+economy.loss+' para '+loss+' cr.']});
   }
 }
 return patches;
}
export function betweenPatches(mode:Mode,from:number,to:number,seed:number){
 const items:Release[]=[];
 for(let q=quarterOf(from);q<=quarterOf(to);q++)items.push(...releases(mode,q,seed).filter(p=>p.day>=from&&p.day<=to));
 return items;
}
export function patchAt(mode:Mode,day:number,seed=0){
 return releases(mode,quarterOf(day),seed).filter(p=>p.day<=day).at(-1)!;
}
export function rulesFor(patch:Release):Rulebook{
 return {patch,catalog:patch.mode==='MOBA'?champions.filter(c=>c.release<=patch.quarter):[],maps:arenas.filter(m=>patch.rotation.includes(m.id))};
}
