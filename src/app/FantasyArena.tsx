// Apenas iluminação do cenário. Não representa ações ou objetivos da simulação.
const lights=[
 [94,252,'#60eaff'],[488,38,'#ff512d'],[230,125,'#de7eff'],[401,166,'#ffb842'],
] as const;
export function FantasyArena(){
 return <g className="valley-lights" aria-hidden="true">
   {lights.map(([x,y,color],index)=><g key={x} transform={'translate('+x+' '+y+')'} fill={color}>
     <g className="valley-glow" style={{animationDelay:-index*1.7+'s'}}>
       <circle r={index<2?23:12} opacity=".12"/>
       <circle r={index<2?13:6} opacity=".20"/>
       <circle r={index<2?5:2} fill="#fff" opacity=".32"/>
     </g>
     {[-6,1,7].map((dx,i)=><circle key={dx} className="valley-spark" cx={dx} cy="-2" r=".85"
       style={{animationDelay:-(i*1.4+index*.7)+'s'}}/>)}
   </g>)}
 </g>;
}
