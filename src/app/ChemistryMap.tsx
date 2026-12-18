import {useEffect,useMemo,useState} from 'react';
import {roleNames} from './player-labels';
import {chemistryPairs,collectiveScore,type Relationship} from '../game-core/team-analysis';
import {technicalLabel} from '../game-core/technical-profile';
import {modalityLabel} from '../game-core/modalities';
import {formatCareerDay} from '../game-core/calendar';
import {familiarityLevel} from '../game-core/familiarity';
import {getPlayerPartners} from '../persistence/repository';
import type {Player,Contract} from '../game-core/recruitment';
import './chemistry.css';

const pairId=(p:Relationship)=>p.left.id+':'+p.right.id;
const number=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const signed=(n:number)=>(n>0?'+':'')+number(n);
const colors:Record<string,string>={'Excelente':'#ff5678','Boa':'#74e2cb','Moderada':'#c6b1e4','Baixa':'#e6b67e','Em desenvolvimento':'#91a5bf'};

export function RosterChemistry({players,contracts,mode,day,onProfile}:{players:Player[];contracts:Contract[];mode:string;day:number;onProfile:(p:Player)=>void}){
 const lineup=useMemo(()=>{
   const starters=new Map(contracts.filter(c=>c.starter&&!c.academy&&(!c.end_day||c.end_day>=day)).map(c=>[c.player_id,c]));
   return players.flatMap(player=>player.mode===mode&&!player.status&&starters.has(player.id)?
     [{player,startDay:Math.max(1,starters.get(player.id)!.start_day)}]:[]);
 },[players,contracts,mode,day]);
 const pairs=useMemo(()=>chemistryPairs(lineup,day),[lineup,day]);
 return <details className="roster-chemistry panel">
  <summary>Análise do entrosamento · {pairs.length?collectiveScore(pairs)+'/100':'Aguardando titulares'}
   {!!pairs.length&&<span> · {pairs[0].left.nickname} + {pairs[0].right.nickname} · {pairs[0].level}</span>}</summary>
  {pairs.length?<ChemistryMap players={lineup.map(s=>s.player)} relationships={pairs} onProfile={onProfile}/>:<p>Escale pelo menos dois titulares da mesma modalidade para avaliar as duplas.</p>}
 </details>;
}

export function ChemistryMap({players,relationships,onProfile}:{players:Player[];relationships:Relationship[];onProfile:(player:Player)=>void}){
 const [selected,setSelected]=useState('');
 const pair=relationships.find(p=>pairId(p)===selected)??relationships[0];
 if(!pair)return null;
 const nodes=players.map((player,index)=>{
   const angle=index*2*Math.PI/players.length-Math.PI/2;
   return {player,x:180+112*Math.cos(angle),y:121+88*Math.sin(angle)};
 });
 const coordinates=new Map(nodes.map(n=>[n.player.id,n]));
 const newcomers=players.filter(p=>relationships.filter(r=>r.left.id===p.id||r.right.id===p.id).every(r=>r.weight<10));
 const factors=[['Base',25],['Atributos coletivos',pair.collective],['Funções',pair.roleBonus],['Estilos',pair.styleBonus],
   ['Vínculo',pair.tenure],['Experiência',pair.practice]] as const;
 const positives=[pair.roleBonus>3?'Funções complementares':'',pair.collective>0?'Atributos coletivos acima de 50 em média':'',
   pair.styleBonus>0?'Estilo coletivo': '',pair.weight>=10?'Experiência conjunta':''].filter(Boolean);
 const limits=[pair.roleBonus<0?'Mesma função':'',pair.collective<0?'Atributos coletivos abaixo de 50 em média':'',
   pair.styleBonus<0?'Dois estilos agressivos':'',pair.weight<10?'Pouca experiência conjunta':'',
   pair.last&&pair.weight<pair.series&&pair.weight<120?'Experiência reduzida após inatividade':''].filter(Boolean);
 const mean=(value:(r:Relationship)=>number)=>number(relationships.reduce((total,r)=>total+value(r),0)/relationships.length);
 const pick=(r:Relationship)=>setSelected(pairId(r));
 return <section className="pair-lab">
   <header><h3>Entrosamento coletivo <b>{collectiveScore(relationships)}/100</b></h3><span>{modalityLabel(pair.left.mode)} · {relationships.length} duplas</span></header>
   <p>Médias das duplas · Compatibilidade {mean(r=>r.compatibility)} · Vínculo {mean(r=>r.tenure)} · Experiência {mean(r=>r.practice)}</p>
   <div className="pair-layout">
    <div className="pair-network">
     <svg viewBox="0 0 360 248" className="chemistry-map" role="group" aria-label="Mapa de entrosamento dos titulares">
      {relationships.map(r=>{
       const a=coordinates.get(r.left.id),b=coordinates.get(r.right.id);
       if(!a||!b)return null;
       const active=pair===r;
       return <g key={pairId(r)} role="button" tabIndex={0} aria-pressed={active} aria-label={r.left.nickname+' e '+r.right.nickname+' · '+r.level+' · '+r.score}
        onClick={()=>pick(r)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(r);}}}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={15}/>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colors[r.level]} opacity={active?1:.48} strokeWidth={active?4:2} strokeDasharray={r.weight<4?'5 4':undefined}/>
       </g>;
      })}
      {nodes.map(({player,x,y})=><g key={player.id} pointerEvents="none">
       <circle cx={x} cy={y} r={15} fill="#121827" stroke={pair.left===player||pair.right===player?'#ff416b':'#677693'} strokeWidth={2}/>
       <text x={x} y={y+4} textAnchor="middle" fill="#fff" fontSize="10">{roleNames[player.role]?.slice(0,3).toUpperCase()}</text>
       <text x={x} y={y+30} textAnchor="middle" fill="#f4f6ff" fontSize="13" paintOrder="stroke" stroke="#111522" strokeWidth="4">{player.nickname.length>12?player.nickname.slice(0,11)+'…':player.nickname}</text>
      </g>)}
     </svg>
     <small>Linha tracejada · dupla em desenvolvimento</small>
     <h4>Duplas em destaque</h4>
     {relationships.slice(0,3).map(r=><button className="pair-choice" key={pairId(r)} aria-pressed={r===pair} onClick={()=>pick(r)}>
       <span>{r.left.nickname} + {r.right.nickname}</span><b>{r.score}</b></button>)}
    </div>
    <article aria-live="polite">
     <select aria-label="Consultar dupla" value={pairId(pair)} onChange={e=>setSelected(e.target.value)}>
      {relationships.map(r=><option key={pairId(r)} value={pairId(r)}>{r.left.nickname} + {r.right.nickname} · {r.score}/100</option>)}
     </select>
     <div className="pair-players">{[pair.left,pair.right].map((p,i)=><button key={p.id} onClick={()=>onProfile(p)}>
       <strong>{p.nickname} ↗</strong><span>{roleNames[p.role]} · {pair.styles[i]}</span><small>{technicalLabel(p)}</small>
     </button>)}</div>
     <h4 style={{color:colors[pair.level]}}>Sinergia · {pair.level} · {pair.score}/100</h4>
     <p>Compatibilidade estimada · {number(pair.compatibility)} pontos<br/>Familiaridade · {pair.familiarity}</p>
     <p>{pair.days} {pair.days===1?'dia':'dias'} de vínculo em comum · {pair.series} {pair.series===1?'série oficial':'séries oficiais'}{pair.last?' · Última em '+formatCareerDay(pair.last):''}</p>
     <dl>{factors.map(([key,value])=><div key={key}><dt>{key}</dt><dd data-negative={value<0}>{signed(value)}</dd></div>)}</dl>
     {!!positives.length&&<p><b>Pontos fortes</b> · {positives.join(' · ')}</p>}
     {!!limits.length&&<p><b>Atenção</b> · {limits.join(' · ')}</p>}
    </article>
   </div>
   {!!newcomers.length&&<p>Pouca familiaridade com os demais titulares · {newcomers.map(p=>p.nickname).join(', ')}</p>}
   <details><summary>Como interpretar os pontos</summary>
    <p>A média das afinidades arredondadas forma o entrosamento. A compatibilidade soma base, comunicação, coordenação, liderança, funções e estilos. Especializações ajudam a interpretar o perfil e não somam pontos.</p>
    <p>O vínculo vale até 13 pontos e a experiência até 42. Cada série oficial vale uma atuação se os dois jogaram juntos em pelo menos um mapa. Após 180 dias sem atuar juntos, parte do efeito diminui gradualmente. A contagem histórica permanece.</p>
   </details>
 </section>;
}

export function PlayerPartners({careerId,playerId,day}:{careerId?:string;playerId:number;day:number}){
 const [open,setOpen]=useState(false);
 const [rows,setRows]=useState<Awaited<ReturnType<typeof getPlayerPartners>>>();
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   if(!open||!careerId)return;
   let active=true;
   setFailed(false);setRows(undefined);
   getPlayerPartners(careerId,playerId).then(v=>{if(active)setRows(v);}).catch(()=>{if(active)setFailed(true);});
   return ()=>{active=false;};
 },[careerId,playerId,day,open]);
 if(!careerId)return null;
 return <details className="player-partners" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Familiaridade com companheiros</summary>
  {failed?<p>Não foi possível consultar as duplas.</p>:!rows?<p>Consultando atuações…</p>:!rows.length?<p>Sem atuações conjuntas registradas em séries oficiais.</p>:
    rows.map(p=><p key={p.id}><strong>{p.nickname} · {roleNames[p.role]}</strong> · {familiarityLevel(p.weight)} · {p.series} {p.series===1?'série':'séries'} · Última em {formatCareerDay(p.last)}</p>)}
 </details>;
}
