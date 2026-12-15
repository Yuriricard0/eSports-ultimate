import {mobaFormation,mobaNodes,type PlayerSample,type PlayerTrack} from '../game-core/moba-tracking.ts';
import type {MatchStat} from '../game-core/matches.ts';
import type {MobaFrame} from '../game-core/match-tactics.ts';

type Node=keyof typeof mobaNodes;
type Point=[number,number];
// Coordinates in the 1920 × 1506 Blender reference, projected into the broadcast SVG.
const point=(x:number,y:number):Point=>[x*510/1920,y*400/1506];
export const valley={
 west:point(228,1280),east:point(1539,222),topWest:point(201,556),top:point(553,176),topEast:point(983,185),
 midWest:point(665,921),mid:point(929,724),midEast:point(1183,496),botWest:point(838,1332),bot:point(1300,1340),
 botEast:point(1617,836),baron:point(623,468),dragon:point(1200,1037),riverWest:point(495,511),riverEast:point(1141,876),
} satisfies Record<Node,Point>;
const nodes=Object.keys(valley) as Node[];
const turns:Partial<Record<`${Node}-${Node}`,Point[]>>={
 'topWest-top':[point(237,342),point(346,223)],
 'bot-botEast':[point(1480,1290),point(1582,1154)],
 'mid-dragon':[point(1012,819),point(1180,902),point(1245,959)],
 'baron-mid':[point(582,524),point(736,591)],
 'riverEast-dragon':[point(1245,949)],
 'dragon-botEast':[point(1263,961),point(1410,1003),point(1569,941)],
 'dragon-midEast':[point(1257,962),point(1164,884),point(1065,839),point(1030,666)],
};
function bends(a:Node,b:Node){
 return turns[`${a}-${b}`]??turns[`${b}-${a}`]?.slice().reverse()??[];
}
function lane(...path:Node[]){
 return path.flatMap((n,i)=>i?[...bends(path[i-1],n),valley[n]]:[valley[n]]);
}
export const valleyLanes=[
 lane('west','topWest','top','topEast','east'),
 lane('west','midWest','mid','midEast','east'),
 lane('west','botWest','bot','botEast','east'),
];

export function valleyEvent(frame:MobaFrame):Point{
 if(frame.location){
   const [x,y]=frame.location;
   const node=nodes.find(n=>mobaNodes[n][0]===x&&mobaNodes[n][1]===y);
   return node?valley[node]:[x*510/640,y];
 }
 if(frame.objective==='dragon'||frame.objective==='baron')return valley[frame.objective];
 return frame.lane==='river'?valley.riverEast:valley[frame.lane];
}

// Resolve recorded formation offsets once per replay, before interpolation. Leave HP,
// damage times and respawns untouched. Unknown samples keep their relative position.
export function valleyTrack(track:PlayerTrack,stat:MatchStat):PlayerTrack{
 const offset=mobaFormation[stat.role];
 if(!offset)return track;
 const [dx,dy]=offset,dir=stat.team===0?-1:1;
 const samples:PlayerSample[]=[];
 let last:Node|undefined;
 for(const [time,x,y,hp] of track.samples){
   const node=nodes.find(n=>{
     const [cx,cy]=mobaNodes[n];
     return Math.abs(x-cx-dx*dir)<=18&&Math.abs(y-Math.max(48,cy+dy))<=6;
   });
   const prev=samples.at(-1);
   if(last&&node&&prev?.[3]&&prev[3]===hp&&prev[0]<time){
     const between=bends(last,node);
     if(between.length){
       const path=[valley[last],...between,valley[node]];
       const lengths=path.slice(1).map(([u,v],i)=>Math.hypot(u-path[i][0],v-path[i][1]));
       const total=lengths.reduce((a,b)=>a+b,0);
       let distance=0;
       between.forEach(([u,v],i)=>{
         distance+=lengths[i];
         samples.push([prev[0]+(time-prev[0])*distance/total,u+dx*dir*.33,v+dy*.33,hp]);
       });
     }
   }
   if(node){
     const [cx,cy]=mobaNodes[node], [u,v]=valley[node];
     samples.push([time,u+(x-cx)*.33,v+(y-cy)*.33,hp]);
   }else samples.push([time,x*510/640,y,hp]);
   last=node;
 }
 return {playerId:track.playerId,samples};
}
