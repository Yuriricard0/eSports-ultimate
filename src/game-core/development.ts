import {technicalProfile} from './technical-profile.ts';
import {definitions,overall,type Mode} from './attributes.ts';
import {perkEffects, type PerkInstance, type Personality} from './traits.ts';
import type {Player} from './recruitment.ts';
import {chemistryPairs,collectiveScore} from './team-analysis.ts';
import {maximumTrainingEfficiency,trainingMultipliers,type TrainingPlan} from './training.ts';

export type Condition={morale:number;form:number;fatigue:number};
export type CycleReport={
  before:number;age:number;potentialLimited?:boolean;morale?:number;modifier?:number;efficiency?:number;focus?:TrainingPlan['focus'];
  // Hundredths in the modality's canonical order. Uniform changes only need one number.
  changes:number|number[];
};
export type DevelopmentPoint={day:number;overall:number;role?:string;mode?:string;cycle?:CycleReport;transition?:[string,string]};
function signature(player:Player){
 const profile=technicalProfile(player);
 return profile&&[profile.primary?.name??'Perfil equilibrado',profile.secondary?.name].filter(Boolean).join(' + ');
}
const bound=(value:number)=>Math.max(0,Math.min(100,value));
const round=(value:number)=>Math.round(value*100)/100;
// Multiplicador máximo sobre o treino base (1,00). Bônus combinados têm teto de 12%.
export {maximumTrainingEfficiency} from './training.ts';

export function athleteAge(birthDay:number,day:number){
  const date=(value:number)=>new Date(Date.UTC(2027,2,14+value));
  const birth=date(birthDay),current=date(day);
  const beforeBirthday=current.getUTCMonth()<birth.getUTCMonth()||
    (current.getUTCMonth()===birth.getUTCMonth()&&current.getUTCDate()<birth.getUTCDate());
  return current.getUTCFullYear()-birth.getUTCFullYear()-Number(beforeBirthday);
}

export function playerCondition(player:Pick<Player,'condition'|'personality'>,day:number):Condition {
  const previous=player.condition??{morale:55,form:50,fatigue:0,day:1};
  const elapsed=Math.max(0,day-previous.day);
  const recovery=perkEffects([],{team_recovery:true},player.personality).morale_recovery;
  return {
    morale:round(55+(previous.morale-55)*Math.exp(-elapsed*0.045*recovery)),
    form:round(50+(previous.form-50)*Math.exp(-elapsed*0.03)),
    fatigue:round(Math.max(0,previous.fatigue-elapsed*2)),
  };
}

export function reactToResult(current:Condition,result:'win'|'loss'|'draw',load:number,perks:PerkInstance[]=[],personality?:Personality):Condition {
  const effects=perkEffects(perks,{challenge:result==='win',defeat:result==='loss',team_recovery:result!=='loss'},personality);
  const form=result==='win'?80:result==='loss'?25:50;
  const morale=result==='win'?6:result==='loss'?-7:0;
  return {morale:round(bound(current.morale+morale*(morale<0?2-effects.morale_recovery:effects.morale_recovery))),
    form:round(current.form*0.78+form*0.22),fatigue:round(bound(current.fatigue+Math.max(0,load)*effects.fatigue_cost))};
}

export function developPlayer(player:Player,fromDay:number,toDay:number,training:TrainingPlan[]=[],trackStable=false):Player {
  if(player.status==='retired')return player;
  if(Math.floor((fromDay-1)/30)===Math.floor((toDay-1)/30))return player;
  let current=player;
  for(let day=(Math.floor((fromDay-1)/30)+1)*30+1;day<=toDay;day+=30){
    const age=athleteAge(player.birthDay,day);
    const ceiling=player.ceiling??Math.max(player.overall,((player.estimateLow??player.overall)+(player.estimateHigh??player.overall))/2);
    const condition=playerCondition(current,day);
    const effects=perkEffects(current.perks??[],{team_recovery:true,happiness:condition.morale,confidence:condition.morale},current.personality);
    const growth=age<=25?Math.min(age<=21?0.34:0.17,Math.max(0,ceiling-current.overall)*0.018):0;
    const decline=age>=30?Math.min(0.45,(age-29)*0.05):0;
    const plan=training.find(plan=>plan.fromDay<=day&&plan.toDay>=day);
    const efficiency=Math.max(1,Math.min(maximumTrainingEfficiency,plan?.efficiency??1));
    const delta=growth*(0.75+condition.morale/220)*effects.morale_recovery*efficiency*(plan?.focus==='maintenance'?.75:1)-decline;
    if(Math.abs(delta)<0.005){
      if(trackStable)current={...current,developmentPause:{day,age,mode:current.mode,role:current.role,
        reason:age>25?'stable':growth===0?'ceiling':'threshold'}};
      continue;
    }
    const focus=plan?.focus??'balanced';
    const multipliers=trainingMultipliers(Object.keys(current.attributes),delta>0?focus:'balanced',current.role);
    const attributes=Object.fromEntries(Object.entries(current.attributes).map(([key,value])=>[key,round(Math.max(1,bound(value+delta*multipliers[key])))]));
    const rating=overall(attributes,current.mode as Mode,current.role);
    if(rating<1||rating===current.overall)continue;
    const updated={...current,attributes,overall:rating};
    const changes=definitions[current.mode as Mode].map(key=>{
      const id=current.mode.toLowerCase()+'_'+key;
      return Math.round((attributes[id]-current.attributes[id])*100);
    });
    const uniform=changes.every(n=>n===changes[0]);
    const cycle:CycleReport={before:round(current.overall),age,changes:uniform?changes[0]:changes};
    if(growth>0){
      if(growth<(age<=21?0.34:0.17))cycle.potentialLimited=true;
      cycle.morale=condition.morale;
      if(effects.morale_recovery!==1)cycle.modifier=effects.morale_recovery;
      if(efficiency!==1)cycle.efficiency=efficiency;
      if(focus!=='balanced')cycle.focus=focus;
    }
    const point:DevelopmentPoint={day,overall:round(rating),role:current.role,mode:current.mode,cycle};
    if(!uniform){
      const from=signature(current),to=signature(updated);
      if(from&&to&&from!==to)point.transition=[from,to];
    }
    const history=[...(current.developmentHistory??[]),point].slice(-24);
    for(let i=history.length-1;i>=0;i--){
      if(!history[i].cycle||day-history[i].day<90)continue;
      const {cycle:expired,...summary}=history[i];
      history[i]=summary;
    }
    delete updated.developmentPause;
    current={...updated,developmentHistory:history};
  }
  return current;
}

export function teamChemistry(lineup:{player:Player;startDay:number}[],day:number){
  return collectiveScore(chemistryPairs(lineup,day));
}
