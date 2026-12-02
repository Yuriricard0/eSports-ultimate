import {modalityLabel,modalityOptions} from '../game-core/modalities';
import {useEffect,useRef,useState} from 'react';
import {equipmentCatalog,equipmentCategories,equipmentCollections,equipmentQuality,setupTraining,type EquipmentCategory,type EquipmentProduct} from '../game-core/equipment';
import type {Career} from '../game-core/career';
import type {Player} from '../game-core/recruitment';
import {assignEquipment,buyEquipment,listFinances,type FinanceState} from '../persistence/repository';
import {money} from './Players';
import {PlayerPortrait} from './PlayerPortrait';
import {EquipmentArt,EquipmentCategoryIcon} from './EquipmentArt';

const sections=['Loja','Inventário','Setups'] as const;
const categories=Object.entries(equipmentCategories) as [EquipmentCategory,string][];
const percent=(value:number)=>(100*value).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
const priceLabel=(item:EquipmentProduct)=>item.price?money(item.price):'Patrocínio';
const productType=(item:EquipmentProduct)=>item.slots.length>1?'Kit de periféricos':equipmentCategories[item.slots[0]];
const benefit=(item:EquipmentProduct)=>item.training?('+'+percent(item.training/6)):'Sem bônus';
const priceCeilings=[15000,50000,150000,400000] as const;
const windowDisplay=['mouse-3-lan','keyboard-3-lan','headset-2-lan','monitor-4-lan','computer-4-lan','chair-2-lan','mouse-2-coral','keyboard-3-cobalt','headset-4-acid','monitor-1-mint','computer-3-amber','chair-4-violet','mouse-1'];
function displayOrder(item:EquipmentProduct){
 const index=windowDisplay.indexOf(item.id.slice(item.mode.length+1));
 return index<0?windowDisplay.length:index;
}

export function EquipmentStore({career,players,onUpdated}:{career:Career;players:Player[];onUpdated:(career:Career)=>Promise<void>}){
 const [data,setData]=useState<FinanceState|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;listFinances(career.id).then(value=>{if(active)setData(value);}).catch(reason=>{if(active)setError(String(reason));});return()=>{active=false;};},[career]);
 const perform=async(action:()=>Promise<Career>,success:string)=>{
   if(busy)return;
   setBusy(true);setError('');setMessage('');
   try{await onUpdated(await action());setData(await listFinances(career.id));setMessage(success);}
   catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
   finally{setBusy(false);}
 };
 return <>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
   {data?<EquipmentShop data={data} career={career} players={players} busy={busy}
     buy={sku=>{
       const product=equipmentCatalog.find(item=>item.id===sku);
       if(product&&window.confirm(`Comprar ${product.name} por ${money(product.price)}?`))
         void perform(()=>buyEquipment(career.id,sku,1),'Equipamento adicionado ao inventário.');
     }}
     assign={(player,category,sku)=>void perform(()=>assignEquipment(career.id,player,category,sku),'Setup atualizado.')}/>
   :!error&&<p role="status">Carregando loja…</p>}
 </>;
}

export function EquipmentShop({data,career,players,busy,buy,assign}:{data:FinanceState;career:Career;players:Player[];busy:boolean;
 buy:(sku:string)=>void;assign:(player:number,category:EquipmentCategory,sku:string)=>void}){
 const [view,setView]=useState<typeof sections[number]>('Loja');
 const [category,setCategory]=useState<EquipmentCategory|'kits'|''>(''),[tier,setTier]=useState(''),[selected,setSelected]=useState(0);
 const [mode,setMode]=useState(career.mode),[productId,setProduct]=useState('');
 const [price,setPrice]=useState(''),[order,setOrder]=useState(''),[comparison,setComparison]=useState('');
 const [collection,setCollection]=useState('');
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
     order==='descending'?b.price-a.price||a.tier-b.tier:order==='quality'?a.tier-b.tier||a.price-b.price:displayOrder(a)-displayOrder(b));
 const selectedProduct=visible.find(item=>item.id===productId)??visible[0];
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
 const detail=(item:EquipmentProduct)=>{
   const reason=item.mode!==career.mode?'Compra restrita à divisão de '+modalityLabel(career.mode)+'.':
     count(item.id)>=10?'Limite de dez unidades atingido.':data.balance<item.price?'Caixa insuficiente.':'';
   return <article ref={detailRef} className="shop-detail" aria-label="Detalhes do produto" data-tier={item.tier}>
     <div className="shop-detail-art"><EquipmentArt item={item} priority/><span className="shop-quality" data-tier={item.tier}>{item.label}</span></div>
     <div className="shop-detail-copy">
       <span className="shop-maker">{item.manufacturer}</span><h3>{item.name}</h3><p className="shop-product-meta">{productType(item)} · {modalityLabel(item.mode)}</p>
       <p>{item.description}</p>
       <dl><div><dt>Eficiência de treino por peça atribuída</dt><dd>{benefit(item)}</dd></div>
         <div><dt>No inventário</dt><dd>{count(item.id)} {count(item.id)===1?'unidade':'unidades'}</dd></div>
         {count(item.id)>0&&item.slots.map(slot=><div key={slot}><dt>{equipmentCategories[slot]} para atribuir</dt><dd>{available(item.id,slot)}</dd></div>)}
       </dl>
       <ol className="shop-quality-scale" aria-label="Níveis de qualidade">{equipmentQuality.map(([level,label])=><li key={level} title={label}
         data-tier={level} aria-current={item.tier===level?'step':undefined}><span>{level}</span><span>{label}</span></li>)}</ol>
       <div className="shop-buy">
         <strong>{priceLabel(item)}</strong>
         {item.price>0?<button className="primary" disabled={busy||!!reason} onClick={()=>buy(item.id)}>{busy?'Processando…':'Comprar equipamento'}</button>:
           <span>Entregue por patrocinadores.</span>}
         {!!item.price&&reason&&<span>{reason}</span>}
       </div>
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
   <div className="equipment-heading"><div><p>Divisão ativa · {modalityLabel(career.mode)}</p><h1>Loja de Equipamentos</h1></div><div className="shop-wallet"><small>Caixa disponível</small><strong>{money(data.balance)}</strong></div></div>
   <nav className="event-tabs" aria-label="Seções de equipamentos">{sections.map(item=><button key={item} aria-pressed={item===view} onClick={()=>setView(item)}>{item}</button>)}</nav>
   {view==='Setups'?athlete?<div className="setup-board">
     <div className="setup-player"><PlayerPortrait index={athlete.portraitIndex}/><label>Atleta<select value={athlete.id} onChange={event=>setSelected(Number(event.target.value))}>
       {roster.map(player=><option key={player.id} value={player.id}>{player.nickname}</option>)}
     </select></label><strong>+{percent(setupTraining(athlete.mode,taken,athlete.id))} de eficiência de treino</strong></div>
     <div className="setup-slots">{categories.map(([slot,label])=>{
       const assigned=taken.find(row=>row.player_id===athlete.id&&row.category===slot);
       const product=items.find(item=>item.id===assigned?.sku);
       const choices=items.filter(item=>item.slots.includes(slot)&&(available(item.id,slot)>0||item.id===assigned?.sku));
       return <label key={slot}>{label}<select disabled={busy} value={assigned?.sku??''} onChange={event=>assign(athlete.id,slot,event.target.value)}>
         <option value="">Padrão do clube</option>{choices.map(item=><option key={item.id} value={item.id}>{item.name} · {item.label} ({available(item.id,slot)} livre)</option>)}
       </select><small>{product?product.manufacturer+' · '+product.label+' · +'+percent(product.training/6):'Nenhum bônus de equipamento'}</small></label>;
     })}</div>
   </div>:<p>Contrate um atleta para montar o primeiro setup.</p>:<>
     {view==='Loja'&&<div className="shop-collections" aria-label="Coleções por marca">{equipmentCollections.map(line=>
       <button key={line.id} data-line={line.id} aria-pressed={collection===line.brand} onClick={()=>{setCollection(collection===line.brand?'':line.brand);setProduct('');setTier('');setPrice('');setCategory('');}}>
         <img src={import.meta.env.BASE_URL+'assets/equipment/catalog/'+line.cover+'-'+line.id+'.jpg'} alt=""/>
         <span><small>{line.brand}</small><strong>{line.line}</strong></span>
       </button>)}</div>}
     <div className="shop-floor"><aside className="shop-aisles"><h2>Departamentos</h2><nav className="shop-categories" aria-label="Categorias de equipamentos">
       <button aria-pressed={!category} onClick={()=>setCategory('')}><EquipmentCategoryIcon category="all"/>Todos</button>
       {categories.map(([slot,label])=><button key={slot} aria-pressed={category===slot} onClick={()=>setCategory(slot)}><EquipmentCategoryIcon category={slot}/>{label}</button>)}
       <button aria-pressed={category==='kits'} onClick={()=>setCategory('kits')}>Kits</button>
     </nav></aside><div className="shop-shelves">
     <div className="shop-range"><h2>{view==='Inventário'?'Meu inventário':collection|| (category==='kits'?'Kits':category?equipmentCategories[category]:'Catálogo completo')}</h2><span>{visible.length} modelos</span>
       {view==='Loja'&&collection&&<button onClick={()=>setCollection('')}>Ver todas as marcas</button>}</div>
     <div className="world-filters shop-filters">{view==='Loja'&&<>
       <label>Modalidade<select value={mode} onChange={event=>setMode(event.target.value)}><option value="">Todas</option>{modalityOptions.map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>
       <label>Preço<select aria-label="Preço" value={price} onChange={event=>setPrice(event.target.value)}><option value="">Qualquer preço</option>
         {priceCeilings.map(max=><option key={max} value={max}>Até {money(max)}</option>)}<option value="sponsor">Só patrocínio</option></select></label>
       <label>Ordenação<select value={order} onChange={event=>setOrder(event.target.value)}><option value="">Por coleção</option><option value="quality">Por qualidade</option><option value="ascending">Menor preço</option><option value="descending">Maior preço</option></select></label>
     </>}
       <label>Qualidade<select value={tier} onChange={event=>setTier(event.target.value)}><option value="">Todas</option>{equipmentQuality.map(([level,label])=><option key={level} value={level}>{label}</option>)}</select></label></div>
     {!visible.length&&<p>Nenhum equipamento para estes filtros.</p>}
     {view==='Loja'?<div className="shop-catalog"><div className="shop-product-list">{visible.map((item,index)=>
       <button key={item.id} className="shop-product" data-tier={item.tier} aria-pressed={item.id===selectedProduct?.id} onClick={()=>selectProduct(item.id)}>
         <span className="shop-card-visual">
           <EquipmentArt item={item} priority={index<4}/>
           <span className="shop-card-badges"><span className="shop-quality" data-tier={item.tier}>{item.label}</span>
             {count(item.id)>0&&<span className="shop-owned">{count(item.id)} em estoque</span>}</span>
         </span>
         <span className="shop-card-copy">
           <span className="shop-maker">{item.manufacturer}</span><strong>{item.name}</strong><small>{productType(item)} · {modalityLabel(item.mode)}</small>
           <span className="shop-card-bottom"><b>{priceLabel(item)}</b><small>{benefit(item)} treino/peça</small></span>
         </span>
       </button>)}</div>{selectedProduct&&detail(selectedProduct)}</div>:
     <div className="finance-cards equipment-products">{visible.map(item=><article key={item.id} data-tier={item.tier}>
       <EquipmentArt item={item}/>
       <span className="equipment-tag">{item.slots.map(slot=>equipmentCategories[slot]).join(' · ')}</span>
       <h3>{item.name}</h3><p>{item.manufacturer} · {item.label}</p>
       <p>{item.description} {item.training?benefit(item)+' de treino por peça atribuída.':' Sem bônus de treino.'}</p>
       <p>{count(item.id)} em estoque{view==='Inventário'?' · '+(item.tier===5?'Patrocínio':'Compra'):''}</p>
       <p>{item.slots.map(slot=>equipmentCategories[slot]+': '+available(item.id,slot)+' livres').join(' · ')}</p>
     </article>)}</div>}</div></div>
   </>}
   <section className="shop-coverage"><div className="players-heading"><h2>Equipe equipada</h2><button onClick={()=>setView('Setups')}>Ver setups</button></div>
     {roster.length?<ul>{categories.map(([slot,label])=>{
       const equipped=roster.filter(player=>taken.some(row=>row.player_id===player.id&&row.category===slot)).length;
       return <li key={slot}><span>{label}</span><progress aria-label={label+' atribuído'} value={equipped} max={roster.length}/><strong>{equipped}/{roster.length}</strong></li>;
     })}</ul>:<p>Sem atletas no elenco.</p>}
   </section>
 </section>;
}
