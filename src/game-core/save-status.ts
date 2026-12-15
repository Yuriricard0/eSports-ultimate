export const saveActions=new Set(['delete','create','import','create-point','restore-point','identity','uniform','rename','starter','prepare-match','play-match','cancel-match',
 'start-season','competition-config','enroll-competition','play-competition','sponsor-accept','sponsor-reject','facility-upgrade','equipment-buy','equipment-assign','assign-academy','play-academy-cup',
 'meta-focus','set-training','contact-talent','submit-offer','confirm-offer','cancel-offer','renew-contract','decline-renewal','depart-player','advance',
 'lineup-favorite-create','lineup-favorite-rename','lineup-favorite-delete','lineup-favorite-apply','create-loan','start-tryout','dismiss-tryout','youth-coach',
 'training-model-save','training-model-rename','training-model-delete','training-week-apply','training-event-plan','training-event-complete','training-event-cancel','travel-policy','travel-book','news-interview','market-target','social-limit','set-ranked-watch','decline-approach']);

export type SaveStatus='Salvando…'|'Salvo'|'Erro ao salvar';
let current:SaveStatus|undefined;
let pending=0;
let failed=false;
const listeners=new Set<(status:SaveStatus|undefined)=>void>();

export function observeSaveStatus(listener:(status:SaveStatus|undefined)=>void){
 listeners.add(listener);
 listener(current);
 return ()=>{listeners.delete(listener);};
}

function publish(status:SaveStatus){
 current=status;
 for(const listener of listeners)listener(status);
}

export async function trackSave<T>(operation:()=>Promise<T>):Promise<T>{
 if(pending++===0){failed=false;publish('Salvando…');}
 try{return await operation();}
 catch(error){failed=true;throw error;}
 finally{if(--pending===0)publish(failed?'Erro ao salvar':'Salvo');}
}
