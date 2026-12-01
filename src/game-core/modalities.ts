type ModalityDefinition={
 label:string;
 entry:'regional-division'|'ranking-circuit';
 series:'games'|'maps';
 attributes:string[];
 roles:string[];
};

// These keys and the lower-case attribute prefixes are part of saved data.
export const modalities={
 MOBA:{label:'Legends of Eternity',entry:'regional-division',series:'games',
   attributes:['mechanics','reflexes','precision','execution','control','vision','positioning','objectives','map','decisions','reading','meta','laning','teamfights','consistency','adaptation','communication','coordination','teamwork','leadership'],
   roles:['top','jungle','mid','adc','support_moba']},
 FPS:{label:'Strike Division',entry:'ranking-circuit',series:'maps',
   attributes:['aim','reflexes','recoil','movement','reaction','positioning','map','utility','angles','execution','reading','decisions','adaptation','awareness','space','communication','coordination','leadership','consistency','composure'],
   roles:['entry','support_fps','awper','igl','lurker']},
} satisfies Record<string,ModalityDefinition>;

export type Mode=keyof typeof modalities;
export function isMode(value:unknown):value is Mode{
 return typeof value==='string'&&Object.hasOwn(modalities,value);
}

export const modalityOptions=(Object.keys(modalities) as Mode[]).map(value=>({value,label:modalities[value].label}));

export function modalityLabel(value:string){
 return isMode(value)?modalities[value].label:value;
}

// Exact labels for built-in UEM competitions. Historical text and custom names stay as stored.
const competitionLabels=new Map([
 ['Mundial de MOBA',`Mundial de ${modalities.MOBA.label}`],
 ['Circuito Regional CS2',`Circuito Regional de ${modalities.FPS.label}`],
 ['Classificatória fechada CS2',`Classificatória fechada de ${modalities.FPS.label}`],
 ['Copa Inter-regional CS2',`Copa Inter-regional de ${modalities.FPS.label}`],
 ['Liga Internacional CS2',`Liga Internacional de ${modalities.FPS.label}`],
 ['Major de Counter-Strike',`Major de ${modalities.FPS.label}`],
]);

export function competitionLabel(name:string){
 return competitionLabels.get(name)??name;
}
