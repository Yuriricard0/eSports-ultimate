import {useMemo,useState} from 'react';
import {technicalProfile,technicalLabel} from '../game-core/technical-profile';
import {definitions} from '../game-core/attributes';
import {isMode} from '../game-core/modalities';
import {trainingNames} from '../game-core/training';
import {formatCareerDay} from '../game-core/calendar';
import type {Player} from '../game-core/recruitment';
import {attributeLabels} from './player-labels';
import './technical.css';

const marks={
 'execução':'M5 21L26 4l-6 12h8L7 30l6-9Z',
 'leitura':'M2 16Q16-4 30 16Q16 36 2 16Z M11 16a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
 'controle':'M16 2L28 7v8q0 8-12 15Q4 23 4 15V7Z M10 15l4 4 8-9',
 'equipe':'M16 3l5 5-5 5-5-5Z M3 16l5-5 5 5-5 5Z M19 16l5-5 5 5-5 5Z M16 19l5 5-5 5-5-5Z',
};
const number=(v:number)=>v.toLocaleString('pt-BR',{maximumFractionDigits:2});
const signed=(v:number)=>(v>0?'+':'')+number(v);
export function TechnicalTag({player}:{player:Player}){
 const label=useMemo(()=>technicalLabel(player),[player]);
 return <small className="technical-tag">{label}</small>;
}

export function TechnicalProfile({player}:{player:Player}){
 const profile=useMemo(()=>technicalProfile(player),[player]);
 if(!profile)return <p>Perfil técnico · Dados insuficientes para comparar os atributos.</p>;
 const chips=(keys:string[])=>keys.map(k=><span key={k}>{attributeLabels[k]} <b>{number(profile.value(k))}</b></span>);
 return <section className="technical" aria-label="Perfil técnico">
   <h3>Perfil técnico</h3>
   <div className="technical-grid">
    {[profile.primary,profile.secondary].map((rule,i)=>rule&&<article key={rule.name}>
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d={marks[rule.family]}/></svg>
      <small>{i?'Secundária':'Principal'} · {rule.family}</small><strong>{rule.name}</strong>
      <p>{rule.description}</p><div className="technical-chips">{chips(rule.keys)}</div>
    </article>)}
    {!profile.primary&&<article><strong>Perfil equilibrado</strong><p>Nenhum conjunto de atributos se destaca o suficiente para esta função.</p></article>}
   </div>
   <div className="technical-chips"><strong>Pontos fortes</strong>{profile.strengths.length?chips(profile.strengths):'Sem destaque relativo'}</div>
   <div className="technical-chips"><strong>A desenvolver</strong>{profile.gaps.length?chips(profile.gaps):'Sem lacuna evidente'}</div>
   <details><summary>Como interpretar</summary><p>Os três atributos de cada perfil são comparados à média do próprio atleta. O primeiro tem peso duplo. A segunda especialização exige outra família técnica e pouca sobreposição. A classificação indica aptidão e não concede bônus.</p></details>
 </section>;
}

export function DevelopmentReport({player,day}:{player:Player;day:number}){
 const [selected,setSelected]=useState(0);
 const mode=player.mode;
 if(!isMode(mode))return null;
 const history=(player.developmentHistory??[]).filter(p=>p.mode===mode&&p.role===player.role&&p.day<=day);
 const recent=history.filter(p=>p.cycle&&day-p.day<90).slice(-3).reverse();
 const transitions=history.filter(p=>p.transition).reverse();
 const entry=recent.find(p=>p.day===selected)??recent[0];
 const cycle=entry?.cycle;
 const pause=player.developmentPause;
 const changes=cycle?definitions[mode].map((key,i)=>({key,delta:typeof cycle.changes==='number'?cycle.changes:cycle.changes[i]}))
   .filter(r=>r.delta).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)):[];
 const chips=changes.map(({key,delta})=><span key={key}>{attributeLabels[key]} <b>{signed(delta/100)}</b></span>);
 return <section className="technical report" aria-label="Relatório de desenvolvimento">
  <h3>Relatório de desenvolvimento</h3>
  <small>Ciclos mensais dos últimos 90 dias · {player.nickname}</small>
  {pause&&pause.role===player.role&&pause.mode===mode&&pause.day<=day&&day-pause.day<90&&
    <p>{formatCareerDay(pause.day)} · {pause.age} anos · {pause.reason==='stable'?'Faixa de estabilidade. A idade não gerou crescimento nem regressão.':pause.reason==='ceiling'?'Sem margem de crescimento até o limite individual.':'Variação abaixo do mínimo aplicado pelo motor.'}</p>}
  {recent.length>1&&<div className="technical-periods">{recent.map(p=><button key={p.day} aria-pressed={entry===p} onClick={()=>setSelected(p.day)}>{formatCareerDay(p.day)}</button>)}</div>}
  {cycle?<article data-loss={cycle.age>=30}>
    <small>{formatCareerDay(entry.day)} · {cycle.age} anos</small>
    <strong>OVR {number(cycle.before)} → {number(entry.overall)} · {signed(entry.overall-cycle.before)}</strong>
    {cycle.age>=30?<p>Regressão natural por idade. O foco e a eficiência do treino não influenciaram esta queda.</p>:
     <p>{cycle.potentialLimited?'A margem até o potencial limitou o crescimento abaixo do máximo para a idade.':cycle.age<=21?'A idade permitiu o ritmo máximo de crescimento da base.':'A faixa de 22 a 25 anos limitou o crescimento de base.'}
       {' '}Moral {number(cycle.morale!)}{cycle.morale === 55?' neutra':cycle.morale!>55?' favoreceu o ganho':' reduziu o ganho'}.
       {cycle.modifier!==undefined&&' Traços ajustaram o ganho por um fator de '+number(cycle.modifier)+'.'}
       {cycle.focus&&' Foco em '+trainingNames[cycle.focus]+(cycle.focus==='maintenance'?' reduziu o ganho base em 25%.':' redistribuiu os ganhos entre atributos.')}
       {cycle.efficiency&&' Eficiência aplicada ao crescimento de base · '+number(cycle.efficiency*100)+'%.'}
     </p>}
    <div className="technical-chips">{chips.slice(0,4)}</div>
    {chips.length>4&&<details><summary>Outros {chips.length-4} atributos</summary><div className="technical-chips">{chips.slice(4)}</div></details>}
  </article>:<p>Sem alterações detalhadas neste período. Os fatores são registrados no processamento mensal.</p>}
  {!!transitions.length&&<details><summary>Histórico de especializações</summary>{transitions.map(p=><p key={p.day}>{formatCareerDay(p.day)} · {p.transition![0]} → {p.transition![1]}</p>)}</details>}
 </section>;
}
