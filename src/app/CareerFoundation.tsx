import {useEffect,useRef,type ReactNode} from 'react';
import type {Career} from '../game-core/career';
import {formatCareerDay} from '../game-core/calendar';
import {countries} from '../game-core/countries';
import {modalityLabel} from '../game-core/modalities';
import {philosophies,philosophyFor,type Philosophy} from '../game-core/philosophy';
import './foundation.css';

const marks:Record<Philosophy,string>={
 formadora:'M24 3l3 8 9 .7-7 6 2 8.3-7-4.5-7 4.5 2-8.3-7-6 9-.7Z M5 23l8 8 11 4 11-4 8-8 M8 33l7 7 9 4 9-4 7-7',
 competitiva:'M13 7h22v9q0 12-11 15-11-3-11-15Z M13 11H5q0 13 11 13m19-13h8q0 13-11 13M24 31v7m-7 0h14l3 5H14Z M21 13h6l-3 7Z',
 sustentavel:'M5 41h38M9 35V25h6v10m6 0V21h6v14m6 0V16h6v19M6 19l11-7 7 3L39 5M30 5h9v8',
 equilibrada:'M24 3l19 21-19 21L5 24Z M24 15l8 9-8 9-8-9Z M24 3v12m8 9h11M24 33v12M5 24h11',
};

export function PhilosophyChoices({value,onChange}:{value:Philosophy;onChange:(value:Philosophy)=>void}){
 return <>
   <p className="vision-help">O que deve guiar as primeiras decisões da diretoria? Você poderá mudar de estratégia durante a carreira.</p>
   <div className="vision-grid" role="radiogroup" aria-label="Filosofia de gestão">
     {(Object.keys(philosophies) as Philosophy[]).map(id=>{
       const option=philosophies[id];
       return <label key={id} className="vision" data-vision={id}>
         <input type="radio" autoFocus={value===id} name="philosophy" value={id} checked={value===id} onChange={()=>onChange(id)}
           aria-label={option.name} aria-describedby={'vision-'+id}/>
         <span className="vision-flag" aria-hidden="true">{value===id?'✓ Selecionada':'Escolher'}</span>
         <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={marks[id]}/></svg>
         <strong>{option.name}</strong>
         <span id={'vision-'+id}>{option.description}</span>
         <span className="vision-tags">{option.priorities.map(tag=><span key={tag}>{tag}</span>)}</span>
       </label>;
     })}
   </div>
 </>;
}

type FoundationProps={career:Career;emblem:ReactNode;competition:string;onContinue:()=>void};
export function CareerFoundation({career,emblem,competition,onContinue}:FoundationProps){
 const philosophy=philosophyFor(career.philosophy);
 const year=formatCareerDay(career.foundedDay??career.day).slice(-4);
 const start=useRef<HTMLButtonElement>(null);
 useEffect(()=>{start.current?.focus({preventScroll:true});},[]);
 return <main className="foundation" aria-labelledby="foundation-title">
   <div className="foundation-stage">
     <div className="foundation-copy">
       <div className="foundation-brand">ULTIMATE <span>ESPORTS MANAGER</span></div>
       <h1 id="foundation-title">Uma nova<br/>história <em>começa.</em></h1>
       <h2>{career.name}</h2>
       <p>{philosophy.message}</p>
       <dl>
         <div><dt>Filosofia de gestão</dt><dd>{philosophy.name}</dd></div>
         <div><dt>Modalidade</dt><dd>{modalityLabel(career.mode)}</dd></div>
         {competition&&<div><dt>Competição inicial</dt><dd>{competition}</dd></div>}
         <div><dt>Primeiro desafio</dt><dd>{philosophy.challenge}</dd></div>
       </dl>
       <button ref={start} className="primary" onClick={onContinue} aria-describedby="foundation-title">Começar minha história <span aria-hidden="true">→</span></button>
     </div>
     <div className="foundation-badge">
       <div className="foundation-crest">{emblem}</div>
       <strong>{career.code}</strong>
       <span>{countries[career.country]??career.country} · Fundada em {year}</span>
     </div>
   </div>
 </main>;
}
