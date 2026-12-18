import {LineupPreview} from './LineupPreview';
import {roles,type Mode} from '../game-core/attributes';
import {modalityLabel} from '../game-core/modalities';
import {lineupIssues} from '../game-core/lineup-favorites';
import type {MobaRegion} from '../game-core/moba-eligibility';
import {competitionLineup} from '../game-core/competition-registration';
import type {Competition} from '../game-core/competitions';
import {isMobaImport,mobaImports,regionalPolicies} from '../game-core/moba-eligibility';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import type {Player,Contract} from '../game-core/recruitment';
import {rosterDepth} from '../game-core/roster-depth';
import type {FavoriteLineup} from '../game-core/lineup-favorites';
import {listCompetitions,createFavoriteLineup,listFavoriteLineups,updateFavoriteLineup} from '../persistence/repository';

export function RosterTools({playerIndex,importRegion,career,players,contracts,roleNames,attributeLabels,onUpdated}:{
 playerIndex:Map<number,Player>;importRegion?:MobaRegion|null;career:Career;players:Player[];contracts:Contract[];roleNames:Record<string,string>;attributeLabels:Record<string,string>;onUpdated:(career:Career)=>Promise<void>;
}){
 const [depthOpen,setDepthOpen]=useState(false),[favoritesOpen,setFavoritesOpen]=useState(false);
 const [position,setPosition]=useState('');
 const [editions,setEditions]=useState<Competition[]>([]),[editionId,setEditionId]=useState('');
 const [scheduleError,setScheduleError]=useState(false);
 useEffect(()=>{if(!depthOpen)return;let active=true;setScheduleError(false);
   listCompetitions(career.id,'latest').then(state=>{if(active)setEditions((state.seasons[0]?.editions??[]).filter(e=>!e.champion&&e.participants.some(t=>t.id==='career')));}).catch(()=>{if(active)setScheduleError(true);});
   return ()=>{active=false;};
 },[depthOpen,career.id,career.day]);
 const edition=editions.find(e=>e.id===editionId);
 const registration=edition&&competitionLineup(edition,players,contracts,career.day);
 const pool=registration?.eligible??players;
 const region=edition?.importRegion;
 const eligible=region&&registration?pool.filter(player=>{
   if(registration.lineup.some(slot=>slot.player.id===player.id))return true;
   const others=registration.lineup.filter(slot=>slot.role!==player.role);
   return mobaImports(others,region)+Number(isMobaImport(player,region))<=regionalPolicies[region].limit;
 }):pool;
 const depth=depthOpen?rosterDepth(eligible,contracts,edition?.mode??(career.mode==='FPS'?'FPS':'MOBA'),career.day):[];
 const selected=depth.find(row=>row.role===position)??depth[0];
 return <section className="panel roster-tools">
   <details onToggle={event=>setDepthOpen(event.currentTarget.open)}><summary>Profundidade do elenco e reservas</summary>
     {depthOpen&&<>
       <p>Somente reservas do elenco principal na função. A cobertura é limitada quando falta titular ou o melhor reserva está mais de 10 pontos abaixo dele.</p>
       <div className="player-table"><table><thead><tr><th>Função</th><th>Titulares</th><th>Reservas</th><th>Melhor reserva</th><th>Cobertura</th></tr></thead><tbody>
         {depth.map(row=><tr key={row.role}><th scope="row">{roleNames[row.role]}</th><td>{row.starters.length}</td><td>{row.reserves.length}</td><td>{row.reserves[0]?.player.nickname??'—'}</td><td>{row.label}</td></tr>)}
       </tbody></table></div>
       <label>Inscrição em competição<select value={edition?.id??''} onChange={e=>setEditionId(e.target.value)}><option value="">Elenco principal</option>{editions.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>{scheduleError&&<p role="status">Inscrições indisponíveis. Exibindo cobertura do elenco.</p>}<label>Consultar reservas por função<select value={selected.role} onChange={event=>setPosition(event.target.value)}>{depth.map(row=><option key={row.role} value={row.role}>{roleNames[row.role]}</option>)}</select></label>
       {registration&&<>
         <p>Elegíveis nesta edição · {eligible.map(player=>player.nickname).join(', ')||'Nenhum atleta'}</p>
         {registration.overImport&&<p role="alert">A formação excede o limite de importados desta edição.</p>}
         <ul>{registration.unavailable.map(({player,reason})=><li key={player.id}>{player.nickname} · {reason}</li>)}
           {registration.reserve.filter(player=>!eligible.includes(player)).map(player=><li key={player.id}>{player.nickname} · A troca nesta função excede o limite de importados.</li>)}</ul>
       </>}
       <p className="muted">Cobertura do elenco para esta função. A inscrição na competição é conferida na escalação oficial. Ranking por Overall da função. Em empate, menor fadiga e maior moral têm prioridade.</p>
       {!selected.reserves.length?<p>Nenhum reserva elegível.</p>:<ul>{selected.reserves.map(({player,rating,condition})=><li key={player.id}>
         <strong>{player.nickname}</strong> · OVR {rating.toFixed(1)} · moral {Math.round(condition.morale)} · fadiga {Math.round(condition.fatigue)}
         <small> · {selected.principal.map(key=>`${attributeLabels[key]??key} ${Math.round(player.attributes[`${player.mode.toLowerCase()}_${key}`])}`).join(' · ')}</small>
       </li>)}</ul>}
     </>}
   </details>
   <details onToggle={event=>setFavoritesOpen(event.currentTarget.open)}><summary>Minhas escalações</summary>
     {favoritesOpen&&<Favorites index={playerIndex} region={importRegion} contracts={contracts} roleNames={roleNames} career={career} players={players} onUpdated={onUpdated}/>}
   </details>
 </section>;
}


function Favorites({index,career,players,contracts,onUpdated,roleNames,region}:{index:Map<number,Player>;career:Career;players:Player[];contracts:Contract[];
 roleNames:Record<string,string>;region?:MobaRegion|null;onUpdated:(career:Career)=>Promise<void>}){
 const [lineups,setLineups]=useState<FavoriteLineup[]>([]),[name,setName]=useState('');
 const [mode,setMode]=useState(career.mode as Mode);
 const [editing,setEditing]=useState(''),[selected,setSelected]=useState(''),[renaming,setRenaming]=useState('');
 const [draft,setDraft]=useState<Record<string,number>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{
   let active=true;
   listFavoriteLineups(career.id).then(rows=>{if(active)setLineups(rows)}).catch(e=>{if(active)setError(String(e))});
   return()=>{active=false};
 },[career.id]);
 const pool=players.filter(p=>p.mode===mode);
 const [reference,setReference]=useState('');
 const active=contracts.filter(c=>c.starter&&!c.academy&&index.get(c.player_id)?.mode===mode).map(c=>c.player_id);
 const favorites=lineups.filter(f=>f.mode===mode);
 const depth=rosterDepth(pool,contracts,mode,career.day);
 const reset=()=>{setReference('');setName('');setEditing('');setSelected('');setRenaming('');setNotice('');setError('')};
 const perform=async(action:()=>Promise<unknown>,message:string)=>{
   setBusy(true);setError('');setNotice('');
   try{await action();setLineups(await listFavoriteLineups(career.id));reset();setNotice(message)}
   catch(e){setError(e instanceof Error?e.message:String(e))}
   finally{setBusy(false)}
 };
 const ids=roles[mode].map(role=>draft[role]).filter(Number.isSafeInteger);
 const issues=(list:number[])=>lineupIssues(list,mode,list.flatMap(id=>index.get(id)??[]).concat(pool),contracts,career.day,region);
 const valid=favorites.filter(f=>!issues(f.playerIds).length);
 const base=valid.find(f=>f.id===reference);
 const current=valid.find(f=>f.playerIds.every(id=>active.includes(id)));
 return <div className="favorite-manager">
   <form onSubmit={e=>{
     e.preventDefault();if(busy)return;
     void perform(()=>renaming?updateFavoriteLineup(career.id,renaming,'rename',name):createFavoriteLineup(career.id,name,mode),
       renaming?'Nome atualizado.':'Titulares salvos.');
   }}>
    <label>Modalidade<select value={mode} disabled={busy} onChange={e=>{reset();setMode(e.target.value as Mode)}}>
     {(['MOBA','FPS'] as const).map(m=><option key={m} value={m}>{modalityLabel(m)}</option>)}
    </select></label>
    <label>{renaming?'Novo nome':'Nome do modelo'}<input value={name} placeholder="Ex. Desenvolvimento" maxLength={40} required onChange={e=>setName(e.target.value)}/></label>
    <button disabled={busy||!name.trim()||!renaming&&active.length!==5}>{renaming?'Salvar nome':'Salvar titulares atuais'}</button>
    {renaming&&<button type="button" onClick={reset}>Cancelar</button>}
   </form>
   {active.length!==5&&<p>Para salvar, escale cinco titulares de {modalityLabel(mode)}.</p>}
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {!favorites.length&&<p>Nenhum modelo salvo nesta modalidade.</p>}
   {favorites.map(f=>{
    const problems=issues(f.playerIds);
    const same=active.length===5&&f.playerIds.every(id=>active.includes(id));
    const edit=editing===f.id,view=selected===f.id;
    return <article key={f.id}>
     <div className="favorite-row">
      <div><strong>{f.name}</strong><small>{modalityLabel(mode)} · {problems.length?'Precisa de ajustes':same?'Em uso':'Disponível'}</small></div>
      <button disabled={busy} onClick={()=>{reset();if(!view)setSelected(f.id)}}>{view?'Fechar':'Visualizar'}</button>
      <button disabled={busy||!!problems.length||same} onClick={()=>{reset();setSelected(f.id)}}>Prévia e aplicação</button>
      <button disabled={busy} onClick={()=>{
       reset();setEditing(f.id);setDraft(Object.fromEntries(f.playerIds.flatMap(id=>{
         const p=index.get(id);return p&&depth.some(d=>[...d.starters,...d.reserves].some(r=>r.player.id===id))?[[p.role,id]]:[];
       })));
      }}>Editar</button>
      <button disabled={busy} onClick={()=>{reset();setRenaming(f.id);setName(f.name)}}>Renomear</button>
      <button disabled={busy} onClick={()=>{if(window.confirm('Excluir o modelo '+f.name+'?'))void perform(()=>updateFavoriteLineup(career.id,f.id,'delete'),'Modelo excluído.')}}>Excluir</button>
     </div>
     <p>{f.playerIds.map(id=>index.get(id)?.nickname??'Atleta '+id).join(' · ')}</p>
     {!!problems.length&&<p className="favorite-warning">Escalação indisponível · {problems.join(' · ')}</p>}
     {edit&&<>
       <div className="favorite-fields">{depth.map(d=><label key={d.role}>{roleNames[d.role]}
        <select value={draft[d.role]??''} onChange={e=>setDraft({...draft,[d.role]:e.target.value===''?NaN:Number(e.target.value)})}>
          <option value="">Escolher atleta</option>
          {[...d.starters,...d.reserves].filter(r=>!r.contract.loan).map(r=><option value={r.player.id} key={r.player.id}>{r.player.nickname} · {Math.round(r.rating)}</option>)}
        </select></label>)}</div>
       {!!issues(ids).length&&<p>{issues(ids).join(' · ')}</p>}
       <button disabled={busy} onClick={reset}>Cancelar</button>{' '}
       <button disabled={busy||!!issues(ids).length} onClick={()=>void perform(()=>updateFavoriteLineup(career.id,f.id,'edit',undefined,mode,ids),'Modelo salvo. Titulares preservados.')}>Salvar modelo</button>
     </>}
     {view&&!problems.length&&valid.length>1&&<label>Comparar com
       <select value={base?.id??''} onChange={e=>setReference(e.target.value)}>
         <option value="">Titulares atuais</option>
         {valid.filter(other=>other.id!==f.id).map(other=><option key={other.id} value={other.id}>{other.name}</option>)}
       </select>
     </label>}
     {view&&!problems.length&&(!same||base)&&<LineupPreview key={base?.id??'active'} baseline={base?.playerIds} title={(base?.name??current?.name??'Titulares')+' → '+f.name} mode={mode} ids={f.playerIds} players={pool} contracts={contracts} day={career.day}
       cancel={reset} confirm={async()=>{await onUpdated(await updateFavoriteLineup(career.id,f.id,'apply',undefined,mode,f.playerIds));reset()}}/>}
     {view&&<p>{f.playerIds.map(id=>index.get(id)).map(p=>p&&roleNames[p.role]+' · '+p.nickname).filter(Boolean).join(' / ')}</p>}
    </article>;
   })}
 </div>;
}
