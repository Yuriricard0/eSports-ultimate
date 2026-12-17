// Orientação da diretoria. Não participa do cálculo de atributos, orçamento ou resultados.
export const philosophies={
 formadora:{
   name:'Formação de Talentos',
   description:'Grandes organizações também podem nascer de pequenas promessas. Desenvolva talentos, construa seu elenco e forme a próxima geração de estrelas.',
   priorities:['Scouting','Academy','Desenvolvimento'],
   message:'A próxima estrela pode estar disputando uma partida anônima hoje. Dê a ela um lugar no seu primeiro elenco.',
   challenge:'Descobrir a primeira geração',
   advice:'Observe jovens por função antes de contratar.',
   target:'ranked:scouting',action:'Abrir scouting',
 },
 competitiva:{
   name:'Ambição Competitiva',
   description:'Seu objetivo é competir entre os melhores. Monte elencos fortes, enfrente grandes organizações e construa uma história de conquistas.',
   priorities:['Experiência','Reforços','Campeonatos'],
   message:'Antes de levantar a primeira taça, escolha quem vai defender seu escudo nas decisões.',
   challenge:'Montar um quinteto competitivo',
   advice:'Compare os atletas disponíveis para cada vaga.',
   target:'market',action:'Ver mercado',
 },
 sustentavel:{
   name:'Gestão Sustentável',
   description:'O sucesso não depende apenas de vitórias. Administre recursos com inteligência, invista no momento certo e construa uma organização preparada para durar.',
   priorities:['Salários','Custo-benefício','Investimentos'],
   message:'O primeiro contrato já faz parte da sua história. Construa uma equipe capaz de disputar esta temporada e as próximas.',
   challenge:'Montar o elenco dentro do orçamento',
   advice:'Confira o caixa antes de assumir salários.',
   target:'finances',action:'Ver finanças',
 },
 equilibrada:{
   name:'Projeto Equilibrado',
   description:'Uma organização precisa evoluir em diferentes áreas. Desenvolva talentos, dispute competições e encontre seu próprio caminho para o sucesso.',
   priorities:['Talentos','Finanças','Competitividade'],
   message:'Seu primeiro elenco vai dar identidade ao time. Combine a experiência de quem já competiu com a vontade de quem está chegando.',
   challenge:'Preparar a estreia',
   advice:'Escale um titular elegível por função.',
   target:'roster',action:'Gerir elenco',
 },
} as const;
export type Philosophy=keyof typeof philosophies;
export const defaultPhilosophy:Philosophy='equilibrada';
export function isPhilosophy(value:unknown):value is Philosophy{
 return typeof value==='string'&&Object.hasOwn(philosophies,value);
}
export function philosophyFor(value:unknown){
 return philosophies[isPhilosophy(value)?value:defaultPhilosophy];
}
