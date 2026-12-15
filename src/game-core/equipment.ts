export const equipmentQuality=[
 [1,'Básico',15000,.0012],[2,'Intermediário',36000,.008],[3,'Profissional',78000,.02],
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
export const equipmentCollections=[
 {id:'coral',brand:'Maré Oficina',line:'Coral',finish:'coral e creme',tier:2,priceFactor:1.12,bonus:.0012,cover:'mouse'},
 {id:'cobalt',brand:'Azulito Works',line:'Cobalto',finish:'azul-cobalto e branco',tier:3,priceFactor:1.12,bonus:.0012,cover:'keyboard'},
 {id:'acid',brand:'Vitra Volt',line:'Íon',finish:'verde-lima e grafite',tier:4,priceFactor:1.12,bonus:.0012,cover:'headset'},
 {id:'mint',brand:'Broto Studio',line:'Pistache',finish:'menta e marfim',tier:1,priceFactor:1.08,bonus:.0006,cover:'monitor'},
 {id:'amber',brand:'Forja Oito',line:'Brasa',finish:'âmbar e carvão',tier:3,priceFactor:1.25,bonus:.0024,cover:'computer'},
 {id:'violet',brand:'Lila Circuit',line:'Ametista',finish:'lavanda e prata',tier:4,priceFactor:1.25,bonus:.0024,cover:'chair'},
] as const;
const catalogLines=[
 ...equipmentCollections,
 {id:'dune',brand:'Salina Lab',line:'Duna',finish:'areia e grafite',tier:1,priceFactor:1.04,bonus:.0003},
 {id:'forest',brand:'Orla Tech',line:'Bosque',finish:'verde-floresta e creme',tier:1,priceFactor:1.18,bonus:.0009},
 {id:'copper',brand:'Norte Oficina',line:'Cobre',finish:'marinho e cobre',tier:2,priceFactor:1.06,bonus:.0006},
 {id:'crimson',brand:'Boxe Sete',line:'Carmim',finish:'vermelho fosco e preto',tier:2,priceFactor:1.2,bonus:.0018},
 {id:'aqua',brand:'Clara Input',line:'Maré Alta',finish:'branco e água-marinha',tier:3,priceFactor:1.06,bonus:.0006},
 {id:'gold',brand:'Oito Quilates',line:'Âurea',finish:'grafite e dourado',tier:3,priceFactor:1.18,bonus:.0018},
 {id:'titan',brand:'Nervo Metal',line:'Titânio',finish:'cinza metálico',tier:4,priceFactor:1.06,bonus:.0006},
 {id:'ice',brand:'Glacial Hardware',line:'Geada',finish:'azul-gelo e marinho',tier:4,priceFactor:1.18,bonus:.0018},
 {id:'onyx',brand:'Umbral Design',line:'Ônix',finish:'preto e violeta',tier:4,priceFactor:1.30,bonus:.003},
] as const;
const standardCatalog=equipmentQuality.flatMap(([tier,label,price,training])=>(['MOBA','FPS'] as const).flatMap(mode=>[{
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
const designNames={mouse:'Glide',keyboard:'Keys',headset:'Wave',monitor:'Frame',computer:'Core',chair:'Forma'};
const lanModels={
 mouse:{tier:3,name:'Curva R2 RGB',description:'Mouse sem fio de perfil assimétrico, com dois botões sob o polegar, laterais texturizadas e faixa RGB na traseira.'},
 keyboard:{tier:3,name:'Pulso TKL RGB',description:'Teclado mecânico sem bloco numérico. O cabo USB-C removível facilita o transporte e o layout compacto libera espaço para o mouse. RGB por tecla.'},
 headset:{tier:2,name:'Cabine H2',description:'Headset fechado com fio, almofadas de tecido e microfone de haste flexível para conversar com a equipe.'},
 monitor:{tier:4,name:'Linha 240',description:'Monitor plano de 24,5 polegadas e 240 Hz. A coluna tem ajuste de altura e a base compacta deixa espaço para inclinar o teclado.'},
 computer:{tier:4,name:'Fluxo M RGB',description:'PC microATX com frente em malha, três ventoinhas RGB na entrada de ar e cooler de torre. A lateral de vidro dá acesso à placa de vídeo.'},
 chair:{tier:2,name:'Turno Mesh',description:'Cadeira com encosto em tela, apoio lombar regulável e braços ajustáveis para alinhar os antebraços à mesa.'},
} as const;
// Construction details are shared by the two division editions of each model.
const workshopSpecs:Partial<Record<string,Record<EquipmentCategory,string>>>={
 dune:{mouse:'Sensor óptico e roda de borracha.',keyboard:'Teclas de perfil baixo e setas dedicadas.',headset:'Microfone em haste e arco acolchoado.',monitor:'Painel de 24 polegadas com ajuste de inclinação.',computer:'Gabinete compacto com refrigeração a ar.',chair:'Assento de tecido e regulagem de altura.'},
 forest:{mouse:'Concha arredondada e dois atalhos laterais.',keyboard:'Teclas de curso longo e moldura compacta.',headset:'Conchas fechadas e almofadas macias.',monitor:'Tela plana de 100 Hz com base curta.',computer:'Frente com entradas verticais de ar.',chair:'Encosto alto e braços de apoio.'},
 copper:{mouse:'Pegada baixa e laterais de apoio para o polegar.',keyboard:'Formato compacto com fileira de funções.',headset:'Arco revestido e conchas articuladas.',monitor:'Painel IPS de 120 Hz para setups compactos.',computer:'Torre curta com entradas de ar laterais.',chair:'Assento ajustável e encosto acolchoado.'},
 crimson:{mouse:'Botões laterais e superfície fosca para a pegada.',keyboard:'Teclas de contraste nas extremidades e bloco de setas.',headset:'Microfone flexível para comunicação em equipe.',monitor:'Painel de 144 Hz com ajuste de inclinação.',computer:'Refrigeração a ar e lateral de inspeção.',chair:'Encosto com apoios laterais e braços ajustáveis.'},
 aqua:{mouse:'Faixa RGB na base e corpo compacto sem fio.',keyboard:'Teclas mecânicas com RGB e cabo removível, inspiradas na linha K70 da Corsair.',headset:'Almofadas de espuma e microfone destacável, inspirados no HyperX Cloud III.',monitor:'Painel IPS de 165 Hz com bordas finas.',computer:'Ventoinhas iluminadas e lateral transparente.',chair:'Encosto estofado com apoio cervical.'},
 gold:{mouse:'Sensor óptico com ajustes de sensibilidade e comandos laterais.',keyboard:'Comutadores substituíveis e placa com montagem elástica, inspirados no Keychron Q1 Max.',headset:'Conchas fechadas com almofadas substituíveis.',monitor:'Painel de 180 Hz e suporte de altura ajustável.',computer:'Entrada de ar frontal e filtros removíveis, inspirados nos gabinetes Fractal Design Meshify.',chair:'Apoios de braço reguláveis e encosto alto.'},
 titan:{mouse:'Concha leve sem fio para movimentos amplos, inspirada na família Logitech G PRO X SUPERLIGHT.',keyboard:'Chassi de alumínio e teclas mecânicas substituíveis.',headset:'Hastes metálicas e microfone de haste removível.',monitor:'Painel de 240 Hz para torneios, inspirado na família BenQ ZOWIE XL.',computer:'Torre de acabamento metálico com refrigeração a ar.',chair:'Encosto em tela com apoio lombar e ajuste de altura.'},
 ice:{mouse:'Pegada texturizada com iluminação RGB na base.',keyboard:'Retroiluminação RGB e teclas de alto contraste.',headset:'Almofadas envolventes com anel iluminado.',monitor:'Painel rápido de 240 Hz com ajuste de altura.',computer:'Ventoinhas RGB atrás do painel de vidro.',chair:'Encosto em tela e apoio de cabeça independente.'},
 onyx:{mouse:'Perfil baixo, conexão sem fio e iluminação violeta.',keyboard:'Base rígida e comutadores mecânicos de curso linear.',headset:'Arco acolchoado e iluminação nas conchas.',monitor:'Painel de 360 Hz com suporte ajustável.',computer:'Torre com janela lateral e refrigeração dedicada à placa de vídeo.',chair:'Apoio lombar e braços com ajuste em quatro direções, inspirados na Secretlab TITAN Evo.'},
};
export const equipmentCatalog=standardCatalog.flatMap(product=>{
 if(product.slots.length!==1)return [product];
 const slot=product.slots[0];
 const variants=catalogLines.filter(line=>line.tier===product.tier).map(collection=>({...product,id:product.id+'-'+collection.id,
   name:[collection.line,designNames[slot],product.mode==='FPS'?'Strike':'Nexus'].join(' '),
   manufacturer:collection.brand,price:Math.round(product.price*collection.priceFactor),training:product.training+collection.bonus,
   description:equipmentCategories[slot]+' da coleção '+collection.line+', em '+collection.finish+'. '+(workshopSpecs[collection.id]?.[slot]??product.description),
 }));
 const model=lanModels[slot];
 if(product.tier!==model.tier)return [product,...variants];
 return [product,...variants,{...product,id:product.id+'-lan',manufacturer:'Bancada LAN',
   name:model.name+(product.mode==='FPS'?' SD':' LE'),description:model.description}];
});
export function equipmentArtPaths(product:EquipmentProduct){
 const collection=catalogLines.find(line=>product.id.endsWith('-'+line.id));
 const finish=product.id.endsWith('-lan')?'lan':collection?.id??(product.tier===5?(product.mode==='FPS'?'acid':'coral'):product.tier);
 return product.slots.map(slot=>'assets/equipment/catalog/'+slot+'-'+finish+'.jpg');
}

export type EquipmentStock={sku:string;quantity:number};
export type EquipmentAssignment={player_id:number;category:EquipmentCategory;sku:string;unit:number};
export const setupTrainingLimit=.03;
export function setupTraining(mode:string,rows:EquipmentAssignment[],playerId:number){
 const occupied=new Set<EquipmentCategory>();
 let total=0;
 for(const row of rows){
   if(row.player_id!==playerId||occupied.has(row.category)||!Number.isSafeInteger(row.unit)||row.unit<1)continue;
   const item=equipmentCatalog.find(item=>item.id===row.sku&&item.mode===mode);
   if(!item?.slots.includes(row.category))continue;
   occupied.add(row.category);
   total+=item.training/6;
 }
 return Math.min(setupTrainingLimit,total);
}
export function sponsorKit(id:string){
 const key=id.split(':').at(-1);
 return key==='arcgear'||key==='lumera-hybrid'?'fps-5':key==='loomgear'?'moba-5':undefined;
}
export const sponsorKitCount=(id:string)=>Number(id.match(/:q([1-5]):/)?.[1])||(id.endsWith(':lumera-hybrid')?2:5);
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
