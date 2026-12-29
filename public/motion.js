import {formatMoney} from './money.js';
// Three original verified synthetic fixture excerpts; no live inference or payment request.
const examples={
 'wrong-currency':{order:[4999,'EUR'],payment:[4999,'USD'],fulfillment:'Not delivered',status:'Success',outcome:'Escalate to human',reason:'Provider record does not match order ownership, reference, amount or currency.',tone:'danger'},
 'paid-not-delivered':{order:[4999,'USD'],payment:[4999,'USD'],fulfillment:'Not delivered',status:'Success',outcome:'Review fulfilment',reason:'Successful payment without delivery. Owner must choose safe fulfilment or simulated refund.',tone:'review'},
 'pending':{order:[16500,'GHS'],payment:[16500,'GHS'],fulfillment:'Not delivered',status:'Pending',outcome:'Outcome unknown',reason:'Payment is not conclusively successful.',tone:'review'}
};
const $=id=>document.getElementById(id),board=$('signal-board'),hero=document.querySelector('.cinema-hero');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let timers=[],selected='wrong-currency',running=false;
function mark(id,txt,tone){const el=board.querySelector('[data-check="'+id+'"]');el.querySelector('strong').textContent=txt;el.dataset.tone=tone;}
function paint(id){const item=examples[id];if(!item)return;selected=id;
 document.querySelectorAll('.scenario-tab').forEach(tab=>{const yes=tab.dataset.scenario===id;tab.classList.toggle('active',yes);tab.setAttribute('aria-pressed',String(yes));});
 $('scene-order').textContent=formatMoney(...item.order);
 $('scene-payment').textContent=formatMoney(...item.payment);
 $('scene-fulfillment').textContent=item.fulfillment;
 $('scene-payment-status').textContent=item.status;
 mark('amount',item.order[1]!==item.payment[1]?'Not comparable':item.order[0]===item.payment[0]?'Match':'Conflict',item.order[1]!==item.payment[1]?'review':item.order[0]===item.payment[0]?'good':'danger');
 mark('currency',item.order[1]===item.payment[1]?'Match':'Conflict',item.order[1]===item.payment[1]?'good':'danger');
 mark('status',item.status,item.status==='Success'?'good':'review');
 $('scene-title').textContent=item.outcome;$('scene-reason').textContent=item.reason;$('signal-result').dataset.tone=item.tone;
 $('open-featured').dataset.case=id;
}
function clear(){timers.forEach(clearTimeout);timers=[];}
function complete(){clear();running=false;board.dataset.phase='complete';board.querySelectorAll('[data-check]').forEach(e=>e.dataset.step='done');$('replay-checks').querySelector('span').textContent='Replay checks';$('scene-status').textContent='Policy decision';$('scene-live').textContent=examples[selected].outcome;}
function replay(){clear();if(reduced.matches){complete();return;}running=true;$('scene-live').textContent='Replaying recorded checks';board.dataset.phase='reading';$('replay-checks').querySelector('span').textContent='Skip animation';$('scene-status').textContent='Replaying recorded checks';const rows=[...board.querySelectorAll('[data-check]')];rows.forEach(e=>e.dataset.step='waiting');
 rows.forEach((row,n)=>{timers.push(setTimeout(()=>{board.dataset.phase='check';row.dataset.step='active';},360+n*460));timers.push(setTimeout(()=>{row.dataset.step='done';},680+n*460));});timers.push(setTimeout(complete,1770));
}
document.querySelectorAll('.scenario-tab').forEach(t=>t.addEventListener('click',()=>{clear();paint(t.dataset.scenario);replay();}));
$('replay-checks').addEventListener('click',()=>running?complete():replay());paint(selected);complete();
if('IntersectionObserver' in window){const o=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){o.disconnect();if(!reduced.matches)replay();}},{threshold:.55});o.observe(board);}
reduced.addEventListener?.('change',()=>{if(reduced.matches&&running)complete();});
if(hero&&matchMedia('(hover:hover) and (pointer:fine)').matches){let raf=0,x=0,y=0;hero.addEventListener('pointermove',event=>{if(reduced.matches)return;const r=hero.getBoundingClientRect();x=((event.clientX-r.left)/r.width-.5)*18;y=((event.clientY-r.top)/r.height-.5)*10;if(!raf)raf=requestAnimationFrame(()=>{hero.style.setProperty('--hero-x',x.toFixed(1)+'px');hero.style.setProperty('--hero-y',y.toFixed(1)+'px');raf=0});});hero.addEventListener('pointerleave',()=>{if(raf)cancelAnimationFrame(raf);raf=0;hero.style.setProperty('--hero-x','0px');hero.style.setProperty('--hero-y','0px');});}
