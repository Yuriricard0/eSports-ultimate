import {useMemo} from 'react';
import {projectArena,valleyEvent} from './arena-projection';
import {ArenaScenery} from './ArenaScenery';
import type {Mode} from '../game-core/attributes';
import type {MobaFrame,TacticalMap as MapDefinition} from '../game-core/match-tactics';
import {laneNames} from '../game-core/match-tactics';
import type {MatchResult,MatchStat,RoundFrame,RoundMoment} from '../game-core/matches';

// Symbols identify the recorded event within a zone, never an athlete's position.
const symbols={
 tower:'M-9 -11h4v4h3v-4h4v4h3v-4h4v9L6 1v10H-6V1l-3-3Z',
 dragon:'M-12 6l5-12 5 3 7-9-1 8 8 4-6 4-6-1-7 8 2-9Z',
 baron:'M-12-7l6 5 6-10 6 10 6-5-3 15H-9Z',
 fight:'M-11-10l5 1 15 17-3 3L-10-5ZM11-10l-1 5-6 7-3-4 5-7ZM-4 4l3 3-6 5-3-3Z',
};

type Actor={pinX?:number;pinY?:number;x:number;y:number;hp:number;damage?:number;stat:MatchStat};
const badges:Record<string,string>={top:'T',jungle:'J',mid:'M',adc:'A',support_moba:'S',entry:'E',support_fps:'S',awper:'A',igl:'I',lurker:'L'};
export function TacticalMap({mode,moba,round,moment,map,positions,routes=false}:{routes?:boolean;mode?:Mode;moba?:MobaFrame;round?:RoundFrame;moment?:RoundMoment;map?:MapDefinition;teams?:MatchResult['teams'];positions?:Actor[]}){
 const isMoba=mode==='MOBA'||!!moba;
 const bomb=moment?.bomb??round?.bomb;
 const arena=isMoba?'eternity':map?.id;
 const {sites,width}=useMemo(()=>projectArena(isMoba?undefined:map),[isMoba,map]);
 const background=useMemo(()=>arena?<ArenaScenery arena={arena} map={isMoba?undefined:map} routes={routes}/>:null,[arena,isMoba,map,routes]);
 if(!arena)return <div className="broadcast-map-empty">Diagrama indisponível para este mapa.</div>;
 const event=moba&&valleyEvent(moba);
 const eventOffset=event&&positions?.some(p=>Math.hypot(p.x-event[0],p.y-event[1])<26)
   ?(event[1]<86?43:-43):0;
 const description=isMoba?(moba?'Zona registrada · '+laneNames[moba.lane]:'Arena de Eternity'):
   [map?.name,round?'Ponto '+(round.site===0?'A':'B'):undefined,bomb?'Bomba '+bomb:undefined].filter(Boolean).join(' · ');
 return <svg className={'broadcast-map '+(isMoba?'map-moba':'map-fps')} data-arena={arena} data-width={width} viewBox={`0 0 ${width} 400`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={description} focusable="false">
   {background}
   {isMoba?<g>
     {moba&&event&&<g transform={`translate(${event.join(',')})`}
       className={'map-event side-'+moba.team}>
       <title>{laneNames[moba.lane]}</title>
       <circle key={moba.at} className="map-event-halo" r="32"/>
       {!!eventOffset&&<path d={'M0 0V'+eventOffset} stroke="var(--side-ink,#ffe09a)" strokeWidth="1.5"/>}
       <g transform={'translate(0 '+eventOffset+')'}>
         <circle className="map-event-marker" r="10"/><path d={symbols[moba.objective??'fight']} fill="white" transform="scale(.56)"/>
       </g>
     </g>}
   </g>:<>
   {sites.map((site,index)=>{
     const active=round?.site===index;
     const bombLabel=active&&bomb!=='não plantada'&&bomb?bomb.toLocaleUpperCase('pt-BR'):undefined;
     return <g key={index} transform={`translate(${site.join(',')}) scale(${width===400 ? .74 : 1})`} className="map-site" data-active={active} data-bomb={bombLabel?bomb:undefined}>
       {active&&<g>
         <circle r="28" fill="currentColor" opacity=".18"/>
         <circle key={moment?.label??round.round} className="map-event-halo" r="28"/>
         <path d="M-10 -35H10L0 -27Z" fill="currentColor" stroke="#111620" strokeWidth="1.4"/>
       </g>}
       <path className="map-site-pad" d="M0 -20 17 -11V10L0 20 -17 10V-11Z"/>
       <text className="map-site-letter" y="6.5">{index===0?'A':'B'}</text>
       {bombLabel&&<g transform={width===400?'translate(0 -73)':site[1]>336?'translate(0 -52)':'translate(0 43)'} className="map-bomb-tag">
         <rect x="-46" y="-11" width="92" height="20" rx="4"/><text className="map-bomb" y="3">{bombLabel}</text>
       </g>}
     </g>;
   })}
   </>}
   <g className="map-pins" aria-hidden="true">
     {positions?.map(({x,y,pinX,pinY,stat})=>{
       if(pinX===undefined||pinY===undefined||Math.hypot(x-pinX,y-pinY)<9)return null;
       const color=stat.team===0?'#65e4ff':'#ff8d80';
       return <g key={stat.playerId} stroke="#081320">
         <path d={`M${pinX},${pinY}L${x},${y}`} strokeWidth="2.5"/>
         <path d={`M${pinX},${pinY}L${x},${y}`} stroke={color} strokeWidth="1.1"/>
         <circle cx={pinX} cy={pinY} r="2.5" fill={color}/>
       </g>;
     })}
   </g>
   <g className="map-athletes">
     {positions?.map(({x,y,hp,damage,stat})=>{
       const showDamage=damage&&y>=29&&!positions.some(p=>p.stat!==stat&&Math.abs(p.x-x)<25&&p.y<y&&y-p.y<37);
       const ink=stat.team===0?'#65e4ff':'#ff8d80';
       const badge=stat.team===0?'M0 -7.6a7.6 7.6 0 1 1 0 15.2a7.6 7.6 0 1 1 0 -15.2':'M0 -7H5L7 -5V5L5 7H-5L-7 5V-5L-5 -7Z';
       return <g key={stat.playerId} transform={`translate(${x} ${y})`} opacity={hp?1:.72} aria-label={stat.nickname+' · '+hp+'% de vida'}>
         <title>{stat.nickname} · {stat.role} · {hp}%</title>
         <path d={badge} fill={stat.team===0?'#062741':'#521429'} stroke="#090d19" strokeWidth="3.6"/>
         <path d={badge} fill="none" stroke={ink} strokeWidth="1.8" opacity=".34"/>
         {hp>0&&<path d={badge} fill="none" stroke={ink} strokeWidth="1.9" pathLength="100" strokeDasharray={hp+' 100'}/>}
         {!!damage&&<circle className="hit-ring" r="10.5" fill="none" stroke="#ff735e" strokeWidth="1.7"/>}
         <rect x="-12" y="-15" width="24" height="5" rx="2" fill="#090d19" stroke="#ced9eb" strokeWidth=".5"/>
         {!!damage&&<rect x="-11" y="-14" width={22*(hp+damage)/100} height="3" rx="1" fill="#ff9675"/>}
         {hp>0&&<rect x="-11" y="-14" width={22*hp/100} height="3" rx="1" fill={ink}/>}
         {!!showDamage&&<text className="hit-value" y="-18">−{damage}</text>}
         <text className="athlete-role" y="3.5">{hp?badges[stat.role]:'×'}</text>
       </g>;
     })}
   </g>
 </svg>;
}
