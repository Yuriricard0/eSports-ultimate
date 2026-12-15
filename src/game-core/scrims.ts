import type {WorldCatalog} from './world.ts';
import type {Career} from './career.ts';
import type {Season} from './competitions.ts';
import type {TrainingSlot} from './training-week.ts';
import {startingEntry} from './entry.ts';

export const periods={morning:'Manhã',afternoon:'Tarde',day:'Dia inteiro'};
export const formats={bo3:'MD3',bo5:'MD5',block:'Todo o período'};
export type Period=keyof typeof periods;
export type ScrimFormat=keyof typeof formats;
export type Invitation={day:number;opponent:string;period:Period;accepted:number};
export type ScrimBlock={opponent:string;players:number[];period:Period;format:ScrimFormat};

export function scrimPool(catalog:WorldCatalog,career:Career,season?:Season){
 const divisions=[season?.pyramid?.elite,season?.pyramid?.access].filter(Boolean);
 const division=season?.editions.find(e=>e.mode===career.mode&&divisions.includes(e.key)&&e.participants?.some(p=>p.id==='career'));
 const participants=division&&new Set(division.participants.map(team=>team.id));
 let league=division?.key??career.entry?.leagueId;
 if(!league){
   // Imported careers predate league selection.
   try{league=startingEntry(catalog,career.country,career.mode).leagueId;}
   catch{
     const choices=catalog.leagues.filter(l=>l.discipline===career.mode);
     if(choices.length===1)league=choices[0].id;
   }
 }
 const countries=new Map(catalog.organizations.map(o=>[o.id,o.country]));
 return catalog.teams.filter(t=>!t.academy&&(participants?participants.has(t.id):t.league===league)&&t.id!==career.entry?.displacedTeamId&&
   (countries.get(t.organization)===career.country||(!career.entry&&!countries.get(t.organization))));
}

export function checkInvitation(block:ScrimBlock,existing:TrainingSlot|undefined,sent:Invitation[]){
 if(sent.length>=3)throw Error('Limite de três convites para esta data.');
 if(sent.some(item=>item.opponent===block.opponent))throw Error('Essa equipe já recebeu um convite para a data. Escolha outra.');
 if(existing){
   if(existing.kind!=='scrim'||!existing.blocks)throw Error('Cancele a atividade anterior antes de enviar um convite.');
   if(block.period==='day'||existing.blocks.some(b=>b.period==='day'||b.period===block.period))
     throw Error('Período ocupado. Escolha outro horário.');
   if(existing.blocks.some(b=>b.opponent===block.opponent))throw Error('Escolha outra equipe para o segundo período.');
 }
}
