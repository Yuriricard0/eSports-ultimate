import {chemistryPairs,collectiveScore} from './team-analysis.ts';
import {isMode} from './modalities.ts';
import {mobaImports,regionalPolicies,type MobaRegion} from './moba-eligibility.ts';
import {roles,overall,type Mode} from './attributes.ts';
import {updateStarter,type Contract,type Player} from './recruitment.ts';

export type FavoriteLineup={id:string;name:string;mode:Mode;playerIds:number[]};
export const favoriteLineupSchema=`CREATE TABLE IF NOT EXISTS web_lineup_favorites(
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
 id TEXT NOT NULL,name TEXT NOT NULL,players TEXT NOT NULL,
 PRIMARY KEY(career_id,id)
);`;

export function favoriteIds(ids:unknown):number[]{
 if(!Array.isArray(ids)||ids.length!==5||!ids.every(Number.isSafeInteger)||new Set(ids).size!==ids.length)
   throw Error('Escolha cinco atletas distintos, um por função.');
 return ids;
}

export function validateFavoritePlayers(ids:number[],mode:Mode,players:Player[],contracts:Contract[],day?:number){
 const positions=roles[mode];
 favoriteIds(ids);
 if(!positions)throw Error('Modalidade inválida.');
 const allowed=new Set(contracts.filter(contract=>!contract.academy&&(day===undefined||contract.start_day<=day&&(!contract.end_day||contract.end_day>=day))).map(contract=>contract.player_id));
 const selected=ids.map(id=>players.find(player=>player.id===id&&allowed.has(id)&&player.mode===mode&&!player.status));
 if(selected.some(player=>!player||overall(player.attributes,mode,player.role)<1)||!positions.every(role=>selected.some(player=>player?.role===role)))
   throw Error('A escalação precisa de um atleta elegível do elenco principal em cada função. Revise contratos e Academy.');
}

export function applyFavorite(run:Parameters<typeof updateStarter>[0],read:Parameters<typeof updateStarter>[1],careerId:string,ids:number[],contracts:()=>Contract[]){
 favoriteIds(ids);
 run('BEGIN IMMEDIATE',[]);
 try{
   const current=new Set(contracts().filter(contract=>contract.starter&&!contract.academy).map(contract=>contract.player_id));
   for(const id of ids)if(!current.has(id))updateStarter(run,read,careerId,id);
   const starters=contracts().filter(contract=>contract.starter&&!contract.academy);
   if(starters.length!==ids.length||!starters.every(contract=>ids.includes(contract.player_id)))throw Error('As funções dos vínculos atuais não correspondem à escalação.');
   run('COMMIT',[]);
 }catch(error){run('ROLLBACK',[]);throw error;}
}

export function favoriteName(name:unknown){
 if(typeof name!=='string'||!name.trim()||name.trim().length>40)throw Error('Informe um nome de 1 a 40 caracteres.');
 return name.trim();
}

export function favoriteData(raw:unknown,fallback?:string){
 const data=Array.isArray(raw)?{mode:fallback,playerIds:raw}:raw as Partial<FavoriteLineup>;
 if(!data||typeof data.mode!=='string'||!isMode(data.mode))throw Error('Modalidade da escalação inválida.');
 return {mode:data.mode,playerIds:favoriteIds(data.playerIds)};
}
export function lineupIssues(ids:number[],mode:Mode,pool:Player[],contracts:Contract[],day:number,region?:MobaRegion|null){
 const issues:string[]=[];
 const chosen:Player[]=[];
 for(const id of ids){
   const p=pool.find(a=>a.id===id),c=contracts.find(c=>c.player_id===id);
   const why=!p?'atleta ausente':p.mode!==mode?'outra modalidade':p.status==='retired'?'aposentado':
     p.status?'indisponível':!c?'fora do elenco':c.start_day>day||c.end_day&&c.end_day<day?'sem vínculo ativo':
     c.academy?'na Academy':c.loan?'empréstimo exige escalação manual':overall(p.attributes,mode,p.role)<1?'função ou atributos inválidos':null;
   if(why)issues.push((p?.nickname??'Atleta '+id)+' · '+why);
   else if(p)chosen.push(p);
 }
 if(ids.length!==5||new Set(ids).size!==5||new Set(chosen.map(p=>p.role)).size!==chosen.length)
   issues.push('Escolha cinco jogadores distintos, um por função.');
 if(mode==='MOBA'&&region&&mobaImports(chosen.map(player=>({player,role:player.role,startDay:day})),region)>regionalPolicies[region].limit)
   issues.push('Limite regional de importados excedido.');
 if(contracts.some(c=>c.loan&&c.starter&&pool.some(p=>p.mode===mode&&p.id===c.player_id)))
   issues.push('Ajuste o titular emprestado manualmente.');
 return issues;
}
export function previewLineup(mode:Mode,day:number,pool:Player[],contracts:Contract[],ids:number[],baseline?:number[]){
 const byId=new Map(pool.map(p=>[p.id,p]));
 const active=contracts.filter(c=>!c.academy&&c.start_day<=day&&(!c.end_day||c.end_day>=day)&&byId.get(c.player_id)?.mode===mode);
 const build=(selected:number[])=>{
   const slots=roles[mode].flatMap(role=>{
     const player=selected.map(id=>byId.get(id)).find(p=>p?.role===role&&p.mode===mode&&!p.status);
     const c=active.find(c=>c.player_id===player?.id);
     return player&&c?[{player,role,startDay:Math.max(1,c.start_day)}]:[];
   });
   const pairs=chemistryPairs(slots,day);
   return {slots,pairs,chemistry:collectiveScore(pairs),average:slots.length===5?slots.reduce((s,v)=>s+v.player.overall,0)/5:null};
 };
 const before=build(baseline??active.filter(c=>c.starter).map(c=>c.player_id)),after=build(ids);
 if(ids.length!==new Set(ids).size||after.slots.length!==ids.length)throw Error('Proposta de escalação inválida.');
 const changes=after.slots.flatMap(s=>{
   const out=before.slots.find(o=>o.role===s.role)?.player;
   return out?.id===s.player.id?[]:[{out,incoming:s.player}];
 });
 const differences=after.pairs.flatMap(pair=>{
   const was=before.pairs.find(r=>r.left.role===pair.left.role&&r.right.role===pair.right.role);
   return was?.left.id===pair.left.id&&was.right.id===pair.right.id?[]:[{pair,was,delta:was?pair.score-was.score:null}];
 }).sort((a,b)=>Math.abs(b.delta??0)-Math.abs(a.delta??0));
 return {before,after,changes,differences};
}
