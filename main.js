/* ============================================================
   «Тонко» — интерактив главной страницы (макет)
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Утилиты ---------- */
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  function fmt(n) { return n.toLocaleString("ru-RU") + " ₽"; }

  /* ---------- Шапка: скролл + мобильное меню ---------- */
  var header = $("#header");
  var burger = $("#burger");
  var nav = $("#nav");

  window.addEventListener("scroll", function () {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }, { passive: true });

  function closeMenu() {
    nav.classList.remove("is-open");
    burger.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
  }
  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    burger.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
  });
  $$(".nav__link", nav).forEach(function (l) { l.addEventListener("click", closeMenu); });

  /* ---------- Телефон: маска и проверка ---------- */
  function phoneDigits(v) {
    var d = v.replace(/\D/g, "");
    if (d.charAt(0) === "7" || d.charAt(0) === "8") d = d.slice(1);
    return d.slice(0, 10);
  }
  function maskPhone(input) {
    var prev = "";
    input.setAttribute("inputmode", "tel");
    input.setAttribute("autocomplete", "tel");
    input.addEventListener("input", function (e) {
      var d = phoneDigits(input.value);
      // удаление «служебного» символа (скобка, пробел, дефис) убирает последнюю цифру
      if (e.inputType && e.inputType.indexOf("delete") === 0 && d === prev && d.length) d = d.slice(0, -1);
      prev = d;
      if (!d.length) { input.value = ""; return; }
      var r = "+7 (" + d.slice(0, 3);
      if (d.length >= 3) r += ")";
      if (d.length > 3) r += " " + d.slice(3, 6);
      if (d.length > 6) r += "-" + d.slice(6, 8);
      if (d.length > 8) r += "-" + d.slice(8, 10);
      input.value = r;
    });
  }
  $$('input[type="tel"]').forEach(maskPhone);

  /* ---------- Ошибки под полями ---------- */
  function setError(el, msg) {
    var host = el.closest(".checkbox") || el.closest(".field") || el.parentNode;
    var isCb = host.classList.contains("checkbox");
    var err = isCb
      ? (host.nextElementSibling && host.nextElementSibling.classList.contains("field__error") ? host.nextElementSibling : null)
      : host.querySelector(".field__error");
    if (!msg) { if (err) err.hidden = true; el.classList.remove("is-invalid"); return; }
    if (!err) {
      err = document.createElement("span");
      err.className = "field__error";
      err.setAttribute("role", "alert");
      if (isCb) host.insertAdjacentElement("afterend", err); else host.appendChild(err);
    }
    err.textContent = msg;
    err.hidden = false;
    el.classList.add("is-invalid");
  }
  function validateForm(form) {
    var f = form.elements, first = null;
    function check(el, bad, msg) { setError(el, bad ? msg : ""); if (bad && !first) first = el; }
    check(f.name, !f.name.value.trim(), "Введите имя");
    check(f.phone, phoneDigits(f.phone.value).length < 10, "Введите телефон полностью");
    check(f.agree, !f.agree.checked, "Подтвердите согласие");
    if (first) first.focus();
    return !first;
  }
  ["input", "change"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (e.target.classList && e.target.classList.contains("is-invalid")) setError(e.target, "");
    });
  });

const pageGroup=$('main').dataset.group;
const group=pageGroup==null||pageGroup===''?null:Number(pageGroup);
const form=$('#bookingForm'),modal=$('#bookingModal'),master=form.elements.master,add=form.elements.service;
const picked=new Set();
let promo=null;
try{for(const id of JSON.parse(sessionStorage.tonko||'[]'))if(byId[id])picked.add(id)}catch{}
const selected=()=>Array.from(picked,id=>byId[id]);
const masterLabel=i=>people[i]+' — '+masterSpecs[i].charAt(0).toLowerCase()+masterSpecs[i].slice(1);
const volumes=catalog.slice(0,5);
let volume=volumes.find(s=>picked.has(s.id))?.id||'lash';
let effect=Object.keys(effects).find(k=>effects[k]===volume)||null;
const option=(v,t)=>'<option value="'+v+'">'+t+'</option>';
const calc=$('#calcServices');
if(calc) calc.innerHTML=groups.map((name,g)=>'<h3>'+name+'</h3>'+catalog.filter(s=>s.g===g&&(!volumes.includes(s)||s.id==='lash')).map(s=>
'<label class="calc-item"><input type="checkbox" class="calc-item__check" data-id="'+s.id+'"><span class="calc-item__box"></span><span class="calc-item__name">'+(s.id==='lash'?'Наращивание ресниц':s.name)+'</span><span class="calc-item__price">от '+money(s.price)+'</span></label>'+
(s.id==='lash'?'<div class="calc-volume" id="calcVolume"><label for="volumeSelect">Объём</label><select class="calc-volume__select" id="volumeSelect">'+volumes.map(v=>option(v.id,v.name+' · '+money(v.price))).join('')+'</select></div>':'')).join('')).join('');
function choose(id){
 const item=byId[id];
 if(item.kind)for(const s of selected())if(s.kind===item.kind)picked.delete(s.id);
 if(id==='manigel')picked.delete('geloff');
 if(id==='geloff'&&picked.has('manigel'))return;
 if(volumes.includes(item))volume=id;
 picked.add(id);
}
function refresh(){
 try{sessionStorage.tonko=JSON.stringify([...picked])}catch{}
 const list=selected();
 let total=list.reduce((sum,s)=>sum+s.price,0);
 if(promo&&picked.has(promo.id))total-=Math.round(byId[promo.id].price*promo.percent/100);
 if(calc){
  for(const cb of $$('.calc-item__check')){
   const id=cb.dataset.id;
   cb.checked=picked.has(id==='lash'?volume:id);
   cb.disabled=id==='geloff'&&picked.has('manigel');
   cb.closest('label').classList.toggle('is-disabled',cb.disabled);
   if(id==='lash')$('.calc-item__price',cb.parentNode).textContent='от '+money(cb.checked?byId[volume].price:byId.lash.price);
  }
  $('#calcVolume').hidden=!picked.has(volume);
  $('#volumeSelect').value=volume;
  $('#calcSum').textContent=total?'от '+money(total):'Выберите услуги';
  $('#calcCount').textContent='Выбрано услуг: '+list.length;
  $('#calcSubmit').disabled=!total;
  $('#calcRules').textContent=picked.has('manigel')?'Снятие на руках уже в цене.':picked.has('nails')?'Покрытие входит в наращивание.':'Выбор другого варианта той же процедуры заменит предыдущий.';
 }
 const compatible=people.map((_,i)=>String(i)).filter(m=>list.every(s=>s.staff.includes(m)));
 const was=master.value;
 master.innerHTML=option('',compatible.length?'Любой подходящий':'Несколько мастеров')+compatible.map(i=>option(i,masterLabel(i))).join('');
 if(compatible.includes(was))master.value=was;
 $('#matchNote').textContent=!compatible.length?'Для этих процедур нужны разные мастера. Администратор согласует время каждого визита.':was&&!compatible.includes(was)?'Прежний мастер не выполняет все выбранные услуги. Выберите другого.':'';
 add.innerHTML=option('','Добавить услугу…')+groups.map((n,g)=>'<optgroup label="'+n+'">'+catalog.filter(s=>s.g===g&&!picked.has(s.id)&&!(s.id==='geloff'&&picked.has('manigel'))&&(!master.value||s.staff.includes(master.value))).map(s=>option(s.id,s.name+' · '+money(s.price))).join('')+'</optgroup>').join('');
 $('#serviceChips').innerHTML=list.map(s=>{
  const isPromo=promo&&s.id===promo.id;
  const price=isPromo?s.price-Math.round(s.price*promo.percent/100):s.price;
  return '<span class="chip">'+s.name+' · '+(isPromo?'<s>'+money(s.price)+'</s> ':'')+money(price)+'<button type="button" class="chip__x" aria-label="Убрать '+s.name+'" data-remove="'+s.id+'">×</button></span>';
 }).join('');
 $('#serviceChips').hidden=!total;
 $('#bookingSum').textContent=total?'Итого от '+money(total):'Стоимость уточним при записи';
 $('#bookingSum').hidden=!total;
 const promoNote=$('#promoNote');
 if(promoNote){
  const active=promo&&picked.has(promo.id);
  promoNote.textContent=active?'Акция «'+promo.title+'»: скидка '+promo.percent+'% на '+byId[promo.id].name.toLowerCase()+'.':'';
  promoNote.hidden=!active;
 }
 renderEffect();
}
function renderEffect(){
 if(!$('#effectResult'))return;
 effect=Object.keys(effects).find(k=>effects[k]===volume)||null;
 const item=byId[volume];
 const card=effect?$('[data-effect="'+effect+'"]'):null;
 $$('.effect-card').forEach(c=>{c.classList.toggle('is-selected',c===card);c.setAttribute('aria-pressed',String(c===card))});
 $('#effectName').textContent=effect?$('.effect-card__name',card).textContent:item.name;
 $('#effectVolume').textContent=effect?$('.effect-card__hint',card).textContent:item.name.replace(/^Лёгкий\s+/,'');
 $('#effectTime').textContent=item.time;
 $('#effectPrice').textContent='от '+money(item.price);
 $('#effectDesc').textContent=item.desc+' '+(effect?({natural:'Подойдёт, если хочется обойтись без туши.',fox:'Для тех, кто любит вытянутую форму стрелки.',doll:'Подойдёт, если хочется визуально округлить глаза.',wet:'Для тех, кому нравится эффект прокрашенных ресниц.'})[effect]:'Подойдёт, если хочется естественный объём между классикой и 2D.');
}
$$('.effect-card').forEach(c=>c.onclick=()=>{choose(effects[c.dataset.effect]);refresh()});
if($('#addEffect'))$('#addEffect').onclick=()=>{choose(volume);refresh()};
if(calc)calc.onchange=e=>{
 const cb=e.target;
 if(cb.id==='volumeSelect'){
  choose(cb.value);
 }else{
  const id=cb.dataset.id==='lash'?volume:cb.dataset.id;
  if(cb.checked)choose(id);else picked.delete(id);
 }
 refresh();
};
master.onchange=refresh;
add.onchange=()=>{if(add.value)choose(add.value);refresh()};
$('#serviceChips').onclick=e=>{if(e.target.dataset.remove){picked.delete(e.target.dataset.remove);refresh();add.focus()}};
refresh();
const giftBox=document.createElement('div');
giftBox.innerHTML='<label class="field">Номинал<select class="field__input" name="gift">'+giftOptions.map(n=>option(n,n)).join('')+'</select></label><label class="field" hidden>Сумма или услуга<input class="field__input" name="custom" maxlength="100"></label>';
add.closest('.form__row').before(giftBox);
form.elements.gift.onchange=()=>form.elements.custom.parentNode.hidden=form.elements.gift.selectedIndex!==3;
let previous,bookingSnapshot=null;
function openBooking(data={}){
 previous=document.activeElement;
 bookingSnapshot={picked:[...picked],volume};
 const gift=!!data.gift;
 promo=data.discount&&data.pick?{id:data.pick,percent:Number(data.discount),title:data.offer||'Акция'}:null;
 if(promo)picked.clear();
 giftBox.hidden=!gift;
 form.elements.gift.value=data.gift||giftOptions[0];form.elements.gift.onchange();
 if(data.pick)choose(data.pick);
 master.value='';
 refresh();
 if(data.master!=null&&Array.from(master.options).some(o=>o.value===String(data.master))){master.value=data.master;refresh()}
 else if(data.master!=null)$('#matchNote').textContent=people[data.master]+' не выполняет весь набор. Уберите лишние услуги или выберите другого мастера.';
 for(const node of [add.closest('.form__row'),form.elements.date.closest('.form__row'),$('#serviceChips'),$('#bookingSum'),$('#matchNote'),$('#promoNote')])if(gift)node.hidden=true;else if(!['serviceChips','bookingSum','promoNote'].includes(node.id))node.hidden=false;
 if($('#promoNote'))$('#promoNote').hidden=gift||!$('#promoNote').textContent;
 $('.modal__title',modal).textContent=gift?'Заказать сертификат':data.offer||'Запись в студию';
 const now=new Date();
 form.elements.date.min=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 $$('.is-invalid',form).forEach(el=>setError(el,''));
 modal.classList.add('is-open');modal.setAttribute('aria-hidden','false');
 document.body.style.overflow='hidden';
 $('.modal__dialog').scrollTop=0;form.elements.name.focus({preventScroll:true});
}
function closeBooking(){
 modal.classList.remove('is-open');modal.setAttribute('aria-hidden','true');
 document.body.style.overflow='';previous?.focus({preventScroll:true});
 if(bookingSnapshot){
  picked.clear();bookingSnapshot.picked.forEach(id=>picked.add(id));
  volume=bookingSnapshot.volume;bookingSnapshot=null;promo=null;
  refresh();
 }
}
window.TonkoBooking=Object.freeze({
 open(data={}){
  if(!data||typeof data!=='object'||modal.classList.contains('is-open'))return false;
  const {pick}=data;
  if(pick!==undefined&&(typeof pick!=='string'||!Object.hasOwn(byId,pick)))return false;
  closeMenu();
  openBooking({pick});
  return true;
 }
});
$$('[data-close-booking]').forEach(b=>b.onclick=closeBooking);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){closeMenu();if(modal.classList.contains('is-open'))closeBooking()}
 if(e.key==='Tab'&&modal.classList.contains('is-open')){
 const items=$$('button,input,textarea,select,a',modal).filter(n=>n.getClientRects().length);
 if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
 else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
 }
});
$$('[data-open-booking]').forEach(b=>b.onclick=()=>{
 closeMenu();
 const data={...b.dataset};
 if(b.closest('#effectResult'))data.pick=volume;
 if(data.master!=null&&group!=null&&!selected().some(s=>s.g===group&&s.staff.includes(data.master)))data.pick=['lash','mani','pedi'][group];
 openBooking(data);
});
for(const f of $$('form.form')){
 f.elements.name.maxLength=50;
 f.onsubmit=e=>{
 e.preventDefault();
 if(!validateForm(f))return;
 if(f===form){
 const custom=f.elements.custom;
 if(!giftBox.hidden&&!custom.parentNode.hidden&&!custom.value.trim()){setError(custom,'Укажите сумму или услугу');custom.focus();return}
 if(giftBox.hidden&&f.elements.date.validity.rangeUnderflow){setError(f.elements.date,'Выберите сегодняшнюю или будущую дату');return}
 if(giftBox.hidden){picked.clear();refresh()}
 }
 try{sessionStorage.thanks=f.elements.name.value.trim()}catch{}
 location.href='spasibo.html';
 };
}
form.elements.comment.maxLength=300;
if(location.pathname.endsWith('spasibo.html'))try{if(sessionStorage.thanks)$('h1').textContent='Спасибо, '+sessionStorage.thanks+'! Заявка получена';sessionStorage.removeItem('thanks')}catch{}
const tabs=$$('[data-tab]');
tabs.forEach(b=>b.onclick=()=>{
 tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
 $$('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==b.dataset.tab);
});
tabs[0]?.click();

const originals=['alina-lashes','darya-lashes','alina-lift','ekaterina-chrome','milena-art','milena-extensions','ekaterina-pearl','ekaterina-pedicure'].map((file,i)=>({file,id:['lash','wet','lam','manigel','manigel','nails','pedigel','pedi'][i],m:[0,1,0,2,3,3,2,2][i]}));
originals[2].pair=true;
originals.push({g:2,id:"pedigel",m:2,studio:true});
const examples=groups.flatMap((_,g)=>Array.from({length:9},(_,i)=>({g,i,id:g===0?lashExamples[i]:g===1?'manigel':'pedigel',m:g===0?[0,1,1,1,0,1,1,0,1][i]:g===1?2+i%2:2})));
function caption(w){return byId[w.id].name+' · '+people[w.m]+(w.file?'':' · макет')}
function photo(w,before=false){
 if(w.studio)return '<span class="sample" style="background:url(photos/services-natural.webp) right center/302% auto"></span>';
 if(w.pair)return '<span class="pair" style="background-image:url(photos/alina-lift.webp)"></span>';
 if(w.file)return '<img src="photos/'+w.file+'.webp" loading="lazy" alt="'+caption(w)+'">';
 const n=w.i+(before?0:3);
 return '<span class="sample" style="background-image:url(photos/demo'+w.g+'.webp);background-position:'+(n%3*49+1)+'% '+(Math.floor(n/3)*33+0.5)+'%"></span>';
}
function compare(w){
 return '<div class="compare">'+photo(w,true)+'<div class="after">'+photo(w)+'</div><span>До</span><span>После</span><input type="range" value="50" aria-label="Сравнение до и после"></div>';
}
document.addEventListener('input',e=>{if(e.target.matches('.compare input'))e.target.parentNode.style.setProperty('--split',e.target.value+'%')});
const gallery=$('#gallery');
let visible=originals.slice(0,8),index=0;
const viewer=document.createElement('dialog');
viewer.className='viewer';
viewer.setAttribute('aria-label','Просмотр работы');
viewer.innerHTML='<button aria-label="Закрыть" class="exit">×</button><div class="slide"></div><p aria-live="polite"></p><div class="controls"><button aria-label="Предыдущая работа">←</button><button class="btn btn--primary">Хочу так же</button><button aria-label="Следующая работа">→</button></div>';
document.body.append(viewer);
function view(i){
 index=(i+visible.length)%visible.length;
 const w=visible[index];
 $('.slide',viewer).innerHTML=(w.pair||w.i<3)?compare(w):photo(w);
 $('p',viewer).textContent=(index+1)+' / '+visible.length+' · '+caption(w);
 if(!viewer.open)viewer.showModal();
}
$('.exit',viewer).onclick=()=>viewer.close();
const [back,same,next]=$$('.controls button',viewer);
back.onclick=()=>view(index-1);next.onclick=()=>view(index+1);
same.onclick=()=>{const w=visible[index];viewer.close();openBooking({pick:w.id,master:w.m})};
viewer.onkeydown=e=>{if(e.target.type==='range')return;if(e.key==='ArrowLeft')back.click();if(e.key==='ArrowRight')next.click()};
let start;
viewer.ontouchstart=e=>start=e.target.type==='range'?null:e.touches[0].clientX;
viewer.ontouchend=e=>{let delta=e.changedTouches[0].clientX-start;if(start!=null&&Math.abs(delta)>45)view(index-Math.sign(delta))};
const track=$('#worksTrack');
if(track){
 $$('.work-card',track).forEach((card,i)=>{
 card.tabIndex=0;card.role='button';card.onclick=()=>view(i);
 card.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();view(i)}};
 });
 for(const d of [-1,1])$(d<0?'#worksPrev':'#worksNext').onclick=()=>track.scrollBy({left:d*(track.children[1].offsetLeft-track.children[0].offsetLeft),behavior:'smooth'});
}
if(gallery){
 let filter=group,limit=12;
 gallery.innerHTML='<p>Нажмите на фото, чтобы увеличить. В парах «до / после» двигайте разделитель. Пометка «макет» означает, что пример создан с помощью ИИ.</p><div class="tabs">'+(group==null?['Все',...groups].map((v,i)=>'<button data-filter="'+(i-1)+'">'+v+'</button>').join('')+'<select aria-label="Мастер">'+option('','Все мастера')+people.map((p,i)=>option(i,p)).join('')+'</select>':'')+'</div><div class="album"></div><button class="btn btn--outline load">Показать ещё</button>';
 const select=$('select',gallery);
 if(select){const m=new URLSearchParams(location.search).get('master');select.value=m||'';select.onchange=()=>{limit=12;draw()}}
 function draw(){
 const all=[...originals,...examples].filter(w=>(filter==null||byId[w.id].g===filter)&&(!select?.value||String(w.m)===select.value));
 visible=group==null?all.slice(0,limit):all;
 $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.filter===(filter??-1))));
 $('.album').innerHTML=visible.map((w,i)=>'<article>'+((w.pair||w.i<3)?compare(w):'<button class="photo" aria-label="Увеличить фото" data-view="'+i+'">'+photo(w)+'</button>')+'<button class="caption" data-view="'+i+'">'+caption(w)+' ↗</button></article>').join('')||'<p>У этого мастера нет работ в выбранном разделе. Выберите «Все мастера».</p>';
 $('.load').hidden=group!=null||limit>=all.length;
 }
 gallery.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.view!=null)view(+b.dataset.view);if(b.dataset.filter!=null){filter=+b.dataset.filter<0?null:+b.dataset.filter;limit=12;draw()}if(b.matches('.load')){limit+=12;draw()}};
 draw();
}
for(const node of $$('[data-until]'))if(!offerActive(node.dataset.until))node.hidden=true;
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
/* ---------- Круглая кнопка «Наверх» с прогрессом прокрутки ---------- */
var toTop=$('#toTop');
if(toTop){
 const toTopBar=$('.to-top__bar',toTop),toTopLen=2*Math.PI*23;
 toTopBar.style.strokeDasharray=String(toTopLen);
 let toTopTicking=false;
 const updateToTop=()=>{
  const doc=document.documentElement,max=doc.scrollHeight-window.innerHeight;
  const progress=max>0?Math.min(1,Math.max(0,window.scrollY/max)):0;
  toTopBar.style.strokeDashoffset=String(toTopLen*(1-progress));
  toTop.classList.toggle('is-visible',window.scrollY>220);
  toTopTicking=false;
 };
 window.addEventListener('scroll',()=>{if(!toTopTicking){toTopTicking=true;window.requestAnimationFrame(updateToTop)}},{passive:true});
 window.addEventListener('resize',updateToTop);
 toTop.addEventListener('click',()=>{
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
 });
 updateToTop();
}
$('#year').textContent=new Date().getFullYear();
})();

