import {useId} from 'react';
import type {EquipmentCategory,EquipmentProduct} from '../game-core/equipment';

type Parts={level:number;moba:boolean;finish:string};
const palettes=[
 ['#7c889a','#495462','#28333f'],['#59bcfa','#4f7691','#263b50'],
 ['#ffd080','#786759','#302c3a'],['#c19bff','#676187','#272138'],['#ff7796','#7d5968','#301e34'],
];
const categoryShapes={
 all:'M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h6v6h-6z',
 mouse:'M12 2a6 6 0 0 1 6 6v8a6 6 0 0 1-12 0V8a6 6 0 0 1 6-6zm0 3v4',
 keyboard:'M3 6h18v12H3zM6 10h2m3 0h2m3 0h2M6 14h2m3 0h7',
 headset:'M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v8H5l-2-2zm14 0h4v6l-2 2h-2z',
 monitor:'M3 4h18v12H3zm9 12v4m-5 0h10',
 computer:'M7 3h10v18H7zm3 4h4m-4 3h4m-2 6v1',
 chair:'M8 4h8v8H8zm-3 7v5h14v-5m-7 5v4m-5 1 5-1 5 1',
};

export function EquipmentCategoryIcon({category}:{category:EquipmentCategory|'all'}){
 return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d={categoryShapes[category]}/>
 </svg>;
}

function Mouse({level,moba,finish}:Parts){
 const shells=[
   'M43 77Q44 49 70 36Q109 13 158 37Q180 48 178 73L168 106Q160 126 119 125L73 120Q40 115 43 77Z',
   'M42 79Q43 58 63 53L76 33Q110 16 150 28Q177 36 182 62L173 96Q166 122 139 123L76 118Q37 115 42 79Z',
   'M42 86Q39 62 62 49L73 29 107 23 145 28Q179 34 182 61L170 86 163 111 137 125 77 119Q42 115 42 86Z',
   'M39 77L58 48 83 25 118 21 143 28 170 45 186 68 170 96 156 115 127 128 76 120 49 101Z',
   'M36 79L53 49 72 40 80 26 114 21 148 30 178 46 187 68 176 93 157 117 124 129 85 122 69 112 47 108Z',
 ];
 const shell=shells[level];
 return <g transform={moba?'translate(-4 1) scale(1.04 1)':''}>
   <path d={shell} fill="#101521" transform="translate(2 6)"/>
   <path d={shell} fill={finish} stroke="#929eaa" strokeOpacity=".68"/>
   <path d="M51 69Q81 76 106 66Q125 58 174 62M106 65 112 27" className="art-seam"/>
   <rect x="103" y="39" width="11" height="23" rx="5" className="art-inset" transform="rotate(9 109 50)"/>
   {moba?<g className="art-accent">{Array.from({length:6},(_,i)=><rect key={i} x={57+(i%3)*8} y={81+Math.floor(i/3)*9} width="5" height="5" rx="1"/>)}</g>:
     <path d="M56 93l20 3m-21-9 19 2" className="art-trim"/>}
   {level>=2&&<path d="M86 114q54 19 80-23" className="art-trim"/>}
   {level===3&&<path d="m108 81 5-5 5 5-5 5zm14 3 5-5 5 5-5 5zm14-2 5-5 5 5-5 5zm-29 12 5-5 5 5-5 5zm15 3 5-5 5 5-5 5zm14-2 5-5 5 5-5 5z" className="art-inset"/>}
   {level===4&&<path d="m106 87 11-13 7 9 15-4-14 17-9-6-15 5Z" className="art-accent"/>}
 </g>;
}

function Keyboard({level,moba,finish}:Parts){
 const widths=[186,174,155,137,160],w=widths[level]+(moba?10:0),left=(240-w)/2;
 const frame=level<2?`M${left} 47h${w}l12 68H${left-12}Z`:`M${left+8} 43h${w-14}l15 10 8 52-10 11H${left-13}l-8-10 9-52Z`;
 return <g>
   <path d={frame} fill="#080b11" transform="translate(0 6)"/>
   <path d={frame} fill={finish} stroke="#8796aa"/>
   <path d={`M${left-7} 111h${w+14}`} className="art-trim"/>
   {moba&&level===3&&<path d="M118 46h5l-2 57h-5Z" className="art-inset"/>}
   {Array.from({length:4},(_,row)=>Array.from({length:level<2?13:level===2?11:10},(_,col)=>{
     const last=level<2?12:level===2?10:9,cell=(w-15)/(last+1),x=left+7+col*cell;
     if(moba&&level===3&&col===5)return null;
     if(row===3&&col>2&&col<7)return col===3?<rect key={col} x={x} y={94} width={cell*(moba&&level===3?2:4)-2} height={9} rx="2" className="art-key"/>:null;
     return <rect key={col} x={x} y={55+row*13} width={cell-2} height="9" rx={level>1?2:1} className={moba&&level>0&&col<2?'art-accent':'art-key'}/>;
   }))}
   {level>=2&&<circle cx={left+w-12} cy="49" r="3" className="art-accent"/>}
   {level===4&&<path d={`M${left+9} 49h25m${w-59} 60h13`} className="art-trim"/>}
 </g>;
}

function Headset({level,moba,finish}:Parts){
 const bands=['M65 89V69Q65 24 120 24Q174 24 174 69v20','M63 89V66Q69 24 120 21Q170 24 177 66v23','M53 91V68L72 36Q90 17 120 17Q150 17 168 36l19 32v23','M52 89V61Q73 15 120 15Q166 15 188 61v28','M50 91V61L76 26 120 13l44 13 26 35v30'];
 return <g fill="none">
   <path d={bands[level]} stroke="#121a26" strokeWidth={level===0?11:15}/>
   <path d={bands[level]} stroke={finish} strokeWidth={level===0?6:10}/>
   {level>=2&&<path d="M72 62Q120 26 168 62" className="art-trim"/>}
   {[60,157].map((x,i)=><g key={x} transform={`translate(${x} 76)`}>
     <rect x={i?-3:-5} y="2" width={level>=2?34:28} height={level>=2?50:43} rx={level===0?9:level===2?6:13} fill={finish} stroke="#97a5b5"/>
     <rect x={i?-7:15} y="6" width="11" height="36" rx="5" className="art-inset"/>
     {level>=3&&<path d="M6 16v18m5-19v20m5-18v16" className="art-trim"/>}
   </g>)}
   <path d={moba?'M70 114q7 20 41 19':'M172 114q-10 18-38 17'} stroke="#7d899a" strokeWidth={level>1?5:3}/>
   <circle cx={moba?112:133} cy="131" r="4" className="art-accent"/>
 </g>;
}

function Monitor({level,moba,finish}:Parts){
 const screens=['M43 27h154v85H43Z','M34 24h172v86H34Z','M29 19h182v91H29Z','M17 27Q120 15 223 27v76q-103 14-206 0Z'];
 const feet=['M109 108h22v20h34v8H75v-8h34Z','M114 106h12v20l41 8v4H73v-4l41-8Z','M106 104h20v8l18 15 26 4v8H71v-8l49-4-14-11Z','M109 106h22l7 20 44 8v5H58v-5l45-8Z'];
 return <g>
   <path d={feet[level]} fill={finish} stroke="#9ba6aa"/>
   <path d={screens[level]} fill={finish} stroke="#a7b4c6"/>
   <path d={screens[level]} fill="#152c47" transform={level===0?'translate(12 10) scale(.9 .85)':'translate(5 6) scale(.96 .90)'}/>
   <path d={moba?'M45 85 80 62l41 8 30-20 43-3M58 92l44-9 41 1 30-14':'M49 87 93 44l31 26 31-17 38 24M67 94l43-23 22 15 44-15'} className="art-trim"/>
   <path d="M180 101h10" className="art-trim"/>
 </g>;
}

function Computer({level,moba,finish}:Parts){
 const cases=['M71 33h61l34-14h-60Zm0 0h61v105H71Zm61 0 34-14v105l-34 14Z',
   'M61 40l12-14h73l24-9 10 14v84l-28 22H61Zm91-5v102',
   'M58 31h87l39-16v102l-39 23H58Zm87 0v109',
   'M47 37l15-15h92l42-12v103l-44 26H47Zm105-99v99'];
 return <g>
   <path d={cases[level]} fill={finish} stroke="#a5acb9" strokeLinejoin="round"/>
   {level===0?<path d={moba?'M82 58h42m-42 8h42m-42 8h42m-35 45v9m10-9v9m10-9v9':'M82 54h43m-43 7h43m-43 7h43m-43 51h43'} className="art-seam"/>:
     <path d={level===3?'M156 40l34-15v84l-34 22Z':'M156 46l18-9v75l-18 12Z'} className="art-inset" stroke="#91a1af"/>}
   {level>=1&&Array.from({length:level===3?3:2},(_,i)=><g key={i}>
     <circle cx={moba?96:106} cy={58+i*29} r={level===3?11:13} className="art-inset"/>
     <circle cx={moba?96:106} cy={58+i*29} r={level===3?9:10} className="art-trim"/>
     <path d={`M${moba?90:100} ${58+i*29}h12`} className="art-seam"/>
   </g>)}
   <circle cx="78" cy="40" r="3" className="art-accent"/>
 </g>;
}

function Chair({level,moba,finish}:Parts){
 const backs=['M85 26q0-9 10-10h48q10 1 12 11l-6 53H92Z','M81 27l11-13h54l13 12-7 46-9 12H96L86 70Z','M80 39l14-6V16l11-8h29l12 8v17l15 6-11 47H91Z','M75 35l17-9h9V9h38v17h9l17 9-13 27-6 22H94l-7-22Z'];
 return <g>
   <path d="M118 105v24m0-4-38 12m38-12 36 10m-36-8 13 15m-13-15-15 15" className="art-seam" strokeWidth="5"/>
   {[80,103,131,154].map((x,i)=><circle key={x} cx={x} cy={i===0||i===3?138:143} r="4" className="art-inset"/>)}
   <path d={backs[level]} fill={finish} stroke="#9ba8b7"/>
   <path d={moba?'M87 54q33 13 66 0L149 73H92Z':'M89 47l17 15h27l18-15-4 31H93Z'} className="art-inset"/>
   {level===1&&<path d="M99 26h43m-48 6h53m-52 6h50m-47 6h44m-41 6h37" className="art-seam"/>}
   <path d={level<2?'M82 82Q119 71 158 82l10 13-17 13H91L75 96Z':'M75 84l19-8h51l21 8 8 14-20 11H87L69 98Z'} fill={finish} stroke="#9ba8b7"/>
   {level>=1&&<path d="M78 72H62l2 18m97-18h16l-2 18" className="art-seam" strokeWidth="5"/>}
   {level>=2&&<path d="M100 37q20-9 40 0m-44 35q24-9 48 0m-54 28h62" className="art-trim"/>}
 </g>;
}

const drawings:Record<EquipmentCategory,(props:Parts)=>React.JSX.Element>={mouse:Mouse,keyboard:Keyboard,headset:Headset,monitor:Monitor,computer:Computer,chair:Chair};

export function EquipmentArt({item}:{item:EquipmentProduct}){
 const id=useId(),level=item.tier-1,moba=item.mode==='MOBA';
 const [accent,light,dark]=palettes[level];
 const parts={level,moba,finish:`url(#${id})`};
 const kit=item.slots.length>1;
 const Device=drawings[item.slots[0]];
 return <svg className="equipment-product-art" viewBox="0 0 240 155" aria-hidden="true" focusable="false" style={{color:accent}}>
   <defs><linearGradient id={id} x2=".85" y2="1"><stop stopColor={light}/><stop offset="1" stopColor={dark}/></linearGradient></defs>
   <ellipse cx="120" cy="140" rx={kit?105:85} ry="7" fill="#060911" opacity=".62"/>
   {kit?<g>
     {level===4&&<path d="M22 14h196l13 18v90H9V32Z" fill="#201825" stroke="currentColor" strokeOpacity=".6"/>}
     <g transform="translate(9 6) scale(.61)"><Headset {...parts}/></g>
     <g transform="translate(108 18) scale(.58)"><Mouse {...parts}/></g>
     <g transform="translate(17 45) scale(.86)"><Keyboard {...parts}/></g>
   </g>:<Device {...parts}/>}
 </svg>;
}
