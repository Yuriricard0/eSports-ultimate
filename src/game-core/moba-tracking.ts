import type {Hit} from './combat-damage.ts';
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
const formation:Record<string,Point>={top:[14,-19],jungle:[42,-14],mid:[14,9],adc:[44,15],support_moba:[22,36]};
export {nodes as mobaNodes,formation as mobaFormation};
export function createMobaTracking(stats:MatchStat[]){
 const timeline:Hit[]=[];
 const actors=stats.map((stat,index)=>{
  const home=stat.team===0,base:Node=home?'west':'east';
  const lane:Node=stat.role==='top'?(home?'topWest':'topEast'):stat.role==='mid'?(home?'midWest':'midEast'):
   stat.role==='jungle'?(home?'riverWest':'dragon'):(home?'botWest':'botEast');
  const pressure:Node=stat.role==='top'?'top':stat.role==='mid'?'mid':stat.role==='jungle'?(home?'baron':'riverEast'):'bot';
  const track:PlayerTrack={playerId:stat.playerId,samples:[]};
  const samples=track.samples;
  let node:Node=base,hp=100;
  const [dx,dy]=formation[stat.role],dir=home?-1:1;
  function record(time:number,depth=0,strafe=0){
   const [x,y]=nodes[node];
   const sample:PlayerSample=[time,x+(dx+depth)*dir,Math.max(48,y+dy+strafe),hp];
   if(samples.at(-1)?.[0]===time)samples[samples.length-1]=sample;
   else samples.push(sample);
  }
  function travel(to:Node,end:number){
   const start=samples.at(-1)![0],path=route(node,to);
   const lengths=path.slice(1).map((next,i)=>Math.hypot(nodes[next][0]-nodes[path[i]][0],nodes[next][1]-nodes[path[i]][1]));
   const total=lengths.reduce((a,b)=>a+b,0);
   let distance=0;
   for(let i=1;i<path.length;i++){
    distance+=lengths[i-1];node=path[i];record(Math.round(start+(end-start)*distance/total));
   }
   if(path.length===1)record(end);
  }
  function patrol(until:number){
   const start=samples.at(-1)![0];
   const pace=stat.role==='jungle'?28:36+index%5*2;
   let advancing=true;
   for(let tick=start+pace;tick<=until;tick+=pace){
    travel(advancing?pressure:lane,tick);
    advancing=!advancing;
   }
  }
  record(0);travel(lane,38+index%5*3);
  return {track,encounter(at:number,target:Node,hits:Hit[],final:boolean){
   const incoming=hits.filter(hit=>hit[2]===index);
   if(!incoming.length){patrol(at-30);travel(lane,at);return;}
   // Arrive from the current lane, front line ahead of the carries.
   const arrival=at-44-(stat.role==='jungle'||stat.role==='top'?7:0);
   patrol(arrival-65);
   travel(target,arrival);
   for(const [progress,source,,damage] of incoming){
    hp-=damage;
    const time=final&&hp===0?at:at-42+Math.round(progress*.42);
    timeline.push([time,source,index,damage]);
    const retreat=hp<35?14:hp<65?6:-3;
    record(time,retreat,Math.round(6*Math.sin(progress*.1+index)));
   }
   if(final){if(hp)record(at,hp<35?16:0);return;}
   if(!hp){
    node=base;hp=100;record(samples.at(-1)![0]+24);
    travel(lane,at+70);
   }else{
    // Wounded survivors retreat to heal. Healthy ones hold the objective.
    const retreat=hp<35;
    record(at,retreat?18:0);
    if(retreat)travel(base,at+43);
    else record(at+24,-5);
    const remaining=100-hp;
    for(let step=1;step<=4;step++){
     hp=100-Math.round(remaining*(4-step)/4);
     record(at+(retreat?43:24)+step*5);
    }
    travel(lane,at+(retreat?99:85));
   }
  }};
 });
 return {timeline,tracks:actors.map(a=>a.track),fight(minute:number,target:Node,hits:Hit[],final=false){
  for(const a of actors)a.encounter(minute*60,target,hits,final);
  if(final)timeline.sort((a,b)=>a[0]-b[0]);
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
 return {x:current[1]+((next?.[1]??current[1])-current[1])*progress,y:current[2]+((next?.[2]??current[2])-current[2])*progress,hp:current[3],
   ...(lo>1&&time-current[0]<6&&samples[lo-2][3]>current[3]?{damage:samples[lo-2][3]-current[3]}:{})};
}
