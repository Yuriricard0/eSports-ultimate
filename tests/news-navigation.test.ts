import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appHarness} from './helpers/component-harness.ts';

const career={id:'a',day:7,name:'Aurora',mode:'MOBA'};
test('atalho de mensagens não herda busca pública ou filtro de rumores',async()=>{
 const calls:any[]=[];
 const app=appHarness({listCareerNews:async(_:string,filter:any)=>{calls.push(filter);return {total:0,items:[],available:{categories:[],organizations:[],modes:[]}};}},[],'News',{career,initialMessages:true},new Map(),'NewsPageView');
 app.render();await new Promise(r=>setTimeout(r,240));await app.flush();
 assert.equal(calls[0].channel,'messages');
 assert.match(app.text(),/Nenhum informe interno/);
});
test('o atalho comercial identifica a proposta sem aceitar ou gastar',async()=>{
 const data={projection:{months:Array.from({length:12},()=>({day:30,income:0,expenses:0,balance:1,firstShortfall:null})),balance:1,overdue:0,due:[]},payroll:0,transactions:[],facilities:[],equipment:[],setups:[],balance:1,seasons:[],sponsors:[]};
 const app=appHarness({listFinances:async()=>data},[],'Finances',{career,players:[],sponsorId:'s1:pulse'});
 app.render();await app.flush();
 assert.match(app.text(),/Proposta encerrada ou já respondida/);
});
