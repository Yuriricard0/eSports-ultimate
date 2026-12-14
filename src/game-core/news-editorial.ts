import {modalities} from './modalities.ts';
import {hashSeed} from './competitions.ts';

export function seriesHeadline(id:string,winner:string,loser:string,event:string,stage:string,upset:boolean){
 const location=(stage.startsWith('desempate')?'no ':'na ')+stage;
 if(upset)return `${event} · ${winner} surpreende ${loser} ${location}`;
 return [
   `${winner} supera ${loser} ${location} · ${event}`,
   `${event} · ${stage}: ${winner} vence ${loser}`,
   `${event} · ${location}, ${winner} bate ${loser}`,
 ][hashSeed(id)%3];
}

export const newsKinds={confirmed:'Confirmado',rumor:'Rumor',opinion:'Opinião'} as const;
export type NewsKind=keyof typeof newsKinds;
export const newsOutlets={
 uem:{name:'UEM News',mark:'U',style:'Cobertura geral'},
 nexus:{name:'Rota do Nexus',mark:'RN',style:'Competições de '+modalities.MOBA.label},
 round:{name:'Último Round',mark:'UR',style:'Competições de '+modalities.FPS.label},
 desk:{name:'Mesa de Jogo',mark:'MJ',style:'Análise competitiva'},
 market:{name:'Janela do Elenco',mark:'JE',style:'Mercado de transferências'},
} as const;
export type NewsOutlet=keyof typeof newsOutlets;
export function editorialOutlet(category:string,mode:string|undefined,kind:NewsKind):NewsOutlet{
 if(kind==='opinion')return 'desk';
 if(category==='Mercado')return 'market';
 if(category==='Campeonatos')return mode==='MOBA'?'nexus':mode==='FPS'?'round':'uem';
 return 'uem';
}

// Routine world coverage is limited separately for each game and career day.
export function editorialQuota(){
 const counts=new Map<string,number>();
 return (day:number,mode:string,kind:NewsKind,priority:'own'|'major'|'routine')=>{
   if(kind==='confirmed'&&priority==='own')return true;
   const lane=kind==='confirmed'?priority:kind;
   const key=`${day}:${mode}:${lane}`,count=counts.get(key)??0;
   if(count>=(lane==='routine'?4:lane==='major'?3:1))return false;
   counts.set(key,count+1);return true;
 };
}
