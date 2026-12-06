import type {ReactNode} from 'react';

const links=[['dashboard','Início'],['roster','Elenco'],['market','Mercado'],['ranked','Solo Queue'],['academy','Academy'],['training','Treinamento'],['organizations','Organizações'],['competitions','Competições'],['calendar','Calendário']];
export function CareerBar({active,navigate,children}:{active:string;navigate:(screen:string)=>void;children:ReactNode}){
 return <div className="command-bar">
   <div className="command-wordmark" aria-label="Ultimate eSports Manager"><b>UEM</b><span>Ultimate<br/>eSports Manager</span></div>
   <nav aria-label="Navegação da carreira">{links.map(([id,label])=><button key={id} aria-current={id===active?'page':undefined} onClick={()=>navigate(id)}>{label}</button>)}</nav>
   <div className="command-utilities">{children}</div>
 </div>;
}
