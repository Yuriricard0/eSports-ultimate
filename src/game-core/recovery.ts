export const recoveryLimits={perCareer:3,storageMiB:96} as const;
export const recoveryBudget=recoveryLimits.storageMiB*1024*1024;

// Recebe as cópias da mais nova para a mais antiga. A nova já ocupa uma vaga.
export function expiredRecoveryPoints(points:Record<string,unknown>[],careerId:string,bytes:number,budget=recoveryBudget){
 const protectedIds=new Set<string>(),covered=new Set([careerId]);
 let remaining=budget-bytes;
 for(const point of points){
   const owner=String(point.career_id);
   if(covered.has(owner))continue;
   covered.add(owner);
   protectedIds.add(String(point.id));
   remaining-=Number(point.bytes);
 }
 if(remaining<0)throw Error('Sem espaço para manter a última cópia de outras carreiras. Exporte a carreira para um arquivo externo.');
 const expired:string[]=[];
 let count=1;
 for(const point of points){
   if(protectedIds.has(String(point.id)))continue;
   const own=point.career_id===careerId;
   if(Number(point.bytes)>remaining||(own&&count>=recoveryLimits.perCareer)){
     expired.push(String(point.id));
     continue;
   }
   remaining-=Number(point.bytes);
   if(own)count++;
 }
 return expired;
}
