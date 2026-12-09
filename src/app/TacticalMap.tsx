import {useMemo} from 'react';
import type {Mode} from '../game-core/attributes';
import type {MobaFrame,TacticalMap as MapDefinition} from '../game-core/match-tactics';
import {laneNames} from '../game-core/match-tactics';
import type {MatchResult,RoundFrame,RoundMoment} from '../game-core/matches';

const zones={top:[28,14],mid:[50,49],bot:[72,86],river:[54,64]};
const zoneShapes={
 top:'M64 127Q80 61 136 56L454 48',
 mid:'M145 303Q236 240 398 146L489 94',
 bot:'M177 351L492 347Q567 346 570 280L576 175',
 river:'M200 43C239 79 291 104 297 156S303 228 359 265S426 316 445 372',
};
const zoneLabels={top:'Superior',mid:'Central',bot:'Inferior',river:'Rio'};
const zoneLabelPositions={top:[23,9],mid:[49,43],bot:[74,94],river:[59,73]};
// These are landmarks on the artwork. Only the recorded zone is highlighted.
const objectives={dragon:[60,67],baron:[43,32]};
const landmarks:Record<string,{name:string;at:[number,number]}[]>={
 mirage:[{name:'Terraços',at:[39,45]},{name:'Arcadas',at:[55,85]}],
 inferno:[{name:'Telhados',at:[25,14]},{name:'Praça',at:[30,82]}],
 nuke:[{name:'Galpão',at:[38,14]},{name:'Silos',at:[31.5,48]}],
 ancient:[{name:'Templo',at:[50,29]},{name:'Ruínas',at:[32,82]}],
 anubis:[{name:'Canal',at:[44,43]},{name:'Pórtico',at:[89,65]}],
};
// Symbols identify the recorded event within a zone, never an athlete's position.
const symbols={
 tower:'M-9 -11h4v4h3v-4h4v4h3v-4h4v9L6 1v10H-6V1l-3-3Z',
 dragon:'M-12 6l5-12 5 3 7-9-1 8 8 4-6 4-6-1-7 8 2-9Z',
 baron:'M-12-7l6 5 6-10 6 10 6-5-3 15H-9Z',
 fight:'M-11-10l5 1 15 17-3 3L-10-5ZM11-10l-1 5-6 7-3-4 5-7ZM-4 4l3 3-6 5-3-3Z',
};
const width=640,height=400;
const point=([x,y]:number[])=>`${x*width/100},${y*height/100}`;
const pathPoints=(path:number[][])=>path.map(point).join(' ');

export function TacticalMap({mode,moba,round,moment,map,teams}:{mode?:Mode;moba?:MobaFrame;round?:RoundFrame;moment?:RoundMoment;map?:MapDefinition;teams?:MatchResult['teams']}){
 const isMoba=mode==='MOBA'||!!moba;
 const bomb=moment?.bomb??round?.bomb;
 const arena=isMoba?'eternity':map?.id;
 const background=useMemo(()=>arena?<g>
   <image href={import.meta.env.BASE_URL+'arenas/'+arena+'.svg'} width={width} height={height}/>
   {!isMoba&&['shadow','edge','floor','inlay'].map(layer=><g key={layer} className={'arena-'+layer}>
     {map?.paths.map((path,i)=><polyline key={i} points={pathPoints(path)}/>)}
   </g>)}
 </g>:null,[arena,isMoba,map]);
 if(!arena)return <div className="broadcast-map-empty">Diagrama indisponível para este mapa.</div>;
 const description=isMoba?(moba?'Zona registrada · '+laneNames[moba.lane]:'Arena de Eternity'):
   [map?.name,round?'Ponto '+(round.site===0?'A':'B'):undefined,bomb?'Bomba '+bomb:undefined].filter(Boolean).join(' · ');
 return <svg className={'broadcast-map '+(isMoba?'map-moba':'map-fps')} data-arena={arena} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} focusable="false">
   {background}
   {isMoba?<>
     {moba&&<path key={moba.at} d={zoneShapes[moba.lane]} className={'map-zone-highlight side-'+moba.team}/>}
     {[0,1].map(side=><g key={side} className={'map-base side-'+side} transform={`translate(${point(side===0?[9,87]:[89,14])})`}>
       <path d={side===0?'M0-20 25-8 22 13 0 22-22 13-25-8Z':'M0-22 28 0 0 22-28 0Z'}/>
       <text y="5" className="map-team-code">{teams?.[side].code||side+1}</text>
     </g>)}
     {Object.entries(zoneLabelPositions).map(([id,[x,y]])=><text key={id} x={x*width/100} y={y*height/100} className="map-zone" data-active={moba?.lane===id}>{zoneLabels[id as keyof typeof zoneLabels]}</text>)}
     {Object.entries(objectives).map(([id,coordinates])=><g key={id} className="map-landmark" transform={`translate(${point(coordinates)})`}>
       <circle r="13"/><path d={symbols[id as keyof typeof objectives]} transform="scale(.65)"/>
     </g>)}
     {moba&&<g transform={`translate(${point(moba.objective==='dragon'||moba.objective==='baron'?objectives[moba.objective]:zones[moba.lane])})`}
       className={'map-event side-'+moba.team}>
       <title>{laneNames[moba.lane]}</title>
       <circle key={moba.at} className="map-event-halo" r="26"/>
       <circle className="map-event-marker" r="17"/><path d={symbols[moba.objective??'fight']} fill="white" transform="scale(.76)"/>
     </g>}
   </>:<>
   {landmarks[arena]?.map(({name,at:[x,y]})=><text key={name} x={x*width/100} y={y*height/100} className="map-landmark-label">{name}</text>)}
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
