import {athleteAge} from './development.ts';
import type {Player} from './recruitment.ts';
import type {PerkInstance} from './traits.ts';

export const personalObjectiveNames={titles:'Conquistar títulos',recognition:'Ganhar reconhecimento',stability:'Buscar estabilidade profissional',
 opportunity:'Conseguir a primeira oportunidade',starting:'Conquistar a titularidade',potential:'Desenvolver o potencial',
 international:'Disputar uma competição internacional',world:'Vencer um título internacional',legacy:'Ser referência na modalidade',
 stay:'Permanecer na organização',recover:'Recuperar espaço competitivo',challenge:'Buscar um novo desafio',finish:'Competir em alto nível na reta final'};
export const objectiveDetails={
 opportunity:'Busca uma estreia profissional em série oficial.',starting:'Quer se firmar com participações regulares na equipe principal.',
 potential:'Prioriza o desenvolvimento técnico e oportunidades progressivas.',
 international:'Quer testar seu jogo contra o cenário internacional.',world:'Busca vencer uma campanha internacional.',
 legacy:'Quer manter uma trajetória de destaque após o primeiro título internacional.',
 stay:'Valoriza a continuidade do trabalho no clube.',recover:'Quer voltar a participar regularmente das séries oficiais.',
 challenge:'Considera outras oportunidades após perder espaço em avaliações consecutivas.',
 finish:'Valoriza seguir competindo em alto nível enquanto estiver em atividade.',
 titles:'Busca conquistas esportivas. O histórico de títulos está na trajetória do atleta.',
 recognition:'Valoriza espaço em equipe. Ao receber uma proposta como reserva, eleva sua expectativa salarial.',
 stability:'Valoriza continuidade. Quando a participação fica muito abaixo do papel prometido, a perda de moral por essa avaliação é menor.'
};
export type PersonalObjective=keyof typeof personalObjectiveNames;
export type PerkInfluence={day:number;perkId:string;metric:'strength'|'morale'|'fatigue';delta:number;result:'win'|'loss';opponent?:string;mode?:string};

export function withPersonalObjective(player:Player,day:number):Player{
 if(player.personalObjective)return player;
 const age=athleteAge(player.birthDay,day);
 const experienced=!!player.team||!!player.organization||player.history?.some(event=>event.day<=day);
 const personalObjective=player.status==='ranked'?'opportunity':player.personality==='ambitious'&&experienced?'titles':
   player.personality==='methodical'||age>=27?'stability':
   player.personality==='ambitious'||age<=21?'recognition':experienced?'titles':'stability';
 return {...player,personalObjective};
}

export function publicPerkInfluences(history:PerkInfluence[]|undefined,visible:PerkInstance[]){
 return (history??[]).filter(effect=>visible.some(perk=>perk.known&&perk.id===effect.perkId));
}
