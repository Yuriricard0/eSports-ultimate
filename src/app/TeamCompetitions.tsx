import {useEffect,useState} from 'react';
import {listCompetitions} from '../persistence/repository';
import type {WorldCatalog} from '../game-core/world';
import type {Loan} from '../game-core/loans';
import {teamEditions} from '../game-core/career-links';
import {competitionLabel} from '../game-core/modalities';

export type Related={kind:'club';id:string;team?:string;mode?:string}|{kind:'edition';id:string;season:number}
 |{kind:'renew'|'player';id:number};
export type CareerLinks={catalog:WorldCatalog;loans:Loan[];open:(item:Related)=>void};

export function TeamCompetitions({careerId,organization,team,mode,links,history=false}:{
 careerId:string;organization:string;team:string;mode:string;links:CareerLinks;history?:boolean;
}){
 const [expanded,setExpanded]=useState(false);
 const [rows,setRows]=useState<ReturnType<typeof teamEditions>>();
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   if(!expanded)return;
   let live=true;
   setRows(undefined);setFailed(false);
   const request=history?listCompetitions(careerId):listCompetitions(careerId,'latest');
   void request.then(data=>{
     if(live)setRows(teamEditions(data.seasons,organization,team,mode).filter(row=>history||!row.finished));
   }).catch(()=>{if(live)setFailed(true);});
   return ()=>{live=false;};
 },[expanded,careerId,organization,team,mode,history]);
 return <details className="team-editions" onToggle={e=>setExpanded(e.currentTarget.open)}>
   <summary>{history?'Competições e histórico da equipe':'Competições atuais da equipe'}</summary>
   {failed?<p>Não foi possível consultar as edições.</p>:!rows?<p>Consultando participações…</p>:!rows.length?
     <p>Nenhuma participação registrada neste período.</p>:rows.map(row=>
     <button className="relation-link" key={row.season+':'+row.id} onClick={()=>links.open({kind:'edition',id:row.id,season:row.season})}>
       {row.year} · {competitionLabel(row.name)}{row.finished?' · Encerrada':''} ↗
     </button>)}
 </details>;
}
