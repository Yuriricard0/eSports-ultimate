import {modalityLabel} from '../game-core/modalities';
import {useEffect,useState} from 'react';
import type {Career} from '../game-core/career';
import type {Player} from '../game-core/recruitment';
import {facilityDefinitions,sponsorSpecialty,type CashCategory,type FacilityKind} from '../game-core/finance';
import {formatCareerDay} from '../game-core/calendar';
import {acceptSponsorship,improveFacility,listFinances,rejectSponsorship,type FinanceState} from '../persistence/repository';
import {Headquarters} from './Headquarters';
import {equipmentCatalog,sponsorKit,sponsorKitCount,sponsorCashOnlyValue} from '../game-core/equipment';
import {money} from './Players';
import {EquipmentArt} from './EquipmentArt';
import {expansionStudy,payrollHealth,sponsorReliance,paymentPeriods} from '../game-core/finance-projection';
import {FinanceCashChart} from './FinanceCashChart';
import {useViewPreference} from './view-preferences';

const financeTabs=['Visão geral','Receitas e despesas','Patrocínios','Instalações','Planejamento'] as const;
type FinanceTab=typeof financeTabs[number];

const categories:Record<CashCategory,string>={signing:'Contratação',salary:'Salário',sale:'Venda',prize:'Premiação',sponsor:'Patrocínio',facility:'Instalação',equipment:'Equipamento',travel:'Viagem'};
const sponsorValue=(offer:FinanceState['sponsors'][number])=>{
 const item=equipmentCatalog.find(row=>row.id===sponsorKit(offer.id));
 const cash=sponsorCashOnlyValue(offer.id,offer.payment);
 return [cash?money(cash)+' por período':'',item?sponsorKitCount(offer.id)+' × '+item.name.toLowerCase()+' exclusivo':''].filter(Boolean).join(' + ');
};
function sponsorFit(id:string){
 const brand=sponsorSpecialty(id);
 if(!brand)return 'Condições do contrato original';
 return brand.sector+' · '+(brand.mode?modalityLabel(brand.mode):brand.region?brand.region+' · marca em desenvolvimento':brand.key==='nova'?'Reconhecimento de 45+ na oferta':'Todas as modalidades');
}
function SponsorName({offer}:{offer:FinanceState['sponsors'][number]}){
 const hue=[...offer.company].reduce((sum,char)=>sum+char.charCodeAt(0),0)%360;
 return <h3 className="sponsor-name"><span aria-hidden="true" style={{background:`hsl(${hue} 47% 28%)`}}>{offer.company.slice(0,2).toUpperCase()}</span>{offer.company}</h3>;
}
function focusSponsor(node:HTMLElement|null){node?.scrollIntoView({block:'nearest'});}

export function Finances({career,players,onUpdated,onCalendar,sponsorId}:{sponsorId?:string;career:Career;players:Player[];onUpdated:(career:Career)=>Promise<void>;onCalendar:()=>void}){
 const [filter,setFilter]=useState(''),[scope,setScope]=useState('');
 const [data,setData]=useState<FinanceState|null>(null),[season,setSeason]=useState(0),[page,setPage]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [tab,setTab]=useViewPreference<FinanceTab>(`${career.id}:finance:tab`,'Visão geral');
 useEffect(()=>{if(sponsorId)setTab('Patrocínios');},[sponsorId]);
 const [horizon,setHorizon]=useViewPreference(`${career.id}:finance:horizon`,3);
 useEffect(()=>{
   let active=true;listFinances(career.id,season).then(state=>{if(active)setData(state);}).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career,season]);
 const perform=async(action:()=>Promise<void>,message:string)=>{
   if(busy)return;setBusy(true);setError('');setNotice('');
   try{await action();setData(await listFinances(career.id,season));setNotice(message);}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
 };
 const names=new Map(players.map(p=>[p.id,p.nickname]));
 const active=data?.sponsors.filter(s=>s.state==='accepted'&&s.accepted_day+s.duration-1>=career.day)??[];
 const offers=data?.sponsors.filter(s=>s.state==='pending'&&s.expires_day>=career.day)??[];
 const history=data?.sponsors.filter(s=>!active.includes(s)&&!offers.includes(s))??[];
 const playerModes=new Map(players.map(p=>[p.id,p.mode]));
 const entries=(data?.transactions??[]).map(row=>{
   const player=/^(?:sign|sale|salary):(-?\d+):/.exec(row.event_key);
   const brand=row.category==='sponsor'?sponsorSpecialty(row.event_key.split(':').slice(1,-1).join(':')):undefined;
   return {...row,scope:row.mode??brand?.mode??(player?playerModes.get(Number(player[1])):undefined)??'Organização'};
 });
 const filtered=entries.filter(row=>(!filter||row.category===filter)&&(!scope||row.scope===scope));
 const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/20)-1));
 const health=data?.projection?payrollHealth(data.projection,data.payroll):undefined;
 const target=career.mode==='FPS'?'MOBA':'FPS';
 const study=data?expansionStudy(target,data.balance,data.facilities.find(item=>item.kind==='training')?.level??0,data.projection,data.equipment,data.setups):undefined;
 const latest=data?.realized?.at(-1);
 const reliance=sponsorReliance(active.map(s=>sponsorCashOnlyValue(s.id,s.payment)));
 const expiring=active.filter(s=>s.accepted_day+s.duration-1-career.day<=30);
 const cashChart=data?.projection?<FinanceCashChart data={data} horizon={horizon} setHorizon={setHorizon}/>:null;
 return <>
   <div className="players-heading"><h1>Finanças</h1><span>Reputação {data?.reputation??career.reputation??40}</span></div>
   <nav className="event-tabs finance-tabs" aria-label="Seções de finanças">
     {financeTabs.map(section=><button key={section} aria-pressed={tab===section} onClick={()=>setTab(section)}>{section}</button>)}
   </nav>
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {!data&&!error&&<p role="status">Carregando finanças…</p>}
   {data&&<>
     {tab==='Visão geral'&&<div className="finance-command">
     <section className="panel cash-overview"><div className="players-heading"><h2>Resumo financeiro</h2><button onClick={()=>{setSeason(0);setFilter('');setScope('');setPage(0);setTab('Receitas e despesas');}}>Abrir extrato →</button></div>
       {latest&&<p className="muted">Receitas e despesas realizadas de {formatCareerDay(latest.from)} a {formatCareerDay(latest.day)}.</p>}
       <div className="central-metrics finance-metrics">
         <div><span>Saldo disponível</span><strong>{money(data.balance)}</strong></div>
         <div><span>Receita nos últimos 30 dias</span><strong>{latest?money(latest.income):'—'}</strong></div>
         <div><span>Despesa nos últimos 30 dias</span><strong>{latest?money(latest.expenses):'—'}</strong></div>
         <div><span>Resultado de caixa em 30 dias</span><strong className={latest&&latest.income<latest.expenses?'cash-out':''}>{latest?money(latest.income-latest.expenses):'—'}</strong></div>
       </div>
     </section>
     {cashChart}
     <section className="panel payroll-summary">
       <h2>Compromissos</h2>
       <div className="payroll-band"><div><span>Folha · elenco e Academy</span><strong>{money(data.payroll)} / 30 dias</strong></div>
       <div><span>Recebimentos em 30 dias</span><strong>{money(data.projection.months[0].income)}</strong></div>
       <div><span>Folha e atrasos a pagar em 30 dias</span><strong>{money(data.projection.months[0].expenses)}</strong></div>
       <div><span>Saúde da folha</span><strong className={health?.level==='Sustentável'?'cash-in':'cash-out'}>{health?.level}</strong></div></div>
       <p>{health?.reason}</p>
       {latest&&<p>Resultado operacional em 30 dias <strong className={latest.operating<0?'cash-out':latest.operating>0?'cash-in':''}>{money(latest.operating)}</strong> · Patrocínios em dinheiro menos folha e viagens.</p>}
       <p>Patrocínios ativos <strong>{active.length}/2</strong> · Investido em instalações <strong>{money(data.facilityInvestment)}</strong></p>
       {data.outstanding>0&&<p role="alert">Salários em atraso: {money(data.outstanding)}. Contratações permanecem bloqueadas até regularizar a folha.</p>}
       <button onClick={onCalendar}>Consultar pagamentos de salários →</button>
       <button onClick={()=>setTab('Patrocínios')}>Negociar patrocínio →</button>
       <button onClick={()=>setTab('Instalações')}>Visitar sede →</button>
     </section>
     </div>}
     {tab==='Planejamento'&&<>
     {cashChart}
     {study&&<section className="panel"><h2>Viabilidade de expansão para {modalityLabel(target)}</h2>
       <p><strong>{study.viable?'Há margem inicial para estudar a expansão.':'Adie a expansão e reforce o caixa.'}</strong></p>
       <p>Custo inicial estimado {money(study.initial)} · Equipamentos {money(study.equipment)} · Instalações {money(study.infrastructure)}</p>
       <p>Folha adicional de cinco atletas {money(study.payroll)} por mês · Reserva de três meses {money(study.reserve)}.</p>
       <p>Menor margem em 90 dias <strong className={study.remaining<0?'cash-out':'cash-in'}>{money(study.remaining)}</strong> · Saldo estimado ao final <strong>{money(study.projected90)}</strong></p>
       <details><summary>Como calculamos o cenário</summary>
       <p>Cinco atletas de Overall 50 · assinatura {money(study.initial-study.infrastructure-study.equipment)}. Dos cinco kits intermediários, {study.reusable} já estão livres. {study.infrastructure?'Incluímos o primeiro nível de treino.':'A sala de treino é compartilhada.'}</p>
       <p>Reservamos três folhas adicionais hoje e aplicamos os vencimentos atuais, inclusive atrasos, uma vez. Sem receita da nova divisão. Equipe técnica adicional, calendário e viagens sem custo confirmado ficam fora. Esta consulta não abre uma divisão.</p></details>
     </section>}
     </>}
     {tab==='Patrocínios'&&<section className="panel"><h2>Patrocínios · {active.length}/2 ativos</h2>
       <div className="brand-scores"><div><strong>{data.recognition}/100</strong><b>Reconhecimento comercial</b><span>Tempo de atividade, exposição e parcerias influenciam as ofertas.</span></div>
       <div><strong>{data.reputation}/100</strong><b>Reputação competitiva</b><span>Resultados premiados elevam a reputação usada pelas marcas.</span></div></div>
       {data.brandSources&&<p className="muted">Exposição ponderada em jogos oficiais · {data.brandSources.exposure} pontos · {data.brandSources.partners} marcas parceiras no histórico · Popularidade global e regional · ajuste de {data.brandSources.popularity} pontos.</p>}
       {reliance!==null&&<p>O maior patrocinador representa <strong>{reliance}%</strong> da receita em dinheiro por ciclo dos contratos ativos.</p>}
       {!!expiring.length&&<p role="status">Encerram em até 30 dias: {expiring.map(s=>s.company).join(', ')}.</p>}
       <p>As marcas avaliam a organização a cada 30 dias. Pode haver ciclos sem propostas. Resultados e exposição aumentam o valor dos contratos e o tamanho dos kits. A última parcela é proporcional. Produtos entram no inventário uma vez e só ajudam no treino quando equipados.</p>
       <h3>Contratos ativos</h3>{!active.length&&<p>Nenhum patrocinador ativo.</p>}
       <div className="finance-cards">{active.map(s=><article key={s.id}><SponsorName offer={s}/><p><strong>{sponsorValue(s)}</strong></p>
         <p>{formatCareerDay(s.accepted_day)} – {formatCareerDay(s.accepted_day+s.duration-1)}</p>
         <p>{sponsorFit(s.id)}</p>
         {sponsorKit(s.id)&&<p>Equipamentos entregues na assinatura.</p>}
         {sponsorCashOnlyValue(s.id,s.payment)>0&&(career.day>=s.accepted_day+s.duration-1?<p>Última parcela processada.</p>:<p>Próximo vencimento: {formatCareerDay(Math.min(s.accepted_day+Math.floor((career.day-s.accepted_day+1)/30)*30+29,s.accepted_day+s.duration-1))}</p>)}
       </article>)}</div>
       <h3>Propostas disponíveis</h3>
       {sponsorId&&!offers.some(s=>s.id===sponsorId)&&<p role="status">Proposta encerrada ou já respondida.</p>}{!offers.length&&<p>Nenhuma proposta disponível neste momento. Novas oportunidades são verificadas a cada ciclo de 30 dias.</p>}
       <div className="finance-cards sponsor-offers">{offers.map(s=>{
         const kit=equipmentCatalog.find(item=>item.id===sponsorKit(s.id));
         const cash=sponsorCashOnlyValue(s.id,s.payment);
         const total=paymentPeriods(1,s.duration,0,s.duration).reduce((sum,p)=>sum+Math.round(cash*(p.day-p.start+1)/30),0);
         return <article key={s.id} ref={s.id===sponsorId?focusSponsor:undefined} data-requested={s.id===sponsorId} className={kit?'product-contract':'cash-contract'}>{s.id===sponsorId&&<b>Proposta selecionada</b>}<SponsorName offer={s}/>
         <div className="offer-terms"><span>{kit?cash?'Dinheiro + produtos':'Somente produtos':'Patrocínio financeiro'} · {s.duration} dias</span>
         <strong>{cash?money(cash)+' / 30 dias':sponsorKitCount(s.id)+' kits exclusivos'}</strong>
         <small>{cash?money(total)+' em todo o contrato':'Sem pagamento em dinheiro'}</small></div>
         {kit&&<div className="offer-kit"><EquipmentArt item={kit}/><b>{sponsorKitCount(s.id)} × {kit.name}</b></div>}
         {sponsorKit(s.id)&&<p>Na assinatura · mouse, teclado e headset por kit. Kits Elite equivalentes custam {money(sponsorKitCount(s.id)*(equipmentCatalog.find(item=>item.mode===career.mode&&item.tier===4&&item.slots.length>1)?.price??0))} na loja. Esse valor não entra no caixa.</p>}
         <p className="muted">{sponsorFit(s.id)}</p>
         <p>Reputação mínima {s.min_reputation} · Proposta até {formatCareerDay(s.expires_day)}</p>
         <div className="offer-buttons"><button className="primary" disabled={busy||active.length>=2||data.reputation<s.min_reputation} onClick={()=>{
           if(!window.confirm(`Assinar com ${s.company} por ${s.duration} dias? O contrato ocupa uma vaga de patrocínio.`))return;
           void perform(async()=>{
             await onUpdated(await acceptSponsorship(career.id,s.id));
           },'Patrocínio de '+s.company+' aceito.');
         }}>Aceitar</button>
         <button disabled={busy} onClick={()=>void perform(async()=>{await rejectSponsorship(career.id,s.id);},'Proposta recusada.')}>Recusar</button></div>
       </article>})}</div>
       {!!history.length&&<details><summary>Histórico de propostas e contratos</summary><ul>{history.map(s=><li key={s.id}>{s.company} · {s.state==='accepted'?'Encerrado':s.state==='rejected'?'Recusada':'Expirada'} · {sponsorValue(s)} · {s.duration} dias</li>)}</ul></details>}
     </section>}
     {tab==='Instalações'&&<Headquarters career={career} data={data}>
       <div className="finance-cards">{(Object.keys(facilityDefinitions) as FacilityKind[]).map(kind=>{
         const definition=facilityDefinitions[kind],level=data.facilities.find(f=>f.kind===kind)?.level??0,cost=definition.costs[level];
         const last=data.facilities.find(row=>row.kind===kind)?.upgraded_day;
         return <article key={kind}><h3>{definition.name}</h3><p><strong>Nível {level}/3</strong></p><p>{definition.description}</p>
           {last&&<p>Último investimento · {formatCareerDay(last)}</p>}
           {level<3?<><p>Próximo nível: {money(cost)}</p><button disabled={busy||data.balance<cost} onClick={()=>{
             if(!window.confirm(`Melhorar ${definition.name} para o nível ${level+1} por ${money(cost)}? O valor será debitado do caixa.`))return;
             void perform(async()=>{
               await onUpdated(await improveFacility(career.id,kind,level));
             },definition.name+' melhorado para o nível '+(level+1)+'.');
           }}>Melhorar para nível {level+1}</button>{data.balance<cost&&<p className="muted">Saldo insuficiente.</p>}</>:<p>Nível máximo atingido.</p>}
         </article>;
       })}</div>
     </Headquarters>}
     {tab==='Receitas e despesas'&&<>
     <section className="panel player-table">
       <div className="players-heading"><h2>Movimentações da temporada</h2><label>Período<select value={season} onChange={e=>{setSeason(Number(e.target.value));setPage(0);}}>
         <option value={0}>Temporada atual</option>{data.seasons.map(s=><option key={s.number} value={s.number}>{s.year} · Temporada {s.number}</option>)}
       </select></label></div>
       <p>{formatCareerDay(data.periodStart)} a {formatCareerDay(data.periodEnd)} · Receitas {money(data.income)} · Despesas {money(data.expenses)} · Resultado {money(data.result)}</p>
       <p className="muted">Valores efetivamente recebidos ou pagos. Salários antigos recuperados usam o vencimento como referência.</p>
       {!data.transactions.length&&<p>Nenhuma movimentação neste período.</p>}
       {!!entries.length&&<><div className="ledger-tools"><label>Categoria<select aria-label="Filtrar categoria" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>
       <option value="">Todas</option>{Object.entries(categories).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
       <label>Modalidade<select value={scope} onChange={e=>{setScope(e.target.value);setPage(0);}}><option value="">Todas</option>{['MOBA','FPS','Organização'].map(key=><option key={key}>{key}</option>)}</select></label>
       <strong>{filtered.length} lançamentos · Resultado {money(filtered.reduce((sum,row)=>sum+row.amount,0))}</strong></div>
       <p className="muted">Organização inclui despesas compartilhadas e lançamentos sem modalidade registrada.</p>
       <table><thead><tr><th>Data</th><th>Tipo</th><th>Modalidade</th><th>Descrição</th><th>Valor</th></tr></thead><tbody>
         {filtered.slice(currentPage*20,(currentPage+1)*20).map(row=><tr key={row.event_key}><td>{formatCareerDay(row.day)}</td><td>{categories[row.category]}</td><td>{row.scope}</td><td>{row.description.replace(/atleta (-?\d+)/g,(_match,id)=>names.get(Number(id))??'atleta '+id)}</td><td className={row.amount>0?'cash-in':'cash-out'}>{row.amount>0?'+':''}{money(row.amount)}</td></tr>)}
       </tbody></table><footer><button disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>← Anterior</button><span>Página {currentPage+1} de {Math.max(1,Math.ceil(filtered.length/20))}</span><button disabled={(currentPage+1)*20>=filtered.length} onClick={()=>setPage(currentPage+1)}>Próxima →</button></footer></>}
     </section>
     <details className="panel"><summary>Histórico recente de investimentos</summary>
       {data.investments?.length?<ul>{data.investments.map(item=><li key={item.event_key}>{formatCareerDay(item.day)} · {item.description} · {money(-item.amount)}</li>)}</ul>:<p>Nenhum investimento em instalações ou equipamentos registrado.</p>}
     </details>
     </>}
   </>}
 </>;
}
