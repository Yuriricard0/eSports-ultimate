import {definitions,roles} from './attributes.ts';
import {isMode} from './modalities.ts';
import type {Player} from './recruitment.ts';

type Family='execução'|'leitura'|'equipe'|'controle';
function rule(name:string,family:Family,keys:string,description:string){
 return {name,family,keys:keys.split(' '),description};
}
// The first attribute anchors the interpretation. These are aptitudes, never match statistics.
export const technicalRules:Record<string,ReturnType<typeof rule>[]>={
 top:[
  rule('Duelista','execução','mechanics reflexes precision','Execução individual e resposta rápida em duelos.'),
  rule('Especialista Defensivo','controle','positioning consistency decisions','Posicionamento seguro e decisões consistentes na rota.'),
  rule('Iniciador de Combates','equipe','teamfights coordination execution','Entrada coordenada em lutas coletivas.'),
  rule('Dominador de Rota','execução','laning control mechanics','Controle e execução durante a fase de rotas.'),
  rule('Especialista em Objetivos','leitura','objectives map decisions','Leitura do mapa para disputar objetivos.'),
 ],
 jungle:[
  rule('Controlador de Objetivos','controle','objectives control precision','Controle e precisão nas disputas por objetivos.'),
  rule('Iniciador','execução','execution teamfights coordination','Sincronização com a equipe para iniciar lutas.'),
  rule('Leitor de Mapa','leitura','map reading vision','Interpretação de informações e espaços no mapa.'),
  rule('Suporte de Rotas','equipe','teamwork communication map','Apoio aos aliados a partir das informações do mapa.'),
 ],
 mid:[
  rule('Assassino Mecânico','execução','mechanics precision execution','Precisão na execução de sequências individuais.'),
  rule('Controlador Estratégico','leitura','reading positioning decisions','Leitura e posicionamento para ditar jogadas.'),
  rule('Dominador de Rota','controle','laning mechanics control','Controle técnico da fase de rotas.'),
  rule('Especialista em Explosão','execução','execution reflexes precision','Execução rápida e precisa em janelas curtas.'),
  rule('Utilidade Coletiva','equipe','teamwork teamfights coordination','Coordenação em lutas para apoiar o time.'),
  rule('Coordenador de Jogadas','leitura','coordination communication reading','Leitura de jogo compartilhada com a equipe.'),
 ],
 adc:[
  rule('Agressor de Rota','execução','laning mechanics precision','Pressão técnica durante a fase de rotas.'),
  rule('Especialista em Posicionamento','controle','positioning decisions reading','Escolha de posições com leitura de risco.'),
  rule('Dano Constante','execução','consistency precision control','Precisão e controle para sustentar a execução ofensiva.'),
  rule('Executor de Objetivos','controle','objectives precision execution','Execução precisa em disputas por objetivos.'),
  rule('Especialista em Teamfight','equipe','teamfights coordination teamwork','Contribuição sincronizada em confrontos coletivos.'),
 ],
 support_moba:[
  rule('Iniciador','execução','execution coordination teamfights','Execução sincronizada nas entradas em combate.'),
  rule('Protetor','equipe','teamwork positioning reflexes','Posicionamento e resposta rápida para apoiar aliados.'),
  rule('Especialista em Visão','leitura','vision map reading','Interpretação da visão e das informações de mapa.'),
  rule('Controlador de Confrontos','controle','control teamfights decisions','Controle e tomada de decisão em lutas coletivas.'),
  rule('Suporte Estratégico','leitura','communication reading leadership','Organização coletiva a partir da leitura de jogo.'),
 ],
 entry:[
  rule('Entry Explosivo','execução','reaction movement reflexes','Movimento e reação rápida em entradas.'),
  rule('Entry Coordenado','equipe','coordination execution communication','Sincronização da entrada com os companheiros.'),
  rule('Duelista Técnico','execução','aim recoil reflexes','Mira e domínio do recuo em duelos.'),
  rule('Criador de Espaço','controle','space movement positioning','Ocupação de espaço com posicionamento e movimento.'),
  rule('Especialista em Timing','leitura','reading awareness decisions','Leitura de oportunidades para entrar.'),
  rule('Entry Disciplinado','controle','composure consistency positioning','Controle de risco e consistência de posicionamento.'),
 ],
 support_fps:[
  rule('Especialista em Utilitários','execução','utility execution decisions','Escolha e execução do uso de utilitários.'),
  rule('Controlador de Espaço','controle','space map angles','Controle de regiões e ângulos do mapa.'),
  rule('Support Defensivo','leitura','positioning awareness angles','Cobertura de ângulos e leitura de ameaças.'),
  rule('Especialista em Execuções','equipe','coordination execution communication','Execuções sincronizadas com a equipe.'),
 ],
 awper:[
  rule('AWPer Defensivo','controle','angles positioning consistency','Estabilidade na defesa de ângulos.'),
  rule('AWPer Agressivo','execução','reaction aim reflexes','Resposta imediata em disputas de mira.'),
  rule('AWPer Móvel','execução','movement positioning awareness','Reposicionamento com atenção ao entorno.'),
  rule('AWPer Adaptativo','leitura','adaptation reading decisions','Ajuste de decisões conforme a leitura do adversário.'),
 ],
 igl:[
  rule('Estrategista','leitura','reading decisions map','Planejamento a partir da leitura do mapa.'),
  rule('Coordenador de Execuções','equipe','coordination communication execution','Condução de ações sincronizadas.'),
  rule('Líder Adaptativo','leitura','adaptation leadership awareness','Ajuste da liderança ao contexto da rodada.'),
  rule('Líder Defensivo','controle','leadership angles positioning','Organização das posições e coberturas defensivas.'),
  rule('Líder sob Pressão','equipe','composure leadership decisions','Compostura para liderar decisões difíceis.'),
 ],
 lurker:[
  rule('Infiltrador','execução','movement awareness positioning','Movimento independente com atenção ao entorno.'),
  rule('Leitor de Rotações','leitura','reading map awareness','Antecipação de movimentos pela leitura do mapa.'),
  rule('Controlador de Mapa','controle','map space angles','Controle territorial a partir de ângulos e espaços.'),
  rule('Lurker de Suporte','equipe','coordination communication movement','Coordenação das ações individuais com o plano coletivo.'),
 ],
};

type Basis=Pick<Player,'mode'|'role'|'attributes'>;
export function technicalProfile({mode,role,attributes}:Basis){
 if(!isMode(mode)||!roles[mode].includes(role)||!attributes)return;
 const value=(key:string)=>attributes[mode.toLowerCase()+'_'+key];
 const keys=definitions[mode];
 if(keys.some(k=>!Number.isFinite(value(k))||value(k)<1||value(k)>100))return;
 const mean=keys.reduce((sum,k)=>sum+value(k),0)/keys.length;
 const ranked=technicalRules[role].flatMap((rule,index)=>{
   const [a,b,c]=rule.keys.map(k=>value(k)-mean);
   const margin=Math.round((2*a+b+c)/4);
   return a>=4&&Math.min(b,c)>=0&&margin>=5?[{...rule,margin,index}]:[];
 }).sort((a,b)=>b.margin-a.margin||a.index-b.index);
 const primary=ranked[0];
 const secondary=ranked.find(r=>r.family!==primary.family&&r.margin>=primary.margin-3&&
   !primary.keys.includes(r.keys[0])&&r.keys.filter(k=>primary.keys.includes(k)).length<=1);
 const sorted=[...keys].sort((a,b)=>value(b)-value(a));
 return {primary,secondary,strengths:sorted.filter(k=>value(k)>=mean+2).slice(0,3),
   gaps:sorted.reverse().filter(k=>value(k)<=mean-2).slice(0,3),value};
}
export function technicalLabel(player:Basis){
 const profile=technicalProfile(player);
 return profile?profile.primary?.name??'Perfil equilibrado':'Dados insuficientes';
}
