import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import type {Player,Contract} from '../game-core/recruitment';
import type {MatchResult} from '../game-core/matches';
import {report,type Count,type MetaState} from '../game-core/meta-report';
import {versatilityPremium} from '../game-core/market';
import {adaptation,individualPool} from '../game-core/competitive-meta';
import {champions,arenas,extraMaps,type Rulebook} from '../game-core/patches';
import {formatCareerDay as date} from '../game-core/calendar';
import {modalityLabel} from '../game-core/modalities';
import {strategyNames,type TacticalMap} from '../game-core/match-tactics';
import {metaState,trainSpecialty} from '../persistence/repository';
import {roleNames,attributeLabels} from './player-labels';
import {ChampionArt,CircuitArt} from './MetaArt';
import './meta.css';

const planLabels:Record<string,string>={...strategyNames.FPS,...strategyNames.MOBA};
const display=(key:string)=>champions.find(c=>c.id===key)?.name??arenas.find(m=>m.id===key)?.name??planLabels[key]??key;
const percent=(wins:number,games:number)=>games?Math.round(100*wins/games)+'%':'—';
const signed=(n:number)=>n>0?'+'+n:n;
export function MapThumb({map}:{map:TacticalMap}){
 return extraMaps.some(m=>m.id===map.id)?<svg viewBox="0 0 640 400" aria-label={map.name}><CircuitArt map={map}/></svg>:
  <img src={import.meta.env.BASE_URL+'arenas/atlas/'+map.id+'.webp'} alt="" loading="lazy"/>;
}
export function AthleteMeta({player,rules,day}:{player:Player;rules:Rulebook;day:number}){
 const pool=individualPool(player,rules);
 return <section><h3>Especialidades · {rules.patch.version}</h3>
   <p>Adaptação {adaptation(player,rules.patch,day)}% · {pool.filter(p=>p.skill>=70).length} opções com domínio de 70 ou mais</p>
   <p>Valorização por versatilidade <strong>+{versatilityPremium(player)}%</strong> · Cada opção além da primeira com domínio 70 e ao menos 3 jogos oficiais acrescenta 2%, até 8%.</p>
   {pool.map(p=><div className="meta-skill" key={p.id}><b>{p.name}</b><meter min={0} max={100} value={p.skill}/><span>{p.skill} · {p.games} jogos ({p.official} oficiais) · {percent(p.wins,p.games)}</span></div>)}
 </section>;
}
function Ranking({title,rows,bans=false,rate=true,mapStats=false}:{title:string;rows:Map<string,Count>;bans?:boolean;rate?:boolean;mapStats?:boolean}){
 return <article className="panel"><h3>{title}</h3>
   {rows.size?<table><thead><tr><th>Nome</th><th>Usos</th>{rate&&<th>{mapStats?'Contra outras regiões':'Vitórias'}</th>}{bans&&<th>Vetos</th>}</tr></thead><tbody>
     {Array.from(rows).sort((a,b)=>b[1].uses-a[1].uses||b[1].bans-a[1].bans).map(([id,row])=><tr key={id}><td>{display(id)}</td><td>{row.uses}</td>{rate&&<td>{row.contested!==undefined?(row.contested?percent(row.wins,row.contested)+' ('+row.wins+'/'+row.contested+')':'—'):percent(row.wins,row.uses)}</td>}{bans&&<td>{row.bans}</td>}</tr>)}
   </tbody></table>:<p>Aguardando partidas oficiais.</p>}
 </article>;
}
export function MetaHub({career,players,contracts,onUpdated}:{career:Career;players:Player[];contracts:Contract[];onUpdated:(career:Career)=>Promise<void>}){
 const moba=career.mode==='MOBA';
 const [data,setData]=useState<MetaState>(),[season,setSeason]=useState<number>();
 const [tab,setTab]=useState(0),[region,setRegion]=useState(''),[version,setVersion]=useState('');
 const [search,setSearch]=useState(''),[balance,setBalance]=useState('');
 const [role,setRole]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
   let active=true;
   metaState(career.id,season).then(d=>{if(active){setData(d);setError('');}}).catch(e=>{if(active)setError(String(e));});
   return ()=>{active=false;};
 },[career.id,career.day,season]);
 if(!data)return error?<p role="alert">{error}</p>:<p role="status">Carregando cenário competitivo…</p>;
 const {rules,samples,releases}=data,{patch,catalog,maps}=rules,{economy}=patch;
 const roster=players.filter(p=>p.mode===career.mode&&!p.status&&contracts.some(c=>c.player_id===p.id));
 const fit=roster.reduce((sum,p)=>sum+adaptation(p,patch,career.day),0);
 const total=report(samples,region,version);
 const options=[...new Set(samples.flatMap(m=>m.teams.map(t=>t.region)))].sort();
 const changes=Object.entries(patch.boost).sort((a,b)=>b[1]-a[1]);
 const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const filtered=catalog.filter(c=>(!role||role===c.role)&&(!balance||Math.sign(patch.boost[c.id]??0)===Number(balance))&&
   normalized(c.name+' '+c.title+' '+c.style).includes(normalized(search.trim())));
 const train=async(player:Player,focus:string)=>{
   if(busy)return;
   setBusy(true);setError('');
   try{await onUpdated(await trainSpecialty(career.id,player.id,focus));}
   catch(e){setError(String(e));}finally{setBusy(false);}
 };
 return <div className="meta-hub">
   <section className="meta-hero">
     <div><small>{modalityLabel(career.mode)} / {patch.version} · {patch.kind}</small>
       <h1>Central do meta</h1>
       <p>Trimestre {patch.quarter+1} · {date(patch.start)} até {date(patch.next-1)} · próximo ciclo em {patch.next-career.day} dias</p>
       <progress value={career.day-patch.start+1} max={patch.next-patch.start} aria-label="Progresso do trimestre"/>
     </div>
     <div><small>Plano em destaque</small><strong>{display(patch.favored)}</strong><small>Adaptação do elenco</small><strong>{roster.length?Math.round(fit/roster.length)+'%':'Sem atletas'}</strong></div>
     {moba?<ChampionArt hero={catalog.find(c=>c.id===changes[0]?.[0])??catalog[0]}/>:<MapThumb map={maps[0]}/>}
   </section>
   <nav className="market-toolbar" aria-label="Central do meta">{['Tendências',moba?'Campeões':'Mapas e economia','Elenco e treino','Histórico de patches'].map((name,i)=>
     <button key={i} aria-pressed={tab===i} onClick={()=>setTab(i)}>{name}</button>)}</nav>
   {error&&<p role="alert">{error}</p>}
   {tab===0&&<>
     <div className="meta-grid">
       <article className="panel"><h3>Em vigor desde {date(patch.day)}</h3>
         {patch.notes.slice(0,4).map(n=><p key={n}>{n}</p>)}
         <button onClick={()=>setTab(3)}>Todas as mudanças →</button>
       </article>
       <article className="panel"><h3>Impacto no elenco</h3>
         {roster.length?roster.slice().sort((a,b)=>adaptation(a,patch,career.day)-adaptation(b,patch,career.day)).slice(0,5).map(p=>{
           const main=individualPool(p,rules)[0];
           return <p key={p.id}><b>{p.nickname}</b> · {adaptation(p,patch,career.day)}% adaptado · {main?.name} {moba?signed(patch.boost[main?.id]??0):main?.skill}</p>;
         }):<p>Contrate atletas para comparar as especialidades com o meta.</p>}
         <button onClick={()=>setTab(2)}>Ajustar prioridades →</button>
       </article>
     </div>
     <h2>Resultados oficiais</h2>
     <div className="world-filters">
       <label>Temporada<select value={data.number} onChange={e=>{setSeason(Number(e.target.value));setVersion('');setRegion('');}}>
         {data.seasons.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
       <label>Região<select value={region} onChange={e=>setRegion(e.target.value)}><option value="">Mundo</option>{options.map(r=><option key={r}>{r}</option>)}</select></label>
       <label>Versão da competição<select value={version} onChange={e=>setVersion(e.target.value)}><option value="">Todas</option>{Array.from(new Set(samples.map(m=>m.version))).map(v=><option key={v}>{v}</option>)}</select></label>
     </div>
     <p>{total.games} jogos registrados · {total.international} internacionais. Amistosos, treinos e partidas sem versão registrada ficam fora das estatísticas.</p>
     <div className="meta-grid">
       {moba?<Ranking title="Escolhas e bans" rows={total.heroes} bans/>:<Ranking title="Mapas e vetos por série" rows={total.maps} bans mapStats rate={!!region}/>}
       <div><Ranking title="Estratégias" rows={total.plans}/>{moba&&<Ranking title="Composições" rows={total.compositions}/>}</div>
     </div>
   </>}
   {tab===1&&(moba?<>
     <div className="market-toolbar"><button aria-pressed={!role} onClick={()=>setRole('')}>Todos ({catalog.length})</button>
       {Array.from(new Set(catalog.map(c=>c.role))).map(r=><button key={r} aria-pressed={role===r} onClick={()=>setRole(r)}>{roleNames[r]}</button>)}</div>
     <div className="world-filters">
       <label>Buscar campeão<input type="search" aria-label="Buscar campeão" placeholder="Nome, título ou estilo" value={search} onChange={e=>setSearch(e.target.value)}/></label>
       <label>Força no patch<select value={balance} onChange={e=>setBalance(e.target.value)}><option value="">Todos</option><option value="1">Bônus</option><option value="-1">Penalidade</option><option value="0">Neutros</option></select></label>
       <button onClick={()=>{setSearch('');setBalance('');setRole('');}}>Limpar filtros</button>
     </div>
     {!filtered.length&&<p role="status">Nenhum campeão encontrado com esses filtros.</p>}
     <p>O bônus de cada campeão vale apenas nesta versão. A equipe também considera domínio, sinergia e o adversário.</p>
     <div className="meta-catalog">{filtered.map(c=>{
       const bonus=patch.boost[c.id]??0;
       return <article key={c.id}><ChampionArt hero={c}/><div><small>{roleNames[c.role]} · {c.style}</small><h3>{c.name} <em data-change={Math.sign(bonus)}>{bonus?signed(bonus):'—'}</em></h3><small>{c.title}</small>
         <p>Força {c.power} · Defesa {c.guard}<br/>Controle {c.control} · Ritmo {c.tempo}</p></div></article>;
     })}</div>
   </>:<>
     <section className="panel"><h2>Economia dos rounds</h2>
       <p>Créditos virtuais por lado, separados do caixa da organização e da loja. O saldo volta a {economy.initial} na troca de lado.</p>
       <div className="meta-credits">{[['Pacote leve',economy.light],['Completo',economy.full],['Vitória',economy.win],['Derrota',economy.loss]].map(([name,n])=><div key={name}>{name}<strong>{n} cr</strong></div>)}</div>
     </section>
     <div className="meta-catalog">{arenas.map(a=><article key={a.id} className="meta-map"><MapThumb map={a}/><div><small>{maps.some(m=>m.id===a.id)?'Na rotação':'Fora da rotação'}</small><h3>{a.name}</h3>
       <p>{a.traits.map(k=>attributeLabels[k]??k).join(' · ')}</p></div></article>)}</div>
   </>)}
   {tab===2&&<>
     <p>O treino semanal e as atividades concluídas desenvolvem sua prioridade. {moba?'A preferência orienta o draft, sem garantir a escolha contra um ban.':'Se o mapa sair da rotação, o treino volta ao automático até ele retornar.'} O OVR permanente não muda por causa do meta.</p>
     {!roster.length&&<p>Seu elenco está vazio.</p>}
     <div className="meta-grid">{roster.map(p=><article key={p.id} className="panel"><h2>{p.nickname} · {roleNames[p.role]}</h2>
       <label>Prioridade de treino<select disabled={busy} value={individualPool(p,rules).find(c=>c.id===p.proficiency?.focus)?.id??''} onChange={e=>void train(p,e.target.value)}>
         <option value="">Automática · melhor opção abaixo de 100</option>{individualPool(p,rules).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
       {p.proficiency?.focus&&!individualPool(p,rules).some(c=>c.id===p.proficiency?.focus)&&<p>{display(p.proficiency.focus)} fora da rotação · treino automático temporário</p>}
       <AthleteMeta player={p} day={career.day} rules={rules}/>
     </article>)}</div>
   </>}
   {tab===3&&<><p>As competições conservam o regulamento da estreia. Versões e escalações de partidas concluídas permanecem no histórico.</p>
     {releases.map(p=><details className="panel" key={p.version} open={p.version===patch.version}>
       <summary><strong>{p.version}</strong> · {date(p.day)} · {p.kind} · {display(p.favored)}</summary>
       <ul>{p.notes.map(note=><li key={note}>{note}</li>)}</ul>
       {p.rotation.length>0&&<p>{p.rotation.map(display).join(' · ')}</p>}
     </details>)}</>}
 </div>;
}

export function MetaRecap({result}:{result:MatchResult}){
 const meta=result.meta;
 if(!meta)return null;
 return <section className="panel meta-recap"><h3>{meta.patch.version} · {date(meta.patch.day)} · {display(meta.patch.favored)}</h3>
   {meta.vetoes.length>0&&<p>Mapas vetados · {meta.vetoes.map(display).join(' / ')}</p>}
   <div className="meta-grid">{meta.teams.map((team,i)=><div key={i}><strong>{result.teams[i].name} · {team.adaptation}% de adaptação</strong>
     {meta.bans[i]&&<p>{team.composition} · Ban em {display(meta.bans[i])}</p>}
     {meta.picks.filter(p=>p.side===i).map(p=><div className="meta-pick" key={p.playerId}><ChampionArt hero={p.champion}/><span>{result.stats.find(s=>s.playerId===p.playerId)?.nickname} · {p.champion.name}<small>Domínio {p.mastery} · Patch {signed(p.bonus)}</small></span></div>)}
   </div>)}</div>
   {result.mode==='FPS'&&<details><summary>Créditos e compras por round</summary>
     {result.roundFrames?.map(frame=><p key={frame.round}>R{frame.round} · {frame.purchases?.map(p=>p.kit+' ('+p.start+' − '+p.cost+' + '+p.reward+' → '+p.end+' cr)').join(' / ')}</p>)}
   </details>}
 </section>;
}
