
const q=s=>document.querySelector(s), qty=q('#qty'), n=Number(new URLSearchParams(location.search).get('aantal'));
if(new URLSearchParams(location.search).get('kleur')==='wit') q('[value=wit]').checked=true;
const initial=Number.isInteger(n)&&n>0&&n<=500?n:0;
for(const x of new Set([initial,6,12,24])){
 if(!x)continue;
 const l=document.createElement('label');
 l.innerHTML='<input name="pack" type="radio" value="'+x+'">'+(initial===x?'Jouw schatting · ':'')+x+' zakken <b>€ '+x*10+'</b>';
 q('#packs').append(l);
}
qty.value=initial||6;
function update(e){
 if(e?.target.name==='pack')qty.value=e.target.value;
 for(const r of document.querySelectorAll('[name=pack]'))r.checked=r.value===qty.value;
 q('#sum').textContent=qty.validity.valid?'€ '+qty.valueAsNumber*10:'—';
 const color=q('[name=color]:checked');
 q('#photo').src='assets/img/zak-'+color.value+'.webp';
 q('#photo').alt=color.parentNode.textContent;
 q('#status').textContent='Testversie · Je betaalt niets en er wordt niets verzonden.';
}
update();
q('#order').oninput=update;
const cart=q('#cart'), counts={zwart:0,wit:0};
try {
 const saved=JSON.parse(sessionStorage.getItem('waterwalCart'));
 for(const key of Object.keys(counts)) if(Number.isSafeInteger(saved?.[key]) && saved[key]>0) counts[key]=saved[key];
} catch {}
function renderCart(success=false){
 const total=counts.zwart+counts.wit;
 try {sessionStorage.setItem('waterwalCart',JSON.stringify(counts))}catch{}
 q('#openCart').textContent='Winkelwagen ('+total+')';
 q('#items').replaceChildren();
 for(const color of Object.keys(counts)){
   if(!counts[color]) continue;
   const row=document.createElement('div');
   row.className='cartRow';
   row.innerHTML='<img src="assets/img/zak-'+color+'.webp" alt=""><div><strong>Waterzak · '+color+'</strong><br><button aria-label="Minder '+color+'">−</button> '+counts[color]+' <button aria-label="Meer '+color+'">+</button></div><b>€ '+counts[color]*10+'</b>';
   const buttons=row.querySelectorAll('button');
   buttons[0].onclick=()=>{counts[color]--;renderCart()};
   buttons[1].onclick=()=>{counts[color]++;renderCart()};
   q('#items').append(row);
 }
 q('#subtotal').textContent='€ '+total*10;
 q('#finish').hidden=!total;
 q('#message').textContent=success?'Proefbestelling afgerond. Er is niets betaald of verzonden.':total?'Proefversie · Geen betaling of verzending.':'Je winkelwagen is leeg.';
}
renderCart();
q('#order').onsubmit=e=>{
 e.preventDefault();
 counts[q('[name=color]:checked').value]+=qty.valueAsNumber;
 renderCart();
 cart.showModal();
};
q('#openCart').onclick=()=>{renderCart();cart.showModal()};
q('#continue').onclick=()=>cart.close();
q('#finish').onclick=()=>{counts.wit=counts.zwart=0;renderCart(true)};
