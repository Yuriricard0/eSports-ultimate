import {FantasyArena} from './FantasyArena';
import type {TacticalMap} from '../game-core/match-tactics';

const assets=import.meta.env.BASE_URL+'arenas/';
type Point=[number,number];
type Plot={x:number;y:number;size:number;angle:number;asset:string};
type District={paving:string;soil:string;blocks:string[];accent:string;seed:number;scale:number};
const districts:Record<string,District>={
 inferno:{paving:'cobbles',soil:'earth',blocks:['rowhouses','cloister','garden-villa','market-hall'],accent:'#896d54',seed:19,scale:1},
 mirage:{paving:'limestone',soil:'earth',blocks:['medina','blue-dome','medina','garden-villa'],accent:'#b39c73',seed:31,scale:1.08},
 nuke:{paving:'concrete',soil:'concrete',blocks:['warehouse','reactors','warehouse'],accent:'#657984',seed:43,scale:1.18},
 ancient:{paving:'masonry',soil:'moss',blocks:['temple','ritual-court','deep-woods','pine-ridge'],accent:'#657259',seed:59,scale:1.12},
 anubis:{paving:'sandstone',soil:'limestone',blocks:['pylons','colonnade','medina'],accent:'#b39b74',seed:71,scale:1.08},
};
function texture(id:string,name:string,w:number,h:number){
 return <pattern id={id} patternUnits="userSpaceOnUse" width={w} height={h}><image href={assets+'scenery/'+name+'.jpg'} width={w} height={h} preserveAspectRatio="none"/></pattern>;
}
function sprite(asset:string,x:number,y:number,w:number,h=w,angle=0,folder='blocks'){
 return <image key={[asset,x,y].join('-')} href={assets+folder+'/'+asset+'.png'} x={x-w/2} y={y-h/2} width={w} height={h} preserveAspectRatio="none" transform={angle?'rotate('+angle+' '+x+' '+y+')':undefined}/>;
}
function asPixels([x,y]:Point):Point{return [x*6.4,y*4];}
function routeDistance(x:number,y:number,[ax,ay]:Point,[bx,by]:Point){
 const dx=bx-ax,dy=by-ay;
 const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-ax-t*dx,y-ay-t*dy);
}
const canal:Point[]=[[270,-20],[248,73],[258,142],[291,194],[320,251],[334,321],[337,420]];
// Lots are laid out against the recorded streets. This local sequence only places scenery.
function parcels(district:District,paths:Point[][],sites:Point[]){
 let state=district.seed;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const plots:Plot[]=[];
 const segments=paths.flatMap(path=>path.slice(1).map((end,i)=>[path[i],end] as const));
 for(const size of [92,74,59,45,33].map(n=>n*district.scale)){
  for(let i=0;i<330;i++){
   const x=Math.round(next()*692-26),y=Math.round(next()*444-22);
   if(district===districts.anubis&&canal.slice(1).some((end,j)=>routeDistance(x,y,canal[j],end)<size*.6+16))continue;
   if(district===districts.inferno&&Math.hypot(x-287,y-203)<size*.5+22)continue;
   if(sites.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<size*.59+30))continue;
   let clearance=Infinity,angle=0;
   for(const [a,b] of segments){
    const distance=routeDistance(x,y,a,b);
    if(distance<clearance){clearance=distance;angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;}
   }
   if(clearance<size*.60+12||plots.some(p=>Math.hypot(x-p.x,y-p.y)<(p.size+size)*.5))continue;
   // Keep adjacent roof lines aligned, with plantings in the smallest lots.
   const asset=size<44&&district===districts.inferno?'cypress':district.blocks[Math.floor(next()*district.blocks.length)];
   plots.push({x,y,size,asset,angle:Math.round(angle/10)*10%90});
  }
 }
 return plots.sort((a,b)=>a.y-b.y);
}
export function ArenaScenery({arena,map}:{arena:string;map?:TacticalMap}){
 if(arena==='eternity')return <FantasyArena/>;
 if(!map)return null;
 const paths=map.paths.map(route=>route.map(asPixels)),sites=map.sites.map(asPixels);
 const roads=paths.map(path=>'M'+path.map(p=>p.join(',')).join('L')).join(' ');
 const theme=districts[arena];
 if(!theme)return <path d={roads} fill="none" stroke="#839298" strokeWidth="22"/>;
 const paving='paving-'+arena,soil='soil-'+arena;
 const lots=parcels(theme,paths,sites);
 return <g aria-hidden="true">
  <defs>{texture(paving,theme.paving,67,53)}{texture(soil,theme.soil,100,79)}
   {arena==='anubis'&&texture('canal-water','stream',113,92)}
   <linearGradient id="district-light" x1="0" y1="0" x2="1" y2=".85"><stop stopColor="#ffdc9e" stopOpacity=".08"/><stop offset=".55" stopColor="#233548" stopOpacity=".04"/><stop offset="1" stopColor="#122634" stopOpacity=".38"/></linearGradient>
  </defs>
  <rect width="640" height="400" fill={'url(#'+soil+')'}/><rect width="640" height="400" fill={theme.accent} opacity=".54"/>
  {arena==='anubis'&&<g fill="none" strokeLinejoin="round"><polyline points={canal.map(p=>p.join(',')).join(' ')} stroke="#8e775d" strokeWidth="38"/><polyline points={canal.map(p=>p.join(',')).join(' ')} stroke="url(#canal-water)" strokeWidth="33"/></g>}
  <g strokeLinejoin="round" strokeLinecap="round" fill="none">
   <path d={roads} stroke={theme.accent} strokeWidth="37"/><path d={roads} stroke={'url(#'+paving+')'} strokeWidth="34"/>
  </g>
  {sites.map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><rect x="-37" y="-29" width="74" height="58" rx="3" fill={'url(#'+paving+')'}/><rect x="-32" y="-24" width="64" height="48" rx="2" fill="none" stroke="#e3bd76" strokeWidth="1.5" strokeDasharray="7 3"/></g>)}
  {lots.map(p=>sprite(p.asset,p.x,p.y,p.size,p.size,p.angle,p.asset==='cypress'?'scenery':'blocks'))}
  {arena==='inferno'&&sprite('fountain',287,203,52,46,0,'scenery')}
  <rect width="640" height="400" fill="url(#district-light)"/>
  {Object.entries(districtLabels[arena]??{}).map(([asset,label])=>{
   const plot=lots.filter(p=>p.asset===asset&&p.x>55&&p.x<585&&p.y>45&&p.y<350).sort((a,b)=>b.size-a.size)[0];
   return plot&&<g key={asset} className="arena-caption" transform={'translate('+plot.x+' '+(plot.y+plot.size*.35)+')'}><path d="M-25 -7h50l3 7-3 7h-50l-3-7Z"/><text y="3.6">{label}</text></g>;
  })}
 </g>;
}
const districtLabels:Record<string,Record<string,string>>={
 inferno:{cloister:'Claustro','market-hall':'Mercado'},mirage:{medina:'Medina','blue-dome':'Cúpula'},
 nuke:{warehouse:'Galpão',reactors:'Reatores'},ancient:{temple:'Templo','ritual-court':'Ruínas'},anubis:{colonnade:'Colunata',pylons:'Pórtico'},
};

