import {useId} from 'react';
import type {Uniform} from '../game-core/uniform';

const motifs:Partial<Record<Uniform['pattern'],string>>={
 faixa:'M36 0H64V120H36Z',
 listras:'M21 0H30V120H21Z M45 0H55V120H45Z M70 0H79V120H70Z',
 diagonal:'M-8 81L97 -5H125L0 105Z',
 chevron:'M0 20L50 60L100 20V36L50 76L0 36Z',
 ombros:'M0 0H100V40Q75 35 65 9H35Q25 35 0 40Z',
 painel:'M0 0L25 28Q32 55 23 120H0Z M100 0L75 28Q68 55 77 120H100Z',
 ondas:'M0 80Q30 57 57 83T110 60V120H0Z',
 raio:'M80 0L42 52H63L24 120L44 64H27Z',
 gola:'M0 0H100V21Q68 17 60 8Q50 26 40 8Q32 17 0 21Z'
};
export function JerseyFabric({uniform,back}:{uniform:Uniform;back:boolean}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const texture=import.meta.env.BASE_URL+'assets/uniforms/'+(back?'back':'front')+'.webp';
 const {pattern,primary,secondary,detail}=uniform;
 const photo=<image href={texture} width="100" height="120" preserveAspectRatio="none"/>;
 return <svg className="kit-fabric" viewBox="0 0 100 120" aria-hidden="true">
   <defs>
     <mask id={id+'cut'} style={{maskType:'alpha'}}>{photo}</mask>
     <linearGradient id={id+'fade'} x2="0" y2="1"><stop stopColor={primary}/><stop offset="1" stopColor={secondary}/></linearGradient>
     <pattern id={id+'checks'} width="22" height="22" patternUnits="userSpaceOnUse"><path fill={secondary} d="M0 0H11V11H0Z M11 11H22V22H11Z"/></pattern>
   </defs>
   <g mask={'url(#'+id+'cut)'} style={{isolation:'isolate'}}>
     <rect width="100" height="120" fill={pattern==='degrade'?'url(#'+id+'fade)':primary}/>
     {motifs[pattern]&&<path d={motifs[pattern]} fill={secondary}/>}
     {pattern==='quadriculado'&&<rect width="100" height="120" fill={'url(#'+id+'checks)'}/>}
     <path fill={detail} d="M-1 40L19 48L18 50L-1 43Z M101 40L81 48L82 50L101 43Z"/>
     <g style={{mixBlendMode:'hard-light'}}>{photo}</g>
   </g>
 </svg>;
}
