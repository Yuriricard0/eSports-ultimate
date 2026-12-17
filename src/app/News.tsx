import {Conversations} from './CareerPhone';
import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useRef,useState} from 'react';
import {useViewPreference,useListScroll} from './view-preferences';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';
import type {WorldCatalog} from '../game-core/world';
import {type NewsItem,type NewsPage} from '../game-core/news';
import {newsKinds,newsOutlets,type NewsKind} from '../game-core/news-editorial';
import {fanExpectations} from '../game-core/news-social';
import {rumorLabels,type Rivalry} from '../game-core/news-stories';
import {formatCareerDay} from '../game-core/calendar';
import {defaultIdentity} from '../game-core/identity';
import {getDailyActivity,getNewsInbox,listCareerNews,listCompetitions,listNewsRivalries,listRelatedNews,replyToInterview,saveSocialLimit} from '../persistence/repository';
import {groupInboxDecisions,groupInboxMessages,interviewAnswers,type Inbox,type InboxDecision,type InterviewTone} from '../game-core/news-communications';
import {Emblem} from './IdentityEditor';
import {PlayerPortrait} from './PlayerPortrait';
import './news.css';
import {popularityRules,popularitySummary,type DynamicWorld} from '../game-core/dynamic-world';
import {countryRegions} from '../game-core/countries';

export type NewsProps={career:Career;players:Player[];contracts:Contract[];catalog?:WorldCatalog|null;onPlayer:(id:number)=>void;onFixture:(id:string)=>void;onNavigate:(screen:string,mode?:string)=>void};
const categoryNames:Record<string,string>={Campeonatos:'Competições',Jogadores:'Jogadores e talentos',Organizações:'Organizações'};
const categoryName=(category:string)=>categoryNames[category]??category;

function EditorialLabel({item}:{item:NewsItem}){
 if(item.channel==='social'){
   const author=item.socialAuthor;
   return author?<span className="news-editorial-kind">{({organization:'Publicação oficial',player:'Voz do atleta',fans:'Opinião da torcida',comment:'Opinião da comunidade'}[author.kind])} · Rede UEM</span>:null;
 }
 if(item.channel==='messages'||/^(mood|growth|prospect):/.test(item.id))return <span className="news-editorial-kind">Comunicação interna</span>;
 const outlet=newsOutlets[item.outlet??'uem']??newsOutlets.uem,kind=item.kind??'confirmed';
 return <><span className="news-outlet" data-source={item.outlet} title={outlet.style}><b aria-hidden="true">{outlet.mark}</b> {outlet.name}</span>
   <span className={'news-editorial-kind news-kind-'+kind}>{newsKinds[kind]}</span></>;
}

function NewsBadge({item,...props}:NewsProps&{item:NewsItem}){
 const [broken,setBroken]=useState('');
 const org=props.catalog?.organizations.find(org=>org.id===item.organizationId);
 const player=props.players.find(player=>player.id===item.playerId);
 if(item.socialAuthor?.kind==='fans'||item.socialAuthor?.kind==='comment')return <span className="news-monogram" aria-hidden="true">#</span>;
 if((item.visual?.kind==='player'||item.socialAuthor?.kind==='player')&&player)return <PlayerPortrait index={player.portraitIndex}/>;
 if(item.organizationId==='career')return <Emblem identity={props.career.identity??{...defaultIdentity,primary:props.career.color,symbol:props.career.symbol}} code={props.career.code}/>;
 if(org?.identity)return <Emblem identity={org.identity} code={org.code}/>;
 if(org?.logo&&org.logo!==broken)return <img src={org.logo.replace('res://','/')} alt={'Escudo de '+org.name} loading="lazy" onError={()=>setBroken(org.logo)}/>;
 return <span className="news-monogram">{org?.code??(player?'ATLETA':'UEM')}</span>;
}
function NewsVisual({item,...props}:NewsProps&{item:NewsItem}){
 const visual=item.visual;
 if(item.origin==='retrospective')return <div className="season-cover"><span>UEM / ARQUIVO</span><strong>{item.title}</strong><time>{formatCareerDay(item.day)}</time></div>;
 return <div className={'news-visual news-visual-'+(visual?.kind??'organization')}>
   <span className="news-visual-label">{visual?.label??modalityLabel(item.mode??'Mundo competitivo')}</span>
   {visual?.kind==='match'&&visual.score?<div className="news-score"><span>{visual.homeOrganizationId&&<NewsBadge {...props} item={{...item,organizationId:visual.homeOrganizationId}}/>}{visual.home}</span><strong>{visual.score[0]} <i>:</i> {visual.score[1]}</strong><span>{visual.awayOrganizationId&&<NewsBadge {...props} item={{...item,organizationId:visual.awayOrganizationId}}/>}{visual.away}</span></div>:
     <><div className="news-visual-emblem"><NewsBadge {...props} item={item}/></div>
       {visual?.kind==='trophy'&&<span className="news-trophy" aria-hidden="true">★</span>}
       {visual?.kind==='transfer'&&item.kind!=='rumor'&&item.kind!=='opinion'&&<div className="news-transfer"><span>{visual.source??'Contratação confirmada'}</span><b aria-hidden="true">→</b><strong>{visual.destination??'Saída confirmada'}</strong></div>}
       {visual?.kind==='match'&&<strong className="news-round">RESUMO DA RODADA</strong>}
     </>}
   <span className="news-visual-signature" aria-hidden="true">UEM / NEWS</span>
 </div>;
}
function NewsCard({item,variant='list',onRead,...props}:NewsProps&{item:NewsItem;variant?:'hero'|'secondary'|'list'|'compact';onRead:(item:NewsItem)=>void}){
 return <article className={'uem-story uem-story-'+variant} data-channel={item.channel} data-origin={item.origin}>
   {variant==='hero'||variant==='secondary'||item.origin==='retrospective'?<NewsVisual {...props} item={item}/>:<div className="news-thumbnail"><NewsBadge {...props} item={item}/></div>}
   <div className="uem-story-copy"><div className="news-meta"><EditorialLabel item={item}/><span>{categoryName(item.category)}</span><time>{formatCareerDay(item.day)}</time>{item.mode&&<span>{modalityLabel(item.mode)}</span>}</div>
     <h3><button className="news-title" onClick={()=>onRead(item)}>{item.title}</button></h3>
     {variant!=='compact'&&<p>{item.summary}</p>}
     {item.channel==='social'&&<button className="news-read" onClick={()=>onRead(item)}>Ver contexto →</button>}
     {variant==='hero'&&<button className="news-read" onClick={()=>onRead(item)}>Ler notícia completa <span aria-hidden="true">→</span></button>}
   </div>
 </article>;
}
export function NewsReader({item,onClose,onRead,...props}:NewsProps&{item:NewsItem|null;onClose:()=>void;onRead:(item:NewsItem)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [destinations,setDestinations]=useState<{id:string;fixture:boolean;competition:boolean}|null>(null);
 const [related,setRelated]=useState<{id:string;data:Awaited<ReturnType<typeof listRelatedNews>>}|null>(null);
 useEffect(()=>{
   if(!item||item.channel==='messages')return;
   let active=true;
   listRelatedNews(props.career.id,item.id).then(data=>{if(active)setRelated({id:item.id,data});}).catch(()=>{if(active)setRelated(null);});
   return()=>{active=false;};
 },[item,props.career.id]);
 const story=related?.id===item?.id?related?.data:null;
 const source=story?.items.find(row=>row.id===(item?.sourceNewsId??item?.id.replace(/^social:/,'')));
 const chapters=story?.items.filter(row=>row.id!==source?.id&&row.id!==story.rumor?.evidence?.id)??[];
 useEffect(()=>{if(item&&dialog.current){dialog.current.scrollTop=0;dialog.current.querySelector('button')?.focus({preventScroll:true});}},[item?.id]);
 useEffect(()=>{if(item&&!dialog.current?.open)dialog.current?.showModal();else if(!item&&dialog.current?.open)dialog.current.close();},[item]);
 useEffect(()=>{let active=true;if(item&&(item.fixtureId||item.competitionId))listCompetitions(props.career.id).then(state=>{
   if(active)setDestinations({id:item.id,fixture:state.seasons.some(s=>s.editions.some(e=>e.fixtures.some(f=>f.id===item.fixtureId))),competition:state.seasons.some(s=>s.number===item.season&&s.editions.some(e=>e.id===item.competitionId))});
 }).catch(()=>{if(active)setDestinations(null);});return()=>{active=false;};},[item,props.career.id]);
 const player=item&&props.players.find(p=>p.id===item.playerId);
 const orgIds=item?[...new Set([item.organizationId,...(item.relatedOrganizationIds??[])].filter((id):id is string=>!!id))]:[];
 return <dialog ref={dialog} className="news-reader" data-origin={item?.origin} aria-labelledby="news-reader-title" onCancel={onClose} onClose={onClose}>
   {item&&<><div className="news-reader-top"><span>UEM <b>NEWS</b></span><button autoFocus aria-label="Fechar notícia" onClick={onClose}>Fechar ×</button></div>
     {item.channel!=='messages'&&item.channel!=='social'&&<NewsVisual {...props} item={item}/>}
     <div className="news-reader-copy"><div className="news-meta"><EditorialLabel item={item}/><span>{categoryName(item.category)}</span><time>{formatCareerDay(item.day)}</time>{item.mode&&<span>{modalityLabel(item.mode)}</span>}</div>
       <h2 id="news-reader-title">{item.title}</h2><p className="news-deck">{item.summary}</p>
       {item.kind==='rumor'&&<p><strong>Força dos indícios · {item.credibility??'não avaliada'}</strong>{story?.rumor&&<> · Desfecho: {rumorLabels[story.rumor.status]}</>}</p>}
       {source&&<button className="context-link" onClick={()=>onRead(source)}>Fato de origem · {formatCareerDay(source.day)} · {source.title} →</button>}
       {story&&!source&&item.channel==='social'&&<p>Matéria de origem indisponível neste arquivo.</p>}
       {story?.rumor?.evidence&&<button onClick={()=>onRead(story.rumor!.evidence!)}>Abrir fato que esclareceu o rumor →</button>}
       {item.content&&item.content!==item.summary&&item.content.split('\n\n').map((text,i)=>{
         if(item.origin!=='retrospective')return <p key={i}>{text}</p>;
         const [heading,...entries]=text.split('\n');
         return <section className="season-chapter" key={i}><h3>{heading}</h3><ul>{entries.map((entry,index)=><li key={index}>{entry}</li>)}</ul></section>;
       })}
       {!item.content&&item.channel!=='social'&&<p className="muted">Arquivo da carreira · Este registro contém as informações preservadas do acontecimento.</p>}
       <p className="news-source">{item.channel==='social'?'Rede UEM':item.channel==='messages'?'Comunicação interna':item.kind==='rumor'?'Especulação baseada em informação pública':item.kind==='opinion'?'Opinião editorial':item.origin?({contract:'Contratação confirmada',departure:'Saída de elenco',renewal:'Renovação confirmada',expiry:'Fim de contrato',ai:'Mercado do cenário',series:'Resultado oficial',round:'Resultados oficiais',champion:'Título oficial',organization:'Infraestrutura',retirement:'Aposentadoria'}[item.origin]??'Registro da simulação'):'Arquivo da carreira'}</p>
       <div className="news-actions" aria-label="Entidades relacionadas">
         {player&&<button onClick={()=>props.onPlayer(player.id)}>Perfil atual de {player.nickname} →</button>}
         {orgIds.map(id=>id==='career'?<button key={id} onClick={()=>props.onNavigate('organization:career',item.mode??undefined)}>Minha organização →</button>:props.catalog?.organizations.some(org=>org.id===id)?<button key={id} onClick={()=>props.onNavigate('organization:'+id,item.mode??undefined)}>{props.catalog.organizations.find(org=>org.id===id)!.name} →</button>:null)}
         {destinations?.id===item.id&&destinations.competition&&<button onClick={()=>props.onNavigate('competition:'+item.season+':'+item.competitionId)}>Ver competição →</button>}
         {destinations?.id===item.id&&destinations.fixture&&<button onClick={()=>props.onFixture(item.fixtureId!)}>Ver confronto →</button>}
         {item.target==='finances'&&<button onClick={()=>props.onNavigate('finances')}>Ver instalações →</button>}
         {item.id.startsWith('prospect:')&&<button onClick={()=>props.onNavigate('ranked:scouting')}>Abrir scouting →</button>}
         {item.id.startsWith('growth:')&&<button onClick={()=>props.onNavigate('training')}>Ver treinamento →</button>}
       </div>
       {!!chapters.length&&<section className="story-chain"><h3>Histórias relacionadas</h3><ol>{chapters.map(entry=><li key={entry.id}>
         <time>{formatCareerDay(entry.day)}</time>{' '}<button onClick={()=>onRead(entry)}>{entry.title}</button>
       </li>)}</ol></section>}
     </div></>}
 </dialog>;
}

function RivalryArchive({careerId,onFixture}:{careerId:string;onFixture:(id:string)=>void}){
 const [open,setOpen]=useState(false),[rows,setRows]=useState<Rivalry[]|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
   if(!open||rows)return;
   let active=true;
   listNewsRivalries(careerId).then(data=>{if(active)setRows(data);}).catch(()=>{if(active)setError(true);});
   return()=>{active=false;};
 },[careerId,open,rows]);
 return <details className="panel" onToggle={event=>setOpen(event.currentTarget.open)}><summary>Rivalidades e retrospectos</summary>
   {error&&<p role="alert">Não foi possível consultar os confrontos.</p>}
   {open&&!rows&&!error&&<p role="status">Consultando resultados oficiais…</p>}
   {rows?.length===0&&<p>Nenhuma dupla tem pelo menos três confrontos oficiais e uma eliminatória registrada.</p>}
   {rows?.map(row=><details key={row.id}><summary>{row.recent[0].names.join(' × ')} · {modalityLabel(row.mode)} · Intensidade {row.score}/100</summary>
     <p>Vitórias registradas: {row.wins[0]} × {row.wins[1]}. Eliminatórias pesam mais e resultados antigos perdem peso com o tempo.</p>
     <ul>{row.recent.map(match=><li key={match.id}>{formatCareerDay(match.day)} · {match.names[0]} {match.score[0]} × {match.score[1]} {match.names[1]}{' '}
       <button onClick={()=>onFixture(match.id)}>Ver confronto</button>
     </li>)}</ul>
   </details>)}
 </details>;
}
export function NewsPanel(props:NewsProps){
 const [news,setNews]=useState<NewsPage|null>(null),[error,setError]=useState(''),[selected,setSelected]=useState<NewsItem|null>(null);
 const [page,setPage]=useState(0);
 useEffect(()=>{let active=true;setError('');setPage(0);setNews(null);
   listCareerNews(props.career.id,{pageSize:12,channel:'public',order:'relevance'}).then(rows=>{if(active)setNews(rows);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[props.career]);
 const pages=Math.ceil((news?.items.length??0)/3);
 return <section className="command-card command-news"><div className="command-title"><h2>Notícias e atualizações</h2>{pages>1&&<div className="command-pager"><button aria-label="Notícias anteriores" onClick={()=>setPage((page+pages-1)%pages)}>←</button><span aria-live="polite">{page+1} / {pages}</span><button aria-label="Próximas notícias" onClick={()=>setPage((page+1)%pages)}>→</button></div>}
<button onClick={()=>props.onNavigate('news')}>Ver todas →</button></div>
   {error&&<p role="alert">{error}</p>}{!news&&!error&&<p role="status">Carregando notícias…</p>}
   {news&&!news.items.length&&<div className="command-news-empty"><strong>UEM <em>NEWS</em></strong><p>A cobertura começa com os primeiros acontecimentos públicos da carreira.</p></div>}
   <div className="command-stories">{news?.items.slice(page*3,page*3+3).map(item=><NewsCard key={item.id} {...props} item={item} variant="compact" onRead={setSelected}/>)}</div>
   <NewsReader {...props} item={selected} onClose={()=>setSelected(null)} onRead={setSelected}/>
 </section>;
}
const interviewTones={humble:'Humilde',confident:'Confiante',diplomatic:'Diplomático',ambitious:'Ambicioso'} as const;

function NewsInbox({career,players,onNavigate,onFixture,onRecorded}:NewsProps&{onRecorded:()=>void}){
 const [inbox,setInbox]=useState<Inbox|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
   let active=true;
   getNewsInbox(career.id).then(rows=>{if(active)setInbox(rows);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career]);
 async function answer(id:string,tone:InterviewTone){
   setBusy(true);setError('');
   try{
     await replyToInterview(career.id,id,tone);
     onRecorded();
     setInbox(await getNewsInbox(career.id));
   }catch(reason){setError(String(reason));}
   finally{setBusy(false);}
 }
 const decisionLink=(item:InboxDecision)=>{
   const player=players.find(player=>player.id===item.playerId);
   return <button onClick={()=>item.fixtureId?onFixture(item.fixtureId):onNavigate(item.id.startsWith('sponsor:')?item.id:item.target)}>
     {item.label}{player?' · '+player.nickname:''} →</button>;
 };
 return <section className="panel inbox-panel">
   <h2>Caixa de entrada {inbox&&<small>{inbox.decisions.length} {inbox.decisions.length===1?'pendência':'pendências'} · {inbox.interviews.length} {inbox.interviews.length===1?'convite':'convites'}</small>}</h2>
   {error&&<p role="alert">{error}</p>}
   <Conversations career={career} players={players} navigate={onNavigate}/>
   {!inbox&&!error&&<p role="status">Carregando mensagens…</p>}
   {inbox&&!inbox.decisions.length&&!inbox.interviews.length&&<p>Nenhuma decisão ou entrevista pendente.</p>}
   {!!inbox?.decisions.length&&<><h3>Decisões por prazo</h3><ul className="news-decisions">{groupInboxDecisions(inbox.decisions).map(group=>{
     const [first]=group;
     const left=first.deadline-career.day;
     const deadline=<time className={left<=1?'deadline-close':''}>{left<0?'Pendente desde ':left===0?'Hoje · ':left===1?'Amanhã · ':''}{formatCareerDay(first.deadline)}</time>;
     return <li key={first.id}>{group.length===1?<>{decisionLink(first)} {deadline}</>:<details className="news-message-group">
       <summary>{first.label} · {group.length} decisões · {deadline}</summary>
       <ul>{group.map(item=><li key={item.id}>{decisionLink(item)}</li>)}</ul>
     </details>}</li>;
   })}</ul></>}
   {!!inbox?.interviews.length&&<h3>Convites da imprensa</h3>}
   {inbox?.interviews.map(item=><details key={item.id} className="news-message-group">
     <summary>{item.question}</summary>
     {item.mode&&<p>{modalityLabel(item.mode)} · {formatCareerDay(item.day)}</p>}
     <p className="muted">A resposta fica registrada na carreira. Delegar envia a posição da assessoria. Ignorar encerra o convite sem declaração.</p>
     {Object.entries(interviewAnswers).map(([tone,quote])=><p key={tone}><button disabled={busy} onClick={()=>answer(item.id,tone as keyof typeof interviewAnswers)}>
       {interviewTones[tone as keyof typeof interviewAnswers]}</button> {quote}</p>)}
     <button disabled={busy} onClick={()=>answer(item.id,'ignore')}>Ignorar entrevista</button>
     <button disabled={busy} onClick={()=>answer(item.id,'delegate')}>Delegar à assessoria</button>
   </details>)}
 </section>;
}

function WorldPopularity({world,country}:{world:DynamicWorld;country:string}){
 const local=countryRegions[country]??country;
 return <details className="panel">
   <summary>Popularidade competitiva</summary>
   <p>A popularidade da modalidade muda ao fim da temporada. Participação, partidas disputadas, títulos internacionais e atividade comercial entram no cálculo. A atividade considera lançamentos de instalações, patrocínio e equipamentos. A torcida e a reputação do clube são indicadores separados.</p>
   <table><thead><tr><th>Região</th>{modalityOptions.map(({value,label})=><th key={value} scope="col">{label}</th>)}</tr></thead>
     <tbody>{[...new Set(['Mundo',local,...world.popularity.map(row=>row.region)])].map(region=><tr key={region}>
       <th scope="row">{region}</th>
       {modalityOptions.map(({value:mode})=>{
         const row=world.popularity.find(item=>item.mode===mode&&item.region===region);
         return <td key={mode}><b>{row?.index??popularityRules.initial} / 100</b><small className="pop-context">{popularitySummary(row)}</small></td>;
       })}
     </tr>)}</tbody>
   </table>
 </details>;
}

function DailyActivity({career,onRead,onFixture}:{career:Career;onRead:(item:NewsItem)=>void;onFixture:NewsProps['onFixture']}){
 const [open,setOpen]=useState(false),[selectedDay,setSelectedDay]=useState<number|null>(null);
 const [activity,setActivity]=useState<Awaited<ReturnType<typeof getDailyActivity>>|null>(null),[error,setError]=useState('');
 const day=selectedDay??career.day;
 useEffect(()=>{
   if(!open)return;
   let active=true;
   setActivity(null);setError('');
   getDailyActivity(career.id,day).then(value=>{if(active)setActivity(value);})
     .catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career.id,career.day,day,open]);
 return <details className="panel" onToggle={event=>setOpen(event.currentTarget.open)}>
   <summary>Atividade diária do cenário</summary>
   {open&&<>
     <div className="news-pagination">
       <button disabled={day<=1} onClick={()=>setSelectedDay(day-1)}>← Dia anterior</button>
       <time>{formatCareerDay(day)}</time>
       <button disabled={day>=career.day} onClick={()=>setSelectedDay(day+1)}>Próximo dia →</button>
       {day!==career.day&&<button onClick={()=>setSelectedDay(null)}>Voltar ao dia atual</button>}
     </div>
     {error&&<p role="alert">{error}</p>}
     {!activity&&!error&&<p role="status">Consultando registros…</p>}
     {activity?.day===day&&<>
       {activity.stories.length?<ul>{activity.stories.map(item=><li key={item.id}><button onClick={()=>onRead(item)}>{item.title}</button></li>)}</ul>:
         <p className="muted">Nenhuma notícia confirmada nesta data.</p>}
       {activity.signings>0&&<p>Contratações registradas por outras organizações: {activity.signings}.</p>}
       {activity.results.length?<><h3>Resultados oficiais</h3><ul>{activity.results.map(match=><li key={match.id}>
         <button onClick={()=>onFixture(match.id)}>{match.home} {match.administrative?' × ':match.score?.join(' × ')??' × '} {match.away}</button>
         {' · '}{match.competition}{match.administrative?' · Resultado administrativo':''}
       </li>)}</ul></>:<p className="muted">Nenhum resultado oficial registrado nesta data.</p>}
       {!!activity.upcoming.length&&<><h3>Próximos confrontos no calendário</h3><ul>{activity.upcoming.map(match=><li key={match.id}>
         <time>{formatCareerDay(match.day)}</time>{' · '+match.competition+' · '+match.home+' × '+match.away}
       </li>)}</ul></>}
     </>}
   </>}
 </details>;
}

export function NewsPageView(props:NewsProps&{initialMessages?:boolean;initialArticle?:NewsItem;dynamicWorld?:DynamicWorld}){
 const context=props.career.id+(props.initialMessages?':inbox':':news');
 const [category,setCategory]=useViewPreference(`${context}:category`,'');
 const [query,setQuery]=useViewPreference(`${context}:query`,'');
 const [mode,setMode]=useViewPreference(`${context}:mode`,'');
 const [organizationId,setOrganizationId]=useViewPreference(`${context}:organization`,'');
 const [kind,setKind]=useViewPreference<NewsKind|''>(`${context}:kind`,'');
 const [scope,setScope]=useViewPreference(context+':scope',false),[channel,setChannel]=useViewPreference<'public'|'messages'|'social'>(context+':channel',props.initialMessages?'messages':'public');
 const [archive,setArchive]=useViewPreference(context+':archive',false);
 const [order,setOrder]=useViewPreference(context+':order','recent');
 const [socialRefresh,setSocialRefresh]=useState(0),[changingLimit,setChangingLimit]=useState(false);
 const [page,setPage]=useViewPreference(context+':page',0),[selected,setSelected]=useState<NewsItem|null>(props.initialArticle??null);
 const [news,setNews]=useState<NewsPage|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{
   let active=true;setError('');setLoading(true);
   const timer=setTimeout(()=>{listCareerNews(props.career.id,{category,query,mode,organizationId,kind:kind||undefined,page,pageSize:20,order:order==='relevance'?'relevance':undefined,channel,retrospectives:archive,scope:scope?'world':undefined,includeHighlights:page===0&&channel==='public'&&!archive&&!category&&!query&&!mode&&!organizationId&&!scope&&!kind}).then(rows=>{if(active){const last=Math.max(0,Math.ceil(rows.total/20)-1);if(page>last)setPage(last);
     if(organizationId&&organizationId!=='career'&&!rows.available.organizations.includes(organizationId))setOrganizationId('');
     setNews(rows);setLoading(false);}}).catch(reason=>{if(active){setError(String(reason));setLoading(false);}});},180);
   return()=>{active=false;clearTimeout(timer);};
 },[props.career,category,query,mode,organizationId,kind,page,channel,scope,socialRefresh,archive,order]);
 const reset=()=>{setCategory('');setQuery('');setMode('');setOrganizationId('');setKind('');setScope(false);setPage(0);};
 useListScroll(context+':scroll',!!news&&!loading);
 const available=news?.available;
 const hasFilters=!!(category||query||mode||organizationId||scope||kind);
 const featured=page===0&&channel==='public'&&!archive&&!hasFilters?news?.highlights??[]:[];
 const rest=(news?.items??[]).filter(item=>!featured.some(story=>story.id===item.id));
 return <div className="uem-news" data-channel={channel}>
   <div className="news-masthead"><div><span className="news-edition">ULTIMATE ESPORTS MANAGER · CENÁRIO COMPETITIVO</span><h1>UEM <span>NEWS</span></h1><p>{archive?'Arquivo de temporadas':channel==='social'?'A voz dos clubes, atletas e torcedores':channel==='messages'?'Canal interno · '+props.career.name:'Cobertura do cenário competitivo'}</p></div><time>{formatCareerDay(props.career.day)}</time></div>
   <nav className="news-channels" aria-label="Tipo de comunicação">
     <button aria-pressed={channel==='public'&&!archive} onClick={()=>{setArchive(false);setChannel('public');reset();}}>Notícias</button>
     <button aria-pressed={channel==='public'&&archive} onClick={()=>{setArchive(true);setChannel('public');reset();}}>Retrospectivas</button>
     <button aria-pressed={channel==='social'} onClick={()=>{setArchive(false);setChannel('social');reset();}}>Rede UEM</button>
     <button aria-pressed={channel==='messages'} onClick={()=>{setArchive(false);setChannel('messages');reset();}}>Mensagens</button>
     <button onClick={()=>props.onNavigate('dashboard')}>Decisões da organização ↗</button>
   </nav>
   {channel==='social'&&news?.social&&<section className="panel fan-pulse">
     <div><h2>Expectativa da torcida</h2><strong>{news.social.progress?fanExpectations[news.social.expectation]:'Aguardando o registro da temporada'}</strong><p>{news.social.progress}</p></div>
     <label>Publicações novas por dia da carreira<select disabled={changingLimit} value={news.social.limit} onChange={async event=>{
       const limit=Number(event.target.value);
       setChangingLimit(true);setError('');
       try{await saveSocialLimit(props.career.id,limit);setSocialRefresh(value=>value+1);}
       catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
       finally{setChangingLimit(false);}
     }}>
       <option value={0}>Pausar novas publicações</option>{[1,2,3].map(value=><option key={value} value={value}>Até {value}</option>)}
     </select></label>
   </section>}
   {channel==='messages'&&<NewsInbox key={props.career.id+':'+props.career.day} {...props} onRecorded={()=>setSocialRefresh(value=>value+1)}/>}
   <div className="news-tools">
   {channel==='public'&&!archive&&<DailyActivity key={props.career.id} career={props.career} onRead={setSelected} onFixture={props.onFixture}/>}
   {channel==='public'&&!archive&&<RivalryArchive key={props.career.id+':'+props.career.day} careerId={props.career.id} onFixture={props.onFixture}/>}
   {channel==='public'&&!archive&&props.dynamicWorld&&<WorldPopularity world={props.dynamicWorld} country={props.career.country}/>}
   </div>
   <div className="news-topics" aria-label="Categorias de notícias"><button aria-pressed={!category&&!organizationId&&!scope} onClick={()=>{setCategory('');setOrganizationId('');setScope(false);setPage(0);}}>Todas</button>
     {available?.organizations.includes('career')&&<button aria-pressed={organizationId==='career'} onClick={()=>{setOrganizationId(organizationId==='career'?'':'career');setScope(false);setPage(0);}}>Minha organização</button>}
     {available?.categories.map(name=><button key={name} aria-pressed={category===name} onClick={()=>{setCategory(category===name?'':name);setPage(0);}}>{categoryName(name)}</button>)}
     {available?.organizations.some(id=>id!=='career')&&channel==='public'&&<button aria-pressed={scope} onClick={()=>{setScope(!scope);setOrganizationId('');setPage(0);}}>Mundo competitivo</button>}
   </div>
   <div className="news-filters"><label>Pesquisar<input type="search" placeholder="Buscar título e conteúdo…" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
     {channel==='public'&&<label>Tipo de publicação<select value={kind} onChange={e=>{setKind(e.target.value as NewsKind|'');setPage(0);}}><option value="">Todos os tipos</option>{Object.entries(newsKinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
     <label>Modalidade<select aria-label="Filtrar notícias por modalidade" value={mode} onChange={e=>{setMode(e.target.value);setPage(0);}}><option value="">Todas as modalidades</option>{[...new Set([...(available?.modes??[]),...(mode?[mode]:[])])].map(value=><option key={value} value={value}>{modalityLabel(value)}</option>)}</select></label>
     <label>Organização<select aria-label="Filtrar notícias por organização" value={organizationId} onChange={e=>{setOrganizationId(e.target.value);setScope(false);setPage(0);}}><option value="">Todas as organizações</option>{[...new Set([...(available?.organizations??[]),...(organizationId?[organizationId]:[])])].map(id=><option key={id} value={id}>{id==='career'?props.career.name:props.catalog?.organizations.find(org=>org.id===id)?.name??id}</option>)}</select></label>
     <label>Ordenar por<select aria-label="Ordenação das notícias" value={order} onChange={e=>{setOrder(e.target.value);setPage(0);}}><option value="recent">Mais recentes</option><option value="relevance">Relevância</option></select></label>
     {hasFilters&&<div className="active-news-filters"><span>Filtros ativos</span><strong>{[category&&categoryName(category),mode&&modalityLabel(mode),organizationId&&(organizationId==='career'?props.career.name:props.catalog?.organizations.find(org=>org.id===organizationId)?.name??organizationId),scope&&'Mundo competitivo',kind&&newsKinds[kind],query].filter(Boolean).join(' · ')}</strong><button onClick={reset}>Limpar filtros</button></div>}
   </div>
   {loading&&<p role="status">Carregando acontecimentos…</p>}{error&&<p role="alert">{error}</p>}
   {!loading&&!error&&news&&<div aria-live="polite">
     {!news.items.length?<section className="news-empty"><span>UEM / NEWS</span><h2>{hasFilters?'Nenhuma notícia encontrada':archive?'Nenhuma temporada arquivada':channel==='messages'?'Nenhum informe interno':channel==='social'?'Ainda não há publicações na Rede UEM':'A próxima história ainda vai acontecer'}</h2><p>{hasFilters?'Experimente outros termos ou remova os filtros.':archive?'Ao fim da temporada, consulte aqui as campanhas registradas.':channel==='messages'?'Comunicados da equipe ficam aqui. As decisões aparecem na caixa de entrada.':channel==='social'&&news.social?.limit===0?'Novas publicações estão pausadas.':'As publicações aparecem quando há acontecimentos registrados na simulação.'}</p>{hasFilters&&<button onClick={reset}>Limpar filtros</button>}</section>:<>
       {!!featured.length&&<section className="news-front" aria-label="Destaques"><NewsCard {...props} item={featured[0]} variant="hero" onRead={setSelected}/>{featured.length>1&&<div className="news-secondary">{featured.slice(1).map(item=><NewsCard {...props} key={item.id} item={item} variant="secondary" onRead={setSelected}/>)}</div>}</section>}
       <section className="news-latest"><div className="news-section-heading"><h2>{channel==='social'?'Publicações da Rede UEM':channel==='messages'?'Informes da organização':archive?'Arquivo de temporadas':hasFilters?'Resultados da busca':'Últimas notícias'}</h2><span>{news.total} {news.total===1?'publicação':'publicações'}</span></div>
         {channel==='messages'?groupInboxMessages(rest).map(group=>group.label&&group.items.length>1?
           <details key={group.items[0].id} className="news-message-group"><summary>{group.label} · {group.items.length} informes</summary>
             {group.items.map(item=><NewsCard {...props} key={item.id} item={item} onRead={setSelected}/>)}
           </details>:<NewsCard {...props} key={group.items[0].id} item={group.items[0]} onRead={setSelected}/>):
           rest.map(item=><NewsCard {...props} key={item.id} item={item} onRead={setSelected}/>)}
         {!rest.length&&!!featured.length&&<p className="muted">Você está em dia. Todas as notícias disponíveis estão nos destaques.</p>}
       </section>
       {news.total>20&&<footer className="news-pagination"><button disabled={page===0} onClick={()=>setPage(page-1)}>← Anterior</button><span>Página {page+1} de {Math.ceil(news.total/20)}</span><button disabled={(page+1)*20>=news.total} onClick={()=>setPage(page+1)}>Próxima →</button></footer>}
     </>}
   </div>}
   <NewsReader {...props} item={selected} onClose={()=>setSelected(null)} onRead={setSelected}/>
 </div>;
}
