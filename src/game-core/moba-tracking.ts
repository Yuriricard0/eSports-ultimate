import type {MatchStat} from './matches.ts';

type Point=[number,number];
// Seconds, arena coordinates (640 × 400) and percentage of maximum health.
export type PlayerSample=[number,number,number,number];
export type PlayerTrack={playerId:number;samples:PlayerSample[]};
const nodes={
 west:[111,291],east:[463,84],topWest:[97,222],top:[152,82],topEast:[310,63],
 midWest:[217,239],mid:[309,198],midEast:[392,137],botWest:[294,317],bot:[484,316],
 botEast:[539,216],baron:[231,156],dragon:[407,195],riverWest:[191,172],riverEast:[397,237],
} satisfies Record<string,Point>;
type Node=keyof typeof nodes;
const links:Node[][]=[
 ['west','topWest','top','topEast','east'],['west','midWest','mid','midEast','east'],
 ['west','botWest','bot','botEast','east'],['top','baron','riverWest','topWest'],
 ['riverWest','midWest'],['baron','mid'],['mid','dragon','midEast'],['dragon','botEast'],
 ['mid','riverEast','bot'],['riverEast','dragon'],['botWest','midWest'],
];
// Os três primeiros percursos são as rotas principais na ordem superior, central e inferior.
export const mobaLanes=links.slice(0,3).map(path=>path.map(node=>[...nodes[node]] as Point));
const edges=new Map<Node,Node[]>();
for(const line of links)for(let i=1;i<line.length;i++){
 const a=line[i-1],b=line[i];
 edges.set(a,[...(edges.get(a)??[]),b]);edges.set(b,[...(edges.get(b)??[]),a]);
}
function route(from:Node,to:Node){
 const queue:Node[][]=[[from]],seen=new Set([from]);
 for(const path of queue){
  const last=path[path.length-1];
  if(last===to)return path;
  for(const n of edges.get(last)??[])if(!seen.has(n)){seen.add(n);queue.push([...path,n]);}
 }
 throw Error('Rota desconectada na Arena de Eternity.');
}
const formation:Record<string,Point>={top:[9,-15],jungle:[26,-8],mid:[9,2],adc:[26,12],support_moba:[9,21]};
export function createMobaTracking(stats:MatchStat[]){
 const actors=stats.map(stat=>{
  const base:Node=stat.team===0?'west':'east';
  const lane:Node=stat.role==='top'?(stat.team===0?'topWest':'topEast'):stat.role==='mid'?(stat.team===0?'midWest':'midEast'):
   stat.role==='jungle'?(stat.team===0?'riverWest':'dragon'):(stat.team===0?'botWest':'botEast');
  const track:PlayerTrack={playerId:stat.playerId,samples:[]};
  let node:Node=base;
  let hp=100;
  const [dx,dy]=formation[stat.role];
  function record(time:number){
   const [x,y]=nodes[node],dir=stat.team===0?-1:1;
   track.samples.push([time,x+dx*dir,y+dy,hp]);
  }
  function travel(to:Node,end:number){
   const start=track.samples.at(-1)![0],path=route(node,to);
   const lengths=path.slice(1).map((next,i)=>Math.hypot(nodes[next][0]-nodes[path[i]][0],nodes[next][1]-nodes[path[i]][1]));
   const total=lengths.reduce((a,b)=>a+b,0);
   let distance=0;
   for(let i=1;i<path.length;i++){distance+=lengths[i-1];node=path[i];record(Math.round(start+(end-start)*distance/total));}
   if(path.length===1)record(end);
  }
  record(0);travel(lane,50);
  return {stat,track,encounter(at:number,target:Node,engaged:boolean,killed:boolean,pressure:number,final:boolean){
   if(!engaged){travel(lane,at);return;}
   travel(target,at-22);
   // A fight is resolved as one exchange. Its opening damage cannot eliminate an athlete.
   hp=Math.max(1,hp-18-4*pressure);record(at-12);
   hp=killed?0:Math.max(1,hp-8-2*pressure);record(at);
   if(final)return;
   if(killed){node=base;hp=100;record(at+24);}
   else{hp=Math.min(100,hp+25);record(at+60);}
   travel(lane,at+80);
   hp=100;record(at+88);
  }};
 });
 return {tracks:actors.map(a=>a.track),fight(minute:number,target:Node,participants:Set<number>,victims:number[],losses:[number,number],final=false){
  for(const a of actors)a.encounter(minute*60,target,participants.has(a.stat.playerId),victims.includes(a.stat.playerId),losses[a.stat.team],final);
  return nodes[target];
 }};
}

// Interpolate travel only. Health changes and the return to base occur at their recorded times.
export function samplePlayer(track:PlayerTrack,time:number,interpolate=true){
 const samples=track.samples;
 let lo=0,hi=samples.length;
 while(lo<hi){const m=(lo+hi)>>>1;if(samples[m][0]<=time)lo=m+1;else hi=m;}
 const current=samples[Math.max(0,lo-1)],next=samples[lo];
 const progress=interpolate&&current[3]>0&&next?Math.max(0,(time-current[0])/(next[0]-current[0])):0;
 return {x:current[1]+((next?.[1]??current[1])-current[1])*progress,y:current[2]+((next?.[2]??current[2])-current[2])*progress,hp:current[3]};
}
