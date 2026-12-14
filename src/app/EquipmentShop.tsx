import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useRef,useState} from 'react';
import {equipmentCatalog,equipmentCategories,equipmentCollections,equipmentQuality,setupTraining,setupTrainingLimit,type EquipmentCategory,type EquipmentProduct} from '../game-core/equipment';
import './equipment-shop.css';
import type {Career} from '../game-core/career';
import type {Player} from '../game-core/recruitment';
import {assignEquipment,buyEquipment,listFinances,type FinanceState} from '../persistence/repository';
import {money} from './Players';
import {PlayerPortrait} from './PlayerPortrait';
import {EquipmentArt,EquipmentCategoryIcon} from './EquipmentArt';

const sections=['Loja','Inventário','Setups','Fornecedores'] as const;
const categories=Object.entries(equipmentCategories) as [EquipmentCategory,string][];
const percent=(value:number)=>(100*value).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
const equipmentMoney=(cents:number)=>cents%100?'$ '+(cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):money(cents);
const priceLabel=(item:EquipmentProduct)=>item.price?equipmentMoney(item.price):'Patrocínio';
const productType=(item:EquipmentProduct)=>item.slots.length>1?'Kit de periféricos':equipmentCategories[item.slots[0]];
const benefit=(item:EquipmentProduct)=>item.training?('+'+percent(item.training/6)):'Sem bônus';
const priceCeilings=[15000,50000,150000,400000] as const;
const windowDisplay=['mouse-1','mouse-2','mouse-3','mouse-4','keyboard-3','headset-4','monitor-3','computer-4','chair-2','5','mouse-3-lan','keyboard-3-lan'];
const pageSize=12;
const supplierProfiles:Record<string,{initials:string;color:string;specialty:string;description:string}>={
 ArcForge:{initials:'AF',color:'#ff687e',specialty:'Mouse e kits',description:'Periféricos de precisão com conchas moldadas, comandos táteis e séries especiais de competição.'},
 'Loom Input':{initials:'LI',color:'#6ad9d6',specialty:'Teclados e kits',description:'Teclados modulares, de membranas econômicas a placas usinadas e layouts divididos.'},
 Sonara:{initials:'SO',color:'#c4a0ff',specialty:'Headsets',description:'Áudio para equipes, com foco em encaixe das conchas, articulação da haste e conforto nas sessões longas.'},
 Lumera:{initials:'LU',color:'#87c4ff',specialty:'Monitores',description:'Painéis de treino e telas competitivas com bases compactas, ajustes de altura e formatos panorâmicos.'},
 'Núcleo Systems':{initials:'NS',color:'#f5be76',specialty:'Computadores',description:'Torres e gabinetes compactos, com linhas que evoluem de frentes ventiladas para câmaras duplas com vidro.'},
 'Vértice Seat':{initials:'VS',color:'#9ed99e',specialty:'Cadeiras',description:'Mobiliário de treino que combina espuma, encosto em tela e ajustes ergonômicos nas linhas superiores.'},
 'Bancada LAN':{initials:'BL',color:'#ffa981',specialty:'Equipamentos de arena',description:'Linha voltada a bancadas compartilhadas, com encaixes compactos e peças fáceis de transportar.'},
 'Maré Oficina':{initials:'MO',color:'#ff9286',specialty:'Coleção Coral',description:'Carcaças coral e creme, superfícies táteis e controles de fácil identificação.'},
 'Azulito Works':{initials:'AW',color:'#86b5ff',specialty:'Coleção Cobalto',description:'Design de bancada em azul-cobalto e branco, com acabamentos lisos e contrastes nítidos.'},
 'Vitra Volt':{initials:'VV',color:'#c2f06c',specialty:'Coleção Íon',description:'Linha de competição em grafite e verde-lima, com formas angulares e detalhes iluminados.'},
 'Broto Studio':{initials:'BS',color:'#a7e1bf',specialty:'Coleção Pistache',description:'Equipamentos de entrada em menta e marfim, com construção simples para começar o setup.'},
 'Forja Oito':{initials:'FO',color:'#ffc486',specialty:'Coleção Brasa',description:'Equipamentos em carvão e âmbar, com peças robustas e acabamentos inspirados em metal escovado.'},
 'Lila Circuit':{initials:'LC',color:'#dfafff',specialty:'Coleção Ametista',description:'Linha premium em lavanda e prata, com superfícies metálicas e iluminação nos pontos de controle.'},
};
const suppliers=[...new Set(equipmentCatalog.map(item=>item.manufacturer))].sort((a,b)=>
 Number(!!supplierProfiles[b])-Number(!!supplierProfiles[a])||a.localeCompare(b,'pt-BR'));
function displayOrder(item:EquipmentProduct){
 const index=windowDisplay.indexOf(item.id.slice(item.mode.length+1));
 return index<0?windowDisplay.length:index;
}

export function EquipmentStore({career,players,onUpdated}:{career:Career;players:Player[];onUpdated:(career:Career)=>Promise<void>}){
 const inFlight=useRef(false);
 const [data,setData]=useState<FinanceState|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;listFinances(career.id).then(value=>{if(active)setData(value);}).catch(reason=>{if(active)setError(String(reason));});return()=>{active=false;};},[career]);
 const perform=async(action:()=>Promise<Career>,success:string)=>{
   if(inFlight.current)return;
   inFlight.current=true;
   setBusy(true);setError('');setMessage('');
   try{await onUpdated(await action());setData(await listFinances(career.id));setMessage(success);}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{inFlight.current=false;setBusy(false);}
 };
 return <>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
   {data?<EquipmentShop data={data} career={career} players={players} busy={busy}
     buy={(sku,quantity)=>{
       const product=equipmentCatalog.find(item=>item.id===sku);
       if(!product||inFlight.current)return;
       const cost=product.price*quantity;
       if(window.confirm(`Comprar ${quantity} × ${product.name} por ${equipmentMoney(cost)}?\nSaldo após a compra: ${equipmentMoney(data.balance-cost)}`))
         void perform(()=>buyEquipment(career.id,sku,quantity,product.price),`${quantity} × ${product.name} no inventário. Atribua as peças em Setups.`);
     }}
     assign={(player,category,sku)=>void perform(()=>assignEquipment(career.id,player,category,sku),'Setup atualizado.')}/>
   :!error&&<p role="status">Carregando loja…</p>}
 </>;
}

export function EquipmentShop({data,career,players,busy,buy,assign}:{data:FinanceState;career:Career;players:Player[];busy:boolean;
 buy:(sku:string,quantity:number)=>void;assign:(player:number,category:EquipmentCategory,sku:string)=>void}){
 const [view,setView]=useState<typeof sections[number]>('Loja');
 const [category,setCategory]=useState<EquipmentCategory|'kits'|''>(''),[tier,setTier]=useState(''),[selected,setSelected]=useState(0);
 const [mode,setMode]=useState(career.mode),[productId,setProduct]=useState(()=>career.mode.toLowerCase()+'-mouse-3');
 const [price,setPrice]=useState(''),[order,setOrder]=useState(''),[comparison,setComparison]=useState('');
 const [collection,setCollection]=useState('');
 const [page,setPage]=useState(0);
 const [quantity,setQuantity]=useState(1);
 const [equippedAthlete,setEquippedAthlete]=useState<number|null>(null);
 const detailRef=useRef<HTMLElement>(null);
 const owned=new Set(data.equipmentPlayers??[]);
 const roster=players.filter(player=>owned.has(player.id)&&!player.status);
 const athlete=roster.find(player=>player.id===selected)??roster[0];
 const items=equipmentCatalog.filter(item=>item.mode===career.mode);
 const taken=data.setups??[];
 const count=(id:string)=>data.equipment?.find(row=>row.sku===id)?.quantity??0;
 const available=(sku:string,slot:EquipmentCategory)=>count(sku)-taken.filter(row=>row.sku===sku&&row.category===slot).length;
 const visible=(view==='Loja'?equipmentCatalog.filter(item=>!mode||item.mode===mode):items)
   .filter(item=>(view!=='Loja'||!collection||item.manufacturer===collection)&&
     (!category||(category==='kits'?item.slots.length>1:item.slots.length===1&&item.slots[0]===category))&&(!tier||String(item.tier)===tier)&&
     (view==='Inventário'?count(item.id)>0:!price||(price==='sponsor'?!item.price:item.price>0&&item.price<=Number(price))))
   .sort((a,b)=>order==='ascending'?(a.price||Infinity)-(b.price||Infinity)||a.tier-b.tier:
     order==='descending'?b.price-a.price||a.tier-b.tier:order==='quality'?a.tier-b.tier||a.price-b.price:
       category==='kits'?a.tier-b.tier||a.price-b.price:
       category?Number(a.id.split('-').length>3)-Number(b.id.split('-').length>3)||a.tier-b.tier||a.price-b.price:
       displayOrder(a)-displayOrder(b));
 const pageCount=Math.ceil(visible.length/pageSize),activePage=Math.min(page,Math.max(0,pageCount-1));
 const shelf=visible.slice(activePage*pageSize,(activePage+1)*pageSize);
 const selectedProduct=shelf.find(item=>item.id===productId)??shelf[0];
 useEffect(()=>{setQuantity(1);},[selectedProduct?.id,view,data.equipment]);
 useEffect(()=>{setPage(0);},[view,category,mode,collection,tier,price,order]);
 const comparables=equipmentCatalog.filter(product=>selectedProduct&&product.id!==selectedProduct.id&&product.mode===selectedProduct.mode&&
   product.slots.join(',')===selectedProduct.slots.join(','));
 const compared=comparables.find(product=>product.id===comparison);
 const equipmentOwners=selectedProduct?roster.filter(player=>player.mode===selectedProduct.mode&&
   taken.some(row=>row.player_id===player.id&&selectedProduct.slots.includes(row.category))):[];
 const equippedOwner=equipmentOwners.find(player=>player.id===equippedAthlete)??equipmentOwners[0];
 const equippedProducts=equippedOwner&&selectedProduct?selectedProduct.slots.flatMap(slot=>{
   const assignment=taken.find(row=>row.player_id===equippedOwner.id&&row.category===slot);
   const product=equipmentCatalog.find(item=>item.id===assignment?.sku);
   return product?[{slot,product}]:[];
 }):[];
 const selectProduct=(id:string)=>{
   setProduct(id);setComparison('');
   const panel=detailRef.current,shop=panel?.closest('.equipment-shop');
   if(shop&&shop.clientWidth<760)panel?.scrollIntoView({block:'nearest'});
 };
 const browseSupplier=(brand:string)=>{
   setCollection(brand);setProduct('');setTier('');setPrice('');setCategory('');setView('Loja');
 };
 const detail=(item:EquipmentProduct)=>{
   const capacity=Math.max(0,10-count(item.id));
   const units=Math.min(quantity,capacity||1),cost=units*item.price;
   const reason=item.mode!==career.mode?'Compra restrita à divisão de '+modalityLabel(career.mode)+'.':
     !capacity?'Limite de dez unidades atingido.':data.balance<cost?'Caixa insuficiente.':'';
   return <article ref={detailRef} className="shop-detail" aria-label="Detalhes do produto" data-tier={item.tier}>
     <div className="shop-detail-art" data-slot={item.slots.length===1?item.slots[0]:'kit'}>
       <EquipmentArt item={item} priority/><span className="shop-quality" data-tier={item.tier}>{item.label}</span>
     </div>
     <div className="shop-detail-copy">
       <span className="shop-maker">{item.manufacturer}</span><h3>{item.name}</h3><p className="shop-product-meta">{productType(item)} · {modalityLabel(item.mode)}</p>
       <p>{item.description}</p>
       <dl><div><dt>Eficiência de treino por peça atribuída</dt><dd>{benefit(item)}</dd></div>
         <div><dt>Total da organização</dt><dd>{count(item.id)} {count(item.id)===1?'unidade':'unidades'}</dd></div>
         {item.slots.map(slot=><div key={slot}><dt>{equipmentCategories[slot]} para atribuir</dt><dd>{available(item.id,slot)}</dd></div>)}
       </dl>
       <div className="shop-buy">
         {item.price>0&&capacity>0&&item.mode===career.mode&&<label className="shop-quantity">Quantidade
           <select disabled={busy} value={units} onChange={event=>setQuantity(Number(event.target.value))}>
             {Array.from({length:capacity},(_,index)=><option key={index} value={index+1}>{index+1}</option>)}
           </select><small>{priceLabel(item)} por unidade</small>
         </label>}
         <strong>{item.price?equipmentMoney(cost):priceLabel(item)}</strong>
         {item.price>0?<button className="primary" disabled={busy||!!reason} onClick={event=>{if((event?.detail??0)<2)buy(item.id,units);}}>{busy?'Processando…':'Comprar equipamento'}</button>:
           <span>Entregue por patrocinadores.</span>}
         {!!item.price&&reason&&<span>{reason}</span>}
       </div>
       <ol className="shop-quality-scale" aria-label="Níveis de qualidade">{equipmentQuality.map(([level,label])=><li key={level} title={label}
         data-tier={level} aria-current={item.tier===level?'step':undefined}><span>{level}</span><span>{label}</span></li>)}</ol>
       {comparables.length>0&&<details className="shop-comparison">
         <summary>Comparar modelos</summary>
         <label>Segundo modelo<select aria-label="Segundo modelo" value={compared?.id??''} onChange={event=>setComparison(event.target.value)}>
           <option value="">Selecione um equipamento</option>
           {comparables.map(product=><option key={product.id} value={product.id}>{product.name} · {product.label}</option>)}
         </select></label>
         {compared&&<table><thead><tr><th scope="col">Item</th><th scope="col">{item.name}</th><th scope="col">{compared.name}</th></tr></thead>
           <tbody>{[['Qualidade',item.label,compared.label],['Preço',priceLabel(item),priceLabel(compared)],['Treino por peça',benefit(item),benefit(compared)],['Possuídos',count(item.id),count(compared.id)]]
             .map(([label,left,right])=><tr key={label}><th scope="row">{label}</th><td>{left}</td><td>{right}</td></tr>)}</tbody>
         </table>}
       </details>}
       {equippedOwner&&<details className="shop-comparison">
         <summary>Comparar com o setup de {equippedOwner.nickname}</summary>
         {equipmentOwners.length>1&&<label>Atleta do setup<select value={equippedOwner.id}
           onChange={event=>setEquippedAthlete(Number(event.target.value))}>
           {equipmentOwners.map(player=><option key={player.id} value={player.id}>{player.nickname}</option>)}
         </select></label>}
         <table>
           <thead><tr><th scope="col">Peça equipada</th><th scope="col">Treino atual</th><th scope="col">Com este item</th></tr></thead>
           <tbody>{equippedProducts.map(({slot,product})=><tr key={slot}>
             <th scope="row">{equipmentCategories[slot]}<small>{product.name}</small></th>
             <td>{benefit(product)}</td><td>{benefit(item)}</td>
           </tr>)}</tbody>
         </table>
       </details>}
     </div>
   </article>;
 };
 return <section className="panel equipment-shop">
   <div className="equipment-heading">
     <div><p>Divisão ativa · {modalityLabel(career.mode)}</p><h1>Loja de Equipamentos</h1></div>
     <div className="shop-wallet"><small>Saldo em caixa</small><strong>{equipmentMoney(data.balance)}</strong></div>
   </div>
   <nav className="event-tabs" aria-label="Seções de equipamentos">{sections.map(item=><button key={item} aria-pressed={item===view} onClick={()=>setView(item)}>{item}</button>)}</nav>
   {view==='Setups'?athlete?<div className="setup-board">
     <div className="setup-player"><PlayerPortrait index={athlete.portraitIndex}/><label>Atleta<select value={athlete.id} onChange={event=>setSelected(Number(event.target.value))}>
       {roster.map(player=><option key={player.id} value={player.id}>{player.nickname}</option>)}
     </select></label><small>{modalityLabel(athlete.mode)} · {categories.filter(([slot])=>taken.some(row=>row.player_id===athlete.id&&row.category===slot)).length}/{categories.length} peças equipadas</small>
       <strong>+{percent(setupTraining(athlete.mode,taken,athlete.id))} de eficiência de treino</strong>
       <progress aria-label="Eficiência do setup em relação ao limite de treino" value={setupTraining(athlete.mode,taken,athlete.id)} max={setupTrainingLimit}/>
       <small>Limite de {percent(setupTrainingLimit)} por atleta, sem aumento direto de Overall. Para transferir uma peça, selecione “Padrão do clube” e depois equipe o outro atleta.</small>
     </div>
     <div className="setup-slots">{categories.map(([slot,label])=>{
       const assigned=taken.find(row=>row.player_id===athlete.id&&row.category===slot);
       const product=equipmentCatalog.find(item=>item.id===assigned?.sku);
       const choices=equipmentCatalog.filter(item=>item.mode===athlete.mode&&item.slots.includes(slot)&&(available(item.id,slot)>0||item.id===assigned?.sku));
       const change=(sku:string)=>{
         const next=choices.find(item=>item.id===sku);
         const preview=taken.filter(row=>row.player_id!==athlete.id||row.category!==slot);
         if(next)preview.push({player_id:athlete.id,category:slot,sku,unit:1});
         const before=percent(setupTraining(athlete.mode,taken,athlete.id)),after=percent(setupTraining(athlete.mode,preview,athlete.id));
         if(window.confirm(`${athlete.nickname} · ${label}\n${product?.name??'Padrão do clube'} → ${next?.name??'Padrão do clube'}\nEficiência de treino do setup: +${before} → +${after}${product?'\nA peça atual volta ao estoque.':''}`))assign(athlete.id,slot,sku);
       };
       return <div key={slot} className="setup-piece">
         <div className="setup-visual">{product?<EquipmentArt item={product}/>:<EquipmentCategoryIcon category={slot}/>}</div>
         <span><EquipmentCategoryIcon category={slot}/>{label}</span>
         <strong>{product?product.name+' · nº '+assigned?.unit:'Padrão do clube'}</strong>
         <select aria-label={label} disabled={busy||(!choices.length&&!assigned)} value={assigned?.sku??''} onChange={event=>change(event.target.value)}>
         <option value="">Padrão do clube</option>{choices.map(item=><option key={item.id} value={item.id}>{item.name} · {item.id===assigned?.sku?'Em uso':benefit(item)+' · '+available(item.id,slot)+' livres'}</option>)}
       </select><small>{product?product.manufacturer+' · '+product.label+' · '+benefit(product):choices.length?'Peças disponíveis para equipar':'Sem peça livre para esta modalidade'}</small>
       <button type="button" aria-label={'Buscar '+label+' na loja'} onClick={()=>{
         setMode(athlete.mode);setCategory(slot);setPrice('');setTier('');setCollection('');setOrder('');setPage(0);
         setEquippedAthlete(athlete.id);setProduct(product?.id??'');setComparison('');setView('Loja');
       }}>{product?'Comparar na loja':'Buscar na loja'} →</button></div>;
     })}</div>
   </div>:<p>Contrate um atleta para montar o primeiro setup.</p>:view==='Fornecedores'?<section className="shop-suppliers">
     <h2>Fornecedores</h2>
     <div className="shop-supplier-grid">{suppliers.map(name=>{
       const profile=supplierProfiles[name],line=equipmentCollections.find(item=>item.brand===name);
       const products=equipmentCatalog.filter(item=>item.manufacturer===name&&(!mode||item.mode===mode));
       return <article key={name}>
         <span className="shop-supplier-mark" aria-hidden="true" style={{color:profile?.color}}>
           {profile?.initials??name.split(' ').slice(0,2).map(word=>word[0]).join('')}
         </span>
         <h3>{name}</h3><small>{profile?.specialty??(line?'Coleção '+line.line:'Equipamentos e acessórios')}</small>
         {profile&&<p>{profile.description}</p>}
         <button aria-label={'Ver produtos de '+name} onClick={()=>browseSupplier(name)}>Ver {products.length} modelos</button>
       </article>;
     })}</div>
   </section>:<>
     <div className={view==='Loja'?'shop-catalog':'shop-inventory'}>
     <div className="shop-shelves">
     <nav className="shop-categories" aria-label="Categorias de equipamentos">
       <button aria-pressed={!category} onClick={()=>setCategory('')}><EquipmentCategoryIcon category="all"/>Todos</button>
       {categories.map(([slot,label])=><button key={slot} aria-pressed={category===slot} onClick={()=>setCategory(slot)}><EquipmentCategoryIcon category={slot}/>{label}</button>)}
       <button aria-pressed={category==='kits'} onClick={()=>setCategory('kits')}>Kits</button>
     </nav>
     {view==='Loja'&&<details className="shop-collections-picker">
       <summary>Coleções e marcas</summary>
       <div className="shop-collections" aria-label="Coleções por marca">{equipmentCollections.map(line=>
       <button key={line.id} data-line={line.id} aria-pressed={collection===line.brand} onClick={()=>browseSupplier(collection===line.brand?'':line.brand)}>
         <img src={import.meta.env.BASE_URL+'assets/equipment/catalog/'+line.cover+'-'+line.id+'.jpg'} alt=""/>
         <span><small>{line.brand}</small><strong>{line.line}</strong></span>
       </button>)}</div>
     </details>}
     <div className="shop-range"><h2>{view==='Inventário'?'Meu inventário':collection|| (category==='kits'?'Kits':category?equipmentCategories[category]:'Catálogo completo')}</h2><span>{visible.length} modelos</span>
       {view==='Loja'&&collection&&<button onClick={()=>setCollection('')}>Ver todas as marcas</button>}</div>
     <div className="world-filters shop-filters">{view==='Loja'&&<>
       <label>Modalidade<select value={mode} onChange={event=>setMode(event.target.value)}><option value="">Todas</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>
       <label>Preço<select aria-label="Preço" value={price} onChange={event=>setPrice(event.target.value)}><option value="">Qualquer preço</option>
         {priceCeilings.map(max=><option key={max} value={max}>Até {money(max)}</option>)}<option value="sponsor">Só patrocínio</option></select></label>
       <label>Ordenação<select value={order} onChange={event=>setOrder(event.target.value)}><option value="">Vitrine</option><option value="quality">Por qualidade</option><option value="ascending">Menor preço</option><option value="descending">Maior preço</option></select></label>
     </>}
       <label>Qualidade<select value={tier} onChange={event=>setTier(event.target.value)}><option value="">Todas</option>{equipmentQuality.map(([level,label])=><option key={level} value={level}>{label}</option>)}</select></label></div>
     {!visible.length&&<p>Nenhum equipamento para estes filtros.</p>}
     {view==='Loja'?<div className="shop-product-list">{shelf.map((item,index)=>
       <button key={item.id} className="shop-product" data-tier={item.tier} aria-pressed={item.id===selectedProduct?.id} onClick={()=>selectProduct(item.id)}>
         <span className="shop-card-visual">
           <EquipmentArt item={item} priority={index<4}/>
           <span className="shop-card-badges"><span className="shop-quality" data-tier={item.tier}>{item.label}</span>
             {count(item.id)>0&&<span className="shop-owned">{count(item.id)} no clube</span>}</span>
         </span>
         <span className="shop-card-copy">
           <span className="shop-maker">{item.manufacturer}</span><strong>{item.name}</strong><small>{productType(item)} · {modalityLabel(item.mode)}</small>
           <span className="shop-card-bottom"><b>{priceLabel(item)}</b><small>{benefit(item)} treino/peça</small></span>
         </span>
       </button>)}</div>:
     <div className="finance-cards equipment-products">{shelf.map(item=><article key={item.id} data-tier={item.tier}>
       <EquipmentArt item={item}/>
       <span className="equipment-tag">{item.slots.map(slot=>equipmentCategories[slot]).join(' · ')}</span>
       <h3>{item.name}</h3><p>{item.manufacturer} · {item.label}</p>
       <p>{item.description} {item.training?benefit(item)+' de treino por peça atribuída.':' Sem bônus de treino.'}</p>
       <p>{count(item.id)} no clube · {item.price?'Compra':'Patrocínio'}</p>
       {item.slots.map(slot=><p key={slot}>{equipmentCategories[slot]} · Em estoque: {available(item.id,slot)} · Em uso: {count(item.id)-available(item.id,slot)}</p>)}
     </article>)}</div>}
     {pageCount>1&&<nav className="shop-pagination" aria-label="Páginas de equipamentos">
       <button onClick={()=>setPage(activePage-1)} disabled={!activePage}>Anterior</button>
       <span>Página {activePage+1} de {pageCount}</span>
       <button onClick={()=>setPage(activePage+1)} disabled={activePage+1>=pageCount}>Próxima</button>
     </nav>}
     </div>
     {view==='Loja'&&selectedProduct&&detail(selectedProduct)}
     </div>
   </>}
   <section className="shop-coverage"><div className="players-heading"><h2>Equipe equipada</h2><button onClick={()=>setView('Setups')}>Ver setups</button></div>
     {roster.length?<ul>{categories.map(([slot,label])=>{
       const equipped=roster.filter(player=>taken.some(row=>row.player_id===player.id&&row.category===slot)).length;
       return <li key={slot}><span>{label}</span><progress aria-label={label+' atribuído'} value={equipped} max={roster.length}/><strong>{equipped}/{roster.length}</strong></li>;
     })}</ul>:<p>Sem atletas no elenco.</p>}
   </section>
 </section>;
}
