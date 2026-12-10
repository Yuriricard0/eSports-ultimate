import {useMemo} from 'react';
import {ArenaScenery} from './ArenaScenery';
import type {Mode} from '../game-core/attributes';
import type {MobaFrame,TacticalMap as MapDefinition} from '../game-core/match-tactics';
import {laneNames} from '../game-core/match-tactics';
import type {MatchResult,MatchStat,RoundFrame,RoundMoment} from '../game-core/matches';

const zones={top:[32,17],mid:[50,48],bot:[66,81],river:[54,53]};
const objectives={baron:[36,39],dragon:[63.75,48.75]};
// Symbols identify the recorded event within a zone, never an athlete's position.
const symbols={
 tower:'M-9 -11h4v4h3v-4h4v4h3v-4h4v9L6 1v10H-6V1l-3-3Z',
 dragon:'M-12 6l5-12 5 3 7-9-1 8 8 4-6 4-6-1-7 8 2-9Z',
 baron:'M-12-7l6 5 6-10 6 10 6-5-3 15H-9Z',
 fight:'M-11-10l5 1 15 17-3 3L-10-5ZM11-10l-1 5-6 7-3-4 5-7ZM-4 4l3 3-6 5-3-3Z',
};
const width=640,height=400;
const point=([x,y]:number[])=>`${x*width/100},${y*height/100}`;

type Actor={x:number;y:number;hp:number;stat:MatchStat};
const badges:Record<string,string>={top:'T',jungle:'J',mid:'M',adc:'A',support_moba:'S'};
export function TacticalMap({mode,moba,round,moment,map,positions}:{mode?:Mode;moba?:MobaFrame;round?:RoundFrame;moment?:RoundMoment;map?:MapDefinition;teams?:MatchResult['teams'];positions?:Actor[]}){
 const isMoba=mode==='MOBA'||!!moba;
 const bomb=moment?.bomb??round?.bomb;
 const arena=isMoba?'eternity':map?.id;
 const background=useMemo(()=>arena?<ArenaScenery arena={arena} map={map}/>:null,[arena,map]);
 if(!arena)return <div className="broadcast-map-empty">Diagrama indisponível para este mapa.</div>;
 const description=isMoba?(moba?'Zona registrada · '+laneNames[moba.lane]:'Arena de Eternity'):
   [map?.name,round?'Ponto '+(round.site===0?'A':'B'):undefined,bomb?'Bomba '+bomb:undefined].filter(Boolean).join(' · ');
 return <svg className={'broadcast-map '+(isMoba?'map-moba':'map-fps')} data-arena={arena} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={description} focusable="false">
   {background}
   {isMoba?<>
     {moba&&<g transform={`translate(${moba.location?.join(',')??point(moba.objective==='dragon'||moba.objective==='baron'?objectives[moba.objective]:zones[moba.lane])})`}
       className={'map-event side-'+moba.team}>
       <title>{laneNames[moba.lane]}</title>
       <circle key={moba.at} className="map-event-halo" r="14"/>
       <circle className="map-event-marker" r="10"/><path d={symbols[moba.objective??'fight']} fill="white" transform="scale(.54)"/>
     </g>}
     {positions?.map(({x,y,hp,stat})=>{
       const ink=stat.team===0?'#8ee2ff':'#ff9a93';
       return <g key={stat.playerId} transform={`translate(${x} ${y})`} opacity={hp?1:.52} aria-label={stat.nickname+' · '+hp+'% de vida'}>
         <title>{stat.nickname} · {stat.role} · {hp}%</title>
         {stat.team===0?<circle r="5.8" fill="#081b30" stroke={ink}/>:<rect x="-5.6" y="-5.6" width="11.2" height="11.2" rx="2" fill="#32151a" stroke={ink}/>}
         <text className="athlete-role" y="2.7">{hp?badges[stat.role]:'×'}</text>
         <rect x="-8" y="-11" width="16" height="3.5" rx=".7" fill="#10151c" stroke="#ddd" strokeWidth=".45"/>
         <rect x="-7.5" y="-10.5" width={15*hp/100} height="2.5" fill={ink}/>
       </g>;
     })}
   </>:<>
   {map?.sites.map((site,index)=>{
     const active=round?.site===index;
     const bombLabel=active&&bomb!=='não plantada'&&bomb?bomb.toLocaleUpperCase('pt-BR'):undefined;
     return <g key={index} transform={`translate(${point(site)})`} className="map-site" data-active={active} data-bomb={bombLabel?bomb:undefined}>
       {active&&<circle key={moment?.label??round.round} className="map-event-halo" r="37"/>}
       <rect className="map-site-pad" x="-23" y="-22" width="46" height="44" rx="7"/>
       <text y="6">{index===0?'A':'B'}</text>
       {bombLabel&&<g transform="translate(0 50)" className="map-bomb-tag">
         <rect x="-52" y="-15" width="104" height="24" rx="5"/><text className="map-bomb" y="1">{bombLabel}</text>
       </g>}
     </g>;
   })}
   </>}
 </svg>;
}
