import {useEffect,useRef,useState} from 'react';
import type {Career} from '../game-core/career';
import type {Player} from '../game-core/recruitment';
import type {Negotiation} from '../game-core/negotiation';
import {formatCareerDay} from '../game-core/calendar';
import {tryoutAvailable} from '../game-core/academy-evaluation';
import {contactTalent,talentChats,listNegotiations,type TalentChat} from '../persistence/repository';
import {PlayerPortrait} from './PlayerPortrait';

const replies:Record<Negotiation['state'],string>={
 waiting:'Aguardando resposta',accepted:'Aceito os termos. Podemos assinar?',counter:'Gostaria de rever os valores.',
 rejected:'Agradeço o contato, mas vou recusar.',cancelled:'Proposta retirada',expired:'Prazo encerrado',signed:'Contrato assinado',
};

const invitation=(name:string)=>'Oi, '+name+'! Estamos acompanhando suas partidas na Solo Queue. Topa fazer um teste na nossa equipe?';

function Chat({chat,name,invite}:{chat:TalentChat;name:string;invite?:()=>void}){
 return <div className="talent-thread">
   <p>{invitation(name)}</p>
   <small>Enviada em {formatCareerDay(chat.sent)}</small>
   {chat.interested===null?<p role="status">Aguardando resposta · consulte Mensagens em {formatCareerDay(chat.reply_day)}</p>:<>
     <blockquote>{chat.interested?'Tenho interesse! Quando começamos?':'Obrigado pelo convite! Por enquanto vou focar na ranked.'}</blockquote>
     <small>{formatCareerDay(chat.reply_day)}</small>
     {chat.interested&&invite&&<button className="primary" onClick={invite}>Abrir avaliação na Academy →</button>}
   </>}
 </div>;
}
export function TalentPhone({career,player,close,onTryout}:{career:Career;player:Player;close:()=>void;onTryout?:(id:number)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [rows,setRows]=useState<TalentChat[]>();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
   dialog.current?.showModal();
   let active=true;
   talentChats(career.id).then(data=>{if(active)setRows(data);}).catch(e=>{if(active)setError(String(e));});
   return()=>{active=false;};
 },[career.id]);
 const chat=rows?.find(row=>row.player_id===player.id);
 return <dialog ref={dialog} className="talent-phone" aria-label={'Conversa com '+player.nickname} onClose={close}>
   <div className="phone-status"><strong>UEM</strong><span aria-hidden="true"/><small>● ● ●</small></div>
   <div className="phone-title"><PlayerPortrait index={player.portraitIndex}/><div><strong>{player.nickname}</strong><small>Solo Queue · {formatCareerDay(career.day)}</small></div>
     <button aria-label="Fechar conversa" onClick={()=>dialog.current?.close()}>×</button></div>
   {error&&<p role="alert">{error}</p>}
   {!rows&&!error&&<p>Carregando conversa…</p>}
   {chat&&<Chat name={player.nickname} chat={chat} invite={onTryout?()=>onTryout(player.id):undefined}/>}
   {rows&&(!chat||(!chat.interested&&career.day>=chat.sent+14))&&<>
     <div className="phone-compose">
       <small>Convite para avaliação · Prévia</small>
       <p>{invitation(player.nickname)}</p>
       <small>Resposta em um ou dois dias da carreira.</small>
     </div>
     <button disabled={busy} className="primary" onClick={async()=>{
       setBusy(true);setError('');
       try{setRows(await contactTalent(career.id,player.id));}catch(e){setError(String(e));}finally{setBusy(false);}
     }}>{chat?'Retomar contato':'Enviar convite'}</button>
   </>}
 </dialog>;
}

export function Conversations({career,players,navigate}:{career:Career;players:Player[];navigate:(screen:string)=>void}){
 const [rows,setRows]=useState<Negotiation[]>([]),[chats,setChats]=useState<TalentChat[]>([]),[error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   Promise.all([listNegotiations(career.id),talentChats(career.id)]).then(([offers,contacts])=>{
     if(active){setRows(offers.filter(item=>item.reply_day!=null).sort((a,b)=>Math.min(career.day,b.reply_day!)-Math.min(career.day,a.reply_day!)));setChats(contacts);}
   }).catch(e=>{if(active)setError(String(e));});
   return()=>{active=false;};
 },[career.id,career.day]);
 const byId=new Map(players.map(p=>[p.id,p]));
 if(error)return <p role="alert">{error}</p>;
 if(!rows.length&&!chats.length)return null;
 return <section className="career-conversations"><h3>Conversas com atletas</h3>
   <div>{chats.map(chat=>{
     const p=byId.get(chat.player_id),name=p?.nickname??'Atleta '+chat.player_id;
     return <details key={chat.player_id}><summary>{name} · Solo Queue · {chat.interested===null?'Enviada':chat.interested?'Interessado':'Recusou'}</summary>
       <Chat chat={chat} name={name} invite={p?.status==='ranked'&&tryoutAvailable(p,career.mode)?()=>navigate('academy:tryout:'+p.id):undefined}/></details>;
   })}
   {rows.slice(0,12).map(row=><details key={row.id}><summary>{byId.get(row.player_id)?.nickname??'Atleta '+row.player_id} · {replies[row.state]}</summary>
     <p>Enviada em {formatCareerDay(row.opened_day)} · {row.state==='waiting'?'Retorno previsto em '+formatCareerDay(row.reply_day!):row.reason}</p>
     <button onClick={()=>navigate('market:negotiations')}>Ver negociações →</button></details>)}</div>
   {rows.length>12&&<button onClick={()=>navigate('market:negotiations')}>Ver histórico completo</button>}
 </section>;
}
