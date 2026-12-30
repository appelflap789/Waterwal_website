const unitCents=999;
const currency=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'});
const euros=cents=>currency.format(cents/100);
function amounts(count){
 const gross=count*unitCents;
 const net=Math.round(gross*100/121);
 return {gross:euros(gross),net:euros(net),vat:euros(gross-net)};
}
const q=s=>document.querySelector(s);
const qty=q('#qty');
if(qty){
 const params=new URLSearchParams(location.search);
 if(params.get('kleur')==='wit') q('[value=wit]').checked=true;
 for(const x of [5,10,15]){
  const label=document.createElement('label');
  label.innerHTML='<input name="pack" type="radio" value="'+x+'"><span>'+x+' zakken</span><small>'+amounts(x).gross+'</small>';
  q('#packs').append(label);
 }
 const thumbs=[...document.querySelectorAll('.thumbs button')];
 function view(i){
  thumbs.forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
  q('#photo').src=thumbs[i].firstElementChild.src;
  q('#photo').alt=i?thumbs[i].ariaLabel:q('[name=color]:checked').parentNode.innerText;
  q('#photo').classList.toggle('scene',i!==0);
 }
 thumbs.forEach((btn,i)=>btn.onclick=()=>view(i));
 const suggested=Number(params.get('aantal'));
 qty.value=Number.isSafeInteger(suggested)&&suggested>0&&suggested<=10000?suggested:5;
 function update(e){
  if(e?.target.name==='pack')qty.value=e.target.value;
  for(const r of document.querySelectorAll('[name=pack]'))r.checked=r.value===qty.value;
  const cost=qty.validity.valid?amounts(qty.valueAsNumber):null;
  q('#sum').textContent=cost?.gross ?? '—';
  q('#net').textContent=cost?.net ?? '—';
  q('#vat').textContent=cost?.vat ?? '—';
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
   row.innerHTML='<img src="assets/img/zak-'+color+'.webp" alt=""><div><strong>Waterzak · '+color+'</strong><br><button aria-label="Minder '+color+'">−</button> '+counts[color]+' <button aria-label="Meer '+color+'">+</button></div><b>'+amounts(counts[color]).gross+'</b>';
   const buttons=row.querySelectorAll('button');
   buttons[0].onclick=()=>{counts[color]--;renderCart()};
   buttons[1].onclick=()=>{counts[color]++;renderCart()};
   q('#items').append(row);
 }
 const cost=amounts(total);
 q('#subtotal').textContent=cost.gross;
 q('#cartTax').textContent=total?cost.net+' excl. btw · '+cost.vat+' btw (21%)':'';
 q('#finish').hidden=!total;
 q('#message').textContent=success?'Proefbestelling afgerond. Er is niets betaald of verzonden.':total?'':'Je winkelwagen is leeg.';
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
