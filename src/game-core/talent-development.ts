import {analyzeRoles,recentTrend} from './player-analysis.ts';
import {roles,type Mode} from './attributes.ts';
import {rankedStats} from './ranked.ts';
import type {Player} from './recruitment.ts';

export const talentSchema=`
CREATE TABLE IF NOT EXISTS web_ranked_watch (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,player_id INTEGER NOT NULL,
 active INTEGER NOT NULL CHECK(active IN (0,1)),PRIMARY KEY(career_id,player_id)
);
CREATE TABLE IF NOT EXISTS web_ranked_history (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,player_id INTEGER NOT NULL,
 day INTEGER NOT NULL,position INTEGER NOT NULL,points INTEGER NOT NULL,
 PRIMARY KEY(career_id,player_id,day)
);`;
export type RankedObservation={player_id:number;day:number;position:number;points:number;season?:number|null};
export function latestRankedPeriod(rows:RankedObservation[]){
 const season=rows.at(-1)?.season;
 return season==null?[]:rows.filter(row=>row.season===season);
}
export function observeRanked(players:Player[],ids:ReadonlySet<number>,day:number):RankedObservation[]{
 if(!ids.size)return [];
 return Object.keys(roles).flatMap(mode=>players.filter(player=>player.mode===mode&&player.status==='ranked')
   .map(player=>({id:player.id,points:rankedStats(player).points}))
   .sort((a,b)=>b.points-a.points||a.id-b.id)
   .flatMap(({id,points},index)=>ids.has(id)?[{player_id:id,day,position:index+1,points}]:[]));
}

export function promotionRecommendation(player:Player,main:Player[],day:number){
 const mode=player.mode as Mode;
 const analysis=roles[mode]?.includes(player.role)?analyzeRoles(player.attributes,mode,player.role):null;
 const cover=main.filter(peer=>peer.mode===mode&&peer.role===player.role&&!peer.status);
 const peerRating=cover.length?Math.max(...cover.map(peer=>analyzeRoles(peer.attributes,mode,peer.role)?.rating??peer.overall)):null;
 const form=recentTrend(player.developmentHistory,player.overall,day,{role:player.role,mode:player.mode});
 const value=(attribute:string)=>{
   const current=player.attributes[mode.toLowerCase()+'_'+attribute];
   return Number.isFinite(current)&&current>=1&&current<=100?current:null;
 };
 const consistency=value('consistency'),adaptation=value('adaptation');
 const roleFit=!!analysis&&analysis.roles[0].rating-analysis.rating<=3;
 const roleCovered=peerRating!==null&&cover.length>=2;
 const close=!!analysis&&(peerRating===null||analysis.rating>=peerRating-5);
 const momentum=form!==null&&form.change>=0.25;
 const ready=roleFit&&close&&momentum&&consistency!==null&&consistency>=60&&adaptation!==null&&adaptation>=55&&(!roleCovered||analysis!.rating>=peerRating!);
 const evaluate=roleFit&&close&&(momentum||!roleCovered)&&(form===null||form.change>=-0.25)&&
   (consistency===null||consistency>=45)&&(adaptation===null||adaptation>=45);
 const label=ready?'Pronto para promoção':evaluate?'Avaliar com o elenco principal':'Continuar desenvolvimento';
 return {label,reasons:[
   form?`Evolução em ${form.days} dias: ${form.change.toLocaleString('pt-BR',{signDisplay:'always',maximumFractionDigits:2})} OVR.`:'Ainda não há um registro de evolução de 30 a 90 dias.',
   analysis?(roleFit?'A função atual está entre as mais adequadas pelos atributos conhecidos.':'Os atributos conhecidos indicam melhor adequação a outra função.'):'Atributos incompletos para avaliar a função.',
   `Consistência técnica ${consistency??'indisponível'} · Adaptação técnica ${adaptation??'indisponível'}.`,
   peerRating===null?'O elenco principal tem uma vaga nesta função.':`Elenco principal: ${cover.length} atleta(s) na função · melhor referência técnica ${peerRating.toLocaleString('pt-BR',{maximumFractionDigits:1})}.`,
 ]};
}

import {athleteAge} from './development.ts';

export type RankedJourney={entered:number;initial:number;firstHire?:number;firstClub?:string;debut?:number;
 transfer?:number;club?:string;tier?:number;bestTier?:number;leftQueue?:number};

// Exposure comes from observed ladder results and development, never the hidden ceiling.
export function rankedReady(p:Player,day:number){
 if(p.status!=='ranked'||!p.journey)return true;
 const age=athleteAge(p.birthDay,day),elapsed=day-p.journey.entered;
 if(age<17||elapsed<90)return false;
 const {points,winRate}=rankedStats(p);
 const growth=p.overall-p.journey.initial;
 return (points>=2050&&winRate>=55)||(elapsed>=180&&growth>=2&&winRate>=51)||
   (age>=20&&elapsed>=365&&growth>=1);
}
export function leavesRanked(p:Player,age:number){
 if(age<22)return false;
 return age>=24||!p.journey||p.overall-p.journey.initial>=3||rankedStats(p).winRate>=55;
}
export function talentMove(p:Player,day:number,club:string,description:string,tier?:number,transfer=false){
 const previous=p.journey;
 const journey=previous?{...previous,firstHire:previous.firstHire??day,firstClub:previous.firstClub??club,
   leftQueue:previous.leftQueue??day,club,tier,bestTier:tier?Math.min(previous.bestTier??tier,tier):previous.bestTier,
   transfer:previous.transfer??(transfer&&previous.firstHire!==undefined&&previous.club!==club?day:undefined)}:undefined;
 const change=previous?.tier&&tier&&previous.tier!==tier?' · Divisão '+previous.tier+' → '+tier:'';
 return {...(journey?{journey}:{}),history:[{day,description:description+change},...(p.history??[])]};
}
