const art=import.meta.env.BASE_URL+'arenas/eternity/';
const valleyZones={
 top:'M108 287C81 249 93 209 103 172S118 99 151 82C189 61 255 66 296 62S397 57 458 70',
 mid:'M111 291C163 274 186 251 224 235S295 208 329 180S416 122 468 90',
 bot:'M117 296C182 319 247 314 303 319S443 332 510 311C548 299 551 274 544 242S530 161 496 95',
 river:'M110 139C148 139 164 144 179 158S205 178 234 179S275 184 292 195S326 202 350 214S375 229 405 235S450 247 470 258S518 274 550 278',
};
type Feature=[kind:'camp'|'ridge'|'spine',x:number,y:number,w:number,h:number,mirror?:boolean];
const forest:Feature[]=[
 ['ridge',182,95,83,44],['camp',248,94,69,45],['ridge',314,86,67,46,true],['spine',379,88,63,56],
 ['camp',140,123,45,35],['ridge',206,124,68,49,true],['spine',274,128,57,57,true],['camp',333,124,65,44],
 ['ridge',386,133,54,41],['camp',442,151,71,45],['ridge',497,147,53,45,true],
 ['camp',233,159,59,42],['camp',299,161,51,42,true],['ridge',359,156,47,34],
 ['camp',134,188,59,56,true],['spine',187,202,63,61],['ridge',247,203,72,48],
 ['ridge',143,238,58,39,true],['camp',204,225,50,36],['spine',261,263,62,60],
 ['ridge',299,231,59,42,true],['camp',333,258,65,48],['spine',393,267,61,54,true],
 ['ridge',454,287,80,45],['camp',501,282,58,43],['camp',211,284,63,50],
 ['ridge',291,297,65,43],['ridge',368,305,71,39,true],['camp',408,195,60,46],
 ['spine',466,191,61,59,true],['ridge',511,218,59,40],['camp',365,185,44,37],
];
const towers=[[97,227],[110,165],[159,80],[208,311],[298,317],[212,238],[333,61],[408,64],[527,181],[545,247],[478,319],[385,140]];
function prop(kind:string,x:number,y:number,width:number,height:number,mirror=false){
 return <g key={kind+'-'+x+'-'+y} transform={'translate('+x+' '+y+') scale('+(mirror?-1:1)+' 1)'}><image href={art+kind+'.png'} x={-width/2} y={-height/2} width={width} height={height} preserveAspectRatio="none"/></g>;
}
export function FantasyArena(){
 const lanes=[valleyZones.top,valleyZones.mid,valleyZones.bot].join(' ');
 const trails='M112 249Q143 253 161 235T201 205Q226 196 247 187 M144 159Q176 178 195 163T218 129Q230 109 265 107T317 95 M230 274Q251 244 285 243T321 218 M295 313Q316 294 350 283T398 247 M366 162Q392 176 418 163T465 177 M396 113Q387 96 358 103T306 117 M496 243Q476 225 446 222T398 215';
 const banks='M104 133Q138 126 163 138Q176 142 189 154Q206 169 235 170Q266 166 289 181Q310 193 338 194Q356 197 376 214Q393 225 421 225Q448 225 476 247Q509 263 552 271L552 281Q517 286 485 274Q458 264 442 253Q423 244 402 246Q377 247 352 229Q337 217 308 213Q286 212 267 196Q250 186 225 188Q193 189 171 169Q153 149 135 148L106 145Z';
 return <g aria-hidden="true">
  <defs>
   <linearGradient id="valley-water" x2=".25" y2="1"><stop stopColor="#192d3e"/><stop offset=".4" stopColor="#214951"/><stop offset=".76" stopColor="#164252"/><stop offset="1" stopColor="#132f3b"/></linearGradient>
   <pattern id="valley-current" width="117" height="73" patternUnits="userSpaceOnUse"><image href={import.meta.env.BASE_URL+'arenas/scenery/stream.jpg'} width="117" height="73" preserveAspectRatio="none"/></pattern>
   <pattern id="valley-earth" width="98" height="61" patternUnits="userSpaceOnUse"><image href={import.meta.env.BASE_URL+'arenas/scenery/earth.jpg'} width="98" height="61" preserveAspectRatio="none"/></pattern>
   <linearGradient id="valley-shade" x1=".4" y1="0" x2=".6" y2="1"><stop stopColor="#18394e" stopOpacity=".2"/><stop offset=".6" stopColor="#152b43" stopOpacity=".14"/><stop offset="1" stopColor="#0c2337" stopOpacity=".24"/></linearGradient>
  </defs>
  <image href={art+'highlands.jpg'} width="640" height="400"/>
  <g fill="none" strokeLinecap="round"><path d={trails} stroke="#7b7045" strokeWidth="5" opacity=".55"/>
   <path d={lanes} stroke="#857447" strokeWidth="12" opacity=".72"/><path d={lanes} stroke="url(#valley-earth)" strokeWidth="9" opacity=".38"/>
  </g>
  <path d={banks} fill="url(#valley-water)" stroke="#44594c" strokeWidth="2"/>
  <path d={banks} fill="url(#valley-current)" opacity=".19"/>
  <g fill="#718078" stroke="#455d58" strokeWidth=".8">
   <ellipse cx="304" cy="205" rx="4" ry="1.7"/><ellipse cx="310" cy="201" rx="3.7" ry="1.5"/>
   <ellipse cx="316" cy="197" rx="3.6" ry="1.7"/><ellipse cx="321" cy="193" rx="4" ry="1.5"/>
  </g>
  {forest.map(([kind,x,y,w,h,mirror],i)=>{
   const trees=import.meta.env.BASE_URL+'arenas/scenery/grove.png';
   const edge=mirror?-.3:.3;
   return <g key={x+'-'+y}>
    {prop(kind,x,y,w,h,mirror)}
    <image href={trees} x={x+w*edge-w*.19} y={y-h*.56} width={w*.41} height={h*.69}/>
    {i%3!==1&&<image href={trees} x={x-w*edge-w*.14} y={y-h*.39} width={w*.29} height={h*.53}/>}
   </g>;
  })}
  {prop('west',111,291,149,115)}{prop('east',463,84,108,75)}
  {towers.map(([x,y],i)=><g key={x} style={i>=6?{filter:'hue-rotate(145deg)'}:undefined}>{prop('tower',x,y-4,20+y*.017,20+y*.017)}</g>)}
  <rect width="640" height="400" fill="url(#valley-shade)"/>
 </g>;
}
