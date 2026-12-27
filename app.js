const $=id=>document.getElementById(id);
const today=new Date(); $('today').textContent=today.toLocaleDateString('pl-PL',{day:'numeric',month:'short'});
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let meals=load('ccai_meals',[]), weights=load('ccai_weights',[{date:today.toISOString().slice(0,10),kg:93}]);
function render(){
 const totals=meals.reduce((a,m)=>({k:a.k+m.k,p:a.p+m.p,c:a.c+m.c,f:a.f+m.f}),{k:0,p:0,c:0,f:0});
 $('kcal').textContent=totals.k;$('protein').textContent=`${totals.p} / 180 g`;$('carbs').textContent=`${totals.c} / 290 g`;$('fat').textContent=`${totals.f} / 80 g`;$('calBar').style.width=Math.min(100,totals.k/2600*100)+'%';
 $('foodList').innerHTML=meals.map(m=>`<div class="food-item"><span>${escapeHtml(m.name)}</span><span>${m.k} kcal</span></div>`).join('');
 const latest=weights[weights.length-1]?.kg??93;$('weightMetric').innerHTML=`${latest.toFixed(1).replace('.',',')} <i>kg</i>`;$('remaining').innerHTML=`${Math.max(0,latest-88).toFixed(1).replace('.',',')} <i>kg</i>`;$('weightInput').value=latest;
 $('weightHistory').innerHTML=weights.slice().reverse().slice(0,7).map(w=>`<div class="history-item"><span>${new Date(w.date+'T12:00:00').toLocaleDateString('pl-PL')}</span><span>${w.kg.toFixed(1)} kg</span></div>`).join('');
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
window.showFoodForm=()=>{$('foodForm').classList.toggle('hidden')};
$('foodForm').addEventListener('submit',e=>{e.preventDefault();meals.push({name:$('foodName').value,k:+$('foodKcal').value,p:+$('foodP').value,c:+$('foodC').value,f:+$('foodF').value});save('ccai_meals',meals);e.target.reset();e.target.classList.add('hidden');render()});
$('weightForm').addEventListener('submit',e=>{e.preventDefault();const kg=+$('weightInput').value;const date=today.toISOString().slice(0,10);const i=weights.findIndex(w=>w.date===date);if(i>=0)weights[i].kg=kg;else weights.push({date,kg});save('ccai_weights',weights);render()});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();