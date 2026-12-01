import type {MobaFrame,TacticalMap as MapDefinition} from '../game-core/match-tactics';
import {laneNames} from '../game-core/match-tactics';
import type {RoundFrame,RoundMoment} from '../game-core/matches';

const lanes=[[ [9,87],[9,14],[89,14] ],[[9,87],[89,14]],[[9,87],[89,87],[89,14]]];
const river=[[30,4],[39,25],[47,39],[52,58],[63,73],[72,96]];
const zones={top:[27,14],mid:[50,49],bot:[73,87],river:[55,62]};
const width=640,height=400;
const point=([x,y]:number[])=>`${x*width/100},${y*height/100}`;
const pathPoints=(path:number[][])=>path.map(point).join(' ');

export function TacticalMap({moba,round,moment,map}:{moba?:MobaFrame;round?:RoundFrame;moment?:RoundMoment;map?:MapDefinition}){
 const active=moba?zones[moba.lane]:round?map?.sites[round.site]:undefined;
 const bomb=moment?.bomb??round?.bomb;
 const marker=moba?.objective==='tower'?'T':moba?.objective==='dragon'?'D':moba?.objective==='baron'?'B':moba?'×':round?.site===0?'A':'B';
 if(!moba&&!map)return <div className="broadcast-map-empty">Diagrama indisponível para este mapa.</div>;
 return <svg className={'broadcast-map '+(moba?'map-moba':'map-fps')} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
   <rect width={width} height={height} rx="12" className="map-ground"/>
   {moba?<>
     <path className="map-terrain" d="M74 91H237L166 227H74Zm195 36H473V292H409L363 219ZM184 251l163-101 44 188H184Z"/>
     <polyline className="map-river" points={pathPoints(river)}/>
     {lanes.map((path,i)=><polyline key={i} className="map-lane" points={pathPoints(path)}/>)}
     <g transform={`translate(${point([9,87])})`} className="map-base side-0"><rect x="-16" y="-16" width="32" height="32" rx="5"/><text y="5">1</text></g>
     <g transform={`translate(${point([89,14])})`} className="map-base side-1"><rect x="-16" y="-16" width="32" height="32" rx="5"/><text y="5">2</text></g>
     {Object.entries(zones).map(([id,coordinates])=><text key={id} x={coordinates[0]*width/100} y={coordinates[1]*height/100-25} className="map-zone">{laneNames[id as keyof typeof laneNames]}</text>)}
   </>:<>
     {map?.paths.map((path,i)=><g key={i}><polyline className="map-corridor-edge" points={pathPoints(path)}/><polyline className="map-corridor" points={pathPoints(path)}/></g>)}
     {map?.sites.map((site,index)=><g key={index} transform={`translate(${point(site)})`} className="map-site">
       <rect x="-28" y="-27" width="56" height="54" rx="10"/><text y="6">{index===0?'A':'B'}</text>
     </g>)}
   </>}
   {active&&<g transform={`translate(${point(active)})`} className={'map-event '+(moba?'side-'+moba.team:'')}>
     <circle className="map-event-halo" r="33"/>
     <circle className="map-event-marker" r="19"/>
     <text y="6">{marker}</text>
     {round&&bomb==='plantada'&&<text className="map-bomb" y="47">PLANTADA</text>}
   </g>}
 </svg>;
}
