export function ChoiceGroup<T extends string|number>({label,options,value,onChange}:{
 label:string;options:ReadonlyArray<{value:T;label:string}>;value:T;onChange:(value:T)=>void;
}){
 return <div className="choice-group" role="group" aria-label={label}>
   {options.map(option=><button type="button" key={option.value} aria-pressed={value===option.value} onClick={()=>onChange(option.value)}>
     {option.label}
   </button>)}
 </div>;
}
