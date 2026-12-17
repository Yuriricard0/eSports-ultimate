import {tripEstimates} from '../game-core/operations';
import {competitionPath} from '../game-core/competition-path';
import {competitionCalendar} from '../game-core/career-agenda';
import {competitionLabel,modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import {optionalEventConflicts,optionalEventDays,standings,type CompetitionConfig,type Season,type StageRules} from '../game-core/competitions';
import {formatCareerDay} from '../game-core/calendar';
import {enrollCompetition,getTrainingAgenda,listCompetitions,saveCompetitionConfig,startCompetitionSeason,type CompetitionState,type TrainingAgendaItem} from '../persistence/repository';
import {money} from './Players';
import {CompetitionEdition,EventMark,eventStatus} from './CompetitionEdition';
import {useViewPreference} from './view-preferences';

const sections=['Todas','Em andamento','Em breve','Minha organização','Internacionais','Favoritas','Resultados'] as const;
function focusEntry(node:HTMLElement|null){node?.scrollIntoView({block:'center'});}

export function Competitions({embedded=false,career,onOpenFixture,onOpenOrganization,onSeasonStarted,onNavigate,onPlayer,initialEditionId='',initialSeason=0,destination}:{embedded?:boolean;destination?:string;career:Career;onNavigate?:(screen:'calendar'|'roster'|'finances'|'training')=>void;onPlayer?:(id:number)=>void;onOpenFixture:(id:string)=>void;onOpenOrganization?:(id:string,team:string,mode:string)=>void;onSeasonStarted?:()=>Promise<void>;initialEditionId?:string;initialSeason?:number}){
 const [state,setState]=useState<CompetitionState|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const entryId=destination==='competition-entry'?initialEditionId:'';
 const [initialTab,setInitialTab]=useState<'Regulamento'|'Agenda'|'Tabela'|undefined>(
   destination==='competition-rules'?'Regulamento':destination==='competition-table'?'Tabela':destination==='competition-agenda'?'Agenda':undefined);
 const [review,setReview]=useState(entryId);
 const prefix=career.id+(embedded?':consult:'+initialEditionId+':':':competitions:');
 const [year,setYear]=useViewPreference(prefix+'season',initialSeason);
 const [selected,setEdition]=useViewPreference(prefix+'edition',entryId?'':initialEditionId);
 const [section,setSection]=useViewPreference<typeof sections[number]>(prefix+'section','Todas');
 const [mode,setMode]=useViewPreference(prefix+'mode',''),[region,setRegion]=useViewPreference(prefix+'region','');
 const favoriteKey=career.id+':competitions:favorites';
 const [favorites,setFavorites]=useState<string[]>(()=>{
   try{const stored:unknown=JSON.parse(localStorage.getItem(favoriteKey)??'[]');return Array.isArray(stored)?stored.filter((item):item is string=>typeof item==='string'):[];}
   catch{return [];}
 });
 const [training,setTraining]=useState<TrainingAgendaItem[]|null>(null);
 const [awardPage,setAwardPage]=useState(0);
 const awardPageSize=20;
 const awardPages=Math.max(1,Math.ceil((state?.awards.length??0)/awardPageSize));
 const activeAwardPage=Math.min(awardPage,awardPages-1);
 useEffect(()=>{
   if(initialEditionId){
     setEdition(entryId?'':initialEditionId);
     if(initialSeason)setYear(initialSeason);
   }
 },[initialEditionId,initialSeason,entryId]);
 useEffect(()=>{let active=true;listCompetitions(career.id).then(data=>{if(active)setState(data);}).catch(reason=>{if(active)setError(String(reason));});return()=>{active=false;};},[career]);
 useEffect(()=>{
   if(!state?.seasons[0]?.editions.some(e=>e.entryWindow))return;
   let active=true;
   void getTrainingAgenda(career.id).then(rows=>{if(active)setTraining(rows);}).catch(()=>{if(active)setTraining(null);});
   return()=>{active=false;};
 },[career,state]);
 const season=state?.seasons.find(s=>s.number===year)??state?.seasons[0];
 const detailSeason=state?.seasons.find(item=>(!embedded||selected!==initialEditionId||item.number===initialSeason)&&item.editions.some(event=>event.id===selected));
 const edition=detailSeason?.editions.find(event=>event.id===selected);
 const latest=state?.seasons[0],finished=!latest||latest.editions.every(e=>e.champion);
 const toggleFavorite=(key:string)=>{
   const next=favorites.includes(key)?favorites.filter(item=>item!==key):[...favorites,key];
   setFavorites(next);try{localStorage.setItem(favoriteKey,JSON.stringify(next));}catch{}
 };
 const regions=[...new Set(state?.seasons.flatMap(item=>item.editions.map(event=>event.region))??[])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const visible=(season?.editions??[]).filter(event=>(!mode||event.mode===mode)&&(!region||event.region===region)&&(
   section==='Todas'||section==='Minha organização'&&event.participants.some(team=>team.id==='career')||
   section==='Internacionais'&&event.prestige!=='Regional'||section==='Favoritas'&&favorites.includes(event.key)||
   section==='Resultados'&&eventStatus(event,career.day)==='Concluída'||section===eventStatus(event,career.day)
 )).sort((a,b)=>a.startDay-b.startDay||a.name.localeCompare(b.name,'pt-BR'));
 const perform=async(action:()=>Promise<unknown>)=>{
   if(busy)return;setBusy(true);setError('');setNotice('');
   try{await action();setState(await listCompetitions(career.id));}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
 };
 if(embedded&&!edition)return <p role="status">{error||(!state?'Consultando competição…':'Edição indisponível nesta carreira.')}</p>;
 if(state&&edition&&detailSeason)return <CompetitionEdition key={edition.id} edition={edition} season={detailSeason} seasons={state.seasons} preferenceKey={prefix} onPlayer={onPlayer} initialTab={initialTab}
   day={career.day} back={embedded?undefined:()=>{setEdition('');setInitialTab(undefined);}} openEdition={event=>{setInitialTab(undefined);setEdition(event.id);}} openFixture={onOpenFixture} openOrganization={onOpenOrganization}
   favorite={favorites.includes(edition.key)} toggleFavorite={()=>toggleFavorite(edition.key)}/>;
 return <>
   <header className="event-hero event-portal-hero"><div><span className="event-kicker">{formatCareerDay(career.day)}</span><h1>Portal de Competições</h1>
     <p>{season?'Temporada '+season.year+' · '+season.editions.length+' competições':'Ligas regionais e circuitos internacionais'}</p></div></header>
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {!state&&!error&&<p role="status">Carregando temporadas…</p>}
   {state&&<>
     <section className="panel">
       <div className="players-heading"><h2>{latest?'Temporadas':'Começar a competir'}</h2>
         <button className="primary" disabled={busy||!finished} onClick={()=>void perform(async()=>{
           const next=await startCompetitionSeason(career.id);setYear(next.number);setEdition('');setNotice('Temporada '+next.year+' criada. Os jogos aparecem na Agenda.');
           await onSeasonStarted?.();
         })}>{latest?'Iniciar próxima temporada':'Iniciar temporada'}</button></div>
       {!latest&&<p>A temporada pode começar agora. Sua organização precisa de cinco titulares elegíveis para estrear.</p>}
       {latest&&!finished&&<p>A temporada atual deve terminar antes da próxima edição.</p>}
       {!!state.seasons.length&&<div className="world-filters"><label>Temporada<select value={season?.number} onChange={e=>{setYear(Number(e.target.value));setEdition('');}}>
         {state.seasons.map(s=><option key={s.number} value={s.number}>{s.year} · Temporada {s.number}</option>)}
       </select></label>
       <label>Modalidade<select value={mode} onChange={e=>setMode(e.target.value)}><option value="">Todas</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>
       <label>Região<select value={region} onChange={e=>setRegion(e.target.value)}><option value="">Todas</option>{regions.map(item=><option key={item}>{item}</option>)}</select></label>
       </div>}
     </section>
     {latest&&<CareerPath career={career} season={latest} open={(id,tab)=>{setInitialTab(tab);setEdition(id);}}/>}
     {latest&&<details className="panel"><summary>Planejar a próxima temporada</summary>
       <SeasonOutlook career={career} season={latest} navigate={onNavigate}/>
     </details>}
     {state.rankings&&<details className="panel"><summary>Rankings competitivos e desempenho internacional</summary>
       <RankingPanel rankings={state.rankings} mode={career.mode}/>
     </details>}
     {season&&<section className="event-directory" aria-label="Campeonatos da temporada">
       <nav className="event-tabs" aria-label="Filtros de competições">{sections.map(item=>
         <button key={item} aria-pressed={section===item} onClick={()=>setSection(item)}>{item}</button>)}</nav>
       <div className="event-cards">{visible.map(event=><article key={event.id} className="event-card">
         <button className="event-card-main" onClick={()=>setEdition(event.id)}><EventMark event={event}/>
           <span><small>{modalityLabel(event.mode)} · {event.prestige} · {event.region}</small><strong>{competitionLabel(event.name)}</strong>
             <small>{eventStatus(event,career.day)} · {formatCareerDay(event.startDay)}</small>
             {event.leagueFormat&&<small>{event.leagueFormat.splits===2?'Turno e returno':'Turno único'} · {event.leagueFormat.regularSeries.map(n=>'MD'+n).join(' / ')} · {event.participants.length} equipes</small>}
             {event.entryWindow&&<small>{event.participants.some(team=>team.id==='career')?'Inscrição confirmada':'Opcional · prazo '+formatCareerDay(event.entryWindow.closes)}</small>}
             {event.champion&&<small>Campeã · {event.participants.find(team=>team.id===event.champion)?.name??event.champion}</small>}
           </span></button>
         <button className="event-card-star" aria-label={'Favoritar '+competitionLabel(event.name)} aria-pressed={favorites.includes(event.key)} onClick={()=>toggleFavorite(event.key)}>
           {favorites.includes(event.key)?'★':'☆'}
         </button>
       </article>)}</div>
       {!visible.length&&<p className="panel">Nenhuma competição para os filtros selecionados.</p>}
     </section>}
     <details className="panel"><summary>Configurar próximas edições</summary>
       <CompetitionSettings key={career.id} initial={state.config} busy={busy} save={config=>perform(async()=>{await saveCompetitionConfig(career.id,config);setNotice('Configuração salva para as próximas edições.');})}/>
     </details>
   </>}
   {season&&<>
     {season.editions.some(e=>e.entryWindow)&&<section className="panel">
       <h2>Inscrições em torneios opcionais</h2>
       <div className="competition-cards">{season.editions.flatMap(event=>{
         const window=event.entryWindow;if(!window)return [];
         const conflicts=optionalEventConflicts(season,event);
         const trainingConflicts=training?.filter(row=>row.mode===event.mode&&optionalEventDays(event).includes(row.day))??[];
         const trips=tripEstimates(career,event,event.startDay);
         const enrolled=event.participants.some(team=>team.id==='career');
         const open=career.day>=window.opens&&career.day<=window.closes;
         return [<article key={event.id} className="panel" ref={entryId===event.id?focusEntry:undefined}>
           <h3>{competitionLabel(event.name)}</h3>
           <p>{event.prestige} · {money(event.prize)} para o campeão</p>
           <p>Torneio de {formatCareerDay(event.startDay)} a {formatCareerDay(event.endDay)}.</p>
           <p>Inscrições de {formatCareerDay(window.opens)} a {formatCareerDay(window.closes)}.</p>
           <p>{window.requirement}</p>
           {event.qualifierTarget&&<p>O campeão conquista vaga em {competitionLabel(season.editions.find(edition=>edition.key===event.qualifierTarget)?.name??'')}.</p>}
           <p>{enrolled?'Inscrição confirmada.':!window.eligible?'Organização inelegível nesta temporada.':career.day<window.opens?'Inscrições em breve.':open?'Inscrições abertas.':'Inscrições encerradas.'}</p>
           {!!conflicts.length&&<p>Conflito com {conflicts.map(item=>item.name).join(', ')}.</p>}
           {!!trainingConflicts.length&&<p>Treinamento marcado em {trainingConflicts.map(item=>formatCareerDay(item.day)).join(', ')}.</p>}
           {!enrolled&&<p className="muted">A inscrição adiciona até três séries ao calendário. Se vencer, a equipe joga novamente sete dias depois.</p>}
           {!enrolled&&open&&window.eligible&&season===latest&&review!==event.id&&<button disabled={busy} onClick={()=>setReview(event.id)}>Revisar inscrição</button>}
           {!enrolled&&open&&window.eligible&&season===latest&&review===event.id&&<div className="entry-review">
             <h4>Confirmar participação em {competitionLabel(event.name)}</h4>
             <p>Quartas e semifinal em MD3 · Final em MD{event.finalBestOf}. Datas possíveis: {optionalEventDays(event).map(formatCareerDay).join(' · ')}.</p>
             <p>Sem taxa de inscrição. {trips.length?'Viagem para a estreia em '+trips[0].destination+' · saldo atual '+money(career.balance):'Sem viagem prevista para esta competição.'}</p>
             {!!trips.length&&<ul>{trips.map(trip=><li key={trip.standard}>{trip.standard} · {money(trip.total)} · +{trip.fatigue} de fadiga · {trip.departure<career.day?'prazo de saída encerrado':'saída em '+formatCareerDay(trip.departure)}{trip.total>career.balance?' · acima do saldo':''}</li>)}</ul>}
             {!!trips.length&&<p>Valores por viagem. Consulte a disponibilidade no calendário após a inscrição.</p>}
             {!training&&<p>Agenda de treinos indisponível. Os horários serão conferidos na confirmação.</p>}
             {training&&!conflicts.length&&!trainingConflicts.length&&<p>Sem conflito competitivo ou treino registrado para esta equipe nas três datas.</p>}
             <button disabled={busy} onClick={()=>setReview('')}>Cancelar</button> <button className="primary" disabled={busy||!!conflicts.length||!!trainingConflicts.length} onClick={()=>void perform(async()=>{
             await enrollCompetition(career.id,event.id);setReview('');setNotice('Inscrição confirmada. O primeiro confronto aparece no calendário.');
           })}>Confirmar inscrição</button></div>}
         </article>];
       })}</div>
     </section>}
     {season.fpsRanking&&<section className="panel"><h2>Ranking de acesso ao Major</h2>
       <p>{season.fpsRanking.length?'Classificação por resultados da temporada anterior. O Major tem oito vagas.':'O ranking começa após os primeiros resultados oficiais. Sua organização estreia no circuito regional.'}</p>
       {!!season.fpsRanking.length&&<ol>{season.fpsRanking.slice(0,8).map(row=><li key={row.organization}>{row.organization==='career'?career.name:state?.seasons.flatMap(s=>s.editions).flatMap(e=>e.participants).find(p=>p.organization===row.organization)?.name??row.organization} · {row.points} pts</li>)}</ol>}
       {season.fpsRanking.length>0&&<p>{season.editions.some(e=>e.key==='cs_major'&&e.participants.some(p=>p.id==='career'))?'Sua organização conquistou uma vaga no Major.':'Sua organização ficou fora das vagas do Major nesta temporada.'}</p>}
     </section>}
     {!!season.notices.length&&<section className="panel"><h2>Edições indisponíveis</h2>{season.notices.map(message=><p key={message}>{message}</p>)}</section>}
   </>}
   {state&&<section className="panel"><h2>Histórico de títulos</h2>
     {!state.awards.length&&<p>Nenhum campeonato concluído.</p>}
     {!!state.awards.length&&<div className="player-table"><table><thead><tr><th>Temporada</th><th>Campeonato</th><th>Campeão</th><th>Prestígio</th><th>Premiação</th></tr></thead><tbody>{state.awards.slice(activeAwardPage*awardPageSize,(activeAwardPage+1)*awardPageSize).map(award=>{
       const old=state.seasons.find(s=>s.number===award.season),competition=old?.editions.find(e=>e.id===award.competition_id);
       return <tr key={award.season+award.competition_id} className={award.team_id==='career'?'own-team':''}><td>{old?.year??award.season}</td><td>{competition?<button onClick={()=>setEdition(competition.id)}>{competitionLabel(award.name)}</button>:competitionLabel(award.name)}</td><td>{competition?.participants.find(p=>p.id===award.team_id)?.name??award.team_id}</td><td>{award.prestige}</td><td>{money(award.prize)}</td></tr>;
     })}</tbody></table></div>}
     {awardPages>1&&<footer aria-label="Páginas do histórico de títulos">
       <button disabled={activeAwardPage===0} onClick={()=>setAwardPage(activeAwardPage-1)}>Anterior</button>
       <span>{activeAwardPage+1} de {awardPages}</span>
       <button disabled={activeAwardPage===awardPages-1} onClick={()=>setAwardPage(activeAwardPage+1)}>Próxima</button>
     </footer>}
   </section>}
 </>;
}

function RankingPanel({rankings,mode}:{rankings:NonNullable<CompetitionState['rankings']>;mode:string}){
 const [scope,setScope]=useState<'regional'|'world'>('regional');
 const board=rankings[scope],own=board.rows.find(row=>row.organization==='career');
 const rows=board.rows.slice(0,10);
 if(own&&own.position>10)rows.push(own);
 const variation=(position:number,previous:number|null)=>{
   if(!board.reference)return 'Sem referência';
   if(previous===null)return 'Nova entrada';
   const gain=previous-position;
   return gain===0?'Estável':gain>0?'↑ '+gain:'↓ '+Math.abs(gain);
 };
 return <section className="panel">
   <h2>Ranking competitivo · {modalityLabel(mode)}</h2>
   <p className="muted">Pontos por colocação em campeonatos concluídos, com peso pelo nível e tamanho do torneio e redução com o tempo.</p>
   <p className="muted">De {formatCareerDay(rankings.period.from)} a {formatCareerDay(rankings.period.to)} · O peso cai pela metade a cada {rankings.period.halfLife} dias. Empates seguem o identificador da organização.</p>
   <p>{board.reference?'Comparação com a abertura de '+formatCareerDay(board.reference.day)+'.':'Sem classificação anterior registrada para comparação.'}</p>
   <label>Abrangência<select value={scope} onChange={e=>setScope(e.target.value==='world'?'world':'regional')}>
     <option value="regional">Regional · {rankings.region}</option><option value="world">Mundial</option>
   </select></label>
   {rows.length?<div className="player-table"><table><thead><tr><th>Pos.</th><th>Organização</th><th>Pontos</th><th>Posição anterior</th><th>Variação</th></tr></thead>
     <tbody>{rows.map(row=><tr key={row.organization} className={row.organization==='career'?'own-team':''}>
       <td>{row.position}</td><th scope="row">{row.team}</th><td>{row.points}</td><td>{row.previous??'—'}</td><td>{variation(row.position,row.previous)}</td>
     </tr>)}</tbody></table></div>:<p>O ranking começa após os primeiros campeonatos concluídos.</p>}
   {own&&<details><summary>Resultados que mais contribuíram para sua posição</summary>
     <ul>{own.results.map(result=><li key={result.id}>{competitionLabel(result.name)} · {result.place}º lugar · {result.points} pts · {formatCareerDay(result.day)}</li>)}</ul>
   </details>}
   {!!board.history.length&&<details><summary>Sua evolução por temporada</summary>
     <ul>{board.history.map(row=><li key={row.season}>{row.year} · {row.position===null?'Sem posição':row.position+'º lugar · '+row.points+' pts'}</li>)}</ul>
   </details>}
   <details><summary>Prestígio regional por resultados internacionais</summary>
     <p>Conta o melhor resultado de cada região por edição internacional. O total ponderado é dividido por {rankings.period.prestigeDivisor} e limitado a 100.</p>
     <ol>{rankings.prestige.map(region=><li key={region.id}><strong>{region.name}</strong> · {region.value}/100
       {region.results.length?<ul>{region.results.map(result=><li key={result.id}>{competitionLabel(result.name)} · {formatCareerDay(result.day)} · {result.team}, {result.place}º · {(result.weighted/rankings.period.prestigeDivisor).toLocaleString('pt-BR',{maximumFractionDigits:2})} pts</li>)}</ul>:<small> · Sem participação registrada no período</small>}
       {region.history.length>1&&<small> · {region.history.map(row=>row.year+' '+row.value).join(' → ')}</small>}</li>)}</ol>
   </details>
 </section>;
}

export function CareerPath({career,season,open}:{career:Career;season:Season;open:(id:string,tab?:'Regulamento'|'Agenda')=>void}){
 const {home,stages}=competitionPath(season,career);
 const finalPlace=home?.finalOrder.indexOf('career')??-1;
 const regularPlace=home?.format==='league'?standings(home).findIndex(row=>row.team==='career'):-1;
 return <section className="panel competition-path">
   <small className="event-kicker">{modalityLabel(career.mode)} · {season.year}</small>
   <h2>Caminho para a elite</h2>
   <p>{home?<><strong>{competitionLabel(home.name)}</strong> · {home.region}
     {finalPlace>=0?' · '+(finalPlace+1)+'º lugar na classificação final':regularPlace>=0&&home.fixtures.some(game=>game.phase==='regular'&&game.result)?' · '+(regularPlace+1)+'º na fase regular':''}</>:'Sua organização está fora da competição regional nesta edição.'}</p>
   <ol>{stages.map(stage=><li key={stage.name} data-entered={stage.status==='Vaga confirmada'}>
     <small>{stage.status}</small><h3>{stage.edition?<button className="path-title" onClick={()=>open(stage.edition!.id)}>{competitionLabel(stage.edition.name)} ↗</button>:stage.name}</h3>
     <p>{stage.requirement}</p>{stage.edition&&<div>
       <button onClick={()=>open(stage.edition!.id,'Regulamento')}>Regulamento</button>
       <button onClick={()=>open(stage.edition!.id,'Agenda')}>Agenda</button>
     </div>}
   </li>)}</ol>
 </section>;
}

function SeasonOutlook({career,season,navigate}:{career:Career;season:Season;navigate?: (screen:'roster'|'finances'|'training')=>void}){
 const forecasts=competitionCalendar(career,season).filter(row=>row.id.endsWith(':projected'));
 return <><p>Janelas estimadas a partir da edição de {season.year}. A lista de participantes será definida pelo regulamento na próxima temporada.</p>
   <ul className="event-history">{forecasts.map(row=>{
     const event=season.editions.find(item=>row.id===item.id+':projected')!;
     return <li key={row.id}><strong>{competitionLabel(event.name)}</strong> · {formatCareerDay(row.day).slice(3)} (estimado)
       <small className="forecast-condition">{event.entryWindow?.requirement??event.qualification??(event.qualifierSource?'Classificação na etapa anterior ou convite.':event.format==='league'?'Vaga conforme divisão e elegibilidade.':'Vagas conforme o regulamento da nova edição.')}</small></li>;
   })}</ul>
   {navigate&&<footer><button onClick={()=>navigate('roster')}>Planejar elenco</button><button onClick={()=>navigate('finances')}>Consultar orçamento</button><button onClick={()=>navigate('training')}>Planejar treinos</button></footer>}
 </>;
}

function CompetitionSettings({initial,busy,save}:{initial:CompetitionConfig;busy:boolean;save:(config:CompetitionConfig)=>Promise<void>}){
 const [config,setConfig]=useState(initial),[key,setKey]=useState(Object.keys(initial)[0]);
 const selected=config[key];if(!selected)return null;
 const change=(field:string,value:string|number)=>setConfig(current=>({...current,[key]:{...current[key],[field]:value}}));
 const stage=selected.stageRules;
 const stageField=<K extends keyof StageRules>(field:K,label:string,options:[StageRules[K],string][])=>stage&&<label>{label}
   <select value={stage[field]} onChange={e=>{
     const value=options.find(([value])=>String(value)===e.target.value)?.[0];
     if(value!==undefined)setConfig(current=>({...current,[key]:{...current[key],stageRules:{...stage,[field]:value}}}));
   }}>{options.map(([value,name])=><option key={String(value)} value={value}>{name}</option>)}</select>
 </label>;
 const series:[[1,'MD1'],[3,'MD3'],[5,'MD5']]=[[1,'MD1'],[3,'MD3'],[5,'MD5']];
 return <form onSubmit={e=>{e.preventDefault();void save(config);}}>
   <div className="world-filters"><label>Competição<select value={key} onChange={e=>setKey(e.target.value)}>{Object.entries(config).map(([id,value])=><option value={id} key={id}>{competitionLabel(value.name)}</option>)}</select></label>
     <label>Nome<input required maxLength={80} value={competitionLabel(selected.name)} onChange={e=>change('name',e.target.value)}/></label>
     <label>Premiação ($)<input type="number" required min={0} max={1000000} step=".01" value={selected.prize/100} onChange={e=>change('prize',Math.round(Number(e.target.value)*100))}/></label>
     <label>Reputação do título<input type="number" required min={0} max={15} value={selected.reputationGain} onChange={e=>change('reputationGain',Number(e.target.value))}/></label>
     <label>Final<select value={selected.finalBestOf} disabled={!key.startsWith('cs_')&&!stage} onChange={e=>change('finalBestOf',Number(e.target.value))}><option value={3}>MD3</option><option value={5}>MD5</option></select></label>
   </div>
   {stage&&<div className="world-filters">
     {key!=='cs_major'&&stageField('opening','Série da primeira fase',series)}
     {stageField('upper','Séries da chave superior',series)}
     {stageField('lower','Séries da chave inferior',series)}
     {stageField('grandFinal','Grande final',[['reset','Reset se a chave inferior vencer'],['single','Série única']])}
     {stageField('seeding','Cabeças de chave',[['ranked','Classificação esportiva'],['draw','Sorteio']])}
     {key!=='cs_major'&&stageField('tieBreak','Desempate após saldo',[['head-to-head','Confronto direto'],['opponent-wins','Vitórias dos adversários']])}
     {key==='moba_world'&&stageField('groups','Número de grupos',[[2,'2 grupos'],[4,'4 grupos']])}
     {key==='moba_world'&&stageField('groupAdvance','Classificados por grupo',[[1,'1 por grupo'],[2,'2 por grupo']])}
     {key==='moba_world'&&stageField('regionalSlots','Vagas por região',[['fixed','Duas por liga'],['prestige','Por prestígio · mínimo 1 e máximo 3']])}
     {key==='cs_interregional'&&stageField('swissRounds','Rodadas suíças',[[3,'3 rodadas'],[4,'4 rodadas'],[5,'5 rodadas']])}
     {key==='cs_interregional'&&stageField('swissAdvance','Classificados no suíço',[[4,'4 equipes'],[8,'8 equipes']])}
   </div>}
   <button disabled={busy}>Salvar para próximas edições</button>
 </form>;
}
