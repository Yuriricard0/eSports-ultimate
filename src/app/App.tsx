import {CareerFoundation,PhilosophyChoices} from './CareerFoundation';
import {defaultPhilosophy,philosophyFor,type Philosophy} from '../game-core/philosophy';
import {AdvanceProgress} from './AdvanceSummary';
import {advanceLimit,runAdvance,type AdvanceReport,type Progress} from '../game-core/smart-advance';
import {advancePlan} from '../persistence/repository';
import {MetaHub} from './MetaHub';
import {CareerBar,CareerShortcuts} from './CareerBar';
import {PlayerProfilePanel} from './PlayerProfilePanel';
import {extendCatalog,type DynamicWorld} from '../game-core/dynamic-world';
import {getDynamicWorld} from '../persistence/repository';
import {startingEntry} from '../game-core/entry';
import {defaultCompetitionConfig,regionalLeague} from '../game-core/competitions';
import {gameVersion} from '../version';
import {RecoveryPoints} from './RecoveryPoints';
import {NewsPageView} from './News';
import {Finances} from './Finances';
import {Competitions} from './Competitions';
import {EquipmentStore} from './EquipmentShop';
import {UniformEditor} from './UniformEditor';
import {LegacyPage} from './LegacyPage';
import {TrophyRoom} from './TrophyRoom';
import {ArchivedPlayback,MatchArchive} from './MatchArchive';
import type {ArchiveRow} from '../game-core/match-archive';
import './match-room.css';
import {Matches} from './Matches';
import {Academy} from './Academy';
import {CareerTimeline} from './CareerTimeline';
import {countries,countryRegions} from '../game-core/countries';
import {CareerCalendar} from './CareerCalendar';
import {formatCareerDay,type CalendarResult} from '../game-core/calendar';
import {nextAnniversary} from '../game-core/calendar';
import {RelatedView} from './RelatedView';
import type {CareerLinks,Related} from './TeamCompetitions';
import {listLoans} from '../persistence/repository';
import './multigaming.css';
import {WorldDirectory} from './WorldDirectory';
import type {WorldCatalog} from '../game-core/world';
import {CareerDashboard} from './CareerDashboard';
import {Emblem,IdentityEditor} from './IdentityEditor';
import {EmblemDownload} from './EmblemDownload';
import {defaultIdentity,type Identity} from '../game-core/identity';
import {GameSettings} from './GameSettings';
import {useMemo,useEffect,useRef,useState} from 'react';
import {budgets,difficulties,difficultyLabel,type Career} from '../game-core/career';
import type {SearchHit} from '../game-core/career-search';
import {GlobalSearch} from './GlobalSearch';
import {CareerDiagnostics} from './CareerDiagnostics';
import {competitionLabel,modalityLabel,modalityOptions} from '../game-core/modalities';
import {observeSaveStatus,type SaveStatus} from '../game-core/save-status';
import {initialize,listCareers,createCareer,exportCareers,exportCareer,listContracts,finishOffer,removeCareer,advanceDays,importCareers,exportGodotSource,saveIdentity,renameSave,listImportedPlayers,listWorldPlayers,setStarter} from '../persistence/repository';
import {Players,money} from './Players';
import type {Contract,Player} from '../game-core/recruitment';
const steps=['Organização','Modalidade','Identidade','Dificuldade','Filosofia','Confirmação'];
const finalStep=steps.length-1;
function entryName(catalog:WorldCatalog|null,mode:string,leagueId?:string){
 if(!leagueId)return '';
 return mode==='FPS'?competitionLabel(defaultCompetitionConfig.cs_regional.name):catalog?.leagues.find(league=>league.id===leagueId)?.name??'';
}
export function App(){
 const activeCareerId=useRef<string|null>(null);
 const [saveStatus,setSaveStatus]=useState<SaveStatus>();
 useEffect(()=>observeSaveStatus(setSaveStatus),[]);
 const [newsOrganization,setNewsOrganization]=useState('');
 const [newsCompetition,setNewsCompetition]=useState({id:'',season:0});
 const [openRankedScouting,setOpenRankedScouting]=useState(false);
 const [newsDestination,setNewsDestination]=useState('');
 const [newsSearchArticle,setNewsSearchArticle]=useState<SearchHit['article']>();
 const dealId=(target:string)=>/^market:(offer|incoming|renew):/.test(target)?target.slice(7):undefined;
 const navigateNews=(target:string)=>{
   setNewsSearchArticle(undefined);
   setNewsDestination(target);
   if(target==='friendly'){openRoom();return;}
   if(target.startsWith('sponsor:')){setScreen('finances');return;}
   if(target==='news:messages'){setScreen('news');return;}
   if(target.startsWith('roster:renew:')){setScreen('roster');return;}
   if(dealId(target)){setScreen('market');return;}
   if(target==='market:negotiations'||target==='market:pending'){setScreen('market');return;}
   if(target==='academy:staff'||target.startsWith('academy:tryout:')){setScreen('academy');return;}
   setOpenRankedScouting(target==='ranked:scouting');
   if(target==='ranked:scouting'){setScreen('ranked');return;}
   if(target.startsWith('organization:')){setNewsOrganization(target.slice(13));setScreen('organizations');return;}
   if(target.startsWith('trip:')){setScreen('calendar');return;}
   if(/^competition(?:-table|-agenda|-rules|-entry)?:/.test(target)){const [,season,...id]=target.split(':');setNewsCompetition({id:id.join(':'),season:Number(season)});setScreen('competitions');return;}
   setNewsOrganization('');setNewsCompetition({id:'',season:0});setScreen(target);
 };
 const [newsPlayer,setNewsPlayer]=useState<number|null>(null);
 const openNewsPlayer=(id:number)=>setNewsPlayer(id);
 const openArticle=(article:NonNullable<SearchHit['article']>)=>{
   setNewsSearchArticle(article);setNewsDestination('article:'+article.id);setScreen('news');
 };
 const openSearchHit=(hit:SearchHit)=>{
   if(hit.article)openArticle(hit.article);
   else if(hit.target.startsWith('player:'))openNewsPlayer(Number(hit.id));
   else navigateNews(hit.target);
 };
 const [related,setRelated]=useState<Related[]>([]);
 const [assignments,setAssignments]=useState<CareerLinks['loans']>([]);
 const [roomOrigin,setRoomOrigin]=useState('');
 const openRelated=(target:Related)=>setRelated(current=>{
   const index=current.findIndex(view=>view.kind===target.kind&&view.id===target.id&&
     (target.kind!=='club'||view.kind==='club'&&view.team===target.team&&view.mode===target.mode)&&
     (target.kind!=='edition'||view.kind==='edition'&&view.season===target.season));
   return index<0?[...current,target]:current.slice(0,index+1);
 });
 const followNews=(target:string,mode?:string)=>{
   if(target.startsWith('organization:'))return openRelated({kind:'club',id:target.slice(13),mode});
   if(target.startsWith('competition:')){
     const [,season,...id]=target.split(':');
     return openRelated({kind:'edition',id:id.join(':'),season:Number(season)});
   }
   navigateNews(target);
 };
 const [competitionFixture,setCompetitionFixture]=useState('');
 const [archiveRow,setArchiveRow]=useState<Pick<ArchiveRow,'kind'|'id'|'label'>|null>(null);
 const [scrimDebut,setScrimDebut]=useState(false);
 const openRoom=(fixture='',record:Pick<ArchiveRow,'kind'|'id'|'label'>|null=null,firstWatch=false)=>{
   setRoomOrigin(screen);
   setNewsPlayer(null);
   setCompetitionFixture(fixture);setArchiveRow(record);setScrimDebut(firstWatch);setScreen('broadcast');
 };
 const openCompetitionFixture=(id:string)=>openRoom(id);
 const roomRef=useRef<HTMLElement>(null);

 const [renameDraft,setRenameDraft]=useState<{id:string;name:string}|null>(null);
 const [draftIdentity,setDraftIdentity]=useState<Identity>(defaultIdentity);
 const [importing,setImporting]=useState(false);
 const [saveNotice,setSaveNotice]=useState('');
 const [lastId,setLastId]=useState(()=>localStorage.getItem('uem:last-career')??'');
 const [advancing,setAdvancing]=useState(false);
 const [calendarReport,setCalendarReport]=useState<{id:string;report:CalendarResult|AdvanceReport}|null>(null);
 const [progress,setProgress]=useState<Progress|null>(null);
 const advancingRef=useRef(false),cancelAdvance=useRef(false);
 const [anniversary,setAnniversary]=useState<{id:string;day:number;age:number}|null>(null);
 const [pendingDeletion,setPendingDeletion]=useState<Career|null>(null);
 const [deleting,setDeleting]=useState(false);
 const [catalogPlayers,setPlayers]=useState<Player[]>([]);
 const [world,setWorld]=useState<{id:string;rows:Player[]|null}|null>(null);
 const [imported,setImported]=useState<{id:string;rows:Player[]}|null>(null);
 const [contractState,setContractState]=useState<{careerId:string;rows:Contract[]}|null>(null);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[screen,setScreen]=useState('menu'),[saves,setSaves]=useState<Career[]>([]),[career,setCareer]=useState<Career|null>(null),[step,setStep]=useState(0),[baseCatalog,setCatalog]=useState<WorldCatalog|null>(null);
 const [dynamic,setDynamic]=useState<{id:string;world:DynamicWorld}|null>(null);
 useEffect(()=>{
   if(screen!=='calendar'&&screen!=='broadcast')setCalendarReport(null);
   if(screen!=='broadcast'&&screen!==roomOrigin)setRelated(old=>old.length?[]:old);
 },[screen,roomOrigin]);
 const activeWorld=dynamic&&dynamic.id===career?.id?dynamic.world:undefined;
 const catalog=useMemo(()=>baseCatalog&&activeWorld?extendCatalog(baseCatalog,activeWorld.clubs):baseCatalog,[baseCatalog,activeWorld]);
 useEffect(()=>{
   if(screen!=='broadcast')return;
   const room=roomRef.current?.closest('.screen-broadcast');
   roomRef.current?.focus();globalThis.window?.scrollTo(0,0);
   return ()=>{if(room&&globalThis.document?.fullscreenElement===room)void document.exitFullscreen().catch(()=>{});};
 },[screen]);
 const worldReady=!career||world?.id===career.id;
 const worldPlayers=career&&world?.id===career.id?world.rows??catalogPlayers:career?[]:catalogPlayers;
 const players=imported&&imported.id===career?.id?[...imported.rows,...worldPlayers]:worldPlayers;
 const links:CareerLinks|undefined=catalog&&career?{catalog,loans:assignments,open:openRelated}:undefined;
 const hasLoans=worldPlayers.some(p=>p.onLoan);
 useEffect(()=>{
   let active=true;
   setAssignments([]);
   if(career&&hasLoans)void listLoans(career.id).then(rows=>{if(active)setAssignments(rows);}).catch(()=>{});
   return ()=>{active=false;};
 },[career,hasLoans]);
 const consulted=newsPlayer===null?undefined:players.find(p=>p.id===newsPlayer);
 const contracts=contractState && contractState.careerId===career?.id ? contractState.rows : [];
 const [form,setForm]=useState({name:'',code:'',country:'BR',mode:'MOBA',difficulty:'Normal',color:'#ef123b',symbol:'animals_wolf'});
 const [philosophy,setPhilosophy]=useState<Philosophy>(defaultPhilosophy);
 const creating=useRef(false);
 const beginWizard=()=>{setPhilosophy(defaultPhilosophy);setStep(0);setScreen('wizard');};
 let entryPreview='';
 if(screen==='wizard'&&step===finalStep&&catalog){
   try{
     const entry=startingEntry(catalog,form.country,form.mode);
     entryPreview=entryName(catalog,form.mode,entry.leagueId);
   }catch{entryPreview='';}
 }
 useEffect(()=>{initialize().then(listCareers).then(rows=>{setSaves(rows);setReady(true);}).catch(e=>setError(e.message));fetch('/data/real_teams_2026.json').then(r=>{if(!r.ok)throw Error('Falha ao carregar catálogo');return r.json();}).then(setCatalog).catch(e=>setError(e.message));},[]);
 useEffect(()=>{fetch('/data/players-v1.json').then(response=>{if(!response.ok)throw Error('Catálogo de jogadores indisponível.');return response.json();}).then(setPlayers).catch(error=>setError(error.message));},[]);
 useEffect(()=>{let active=true;if(career)listContracts(career.id).then(rows=>{if(active)setContractState({careerId:career.id,rows});}).catch(error=>{if(active)setError(error.message);});return()=>{active=false;};},[career?.id]);
 useEffect(()=>{let active=true;if(career?.hasGodotSource)listImportedPlayers(career.id).then(rows=>{if(active)setImported({id:career.id,rows});}).catch(error=>{if(active)setError(String(error));});return()=>{active=false;};},[career?.id]);
 useEffect(()=>{let active=true;if(career)listWorldPlayers(career.id).then(rows=>{if(active)setWorld({id:career.id,rows});}).catch(error=>{if(active)setError(String(error));});return()=>{active=false;};},[career?.id]);
 useEffect(()=>{let active=true;if(career)getDynamicWorld(career.id).then(world=>{if(active)setDynamic({id:career.id,world});}).catch(error=>{if(active)setError(String(error));});return()=>{active=false;};},[career?.id]);
 const currentIdentity=(candidate:Career)=>candidate.identity??{...defaultIdentity,primary:candidate.color,symbol:candidate.symbol};
 const openCareer=(candidate:Career,fresh=false)=>{
   cancelAdvance.current=true;setCalendarReport(null);
   setNewsSearchArticle(undefined);
   activeCareerId.current=candidate.id;
   setNewsPlayer(null);
   setCompetitionFixture('');
   setRelated([]);setRoomOrigin('');
   setCareer(candidate);
   setAnniversary(null);
   setScreen(fresh?'foundation':'dashboard');
   localStorage.setItem('uem:last-career',candidate.id);
   setLastId(candidate.id);
 };
 const editIdentity=()=>{
   if(!career)return;
   setDraftIdentity(currentIdentity(career));
   setScreen('identity');
 };
 const commitIdentity=async()=>{
   if(!career)return;
   setBusy(true);
   setError('');
   try{
     const updated=await saveIdentity(career.id,draftIdentity);
     if(activeCareerId.current===updated.id){setCareer(updated);setScreen('dashboard');}
     setSaves(await listCareers());
   }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{setBusy(false);}
 };
 const restore=async(file:File,kind:'web'|'godot')=>{
   setImporting(true);
   setError('');
   setSaveNotice('');
   try{
     setSaves(await importCareers(file,kind));
     setSaveNotice(kind==='godot'?'Organização importada. O save original está disponível para baixar.':'Backup restaurado como novas carreiras.');
   }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{setImporting(false);}
 };
 const refreshRoster=async(updated:Career)=>{
   const [rows,players,legacy]=await Promise.all([listContracts(updated.id),listWorldPlayers(updated.id),listImportedPlayers(updated.id)]);
   if(activeCareerId.current===updated.id){
     setCareer(updated);setContractState({careerId:updated.id,rows});setWorld({id:updated.id,rows:players});setImported({id:updated.id,rows:legacy});
   }
   setSaves(await listCareers());
 };
 const sign=async(negotiationId:string)=>{if(career)await refreshRoster(await finishOffer(career.id,negotiationId));};
 const changeStarter=async(playerId:number)=>{
   if(!career)return;
   await setStarter(career.id,playerId);
   const rows=await listContracts(career.id);
   if(activeCareerId.current===career.id)setContractState({careerId:career.id,rows});
 };
 const advance=async(days:number|'next')=>{
   if(!career||advancingRef.current)return;
   advancingRef.current=true;cancelAdvance.current=false;
   setAdvancing(true);setCalendarReport(null);setError('');
   const limit=days==='next'?advanceLimit:days;
   const active=()=>activeCareerId.current===career.id;
   let saved=career;
   let partial:AdvanceReport|undefined;
   try{
     if(days!==1)setProgress({from:career.day,day:career.day,limit});
     const {career:updated,report}=days===1?await advanceDays(career.id,career.day,1):
       await runAdvance(career,limit,advanceDays,advancePlan,()=>cancelAdvance.current||!active(),setProgress,
         (current,summary)=>{saved=current;partial=summary;});
     saved=updated;
     const birthday=nextAnniversary(updated.foundedDay,career.day+1);
     if(active()&&birthday&&birthday.day<=updated.day)setAnniversary({id:updated.id,...birthday});
     await refreshRoster(updated);
     if(active()){
       if(days!==1)setScreen('calendar');
       setCalendarReport({id:updated.id,report});
     }
   }catch(error){
     if(active()){
       const message=error instanceof Error?error.message:String(error);
       if(saved.day>career.day){
         setCareer(saved);
         try{await refreshRoster(saved);}catch{/* Keep the last committed date visible. */}
         if(active()){
           setScreen('calendar');
           if(partial)setCalendarReport({id:saved.id,report:partial});
           setError(message+' Último dia salvo em '+formatCareerDay(saved.day)+'.');
         }
       }else setError(message);
     }
   }finally{advancingRef.current=false;setAdvancing(false);setProgress(null);}
 };
 const update=(key:string,value:string)=>setForm({...form,[key]:value});
 const start=async()=>{
   if(creating.current)return;
   creating.current=true;
   setBusy(true);setError('');
   try{
     const saved=await createCareer({...form,identity:draftIdentity,philosophy});
     setSaves(previous=>[saved,...previous]);
     openCareer(saved,true);
   }catch(e){setError(String(e));}
   finally{creating.current=false;setBusy(false);}
 };

 const download=(bytes:Uint8Array,name:string,type='application/vnd.sqlite3')=>{
   const url=URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>],{type}));
   const link=document.createElement('a');
   link.href=url;
   link.download=name;
   link.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const backup=async()=>{try{download(await exportCareers(),'uem-web-backup.sqlite');}catch(error){setError(String(error));}};
 const sourceBackup=async(id:string)=>{try{download(await exportGodotSource(id),'carreira-original-godot.sqlite');}catch(error){setError(String(error));}};
 const careerPage=!!career&&!['menu','wizard','editor'].includes(screen);
 const openSection=(target:string)=>{
   if(target==='matches')setCompetitionFixture('');
   if(target==='players')setNewsPlayer(null);
   navigateNews(target);
 };
 const emblem=(c:Career)=><Emblem identity={currentIdentity(c)} code={c.code}/>;
 if(screen==='foundation'&&career)return <CareerFoundation career={career} emblem={emblem(career)}
   competition={entryName(catalog,career.mode,career.entry?.leagueId)} onContinue={()=>setScreen('dashboard')}/>;
 return <div className={screen==='menu'?'opening':screen==='wizard'?'application career-stage':'application career-hub'}>
 {progress&&career&&<AdvanceProgress progress={progress} stop={()=>{cancelAdvance.current=true;}}/>}
 {!careerPage&&saveStatus&&<div className="save-status" role="status">{saveStatus}</div>}
 {career&&anniversary?.id===career.id&&!['menu','wizard','saves','settings','credits','editor','broadcast'].includes(screen)&&
   <div className="career-anniversary" role="status">{emblem(career)} Feliz aniversário, {career.name}! {anniversary.age} {anniversary.age===1?'ano de fundação':'anos de fundação'}.
     <button aria-label="Fechar aviso de aniversário" onClick={()=>setAnniversary(null)}>×</button>
   </div>}
 {careerPage&&career&&screen!=='dashboard'&&screen!=='broadcast'&&<div className="command workspace-head">
   <CareerBar active={screen} navigate={openSection}><GlobalSearch key={career.id} career={career} players={worldReady?players:[]} catalog={catalog} onSelect={openSearchHit}/><time>{formatCareerDay(career.day)}</time><button className="primary" disabled={advancing||busy} onClick={()=>advance(1)}>{advancing?'Avançando…':'Avançar dia →'}</button></CareerBar>
   <div className="workspace-identity">{emblem(career)}<div className="workspace-club"><strong>{career.name}</strong><small>{countries[career.country]} · {modalityLabel(career.mode)}</small></div><dl><div><dt>Dia da carreira</dt><dd>{career.day}</dd></div><div><dt>Caixa disponível</dt><dd>{money(career.balance)}</dd></div></dl></div>
   <CareerShortcuts active={newsDestination.split(':')[0]===screen?newsDestination:screen} navigate={openSection}/>
 </div>}
 {careerPage&&career&&screen!=='broadcast'&&screen!=='dashboard'&&<div className="workspace-status"><span>Save · {career.lastGameVersion??'Versão não registrada'}</span>{saveStatus&&<span role="status">{saveStatus}</span>}</div>}
 {!careerPage&&<header className="public-masthead" inert={screen==='wizard'&&busy}><button className="brand" onClick={()=>setScreen('menu')}>ULTIMATE <span>ESPORTS MANAGER</span></button>
   <nav aria-label="Menu do jogo">{[['menu','Início'],['saves','Carreiras salvas'],['settings','Configurações'],['credits','Créditos']].map(([id,label])=><button key={id} aria-current={screen===id?'page':undefined} onClick={()=>setScreen(id)}>{label}</button>)}
   {career&&<button onClick={()=>setScreen('dashboard')}>Voltar à carreira</button>}</nav></header>}
 {error&&<div className="error" role="alert">{error}<button onClick={()=>setError('')} aria-label="Fechar aviso">×</button></div>}
 {screen==='menu'?<main className="menu"><div className="eyebrow">CONSTRUA SUA ORGANIZAÇÃO. ESCREVA SUA HISTÓRIA.</div><h1>ULTIMATE<br/><span>ESPORTS</span><br/>MANAGER</h1><p>Do primeiro elenco ao cenário mundial.</p><div className="menu-actions"><button className="primary" disabled={!ready} onClick={beginWizard}>Nova carreira <span>↗</span></button><button disabled={!ready||!saves.length} onClick={()=>{openCareer(saves.find(save=>save.id===lastId)??saves[0]);}}>Continuar <span>→</span></button><button disabled={!ready} onClick={()=>setScreen('saves')}>Carreiras salvas <span>{saves.length}</span></button><button onClick={()=>setScreen('organizations')}>Explorar organizações <span>556</span></button><button onClick={()=>setScreen('editor')}>Editor de escudo</button></div><small>WEB · {gameVersion}<br/>{ready?'Saves locais em SQLite':'Preparando armazenamento seguro…'}</small></main>:
 screen==='wizard'?<main className="wizard"><h1>Nova carreira</h1><nav className="steps">{steps.map((s,i)=><span key={s} className={i===step?'active':''} aria-current={i===step?'step':undefined}><b>{i+1}</b>{s}</span>)}</nav><section className="panel"><h2>{step===finalStep?'Resumo da sua organização':step===4?'Filosofia de gestão':steps[step]}</h2>
 {step===0&&<div className="fields"><label>Nome da organização<input maxLength={60} value={form.name} onChange={e=>update('name',e.target.value)} placeholder="Como sua organização será conhecida?"/></label><label>Sigla · até 3 letras<input maxLength={3} value={form.code} onChange={e=>update('code',e.target.value.replace(/[^a-z]/gi,'').toUpperCase().slice(0,3))} placeholder="UEM"/></label><label>País<select value={form.country} onChange={e=>update('country',e.target.value)}>{Object.entries(countries).map(([id,n])=><option value={id} key={id}>{n}</option>)}</select></label><label>Região<input readOnly value={countryRegions[form.country]??''}/></label></div>}

 {step===1&&<div className="choices modality-choices">{modalityOptions.map(({value:mode,label})=><button key={mode} aria-pressed={form.mode===mode} className={form.mode===mode?'selected':''} onClick={()=>update('mode',mode)}>
   <img src={'/assets/backgrounds/'+mode.toLowerCase()+'-final.png'} alt=""/>
   <div className="modality-title"><strong>{label}</strong><span>{mode==='MOBA'?'Estratégia e controle de mapa':'Mira e execução tática'}</span></div>
   <p>{mode==='MOBA'?'Top · Jungle · Mid · ADC · Support':'Entry · Support · AWPer · IGL · Lurker'}</p>
   <span className="modality-action">{form.mode===mode?'Selecionado ✓':'Escolher '+label}</span>
 </button>)}</div>}
 {step===2&&<IdentityEditor value={draftIdentity} onChange={setDraftIdentity} code={form.code}/>}
 {step===3&&<><p className="muted">A dificuldade define o caixa inicial. As regras das partidas são iguais em todos os níveis.</p><div className="choices">{Object.entries(difficulties).map(([d,option])=><button key={d} aria-pressed={form.difficulty===d} className={form.difficulty===d?'selected':''} onClick={()=>update('difficulty',d)}><h3>{option.label}</h3><strong>{money(option.balance)} de caixa inicial</strong><p>{option.description}</p></button>)}</div></>}
 {step===4&&<PhilosophyChoices value={philosophy} onChange={setPhilosophy}/>}
 {step===finalStep&&<div className="founding-review">
   <div className="review-club"><Emblem identity={draftIdentity} code={form.code}/>
     <strong>{form.name.trim()} · {form.code}</strong><span>{countries[form.country]} · {countryRegions[form.country]}</span>
     <small>Fundação em {formatCareerDay(1)}</small>
   </div>
   <div className="review-data">
     <dl>
       <div><dt>Modalidade inicial</dt><dd>{modalityLabel(form.mode)}</dd></div>
       <div><dt>Filosofia de gestão</dt><dd>{philosophyFor(philosophy).name}</dd></div>
       <div><dt>Dificuldade</dt><dd>{difficultyLabel(form.difficulty)}</dd></div>
       <div><dt>Caixa inicial</dt><dd>{money(budgets[form.difficulty])}</dd></div>
     </dl>
     {entryPreview?<><strong>Competição inicial · {entryPreview}</strong>
       <p>{form.mode==='FPS'?'Circuito aberto. Os resultados oficiais definem o ranking. As oito equipes elegíveis mais bem colocadas recebem vaga no Major da temporada seguinte.':'Divisão de desenvolvimento. O título dá acesso à '+defaultCompetitionConfig[regionalLeague(form.country)].name+' na temporada seguinte.'}</p></>:<p role="status">Competição inicial indisponível para esta seleção.</p>}
     <p>Sua organização começa sem elenco. {philosophyFor(philosophy).advice}</p>
     <nav className="summary-edits" aria-label="Revisar escolhas">{steps.slice(0,finalStep).map((label,index)=><button disabled={busy} key={label} onClick={()=>setStep(index)}>Editar {label.toLowerCase()}</button>)}</nav>
   </div>
 </div>}
 </section><footer><button disabled={busy} onClick={()=>step?setStep(step-1):setScreen('menu')}>← Voltar</button><button className="primary" disabled={!ready||busy||(step===finalStep&&!entryPreview)||(step===0&&(!form.name.trim()||!form.code.trim()))} onClick={()=>step===finalStep?start():setStep(step+1)}>{busy?'Salvando…':step===finalStep?'Criar carreira':'Próximo →'}</button></footer></main>:


 screen==='editor'?<main className="content"><h1>Editor de escudo</h1><IdentityEditor value={draftIdentity} onChange={setDraftIdentity} code={form.code}/><footer><button onClick={beginWizard}>Usar em nova carreira</button></footer></main>:
 screen==='settings'?<GameSettings/>:
 screen==='credits'?<main className="content"><h1>Créditos</h1><p>Ultimate eSports Manager · Projeto original em Godot, edição web em React.</p><p>Tipografia Barlow. Os escudos reais pertencem às respectivas organizações.</p><a href="/assets/fonts/OFL.txt">Licença da fonte</a></main>:
 screen==='saves'?<main className="content saves-page">
   <h1>Carreiras salvas</h1>{saveNotice&&<p role="status">{saveNotice}</p>}
   {renameDraft&&<form className="panel" aria-label="Renomear save" onSubmit={async event=>{
     event.preventDefault();
     setBusy(true);
     setError('');
     try{setSaves(await renameSave(renameDraft.id,renameDraft.name));setRenameDraft(null);}
     catch(reason){setError(String(reason));}
     finally{setBusy(false);}
   }}>
     <label>Nome do save<input autoFocus maxLength={60} placeholder="Nome da organização" value={renameDraft.name}
       onChange={event=>setRenameDraft({...renameDraft,name:event.target.value})}/></label>
     <button type="button" disabled={busy} onClick={()=>setRenameDraft(null)}>Cancelar</button>
     <button className="primary" disabled={busy}>Salvar nome</button>
   </form>}
   {pendingDeletion&&<section className="panel delete-confirm" aria-label="Confirmar exclusão">
     <h2>Excluir {pendingDeletion.name}?</h2>
     <p>Esta carreira, seus contratos e registros financeiros serão removidos deste navegador.</p>
     <button autoFocus disabled={deleting} onClick={()=>setPendingDeletion(null)}>Cancelar</button>
     <button className="primary" disabled={deleting} onClick={async()=>{
       setDeleting(true);
       try{
         setSaves(await removeCareer(pendingDeletion.id));
         if(activeCareerId.current===pendingDeletion.id)activeCareerId.current=null;
         setCareer(current=>current?.id===pendingDeletion.id?null:current);
         setPendingDeletion(null);
       }catch(error){setError(error instanceof Error?error.message:String(error));}
       finally{setDeleting(false);}
     }}>{deleting?'Excluindo…':'Confirmar exclusão'}</button>
   </section>}
   {!saves.length&&<p>Nenhuma carreira criada ainda.</p>}
   {saves.map(c=><article className="save-card" key={c.id}>
     <button className="save-row" aria-label={'Abrir carreira '+c.name} onClick={()=>{setPendingDeletion(null);openCareer(c);}}>
       {emblem(c)}<div><h2>{c.saveName||c.name}</h2><p>{c.saveName?c.name+' · ':''}{modalityLabel(c.mode)} · {difficultyLabel(c.difficulty)} · Dia {c.day}</p><small>{c.lastGameVersion?'Última gravação · '+c.lastGameVersion:'Versão não registrada'}</small></div><strong>{money(c.balance)} →</strong>
     </button>
     <button disabled={busy||deleting} aria-label={'Renomear save '+c.name} onClick={()=>{setPendingDeletion(null);setRenameDraft({id:c.id,name:c.saveName||c.name});}}>Renomear</button>
     <button className="delete-save" aria-label={'Excluir carreira '+c.name} disabled={deleting} onClick={()=>{setRenameDraft(null);setPendingDeletion(c);}}>Excluir</button>
     {Boolean(c.hasGodotSource)&&<button onClick={()=>void sourceBackup(c.id)}>Baixar original Godot</button>}
     <button disabled={importing} onClick={async()=>{
       try{download(await exportCareer(c.id),'uem-carreira.sqlite');}catch(reason){setError(String(reason));}
     }}>Exportar esta carreira</button>
   </article>)}

   <section className="panel backup-actions">
     <h2>Cópias de segurança</h2>
     {ready&&<RecoveryPoints careers={saves} onRestore={setSaves} download={download}/>}
     <button disabled={!saves.length||importing} onClick={backup}>Exportar banco inteiro</button>
     <label>Restaurar backup web<input type="file" accept=".sqlite,.sqlite3,.db,.bak,.gz" disabled={importing||!ready} onChange={event=>{
       const file=event.target.files?.[0];event.target.value='';if(file)void restore(file,'web');
     }}/></label>
     <label>Importar organização do Godot<input type="file" accept=".sqlite,.db,.bak" disabled={importing||!ready} onChange={event=>{
       const file=event.target.files?.[0];event.target.value='';if(file)void restore(file,'godot');
     }}/></label>
     <p className="muted">A importação do Godot traz o clube, seus atletas, contratos ativos e histórico dos atletas importados. O mundo rival continua usando o catálogo web. O original fica disponível para baixar.</p>
     {importing&&<p role="status">Validando e importando…</p>}
   </section>
 </main>:
 <div className={'layout command-layout career-workspace screen-'+screen}><a className="workspace-skip" href="#career-content">Ir para o conteúdo</a>
 {!career&&<nav className="guest-directory" aria-label="Exploração do mundo"><button onClick={()=>setScreen('organizations')}>Organizações</button><button onClick={()=>setScreen('leagues')}>Ligas e circuitos</button></nav>}
<main ref={roomRef} id="career-content" tabIndex={-1} className="content">{screen==='broadcast'&&<header className="theater-bar"><strong>UEM <small>Central de transmissão</small></strong><div>{globalThis.document?.fullscreenEnabled&&<button onClick={()=>{const op=document.fullscreenElement?document.exitFullscreen():roomRef.current?.closest('.screen-broadcast')?.requestFullscreen();op?.catch(()=>setError('O navegador não permitiu alternar a tela cheia.'));}}>Tela cheia</button>}{roomOrigin&&roomOrigin!=='dashboard'&&roomOrigin!=='broadcast'&&<button onClick={()=>setScreen(roomOrigin)}>← {roomOrigin==='calendar'?'Voltar à agenda':roomOrigin==='competitions'?'Voltar à competição':'Voltar'}</button>}<button onClick={()=>setScreen('matches')}>Histórico</button><button onClick={()=>setScreen('dashboard')}>Voltar à carreira →</button></div></header>}{career&&screen==='calendar'&&<button onClick={()=>navigateNews('timeline')}>Linha do tempo →</button>}{career&&screen==='roster'&&<button onClick={()=>{setNewsPlayer(null);navigateNews('players');}}>Consultar jogadores →</button>}{screen==='organizations'||screen==='leagues'?catalog?<WorldDirectory links={links} key={(career?.id??'guest')+screen+newsOrganization} catalog={catalog} players={players} view={screen} initialOrganizationId={newsOrganization} onNavigate={setScreen} career={career} contracts={contracts}/>:<p>Catálogo indisponível.</p>:career&&['roster','players','ranked','market'].includes(screen)?!worldReady?<p role="status">Carregando jogadores da carreira…</p>:<Players links={links} key={career.id+screen+String(openRankedScouting)+newsDestination} initialRenewalId={newsDestination.startsWith('roster:renew:')?Number(newsDestination.slice(13)):undefined} focusDeal={dealId(newsDestination)} initialNegotiations={newsDestination==='market:negotiations'||newsDestination==='market:pending'} pendingOffers={newsDestination==='market:pending'} onTryout={id=>navigateNews('academy:tryout:'+id)} initialScouting={openRankedScouting} initialPlayerId={null} career={career} players={players} contracts={contracts} organizations={Object.fromEntries((catalog?.organizations??[]).map(org=>[org.id,org.name]))} view={screen} onFinish={sign} onStarter={changeStarter} onUpdated={refreshRoster}/>:career&&screen==='news'?!worldReady?<p role="status">Carregando acontecimentos…</p>:<NewsPageView key={career.id+newsDestination} dynamicWorld={activeWorld} initialMessages={newsDestination==='news:messages'} initialArticle={newsSearchArticle} career={career} players={players} contracts={contracts} catalog={catalog} onPlayer={openNewsPlayer} onFixture={openCompetitionFixture} onNavigate={followNews}/>:career&&screen==='uniforms'?<UniformEditor key={career.id} career={career} onUpdated={refreshRoster}/>:career&&screen==='shop'?<EquipmentStore key={career.id} career={career} players={players} onUpdated={refreshRoster}/>:career&&screen==='meta'?<MetaHub key={career.id} career={career} players={players} contracts={contracts} onUpdated={refreshRoster}/>:career&&screen==='finances'?<Finances key={career.id+newsDestination} sponsorId={newsDestination.startsWith('sponsor:')?newsDestination.slice(8):undefined} career={career} players={players} onUpdated={refreshRoster} onCalendar={()=>setScreen('calendar')}/>:career&&screen==='legacy'?<LegacyPage key={career.id} career={career} emblem={emblem(career)} players={players} open={openRelated} fixture={openCompetitionFixture} back={()=>setScreen('dashboard')}/>:career&&screen==='trophies'?<TrophyRoom key={career.id} career={career} onPlayer={openNewsPlayer} onOpenPortal={()=>navigateNews('competitions')} onOpenEdition={(id,season)=>navigateNews('competition:'+season+':'+id)} onOpenFixture={openCompetitionFixture}/>:career&&screen==='competitions'?!worldReady?<p role="status">Carregando participantes…</p>:<Competitions key={career.id+newsCompetition.id} career={career} onNavigate={navigateNews} onPlayer={openNewsPlayer} initialEditionId={newsCompetition.id} initialSeason={newsCompetition.season} destination={newsDestination.split(':')[0]} onSeasonStarted={async()=>{const world=await getDynamicWorld(career.id);if(activeCareerId.current===career.id)setDynamic({id:career.id,world});if(world.clubs.length)await refreshRoster(career);}} onOpenFixture={openCompetitionFixture} onOpenOrganization={(id,team,mode)=>openRelated({kind:'club',id,team,mode})}/>:career&&screen==='matches'?<MatchArchive key={career.id} careerId={career.id} onOpen={row=>row.kind==='official'?openCompetitionFixture(row.id):openRoom('',row)} onFriendly={()=>openRoom()}/>:career&&screen==='broadcast'&&archiveRow?<ArchivedPlayback key={archiveRow.kind+archiveRow.id} careerId={career.id} row={archiveRow} firstWatch={scrimDebut} onPlayer={openNewsPlayer} onRoster={()=>setScreen('roster')} onTraining={()=>setScreen('training')}/>:career&&screen==='broadcast'?!worldReady||!catalog?<p role="status">Carregando elencos…</p>:<Matches key={career.id+competitionFixture} fixtureId={competitionFixture||undefined} onTraining={()=>setScreen('training')} onPlayer={openNewsPlayer} onCompetitions={()=>setScreen('competitions')} career={career} players={players} contracts={contracts} catalog={catalog} onUpdated={refreshRoster} onRoster={()=>setScreen('roster')}/>:career&&(screen==='academy'||screen==='training')?!worldReady?<p role="status">Carregando jogadores da carreira…</p>:<Academy links={links} key={career.id+screen+newsDestination} onScrim={(mode,day)=>openRoom('',{kind:'scrim',id:mode+':'+day,label:'Scrim'},true)} initialCandidate={newsDestination.startsWith('academy:tryout:')?Number(newsDestination.split(':')[2]):undefined} initialTab={newsDestination.startsWith('academy:tryout:')?'scouting':newsDestination==='academy:staff'?'athletes':undefined} career={career} players={players} contracts={contracts} view={screen} onUpdated={refreshRoster} onMarket={()=>setScreen('market')} onScouting={()=>navigateNews('ranked:scouting')} organizations={Object.fromEntries((catalog?.organizations??[]).map(org=>[org.id,org.name]))}/>:career&&screen==='timeline'?<CareerTimeline key={career.id} career={career} players={players} contracts={contracts}/>:career&&screen==='calendar'?<CareerCalendar key={career.id} initialTrip={newsDestination.startsWith('trip:')?newsDestination.slice(5):undefined} onArticle={openArticle} dismiss={()=>setCalendarReport(null)} onOperationsUpdate={refreshRoster} navigate={followNews} onTraining={()=>setScreen('training')} career={career} players={players} contracts={contracts} onRoster={()=>setScreen('roster')} advance={advance} busy={advancing} report={calendarReport?.id===career.id?calendarReport.report:undefined} onMatches={()=>openRoom()} onCompetitions={()=>setScreen('competitions')} onOpenFixture={openCompetitionFixture}/>:career&&screen==='diagnostics'?<CareerDiagnostics key={career.id} careerId={career.id} download={download}/>:career&&screen==='identity'?<><h1>Identidade da organização</h1><EmblemDownload identity={currentIdentity(career)} code={career.code}/><IdentityEditor value={draftIdentity} code={career.code} onChange={setDraftIdentity}/><footer><button disabled={busy} onClick={()=>setScreen('dashboard')}>Cancelar</button><button className="primary" disabled={busy} onClick={commitIdentity}>Salvar identidade</button></footer></>:career&&<CareerDashboard followNews={followNews} saveStatus={saveStatus} key={career.id} search={<GlobalSearch career={career} players={worldReady?players:[]} catalog={catalog} onSelect={openSearchHit}/>} editIdentity={editIdentity} catalog={catalog} onNewsPlayer={openNewsPlayer} onNewsFixture={openCompetitionFixture} career={career} country={countries[career.country]??career.country} players={players} contracts={contracts} emblem={emblem(career)} leagueName={catalog?.leagues.find(league=>league.id===career.entry?.leagueId)?.name} navigate={screen=>{if(screen==='matches')setCompetitionFixture('');if(screen==='players')setNewsPlayer(null);navigateNews(screen);}} advance={()=>advance(1)} advanceNext={()=>advance('next')} busy={advancing}/>}</main></div>}
 {consulted&&career&&<PlayerProfilePanel links={links} key={consulted.id} player={consulted} players={players} career={career} contracts={contracts} organizations={Object.fromEntries((catalog?.organizations??[]).map(org=>[org.id,org.name]))} onClose={()=>setNewsPlayer(null)}/>}
 {links&&career&&screen!=='broadcast'&&related.map((item,index)=><RelatedView key={index+':'+item.kind+':'+item.id} links={links} career={career} players={players} contracts={contracts} item={item} update={refreshRoster} fixture={openCompetitionFixture} close={()=>setRelated(stack=>stack.slice(0,index))}/>)}
 {screen!=='menu'&&screen!=='dashboard'&&<footer className="game-version-footer">{gameVersion}</footer>}
 </div>;
}
