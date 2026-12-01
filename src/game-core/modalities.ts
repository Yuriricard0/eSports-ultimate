type ModalityDefinition={
 label:string;
 entry:'regional-division'|'ranking-circuit';
 series:'games'|'maps';
 attributes:string[];
 roles:string[];
};

// These keys and the lower-case attribute prefixes are part of saved data.
export const modalities={
 MOBA:{label:'League of Legends',entry:'regional-division',series:'games',
   attributes:['mechanics','reflexes','precision','execution','control','vision','positioning','objectives','map','decisions','reading','meta','laning','teamfights','consistency','adaptation','communication','coordination','teamwork','leadership'],
   roles:['top','jungle','mid','adc','support_moba']},
 FPS:{label:'Counter-Strike 2',entry:'ranking-circuit',series:'maps',
   attributes:['aim','reflexes','recoil','movement','reaction','positioning','map','utility','angles','execution','reading','decisions','adaptation','awareness','space','communication','coordination','leadership','consistency','composure'],
   roles:['entry','support_fps','awper','igl','lurker']},
} satisfies Record<string,ModalityDefinition>;

export type Mode=keyof typeof modalities;
export function isMode(value:unknown):value is Mode{
 return typeof value==='string'&&Object.hasOwn(modalities,value);
}
