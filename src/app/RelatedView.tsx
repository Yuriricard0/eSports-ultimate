import {useEffect,useRef,useState} from 'react';
import {WorldDirectory} from './WorldDirectory';
import {Competitions} from './Competitions';
import {RosterContracts} from './RosterContracts';
import {PlayerProfilePanel} from './PlayerProfilePanel';
import {TeamCompetitions,type CareerLinks,type Related} from './TeamCompetitions';
import {affiliation} from '../game-core/career-links';
import {modalityLabel} from '../game-core/modalities';
import type {Career} from '../game-core/career';
import type {Contract,Player} from '../game-core/recruitment';

type Props={item:Related;links:CareerLinks;career:Career;players:Player[];contracts:Contract[];
 close:()=>void;fixture:(id:string)=>void;update:(career:Career)=>Promise<void>};

function OwnClub({item,links,career,players,contracts}:Props){
 const [mode,setMode]=useState(item.kind==='club'&&item.mode||career.mode);
 const roster=new Set(contracts.filter(c=>c.start_day<=career.day&&(!c.end_day||c.end_day>=career.day)).map(c=>c.player_id));
 const active=players.filter(p=>roster.has(p.id));
 const modes=[...new Set([career.mode,mode,...active.map(p=>p.mode)])];
 const squad=active.filter(p=>p.mode===mode);
 return <>
   <h1>{career.name}</h1>
   {modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>setMode(m)}>{modalityLabel(m)}</button>)}
   <TeamCompetitions key={mode} links={links} careerId={career.id} team="career" organization="career" mode={mode} history/>
   <h2>Elenco atual</h2>
   {!squad.length&&<p>Sem atletas nesta modalidade.</p>}
   {squad.map(p=><button className="relation-link" key={p.id} onClick={()=>links.open({kind:'player',id:p.id})}>
     {p.nickname}{contracts.find(c=>c.player_id===p.id)?.academy?' · Academy':''} ↗</button>)}
 </>;
}

// The calling view stays mounted behind the native dialog, including its list and scroll position.
export function RelatedView(props:Props){
 const {item,links,career,players,contracts,close,fixture,update}=props;
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const node=dialog.current;
   if(!node)return;
   const opener=document.activeElement;
   node.showModal();
   return ()=>{node.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});};
 },[]);
 const player=typeof item.id==='number'?players.find(p=>p.id===item.id):undefined;
 const contract=player&&contracts.find(c=>c.player_id===player.id&&c.start_day<=career.day&&c.end_day>=career.day);
 if(item.kind==='player'&&player)return <PlayerProfilePanel links={links} player={player} career={career} players={players} contracts={contracts}
    organizations={Object.fromEntries(links.catalog.organizations.map(o=>[o.id,o.name]))} onClose={close}/>;
 const title=item.kind==='club'?'Organização':item.kind==='edition'?'Competição':item.kind==='renew'?'Contrato':'Atleta';
 return <dialog ref={dialog} className="related-view" aria-label={title}
   onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}}} onCancel={e=>{e.preventDefault();e.stopPropagation();close();}}>
   <header><button autoFocus onClick={close}>← Voltar</button><strong>{title}</strong></header>
   {item.kind==='club'?item.id==='career'?<OwnClub {...props}/>:<WorldDirectory embedded links={links} catalog={links.catalog} career={career}
     players={players} contracts={contracts} initialOrganizationId={item.id} initialTeamId={item.team} initialMode={item.mode} view="organizations" onNavigate={close}/>:
    item.kind==='edition'?<Competitions embedded career={career} initialEditionId={item.id} initialSeason={item.season}
      onOpenOrganization={(id,team,mode)=>links.open({kind:'club',id,team,mode})} onPlayer={id=>links.open({kind:'player',id})} onOpenFixture={fixture}/>:
    player&&contract&&item.kind==='renew'&&affiliation(player,contracts,career.day,links.catalog,links.loans).manageable?
      <RosterContracts career={career} player={player} contract={contract} action="renew" onClose={close} onUpdated={update}/>:
      <p role="status">Registro indisponível nesta carreira.</p>}
 </dialog>;
}
