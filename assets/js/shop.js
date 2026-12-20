const q=s=>document.querySelector(s);
const qty=q('#qty');
if(qty){
 const params=new URLSearchParams(location.search);
 if(params.get('kleur')==='wit') q('[value=wit]').checked=true;
 const n=Number(params.get('aantal'));
 const initial=Number.isInteger(n)&&n>0&&n<=500?n:0;
 for(const x of new Set([initial,6,12,24])){
  if(!x)continue;
  const label=document.createElement('label');
  label.innerHTML='<input name="pack" type="radio" value="'+x+'"><span>'+x+' zakken</span><small>€ '+x*10+'</small>';
  q('#packs').append(label);
 }
 if(initial){
  q('#packs').classList.add('estimate');
  q('#packs label').append(' · advies');
 }
 const thumbs=[...document.querySelectorAll('.thumbs button')];
 function view(i){
  thumbs.forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
  q('#photo').src=thumbs[i].firstElementChild.src;
  q('#photo').alt=i?thumbs[i].ariaLabel:q('[name=color]:checked').parentNode.innerText;
  q('#photo').classList.toggle('scene',i!==0);
 }
 thumbs.forEach((btn,i)=>btn.onclick=()=>view(i));
 qty.value=initial||6;
 function update(e){
  if(e?.target.name==='pack')qty.value=e.target.value;
  for(const r of document.querySelectorAll('[name=pack]'))r.checked=r.value===qty.value;
  q('#sum').textContent=qty.validity.valid?'€ '+qty.valueAsNumber*10:'—';
  if(!e||e.target.name==='color'){
   q('.thumbs img').src='assets/img/zak-'+q('[name=color]:checked').value+'.webp';
   view(0);
  }
 }
 document.querySelectorAll('.counter button').forEach((btn,i)=>btn.onclick=()=>{i?qty.stepUp():qty.stepDown();update()});
 update();
 q('#order').oninput=update;
}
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
if(q('#order')) q('#order').onsubmit=e=>{
 e.preventDefault();
 counts[q('[name=color]:checked').value]+=qty.valueAsNumber;
 renderCart();
 cart.showModal();
};
q('#openCart').onclick=()=>{renderCart();cart.showModal()};
q('#continue').onclick=()=>cart.close();
q('#finish').onclick=()=>{counts.wit=counts.zwart=0;renderCart(true)};
