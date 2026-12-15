import type {RoundFrame,MatchStat} from '../game-core/matches.ts';
import {tacticalMaps,type TacticalMap} from '../game-core/match-tactics.ts';
import {valleyLanes} from './valley-projection.ts';
export {valleyEvent,valleyTrack} from './valley-projection.ts';

type Point=[number,number];
// Cada chave identifica um vértice da planta em porcentagem. O valor é a posição
// do mesmo cruzamento na ilustração de 640 × 400, compartilhada por rotas e pontos.
const anchors:Record<string,Record<string,Point>>={
 mirage:{'9,76':[43,286],'35,76':[203,286],'53,57':[336,194],'75,72':[472,263],
   '91,57':[583,195],'20,44':[107,148],'25,24':[151,59],'65,23':[417,63]},
 nuke:{'10,25':[66,60],'34,25':[217,60],'45,45':[286,135],'62,32':[391,87],
   '88,29':[569,77],'20,69':[122,245],'48,74':[307,261],'68,77':[432,273]},
 ancient:{'50,91':[320,358],'22,67':[125,249],'29,30':[182,96],'51,10':[320,20],
   '78,65':[514,250],'72,27':[458,95],'49,51':[319,184]},
 anubis:{'12,28':[78,87],'34,31':[218,100],'51,47':[318,167],'75,26':[467,96],
   '88,56':[560,202],'15,59':[93,217],'28,69':[177,259],'65,79':[411,296],'45,68':[280,266]},
};

// Inferno: the traced 1024px plan has an 18px border on each side in the render.
const street=(x:number,y:number):Point=>[(x+18)*400/1060,(y+18)*400/1060];
const a=street(839,715),b=street(486,245);
const ramp=[street(67,710),street(71,768),street(136,768),street(136,696),street(241,696),
 street(243,664),street(294,664),street(298,631),street(428,631)];
const arch=[street(798,567),street(801,431),street(910,430),street(918,349)];
const banana=[street(433,526),street(519,385),street(571,382),street(571,232),street(526,231),b];
const inferno={
 illustrated:true,width:400,sites:[a,b],
 paths:[
   [...ramp,street(431,687),street(579,687),street(608,700),street(707,700),street(709,805),
    street(839,804),a,street(903,715),street(903,567),...arch],
   [...ramp,...banana,street(526,231),street(668,226),street(681,197),street(823,197),
    street(855,236),street(909,293),street(918,349)],
   [street(707,700),street(708,567),...arch.slice(0,2),street(763,431),street(763,198),
    street(681,197),street(668,226),street(526,231),b],
 ],
};

export function projectArena(map?:TacticalMap){
 if(!map)return {illustrated:true,width:510,paths:valleyLanes,sites:[] as Point[]};
 const original=tacticalMaps.find(item=>item.id===map.id);
 const points=anchors[map.id];
 const current=!!original&&(original===map||(
   JSON.stringify(original.paths)===JSON.stringify(map.paths)&&JSON.stringify(original.sites)===JSON.stringify(map.sites)));
 if(current&&map.id==='inferno')return inferno;
 const illustrated=current&&!!points&&[...map.sites,...map.paths.flat()].every(vertex=>points[vertex.join(',')]);
 const project=([x,y]:Point):Point=>illustrated?points[x+','+y]:[x*6.4,y*4];
 return {illustrated,width:640,paths:map.paths.map(path=>path.map(project)),sites:map.sites.map(project)};
}

export function roundPositions(map:TacticalMap,frame:RoundFrame,stats:MatchStat[],step:number,fraction:number,interpolate=true){
 const {paths,sites,width}=projectArena(map);
 const path=paths[frame.site],site=sites[frame.site];
 const pivot=path?.findIndex(([x,y])=>x===site?.[0]&&y===site?.[1]);
 const tracks=frame.tracks;
 if(!tracks||tracks.length!==stats.length||!path||pivot<=0||pivot>=path.length-1)return;
 const fight=frame.moments?.findIndex(moment=>moment.label==='Confronto')??-1;
 if(fight<1)return;
 const contact=frame.hits?fight-1:fight;
 const approach=Math.min(1,(step+fraction)/(frame.hits?1:fight));
 const exchange=Math.max(0,Math.min(100,(step+fraction-contact)*100));
 const actors=stats.map((stat,i)=>{
   const [from,to,finalHp]=tracks[i];
   let hp=step<fight?100:finalHp,damage=0,until=exchange;
   if(frame.hits){
     hp=100;
     for(const [time,,target,amount] of frame.hits){
       if(time>exchange)break;
       if(target!==i)continue;
       hp-=amount;
       if(exchange-time<9&&step<fight)damage+=amount;
       if(hp===0){until=time;break;}
     }
   }
   const points=stat.team===frame.attack?path.slice(0,pivot+1):path.slice(pivot).reverse();
   const lengths=points.slice(1).map(([x,y],j)=>Math.hypot(x-points[j][0],y-points[j][1]));
   const total=lengths.reduce((a,b)=>a+b,0);
   const delay=stat.role==='lurker'?.18:stat.role==='awper'?.11:stat.role==='entry'?0:.06;
   const advance=Math.max(0,(approach-delay)/(1-delay));
   // Brake into contact, then make short lateral moves and fall back on low HP.
   const progress=frame.hits?advance*(1.35-.35*advance):approach;
   const phase=until/100;
   const motion=frame.hits&&interpolate?Math.sin(phase*Math.PI*(stat.role==='awper'?1:3)):0;
   const fallback=frame.hits&&interpolate&&hp>0&&hp<38?Math.min(16,phase*22):0;
   let distance=Math.max(0,Math.min(total,total*(from+(to-from)*progress)/100+motion*4-fallback));
   let segment=0;
   while(segment<lengths.length-1&&distance>lengths[segment])distance-=lengths[segment++];
   const [x,y]=points[segment],[u,v]=points[segment+1],t=distance/(lengths[segment]||1);
   // Blend the lateral offset at corners instead of flipping it instantly.
   const normal=(vertex:number)=>{
     const a=points[Math.max(0,vertex-1)],b=points[Math.min(points.length-1,vertex+1)];
     const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
     return [(a[1]-b[1])/length,(b[0]-a[0])/length];
   };
   const start=normal(segment),end=normal(segment+1);
   const offset=((i%5)-2)*11+motion*(i%2?6:-6);
   // Pin the actual travel point to the street even when labels must spread apart.
   const pin=width===400?{pinX:x+(u-x)*t,pinY:y+(v-y)*t}:undefined;
   return {stat,...pin,x:Math.max(14,Math.min(width-14,x+(u-x)*t+offset*(start[0]*(1-t)+end[0]*t))),
     y:Math.max(19,Math.min(388,y+(v-y)*t+offset*(start[1]*(1-t)+end[1]*t))),hp,damage};
 });
 return separateMarkers(actors,19,width);
}

export function separateMarkers<T extends {x:number;y:number}>(actors:T[],top:number,width=640){
 // Keep the 24px health bars clear when routes converge. Only move the
 // displayed badges, leaving the recorded paths and round outcome intact.
 for(let pass=0;pass<16;pass++){
   let moved=false;
   for(let i=0;i<actors.length;i++)for(let j=0;j<i;j++){
     const a=actors[i],b=actors[j],dx=a.x-b.x,dy=a.y-b.y;
     const distance=Math.hypot(dx,dy*.78);
     if(distance>=31)continue;
     const push=(31.5-distance)/2;
     const x=distance?push*dx/distance:push,y=distance?push*dy/distance:0;
     a.x=Math.max(14,Math.min(width-14,a.x+x));a.y=Math.max(top,Math.min(388,a.y+y));
     b.x=Math.max(14,Math.min(width-14,b.x-x));b.y=Math.max(top,Math.min(388,b.y-y));
     moved=true;
   }
   if(!moved)break;
 }
 return actors;
}
