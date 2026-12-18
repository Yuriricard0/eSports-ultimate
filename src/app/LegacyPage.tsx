import {useEffect,useMemo,useState,type ReactNode} from 'react';
import type {Career} from '../game-core/career';
import type {Player} from '../game-core/recruitment';
import {legacyView,type Campaign,type Legacy} from '../game-core/legacy';
import {formatCareerDay} from '../game-core/calendar';
import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {countries} from '../game-core/countries';
import {philosophyFor} from '../game-core/philosophy';
import {loadLegacy} from '../persistence/repository';
import {roleNames} from './player-labels';
import {TrophyArt} from './TrophyArt';
import {PlayerPortrait} from './PlayerPortrait';
import {useListScroll,useViewPreference} from './view-preferences';
import type {Related} from './TeamCompetitions';
import './legacy.css';

const sections=['Linha do tempo','Conquistas','Evolução','Atletas','Momentos marcantes'];
const empty:Legacy={campaigns:[],latest:0,recordedPhilosophy:false};
type Props={career:Career;emblem:ReactNode;players:Player[];open:(target:Related)=>void;fixture:(id:string)=>void;back:()=>void};
function summary(row:Campaign){
 return [row.change,row.place&&row.place+'º lugar',row.playoffs&&'Playoffs',row.played&&row.wins+' vitórias em '+row.played+' séries',
   row.reputation&&'+'+row.reputation+' de reputação concedida'].filter(Boolean).join(' · ');
}
export function LegacyPage({career,emblem,players,open,fixture,back}:Props){
 const key='legacy:'+career.id;
 const [filter,set]=useViewPreference(key,{mode:'',season:0,tab:0,page:0,category:''});
 const {mode,season,tab,page,category}=filter;
 const change=(patch:Partial<typeof filter>)=>set({...filter,page:0,...patch});
 const [data,save]=useState<Legacy>();
 const [failed,fail]=useState(false);
 useEffect(()=>{
   let live=true;
   fail(false);
   loadLegacy(career.id).then(history=>{if(live)save(history);}).catch(()=>{if(live)fail(true);});
   return ()=>{live=false;};
 },[career.id,career.day]);
 useListScroll(key,!!data);
 const {events,rows,titles,people,firstTitle}=useMemo(()=>legacyView(data??empty,career,mode,season),[data,career,mode,season]);
 const available=useMemo(()=>new Set(players.map(p=>p.id)),[players]);
 const years=useMemo(()=>[...new Set(data?.campaigns.map(r=>r.season))],[data]);
 const timeline=events.filter(e=>tab===4?e.special:!category||e.category===category);
 const list=tab===1?titles:tab===2?rows:tab===3?people:timeline;
 const limit=tab===1||tab===3?6:8;
 const pages=Math.ceil(list.length/limit);
 const current=Math.min(page,Math.max(0,pages-1));
 const slice=<T,>(items:T[])=>items.slice(current*limit,(current+1)*limit);
 const edition=(r:Campaign)=><button onClick={()=>open({kind:'edition',id:r.id,season:r.season})}>Ver competição ↗</button>;
 const game=(id:string,label:string)=><button onClick={()=>fixture(id)}>{label} ↗</button>;
 const date=career.foundedDay?formatCareerDay(career.foundedDay):'';
 const played=rows.reduce((sum,r)=>sum+r.played,0);
 const wins=rows.reduce((sum,r)=>sum+r.wins,0);
 const age=career.foundedDay?career.day-career.foundedDay:0;
 const modes=new Set(rows.map(r=>r.mode));
 return <section className="legacy">
   <button className="legacy-back" onClick={back}>← Central da carreira</button>
   <div className="legacy-banner">
     <div aria-label="Escudo atual">{emblem}</div>
     <div><h1>Legado da organização</h1><h2>{career.name}</h2>
       <p>{career.code} · {countries[career.country]} · {modalityLabel(career.mode)} na fundação</p>
       <p>{date?'Fundação em '+date+(age>0?' · '+age.toLocaleString('pt-BR')+' dias de história':''):'Data de fundação indisponível'}
       {data?.recordedPhilosophy&&' · '+philosophyFor(career.philosophy).name}</p></div>
     <div className="legacy-now">{data?.latest?<span>Última temporada registrada · T{data.latest}</span>:null}
       {career.reputation!=null&&<strong>{career.reputation} <small>de reputação</small></strong>}</div>
   </div>
   {!data?<p role="status">{failed?'Não foi possível consultar os registros.':'Consultando o arquivo da organização…'}</p>:<>
   {(!date||!data.recordedPhilosophy)&&<p className="muted">Alguns dados de origem não foram gravados neste save. O escudo exibido é o atual.</p>}
   <div className="legacy-controls">
     {[{value:'',label:'Visão geral'},...modalityOptions].map(m=><button key={m.value} aria-pressed={mode===m.value} onClick={()=>change({mode:m.value,category:''})}>{m.label}</button>)}
     <select aria-label="Temporada" value={season} onChange={e=>change({season:Number(e.target.value),category:''})}>
       <option value={0}>Todas as temporadas</option>{years.map(n=><option key={n} value={n}>Temporada {n}</option>)}
     </select>
   </div>
   {rows.length>0&&<div className="legacy-stats">
     <span><b>{new Set(rows.map(r=>r.season)).size}</b> Temporadas</span>
     {!!titles.length&&<span><b>{titles.length}</b> Títulos</span>}
     {!!played&&<><span><b>{played}</b> Séries oficiais</span><span><b>{wins}</b> Vitórias</span></>}
     {!mode&&<span><b>{modes.size}</b> Modalidades</span>}
   </div>}
   <nav aria-label="Seções do legado">{sections.map((label,i)=><button key={label} aria-pressed={tab===i} onClick={()=>change({tab:i,category:''})}>{label}</button>)}
     {tab===0&&<select aria-label="Categoria" value={category} onChange={e=>change({category:e.target.value})}>
       <option value="">Todas as categorias</option>{[...new Set(events.map(e=>e.category))].map(c=><option key={c}>{c}</option>)}
     </select>}
   </nav>
   {!list.length?<p className="legacy-empty">{tab===1?'Nenhum título confirmado neste recorte.':tab===3?'As atuações aparecerão aqui quando houver súmulas oficiais.':'Ainda não há registros para esta seleção.'}</p>:
    tab===1?<div className="legacy-grid">{slice(titles).map(r=><article key={r.id} data-rank={r.prestige}>
      <TrophyArt event={r}/><small>{r===firstTitle?'Primeiro título · ':''}{r.prestige} · T{r.season}</small>
      <h3>{r.name}</h3><p>{modalityLabel(r.mode)} · {r.day?formatCareerDay(r.day):r.year}</p>
      <strong>{r.winner}</strong>{edition(r)}
    </article>)}</div>:
    tab===3?<div className="legacy-grid">{slice(people).map(p=><article key={p.mode+p.id}>
      {p.portraitIndex!=null&&<PlayerPortrait index={p.portraitIndex}/>}
      <small>{modalityLabel(p.mode)} · {roleNames[p.role]??p.role}</small><h3>{p.nickname}</h3>
      <p>T{p.start}{p.end!==p.start?' – T'+p.end:''} · {p.series>0?p.series+' séries':'Elenco campeão'}{p.titles>0?' · '+p.titles+' títulos':''}</p>
      {!!p.maps&&<span>{p.won}/{p.maps} jogos ou mapas vencidos</span>}
      {!!p.first&&<span>{formatCareerDay(p.first)} – {formatCareerDay(p.last)}</span>}
      {p.titles>0&&<details className="legacy-honors"><summary>Campanhas campeãs</summary>
        {titles.filter(t=>t.mode===p.mode&&t.athletes.some(a=>a.id===p.id&&a.title)).map(t=>
          <button key={t.id} onClick={()=>open({kind:'edition',id:t.id,season:t.season})}>T{t.season} · {t.name} ↗</button>)}
      </details>}
      {available.has(p.id)&&<button onClick={()=>open({kind:'player',id:p.id})}>Abrir perfil ↗</button>}
    </article>)}</div>:
    tab===2?<div>{slice(rows).map(r=><article className="legacy-campaign" key={r.id}>
      <b>T{r.season} · {r.year}</b><div><small>{modalityLabel(r.mode)} · {r.division} · {r.prestige}</small>
      <h3>{r.name}</h3>{summary(r)}{!r.place&&r.winner&&' · Campeão'}</div>{r.final&&game(r.final.id,'Final')}{edition(r)}
    </article>)}</div>:
    <div className="legacy-line">{slice(timeline).map((event,i)=>{
      const r=event.row;
      return <details key={event.label+':'+r?.id+':'+i} data-special={!!event.special}>
        <summary><time>{event.day?formatCareerDay(event.day):event.category==='Divisões'&&r?'T'+(r.season+1):r?.year}</time>
          <div><small>{event.category}{r&&' · T'+r.season+(event.aggregate&&!mode?'':' · '+modalityLabel(r.mode))}</small>
          <h3>{event.label}</h3>{event.detail!==event.label&&<span>{event.detail}</span>}</div></summary>
        {r&&event.aggregate?<div>{titles.filter(t=>t.season===r.season).map(t=><button key={t.id} onClick={()=>open({kind:'edition',id:t.id,season:t.season})}>{t.name} ↗</button>)}</div>:r?<div><p>{[r.prestige,summary(r)].filter(Boolean).join(' · ')}</p>{edition(r)}{event.fixture?game(event.fixture,'Ver confronto'):r.final&&game(r.final.id,'Final')}</div>:
        <p>{countries[career.country]}{data.recordedPhilosophy&&' · '+philosophyFor(career.philosophy).name}</p>}
      </details>;
    })}</div>}
   {pages>1&&<div className="legacy-pages"><button disabled={!current} onClick={()=>change({page:current-1})}>← Anterior</button>
     <span aria-live="polite">{current+1} / {pages}</span><button disabled={current+1>=pages} onClick={()=>change({page:current+1})}>Próxima →</button></div>}
   <p className="muted">Arquivo das competições oficiais · Séries administrativas ficam fora das estatísticas de jogo. Os períodos indicam atuações documentadas.</p>
   </>}
 </section>;
}
