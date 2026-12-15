import type {Champion} from '../game-core/patches';
import type {TacticalMap} from '../game-core/match-tactics';
import {projectArena} from './arena-projection';

export function ChampionArt({hero}:{hero:Champion}){
 // Six rows and columns, cropped slightly to avoid seams between portraits.
 const position=(index:number)=>((index+.5)*1.05-.5)/5.3*100+'%';
 return <span className="meta-portrait" role="img" aria-label={hero.name}
   style={{backgroundPosition:position(hero.art%6)+' '+position(Math.floor(hero.art/6))}}/>;
}

export function CircuitArt({map}:{map:TacticalMap}){
 const coast=map.id==='estuario';
 const color=coast?'#54d8c5':'#ffb873';
 const roads=projectArena(map).paths.map(path=>'M'+path.map(p=>p.join(',')).join('L')).join(' ');
 return <g aria-hidden="true">
   <rect width="640" height="400" fill={coast?'#10323e':'#342838'}/>
   {Array.from({length:80},(_,i)=>{
     const x=i%10*66-5,y=Math.floor(i/10)*52-7;
     if(coast&&(i%10===3||i%10===7))return <path key={i} d={'M'+x+' '+y+'l30 2m-13 8l42 2m-51 11l20 1'} stroke="#296577" strokeWidth="2"/>;
     return <g key={i} transform={'translate('+x+' '+y+')'}>
       <rect y="6" width="57" height="42" fill="#091420"/>
       <rect width="57" height="41" rx="3" fill={coast?'#38576a':'#77514a'} stroke={coast?'#658391':'#aa7964'}/>
       {i%3?<path d="M6 4V37M15 4V37M24 4V37M33 4V37M42 4V37M51 4V37" stroke="#101426" strokeWidth="5" opacity=".38"/>:
       <><circle cx="28" cy="20" r="16" fill="#172232" stroke="#c1b8ab"/><circle cx="28" cy="20" r="9" fill="none" stroke={color} strokeDasharray="2 2" strokeWidth="5"/></>}
     </g>;
   })}
   <g fill="none" strokeLinejoin="round" strokeLinecap="round">
     <path d={roads} stroke="#0b101a" strokeWidth="49"/><path d={roads} stroke={color} strokeWidth="40"/>
     <path d={roads} stroke={coast?'#374453':'#554345'} strokeWidth="37"/>
     <path d={roads} stroke="#a8adb4" strokeWidth="27" opacity=".16"/>
     <path d={roads} stroke={color} strokeDasharray="8 10" opacity=".46"/>
   </g>
 </g>;
}
