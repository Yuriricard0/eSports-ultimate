export const equipmentQuality=[
 [1,'Básico',15000,0],[2,'Intermediário',36000,.008],[3,'Profissional',78000,.02],
 [4,'Elite',145000,.026],[5,'Exclusivo',0,.03],
] as const;
export const equipmentCategories={
 mouse:'Mouse',keyboard:'Teclado',headset:'Headset',monitor:'Monitor',computer:'Computador',chair:'Cadeira',
} as const;
export type EquipmentCategory=keyof typeof equipmentCategories;
const models={
 mouse:{
   FPS:['Vector One','Vector Pulse','Vector Sprint','Vector Carbon'],
   MOBA:['Tempo One','Tempo Duo','Tempo Atlas','Tempo Grid'],
   descriptions:['Corpo convencional e roda com acabamento fosco.','Concha mais baixa e laterais texturizadas para a pegada.','Carcaça ergonômica recortada com comandos dedicados.','Estrutura leve com recortes, apoios laterais e acabamento premium.'],
 },
 keyboard:{
   FPS:['Relay 104','Relay Compact','Relay TKL','Relay Sixty'],
   MOBA:['Chord 104','Chord 96','Chord Macro','Chord Split'],
   descriptions:['Layout convencional de membrana com moldura simples.','Moldura compacta com teclas direcionais separadas.','Base reforçada e comandos dedicados em um layout competitivo.','Formato reduzido, placa aparente e controles usinados.'],
 },
 headset:{
   FPS:['Signal Core','Signal Flex','Signal Comms','Signal Open'],
   MOBA:['Chordline Core','Chordline Flex','Chordline Comms','Chordline Open'],
   descriptions:['Arco simples, cabo fixo e microfone integrado.','Almofadas maiores e arco acolchoado.','Hastes articuladas e microfone ajustável.','Arco de suspensão e conchas com grade externa.'],
 },
 monitor:{
   FPS:['Lumera Frame','Lumera Glide','Lumera Pivot','Lumera Horizon'],
   MOBA:['Lumera Panel','Lumera Edge','Lumera Arc','Lumera Vista'],
   descriptions:['Tela plana com moldura larga e base fixa.','Painel de bordas mais finas com pé metálico.','Suporte articulado e painel com dimensões de competição.','Painel panorâmico curvo, com moldura fina e base larga.'],
 },
 computer:{
   FPS:['Núcleo Station','Núcleo Vent','Núcleo Air','Núcleo Prism'],
   MOBA:['Núcleo Desk','Núcleo Stack','Núcleo Mesh','Núcleo Vault'],
   descriptions:['Gabinete fechado em aço com ventilação frontal.','Frente ventilada, portas acessíveis e chassi mais compacto.','Fluxo de ar reforçado, entrada em malha e painel de inspeção.','Chassi de câmara dupla com painel de vidro e ventilação dedicada.'],
 },
 chair:{
   FPS:['Vértice Task','Vértice Mesh','Vértice Grip','Vértice Apex'],
   MOBA:['Vértice Desk','Vértice Air','Vértice Flex','Vértice Form'],
   descriptions:['Encosto curto e apoio simples para sessões de treino.','Encosto em tela com braços e assento mais largo.','Encosto alto com apoio lombar e braços reguláveis.','Encosto dividido, apoio cervical dedicado e estrutura reforçada.'],
 },
};
const kits={
 FPS:['Linha Base','Ritmo','Sprint','Carbon','ArcForge Signature'],
 MOBA:['Linha Base','Cadência','Comando','Atlas','Loom Input Signature'],
};
const kitDescriptions=['Trio funcional com construção simples.','Trio compacto, com superfícies texturizadas e almofadas maiores.','Periféricos de competição com comandos dedicados e microfone articulado.','Trio premium com periféricos leves e acabamentos reforçados.','Edição de patrocínio com gravações e peças personalizadas.'];
export const equipmentCatalog=equipmentQuality.flatMap(([tier,label,price,training])=>(['MOBA','FPS'] as const).flatMap(mode=>[{
 id:mode.toLowerCase()+'-'+tier,mode,tier,label,price,training,
 name:(mode==='FPS'?'Kit Precisão ':'Kit Controle ')+kits[mode][tier-1],
 description:'Mouse, teclado e headset. '+kitDescriptions[tier-1],
 manufacturer:mode==='FPS'?'ArcForge':'Loom Input',slots:['mouse','keyboard','headset'] as EquipmentCategory[],
},...(['mouse','keyboard','headset','monitor','computer','chair'] as const).filter(()=>tier<5).map((slot,index)=>({
 id:mode.toLowerCase()+'-'+slot+'-'+tier,mode,tier,label,training,
 price:Math.round(price*[.32,.39,.29,2.3,4.8,1.6][index]),
 manufacturer:['ArcForge','Loom Input','Sonara','Lumera','Núcleo Systems','Vértice Seat'][index],
 name:models[slot][mode][tier-1],
 description:models[slot].descriptions[tier-1]+(slot==='mouse'&&mode==='MOBA'?' Inclui comandos laterais para atalhos.':''),
 slots:[slot] as EquipmentCategory[],
}))]));
export type EquipmentProduct=typeof equipmentCatalog[number];

export type EquipmentStock={sku:string;quantity:number};
export type EquipmentAssignment={player_id:number;category:EquipmentCategory;sku:string;unit:number};
export function setupTraining(mode:string,rows:EquipmentAssignment[],playerId:number){
 return Math.min(.03,rows.filter(row=>row.player_id===playerId).reduce((sum,row)=>{
   const item=equipmentCatalog.find(item=>item.id===row.sku&&item.mode===mode);
   return sum+(item?.training??0)/6;
 },0));
}
export function sponsorKit(id:string){
 const key=id.split(':').at(-1);
 return key==='arcgear'||key==='lumera-hybrid'?'fps-5':key==='loomgear'?'moba-5':undefined;
}
export const sponsorKitCount=(id:string)=>id.endsWith(':lumera-hybrid')?2:5;
export const sponsorCashOnlyValue=(id:string,payment:number)=>sponsorKit(id)&&!id.endsWith(':lumera-hybrid')?0:payment;

export const equipmentSchema=`
CREATE TABLE IF NOT EXISTS web_equipment_stock(
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,sku TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0),PRIMARY KEY(career_id,sku)
);
CREATE TABLE IF NOT EXISTS web_equipment_setup(
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,player_id INTEGER NOT NULL,category TEXT NOT NULL,
 sku TEXT NOT NULL,unit INTEGER NOT NULL CHECK(unit>0),
 PRIMARY KEY(career_id,player_id,category), UNIQUE(career_id,sku,unit,category),
 FOREIGN KEY(career_id,sku) REFERENCES web_equipment_stock(career_id,sku)
);`;
