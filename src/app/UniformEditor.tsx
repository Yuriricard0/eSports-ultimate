import {CareerBar} from './CareerBar';
import {JerseyFabric} from './JerseyFabric';
import {formatCareerDay} from '../game-core/calendar';
import {modalityLabel} from '../game-core/modalities';
import {useEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import type {Career} from '../game-core/career';
import type {Identity} from '../game-core/identity';
import {defaultIdentity} from '../game-core/identity';
import {defaultUniform,uniformPatterns,type Uniform,type UniformVariant} from '../game-core/uniform';
import {listFinances,saveUniform} from '../persistence/repository';
import {Emblem} from './IdentityEditor';
import './uniform-editor.css';

export function Jersey({uniform,identity,code,back=false,fabric=false}:{fabric?:boolean;uniform:Uniform;identity?:Identity;code:string;back?:boolean}){
 return <div className={'jersey jersey-'+uniform.pattern+(back?' jersey-back':'')} role="img" aria-label={'Camisa competitiva de '+code}
   style={{'--jersey-main':uniform.primary,'--jersey-secondary':uniform.secondary,'--jersey-detail':uniform.detail} as CSSProperties}>
   {fabric?<JerseyFabric uniform={uniform} back={back}/>:<div className="jersey-collar" aria-hidden="true"/>}
   {!back&&uniform.crest&&identity&&<div className="jersey-crest"><Emblem identity={identity} code={code}/></div>}
   {uniform.monogram&&<strong>{code}</strong>}
   {!back&&uniform.sponsor&&<span>{uniform.sponsor}</span>}
 </div>;
}

const models:Record<Uniform['pattern'],string>={lisa:'Minimalista',faixa:'Faixa central',listras:'Listras',diagonal:'Diagonal',chevron:'Em V',degrade:'Degradê',ombros:'Ombros',painel:'Painéis',ondas:'Ondas',quadriculado:'Xadrez',raio:'Raio',gola:'Clássico'};
const presets=['faixa','diagonal','listras','chevron','lisa','degrade','ombros','painel','ondas','quadriculado','raio','gola'] as const;
export function UniformEditor({career,navigate,search,onUpdated}:{career:Career;navigate:(screen:string)=>void;search:ReactNode;onUpdated:(career:Career)=>Promise<void>}){
 const identity=career.identity??{...defaultIdentity,primary:career.color,symbol:career.symbol};
 const initial=(variant:UniformVariant)=>career.uniforms?.[variant]??defaultUniform(identity.primary,identity.secondary,variant);
 const [back,setBack]=useState(false);
 const [variant,setVariant]=useState<UniformVariant>('home');
 const [drafts,setDrafts]=useState(()=>({home:initial('home'),away:initial('away')}));
 const [sponsors,setSponsors]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const presetRail=useRef<HTMLDivElement>(null);
 const poster=useRef<HTMLDivElement>(null);
 const draft=drafts[variant];
 useEffect(()=>{
   let active=true;
   listFinances(career.id).then(data=>{
     if(active)setSponsors([...new Set(data.sponsors.filter(s=>s.state==='accepted'&&s.accepted_day+s.duration-1>=career.day).map(s=>s.company))]);
   }).catch(reason=>{if(active)setError(String(reason));});
   return()=>{active=false;};
 },[career.id,career.day]);
 const change=(values:Partial<Uniform>)=>setDrafts(current=>({...current,[variant]:{...current[variant],...values}}));
 const perform=async(action:()=>Promise<void>)=>{
   setBusy(true);setError('');setNotice('');
   try{await action();}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
 };
 return <section className="command kit-editor">
   <CareerBar active="uniforms" navigate={navigate}>{search}<time>{formatCareerDay(career.day)}</time></CareerBar>
   <div className="command-hero"><div><h1>Editor de Uniformes</h1><p>{modalityLabel(career.mode)}</p></div>
     <div className="command-team"><Emblem identity={identity} code={career.code}/><strong>{career.name}</strong></div>
   </div>
   {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
   <div className="kit-grid">
     <section className="command-card kit-panel kit-preview">
       <nav className="event-tabs" aria-label="Versão do uniforme">
         <button aria-pressed={variant==='home'} onClick={()=>setVariant('home')}>Principal</button>
         <button aria-pressed={variant==='away'} onClick={()=>setVariant('away')}>Alternativa</button>
       </nav>
       <div className="kit-stage">
         <div ref={poster} className="kit-poster">
           <Jersey fabric uniform={draft} identity={identity} code={career.code} back={back}/><h2>{career.name}</h2>
           <small>{variant==='home'?'Principal':'Alternativa'} · {back?'Costas':'Frente'}</small>
         </div>
         <div className="kit-angles" aria-label="Vista do uniforme">
           {[false,true].map(view=><button key={String(view)} aria-label={view?'Costas':'Frente'} aria-pressed={back===view} onClick={()=>setBack(view)}>
             <Jersey fabric uniform={{...draft,crest:false,monogram:false,sponsor:''}} code={career.code} back={view}/>{view?'Costas':'Frente'}
           </button>)}
         </div>
       </div>
       <div className="kit-section-heading"><h3>Modelos de uniforme</h3><div>{([-1,1] as const).map(direction=><button key={direction} aria-label={direction<0?'Modelos anteriores':'Próximos modelos'} onClick={()=>{const rail=presetRail.current;if(rail)rail.scrollBy({left:direction*rail.clientWidth});}}>{direction<0?'‹':'›'}</button>)}</div></div>
       <div ref={presetRail} className="kit-presets" aria-label="Modelos de uniforme">
         {presets.map(pattern=><button key={pattern} aria-label={'Aplicar modelo '+models[pattern]} title={models[pattern]} aria-pressed={draft.pattern===pattern}
           onClick={()=>change({pattern})}><Jersey fabric uniform={{...draft,pattern,crest:false,monogram:false,sponsor:''}} code={career.code}/></button>)}
       </div>
     </section>
     <section className="command-card kit-panel kit-controls">
       <div className="command-title"><h2>Configuração do uniforme</h2></div>
       <div className="kit-control-body">
         <div className="kit-colors">{([['primary','Cor principal'],['secondary','Cor secundária'],['detail','Detalhes']] as const).map(([key,label])=>
           <label key={key}>{label}<input type="color" value={draft[key]} onChange={e=>change({[key]:e.target.value})}/><small>{draft[key].toUpperCase()}</small></label>)}</div>
         <h3>Padrão do uniforme</h3>
         <div className="kit-patterns" aria-label="Padrão do uniforme">
           {uniformPatterns.map(pattern=><button key={pattern} aria-pressed={draft.pattern===pattern} onClick={()=>change({pattern})}>
             <Jersey fabric uniform={{...draft,pattern,primary:'#252c38',secondary:'#9aa6b7',detail:'#dbe1e9',crest:false,monogram:false,sponsor:''}} code={career.code}/>
             <span>{models[pattern]}</span>
           </button>)}
         </div>
         <div className="kit-toggles">
           <label>Mostrar escudo<input type="checkbox" role="switch" checked={draft.crest} onChange={e=>change({crest:e.target.checked})}/></label>
           <label>Mostrar sigla {career.code}<input type="checkbox" role="switch" checked={draft.monogram} onChange={e=>change({monogram:e.target.checked})}/></label>
         </div>
         <label>Patrocinador<select value={draft.sponsor} onChange={e=>change({sponsor:e.target.value})}>
           <option value="">Sem patrocinador</option>{draft.sponsor&&!sponsors.includes(draft.sponsor)&&<option value={draft.sponsor} disabled>{draft.sponsor} · inativo</option>}
           {sponsors.map(sponsor=><option key={sponsor}>{sponsor}</option>)}
         </select></label>
       </div>
       <div className="kit-actions">
         <button disabled={busy} onClick={()=>change(defaultUniform(identity.primary,identity.secondary,variant))}>Restaurar modelo</button>
         <button className="primary" disabled={busy} onClick={()=>void perform(async()=>{
           await onUpdated(await saveUniform(career.id,variant,draft));setNotice('Uniforme salvo.');
         })}>Salvar uniforme</button>
         <button disabled={busy} onClick={()=>void perform(async()=>{
           if(!poster.current)return;
           const {toPng}=await import('html-to-image');
           const link=document.createElement('a');
           link.href=await toPng(poster.current,{pixelRatio:2,skipFonts:true});
           link.download=career.code+'-uniforme-'+(variant==='home'?'principal':'alternativo')+'-'+(back?'costas':'frente')+'.png';
           link.click();
         })}>Exportar PNG</button>
       </div>
     </section>
   </div>
 </section>;
}
