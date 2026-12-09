import type {Mode} from './attributes.ts';
import type {Season} from './competitions.ts';

export type ArchiveKind='official'|'friendly'|'scrim';
export type ArchiveRow={id:string;kind:ArchiveKind;day:number;mode:Mode;label:string;home:string;away:string;score:[number,number]};
export type ArchivePage={seasons:number[];season:number;rows:ArchiveRow[];more:boolean};
export const archivePageSize=20;

export function officialMatchArchive(season:Season):ArchiveRow[]{
 return season.editions.flatMap(edition=>{
   const names=new Map(edition.participants.map(team=>[team.id,team.name]));
   return edition.fixtures.flatMap(game=>{
     if(!game.result||(game.home!=='career'&&game.away!=='career'))return [];
     return [{id:game.id,kind:'official' as const,day:game.result.completedDay??game.day,mode:edition.mode,label:edition.name,
       home:names.get(game.home)??game.home,away:names.get(game.away)??game.away,score:game.result.score}];
   });
 }).sort((left,right)=>right.day-left.day||left.id.localeCompare(right.id));
}
