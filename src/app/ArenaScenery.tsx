import {CircuitArt} from './MetaArt';
import {extraMaps} from '../game-core/patches';
import {useState} from 'react';
import type {TacticalMap} from '../game-core/match-tactics';
import {projectArena} from './arena-projection';
import {FantasyArena} from './FantasyArena';

const directory=import.meta.env.BASE_URL+'arenas/atlas/';
const line=(path:number[][])=>'M'+path.map(pair=>pair.join(',')).join('L');

export function ArenaScenery({arena,map,routes=false}:{arena:string;map?:TacticalMap;routes?:boolean}){
 const [failed,setFailed]=useState('');
 const fantasy=arena==='eternity'&&!map;
 const projection=projectArena(map);
 const illustrated=failed!==arena&&projection.illustrated&&(fantasy||arena===map?.id);
 const custom=map&&extraMaps.some(m=>m.id===map.id);
 const roads=projection.paths.map(line).join(' ');
 return <g aria-hidden="true" data-terrain={illustrated?'illustrated':'schematic'}>
   <rect width={projection.width} height="400" fill="#101b28"/>
   {custom&&<CircuitArt map={map}/>}
   {illustrated&&<image href={directory+arena+'.webp'} width={projection.width} height="400" preserveAspectRatio="xMidYMid meet" onError={()=>setFailed(arena)}/>}
   {illustrated&&fantasy&&!routes&&<FantasyArena/>}
   <rect width={projection.width} height="400" fill="#06101f" opacity={routes ? .52 : projection.width===400 ? .22 : .09}/>
   {(routes||!illustrated&&!custom)&&<g className="arena-routes" fill="none" strokeLinecap="round" strokeLinejoin="round">
     <path d={roads} stroke="#041326" strokeWidth="10" opacity=".65"/>
     <path d={roads} stroke="#7ee2ff" strokeWidth="7" opacity=".28"/>
     <path d={roads} stroke="#caf5ff" strokeWidth="1.8" strokeDasharray="5 4"/>
     {projection.paths.map((path,i)=>path[0]&&<circle key={i} cx={path[0][0]} cy={path[0][1]} r="2.6" fill="#effcff"/>)}
   </g>}
 </g>;
}
