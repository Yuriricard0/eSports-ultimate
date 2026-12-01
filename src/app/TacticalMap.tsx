import type {MobaFrame,TacticalMap as MapDefinition} from '../game-core/match-tactics';
import {laneNames} from '../game-core/match-tactics';
import type {RoundFrame,RoundMoment} from '../game-core/matches';

const zones={top:[27,14],mid:[50,49],bot:[73,87],river:[55,62]};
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

export function TacticalMap({moba,round,moment,map}:{moba?:MobaFrame;round?:RoundFrame;moment?:RoundMoment;map?:MapDefinition}){
 const active=moba?zones[moba.lane]:round?map?.sites[round.site]:undefined;
 const bomb=moment?.bomb??round?.bomb;
 const arena=moba?'eternity':map?.id;
 if(!moba&&!map)return <div className="broadcast-map-empty">Diagrama indisponível para este mapa.</div>;
 return <svg className={'broadcast-map '+(moba?'map-moba':'map-fps')} data-arena={arena} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
   <image href={import.meta.env.BASE_URL+'arenas/'+arena+'.svg'} width={width} height={height}/>
   {moba?<>
     <g transform={`translate(${point([9,87])})`} className="map-base side-0"><rect x="-16" y="-16" width="32" height="32" rx="5"/><text y="5">1</text></g>
     <g transform={`translate(${point([89,14])})`} className="map-base side-1"><rect x="-16" y="-16" width="32" height="32" rx="5"/><text y="5">2</text></g>
     {Object.entries(zones).map(([id,coordinates])=><text key={id} x={coordinates[0]*width/100} y={coordinates[1]*height/100-25} className="map-zone">{laneNames[id as keyof typeof laneNames]}</text>)}
   </>:<>
     {['edge','floor','inlay'].map(layer=><g key={layer} className={'arena-'+layer}>{map?.paths.map((path,i)=><polyline key={i} points={pathPoints(path)}/>)}</g>)}
     {map?.sites.map((site,index)=><g key={index} transform={`translate(${point(site)})`} className="map-site">
       <rect x="-28" y="-27" width="56" height="54" rx="10"/><text y="6">{index===0?'A':'B'}</text>
     </g>)}
   </>}
   {active&&<g transform={`translate(${point(active)})`} className={'map-event '+(moba?'side-'+moba.team:'')}>
     <circle key={moba?.at??moment?.label} className="map-event-halo" r={moba?29:37}/>
     {moba&&<><circle className="map-event-marker" r="18"/><path d={symbols[moba.objective??'fight']} fill="white"/></>}
     {round&&bomb==='plantada'&&<text className="map-bomb" y="54">PLANTADA</text>}
   </g>}
 </svg>;
}
