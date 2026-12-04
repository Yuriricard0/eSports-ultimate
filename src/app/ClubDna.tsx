import {useEffect,useState} from 'react';
import {getClubPlan} from '../persistence/repository';
import {athleteAge} from '../game-core/development';
import {clubPhilosophy} from '../game-core/team-analysis';
import type {Contract,Player} from '../game-core/recruitment';
import {money} from './Players';

export function ClubDna({players,day,reputation,academy=false,hasAcademy,contracts,careerId,organization}:{
 careerId?:string;organization?:string;players:Player[];day:number;reputation:number;academy?:boolean;hasAcademy:boolean;contracts?:Contract[];
}){
 const [open,setOpen]=useState(false);
 const [plan,setPlan]=useState<Awaited<ReturnType<typeof getClubPlan>>|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{if(!open||!careerId||!organization)return;let active=true;
   setPlan(null);setFailed(false);
   getClubPlan(careerId,organization).then(p=>{if(active)setPlan(p);}).catch(()=>{if(active)setFailed(true);});
   return ()=>{active=false;};
 },[open,careerId,organization,day]);
 const ages=players.map(player=>athleteAge(player.birthDay,day)).filter(age=>Number.isFinite(age)&&age>=0);
 const youth=ages.filter(age=>age<=21).length,veterans=ages.filter(age=>age>=27).length;
 const ids=new Set(players.map(player=>player.id));
 const starters=contracts?.filter(contract=>ids.has(contract.player_id)&&contract.starter&&!contract.academy&&contract.start_day>0)??[];
 const currentTenure=starters.length?Math.floor(starters.reduce((sum,contract)=>sum+Math.max(0,day-contract.start_day),0)/starters.length):null;
 const paidContracts=contracts?.filter(contract=>ids.has(contract.player_id)&&contract.salary>0)??[];
 return <details className="club-dna" onToggle={e=>setOpen(e.currentTarget.open)}><summary>DNA competitivo</summary>
   <ul>
     <li><strong>Filosofia no jogo</strong> · {clubPhilosophy(reputation,academy,hasAcademy)} <small>(classificação por reputação e presença de Academy)</small></li>
     {plan&&<li><strong>Plano da diretoria · temporada {plan.season}</strong> · {plan.profile==='reconstrucao'?'Em reconstrução':plan.profile} · Objetivo: {{titulo:'disputar o título',crescer:'crescer',estabilizar:'estabilizar as finanças',permanecer:'buscar permanência'}[plan.objective]}. {({formadora:'Prioriza jovens ao avaliar reforços.',competitiva:'Valoriza experiência e nível técnico nas contratações.',investidora:'Dá mais peso à habilidade nas contratações.',reconstrucao:'Prioriza renovação e custo na escolha de reforços.',equilibrada:'Pondera necessidade e capacidade do elenco.'})[plan.profile]} {plan.review&&<>Avaliação da temporada {plan.review.season} · {plan.review.wins} vitórias em {plan.review.played} jogos · {plan.review.titles} títulos.</>}</li>}
     {failed&&<li>Plano de gestão indisponível.</li>}
     {ages.length>0&&<li><strong>Elenco observado no dia {day}</strong> · {youth} de {ages.length} com até 21 anos · {veterans} com 27 anos ou mais</li>}
     {hasAcademy&&<li><strong>Formação</strong> · Academy registrada</li>}
     {!!paidContracts.length&&<li><strong>Folha contratada</strong> · {money(paidContracts.reduce((sum,contract)=>sum+contract.salary,0))} a cada 30 dias</li>}
     {currentTenure!==null&&<li><strong>Permanência dos titulares</strong> · média de {currentTenure} dias desde o início do vínculo ({starters.length} com data registrada)</li>}
   </ul>
   {!ages.length&&<p className="muted">Sem elenco disponível para avaliar a composição.</p>}
 </details>;
}
