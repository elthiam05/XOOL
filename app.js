/* Xool · prototype V2 — données de démonstration enregistrées dans ce navigateur.
   Tous les onglets ouverts se mettent à jour en direct (client, serveur, cuisine, caisse, patron). */
'use strict';
const KEY = 'xool-live';
const ch = null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F = n => Math.round(n||0).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
const uid = () => Math.random().toString(36).slice(2, 9);
const now = () => Date.now();
const hm = t => new Date(t).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
const mins = t => Math.max(0, Math.round((now() - t) / 60000));
const dayKey = t => new Date(t).toDateString();

/* ---------- Données de démonstration ---------- */
function blank(){
  return {resto:{name:'', logo:'', c1:'', tagline:'', place:'', wave:'', om:'', approvalLimit:5000, email:''}, cats:[], menu:[], staff:[], tables:[],
    orders:[], bills:[], expenses:[], closings:[], events:[], approvals:[], stock:[], photos:{}};
}
let S = load();
function load(){ return blank(); }
function save(){ if(typeof queueSync==='function') queueSync(); render(); }
setInterval(()=>{ if(['kitchen','waiter','patron'].includes(view().v)) render(); }, 30000);

const item = id => S.menu.find(m=>m.id===id);
const staff = id => S.staff.find(s=>s.id===id);
const table = n => S.tables.find(t=>t.n===Number(n));
const roleLabel = r => ({patron:'Patron', serveur:'Serveur', cuisine:'Cuisine', caisse:'Caisse', livreur:'Livreur'})[r] || r;
const MODES = {cash:'Espèces', wave:'Wave', om:'Orange Money'};
const orderTotal = o => o.items.reduce((s,i)=>s + i.qty*i.price, 0);
const sessOrders = sess => !sess ? [] : S.orders.filter(o=>o.session===sess && o.status!=='annulee' && o.status!=='refusee');
function log(type, text, extra){ S.events.unshift(Object.assign({id:uid(), type, text, at:now()}, extra||{})); }
function notifOn(){ try{ return localStorage.getItem('xool-notif')!=='off'; }catch(e){ return true; } }
function pushNotif(title, body){ if(!notifOn()) return; try{ ding(); }catch(e){} try{ if('Notification' in window && Notification.permission==='granted') new Notification(title, {body, icon:'icon-192.png'}); }catch(e){} }
function notifyPatron(title, body){ if(!notifOn()) return; try{ if('Notification' in window && Notification.permission==='granted' && ME && ME.role==='patron') new Notification(title, {body}); }catch(e){} }

/* ---------- Routage ---------- */
function view(){ const h = location.hash.replace(/^#\/?/, ''); const [v, a] = h.split('/'); return {v:v||'', a}; }
window.addEventListener('hashchange', ()=>{ closeSheet(); render(); });
let ME = (()=>{ try{ return JSON.parse(localStorage.getItem('xool-me') || sessionStorage.getItem('xool-me')); }catch(e){ return null; } })();
var KEEPME = true;
function setMe(m, keep){ ME = m; try{ localStorage.removeItem('xool-me'); sessionStorage.removeItem('xool-me'); if(m) (keep ? localStorage : sessionStorage).setItem('xool-me', JSON.stringify(m)); }catch(e){} }
function keepAccount(){ try{ return localStorage.getItem('xool-keep') !== '0'; }catch(e){ return true; } }
var XSTORE = { getItem:k=>{ try{ return (keepAccount()?localStorage:sessionStorage).getItem(k); }catch(e){ return null; } },
  setItem:(k,v)=>{ try{ (keepAccount()?localStorage:sessionStorage).setItem(k,v); }catch(e){} },
  removeItem:k=>{ try{ localStorage.removeItem(k); sessionStorage.removeItem(k); }catch(e){} } };
const keepBox = (attr, on, txt) => `<label class="keep"><input type="checkbox" ${attr} ${on?'checked':''}><span>${txt||'Rester connecté sur cet appareil'}</span></label>`;
let TAB = {};
var ADMIN = (()=>{ try{ return sessionStorage.getItem('xool-admin')==='1'; }catch(e){ return false; } })();
var APIN = '';
var ST = {actif:['Actif','ok'], essai:['Essai gratuit','blue'], a_installer:['À installer','acc'], suspendu:['Suspendu','bad']};
var dd = t => new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short'});

/* ---------- Petits outils d'interface ---------- */
function toast(m){ const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('show'), 2600); }
function openSheet(title, html){ const s = $('#sheet'); s.innerHTML = `<div class="grab"></div><div class="sh"><h2>${title}</h2><button class="x" data-close aria-label="Fermer">×</button></div>${html}`; s.classList.add('show'); $('#scrim').classList.add('show'); s.scrollTop = 0; }
function closeSheet(){ $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); }
$('#scrim').addEventListener('click', closeSheet);
const xoolLogo = (dark) => `<span class="logo ${dark?'dark':''}">X<span class="eyes"><i></i><i></i></span>L</span>`;
const TBADGE = (sz=44) => S.resto.logo ? `<img class="rlogo" src="${S.resto.logo}" width="${sz}" height="${sz}" alt="${esc(S.resto.name)}">` : `<span class="mono" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.4)}px">${esc(initials(S.resto.name||'X'))}</span>`;
const logoHTML = (dark) => `<span class="tlogo">${TBADGE(34)}<span><b>${esc((S.resto.name||'XOOL').toUpperCase())}</b><small>avec ${xoolLogo(dark).replace('class="logo','class="logo mini')}</small></span></span>`;
const initials = n => String(n).split(/\s+/).filter(w=>/^\p{L}/u.test(w)).map(w=>w[0]).slice(0,2).join('').toUpperCase() || '?';

function render(){
  applyTheme();
  const {v, a} = view(); if(v!=='table') document.body.classList.remove('tclient');
  const root = $('#root');
  if(v === 'commande') return renderShop(root);
  if(v === 'table'){ if(!CLIENT.ready){ root.innerHTML = loadingHTML(CLIENT.err); return; } if(CLIENT.closed){ root.innerHTML = `<div class="login"><div class="box" style="text-align:center">${TBADGE(72)}<h1 style="margin-top:14px">${esc(S.resto.name||'')}</h1><p style="color:#AEB6C6">Le menu en ligne est momentanément indisponible. Un serveur va prendre votre commande.</p></div></div>`; return; } return renderClient(Number(a)||1, root); }
  if(!LIVE.ready) return renderGate(root);
  if(LIVE.admin) return renderAdmin(root);
  if(v === 'abonnement') return renderAbo(root);
  if(v === 'staff' && abo().state !== 'ok') return renderAbo(root);
  if(v === 'charte'){ if(CHARTE_FREE || (ME && ME.role==='patron')) return renderCharte(root); return renderLogin(root, 'patron'); }
  if(v === 'staff' || v === 'patron'){
    if(!ME || (v==='patron' && ME.role!=='patron') || (v==='staff' && ME.role==='patron')) return renderLogin(root, v);
    return v==='patron' ? renderPatron(root) : renderStaff(root);
  }
  return renderHome(root);
}

/* ===================== Accueil de la démo ===================== */

/* ===================== Client : menu QR ===================== */
let CART = {};
function clientSess(n){ const t = table(n); return t && t.session; }
function renderClient(n, root){
  const t = table(n); if(!t){ root.innerHTML = '<div class="empty">Table introuvable.</div>'; return; }
  document.title = `${S.resto.name} · Table ${n}`; document.body.classList.add('tclient');
  const mine = S.orders.filter(o=>o.table===n && o.session===(t.session||'none') && o.status!=='annulee').sort((a,b)=>a.at-b.at);
  const lastBill = S.bills.filter(b=>b.table===n).sort((a,b)=>b.at-a.at)[0];
  let mySess = ''; try{ mySess = localStorage.getItem('xool-mysession-'+n) || ''; }catch(e){}
  const showReceipt = !t.session && lastBill && mins(lastBill.at) < 60 && lastBill.session === mySess;
  const cnt = Object.values(CART).reduce((s,q)=>s+q,0), tot = Object.entries(CART).reduce((s,[id,q])=>s+q*(item(id)?.price||0),0);
  const cat = TAB.cat || S.cats[0];
  const status = o => ({attente:['Attente du serveur','acc',0], recue:['Reçue en cuisine','blue',1], prep:['En préparation','blue',2], prete:['Prête, le serveur arrive','ok',3], servie:['À table','ok',4], refusee:['Refusée','bad',0]})[o.status];
  root.innerHTML = `
  <header class="cl-hero th"><div class="wrap">
    <div class="row"><span class="tablepill">🪑 Table ${n}</span></div>
    <div class="thead">${TBADGE(84)}<div class="tname">${esc((S.resto.name||'').toUpperCase())}</div>${S.resto.tagline?`<div class="ttag">${esc(S.resto.tagline)}</div>`:''}<div class="tline"></div>${S.resto.place?`<div class="tsub">${esc(S.resto.place)}</div>`:''}</div>
    <p class="tp">Choisissez, commandez : la cuisine reçoit votre commande directement.</p>
  </div></header>
  <div class="wrap">
    ${showReceipt ? clientReceipt(lastBill) : ''}
    ${mine.length ? `<div class="card" style="margin-top:16px"><div class="row"><h2 style="font-size:1.15rem">Vos commandes</h2><span class="chip">${mine.length}</span></div>
      ${mine.map(o=>{ const s = status(o); return `<div style="padding:10px 0;border-bottom:1px solid #F0ECE4"><div class="row"><b style="font-size:.92rem">${o.items.map(i=>`${i.qty}× ${esc(i.name)}`).join(', ')}</b><span class="chip ${s[1]}">${s[0]}</span></div>
        ${o.status!=='refusee'?`<div class="track">${[1,2,3,4].map(k=>`<span class="${s[2]>=k?'on':''}"></span>`).join('')}</div><div class="tl"><span>Reçue</span><span>Préparation</span><span>Prête</span><span>À table</span></div>`:''}</div>`; }).join('')}
      <div class="cl-actions"><button class="btn soft" data-call="${n}" ${t.call?'disabled':''}>🙋 ${t.call?'Serveur appelé':'Appeler le serveur'}</button><button class="btn acc" data-askbill="${n}" ${t.bill?'disabled':''}>🧾 ${t.bill?'Addition demandée':'L’addition'}</button></div>
      ${t.bill ? clientBill(n) : ''}
    </div>` : ''}
    <nav class="cats" aria-label="Catégories">${S.cats.map(c=>`<button class="${c===cat?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</nav>
    <h2 class="cat-t">${esc(cat)}</h2>
    <div class="items">${S.menu.filter(m=>m.cat===cat && !m.off).map(m=>`
      <div class="item"><div class="pic" style="background:${m.bg}">${S.photos&&S.photos[m.id]?`<img src="${S.photos[m.id]}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`:m.emo}</div>
        <div><h3>${esc(m.name)}</h3>${m.desc?`<p>${esc(m.desc)}</p>`:'<p></p>'}
          <div class="row"><span class="pr num">${m.price?F(m.price):'Offert'}</span>${CART[m.id]?`<span class="qty"><button data-dec="${m.id}" aria-label="Moins">−</button><b class="num">${CART[m.id]}</b><button data-inc="${m.id}" aria-label="Plus">+</button></span>`:`<button class="add" data-inc="${m.id}">Ajouter</button>`}</div></div></div>`).join('')}</div>
    <p class="muted" style="text-align:center;font-size:.8rem;margin:26px 0 90px">Addition et reçu sur votre téléphone · zéro papier · propulsé par Xool</p>
  </div>
  ${cnt ? `<div class="cartbar"><button class="btn acc" data-cart><span>Voir ma commande · ${cnt}</span><b class="num">${F(tot)}</b></button></div>` : ''}`;
}
/* ---------- Paiement direct Wave / Orange Money (niveau 1 : lien de paiement) ---------- */
function waveURL(amount){ const L = String(S.resto.waveLink||'').trim(); if(!L) return '';
  try{ const u = new URL(L); if(u.protocol!=='https:' || u.hostname!=='pay.wave.com') return ''; if(amount>0) u.searchParams.set('amount', String(Math.round(amount))); return u.toString(); }catch(e){ return ''; } }
function payButtons(amount){
  const w = waveURL(amount), om = String(S.resto.om||'').trim();
  if(!w && !om) return '';
  return `<div class="paybox">${w?`<a class="btn wavebtn block" href="${esc(w)}" target="_blank" rel="noopener">🌊 Payer ${F(amount)} avec Wave</a>`:''}
    ${om?`<button class="btn ombtn block" data-omcopy="${esc(om)}">🟠 Orange Money : copier le numéro ${esc(om)}</button>`:''}
    <p class="muted" style="font-size:.8rem;margin:8px 0 0;text-align:center">${w?'Wave s’ouvre avec le montant. ':''}Après le paiement, montrez la confirmation au serveur : il valide et votre reçu arrive ici.</p></div>`;
}
async function loadPayLink(){ try{ if(S.resto.waveLink) return; const {data, error} = await sb.rpc('xool_client_paylink', {p_slug:SLUG}); if(!error && data) S.resto.waveLink = data; }catch(e){} }
document.addEventListener('click', e=>{ const b = e.target.closest('[data-omcopy]'); if(!b) return; const v = b.dataset.omcopy;
  const ok = () => toast('Numéro copié ✓ Ouvrez Orange Money (ou Max it) et payez ce numéro');
  try{ navigator.clipboard.writeText(v.replace(/\s+/g,'')).then(ok, ()=>toast('Numéro Orange Money : ' + v)); }catch(x){ toast('Numéro Orange Money : ' + v); } });
function clientBill(n){
  const t = table(n); const os = sessOrders(t.session).filter(o=>o.status!=='attente');
  const lines = mergeLines(os), tot = lines.reduce((s,l)=>s+l.qty*l.price,0);
  return `<div class="receipt" style="margin-top:14px;box-shadow:none;border:1px solid var(--line)"><div class="row"><b>Votre addition</b><span class="chip blue">Table ${n}</span></div>
    ${lines.map(l=>`<div class="rl"><span>${l.qty}× ${esc(l.name)}</span><b class="num">${F(l.qty*l.price)}</b></div>`).join('')}
    <div class="tot"><span>Total</span><span class="num">${F(tot)}</span></div>
    ${payButtons(tot)}
    <p class="muted" style="font-size:.85rem;margin:10px 0 0">Payez en espèces au serveur${S.resto.wave||S.resto.om?', ou par '+[S.resto.wave?`<b>Wave ${esc(S.resto.wave)}</b>`:'', S.resto.om?`<b>Orange Money ${esc(S.resto.om)}</b>`:''].filter(Boolean).join(' / ')+' (numéros du restaurant uniquement)':''}. Votre reçu s’affichera ici.</p></div>`;
}
function clientReceipt(b){
  const waTxt = `Reçu ${S.resto.name} · Table ${b.table} · ${new Date(b.at).toLocaleString('fr-FR')}\n` + b.lines.map(l=>`${l.qty}× ${l.name} : ${F(l.qty*l.price)}`).join('\n') + (b.discount?`\nRemise : -${F(b.discount)}`:'') + `\nTotal payé : ${F(b.total)} (${MODES[b.mode]})\nReçu n° ${b.no}`;
  return `<div class="receipt" style="margin-top:16px"><div class="row"><div><b>Votre reçu</b><div class="muted" style="font-size:.82rem">N° ${b.no} · ${hm(b.at)}</div></div><span class="paid">PAYÉ</span></div>
    ${b.lines.map(l=>`<div class="rl"><span>${l.qty}× ${esc(l.name)}</span><b class="num">${F(l.qty*l.price)}</b></div>`).join('')}
    ${b.discount?`<div class="rl"><span>Remise</span><b class="num">-${F(b.discount)}</b></div>`:''}
    <div class="tot"><span>Total</span><span class="num">${F(b.total)}</span></div>
    <div class="muted" style="font-size:.85rem">Payé par ${MODES[b.mode]} · Merci et à bientôt !</div>
    <button class="btn acc block" style="margin-top:12px" data-rimg="${b.id}">📸 Enregistrer mon reçu dans mes photos</button>
    <a class="btn ghost block" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waTxt)}">Recevoir mon reçu sur WhatsApp</a></div>`;
}
function mergeLines(os){ const m = {}; os.forEach(o=>o.items.forEach(i=>{ const k = i.id+'|'+i.price; m[k] = m[k] || {id:i.id, name:i.name, price:i.price, qty:0}; m[k].qty += i.qty; })); return Object.values(m); }
function openCart(n){
  const lines = Object.entries(CART).filter(([,q])=>q>0);
  openSheet('Ma commande', `${lines.map(([id,q])=>{ const m = item(id); return `<div class="rl"><span>${q}× ${esc(m.name)}</span><b class="num">${F(q*m.price)}</b></div>`; }).join('')}
    <div class="tot"><span>Total</span><span class="num">${F(lines.reduce((s,[id,q])=>s+q*item(id).price,0))}</span></div>
    <label for="cnote" style="margin-top:12px">Une précision pour la cuisine ?</label><input id="cnote" maxlength="120" placeholder="Ex. : sans piment, bien cuit">
    <button class="btn acc block" style="margin-top:14px" data-send="${n}">Envoyer la commande en cuisine</button>
    <p class="muted" style="font-size:.82rem;text-align:center">${table(n).open?'Votre table est ouverte : la cuisine reçoit tout de suite.':'Première commande : le serveur passe valider votre table, puis la cuisine la reçoit.'}</p>`);
}
function sendClientOrder(n){
  const items = Object.entries(CART).filter(([,q])=>q>0).map(([id,q])=>({id, qty:q}));
  if(!items.length) return;
  const btn = document.querySelector('[data-send]'); if(btn){ btn.disabled = true; btn.textContent = 'Envoi…'; }
  clientOrder(n, items, ($('#cnote')?.value||'').trim()).then(r=>{
    try{ localStorage.setItem('xool-mysession-'+n, r.session); }catch(e){}
    CART = {}; closeSheet(); toast(r.status==='recue' ? 'Commande envoyée en cuisine 👨🏾‍🍳' : 'Commande envoyée : le serveur arrive pour valider'); return clientRefresh(true);
  }).catch(err=>{ if(btn){ btn.disabled = false; btn.textContent = 'Envoyer la commande en cuisine'; } toast(errText(err)); });
}

/* ===================== Connexion employé par code ===================== */
let PIN = '', PICK = null;
function renderLogin(root, v){
  const list = S.staff.filter(s => v==='patron' ? s.role==='patron' : s.role!=='patron');
  if(v==='patron') PICK = 'p';
  root.innerHTML = `<div class="login"><div class="box">
    ${logoHTML()}
    <h1>${v==='patron'?'Espace patron':'Qui travaille ?'}</h1>
    <p style="color:#AEB6C6;margin:0">${v==='patron'?'Entrez votre code personnel.':'Choisissez votre nom puis tapez votre code personnel. Chaque action sera signée à votre nom.'}</p>
    ${v==='patron'?'':`<div class="people">${list.map(s=>`<button class="person ${PICK===s.id?'on':''}" data-pick="${s.id}"><span class="av">${initials(s.name)}</span><span><b>${esc(s.name)}</b><small>${roleLabel(s.role)}</small></span></button>`).join('')}</div>`}
    <div class="pin">${[0,1,2,3].map(i=>`<i class="${PIN.length>i?'f':''}"></i>`).join('')}</div>
    <div class="pad">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(k=>k===''?'<span></span>':`<button data-key="${k}">${k}</button>`).join('')}</div>
    ${keepBox('data-keepme', KEEPME)}
    <p style="text-align:center;margin-top:16px"><a href="#/" style="color:#AEB6C6">Retour</a></p>
  </div></div>`;
}
function pressKey(k){
  const v = view().v;
  if(k==='⌫'){ PIN = PIN.slice(0,-1); return render(); }
  if(!PICK){ toast('Choisissez d’abord votre nom'); return; }
  PIN += k; if(PIN.length < 4) return render();
  const s = staff(PICK);
  if(s && s.pin === PIN){ setMe({id:s.id, name:s.name, role:s.role}, KEEPME); log('login', `${s.name} (${roleLabel(s.role)}) s’est connecté`); PIN=''; PICK=null; TAB = {}; save();
    if('Notification' in window && Notification.permission==='default' && notifOn()) try{ Notification.requestPermission(); }catch(e){} }
  else { PIN = ''; render(); toast('Code incorrect'); if(v==='staff') log('alert', `Code incorrect tapé pour ${s?.name||'?'}`); }
}

/* ===================== Employés : serveur, cuisine, caisse ===================== */
function staffBar(){
  return `<div class="bar"><div class="wrap"><div class="who"><span class="av">${initials(ME.name)}</span><span>${esc(ME.name)}<br><small style="color:#AEB6C6;font-weight:600">${roleLabel(ME.role)} · ${esc(S.resto.name)}</small></span></div><button class="btn sm soft" data-ntoggle title="Notifications" style="margin-right:6px">${notifOn()?'🔔':'🔕'}</button><button class="btn sm soft" data-logout>Changer d’employé</button></div></div>`;
}
function renderStaff(root){
  const r = ME.role;
  const tab = TAB.s || (r==='livreur' ? 'dlv' : r==='cuisine' ? 'kitchen' : r==='caisse' ? 'cash' : 'tables');
  const tabs = r==='livreur' ? [['dlv','Mes livraisons']] : r==='serveur' ? [['tables','Tables'],['kitchen','Cuisine'],['dlv','Livraisons']] : r==='cuisine' ? [['kitchen','Commandes'],['carte','Carte et photos']] : [['cash','Encaissement'],['dlv','Livraisons'],['stock','Stock'],['tables','Tables'],['expenses','Dépenses'],['close','Clôture']];
  const body = tab==='stock' ? viewStock() : tab==='carte' ? viewCarte() : tab==='dlv' ? viewDeliveries() : tab==='kitchen' ? viewKitchen() : tab==='cash' ? viewCash() : tab==='expenses' ? viewExpenses(false) : tab==='close' ? viewClose() : viewTables();
  root.innerHTML = staffBar() + `<div class="wrap">${tabs.length>1?`<div class="tabs">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-stab="${k}">${l}</button>`).join('')}</div>`:''}<div class="page">${body}</div></div>`;
}
function tableState(t){
  const os = t.session ? S.orders.filter(o=>o.session===t.session && o.status!=='annulee' && o.status!=='refusee') : [];
  return {os, wait:os.some(o=>o.status==='attente'), ready:os.some(o=>o.status==='prete'),  total:os.filter(o=>o.status!=='attente').reduce((s,o)=>s+orderTotal(o),0)};
}
function viewTables(){
  return `<div class="ph"><h1>Tables</h1><p>Touchez une table pour l’ouvrir, prendre une commande ou servir.</p></div>
  <div class="tables">${S.tables.map(t=>{ const st = tableState(t);
    const cls = !t.session && !t.open ? 'libre' : st.wait || t.call ? 'wait' : t.bill ? 'bill' : 'ouverte';
    const flags = [st.wait?'<span class="chip acc">À valider</span>':'', t.call?'<span class="chip acc">🙋 Appel</span>':'', t.bill?'<span class="chip blue">🧾 Addition</span>':'', st.ready?'<span class="chip ok">🔔 Plat prêt</span>':''].filter(Boolean).join(' ');
    return `<button class="tbl ${cls}" data-table="${t.n}"><span class="n">${t.n}</span><span>${flags || `<span class="muted" style="font-size:.85rem">${t.open?`Ouverte · ${esc(staff(t.by)?.name.split(' ')[0]||'')}`:'Libre'}</span>`}</span><b class="num" style="font-size:.95rem">${st.total?F(st.total):''}</b></button>`; }).join('')}</div>`;
}
function openTable(n){
  const t = table(n), st = tableState(t);
  const isWaiter = ['serveur','caisse','patron'].includes(ME.role);
  const ord = o => { const lab = ({attente:'À valider', recue:'Reçue', prep:'En préparation', prete:'Prête', servie:'À table'})[o.status];
    return `<div class="o"><div class="row"><b>${o.items.map(i=>`${i.qty}× ${esc(i.name)}`).join(', ')}</b><span class="chip ${o.status==='attente'?'acc':o.status==='prete'||o.status==='servie'?'ok':'blue'}">${lab}</span></div>
    <div class="muted" style="font-size:.8rem">${hm(o.at)} · ${o.by==='client'?'Commande client (QR)':'Saisie par '+esc(staff(o.by)?.name||'?')} · ${F(orderTotal(o))}${o.note?` · « ${esc(o.note)} »`:''}</div>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
      ${o.status==='attente'?`<button class="btn sm ok" data-validate="${o.id}">✓ Valider (table ouverte)</button><button class="btn sm bad" data-refuse="${o.id}">Refuser</button>`:''}
      ${o.status==='prete'?`<button class="btn sm ok" data-serve="${o.id}">🍽 Récupéré et posé à table</button>`:''}
      ${['recue','prep','prete','servie'].includes(o.status)?`<button class="btn sm ghost" data-cancel="${o.id}">Annuler…</button>`:''}
    </div></div>`; };
  openSheet(`Table ${n}`, `
    ${t.call?`<div class="card" style="margin-bottom:10px;background:var(--accs);box-shadow:none"><div class="row"><b>🙋 Le client vous appelle</b><button class="btn sm" data-callok="${n}">J’y vais</button></div></div>`:''}
    <div class="card olist">${st.os.length ? st.os.map(ord).join('') : '<div class="empty">Aucune commande sur cette table.</div>'}</div>
    <div class="row" style="margin:14px 2px"><span class="muted">Total servi / en cours</span><b class="num" style="font-size:1.2rem">${F(st.total)}</b></div>
    ${isWaiter?`<div class="grid"><button class="btn acc" data-take="${n}">+ Saisir une commande</button>
      ${st.total?`<button class="btn" data-bill="${n}">🧾 Addition et encaissement</button>`:''}
      ${!t.session && !t.open?`<button class="btn ghost" data-open="${n}">Ouvrir la table sans commande</button>`:''}</div>`:''}`);
}
let TAKE = {};
function openTake(n){
  TAKE = TAKE.n===n ? TAKE : {n, items:{}};
  const cnt = Object.values(TAKE.items).reduce((s,q)=>s+q,0);
  openSheet(`Commande · table ${n}`, `<p class="muted" style="margin-top:0">Saisie à votre nom : ${esc(ME.name)}.</p>
    ${S.cats.map(c=>`<h3 style="font-size:1rem;margin:12px 0 6px">${esc(c)}</h3>${S.menu.filter(m=>m.cat===c).map(m=>`<div class="row" style="padding:7px 0;border-bottom:1px solid #EEE9DF"><span>${m.emo} ${esc(m.name)} <span class="muted num">${F(m.price)}</span></span><span class="qty"><button data-tdec="${m.id}">−</button><b class="num">${TAKE.items[m.id]||0}</b><button data-tinc="${m.id}">+</button></span></div>`).join('')}`).join('')}
    <label for="tnote" style="margin-top:12px">Note pour la cuisine</label><input id="tnote" maxlength="120" value="${esc(TAKE.note||'')}">
    <button class="btn acc block" style="margin-top:14px" data-tsend="${n}" ${cnt?'':'disabled'}>Envoyer en cuisine (${cnt})</button>`);
}
function sendTake(n){
  const t = table(n); const items = Object.entries(TAKE.items).filter(([,q])=>q>0).map(([id,q])=>{ const m = item(id); return {id, name:m.name, price:m.price, qty:q}; });
  if(!items.length) return;
  if(!t.session) t.session = uid();
  if(!t.open){ t.open = true; t.by = ME.id; t.at = now(); }
  const o = {id:uid(), no:S.orders.length+1, table:n, session:t.session, items, note:($('#tnote')?.value||'').trim(), by:ME.id, status:'recue', at:now(), hist:[{t:now(), s:'Saisie par '+ME.name}]};
  S.orders.push(o); log('order', `Table ${n} : commande saisie par ${ME.name} (${F(orderTotal(o))})`);
  TAKE = {}; closeSheet(); save(); toast('Envoyé en cuisine');
}
function cancelOrder(id){
  const o = S.orders.find(x=>x.id===id); if(!o) return;
  const amt = orderTotal(o);
  openSheet('Annuler une commande', `<p style="margin-top:0">${o.items.map(i=>`${i.qty}× ${esc(i.name)}`).join(', ')} · <b>${F(amt)}</b></p>
    <label for="creason">Pourquoi ?</label><select id="creason"><option>Erreur de saisie</option><option>Le client a changé d’avis</option><option>Plat indisponible</option><option>Plat raté / renvoyé</option><option>Autre</option></select>
    <p class="muted" style="font-size:.85rem">${ME.role==='patron' ? 'Vous êtes le patron : l’annulation est immédiate et enregistrée dans le rapport.' : amt >= S.resto.approvalLimit ? `⚠️ Au-delà de ${F(S.resto.approvalLimit)}, l’annulation doit être <b>validée par le patron</b> sur son téléphone.` : 'L’annulation sera signée à votre nom et signalée au patron.'}</p>
    <button class="btn bad block" data-cancelok="${o.id}">${amt >= S.resto.approvalLimit && ME.role!=='patron' ? 'Demander au patron' : 'Confirmer l’annulation'}</button>`);
}
function doCancel(id){
  const o = S.orders.find(x=>x.id===id); const reason = $('#creason')?.value || ''; const amt = orderTotal(o);
  if(amt >= S.resto.approvalLimit && ME.role!=='patron'){ S.approvals.unshift({id:uid(), kind:'annulation', orderId:o.id, table:o.table, amount:amt, reason, by:ME.id, at:now(), status:'attente'}); log('approval', `${ME.name} demande l’annulation de ${F(amt)} (table ${o.table}) : ${reason}`); notifyPatron('Validation demandée', `${ME.name} veut annuler ${F(amt)} · table ${o.table}`); closeSheet(); save(); toast('Demande envoyée au patron'); return; }
  o.status = 'annulee'; o.cancelBy = ME.id; o.hist.push({t:now(), s:`Annulée par ${ME.name} : ${reason}`}); log('cancel', `${ME.name} a annulé ${F(amt)} (table ${o.table}) : ${reason}`); notifyPatron('Annulation', `${ME.name} · ${F(amt)} · table ${o.table}`);
  closeSheet(); save(); toast('Annulation enregistrée');
}

/* Cuisine */
function kBtns(o, st){
  const r = ME.role, canK = r==='cuisine' || r==='patron', canW = r!=='cuisine' && r!=='livreur';
  if(o.dlv && st==='prete') return `<div class="muted" style="font-size:.85rem;margin-top:6px;text-align:center">${o.dlv.mode==='emporter'?'🛍️ Le client vient la chercher':`🛵 ${esc(staff(o.dlv.driver)?.name||'Le livreur')} vient la chercher`}</div>`;
  if(st==='recue' && canK) return `<button class="btn block" data-kstart="${o.id}">▶ Commencer</button>`;
  if(st==='prep' && canK) return `<button class="btn ok block" data-kready="${o.id}">✓ C’est prêt</button>`;
  if(st==='prete' && canW) return `<button class="btn ok block" data-serve="${o.id}">🍽 Récupéré et posé à table</button>`;
  if(st==='prete') return `<div class="muted" style="font-size:.85rem;margin-top:6px;text-align:center">Le serveur vient le chercher</div>`;
  return '';
}
function viewKitchen(){
  const col = (st, title, cls) => { const os = S.orders.filter(o=>o.status===st).sort((a,b)=>a.at-b.at);
    return `<div class="kcol"><h2>${title} <span class="chip">${os.length}</span></h2>${os.map(o=>`<div class="kcard ${cls}"><div class="row"><span class="t">${oLabel(o)}</span><span class="chip ${mins(o.at)>=20?'bad':''} num">${mins(o.at)} min</span></div>
      <ul>${o.items.map(i=>`<li><b>${i.qty}×</b>${esc(i.name)}</li>`).join('')}</ul>${o.note?`<div class="note">⚠️ ${esc(o.note)}</div>`:''}
      ${kBtns(o, st)}</div>`).join('') || '<div class="empty">Rien pour le moment.</div>'}</div>`; };
  return `<div class="ph"><h1>Cuisine</h1><p>1. Commencer · 2. C’est prêt · 3. Le serveur vient chercher le plat.</p></div>
  <div class="kds">${col('recue','À préparer','')}${col('prep','En préparation','prep')}${col('prete','Prêt · le serveur vient','prete')}</div>`;
}

/* Caisse : encaissement */
function viewCash(){
  const asks = S.tables.filter(t=>t.session && tableState(t).total>0);
  return `<div class="ph"><h1>Encaissement</h1><p>Wave et Orange Money uniquement sur les numéros du restaurant.</p></div>
  ${asks.length ? `<div class="tables">${asks.map(t=>`<button class="tbl ${t.bill?'bill':'ouverte'}" data-bill="${t.n}"><span class="n">${t.n}</span><span>${t.bill?'<span class="chip blue">🧾 Addition demandée</span>':'<span class="muted" style="font-size:.85rem">En cours</span>'}</span><b class="num">${F(tableState(t).total)}</b></button>`).join('')}</div>` : '<div class="card empty">Aucune addition en attente.</div>'}`;
}
let PAY = {};
function openBill(n){
  const t = table(n); const os = sessOrders(t.session).filter(o=>o.status!=='attente'); const lines = mergeLines(os); const tot = lines.reduce((s,l)=>s+l.qty*l.price,0);
  PAY = PAY.n===n ? PAY : {n, mode:'cash', discount:0};
  const disc = Math.min(tot, Math.max(0, Number(PAY.discount)||0));
  const pending = os.some(o=>!['servie'].includes(o.status));
  openSheet(`Addition · table ${n}`, `<div class="receipt" style="box-shadow:none;border:1px solid var(--line)">${lines.map(l=>`<div class="rl"><span>${l.qty}× ${esc(l.name)}</span><b class="num">${F(l.qty*l.price)}</b></div>`).join('')}
    ${disc?`<div class="rl"><span>Remise</span><b class="num">-${F(disc)}</b></div>`:''}<div class="tot"><span>À payer</span><span class="num">${F(tot-disc)}</span></div></div>
    ${pending?'<p class="chip acc" style="margin-top:12px">Certains plats ne sont pas encore marqués « servis »</p>':''}
    <label style="margin-top:14px">Le client paie par</label>
    <div class="two" style="grid-template-columns:repeat(3,1fr)">${Object.entries(MODES).map(([k,l])=>`<button class="btn ${PAY.mode===k?'':'ghost'} sm" data-pmode="${k}">${l}</button>`).join('')}</div>
    ${PAY.mode!=='cash'?`<p class="card" style="box-shadow:none;background:var(--blues);margin:10px 0 0;font-size:.9rem">Le client paie sur le numéro <b>${PAY.mode==='wave'?'Wave '+esc(S.resto.wave):'Orange Money '+esc(S.resto.om)}</b> du restaurant. Vérifiez le message de confirmation avant de valider.</p>`:''}
    ${PAY.mode==='wave' && waveURL(tot-disc) ? `<div style="text-align:center;margin-top:12px"><div data-qrurl="${esc(waveURL(tot-disc))}" data-size="190" style="display:inline-block;background:#fff;padding:10px;border-radius:14px"></div><p class="muted" style="font-size:.85rem;margin:6px 0 0">Le client scanne ce code avec l’appareil photo : Wave s’ouvre avec ${F(tot-disc)}.</p></div>` : ''}
    <label for="pdisc" style="margin-top:12px">Remise (facultatif)</label><input id="pdisc" type="number" min="0" step="100" value="${disc||''}" placeholder="0">
    <p class="muted" style="font-size:.82rem">Toute remise est signée à votre nom et signalée au patron${disc>=S.resto.approvalLimit?' ; celle-ci devra être validée par lui':''}.</p>
    <button class="btn ok block" data-paid="${n}">Encaisser ${F(tot-disc)} · ${MODES[PAY.mode]}</button>`);
  drawQRs();
}
function doPay(n){
  const t = table(n); const os = sessOrders(t.session).filter(o=>o.status!=='attente'); const lines = mergeLines(os); const tot = lines.reduce((s,l)=>s+l.qty*l.price,0);
  const disc = Math.min(tot, Math.max(0, Number($('#pdisc')?.value)||0));
  if(disc >= S.resto.approvalLimit && ME.role!=='patron'){ S.approvals.unshift({id:uid(), kind:'remise', table:n, amount:disc, reason:'Remise sur addition', by:ME.id, at:now(), status:'attente'}); log('approval', `${ME.name} demande une remise de ${F(disc)} (table ${n})`); notifyPatron('Remise à valider', `${ME.name} · ${F(disc)} · table ${n}`); PAY.discount = 0; closeSheet(); save(); toast('Remise envoyée au patron pour validation'); return; }
  const b = {id:uid(), no:'R' + String(S.bills.length + 1).padStart(4,'0'), table:n, session:t.session, lines, sub:tot, discount:disc, total:tot-disc, mode:PAY.mode, by:ME.id, at:now()};
  S.bills.push(b); stockSale(lines);
  os.forEach(o=>{ if(o.status!=='servie'){ o.status='servie'; } });
  if(disc){ log('discount', `${ME.name} a fait une remise de ${F(disc)} (table ${n})`); notifyPatron('Remise', `${ME.name} · ${F(disc)} · table ${n}`); }
  log('pay', `Table ${n} payée ${F(b.total)} en ${MODES[b.mode]} par ${ME.name}`);
  Object.assign(t, {open:false, by:null, at:null, call:false, bill:false, session:null});
  PAY = {}; closeSheet(); save(); toast('Payé ✓ Reçu envoyé sur le téléphone du client');
  openSheet(`Payé ✓ · ${F(b.total)}`, `<p style="margin-top:0">Le reçu <b>${b.no}</b> s’affiche sur le téléphone du client s’il a commandé avec le QR code.</p>
    <p class="muted" style="font-size:.9rem">Client sans QR ? Montrez-lui le reçu ou envoyez-le en image sur son WhatsApp.</p>
    <button class="btn acc block" data-rimg="${b.id}">📸 Reçu en image</button><button class="btn ghost block" style="margin-top:8px" data-close>Terminer</button>`);
}

/* Dépenses (caisse et patron) */
function viewExpenses(isPatron){
  const today = S.expenses.filter(e=>dayKey(e.at)===dayKey(now()));
  return `<div class="ph"><h1>Dépenses</h1><p>Chaque dépense avec la photo du reçu du fournisseur.</p></div>
  <div class="card"><form id="expForm" class="grid">
    <div class="two"><div><label for="el">Quoi ?</label><select id="el" name="cat"><option>Marché</option><option>Gaz</option><option>Boissons</option><option>Poisson / viande</option><option>Transport</option><option>Autre</option></select></div>
    <div><label for="ea">Montant (F)</label><input id="ea" name="amount" type="number" min="0" step="50" required></div></div>
    <div><label for="ed">Détail</label><input id="ed" name="label" maxlength="80" placeholder="Ex. : 10 kg de riz, oignons"></div>
    <div class="two"><div><label for="em">Payé avec</label><select id="em" name="mode"><option value="cash">Espèces</option><option value="wave">Wave</option><option value="om">Orange Money</option></select></div>
    <div><label>Photo du reçu</label><label class="btn ghost" style="margin:0;font-weight:700;color:var(--ink)">📷 <span id="ephotoL">Prendre la photo</span><input id="ephoto" type="file" accept="image/*" capture="environment" hidden></label></div></div>
    <button class="btn acc" type="submit">Enregistrer la dépense</button></form></div>
  <div class="card" style="margin-top:14px"><div class="row"><h2 style="font-size:1.1rem">Aujourd’hui</h2><b class="num">${F(today.reduce((s,e)=>s+e.amount,0))}</b></div>
    ${today.length ? today.map(expRow).join('') : '<div class="empty">Aucune dépense aujourd’hui.</div>'}</div>`;
}
const expRow = e => `<div class="exp">${e.photo?`<img src="${e.photo}" alt="Reçu" data-zoom="${e.id}">`:'<span class="noimg" title="Pas de photo">⚠️</span>'}<div><b>${esc(e.cat)}</b> ${e.label?`· ${esc(e.label)}`:''}<div class="muted" style="font-size:.8rem">${hm(e.at)} · ${esc(staff(e.by)?.name||'')} · ${MODES[e.mode]}${e.photo?'':' · <span style="color:var(--bad)">sans photo</span>'}</div></div><b class="num">${F(e.amount)}</b></div>`;
let PHOTO = null;
function shrink(file){ return new Promise(res=>{ const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 700/Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = im.width*k; c.height = im.height*k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .7)); }; im.onerror = () => res(null); im.src = r.result; }; r.readAsDataURL(file); }); }

/* Clôture de caisse à l'aveugle */
function expected(since){
  const bills = S.bills.filter(b=>b.at>since), exps = S.expenses.filter(e=>e.at>since);
  const m = k => bills.filter(b=>b.mode===k).reduce((s,b)=>s+b.total,0) - exps.filter(e=>e.mode===k).reduce((s,e)=>s+e.amount,0);
  return {cash:m('cash'), wave:m('wave'), om:m('om'), sales:bills.reduce((s,b)=>s+b.total,0), exp:exps.reduce((s,e)=>s+e.amount,0)};
}
const lastClose = () => S.closings.slice(-1)[0];
function viewClose(){
  const lc = lastClose();
  return `<div class="ph"><h1>Clôture de caisse</h1><p>Comptez ce que vous avez vraiment, puis déclarez-le. Le montant attendu n’est pas affiché ici : seul le patron voit l’écart.</p></div>
  <div class="card"><form id="closeForm" class="grid">
    <div><label for="cc">💵 Espèces dans la caisse</label><input id="cc" name="cash" type="number" min="0" step="50" required></div>
    <div><label for="cw">🌊 Solde Wave du restaurant (depuis la dernière clôture)</label><input id="cw" name="wave" type="number" min="0" step="50" required></div>
    <div><label for="co">🟠 Orange Money du restaurant (depuis la dernière clôture)</label><input id="co" name="om" type="number" min="0" step="50" required></div>
    <button class="btn acc" type="submit">Déclarer et clôturer</button></form></div>
  ${lc?`<p class="muted" style="text-align:center;font-size:.85rem">Dernière clôture : ${new Date(lc.at).toLocaleString('fr-FR')} par ${esc(staff(lc.by)?.name||'')}</p>`:''}`;
}
function doClose(d){
  const since = lastClose()?.at || 0; const ex = expected(since);
  const dec = {cash:+d.cash||0, wave:+d.wave||0, om:+d.om||0};
  const gap = (dec.cash-ex.cash) + (dec.wave-ex.wave) + (dec.om-ex.om);
  const c = {id:uid(), by:ME.id, at:now(), since, expected:ex, declared:dec, gap};
  S.closings.push(c);
  const miss = missing(c), lines = ['cash','wave','om'].filter(k=>Math.abs(c.declared[k]-c.expected[k])>500).map(k=>`${MODES[k]} ${c.declared[k]-c.expected[k]>0?'+':''}${F(c.declared[k]-c.expected[k])}`).join(', ');
  log(gapBad(c) ? 'gap' : 'close', gapBad(c) ? `Écart de caisse à la clôture de ${ME.name} : ${lines}` : `Caisse clôturée par ${ME.name} : tout est juste`);
  notifyPatron(gapBad(c) ? '⚠️ Écart de caisse' : 'Caisse clôturée', gapBad(c) ? `${lines} · ${ME.name}` : `Ventes ${F(ex.sales)} · tout est juste`);
  save();
  openSheet('Caisse clôturée', `<p style="margin-top:0">Merci ${esc(ME.name.split(' ')[0])}. Votre déclaration a été envoyée au patron avec le rapport du jour.</p><button class="btn block" data-close>Fermer</button>`);
}

/* ===================== Patron ===================== */
const diffs = c => ['cash','wave','om'].map(k=>c.declared[k]-c.expected[k]);
const gapBad = c => diffs(c).some(d=>Math.abs(d)>500);
const missing = c => diffs(c).filter(d=>d<-500).reduce((s,d)=>s+d,0);
function renderPatron(root){
  let tab = TAB.p || 'today'; if(abo().state!=='ok') tab = 'settings';
  const pend = S.approvals.filter(a=>a.status==='attente').length;
  const aok = abo().state==='ok'; if(!aok && !['settings'].includes(tab)) TAB.p = 'settings';
  const tabs = aok ? [['today','🏠 Accueil'],['alerts',`🔔 Alertes${pend?` <span class="nb">${pend}</span>`:''}`],['screens','👀 Resto'],['money','💰 Argent'],['settings','⚙️ Réglages']] : [['settings','⚙️ Préparer mon restaurant']];
  const body = {today:pToday, alerts:pAlerts, live:pLive, screens:pScreens, money:pMoney, salle:()=>pIface('Salle', 'Vous voyez exactement ce que voient vos serveurs. Vous pouvez valider, annuler ou encaisser depuis chez vous.', viewTables()), cuisine:()=>pIface('Cuisine', 'L’écran de la cuisine, en direct.', viewKitchen()), caisse:()=>pIface('Caisse', 'L’écran de la caisse, en direct.', viewCash()), expenses:()=>viewExpenses(true), receipts:pReceipts, report:pReport, settings:pSettings}[tab]();
  root.innerHTML = `<div class="bar"><div class="wrap"><div class="who">${logoHTML()}<span style="color:#AEB6C6;font-weight:600;font-size:.85rem">· ${esc(S.resto.name)}</span></div><button class="btn sm soft" data-logout>Quitter</button></div></div>
  <div class="wrap">${aboBanner()}<div class="tabs">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-ptab="${k}">${l}</button>`).join('')}</div><div class="page">${body}</div></div>`;
}
function todayStats(day){
  const d = dayKey(day || now());
  const bills = S.bills.filter(b=>dayKey(b.at)===d), exps = S.expenses.filter(e=>dayKey(e.at)===d);
  const orders = S.orders.filter(o=>dayKey(o.at)===d);
  const cancels = orders.filter(o=>o.status==='annulee');
  const disc = bills.reduce((s,b)=>s+b.discount,0);
  const byMode = k => bills.filter(b=>b.mode===k).reduce((s,b)=>s+b.total,0);
  const close = S.closings.filter(c=>dayKey(c.at)===d).slice(-1)[0];
  const per = {}; bills.forEach(b=>{ per[b.by] = (per[b.by]||0) + b.total; });
  const dishes = {}; orders.filter(o=>!['annulee','refusee','attente'].includes(o.status)).forEach(o=>o.items.forEach(i=>{ dishes[i.name] = (dishes[i.name]||0) + i.qty; }));
  return {bills, exps, orders, cancels, disc, sales:bills.reduce((s,b)=>s+b.total,0), exp:exps.reduce((s,e)=>s+e.amount,0), cash:byMode('cash'), wave:byMode('wave'), om:byMode('om'), close, per, dishes, open:S.tables.filter(t=>t.session).length};
}
function pToday(){
  const s = todayStats(); const c = s.close;
  const pend = S.approvals.filter(a=>a.status==='attente');
  const top = Object.entries(s.dishes).sort((a,b)=>b[1]-a[1]).slice(0,5), max = top[0]?.[1]||1;
  const staffRows = Object.entries(s.per).sort((a,b)=>b[1]-a[1]);
  return `<button class="btn block" style="margin:4px 0 12px" data-gorep>📩 Voir le rapport du soir</button><div class="ph"><h1>Aujourd’hui</h1><p>${new Date().toLocaleDateString('fr-FR',{weekday:'long', day:'numeric', month:'long'})} · ${s.open} table${s.open>1?'s':''} en cours</p></div>
  ${pend.length?`<div class="card" style="background:var(--accs);box-shadow:none;margin-bottom:14px"><b>${pend.length} demande${pend.length>1?'s':''} à valider</b> <button class="btn sm" data-ptab="alerts" style="float:right">Voir</button><div class="muted" style="font-size:.85rem">Annulations ou remises au-dessus de ${F(S.resto.approvalLimit)}</div></div>`:''}
  <div class="kpis">
    <div class="kpi"><small>Ventes encaissées</small><b class="num">${F(s.sales)}</b><span class="muted" style="font-size:.8rem">${s.bills.length} addition${s.bills.length>1?'s':''}</span></div>
    <div class="kpi"><small>Dépenses</small><b class="num">${F(s.exp)}</b><span class="muted" style="font-size:.8rem">${s.exps.filter(e=>!e.photo).length ? `<span style="color:var(--bad)">${s.exps.filter(e=>!e.photo).length} sans photo</span>` : `${s.exps.length} avec reçu`}</span></div>
    <div class="kpi"><small>Annulations</small><b class="num" style="${s.cancels.length?'color:var(--bad)':''}">${s.cancels.length}</b><span class="muted" style="font-size:.8rem">${F(s.cancels.reduce((x,o)=>x+orderTotal(o),0))}</span></div>
    <div class="kpi"><small>Remises</small><b class="num" style="${s.disc?'color:var(--bad)':''}">${F(s.disc)}</b><span class="muted" style="font-size:.8rem">signées par l’employé</span></div>
  </div>
  <div class="dash" style="margin-top:14px">
    <div class="gapcard">
      <div class="row" style="position:relative;z-index:1"><b>Ce que vous devriez avoir · ce que vous avez</b>${c?`<span class="chip ${gapBad(c)?'bad':'ok'}">${gapBad(c)?'Écart':'Juste'}</span>`:'<span class="chip">Caisse pas encore clôturée</span>'}</div>
      <div class="gaprow" style="border:0;padding-bottom:0"><span></span><span style="font-size:.75rem">Attendu</span><span style="font-size:.75rem">Déclaré</span></div>
      <div>${[['cash','💵 Espèces'],['wave','🌊 Wave'],['om','🟠 Orange Money']].map(([k,l])=>{ const df = c ? c.declared[k]-c.expected[k] : 0; return `<div class="gaprow"><span>${l}${c&&Math.abs(df)>500?`<br><b style="color:${df<0?'#FF6B5B':'#FFD27A'};font-size:.85rem">${df>0?'+':''}${F(df)}</b>`:''}</span><b class="num">${F(c?c.expected[k]:(s[k] - s.exps.filter(e=>e.mode===k).reduce((x,e)=>x+e.amount,0)))}</b><b class="num" style="color:${c?(Math.abs(df)>500?(df<0?'#FF6B5B':'#FFD27A'):'#4DE0A0'):'#5D6678'}">${c?F(c.declared[k]):'—'}</b></div>`; }).join('')}</div>
      <div style="position:relative;z-index:1;margin-top:10px;font-size:.85rem;color:#AEB6C6">${c?`Clôture de ${esc(staff(c.by)?.name||'')} à ${hm(c.at)}${gapBad(c)?' · un surplus d’un côté ne compense pas un manque de l’autre : vérifiez chaque ligne':''}`:'L’écart apparaîtra quand le caissier aura clôturé (déclaration à l’aveugle).'}</div>
      ${c?`<div class="ecart ${missing(c)<0?'bad':'ok'} num">${missing(c)<0?F(missing(c))+' manquants':'Rien ne manque'}</div>`:''}
    </div>
    <div class="card"><h2 style="font-size:1.1rem">Plats les plus vendus</h2><div class="bars">${top.length?top.map(([n,q])=>`<div class="b"><span>${esc(n)}</span><i style="width:${Math.max(6, 100*q/max)}%"></i><b class="num">${q}</b></div>`).join(''):'<div class="empty">Pas encore de vente.</div>'}</div></div>
    <div class="card"><h2 style="font-size:1.1rem">Encaissé par employé</h2>${staffRows.length?staffRows.map(([id,v])=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #F0ECE4"><span class="who"><span class="av">${initials(staff(id)?.name||'?')}</span>${esc(staff(id)?.name||'?')}</span><b class="num">${F(v)}</b></div>`).join(''):'<div class="empty">Rien pour le moment.</div>'}</div>
    <div class="card"><div class="row"><h2 style="font-size:1.1rem">Dernières alertes</h2><button class="btn sm ghost" data-ptab="alerts">Tout voir</button></div><div class="alerts">${alertsHTML(S.events.filter(e=>['cancel','discount','gap','approval','alert'].includes(e.type)).slice(0,4))}</div></div>
  </div>`;
}
const ALIC = {cancel:['✕','var(--bads)','var(--bad)'], discount:['%','var(--accs)','#8A5300'], gap:['!','var(--bads)','var(--bad)'], approval:['?','var(--accs)','#8A5300'], alert:['!','var(--bads)','var(--bad)'], pay:['✓','var(--oks)','var(--ok)'], close:['✓','var(--oks)','var(--ok)'], order:['🍽','var(--blues)','var(--blue)'], login:['→','#F1EEE7','var(--ink2)']};
function alertsHTML(list){ return list.length ? list.map(e=>{ const [ic,bg,fg] = ALIC[e.type]||['•','#F1EEE7','var(--ink2)']; return `<div class="a"><span class="ic" style="background:${bg};color:${fg}">${ic}</span><div><b style="font-size:.93rem">${esc(e.text)}</b><div class="muted" style="font-size:.78rem">${hm(e.at)}</div></div></div>`; }).join('') : '<div class="empty">Aucune alerte. Tout est calme.</div>'; }
function pAlerts(){
  const pend = S.approvals.filter(a=>a.status==='attente');
  return `<div class="ph"><h1>Alertes</h1><p>Annulations, remises, écarts de caisse : chaque action porte le nom de l’employé.</p></div>
  ${pend.map(a=>`<div class="card" style="margin-bottom:12px;border:2px solid var(--acc)"><div class="row"><b>${a.kind==='annulation'?'Annulation':'Remise'} de ${F(a.amount)} · table ${a.table}</b><span class="chip acc">À valider</span></div>
    <p class="muted" style="margin:6px 0 10px">Demandée par ${esc(staff(a.by)?.name||'?')} à ${hm(a.at)} · ${esc(a.reason)}</p>
    <div class="two"><button class="btn ok" data-approve="${a.id}">Accepter</button><button class="btn bad" data-deny="${a.id}">Refuser</button></div></div>`).join('')}
  <div class="card alerts">${alertsHTML(S.events.filter(e=>e.type!=='login').slice(0,60))}</div>`;
}
function decide(id, ok){
  const a = S.approvals.find(x=>x.id===id); if(!a) return;
  a.status = ok ? 'acceptee' : 'refusee'; a.decidedAt = now();
  if(ok && a.kind==='annulation'){ const o = S.orders.find(x=>x.id===a.orderId); if(o){ o.status='annulee'; o.hist.push({t:now(), s:'Annulation validée par le patron'}); } log('cancel', `Annulation de ${F(a.amount)} (table ${a.table}) acceptée par le patron, demandée par ${staff(a.by)?.name}`); }
  else if(ok && a.kind==='remise'){ log('discount', `Remise de ${F(a.amount)} (table ${a.table}) acceptée par le patron`); PAY = {n:a.table, mode:'cash', discount:a.amount}; }
  else log('alert', `${a.kind==='annulation'?'Annulation':'Remise'} de ${F(a.amount)} refusée par le patron (${staff(a.by)?.name})`);
  save(); toast(ok ? 'Accepté' : 'Refusé');
}
function seg(key, items){ const cur = TAB[key] || items[0][0]; return `<div class="seg">${items.map(([k,l])=>`<button class="${cur===k?'on':''}" data-seg="${key}:${k}">${l}</button>`).join('')}</div>`; }
function pScreens(){
  const cur = TAB.ps || 'salle';
  const body = cur==='cuisine' ? viewKitchen() : cur==='caisse' ? viewCash() : cur==='dlv' ? viewDeliveries() : cur==='stock' ? viewStock() : viewTables();
  return `<div class="ph"><h1>Mon restaurant</h1><p>Vous voyez les mêmes écrans que vos employés, et vous pouvez tout faire, sans limite.</p></div>${seg('ps', [['salle','🍽 Salle'],['cuisine','👩🏾‍🍳 Cuisine'],['caisse','💵 Caisse'],['dlv','🛵 Livraisons'],['stock','📦 Stock']])}` + body.replace(/<div class="ph">[\s\S]*?<\/div>/, '');
}
function pMoney(){
  const cur = TAB.pm || 'report';
  const body = cur==='expenses' ? viewExpenses(true) : cur==='receipts' ? pReceipts() : cur==='stats' ? viewStats() : pReport();
  return seg('pm', [['report','📩 Rapport du soir'],['stats','📊 Statistiques'],['expenses','🧾 Dépenses'],['receipts','📄 Reçus']]) + body;
}
function pIface(title, sub, html){ return `<div class="ph"><h1>${title}</h1><p>${sub}</p></div>` + html.replace(/<div class="ph">[\s\S]*?<\/div>/, ''); }
function pLive(){
  return `<div class="ph"><h1>En direct</h1><p>Ce qui se passe dans la salle et en cuisine, en ce moment.</p></div>${viewTablesReadonly()}<div style="margin-top:18px">${viewKitchen().replace(/<div class="ph">[\s\S]*?<\/div>/, '')}</div>`;
}
function viewTablesReadonly(){ return viewTables().replace(/<div class="ph">[\s\S]*?<\/div>/, '').replace(/data-table=/g, 'data-ptable='); }
function pReceipts(){
  const bs = S.bills.slice().sort((a,b)=>b.at-a.at).slice(0,80);
  return `<div class="ph"><h1>Reçus clients</h1><p>Tous les reçus électroniques, archivés.</p></div>
  <div class="card">${bs.length?bs.map(b=>`<div class="row" style="padding:10px 0;border-bottom:1px solid #F0ECE4"><span><b>${b.no}</b> · ${b.dlv?esc(b.dlv):'Table '+b.table}<br><span class="muted" style="font-size:.8rem">${new Date(b.at).toLocaleString('fr-FR')} · ${esc(staff(b.by)?.name||'')} · ${MODES[b.mode]}${b.discount?` · <span style="color:var(--bad)">remise ${F(b.discount)}</span>`:''}</span></span><span style="display:flex;gap:8px;align-items:center"><b class="num">${F(b.total)}</b><button class="btn sm ghost" data-rimg="${b.id}" title="Reçu en image">📸</button></span></div>`).join(''):'<div class="empty">Aucun reçu pour le moment.</div>'}</div>`;
}
function reportData(){ const s = todayStats(); return s; }
function pReport(){
  const days = Array.from({length:7}, (_, i)=>{ const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()-i); return d.getTime(); });
  const day = TAB.rday || days[0], s = todayStats(day), c = s.close;
  return `<div class="ph"><h1>Rapport du soir</h1><p>Le résumé de la journée, prêt dès la clôture de caisse. Une notification vous prévient.</p></div>
  <div class="seg" style="overflow-x:auto">${days.map((t,i)=>`<button class="${day===t?'on':''}" data-rday="${t}">${i===0?'Aujourd’hui':i===1?'Hier':new Date(t).toLocaleDateString('fr-FR',{weekday:'short', day:'numeric'})}</button>`).join('')}</div>
  <div class="email"><div class="eh"><div style="font-size:.8rem;color:#AEB6C6">Rapport</div><b>${esc(S.resto.name)} · rapport du ${new Date(day).toLocaleDateString('fr-FR')}${c&&gapBad(c)?` · ⚠️ écart de caisse`:''}</b></div>
  <div class="eb">
    <p style="margin-top:0">Bonsoir, voici votre journée :</p>
    <div class="rl"><span>Ventes encaissées</span><b class="num">${F(s.sales)}</b></div>
    <div class="rl"><span>· dont espèces / Wave / Orange Money</span><b class="num">${F(s.cash)} / ${F(s.wave)} / ${F(s.om)}</b></div>
    <div class="rl"><span>Dépenses (${s.exps.length})</span><b class="num">${F(s.exp)}</b></div>
    <div class="rl"><span>Annulations</span><b class="num">${s.cancels.length} · ${F(s.cancels.reduce((x,o)=>x+orderTotal(o),0))}</b></div>
    <div class="rl"><span>Remises</span><b class="num">${F(s.disc)}</b></div>
    <div class="rl"><span>Écart de caisse</span><b class="num" style="color:${c?(gapBad(c)?'var(--bad)':'var(--ok)'):'inherit'}">${c?(gapBad(c)?['cash','wave','om'].map(k=>c.declared[k]-c.expected[k]).map((d,i)=>Math.abs(d)>500?`${['Espèces','Wave','OM'][i]} ${d>0?'+':''}${F(d)}`:'').filter(Boolean).join(' · '):'aucun'):'caisse non clôturée'}</b></div>
    <div class="rl"><span>Plat n°1</span><b>${esc(Object.entries(s.dishes).sort((a,b)=>b[1]-a[1])[0]?.[0]||'—')}</b></div>
  </div></div>
  <div class="grid" style="margin-top:14px"><button class="btn acc" data-testnotif>Tester la notification sur ce téléphone</button></div>`;
}
function openMenuItem(id){
  const m = id ? item(id) : {name:'', price:'', cat:S.cats[0]||'', desc:'', emo:''};
  openSheet(id ? 'Modifier le plat' : 'Nouveau plat', `<form id="menuForm" class="grid" data-id="${id||''}">
    <div><label for="mn">Nom du plat</label><input id="mn" name="name" required maxlength="50" value="${esc(m.name)}"></div>
    <div class="two"><div><label for="mp">Prix (F) · 0 = offert</label><input id="mp" name="price" type="number" min="0" step="100" required value="${m.price}"></div><div><label for="me">Emoji</label><input id="me" name="emo" maxlength="4" value="${esc(m.emo||'')}" placeholder="🍽️"></div></div>
    <div><label for="mc">Rubrique</label><input id="mc" name="cat" list="mcats" required maxlength="30" value="${esc(m.cat)}"><datalist id="mcats">${S.cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>
    <div><label for="md">Description (facultatif)</label><input id="md" name="desc" maxlength="80" value="${esc(m.desc||'')}"></div>
    <button class="btn acc block" type="submit">Enregistrer</button>${id?`<button class="btn ghost block" type="button" data-mdel="${id}">Supprimer ce plat</button>`:''}</form>`);
}
function pSettings(){
  return `<div class="ph"><h1>Réglages</h1></div><div class="grid">
  <div class="card"><div class="row"><span class="brandbox">${TBADGE(48)}<span><b>Logo et charte graphique</b><br><small class="muted">${S.resto.logo?'Charte prête':'Pas encore de logo'}</small></span></span><a class="btn" href="#/charte">🎨 Ouvrir</a></div></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:10px">Le restaurant</h2><form id="restoForm" class="grid">
    <div><label for="rn">Nom</label><input id="rn" name="name" value="${esc(S.resto.name)}"></div><div class="two"><div><label for="rt">Slogan (facultatif)</label><input id="rt" name="tagline" maxlength="60" value="${esc(S.resto.tagline||'')}" placeholder="Ex. Pizzas au feu de bois"></div><div><label for="rpl">Quartier</label><input id="rpl" name="place" maxlength="60" value="${esc(S.resto.place||'')}"></div></div>
    <div class="two"><div><label for="rw">Wave du restaurant</label><input id="rw" name="wave" value="${esc(S.resto.wave)}"></div><div><label for="ro">Orange Money du restaurant</label><input id="ro" name="om" value="${esc(S.resto.om)}"></div></div>
    <div><label for="rwl">🌊 Lien de paiement Wave Business (facultatif)</label><input id="rwl" name="waveLink" type="url" inputmode="url" value="${esc(S.resto.waveLink||'')}" placeholder="https://pay.wave.com/…">
      <small class="muted" style="display:block;margin-top:4px">Dans votre appli Wave Business, copiez votre lien de paiement et collez-le ici. Vos clients auront un bouton « Payer avec Wave » avec le montant déjà rempli.</small></div>
    <div class="two"><div><label for="rl">Validation patron au-delà de (F)</label><input id="rl" name="approvalLimit" type="number" min="0" step="500" value="${S.resto.approvalLimit}"></div><div><label for="re">E-mail du rapport</label><input id="re" name="email" type="email" value="${esc(S.resto.email)}"></div></div>
    <button class="btn" type="submit">Enregistrer</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">La carte</h2><p class="muted" style="margin-top:0;font-size:.88rem">Touchez « Modifier » pour changer un plat ou son prix. « Indispo » le cache du menu client.</p>
    ${S.cats.map(c=>`<div class="mcat">${esc(c)}</div>${S.menu.filter(m=>m.cat===c).map(m=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #F0ECE4"><span>${m.emo||'🍽️'} <b>${esc(m.name)}</b> <span class="muted num" style="font-size:.85rem">· ${m.price?F(m.price):'Offert'}</span></span><span style="display:flex;gap:6px"><label class="btn sm ghost" style="margin:0" title="Photo">${S.photos[m.id]?'🖼️':'📷'}<input type="file" accept="image/*" data-mphoto="${m.id}" hidden></label><button class="btn sm ${m.off?'':'ghost'}" data-moff="${m.id}">${m.off?'Indispo':'Dispo'}</button><button class="btn sm" data-medit="${m.id}">Modifier</button></span></div>`).join('')}`).join('')}
    <button class="btn acc" style="margin-top:12px" data-madd>➕ Ajouter un plat</button></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">🛍️ Commande en ligne</h2><p class="muted" style="margin-top:0;font-size:.88rem">Vos clients commandent à emporter ou en livraison depuis un lien (Instagram, WhatsApp, Google). Sans commission.</p>
    <div class="row" style="padding:6px 0"><span>Commande en ligne</span><button class="btn sm ${S.resto.online?'ok':'ghost'}" data-onl="online">${S.resto.online?'Activée':'Désactivée'}</button></div>
    <div class="row" style="padding:6px 0"><span>Livraison</span><button class="btn sm ${S.resto.delivery?'ok':'ghost'}" data-onl="delivery">${S.resto.delivery?'Activée':'Désactivée'}</button></div>
    <form id="dfeeForm" class="row" style="padding:6px 0;gap:8px"><span>Frais de livraison</span><span style="display:flex;gap:6px"><input name="dfee" type="number" min="0" step="100" value="${S.resto.dfee||0}" style="width:110px"><button class="btn sm" type="submit">OK</button></span></form>
    ${S.resto.online?`<div style="margin-top:10px;padding:12px;border-radius:14px;background:#F6F3EC;word-break:break-all;font-size:.85rem"><b>Votre lien :</b><br>${esc(shopURL())}</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Commandez chez '+S.resto.name+' en ligne, à emporter ou en livraison : '+shopURL())}">💬 Partager sur WhatsApp</a><a class="btn sm ghost" target="_blank" rel="noopener" href="${shopURL()}">Voir ma page</a></div><div class="qrs" style="margin-top:10px"><div class="qr"><div class="qrbox" data-qrurl="${esc(shopURL())}"></div><b>QR à afficher</b></div></div>`:''}</div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Tables</h2><div class="row"><span>Nombre de tables : <b class="num">${S.tables.length}</b></span><span style="display:flex;gap:6px"><button class="btn sm ghost" data-tdel>− Retirer</button><button class="btn sm" data-tadd>+ Ajouter</button></span></div></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">🔔 Notifications sur ce téléphone</h2><p class="muted" style="margin-top:0;font-size:.88rem">Alertes en direct : commandes, plats prêts, livraisons, annulations, écarts de caisse, abonnement.</p>${notifCtl()}</div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Mon code patron</h2><form id="patronPin" class="two"><input name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Nouveau code (4 chiffres)" required><button class="btn" type="submit">Changer</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Employés et codes personnels</h2><p class="muted" style="margin-top:0;font-size:.88rem">Chaque employé a son code : toutes ses actions sont signées.</p>
    ${S.staff.map(s=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #F0ECE4"><span class="who"><span class="av">${initials(s.name)}</span><span>${esc(s.name)}<br><small class="muted">${roleLabel(s.role)}</small></span></span><span class="chip num">Code ${s.role==='patron'?'••••':s.pin}</span></div>`).join('')}
    <form id="staffForm" class="grid" style="margin-top:12px"><div class="two"><input name="name" placeholder="Nom" required maxlength="40"><select name="role"><option value="serveur">Serveur</option><option value="cuisine">Cuisine</option><option value="caisse">Caisse</option><option value="livreur">Livreur</option></select></div><button class="btn ghost" type="submit">Ajouter un employé</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">QR codes des tables</h2><p class="muted" style="margin-top:0;font-size:.88rem">À imprimer une fois en autocollant et coller sur chaque table.</p><div class="qrs" id="qrs">${S.tables.map(t=>`<div class="qr"><div class="qrbox" data-qr="${t.n}"></div><b>Table ${t.n}</b></div>`).join('')}</div></div>
  </div>`;
}
const tableURL = n => location.origin + location.pathname + '?r=' + encodeURIComponent(LIVE.slug||'') + '#/table/' + n;
function drawQRs(){
  const boxes = document.querySelectorAll('[data-qr], [data-qrurl]'); if(!boxes.length) return;
  const go = () => boxes.forEach(b=>{ if(b.dataset.done) return; b.dataset.done = 1; try{ const sz = +b.dataset.size || 120; new QRCode(b, {text:b.dataset.qrurl || tableURL(b.dataset.qr), width:sz, height:sz, colorDark:'#0E1726', colorLight:'#ffffff'}); }catch(e){ b.innerHTML = `<div class="muted" style="font-size:.7rem;word-break:break-all">${esc(b.dataset.qrurl || tableURL(b.dataset.qr))}</div>`; } });
  if(window.QRCode) return go();
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = go; s.onerror = go; document.head.appendChild(s);
}

document.addEventListener('click', async e=>{
  const t = e.target.closest('button, a, img'); if(!t) return;
  const d = t.dataset; const n = view().a ? Number(view().a) : 0;
  if('close' in d) return closeSheet();
  if('madd' in d) return openMenuItem(null);
  if(d.medit) return openMenuItem(d.medit);
  if(d.moff){ const m = item(d.moff); m.off = !m.off; save(); toast(m.off ? `${m.name} : indisponible` : `${m.name} : disponible`); return; }
  if(d.mdel){ if(!confirm('Supprimer ce plat de la carte ?')) return; S.menu = S.menu.filter(m=>m.id!==d.mdel); closeSheet(); save(); return; }
  if('tadd' in d){ const n = S.tables.reduce((m,t)=>Math.max(m,t.n),0)+1; S.tables.push({n, open:false, by:null, at:null, call:false, bill:false, session:null}); save(); toast(`Table ${n} ajoutée`); return; }
  if('tdel' in d){ const last = S.tables.slice().sort((a,b)=>b.n-a.n)[0]; if(!last) return; if(last.open||last.session) return toast(`La table ${last.n} est occupée`); S.tables = S.tables.filter(t=>t!==last); save(); toast(`Table ${last.n} retirée`); return; }
  if('signout' in d) return liveSignOut();
  // client
  if(d.cat){ TAB.cat = d.cat; return render(); }
  if(d.inc){ CART[d.inc] = (CART[d.inc]||0) + 1; return render(); }
  if(d.dec){ CART[d.dec] = Math.max(0, (CART[d.dec]||0) - 1); if(!CART[d.dec]) delete CART[d.dec]; return render(); }
  if('cart' in d) return openCart(n);
  if(d.send) return sendClientOrder(Number(d.send));
  if(d.call){ return clientFlag(Number(d.call), 'call').then(()=>{ toast('Le serveur arrive 🙋'); clientRefresh(true); }).catch(err=>toast(errText(err))); }
  if(d.askbill){ return clientFlag(Number(d.askbill), 'bill').then(()=>{ toast('Addition demandée'); clientRefresh(true); }).catch(err=>toast(errText(err))); }
  // login
  if(d.pick){ PICK = d.pick; PIN = ''; return render(); }
  if(d.key !== undefined) return pressKey(d.key);
  if('logout' in d){ log('login', `${ME.name} s’est déconnecté`); setMe(null); TAB = {}; save(); return; }
  // staff
  if(d.stab){ TAB.s = d.stab; return render(); }
  if(d.table) return openTable(Number(d.table));
  if(d.ptable){ ME.role==='patron' && openTable(Number(d.ptable)); return; }
  if(d.callok){ table(d.callok).call = false; save(); return openTable(Number(d.callok)); }
  if(d.open){ const tb = table(d.open); tb.open = true; tb.session = tb.session || uid(); tb.by = ME.id; tb.at = now(); log('order', `Table ${d.open} ouverte par ${ME.name}`); save(); closeSheet(); return; }
  if(d.validate){ const o = S.orders.find(x=>x.id===d.validate); const tb = table(o.table); tb.open = true; tb.by = ME.id; tb.at = now(); o.status = 'recue'; o.hist.push({t:now(), s:'Validée par '+ME.name}); log('order', `Table ${o.table} ouverte par ${ME.name} (commande client validée)`); save(); return openTable(o.table); }
  if(d.refuse){ const o = S.orders.find(x=>x.id===d.refuse); o.status = 'refusee'; log('alert', `Commande QR refusée par ${ME.name} (table ${o.table}) : fausse commande ?`); save(); return openTable(o.table); }
  if(d.serve){ const o = S.orders.find(x=>x.id===d.serve); o.status = 'servie'; o.servedBy = ME.id; o.hist.push({t:now(), s:'Posée à table par '+ME.name}); log('order', `Table ${o.table} : servie à table par ${ME.name}`); const inSheet = !!t.closest('#sheet'); save(); return inSheet ? openTable(o.table) : undefined; }
  if(d.cancel) return cancelOrder(d.cancel);
  if(d.cancelok) return doCancel(d.cancelok);
  if(d.take){ return openTake(Number(d.take)); }
  if(d.tinc){ TAKE.note = $('#tnote')?.value||''; TAKE.items[d.tinc] = (TAKE.items[d.tinc]||0)+1; const y = $('#sheet').scrollTop; openTake(TAKE.n); $('#sheet').scrollTop = y; return; }
  if(d.tdec){ TAKE.note = $('#tnote')?.value||''; TAKE.items[d.tdec] = Math.max(0,(TAKE.items[d.tdec]||0)-1); const y = $('#sheet').scrollTop; openTake(TAKE.n); $('#sheet').scrollTop = y; return; }
  if(d.tsend){ TAKE.note = $('#tnote')?.value||''; return sendTake(Number(d.tsend)); }
  if(d.bill){ return openBill(Number(d.bill)); }
  if(d.pmode){ PAY.mode = d.pmode; PAY.discount = $('#pdisc')?.value||0; return openBill(PAY.n); }
  if(d.paid) return doPay(Number(d.paid));
  if(d.kready){ const o = S.orders.find(x=>x.id===d.kready); o.status='prete'; o.readyBy = ME.id; o.hist.push({t:now(), s:'Prête : '+ME.name}); log('order', `Table ${o.table} : plat prêt, le serveur peut le récupérer`); save(); toast('Le serveur est prévenu'); return; }
  if(d.kstart){ const o = S.orders.find(x=>x.id===d.kstart); o.status='prep'; o.hist.push({t:now(), s:'Préparation : '+ME.name}); save(); return; }
  // patron
  if(d.seg){ const [k,v] = d.seg.split(':'); TAB[k] = v; render(); return; }
  if(d.ptab){ TAB.p = d.ptab; render(); if(d.ptab==='settings') drawQRs(); window.scrollTo(0,0); return; }
  if(d.approve) return decide(d.approve, true);
  if(d.deny) return decide(d.deny, false);
  if(d.zoom){ const x = S.expenses.find(e=>e.id===d.zoom); if(x) openSheet('Reçu fournisseur', `<img src="${x.photo}" alt="Reçu" style="width:100%;border-radius:16px">`); return; }
  if('testnotif' in d){ try{ if(!('Notification' in window)) return toast('Notifications non disponibles sur ce navigateur'); const p = Notification.permission==='granted' ? 'granted' : await Notification.requestPermission(); if(p==='granted'){ const s = todayStats(); new Notification(`${S.resto.name} · rapport du soir`, {body:`Ventes ${F(s.sales)} · dépenses ${F(s.exp)}${s.close?(gapBad(s.close)?` · ⚠️ manque ${F(missing(s.close))}`:' · caisse juste'):''}`}); toast('Notification envoyée'); } else toast('Autorise les notifications pour ce site'); }catch(er){ toast('Notification impossible ici'); } return; }
});
document.addEventListener('change', async e=>{
  if(e.target.id==='ephoto'){ const f = e.target.files && e.target.files[0]; if(!f) return; PHOTO = await shrink(f); const l = $('#ephotoL'); if(l) l.textContent = PHOTO ? 'Photo ajoutée ✓' : 'Photo illisible'; }
});
document.addEventListener('submit', e=>{
  const f = e.target; e.preventDefault(); const d = Object.fromEntries(new FormData(f));
  if(f.id==='menuForm'){ const name = String(d.name||'').trim(); if(!name) return; const cat = String(d.cat||'').trim() || 'Plats';
    if(!S.cats.includes(cat)) S.cats.push(cat);
    const o = {name, price:Math.max(0, Math.round(+d.price||0)), cat, desc:String(d.desc||'').trim(), emo:String(d.emo||'').trim()||'🍽️'};
    if(f.dataset.id){ Object.assign(item(f.dataset.id), o); } else { S.menu.push(Object.assign({id:'m'+uid(), bg:'#24201A'}, o)); }
    S.cats = S.cats.filter(c=>S.menu.some(m=>m.cat===c)); closeSheet(); save(); toast('Carte mise à jour'); return; }
  if(f.id==='patronPin'){ const pin = String(d.pin||''); if(!/^\d{4}$/.test(pin)) return toast('4 chiffres'); if(S.staff.some(x=>x.pin===pin && x.role!=='patron')) return toast('Code déjà pris par un employé'); S.staff.find(x=>x.role==='patron').pin = pin; save(); toast('Code patron changé'); f.reset(); return; }
  if(f.id==='expForm'){ const amount = Math.round(+d.amount||0); if(!amount) return toast('Indiquez le montant');
    S.expenses.push({id:uid(), cat:d.cat, label:String(d.label||'').trim(), amount, mode:d.mode, by:ME.id, at:now(), photo:PHOTO});
    log(PHOTO?'order':'alert', `Dépense ${d.cat} ${F(amount)} par ${ME.name}${PHOTO?'':' · SANS photo du reçu'}`);
    if(!PHOTO) notifyPatron('Dépense sans reçu', `${d.cat} ${F(amount)} · ${ME.name}`);
    PHOTO = null; save(); toast('Dépense enregistrée'); return; }
  if(f.id==='closeForm'){ if(!confirm('Vous confirmez ces montants ? Ils ne pourront plus être modifiés.')) return; return doClose(d); }
  if(f.id==='restoForm'){ const wl = String(d.waveLink||'').trim(); if(wl && !/^https:\/\/pay\.wave\.com\//.test(wl)) return toast('Le lien Wave doit commencer par https://pay.wave.com/'); Object.assign(S.resto, {name:String(d.name||'').trim()||S.resto.name, tagline:String(d.tagline||'').trim(), place:String(d.place||'').trim(), wave:d.wave, om:d.om, waveLink:String(d.waveLink||'').trim(), approvalLimit:Math.max(0, +d.approvalLimit||0), email:d.email}); save(); toast('Réglages enregistrés'); return; }
  if(f.id==='staffForm'){ const name = String(d.name||'').trim(); if(!name) return; let pin; do{ pin = String(Math.floor(1000+Math.random()*9000)); }while(S.staff.some(s=>s.pin===pin));
    S.staff.push({id:uid(), name, role:d.role, pin}); save(); toast(`${name} ajouté · code ${pin}`); return; }
});




/* =====================================================================
   CHARTE GRAPHIQUE AUTOMATIQUE (à partir du logo)
   ===================================================================== */
const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h||''); if(!m) return null; const n = parseInt(m[1],16); return [n>>16&255, n>>8&255, n&255]; };
const rgbHex = (r,g,b) => '#' + [r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('');
function rgbHsl(r,g,b){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b); let h=0, s=0; const l=(mx+mn)/2;
  if(mx!==mn){ const d=mx-mn; s = l>.5 ? d/(2-mx-mn) : d/(mx+mn); h = mx===r ? (g-b)/d+(g<b?6:0) : mx===g ? (b-r)/d+2 : (r-g)/d+4; h/=6; } return [h*360, s, l]; }
function hslHex(h,s,l){ h/=360; const f = n => { const k=(n+h*12)%12, a=s*Math.min(l,1-l); return l - a*Math.max(-1, Math.min(k-3, 9-k, 1)); }; return rgbHex(f(0)*255, f(8)*255, f(4)*255); }
const lum = ([r,g,b]) => { const c = v => { v/=255; return v<=.03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*c(r)+.7152*c(g)+.0722*c(b); };
let THEME_KEY = '';
var CHARTE_FREE = false;
function renderCharte(root){
  const r = S.resto, has = !!r.logo, cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim();
  const sw = (c, l) => `<div style="text-align:center"><span class="sw" style="display:block;width:58px;height:58px;border-radius:16px;background:${c};border:1px solid rgba(255,255,255,.2)"></span><small class="muted" style="font-size:.72rem">${l}</small></div>`;
  root.innerHTML = `<div class="hub"><div class="wrap" style="max-width:640px">
    <div class="row"><span class="tlogo">${xoolLogo(true)}</span><a class="btn sm soft" href="#/">${CHARTE_FREE && !has ? 'Plus tard' : 'Terminé'}</a></div>
    <h1 style="margin-top:18px">${has ? 'Votre charte graphique' : 'Insérez le logo de votre restaurant'}</h1>
    <p class="lead">${has ? 'Xool a créé vos couleurs à partir de votre logo. Elles s’appliquent au menu client et à toute l’appli.' : 'Une photo nette du logo suffit. Xool en tire vos couleurs et prépare votre menu à votre image.'}</p>
    <label for="logoIn" class="drop" style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:26px;border:2px dashed var(--brand-b);border-radius:22px;cursor:pointer;margin:16px 0;background:rgba(255,255,255,.03)">
      ${has ? `<img class="rlogo" src="${r.logo}" width="110" height="110" alt="Logo">` : '<span style="font-size:2.6rem">📷</span>'}
      <b style="color:var(--brand-l)">${has ? 'Changer le logo' : 'Choisir le logo'}</b><small style="color:#AEB6C6">Photo ou image (JPG, PNG)</small></label>
    <input id="logoIn" type="file" accept="image/*" hidden>
    ${has ? `
    <h2 style="font-size:1.1rem;margin:20px 0 10px;color:#fff">Vos couleurs</h2>
    <div style="display:flex;gap:14px;flex-wrap:wrap">${sw(v('--brand'),'Principale')}${sw(v('--brand-l'),'Claire')}${sw(v('--brand-d'),'Foncée')}${r.c2?sw(r.c2,'Secondaire'):''}${sw(v('--bgc'),'Fond')}</div>
    <label style="display:flex;align-items:center;gap:10px;margin-top:14px;color:#AEB6C6">Pas la bonne couleur ? Choisissez-la : <input type="color" id="c1In" value="${r.c1||'#D6A84E'}" style="width:54px;height:40px;padding:2px"></label>
    ${r.c2?`<button class="btn sm soft" style="margin-top:10px" data-swapc>Utiliser plutôt la couleur secondaire</button>`:''}
    <h2 style="font-size:1.1rem;margin:24px 0 10px;color:#fff">Aperçu du menu client</h2>
    <div style="background:var(--bgc);border:1px solid var(--brand-b);border-radius:22px;padding:22px;text-align:center">
      ${TBADGE(70)}<div class="tname" style="font-size:1.7rem;margin-top:8px">${esc((r.name||'').toUpperCase())}</div>${r.tagline?`<div class="ttag">${esc(r.tagline)}</div>`:''}<div class="tline" style="margin:12px auto"></div>
      <div style="display:flex;gap:8px;justify-content:center;margin:10px 0"><span class="chip" style="background:var(--brand);color:var(--brand-ink)">Plats</span><span class="chip" style="background:var(--bgc2);color:#CFC6B5">Boissons</span></div>
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bgc2);border-radius:16px;padding:12px 14px;margin-top:8px;text-align:left"><span><b style="color:#F3EBDC">Plat du jour</b><br><b style="color:var(--brand-l)" class="num">3 500 F</b></span><span class="add" style="padding:9px 14px;border-radius:12px;font-weight:800;background:var(--brand)">Ajouter</span></div>
    </div>
    <a class="btn acc block" style="margin-top:18px" href="#/">✓ Valider ma charte</a>` : ''}
  </div></div>`;
}
function applyTheme(){
  const c1 = S.resto.c1 || '#D6A84E'; if(THEME_KEY===c1) return; THEME_KEY = c1;
  const rgb = hexRgb(c1) || [214,168,78]; let [h, sat, l] = rgbHsl(...rgb);
  // la couleur doit rester lisible sur fond sombre
  const L = Math.min(.72, Math.max(.5, l)), S2 = Math.max(.45, sat);
  const brand = hslHex(h, S2, L), b = hexRgb(brand);
  const st = document.documentElement.style;
  st.setProperty('--brand', brand); st.setProperty('--brand-l', hslHex(h, S2, Math.min(.84, L+.14))); st.setProperty('--brand-d', hslHex(h, S2, Math.max(.3, L-.16)));
  st.setProperty('--brand-ink', lum(b) > .35 ? '#0B0B0B' : '#FFFFFF');
  st.setProperty('--brand-s', `rgba(${b.join(',')},.14)`); st.setProperty('--brand-b', `rgba(${b.join(',')},.38)`);
  st.setProperty('--bgc', hslHex(h, .22, .05)); st.setProperty('--bgc2', hslHex(h, .18, .09));
}
function readImage(file){ return new Promise((ok, ko)=>{ const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = r.result; }; r.onerror = ko; r.readAsDataURL(file); }); }
async function logoBrand(file){
  const im = await readImage(file);
  const c = document.createElement('canvas'), N = 256, k = Math.min(1, N/Math.max(im.width, im.height));
  c.width = Math.round(im.width*k); c.height = Math.round(im.height*k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(im, 0, 0, c.width, c.height);
  const logo = c.toDataURL('image/jpeg', .86);
  // couleur principale : la teinte la plus présente parmi les pixels colorés
  const px = g.getImageData(0,0,c.width,c.height).data, bins = new Array(36).fill(0), acc = Array.from({length:36}, ()=>[0,0,0,0]);
  for(let i=0; i<px.length; i+=16){ const r=px[i], gg=px[i+1], bb=px[i+2]; const [h, sat, l] = rgbHsl(r,gg,bb); if(sat < .28 || l < .12 || l > .9) continue;
    const w = sat * (1 - Math.abs(l-.5)); const bi = Math.floor(h/10)%36; bins[bi] += w; const a = acc[bi]; a[0]+=r*w; a[1]+=gg*w; a[2]+=bb*w; a[3]+=w; }
  let best = -1, bi = 0; bins.forEach((v,i)=>{ const t = v + .5*(bins[(i+35)%36] + bins[(i+1)%36]); if(t > best){ best = t; bi = i; } });
  const a = acc[bi]; const c1 = best > 0 && a[3] > 0 ? rgbHex(a[0]/a[3], a[1]/a[3], a[2]/a[3]) : '#D6A84E';
  let c2 = '', best2 = -1, b2 = 0; bins.forEach((v,i)=>{ const dist = Math.min(Math.abs(i-bi), 36-Math.abs(i-bi)); if(dist >= 5 && v > best2){ best2 = v; b2 = i; } });
  if(best2 > best*0.12 && acc[b2][3] > 0){ const q = acc[b2]; c2 = rgbHex(q[0]/q[3], q[1]/q[3], q[2]/q[3]); }
  return {logo, c1, c2};
}
document.addEventListener('change', async e=>{
  if(e.target.id==='logoIn'){ const f = e.target.files[0]; if(!f) return; toast('Xool prépare votre charte…'); try{ Object.assign(S.resto, await logoBrand(f)); THEME_KEY=''; save(); toast('Votre charte est prête 🎨'); }catch(err){ toast('Image illisible'); } }
  if(e.target.id==='c1In'){ S.resto.c1 = e.target.value; save(); toast('Couleur enregistrée'); }
});

/* =====================================================================
   LIVRAISONS ET ESPACE LIVREUR
   ===================================================================== */
const oLabel = o => o.dlv ? `${o.dlv.mode==='emporter'?'🛍️':'🛵'} ${esc(o.dlv.name||'Livraison')}` : `Table ${o.table}`;
const DSTATE = {cuisine:['En cuisine','blue'], route:['En route','acc'], livree:['Livrée','ok']};
function dlvState(o){ if(o.dlv.state==='livree') return 'livree'; if(o.dlv.state==='route') return 'route'; return o.status==='prete' ? 'pret' : 'cuisine'; }
function viewDeliveries(){
  const r = ME.role, isD = r==='livreur';
  const list = S.orders.filter(o=>o.dlv && !['annulee','refusee'].includes(o.status) && (!isD || (o.dlv.mode!=='emporter' && o.status!=='attente' && (o.dlv.driver===ME.id || !o.dlv.driver))) && (o.dlv.state!=='livree' || now()-o.at < 12*3600e3)).sort((a,b)=>b.at-a.at);
  const card = o => { const st = dlvState(o), tot = orderTotal(o) + (o.dlv.fee||0), drv = staff(o.dlv.driver);
    const pick = o.dlv.mode==='emporter';
    const lab = o.status==='attente' ? ['🛍️ En ligne : à accepter','acc'] : st==='pret' ? [pick?'Prête : le client vient':'Prête : à récupérer','ok'] : st==='livree' && pick ? ['Remise','ok'] : DSTATE[st];
    const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.dlv.addr||'')}`;
    const wa = o.dlv.phone ? `https://wa.me/221${String(o.dlv.phone).replace(/\D/g,'').replace(/^221/,'')}?text=${encodeURIComponent(`Bonjour ${o.dlv.name||''}, c’est ${S.resto.name}. Votre commande est en route 🛵`)}` : '';
    return `<div class="card" style="margin-bottom:10px"><div class="row"><b>${pick?'🛍️ À emporter · ':o.online?'🛵 En ligne · ':''}${esc(o.dlv.name||'Client')}</b><span class="chip ${lab[1]}">${lab[0]}</span></div>
      <div class="muted" style="font-size:.88rem;margin:6px 0">📍 ${esc(o.dlv.addr||'—')}<br>📞 ${esc(o.dlv.phone||'—')} · ${drv?'🛵 '+esc(drv.name):'Pas encore de livreur'}</div>
      <div style="font-size:.9rem">${o.items.map(i=>`${i.qty}× ${esc(i.name)}`).join(', ')}${o.dlv.fee?` · livraison ${F(o.dlv.fee)}`:''}</div>
      <div class="row" style="margin-top:8px"><b class="num">À encaisser : ${F(tot)}</b><span class="muted num" style="font-size:.8rem">${hm(o.at)}</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        ${o.dlv.addr?`<a class="btn sm ghost" href="${maps}" target="_blank" rel="noopener">🗺️ Itinéraire</a>`:''}${o.dlv.phone?`<a class="btn sm ghost" href="tel:${esc(o.dlv.phone)}">📞 Appeler</a>`:''}
        ${o.status==='attente' && !isD ? `<button class="btn sm ok" data-oacc="${o.id}">✓ Accepter (envoyer en cuisine)</button><button class="btn sm ghost" data-oref="${o.id}">✕ Refuser</button>`:''}
        ${pick && st==='pret' && !isD ? `<button class="btn sm ok" data-ddone="${o.id}">✓ Remise au client et payée</button>`:''}
        ${!pick && isD && !o.dlv.driver ? `<button class="btn sm" data-dtake="${o.id}">✋ Je la prends</button>`:''}
        ${!pick && st==='pret' && (isD || r==='patron') ? `<button class="btn sm acc" data-dgo="${o.id}">📦 Récupérée, je pars</button>`:''}
        ${st==='route' && wa ? `<a class="btn sm ghost" href="${wa}" target="_blank" rel="noopener">💬 Prévenir le client</a>`:''}
        ${st==='route' && (isD || r==='patron') ? `<button class="btn sm ok" data-ddone="${o.id}">✓ Livrée et payée</button>`:''}
      </div></div>`; };
  return `<div class="ph"><h1>${isD?'Mes livraisons':'Livraisons'}</h1><p>${isD?'Récupérez la commande quand la cuisine l’a prête, livrez, encaissez.':'Commandes par téléphone ou WhatsApp : elles partent en cuisine, puis au livreur.'}</p></div>
    ${!isD?`<button class="btn acc block" data-dnew style="margin-bottom:14px">🛵 Nouvelle livraison</button>`:''}
    ${list.length ? list.map(card).join('') : '<div class="card empty">Aucune livraison pour le moment.</div>'}`;
}
let DCART = {};
function openDelivery(){
  const drivers = S.staff.filter(x=>x.role==='livreur');
  const qty = id => DCART[id]||0, tot = Object.entries(DCART).reduce((s,[id,q])=>s+q*(item(id)?.price||0),0);
  openSheet('Nouvelle livraison', `<form id="dlvForm" class="grid">
    <div class="two"><div><label for="dn">Nom du client</label><input id="dn" name="name" required maxlength="40"></div><div><label for="dp">Téléphone</label><input id="dp" name="phone" inputmode="tel" required maxlength="20"></div></div>
    <div><label for="da">Adresse / repère</label><input id="da" name="addr" required maxlength="120" placeholder="Ex. Ouest Foire, près de la pharmacie"></div>
    <div class="two"><div><label for="df">Frais de livraison (F)</label><input id="df" name="fee" type="number" min="0" step="100" value="1000"></div><div><label for="dd">Livreur</label><select id="dd" name="driver"><option value="">Le premier disponible</option>${drivers.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div></div>
    <div><label>Plats</label>${S.menu.filter(m=>!m.off).map(m=>`<div class="row" style="padding:6px 0;border-bottom:1px solid #F0ECE4"><span>${m.emo||''} ${esc(m.name)} <span class="muted num">${F(m.price)}</span></span><span class="qty"><button type="button" data-ddec="${m.id}">−</button><b class="num">${qty(m.id)}</b><button type="button" data-dinc="${m.id}">+</button></span></div>`).join('') || '<p class="muted">Ajoutez d’abord des plats à la carte.</p>'}</div>
    <div class="tot"><span>Total plats</span><span class="num">${F(tot)}</span></div>
    <button class="btn acc block" type="submit">Envoyer en cuisine</button></form>`);
}
function keepDlvForm(fn){ const f = document.getElementById('dlvForm'); const vals = f ? Object.fromEntries(new FormData(f)) : {}; fn(); openDelivery(); const g = document.getElementById('dlvForm'); if(g) Object.entries(vals).forEach(([k,v])=>{ if(g.elements[k]) g.elements[k].value = v; }); }
document.addEventListener('click', e=>{
  const t = e.target.closest('button'); if(!t) return; const d = t.dataset;
  if('swapc' in d){ const a = S.resto.c1; S.resto.c1 = S.resto.c2; S.resto.c2 = a; save(); return; }
  if('dnew' in d){ DCART = {}; return openDelivery(); }
  if(d.dinc) return keepDlvForm(()=>{ DCART[d.dinc] = (DCART[d.dinc]||0)+1; });
  if(d.ddec) return keepDlvForm(()=>{ DCART[d.ddec] = Math.max(0,(DCART[d.ddec]||0)-1); });
  if(d.oacc){ const o = S.orders.find(x=>x.id===d.oacc); o.status = 'recue'; o.hist.push({t:now(), s:'Acceptée par '+ME.name}); log('order', `Commande en ligne de ${o.dlv.name} acceptée par ${ME.name}`); save(); toast('Envoyée en cuisine'); return; }
  if(d.oref){ if(!confirm('Refuser cette commande en ligne ?')) return; const o = S.orders.find(x=>x.id===d.oref); o.status = 'refusee'; log('alert', `Commande en ligne de ${o.dlv.name} refusée par ${ME.name}`); save(); return; }
  if(d.dtake){ const o = S.orders.find(x=>x.id===d.dtake); o.dlv.driver = ME.id; log('order', `${ME.name} prend la livraison de ${o.dlv.name}`); save(); return; }
  if(d.dgo){ const o = S.orders.find(x=>x.id===d.dgo); o.dlv.state = 'route'; if(!o.dlv.driver) o.dlv.driver = ME.id; o.status = 'servie'; o.hist.push({t:now(), s:'Récupérée par '+ME.name}); log('order', `Livraison ${o.dlv.name} : partie avec ${ME.name}`); save(); return; }
  if(d.ddone){ const o = S.orders.find(x=>x.id===d.ddone); const tot = orderTotal(o) + (o.dlv.fee||0);
    openSheet(o.dlv.mode==='emporter'?'Remise et payée':'Livrée et payée', `<p style="margin-top:0">${esc(o.dlv.name)} · <b class="num">${F(tot)}</b></p><p class="muted" style="font-size:.88rem">Comment le client a-t-il payé ? (Wave et Orange Money : numéros du restaurant uniquement)</p>
      <div class="grid">${Object.entries(MODES).map(([k,l])=>`<button class="btn block" data-dpay="${o.id}|${k}">${l}</button>`).join('')}</div>`); return; }
  if(d.dpay){ const [id, mode] = d.dpay.split('|'); const o = S.orders.find(x=>x.id===id); if(!o || o.dlv.state==='livree') return closeSheet();
    const lines = mergeLines([o]); if(o.dlv.fee) lines.push({name:'Livraison', price:o.dlv.fee, qty:1});
    const sub = lines.reduce((s,l)=>s+l.qty*l.price,0);
    const nb = {id:uid(), no:'R'+String(S.bills.length+1).padStart(4,'0'), table:0, dlv:o.dlv.name, session:'dlv-'+o.id, lines, sub, discount:0, total:sub, mode, by:ME.id, at:now()}; S.bills.push(nb);
    stockSale(lines); o.dlv.state = 'livree'; o.dlv.paid = mode; o.dlv.paidAt = nb.at; o.dlv.no = nb.no; o.hist.push({t:now(), s:(o.dlv.mode==='emporter'?'Remise et payée (':'Livrée et payée (')+MODES[mode]+') : '+ME.name});
    log('pay', `${o.dlv.mode==='emporter'?'À emporter':'Livraison'} ${o.dlv.name} payée ${F(sub)} en ${MODES[mode]} à ${ME.name}`); closeSheet(); save(); toast('Encaissé ✓');
    openSheet(`Encaissé ✓ · ${F(sub)}`, `<p style="margin-top:0">Le client voit son reçu sur sa page de suivi de commande.</p><button class="btn acc block" data-rimg="${nb.id}">📸 Reçu en image (à envoyer au client)</button><button class="btn ghost block" style="margin-top:8px" data-close>Terminer</button>`); return; }
});
document.addEventListener('submit', e=>{
  if(e.target.id!=='dlvForm') return; e.preventDefault(); e.stopImmediatePropagation();
  const d = Object.fromEntries(new FormData(e.target));
  const items = Object.entries(DCART).filter(([,q])=>q>0).map(([id,q])=>{ const m = item(id); return {id, name:m.name, price:m.price, qty:q}; });
  if(!items.length) return toast('Ajoutez au moins un plat');
  const o = {id:uid(), no:S.orders.length+1, table:0, session:null, items, note:'', by:ME.id, status:'recue', at:now(), hist:[{t:now(), s:'Livraison créée par '+ME.name}],
    dlv:{name:String(d.name).trim(), phone:String(d.phone).trim(), addr:String(d.addr).trim(), fee:Math.max(0, Math.round(+d.fee||0)), driver:d.driver||null, state:'cuisine'}};
  S.orders.push(o); log('order', `Livraison pour ${o.dlv.name} (${F(orderTotal(o)+o.dlv.fee)}) créée par ${ME.name}`);
  DCART = {}; closeSheet(); save(); toast('Livraison envoyée en cuisine 🛵');
}, true);


/* =====================================================================
   ABONNEMENT, PARRAINAGE, BLOCAGE À L'ÉCHÉANCE
   ===================================================================== */
const ddate = t => new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric'});
function abo(){
  const r = LIVE.resto || {};
  if(!r.payee_jusqu_au) return {state:'attente', r};
  const until = new Date(r.payee_jusqu_au).getTime(), left = until - Date.now();
  return {state: left > 0 ? 'ok' : 'bloque', until, days: Math.ceil(left/864e5), r};
}
function aboDue(){ const a = abo(), r = a.r; return a.state==='attente' && !r.installation_payee ? (r.prix_installation||0) + (r.prix||0) : (r.prix||0); }
function aboLine(){ const a = abo(); return a.state==='attente' ? 'En attente d’activation' : a.state==='bloque' ? '⛔ Bloqué : paiement en retard' : `Payé jusqu’au ${ddate(a.until)}`; }
function aboBanner(){
  const a = abo();
  if(a.state==='attente') return `<a href="#/abonnement" class="card" style="display:block;margin:12px 0;background:var(--brand-s);border:1px solid var(--brand-b);color:inherit;text-decoration:none"><b>⏳ Restaurant en attente d’activation</b><br><small>Vous pouvez préparer la carte, les employés et le logo. Le service démarre dès que votre paiement est confirmé. Touchez ici pour payer.</small></a>`;
  if(a.state==='bloque') return `<a href="#/abonnement" class="card" style="display:block;margin:12px 0;background:var(--bads);border:1px solid var(--bad);color:var(--bad);text-decoration:none"><b>⛔ Accès bloqué : abonnement expiré le ${ddate(a.until)} à minuit</b><br><small>Payez pour tout réactiver. Vos données sont gardées.</small></a>`;
  if(a.days <= 5) return `<a href="#/abonnement" class="card" style="display:block;margin:12px 0;background:var(--accs);border:1px solid var(--brand-b);color:inherit;text-decoration:none"><b>🔔 Prochain paiement : ${ddate(a.until)} à minuit (dans ${a.days} jour${a.days>1?'s':''})</b><br><small>Sans paiement, l’appli se bloque automatiquement. Touchez ici pour payer.</small></a>`;
  return '';
}
function aboReminder(){
  const a = abo(); if(a.state!=='ok' || a.days > 3) return;
  const k = 'xool-rappel-' + new Date().toDateString(); try{ if(localStorage.getItem(k)) return; localStorage.setItem(k, '1'); }catch(e){}
  pushNotif('Xool · abonnement', `Prochain paiement le ${ddate(a.until)} à minuit. Sans paiement, l’appli se bloque.`);
  toast(`🔔 Abonnement : paiement avant le ${ddate(a.until)}`);
}
// blocage automatique à minuit, même si l'appli reste ouverte
setInterval(()=>{ if(LIVE.ready && !LIVE.admin && LIVE.resto){ const st = abo().state; if(st !== aboBlock._last){ aboBlock._last = st; render(); } } }, 30000);
function aboBlock(){}
function restoSubscribe(){
  sb.channel('resto-'+LIVE.resto.id).on('postgres_changes', {event:'UPDATE', schema:'public', table:'restos', filter:'id=eq.'+LIVE.resto.id}, p=>{
    const before = abo().state; Object.assign(LIVE.resto, p.new); const after = abo().state;
    if(before!==after && after==='ok') toast('✅ Paiement confirmé : Xool est activé !'); render();
  }).subscribe();
}
async function refreshResto(){ try{ const {data} = await sb.rpc('xool_my_resto'); const r = Array.isArray(data) ? data[0] : data; if(r){ LIVE.resto = r; render(); } }catch(e){} }
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && LIVE.ready && LIVE.resto) refreshResto(); });
let PAYS = [];
async function loadPays(){ try{ const {data} = await sb.from('xool_paiements').select('*').eq('resto_id', LIVE.resto.id).order('created_at', {ascending:false}).limit(20); PAYS = data||[]; if(view().v==='abonnement') render(); }catch(e){} }
function renderAbo(root){
  const pf = document.getElementById('payForm'); const keep = pf ? Object.fromEntries(new FormData(pf)) : null;
  renderAbo2(root);
  const nf = document.getElementById('payForm'); if(keep && nf) Object.entries(keep).forEach(([k,v])=>{ if(nf.elements[k]) nf.elements[k].value = v; });
}
function renderAbo2(root){
  const a = abo(), r = a.r, due = aboDue(), pend = PAYS.filter(p=>p.statut==='declare');
  if(!renderAbo._loaded){ renderAbo._loaded = true; loadPays(); }
  const share = `https://wa.me/?text=${encodeURIComponent(`Je gère mon restaurant avec Xool : menu QR, cuisine, caisse et contrôle depuis mon téléphone. À l’inscription, entre mon code parrain : ${r.code_parrain} ${location.origin+location.pathname}`)}`;
  root.innerHTML = `<div class="bar"><div class="wrap"><div class="who">${logoHTML()}</div><a class="btn sm soft" href="#/">Retour</a></div></div><div class="wrap"><div class="page">
    <div class="ph"><h1>Mon abonnement</h1></div>
    <div class="card"><div class="row"><b>Xool ${r.plan==='pro'?'Pro':'Essentiel'}</b>${r.fondateur?'<span class="chip acc">🏅 Prix fondateur à vie</span>':''}</div>
      <div style="font-size:1.6rem;font-weight:800;margin:8px 0" class="num">${F(r.prix)} <small class="muted" style="font-size:.9rem">/ mois</small></div>
      <div class="chip ${a.state==='ok'?'ok':a.state==='bloque'?'bad':'acc'}">${aboLine()}</div>
      ${a.state==='ok'?`<p class="muted" style="font-size:.88rem;margin-bottom:0">Prochain paiement : <b>${ddate(a.until)} à minuit</b>. Sans paiement à cette date, l’appli se bloque automatiquement.</p>`:''}
      ${r.mois_offerts?`<p style="margin-bottom:0">🎁 ${r.mois_offerts} mois offert${r.mois_offerts>1?'s':''} grâce à vos parrainages, ajouté${r.mois_offerts>1?'s':''} à votre prochaine activation.</p>`:''}</div>
    <div class="card" style="margin-top:12px"><h2 style="font-size:1.1rem;margin:0 0 8px">Payer</h2>
      <p style="margin:0 0 8px">${a.state==='attente' && !r.installation_payee ? `Installation <b class="num">${F(r.prix_installation)}</b> + 1<sup>er</sup> mois <b class="num">${F(r.prix)}</b> = <b class="num">${F(due)}</b>` : `1 mois : <b class="num">${F(r.prix)}</b> · 6 mois : <b class="num">${F(r.prix*5)}</b> (1 offert) · 12 mois : <b class="num">${F(r.prix*10)}</b> (2 offerts)`}</p>
      <div class="grid" style="font-size:.95rem">${OWNER.wave?`<div>📱 <b>Wave</b> : ${esc(OWNER.wave)}</div>`:''}${OWNER.om?`<div>🟠 <b>Orange Money</b> : ${esc(OWNER.om)}</div>`:''}</div>
      <p class="muted" style="font-size:.85rem">Après votre paiement, déclarez-le ci-dessous. ${esc(OWNER.name)} vérifie la réception et active votre restaurant.</p>
      ${pend.length?`<div class="chip acc" style="display:block;margin-bottom:10px">⏳ ${pend.length} paiement${pend.length>1?'s':''} déclaré${pend.length>1?'s':''}, en attente de confirmation</div>`:''}
      <form id="payForm" class="grid"><div class="two"><div><label for="pm">Montant payé (F)</label><input id="pm" name="amount" type="number" min="0" step="100" required value="${due}"></div>
        <div><label for="pmo">Moyen</label><select id="pmo" name="moyen"><option value="wave">Wave</option><option value="om">Orange Money</option><option value="especes">Espèces</option></select></div></div>
        <div><label for="pr">Référence de la transaction (ou votre numéro)</label><input id="pr" name="ref" maxlength="60" required></div>
        <button class="btn acc block" type="submit">J’ai payé : prévenir ${esc(OWNER.name)}</button></form></div>
    <div class="card" style="margin-top:12px"><h2 style="font-size:1.1rem;margin:0 0 6px">Parrainez un restaurant 🎁</h2>
      <p class="muted" style="margin-top:0;font-size:.9rem">Recommandez Xool à un autre restaurant. Il entre votre code à son inscription : <b>vous gagnez 1 mois offert</b> dès son premier paiement.</p>
      <div class="row"><b style="font-size:1.6rem;letter-spacing:.15em" class="num">${esc(r.code_parrain||'')}</b><a class="btn sm" href="${share}" target="_blank" rel="noopener">💬 Partager</a></div></div>
    ${PAYS.length?`<div class="card" style="margin-top:12px"><h2 style="font-size:1.1rem;margin:0 0 6px">Mes paiements</h2>${PAYS.map(p=>`<div class="rl"><span>${new Date(p.created_at).toLocaleDateString('fr-FR')} · ${({wave:'Wave',om:'Orange Money',especes:'Espèces'})[p.moyen]||p.moyen}</span><b class="num">${p.montant?F(p.montant):''} <span class="chip ${p.statut==='confirme'?'ok':p.statut==='refuse'?'bad':'acc'}">${({declare:'En attente',confirme:'Confirmé',refuse:'Refusé'})[p.statut]}</span></b></div>`).join('')}</div>`:''}
  </div></div>`;
}
document.addEventListener('submit', async e=>{
  if(e.target.id!=='payForm') return; e.preventDefault(); e.stopImmediatePropagation();
  const d = Object.fromEntries(new FormData(e.target)); const b = e.target.querySelector('button'); b.disabled = true;
  try{
    const {error} = await sb.rpc('xool_declarer_paiement', {p_montant:Math.round(+d.amount||0), p_moyen:d.moyen, p_reference:String(d.ref||'').trim()}); if(error) throw error;
    toast('Paiement déclaré ✓'); await loadPays();
    if(OWNER.wa) window.open(`https://wa.me/${OWNER.wa}?text=${encodeURIComponent(`💰 Paiement Xool\nRestaurant : ${LIVE.resto.name} (${LIVE.resto.slug})\nMontant : ${F(+d.amount||0)} par ${({wave:'Wave',om:'Orange Money',especes:'Espèces'})[d.moyen]}\nRéférence : ${d.ref}\nMerci d’activer mon abonnement.`)}`, '_blank');
  }catch(err){ toast(errText(err)); b.disabled = false; }
}, true);

/* =====================================================================
   ESPACE PROPRIÉTAIRE DE XOOL (EL THIAM)
   ===================================================================== */
let ADM = {restos:[], paiements:[], tarifs:{}}, ADM_TAB = 'todo';
async function adminLoad(){ try{ const {data, error} = await sb.rpc('xool_admin_liste'); if(error) throw error; ADM = data; render(); }catch(e){ toast(errText(e)); } }
function ding(){ try{ const c = new (window.AudioContext||window.webkitAudioContext)(); const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .15; o.start(); setTimeout(()=>{ o.frequency.value = 1320; }, 150); setTimeout(()=>{ o.stop(); c.close(); }, 350); }catch(e){} }
function adminNotify(title, body){ toast(title); pushNotif(title, body); }
function adminSubscribe(){
  sb.channel('xool-admin').on('postgres_changes', {event:'INSERT', schema:'public', table:'xool_paiements'}, p=>{ if(p.new.statut==='declare'){ const r = (ADM.restos||[]).find(x=>x.id===p.new.resto_id); adminNotify('💰 Paiement à confirmer', `${r?r.name:'Un restaurant'} · ${F(p.new.montant)}`); } adminLoad(); })
    .on('postgres_changes', {event:'INSERT', schema:'public', table:'restos'}, p=>{ adminNotify('🆕 Nouveau restaurant inscrit', p.new.name); adminLoad(); })
    .subscribe();
  setInterval(()=>{ if(!document.hidden) adminLoad(); }, 60000);
  if('Notification' in window && Notification.permission==='default') try{ Notification.requestPermission(); }catch(e){}
}
function aState(r){ if(!r.payee_jusqu_au) return ['En attente','acc']; const t = new Date(r.payee_jusqu_au).getTime(); if(t <= Date.now()) return ['Bloqué','bad']; const dl = Math.ceil((t-Date.now())/864e5); return [dl<=5?`Échéance dans ${dl} j`:'Actif', dl<=5?'acc':'ok']; }
function renderAdmin(root){
  const R = ADM.restos||[], P = ADM.paiements||[], T = ADM.tarifs||{}, pend = P.filter(p=>p.statut==='declare');
  const actifs = R.filter(r=>r.payee_jusqu_au && new Date(r.payee_jusqu_au) > new Date());
  const m0 = new Date(); m0.setDate(1); m0.setHours(0,0,0,0);
  const mois = P.filter(p=>p.statut==='confirme' && new Date(p.confirme_le) >= m0).reduce((s,p)=>s+(p.montant||0),0);
  const mrr = actifs.reduce((s,r)=>s+(r.prix||0),0);
  const confBtns = (r, pid) => `${!r.installation_payee?`<button class="btn sm ok" data-aconf="${r.id}|${pid||''}|1|1">✓ Installation + 1 mois</button>`:''}
    <button class="btn sm ok" data-aconf="${r.id}|${pid||''}|1|0">✓ 1 mois</button><button class="btn sm" data-aconf="${r.id}|${pid||''}|6|0">✓ 6 mois</button><button class="btn sm" data-aconf="${r.id}|${pid||''}|12|0">✓ 12 mois</button>`;
  const body = ADM_TAB==='todo' ? `
    <div class="kpis" style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">
      <div class="kpi"><small>Restaurants actifs</small><b class="num">${actifs.length}</b><span class="muted" style="font-size:.8rem">sur ${R.length} inscrits</span></div>
      <div class="kpi"><small>Encaissé ce mois</small><b class="num">${F(mois)}</b></div>
      <div class="kpi"><small>Revenu mensuel</small><b class="num">${F(mrr)}</b></div>
      <div class="kpi"><small>Fondateurs</small><b class="num">${R.filter(r=>r.fondateur).length} / ${T.fondateurs||10}</b></div></div>
    <h2 style="font-size:1.15rem;margin:20px 2px 10px">💰 Paiements à confirmer ${pend.length?`<span class="chip acc">${pend.length}</span>`:''}</h2>
    ${pend.length ? pend.map(p=>{ const r = R.find(x=>x.id===p.resto_id)||{}; return `<div class="card" style="margin-bottom:10px"><div class="row"><b>${esc(p.resto||'')}</b><b class="num">${F(p.montant)}</b></div>
      <div class="muted" style="font-size:.85rem;margin:4px 0 10px">${({wave:'Wave',om:'Orange Money',especes:'Espèces'})[p.moyen]} · réf. ${esc(p.reference)} · ${new Date(p.created_at).toLocaleString('fr-FR')}<br>Vérifie d’abord que l’argent est bien arrivé sur ton téléphone.</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${confBtns(r, p.id)}<button class="btn sm ghost" data-aref="${p.id}">Refuser</button></div></div>`; }).join('') : '<div class="card empty">Aucun paiement en attente.</div>'}
    <h2 style="font-size:1.15rem;margin:20px 2px 10px">⏳ À relancer</h2>
    ${R.filter(r=>{ const s = aState(r)[0]; return s==='Bloqué' || s.startsWith('Échéance') || s==='En attente'; }).map(r=>restoCard(r, confBtns)).join('') || '<div class="card empty">Personne à relancer.</div>'}`
  : ADM_TAB==='restos' ? R.slice().reverse().map(r=>restoCard(r, confBtns)).join('') || '<div class="card empty">Aucun restaurant.</div>'
  : `<div class="card" style="margin-bottom:12px"><h2 style="font-size:1.1rem;margin:0 0 6px">🔔 Mes notifications</h2>${notifCtl()}</div><div class="card"><h2 style="font-size:1.1rem;margin:0 0 10px">Tarifs</h2><form id="tarifForm" class="grid">
      <div class="two"><div><label>Essentiel / mois</label><input name="ess" type="number" value="${T.essentiel||0}"></div><div><label>Pro / mois</label><input name="pro" type="number" value="${T.pro||0}"></div></div>
      <div><label>Installation</label><input name="inst" type="number" value="${T.installation||0}"></div>
      <p class="muted" style="font-size:.85rem;margin:0">Les ${T.fondateurs||10} premiers restaurants gardent leur prix à vie. Les autres passent au nouveau tarif.</p>
      <button class="btn acc" type="submit">Enregistrer</button></form></div>
    <div class="card" style="margin-top:12px"><h2 style="font-size:1.1rem;margin:0 0 8px">Historique des paiements</h2>${P.map(p=>`<div class="rl"><span>${new Date(p.created_at).toLocaleDateString('fr-FR')} · ${esc(p.resto||'')}</span><b class="num">${p.montant?F(p.montant):'—'} <span class="chip ${p.statut==='confirme'?'ok':p.statut==='refuse'?'bad':'acc'}">${p.statut}</span></b></div>`).join('')||'<p class="muted">Rien pour l’instant.</p>'}</div>`;
  root.innerHTML = `<div class="bar"><div class="wrap"><div class="who"><span class="tlogo">${xoolLogo(true)}</span><span style="color:#AEB6C6;font-weight:700">· Propriétaire</span></div><button class="btn sm soft" data-signout>Quitter</button></div></div>
  <div class="wrap"><div class="tabs">${[['todo','🏠 À faire'],['restos','🍽 Restaurants'],['tarifs','⚙️ Tarifs']].map(([k,l])=>`<button class="${ADM_TAB===k?'on':''}" data-atab="${k}">${l}</button>`).join('')}</div><div class="page">${body}</div></div>`;
}
function restoCard(r, confBtns){
  const [l, c] = aState(r);
  return `<div class="card" style="margin-bottom:10px"><div class="row"><span><b>${esc(r.name)}</b>${r.fondateur?' 🏅':''}<br><small class="muted">${r.plan==='pro'?'Pro':'Essentiel'} · ${F(r.prix)}/mois · code ${esc(r.code_parrain||'')}${r.nom_parrain?` · parrainé par ${esc(r.nom_parrain)}`:''}</small></span><span class="chip ${c}">${l}</span></div>
    <div class="muted" style="font-size:.85rem;margin:6px 0 10px">${r.payee_jusqu_au?`Payé jusqu’au ${ddate(r.payee_jusqu_au)} à minuit`:'Jamais activé'} · installation ${r.installation_payee?'payée':'<b style="color:var(--bad)">non payée</b>'}${r.mois_offerts?` · 🎁 ${r.mois_offerts} mois offert(s) en attente`:''}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${confBtns(r, '')}${r.payee_jusqu_au && new Date(r.payee_jusqu_au) > new Date()?`<button class="btn sm ghost" data-ablock="${r.id}">Bloquer</button>`:''}</div></div>`;
}
document.addEventListener('click', async e=>{
  const t = e.target.closest('button'); if(!t || !LIVE.admin) return; const d = t.dataset;
  try{
    if(d.atab){ ADM_TAB = d.atab; return render(); }
    if(d.aconf){ const [rid, pid, m, inst] = d.aconf.split('|'); const r = (ADM.restos||[]).find(x=>x.id===rid);
      if(!confirm(`Confirmer pour ${r?r.name:''} : ${inst==='1'?'installation + ':''}${m} mois ?\nVérifie que l’argent est bien arrivé.`)) return;
      const {error} = await sb.rpc('xool_admin_confirmer', {p_resto:rid, p_paiement:pid||null, p_mois:+m, p_installation:inst==='1'}); if(error) throw error; toast('Activé ✓'); return adminLoad(); }
    if(d.aref){ if(!confirm('Refuser ce paiement (argent non reçu) ?')) return; const {error} = await sb.rpc('xool_admin_refuser', {p_paiement:d.aref}); if(error) throw error; return adminLoad(); }
    if(d.ablock){ if(!confirm('Bloquer ce restaurant maintenant ?')) return; const {error} = await sb.rpc('xool_admin_bloquer', {p_resto:d.ablock}); if(error) throw error; return adminLoad(); }
  }catch(err){ toast(errText(err)); }
});
document.addEventListener('submit', async e=>{
  if(e.target.id!=='tarifForm') return; e.preventDefault(); e.stopImmediatePropagation(); const d = Object.fromEntries(new FormData(e.target));
  try{ const {error} = await sb.rpc('xool_admin_tarifs', {p_essentiel:+d.ess, p_pro:+d.pro, p_installation:+d.inst}); if(error) throw error; toast('Tarifs enregistrés'); adminLoad(); }catch(err){ toast(errText(err)); }
}, true);

/* =====================================================================
   STOCK : boissons et marchandises
   ===================================================================== */
const UNITS = ['bouteille','canette','pièce','kg','litre','sac','carton','paquet'];
function stockMove(it, q, kind, note){ it.qty = Math.round((it.qty + q)*100)/100; it.moves = [{t:now(), q, kind, by:ME?ME.id:'', note:note||''}].concat(it.moves||[]).slice(0, 60); }
function stockCheckLow(it){ if(it.min && it.qty <= it.min && !it._alerted){ log('alert', `Stock bas : ${it.name} (${it.qty} ${it.unit} restant${it.qty>1?'s':''})`); notifyPatron('📦 Stock bas', `${it.name} : ${it.qty} ${it.unit}`); } }
function stockSale(lines){
  (S.stock||[]).forEach(it=>{ if(!it.link) return; const sold = lines.filter(l=>l.id===it.link).reduce((s,l)=>s+l.qty,0); if(!sold) return; stockMove(it, -sold*(it.per||1), 'vente'); stockCheckLow(it); });
}
function viewStock(){
  const list = (S.stock||[]).slice().sort((a,b)=>(a.qty<=a.min?0:1)-(b.qty<=b.min?0:1) || a.name.localeCompare(b.name));
  const low = list.filter(i=>i.min && i.qty<=i.min).length;
  return `<div class="ph"><h1>Stock</h1><p>Boissons et marchandises. Les ventes décomptent tout seul ; comptez régulièrement pour repérer les écarts.</p></div>
    <button class="btn acc block" data-snew style="margin-bottom:14px">➕ Nouvel article</button>
    ${low?`<div class="card" style="background:var(--bads);box-shadow:none;margin-bottom:12px;color:var(--bad)"><b>⚠️ ${low} article${low>1?'s':''} en stock bas</b></div>`:''}
    ${list.length ? list.map(it=>`<div class="card" style="margin-bottom:10px"><div class="row"><span><b>${esc(it.name)}</b><br><small class="muted">${it.link&&item(it.link)?`Vendu sur la carte : ${esc(item(it.link).name)}`:'Marchandise'}${it.min?` · alerte à ${it.min}`:''}</small></span><b class="num" style="font-size:1.3rem;${it.min&&it.qty<=it.min?'color:var(--bad)':''}">${it.qty} <small style="font-size:.75rem">${esc(it.unit)}</small></b></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn sm ok" data-sin="${it.id}">+ Entrée</button><button class="btn sm ghost" data-sout="${it.id}">− Sortie / perte</button><button class="btn sm" data-sinv="${it.id}">🔢 Compter</button><button class="btn sm ghost" data-shist="${it.id}">Historique</button></div></div>`).join('') : '<div class="card empty">Ajoutez vos boissons et marchandises (bouteilles, sacs de riz, gaz…).</div>'}`;
}
function openStockItem(id){
  const it = id ? S.stock.find(x=>x.id===id) : {name:'', unit:'bouteille', qty:0, min:5, link:'', per:1};
  openSheet(id?'Modifier l’article':'Nouvel article', `<form id="stockForm" class="grid" data-id="${id||''}">
    <div><label for="sn">Nom</label><input id="sn" name="name" required maxlength="40" value="${esc(it.name)}" placeholder="Ex. Coca 33 cl, Riz, Gaz 12 kg"></div>
    <div class="two"><div><label for="su">Unité</label><select id="su" name="unit">${UNITS.map(u=>`<option ${u===it.unit?'selected':''}>${u}</option>`).join('')}</select></div><div><label for="sq">Quantité ${id?'actuelle':'de départ'}</label><input id="sq" name="qty" type="number" step="any" min="0" value="${it.qty}" ${id?'disabled':''}></div></div>
    <div class="two"><div><label for="sm">Alerte quand il reste</label><input id="sm" name="min" type="number" step="any" min="0" value="${it.min}"></div><div><label for="sl">Lié à un plat de la carte</label><select id="sl" name="link"><option value="">Aucun</option>${S.menu.map(m=>`<option value="${m.id}" ${m.id===it.link?'selected':''}>${esc(m.name)}</option>`).join('')}</select></div></div>
    <p class="muted" style="font-size:.82rem;margin:0">Lié à un plat : chaque vente retire automatiquement 1 ${esc(it.unit)} du stock.</p>
    <button class="btn acc block" type="submit">Enregistrer</button>${id?`<button class="btn ghost block" type="button" data-sdel="${id}">Supprimer l’article</button>`:''}</form>`);
}
function openStockMove(id, kind){
  const it = S.stock.find(x=>x.id===id); const t = {in:['Entrée de stock','Quantité reçue','Ex. livraison du fournisseur'], out:['Sortie ou perte','Quantité sortie','Ex. cassée, périmée, consommation du personnel'], inv:['Compter le stock','Quantité comptée sur place','']}[kind];
  openSheet(t[0] + ' · ' + esc(it.name), `<form id="moveForm" class="grid" data-id="${id}" data-kind="${kind}">${kind==='inv'?`<p style="margin:0">Le stock théorique est de <b class="num">${it.qty} ${esc(it.unit)}</b>. Comptez ce qu’il y a vraiment.</p>`:''}
    <div><label for="mq">${t[1]}</label><input id="mq" name="q" type="number" step="any" min="0" required></div>
    ${kind!=='inv'?`<div><label for="mn2">Motif</label><input id="mn2" name="note" maxlength="60" placeholder="${t[2]}"></div>`:''}
    <button class="btn acc block" type="submit">Valider</button></form>`);
}
document.addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return; const d = b.dataset;
  if('snew' in d) return openStockItem(null);
  if(d.sin) return openStockMove(d.sin, 'in'); if(d.sout) return openStockMove(d.sout, 'out'); if(d.sinv) return openStockMove(d.sinv, 'inv');
  if(d.shist){ const it = S.stock.find(x=>x.id===d.shist); const K = {in:'Entrée', out:'Sortie', vente:'Vente', inv:'Inventaire'};
    return openSheet('Historique · ' + esc(it.name), `${(it.moves||[]).map(m=>`<div class="rl"><span>${new Date(m.t).toLocaleString('fr-FR',{day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})} · ${K[m.kind]||m.kind}${m.by?' · '+esc(staff(m.by)?.name||''):''}${m.note?' · '+esc(m.note):''}</span><b class="num" style="color:${m.q<0?'var(--bad)':'var(--ok)'}">${m.q>0?'+':''}${m.q}</b></div>`).join('') || '<p class="muted">Aucun mouvement.</p>'}<button class="btn block" style="margin-top:12px" data-sedit="${it.id}">Modifier l’article</button>`); }
  if(d.sedit) return openStockItem(d.sedit);
  if(d.sdel){ if(!confirm('Supprimer cet article du stock ?')) return; S.stock = S.stock.filter(x=>x.id!==d.sdel); closeSheet(); save(); return; }
});
document.addEventListener('submit', e=>{
  const f = e.target; if(!['stockForm','moveForm','dfeeForm'].includes(f.id)) return; e.preventDefault(); e.stopImmediatePropagation(); const d = Object.fromEntries(new FormData(f));
  if(f.id==='dfeeForm'){ S.resto.dfee = Math.max(0, Math.round(+d.dfee||0)); save(); return toast('Frais de livraison enregistrés'); }
  if(f.id==='stockForm'){ const o = {name:String(d.name).trim(), unit:d.unit, min:Math.max(0, +d.min||0), link:d.link||'', per:1};
    if(f.dataset.id) Object.assign(S.stock.find(x=>x.id===f.dataset.id), o); else { const it = Object.assign({id:uid(), qty:0, moves:[]}, o); stockMove(it, Math.max(0, +d.qty||0), 'in', 'Stock de départ'); S.stock.push(it); }
    closeSheet(); save(); return toast('Stock enregistré'); }
  if(f.id==='moveForm'){ const it = S.stock.find(x=>x.id===f.dataset.id), q = Math.max(0, +d.q||0), k = f.dataset.kind;
    if(k==='in'){ stockMove(it, q, 'in', d.note); it._alerted = false; }
    if(k==='out'){ stockMove(it, -q, 'out', d.note); log('alert', `Sortie de stock : ${q} ${it.unit} de ${it.name} par ${ME.name}${d.note?' ('+d.note+')':''}`); stockCheckLow(it); }
    if(k==='inv'){ const diff = Math.round((q - it.qty)*100)/100; stockMove(it, diff, 'inv', 'Compté : '+q);
      if(diff < 0){ log('gap', `Écart de stock : ${it.name} ${diff} ${it.unit} (compté par ${ME.name})`); notifyPatron('⚠️ Écart de stock', `${it.name} : ${diff} ${it.unit}`); } }
    closeSheet(); save(); return toast(k==='inv' ? 'Inventaire enregistré' : 'Stock mis à jour'); }
}, true);

/* =====================================================================
   STATISTIQUES
   ===================================================================== */
function viewStats(){
  const per = TAB.sper || 7, t1 = now(), t0 = t1 - per*864e5, tp = t0 - per*864e5;
  const inR = (x, a, b) => x.at >= a && x.at < b;
  const B = S.bills.filter(b=>inR(b, t0, t1)), Bp = S.bills.filter(b=>inR(b, tp, t0));
  const ca = B.reduce((s,b)=>s+b.total,0), cap = Bp.reduce((s,b)=>s+b.total,0);
  const tick = B.length ? Math.round(ca/B.length) : 0, tickp = Bp.length ? Math.round(cap/Bp.length) : 0;
  const ev = (a, b) => b ? `<span class="chip ${a>=b?'ok':'bad'}" style="font-size:.72rem">${a>=b?'▲':'▼'} ${Math.abs(Math.round((a-b)/b*100))} %</span>` : '';
  const hours = Array(24).fill(0); B.forEach(b=>{ hours[new Date(b.at).getHours()] += b.total; });
  const hMax = Math.max(1, ...hours), hs = hours.map((v,h)=>[h,v]).filter(([h,v])=>v>0 || (h>=11 && h<=23));
  const peak = hours.indexOf(Math.max(...hours));
  const dishes = {}; B.forEach(b=>b.lines.filter(l=>l.name!=='Livraison').forEach(l=>{ const k = l.name; dishes[k] = dishes[k] || {q:0, v:0}; dishes[k].q += l.qty; dishes[k].v += l.qty*l.price; }));
  const top = Object.entries(dishes).sort((a,b)=>b[1].q-a[1].q).slice(0, 8), dMax = top[0]?.[1].q || 1;
  const emp = {}; B.forEach(b=>{ emp[b.by] = emp[b.by] || {v:0, n:0}; emp[b.by].v += b.total; emp[b.by].n++; });
  S.orders.filter(o=>inR(o, t0, t1) && o.by && o.by!=='client').forEach(o=>{ emp[o.by] = emp[o.by] || {v:0, n:0}; emp[o.by].o = (emp[o.by].o||0) + 1; });
  const days = Array.from({length:Math.min(per, 14)}, (_, i)=>{ const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-i); const a = d.getTime(); return [a, S.bills.filter(b=>b.at>=a && b.at<a+864e5).reduce((s,b)=>s+b.total,0)]; }).reverse();
  const dayMax = Math.max(1, ...days.map(x=>x[1]));
  const bar = (v, mx) => `<i style="display:block;height:10px;border-radius:6px;background:var(--brand);width:${Math.max(2, v/mx*100)}%"></i>`;
  return `<div class="ph"><h1>Statistiques</h1></div>${seg('sperS', [['7','7 derniers jours'],['30','30 derniers jours']]).replace(/data-seg="sperS:(\d+)"/g, 'data-sper="$1"').replace(/class="on"/g,'').replace(`data-sper="${per}"`, `class="on" data-sper="${per}"`)}
    <div class="kpis">
      <div class="kpi"><small>Chiffre d’affaires</small><b class="num">${F(ca)}</b><span class="muted" style="font-size:.8rem">${ev(ca, cap)} vs ${per} jours d’avant</span></div>
      <div class="kpi"><small>Additions</small><b class="num">${B.length}</b><span class="muted" style="font-size:.8rem">${ev(B.length, Bp.length)}</span></div>
      <div class="kpi"><small>Ticket moyen</small><b class="num">${F(tick)}</b><span class="muted" style="font-size:.8rem">${ev(tick, tickp)}</span></div>
      <div class="kpi"><small>Heure de pointe</small><b class="num">${ca?peak+' h':'—'}</b><span class="muted" style="font-size:.8rem">là où vous encaissez le plus</span></div></div>
    <div class="card" style="margin-top:14px"><h2 style="font-size:1.1rem">Chiffre par jour</h2>${days.map(([a,v])=>`<div style="display:grid;grid-template-columns:74px 1fr 90px;gap:8px;align-items:center;margin:6px 0;font-size:.85rem"><span>${new Date(a).toLocaleDateString('fr-FR',{weekday:'short', day:'numeric'})}</span>${bar(v, dayMax)}<b class="num" style="text-align:right">${F(v)}</b></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h2 style="font-size:1.1rem">Heures de pointe</h2>${hs.map(([h,v])=>`<div style="display:grid;grid-template-columns:44px 1fr 90px;gap:8px;align-items:center;margin:5px 0;font-size:.85rem"><span>${h} h</span>${bar(v, hMax)}<b class="num" style="text-align:right">${v?F(v):''}</b></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h2 style="font-size:1.1rem">Plats les plus vendus</h2>${top.length?top.map(([n,x])=>`<div style="display:grid;grid-template-columns:1fr 1fr 90px;gap:8px;align-items:center;margin:6px 0;font-size:.85rem"><span>${esc(n)} <b class="num">×${x.q}</b></span>${bar(x.q, dMax)}<b class="num" style="text-align:right">${F(x.v)}</b></div>`).join(''):'<p class="muted">Pas encore de ventes.</p>'}</div>
    <div class="card" style="margin-top:14px"><h2 style="font-size:1.1rem">Par employé</h2>${Object.keys(emp).length?Object.entries(emp).sort((a,b)=>b[1].v-a[1].v).map(([id,x])=>`<div class="rl"><span>${esc(staff(id)?.name||'—')} <small class="muted">· ${x.n} encaissement${x.n>1?'s':''}${x.o?` · ${x.o} commande${x.o>1?'s':''} prise${x.o>1?'s':''}`:''}</small></span><b class="num">${F(x.v)}</b></div>`).join(''):'<p class="muted">Pas encore de données.</p>'}</div>`;
}

/* =====================================================================
   CARTE ET PHOTOS (cuisine) + photos des plats
   ===================================================================== */
function viewCarte(){
  return `<div class="ph"><h1>Carte et photos</h1><p>Ajoutez une photo à un plat, ou marquez-le indisponible quand il n’y en a plus.</p></div>
    ${S.cats.map(c=>`<div class="mcat">${esc(c)}</div>${S.menu.filter(m=>m.cat===c).map(m=>`<div class="card" style="margin-bottom:8px;padding:12px"><div class="row"><span style="display:flex;gap:10px;align-items:center"><span style="width:52px;height:52px;border-radius:14px;overflow:hidden;background:#F1EEE7;display:grid;place-items:center;font-size:1.5rem">${S.photos[m.id]?`<img src="${S.photos[m.id]}" alt="" style="width:100%;height:100%;object-fit:cover">`:(m.emo||'🍽️')}</span><b>${esc(m.name)}</b></span>
      <span style="display:flex;gap:6px"><label class="btn sm" style="margin:0">📷<input type="file" accept="image/*" capture="environment" data-mphoto="${m.id}" hidden></label><button class="btn sm ${m.off?'':'ghost'}" data-moff="${m.id}">${m.off?'Indispo':'Dispo'}</button></span></div></div>`).join('')}`).join('') || '<div class="card empty">La carte est vide : le patron ajoute les plats dans Réglages.</div>'}`;
}
async function photoData(file){
  const im = await readImage(file); const c = document.createElement('canvas'), N = 360, k = Math.min(1, N/Math.max(im.width, im.height));
  c.width = Math.round(im.width*k); c.height = Math.round(im.height*k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .74);
}
document.addEventListener('change', async e=>{
  const id = e.target.dataset && e.target.dataset.mphoto; if(!id) return; const f = e.target.files[0]; if(!f) return;
  try{ S.photos[id] = await photoData(f); save(); toast('Photo ajoutée 📷'); }catch(err){ toast('Image illisible'); }
});
setInterval(()=>{ if(document.querySelector('[data-qrurl]:not([data-done]), [data-qr]:not([data-done])')) drawQRs(); }, 1500);

/* =====================================================================
   COMMANDE EN LIGNE : à emporter ou en livraison
   ===================================================================== */
const shopURL = () => location.origin + location.pathname + '?r=' + encodeURIComponent(LIVE.slug||SLUG||'') + '#/commande';
const SHOP = {ready:false, err:'', open:false, mode:'emporter', track:[], st:{}};
function shopTrackLoad(){ try{ SHOP.track = JSON.parse(localStorage.getItem('xool-suivi-'+SLUG)) || []; }catch(e){ SHOP.track = []; } SHOP.track = SHOP.track.filter(x=>Date.now()-x.at < 864e5); }
function shopTrackSave(){ try{ localStorage.setItem('xool-suivi-'+SLUG, JSON.stringify(SHOP.track)); }catch(e){} }
async function shopLoad(){
  try{ await getSb(); const {data, error} = await sb.rpc('xool_client_shop', {p_slug:SLUG}); if(error) throw error;
    S = blank(); Object.assign(S.resto, data.resto||{}); S.cats = data.cats||[]; S.menu = data.menu||[]; SHOP.open = !!data.open; SHOP.ready = true; SHOP.err = '';
    if(!S.resto.delivery) SHOP.mode = 'emporter';
    const ph = await sb.rpc('xool_client_photos', {p_slug:SLUG}); if(ph && ph.data) S.photos = ph.data;
    await loadPayLink(); render(); shopPoll();
  }catch(e){ SHOP.err = errText(e); render(); }
}
async function shopPoll(){
  shopTrackLoad(); if(!SHOP.track.length) return;
  for(const x of SHOP.track){ try{ const {data} = await sb.rpc('xool_online_status', {p_slug:SLUG, p_id:x.id, p_token:x.token}); if(data) SHOP.st[x.id] = data; }catch(e){} }
  if(view().v==='commande' && !document.querySelector('#sheet.show')) render();
}
function shopStatus(o){
  if(!o) return ['Envoyée','acc',0];
  if(o.status==='refusee') return ['Refusée par le restaurant','bad',0];
  if(o.status==='annulee') return ['Annulée','bad',0];
  if(o.status==='attente') return ['En attente de confirmation','acc',1];
  if(o.dlv && o.dlv.state==='livree') return [o.dlv.mode==='emporter'?'Récupérée · merci !':'Livrée · merci !','ok',4];
  if(o.dlv && o.dlv.state==='route') return ['En route 🛵','ok',3];
  if(o.status==='prete') return [o.dlv && o.dlv.mode==='emporter'?'Prête ! Venez la chercher':'Prête : le livreur part bientôt','ok',3];
  return ['En préparation','blue',2];
}
function renderShop(root){
  if(!SHOP.ready){ root.innerHTML = loadingHTML(SHOP.err); return; }
  document.body.classList.add('tclient');
  const cnt = Object.values(CART).reduce((s,q)=>s+q,0), tot = Object.entries(CART).reduce((s,[id,q])=>s+q*(item(id)?.price||0),0);
  const cat = TAB.cat || S.cats[0];
  const tracks = SHOP.track.slice().reverse();
  root.innerHTML = `<header class="cl-hero th"><div class="wrap">
    <div class="row"><span class="tablepill">🛍️ Commande en ligne</span></div>
    <div class="thead">${TBADGE(84)}<div class="tname">${esc((S.resto.name||'').toUpperCase())}</div>${S.resto.tagline?`<div class="ttag">${esc(S.resto.tagline)}</div>`:''}<div class="tline"></div>${S.resto.place?`<div class="tsub">📍 ${esc(S.resto.place)}</div>`:''}</div>
    <p class="tp">${SHOP.open ? `À emporter${S.resto.delivery?` ou en livraison${S.resto.dfee?` (${F(S.resto.dfee)})`:''}`:''} · vous payez à la réception` : 'Les commandes en ligne sont fermées pour le moment.'}</p></div></header>
  <div class="wrap">
    ${tracks.map(x=>{ const o = SHOP.st[x.id]; const st = shopStatus(o); return `<div class="card" style="margin-top:14px"><div class="row"><b>Votre commande${o?` · ${F(o.items.reduce((s,i)=>s+i.qty*i.price,0)+(o.dlv.fee||0))}`:''}</b><span class="chip ${st[1]}">${st[0]}</span></div>${o?`<div class="muted" style="font-size:.85rem;margin-top:6px">${o.items.map(i=>`${i.qty}× ${esc(i.name)}`).join(', ')}</div>`:''}
      ${st[2]?`<div class="track">${[1,2,3,4].map(k=>`<span class="${st[2]>=k?'on':''}"></span>`).join('')}</div><div class="tl"><span>Confirmée</span><span>Préparation</span><span>Prête</span><span>${o&&o.dlv.mode==='emporter'?'Récupérée':'Livrée'}</span></div>`:''}
      ${o && o.dlv && !o.dlv.paid && !['refusee','annulee'].includes(o.status) && o.dlv.state!=='livree' ? payButtons(o.items.reduce((s,i)=>s+i.qty*i.price,0)+(o.dlv.fee||0)).replace('montrez la confirmation au serveur : il valide','montrez la confirmation au livreur ou au comptoir : il valide') : ''}
      ${o && o.dlv && o.dlv.state==='livree' && o.dlv.paid ? `<button class="btn acc block" style="margin-top:12px" data-srimg="${esc(x.id)}">📸 Enregistrer mon reçu dans mes photos</button>` : ''}</div>`; }).join('')}
    ${SHOP.open ? `<nav class="cats" aria-label="Catégories">${S.cats.map(c=>`<button class="${c===cat?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</nav>
    <h2 class="cat-t">${esc(cat||'')}</h2>
    <div class="items">${S.menu.filter(m=>m.cat===cat && !m.off).map(m=>`
      <div class="item"><div class="pic" style="background:${m.bg}">${S.photos&&S.photos[m.id]?`<img src="${S.photos[m.id]}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`:m.emo}</div>
        <div><h3>${esc(m.name)}</h3>${m.desc?`<p>${esc(m.desc)}</p>`:'<p></p>'}
          <div class="row"><span class="pr num">${m.price?F(m.price):'Offert'}</span>${CART[m.id]?`<span class="qty"><button data-dec="${m.id}" aria-label="Moins">−</button><b class="num">${CART[m.id]}</b><button data-inc="${m.id}" aria-label="Plus">+</button></span>`:`<button class="add" data-inc="${m.id}">Ajouter</button>`}</div></div></div>`).join('')}</div>` : ''}
    <p class="muted" style="text-align:center;font-size:.8rem;margin:26px 0 90px">Sans application · propulsé par Xool</p>
  </div>
  ${cnt && SHOP.open ? `<div class="cartbar"><button class="btn acc" data-shopcart><span>Commander · ${cnt}</span><b class="num">${F(tot)}</b></button></div>` : ''}`;
}
function openShopCart(){
  const lines = Object.entries(CART).filter(([,q])=>q>0), sub = lines.reduce((s,[id,q])=>s+q*item(id).price,0), liv = SHOP.mode==='livraison', fee = liv ? (S.resto.dfee||0) : 0;
  openSheet('Ma commande', `${lines.map(([id,q])=>`<div class="rl"><span>${q}× ${esc(item(id).name)}</span><b class="num">${F(q*item(id).price)}</b></div>`).join('')}
    ${fee?`<div class="rl"><span>Livraison</span><b class="num">${F(fee)}</b></div>`:''}<div class="tot"><span>Total</span><span class="num">${F(sub+fee)}</span></div>
    ${S.resto.delivery?`<div class="seg" style="margin-top:12px"><button type="button" class="${!liv?'on':''}" data-smode="emporter">🛍️ À emporter</button><button type="button" class="${liv?'on':''}" data-smode="livraison">🛵 Livraison</button></div>`:''}
    <form id="shopForm" class="grid" style="margin-top:6px"><div class="two"><div><label for="on">Votre nom</label><input id="on" name="name" required minlength="2" maxlength="40" autocomplete="name"></div><div><label for="op">Téléphone</label><input id="op" name="phone" required inputmode="tel" maxlength="20" autocomplete="tel"></div></div>
      ${liv?`<div><label for="oa">Adresse et repère</label><input id="oa" name="addr" required minlength="4" maxlength="120" placeholder="Ex. Ouest Foire, près de la pharmacie"></div>`:''}
      <div><label for="oc">Une précision ?</label><input id="oc" name="note" maxlength="120" placeholder="Ex. sans piment"></div>
      <button class="btn acc block" type="submit">Envoyer ma commande</button>
      <p class="muted" style="font-size:.8rem;text-align:center;margin:0">Le restaurant confirme votre commande, puis vous suivez tout ici. Paiement à la ${liv?'livraison':'récupération'} (espèces, Wave ou Orange Money).</p></form>`);
}
function keepShopForm(fn){ const f = document.getElementById('shopForm'); const vals = f ? Object.fromEntries(new FormData(f)) : {}; fn(); openShopCart(); const g = document.getElementById('shopForm'); if(g) Object.entries(vals).forEach(([k,v])=>{ if(g.elements[k]) g.elements[k].value = v; }); }
document.addEventListener('click', e=>{ const b = e.target.closest('button'); if(!b) return; const d = b.dataset;
  if('shopcart' in d) return openShopCart();
  if(d.smode) return keepShopForm(()=>{ SHOP.mode = d.smode; });
  if(d.onl){ S.resto[d.onl] = !S.resto[d.onl]; save(); toast(S.resto[d.onl] ? 'Activé' : 'Désactivé'); return; }
  if('gorep' in d){ TAB.p = 'money'; TAB.pm = 'report'; return render(); }
  if(d.rday){ TAB.rday = +d.rday; return render(); }
  if(d.sper){ TAB.sper = +d.sper; return render(); }
});
document.addEventListener('submit', async e=>{
  if(e.target.id!=='shopForm') return; e.preventDefault(); e.stopImmediatePropagation(); const d = Object.fromEntries(new FormData(e.target)); const b = e.target.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Envoi…';
  try{ await getSb(); const items = Object.entries(CART).filter(([,q])=>q>0).map(([id,q])=>({id, qty:q}));
    const {data, error} = await sb.rpc('xool_online_order', {p_slug:SLUG, p_mode:SHOP.mode, p_items:items, p_name:d.name, p_phone:d.phone, p_addr:d.addr||'', p_note:d.note||''}); if(error) throw error;
    shopTrackLoad(); SHOP.track.push({id:data.id, token:data.token, at:Date.now()}); shopTrackSave(); CART = {}; closeSheet(); toast('Commande envoyée ✓'); shopPoll(); render(); window.scrollTo(0,0);
  }catch(err){ toast(errText(err)); b.disabled = false; b.textContent = 'Envoyer ma commande'; }
}, true);

/* =====================================================================
   MOT DE PASSE OUBLIÉ (lien sécurisé envoyé à l'e-mail du compte)
   ===================================================================== */
const RECOVERY = /type=recovery/.test(location.hash) || /type=recovery/.test(location.search);
async function sendReset(email){
  await getSb();
  const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname});
  if(error && /rate|limit|seconds/i.test(error.message)) throw new Error('Patientez une minute avant de redemander un lien.');
  // pour la sécurité, on n'indique jamais si l'adresse existe ou non
}
const strongPw = p => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

/* =====================================================================
   XOOL EN LIGNE : Supabase (plusieurs téléphones, en direct)
   ===================================================================== */
const CFG = window.XOOL_CONFIG || {};
const OWNER = {wave:CFG.payWave||'', om:CFG.payOM||'', wa:CFG.ownerWhatsapp||'', name:CFG.ownerName||'Xool'};
const LIVE = {admin:false, ready:false, user:null, resto:null, slug:'', err:'', busy:false};
const CLIENT = {ready:false, err:'', last:'', timer:null};
const COLL = {order:'orders', bill:'bills', expense:'expenses', closing:'closings', event:'events', approval:'approvals', stock:'stock'};
let sb = null, SNAP = {}, SYNC_T = null, SYNCING = false, PENDING_RENDER = false;
const LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.93.0/dist/umd/supabase.js', 'https://unpkg.com/@supabase/supabase-js@2.93.0/dist/umd/supabase.js'];
function loadScript(u){ return new Promise((ok, ko)=>{ const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
async function getSb(){
  if(sb) return sb;
  if(!(window.supabase && window.supabase.createClient)) for(const u of LIBS){ try{ await loadScript(u); if(window.supabase && window.supabase.createClient) break; }catch(e){} }
  if(!(window.supabase && window.supabase.createClient)) throw new Error('Failed to fetch');
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'implicit', storage:XSTORE}});
  return sb;
}
function errText(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if(/Failed to fetch|NetworkError|network|TypeError/i.test(m)) return 'Pas de connexion internet. Réessayez.';
  if(/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect';
  if(/already registered|already been registered/i.test(m)) return 'Ce compte existe déjà : connectez-vous';
  if(/Password should|at least 6/i.test(m)) return 'Mot de passe : 6 caractères minimum';
  if(/identiques|8 caractères|Patientez/.test(m)) return m;
  if(/same.*password|different from the old/i.test(m)) return 'Choisissez un mot de passe différent de l’ancien';
  if(/Email not confirmed/i.test(m)) return 'E-mail pas encore confirmé (voir réglage Supabase)';
  if(/LIEN_DEJA_PRIS/.test(m)) return 'Ce lien de restaurant est déjà pris';
  if(/TROP_DE_COMMANDES/.test(m)) return 'Trop de commandes d’un coup : appelez le serveur';
  if(/COMMANDE_VIDE/.test(m)) return 'Ce plat n’est plus disponible';
  if(/TABLE_FERMEE/.test(m)) return 'Passez d’abord une commande';
  if(/RESTO_INTROUVABLE/.test(m)) return 'Restaurant introuvable';
  if(/INFOS_CLIENT/.test(m)) return 'Vérifiez votre nom et votre numéro de téléphone';
  if(/ADRESSE/.test(m)) return 'Indiquez votre adresse de livraison';
  if(/PAS_DE_LIVRAISON/.test(m)) return 'Ce restaurant ne livre pas pour le moment';
  if(/RESTO_FERME/.test(m)) return 'Le restaurant ne prend pas de commande en ligne pour le moment';
  if(/CODE_PARRAIN_INCONNU/.test(m)) return 'Code parrain inconnu : vérifiez-le';
  if(/DEJA_DECLARE/.test(m)) return 'Vous avez déjà des paiements en attente de confirmation';
  if(/INTERDIT/.test(m)) return 'Action réservée au propriétaire de Xool';
  if(/TABLE_INTROUVABLE/.test(m)) return 'Table introuvable';
  return 'Erreur : ' + m.slice(0, 80);
}
const loadingHTML = err => `<div class="login"><div class="box" style="text-align:center">${err?`<h1>Oups</h1><p style="color:#AEB6C6">${esc(err)}</p><button class="btn acc" onclick="location.reload()">Réessayer</button>`:'<div class="spin"></div><p style="color:#AEB6C6">Chargement…</p>'}</div></div>`;

/* ---------- Conversion base ↔ écran ---------- */
function toRows(){
  const rows = [];
  rows.push({kind:'resto', id:'main', data:S.resto});
  rows.push({kind:'menu', id:'main', data:{cats:S.cats, menu:S.menu}});
  rows.push({kind:'staff', id:'main', data:{list:S.staff}});
  S.tables.forEach(t=>rows.push({kind:'table', id:String(t.n), data:t}));
  Object.entries(S.photos||{}).forEach(([id, img])=>{ if(img) rows.push({kind:'photo', id, data:{img}}); });
  Object.entries(COLL).forEach(([k, arr])=>S[arr].forEach(x=>rows.push({kind:k, id:String(x.id), data:x})));
  return rows;
}
function applyRow(kind, id, data, del){
  if(kind==='photo'){ if(del) delete S.photos[id]; else S.photos[id] = data.img; return; }
  if(kind==='resto'){ if(!del) S.resto = Object.assign(blank().resto, data); return; }
  if(kind==='menu'){ if(!del){ S.cats = data.cats||[]; S.menu = data.menu||[]; } return; }
  if(kind==='staff'){ if(!del) S.staff = data.list||[]; return; }
  if(kind==='table'){ const n = Number(id); S.tables = S.tables.filter(t=>t.n!==n); if(!del) S.tables.push(data); S.tables.sort((a,b)=>a.n-b.n); return; }
  const arr = COLL[kind]; if(!arr) return;
  const i = S[arr].findIndex(x=>String(x.id)===id);
  if(del){ if(i>=0) S[arr].splice(i,1); return; }
  if(i>=0) S[arr][i] = data; else S[arr].push(data);
}
function sortAll(){ S.events.sort((a,b)=>b.at-a.at); S.approvals.sort((a,b)=>b.at-a.at); ['orders','bills','expenses','closings'].forEach(k=>S[k].sort((a,b)=>a.at-b.at)); }

/* ---------- Envoi des changements (seulement ce qui a changé) ---------- */
function queueSync(){ if(!LIVE.ready) return; cacheSoon(); clearTimeout(SYNC_T); SYNC_T = setTimeout(pushSync, 120); }
/* Mémoire locale du téléphone (IndexedDB) : l'appli continue sans internet */
const IDB = (()=>{ let p = null; const db = () => p || (p = new Promise((ok, ko)=>{ const r = indexedDB.open('xool', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
  const tx = (mode, fn) => db().then(d=>new Promise((ok, ko)=>{ const t = d.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); })).catch(()=>null);
  return {get:k=>tx('readonly', st=>st.get(k)), set:(k, v)=>tx('readwrite', st=>st.put(v, k)), del:k=>tx('readwrite', st=>st.delete(k))}; })();
let CACHE_T = null;
function cacheSoon(){ if(!LIVE.ready || LIVE.admin || !LIVE.resto || !LIVE.user) return; clearTimeout(CACHE_T); CACHE_T = setTimeout(()=>{ try{ IDB.set('cache', JSON.parse(JSON.stringify({uid:LIVE.user.id, resto:LIVE.resto, S, SNAP, at:now()}))); }catch(e){} }, 400); }
function pendingCount(){ const d = diffRows(); return d.up.length + d.del.length; }
const isNetErr = e => /Failed to fetch|NetworkError|network|Load failed|fetch|Retryable|timeout/i.test(String((e && (e.name+' '+e.message)) || e || ''));
function diffRows(){
  const rows = toRows(), seen = new Set(), up = [], del = [];
  const okK = abo().state==='ok' ? null : ['resto','menu','staff','table','event','stock','photo'];
  rows.forEach(r=>{ const k = r.kind+'|'+r.id, j = JSON.stringify(r.data); seen.add(k); if(okK && !okK.includes(r.kind)) return; if(SNAP[k]!==j) up.push({r, k, j}); });
  Object.keys(SNAP).forEach(k=>{ if(!seen.has(k) && (!okK || ['menu','table','event','stock','photo'].includes(k.split('|')[0]))) del.push(k); });
  return {up, del};
}
async function pushSync(){
  if(!LIVE.resto || !sb) return false;
  if(SYNCING){ SYNC_T = setTimeout(pushSync, 300); return false; }
  const {up, del} = diffRows();
  if(!up.length && !del.length){ if(!LIVE.offline) setNet(true); return true; }
  SYNCING = true;
  try{
    for(let i=0; i<up.length; i+=40){
      const part = up.slice(i, i+40);
      const {error} = await sb.from('docs').upsert(part.map(x=>({resto_id:LIVE.resto.id, kind:x.r.kind, id:x.r.id, data:x.r.data})));
      if(error) throw error; part.forEach(x=>SNAP[x.k] = x.j);
    }
    for(const k of del){ const [kind, id] = k.split('|'); const {error} = await sb.from('docs').delete().match({resto_id:LIVE.resto.id, kind, id}); if(error) throw error; delete SNAP[k]; }
    setNet(true); cacheSoon(); return true;
  }catch(e){ setNet(false); cacheSoon(); clearTimeout(SYNC_T); SYNC_T = setTimeout(pushSync, 8000); return false; }
  finally{ SYNCING = false; }
}
/* Retour d'internet : on envoie d'abord ce qui a été fait hors connexion, puis on récupère le reste */
let RESYNCING = false;
async function resync(){
  if(!LIVE.ready || LIVE.admin || !LIVE.resto || RESYNCING) return; RESYNCING = true;
  try{ const ok = await pushSync(); if(!ok && pendingCount()) return; await loadAll(); setNet(true); cacheSoon(); liveRender(); }
  catch(e){ setNet(false); }
  finally{ RESYNCING = false; }
}
window.addEventListener('online', ()=>resync());
window.addEventListener('offline', ()=>setNet(false));
setInterval(()=>{ if(LIVE.offline && navigator.onLine !== false) resync(); }, 15000);
const SEEN_N = {};
function staffNotify(row, ev){
  if(!ME || !row || !row.data) return; const o = row.data, r = ME.role, k = row.kind+row.id;
  const once = (tag, title, body) => { if(SEEN_N[k+tag]) return; SEEN_N[k+tag] = 1; pushNotif(title, body); };
  if(row.kind==='order'){
    if((r==='cuisine') && o.status==='recue') once('r', '🍳 Nouvelle commande', `${o.dlv?'Livraison '+o.dlv.name:'Table '+o.table} · ${o.items.map(i=>i.qty+'× '+i.name).join(', ')}`);
    if(r==='serveur' && o.status==='attente' && !o.online) once('a', '🙋 Commande à valider', `Table ${o.table}`);
    if(['caisse','patron','serveur'].includes(r) && o.status==='attente' && o.online) once('w', '🛍️ Nouvelle commande en ligne', `${o.dlv.name} · ${o.dlv.mode==='emporter'?'à emporter':'livraison'}`);
    if(r==='serveur' && o.status==='prete' && !o.dlv) once('p', '🔔 Plat prêt', `Table ${o.table} : à récupérer en cuisine`);
    if(r==='livreur' && o.dlv && o.status==='prete' && (!o.dlv.driver || o.dlv.driver===ME.id)) once('l', '🛵 Livraison prête', `${o.dlv.name} · ${o.dlv.addr||''}`);
  }
  if(row.kind==='table' && (r==='serveur' || r==='caisse')){
    if(o.call) once('c'+o.session, '🙋 Un client appelle', `Table ${o.n}`);
    if(o.bill) once('b'+o.session, '🧾 Addition demandée', `Table ${o.n}`);
  }
}
function notifCtl(){
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported', on = notifOn();
  return `<div class="row"><span><b>${on?'Activées':'Désactivées'}</b>${perm==='denied'?'<br><small class="muted">Bloquées dans les réglages du téléphone</small>':perm==='unsupported'?'<br><small class="muted">Sons et messages dans l’appli uniquement</small>':''}</span>
    <span style="display:flex;gap:6px">${on && perm==='default'?'<button class="btn sm acc" data-nperm>Autoriser</button>':''}<button class="btn sm ${on?'ghost':''}" data-ntoggle>${on?'Désactiver':'Activer'}</button></span></div>`;
}
document.addEventListener('click', e=>{ const b = e.target.closest('button'); if(!b) return;
  if('ntoggle' in b.dataset){ const on = !notifOn(); try{ localStorage.setItem('xool-notif', on?'on':'off'); }catch(x){} if(on && 'Notification' in window && Notification.permission==='default') try{ Notification.requestPermission().then(render); }catch(x){} toast(on?'Notifications activées 🔔':'Notifications désactivées'); render(); }
  if('nperm' in b.dataset){ try{ Notification.requestPermission().then(render); }catch(x){} }
});
function setNet(ok){ LIVE.offline = !ok; const b = document.getElementById('net'); if(b){ b.className = 'chip ' + (ok ? 'ok' : 'bad'); b.textContent = ok ? '● En ligne' : '● Hors connexion'; } offBar(); }
function offBar(){ const el = document.getElementById('offbar'); if(!el) return; const show = LIVE.ready && !LIVE.admin && LIVE.offline;
  document.body.classList.toggle('isoff', !!show);
  if(show){ const n = pendingCount(); el.innerHTML = `📴 <b>Hors connexion</b> · tout est gardé sur ce téléphone${n?` (${n} changement${n>1?'s':''} en attente)`:''}. Envoi automatique au retour d’internet.`; } }

/* ---------- Réception en direct ---------- */
function liveRender(){
  const a = document.activeElement;
  if(a && a.closest && a.closest('#root') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)){ PENDING_RENDER = true; return; }
  render();
}
document.addEventListener('focusout', ()=>{ if(PENDING_RENDER){ PENDING_RENDER = false; setTimeout(liveRender, 50); } });
function subscribe(){
  sb.channel('docs-'+LIVE.resto.id).on('postgres_changes', {event:'*', schema:'public', table:'docs', filter:'resto_id=eq.'+LIVE.resto.id}, p=>{
    const del = p.eventType==='DELETE', row = del ? p.old : p.new;
    if(!row || (row.resto_id && row.resto_id!==LIVE.resto.id)) return;
    const k = row.kind+'|'+row.id;
    if(del){ if(!(k in SNAP)) return; delete SNAP[k]; applyRow(row.kind, row.id, null, true); }
    else { const j = JSON.stringify(row.data); if(SNAP[k]===j) return; SNAP[k] = j; applyRow(row.kind, row.id, row.data, false);
      if(row.kind==='event' && ME && ME.role==='patron' && ['cancel','discount','gap','approval','alert'].includes(row.data.type) && Date.now()-row.data.at < 60000) notifyPatron('Xool', row.data.text);
      staffNotify(row, p.eventType); }
    sortAll(); cacheSoon(); liveRender();
  }).subscribe(st=>{ if(st==='SUBSCRIBED'){ if(LIVE.offline) resync(); else setNet(true); } if(st==='CHANNEL_ERROR'||st==='TIMED_OUT') setNet(false); });
}
async function loadAll(){
  const since = new Date(Date.now() - 40*864e5).toISOString();
  const all = []; let from = 0;
  for(;;){
    const {data, error} = await sb.from('docs').select('kind,id,data,updated_at').eq('resto_id', LIVE.resto.id).or(`kind.in.(resto,menu,staff,table,stock,photo),updated_at.gte.${since}`).range(from, from+999);
    if(error) throw error; all.push(...data); if(data.length < 1000) break; from += 1000;
  }
  S = blank(); SNAP = {};
  all.forEach(r=>{ SNAP[r.kind+'|'+r.id] = JSON.stringify(r.data); applyRow(r.kind, r.id, r.data, false); });
  sortAll();
}
// au retour sur l'appli (téléphone en veille), on recharge pour être sûr d'être à jour
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && LIVE.ready && view().v!=='table') resync(); });

/* ---------- Connexion de l'appareil du restaurant ---------- */
let GATE = 'login';
function renderGate(root){
  if(LIVE.busy){ root.innerHTML = loadingHTML(LIVE.err); return; }
  const signup = GATE==='signup', create = GATE==='create';
  root.innerHTML = `<div class="login"><div class="box">
    <span class="tlogo">${xoolLogo(true)}</span>
    <h1>${GATE==='forgot'||GATE==='forgotsent' ? 'Mot de passe oublié' : GATE==='newpass' ? 'Nouveau mot de passe' : create ? 'Installer le restaurant' : signup ? 'Nouveau compte restaurant' : 'Connexion du restaurant'}</h1>
    ${['forgot','forgotsent','newpass'].includes(GATE) ? '' : `<p style="color:#AEB6C6;margin:0 0 14px">${create ? 'Dernière étape : les informations du restaurant.' : 'Une seule fois par téléphone. Ensuite, chaque employé entre avec son code personnel.'}</p>`}
    ${GATE==='forgot' ? `<form id="forgotForm" class="grid"><p style="color:#AEB6C6;margin:0">Entrez l’e-mail avec lequel le restaurant est inscrit. Un lien sécurisé (valable 1 heure, utilisable une seule fois) y sera envoyé.</p>
      <div><label for="fe">E-mail du restaurant</label><input id="fe" name="email" type="email" required autocomplete="username"></div><button class="btn acc block" type="submit">Recevoir le lien</button></form>
      <p style="text-align:center;margin-top:14px"><button class="lnk" data-gate="login">Retour à la connexion</button></p>`
    : GATE==='forgotsent' ? `<p style="color:#E6E0D2">📩 Si un compte existe avec cette adresse, un e-mail vient de partir. Ouvrez-le <b>sur ce téléphone</b> et touchez le lien pour choisir un nouveau mot de passe.</p><p style="color:#AEB6C6;font-size:.85rem">Rien reçu ? Regardez dans les spams, puis réessayez dans une minute.</p><p style="text-align:center;margin-top:14px"><button class="lnk" data-gate="login">Retour à la connexion</button></p>`
    : GATE==='newpass' ? `<form id="newpassForm" class="grid"><p style="color:#AEB6C6;margin:0">Choisissez un nouveau mot de passe : au moins 8 caractères, avec des lettres et des chiffres.</p>
      <div><label for="np1">Nouveau mot de passe</label><input id="np1" name="p1" type="password" required minlength="8" autocomplete="new-password"></div>
      <div><label for="np2">Retapez-le</label><input id="np2" name="p2" type="password" required minlength="8" autocomplete="new-password"></div><button class="btn acc block" type="submit">Enregistrer le mot de passe</button></form>`
    : create ? `<form id="createForm" class="grid">
      <div><label for="cn">Nom du restaurant</label><input id="cn" name="name" required maxlength="60" placeholder="Ex. Pizza Time"></div>
      <div><label for="cs">Lien du menu (sans espace)</label><input id="cs" name="slug" required pattern="[a-z0-9-]{3,40}" maxlength="40" placeholder="ex. pizza-time"></div>
      <div><label for="cplan">Formule</label><select id="cplan" name="plan"><option value="essentiel">Xool Essentiel · jusqu’à 10 tables</option><option value="pro">Xool Pro · tables illimitées + livreurs</option></select></div>
      <div class="two"><div><label for="cwave">🌊 Numéro Wave du restaurant</label><input id="cwave" name="wave" type="tel" inputmode="tel" maxlength="20" placeholder="Ex. 77 123 45 67"></div><div><label for="com">🟠 Numéro Orange Money</label><input id="com" name="om" type="tel" inputmode="tel" maxlength="20" placeholder="Ex. 77 123 45 67"></div></div>
      <p style="color:#AEB6C6;font-size:.82rem;margin:-4px 0 0">Vos clients paieront directement sur ces numéros. Modifiables plus tard dans les réglages.</p>
      <div><label for="cref">Code parrain (facultatif : le restaurant qui vous a recommandé)</label><input id="cref" name="parrain" maxlength="10" placeholder="Ex. A1B2C3" style="text-transform:uppercase"></div>
      <div class="two"><div><label for="ct">Nombre de tables</label><input id="ct" name="tables" type="number" min="1" max="80" value="10" required></div><div><label for="cp">Code du patron</label><input id="cp" name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="4 chiffres"></div></div>
      <button class="btn acc block" type="submit">Créer le restaurant</button></form>`
    : `<form id="${signup?'signupForm':'loginForm'}" class="grid">
      <div><label for="le">E-mail du restaurant</label><input id="le" name="email" type="email" required autocomplete="username"></div>
      <div><label for="lp">Mot de passe</label><input id="lp" name="password" type="password" required minlength="6" autocomplete="${signup?'new-password':'current-password'}"></div>
      ${signup ? '' : keepBox('name="keep" value="1"', keepAccount())}
      <button class="btn acc block" type="submit">${signup ? 'Créer le compte' : 'Se connecter'}</button></form>
      <p style="text-align:center;margin-top:14px"><button class="lnk" data-gate="${signup?'login':'signup'}">${signup ? 'J’ai déjà un compte' : 'Installer un nouveau restaurant'}</button></p>${signup?'':'<p style="text-align:center;margin-top:6px"><button class="lnk" data-gate="forgot" style="color:#AEB6C6">Mot de passe oublié ?</button></p>'}`}
    ${LIVE.err?`<p style="color:#FF8A7A;text-align:center">${esc(LIVE.err)}</p>`:''}
  </div></div>`;
}
document.addEventListener('click', e=>{ const b = e.target.closest('[data-gate]'); if(b){ GATE = b.dataset.gate; LIVE.err=''; render(); } });
document.addEventListener('submit', async e=>{
  const f = e.target; if(!['loginForm','signupForm','createForm','forgotForm','newpassForm'].includes(f.id)) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = Object.fromEntries(new FormData(f)); LIVE.err = '';
  const btn = f.querySelector('button[type=submit]'); if(btn){ btn.disabled = true; btn.textContent = 'Un instant…'; }
  try{
    await getSb();
    if(f.id==='loginForm'){ try{ localStorage.setItem('xool-keep', d.keep ? '1' : '0'); }catch(x){} const {error} = await sb.auth.signInWithPassword({email:d.email.trim(), password:d.password}); if(error) throw error; return afterAuth(); }
    if(f.id==='signupForm'){ try{ localStorage.setItem('xool-keep','1'); }catch(x){} const {data, error} = await sb.auth.signUp({email:d.email.trim(), password:d.password}); if(error) throw error;
      if(!data.session) throw new Error('Email not confirmed'); GATE = 'create'; return render(); }
    if(f.id==='createForm'){ await createResto(d); return; }
    if(f.id==='forgotForm'){ await sendReset(String(d.email).trim()); GATE = 'forgotsent'; return render(); }
    if(f.id==='newpassForm'){ if(d.p1!==d.p2) throw new Error('Les deux mots de passe ne sont pas identiques'); if(!strongPw(d.p1)) throw new Error('Au moins 8 caractères, avec des lettres et des chiffres');
      const {error} = await sb.auth.updateUser({password:d.p1}); if(error) throw error;
      try{ await sb.auth.signOut({scope:'others'}); }catch(x){}
      history.replaceState(null, '', location.pathname + location.search.replace(/[?&]type=recovery[^&]*/,'') + '#/'); toast('Mot de passe changé ✓'); return afterAuth(); }
  }catch(err){ LIVE.err = errText(err); render(); }
}, true);
async function createResto(d){
  const slug = String(d.slug||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const nt = Math.min(d.plan==='pro' ? 80 : 10, Math.max(1, +d.tables||10));
  const resto = Object.assign(blank().resto, {name:String(d.name).trim(), wave:String(d.wave||'').trim(), om:String(d.om||'').trim()});
  const docs = [{kind:'resto', id:'main', data:resto}, {kind:'menu', id:'main', data:{cats:[], menu:[]}},
    {kind:'staff', id:'main', data:{list:[{id:'p', name:'Le patron', role:'patron', pin:String(d.pin)}]}}]
    .concat(Array.from({length:nt}, (_, i)=>({kind:'table', id:String(i+1), data:{n:i+1, open:false, by:null, at:null, call:false, bill:false, session:null}})));
  const {error} = await sb.rpc('xool_create_resto', {p_name:resto.name, p_slug:slug, p_docs:docs, p_plan:d.plan||'essentiel', p_parrain:String(d.parrain||'').trim()}); if(error) throw error;
  CHARTE_FREE = true; location.hash = '#/charte';
  return afterAuth();
}
function checkMe(){ if(!ME) return; const me = (S.staff||[]).find(x=>x.id===ME.id); if(!me) setMe(null); else if(me.role!==ME.role || me.name!==ME.name) setMe({id:me.id, name:me.name, role:me.role}, !!localStorage.getItem('xool-me')); }
async function startOffline(c){
  LIVE.user = {id:c.uid}; LIVE.resto = c.resto; LIVE.slug = c.resto.slug; S = Object.assign(blank(), c.S); SNAP = c.SNAP || {};
  checkMe(); LIVE.ready = true; LIVE.busy = false; LIVE.err = ''; setNet(false); render();
  try{ subscribe(); restoSubscribe(); }catch(e){}
}
async function afterAuth(){
  LIVE.busy = true; render();
  const c = await IDB.get('cache');
  try{
    const {data:u, error:ue} = await sb.auth.getUser(); if(ue && isNetErr(ue)) throw ue; LIVE.user = u && u.user;
    if(!LIVE.user){ LIVE.busy = false; GATE = 'login'; return render(); }
    const adm = await sb.rpc('xool_is_admin'); if(adm && adm.data===true){ LIVE.admin = true; LIVE.ready = true; LIVE.busy = false; if(!location.hash.startsWith('#/admin')) location.hash = '#/admin'; adminLoad(); adminSubscribe(); return render(); }
    const {data, error} = await sb.rpc('xool_my_resto'); if(error) throw error;
    const r = Array.isArray(data) ? data[0] : data;
    if(!r){ LIVE.busy = false; GATE = 'create'; return render(); }
    LIVE.resto = r; LIVE.slug = r.slug;
    // des changements faits hors connexion attendent encore ? on les envoie avant de recharger
    if(c && c.uid===LIVE.user.id && c.resto && c.resto.id===r.id){ S = Object.assign(blank(), c.S); SNAP = c.SNAP || {}; if(pendingCount()) await pushSync(); }
    await loadAll(); checkMe(); subscribe(); restoSubscribe(); LIVE.ready = true; LIVE.busy = false; setNet(true); cacheSoon(); render(); aboReminder();
  }catch(e){
    if(isNetErr(e) && c && c.resto){ try{ const {data:ss} = await sb.auth.getSession(); if(ss && ss.session && ss.session.user && ss.session.user.id===c.uid) return startOffline(c); }catch(x){} }
    LIVE.busy = false; LIVE.err = errText(e); render(); }
}
async function liveSignOut(){
  if(!confirm('Déconnecter ce téléphone du restaurant ? Il faudra l’e-mail et le mot de passe pour revenir.')) return;
  try{ await sb.auth.signOut(); }catch(e){} IDB.del('cache');
  setMe(null); LIVE.ready = false; LIVE.resto = null; S = blank(); SNAP = {}; GATE = 'login'; location.hash = '#/'; render();
}

/* ---------- Accueil de l'appareil ---------- */
function renderHome(root){
  root.innerHTML = `<div class="hub"><div class="wrap">
    <div class="row">${logoHTML()}<span class="chip ok" id="net">● En ligne</span></div>
    <h1>${esc(S.resto.name)}</h1>
    <p class="lead">Choisissez votre espace. Tous les téléphones connectés au restaurant se mettent à jour en direct.</p>
    ${aboBanner()}
    <div class="hub-grid">
      <a class="h" href="#/abonnement"><em>Abonnement</em><b>💳 Mon abonnement</b><span>${aboLine()}</span></a>
      <a class="h" href="#/staff"><em>Serveur · Cuisine · Caisse</em><b>🧑🏾‍🍳 Espace employés</b><span>Chacun entre avec son code personnel.</span></a>
      <a class="h" href="#/patron"><em>Patron</em><b>👁️ Espace patron</b><span>Rapport du jour, alertes, la carte, les employés, les QR codes.</span></a>
      <a class="h" href="#/charte"><em>Image du restaurant</em><b>🎨 Logo et charte graphique</b><span>${S.resto.logo?'Votre charte est prête. Touchez pour la modifier.':'Insérez votre logo : Xool crée vos couleurs.'}</span></a>
      <a class="h" href="${tableURL(1)}" target="_blank" rel="noopener"><em>Client</em><b>📱 Voir le menu client</b><span>Ce que voit un client en scannant la table 1.</span></a>
    </div>
    <p style="margin-top:22px"><button class="btn ghost" style="color:#fff;border-color:rgba(255,255,255,.25)" data-signout>Déconnecter ce téléphone</button></p>
  </div></div>`;
  setNet(!LIVE.offline);
}

/* ---------- Côté client (menu QR, sans compte) ---------- */
const SLUG = new URLSearchParams(location.search).get('r') || '';
function clientSessFor(n){ try{ return localStorage.getItem('xool-mysession-'+n) || ''; }catch(e){ return ''; } }
let CLIENT_FULL_AT = 0;
async function clientRefresh(force){
  const n = Number(view().a)||1;
  try{
    await getSb();
    const full = force || !CLIENT.ready || Date.now() - CLIENT_FULL_AT > 120000;
    const {data, error} = await sb.rpc(full ? 'xool_client_state' : 'xool_client_live', {p_slug:SLUG, p_table:n, p_session:clientSessFor(n)});
    if(error) throw error;
    const j = JSON.stringify(data); if(!full && j===CLIENT.last) return; if(!full) CLIENT.last = j;
    if(full){ if(!CLIENT.photos){ try{ const ph = await sb.rpc('xool_client_photos', {p_slug:SLUG}); CLIENT.photos = (ph && ph.data) || {}; }catch(x){ CLIENT.photos = {}; } } const op = await sb.rpc('xool_client_ouvert', {p_slug:SLUG}); CLIENT.closed = op && op.data===false; CLIENT_FULL_AT = Date.now(); S = blank(); Object.assign(S.resto, data.resto||{}); S.cats = data.cats||[]; S.menu = data.menu||[]; CLIENT.last = ''; if(CLIENT.paylink) S.resto.waveLink = CLIENT.paylink; else { await loadPayLink(); CLIENT.paylink = S.resto.waveLink || ''; } }
    S.photos = CLIENT.photos || {}; S.tables = [data.table]; S.orders = data.orders||[]; S.bills = data.bill ? [data.bill] : [];
    CLIENT.ready = true; CLIENT.err = ''; render();
  }catch(e){ if(!CLIENT.ready){ CLIENT.err = errText(e); render(); } }
}
async function clientOrder(n, items, note){ await getSb(); const {data, error} = await sb.rpc('xool_client_order', {p_slug:SLUG, p_table:n, p_items:items, p_note:note}); if(error) throw error; return data; }
async function clientFlag(n, flag){ await getSb(); const {error} = await sb.rpc('xool_client_flag', {p_slug:SLUG, p_table:n, p_flag:flag}); if(error) throw error; }

/* ---------- Démarrage ---------- */
(async function boot(){
  if(RECOVERY){ LIVE.busy = true; render(); try{ await getSb(); await new Promise(r=>setTimeout(r, 600)); const {data} = await sb.auth.getSession(); if(data && data.session){ GATE = 'newpass'; } else { LIVE.err = 'Lien expiré ou déjà utilisé : redemandez-en un.'; GATE = 'forgot'; } }catch(e){ LIVE.err = errText(e); } LIVE.busy = false; return render(); }
  if(view().v==='commande'){ if(!SLUG){ SHOP.err = 'Lien incomplet.'; return render(); } render(); shopLoad(); setInterval(()=>{ if(!document.hidden) shopPoll(); }, 6000); return; }
  if(view().v==='table'){
    if(!SLUG){ CLIENT.err = 'QR code incomplet : demandez au serveur.'; return render(); }
    render(); clientRefresh(true); CLIENT.timer = setInterval(()=>{ if(!document.hidden) clientRefresh(false); }, 4000); return;
  }
  if(!CFG.supabaseUrl || !CFG.supabaseKey){ LIVE.err = 'Configuration manquante (config.js).'; return render(); }
  LIVE.busy = true; render();
  try{ await getSb(); const {data} = await sb.auth.getSession(); if(data && data.session) return afterAuth(); }catch(e){ LIVE.err = errText(e); }
  LIVE.busy = false; render();
})();
window.addEventListener('hashchange', ()=>{ if(view().v==='table' && !CLIENT.timer) location.reload(); });
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});

document.addEventListener('change', e=>{ if(e.target.matches && e.target.matches('[data-keepme]')) KEEPME = e.target.checked; });

/* ===================== Reçu électronique en image (à enregistrer dans les photos) ===================== */
function loadImg(src){ return new Promise(ok=>{ if(!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }
async function receiptBlob(b){
  try{ await document.fonts.ready; }catch(e){}
  const R = S.resto || {}, W = 1080, P = 70, brand = (getComputedStyle(document.body).getPropertyValue('--brand') || '').trim() || R.c1 || '#D9A441';
  const lines = b.lines || [], rows = lines.length + (b.discount ? 1 : 0);
  const H = 1060 + rows*74;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const FT = (w, sz) => `${w} ${sz}px Figtree, "Helvetica Neue", Arial, sans-serif`, FB = (sz) => `800 ${sz}px Bricolage, Figtree, Arial, sans-serif`;
  x.fillStyle = '#F3EFE7'; x.fillRect(0, 0, W, H);
  x.fillStyle = brand; x.fillRect(0, 0, W, 330);
  const logo = await loadImg(R.logo);
  if(logo){ x.save(); x.beginPath(); x.arc(W/2, 128, 78, 0, Math.PI*2); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.clip(); const sc = Math.max(156/logo.width, 156/logo.height); x.drawImage(logo, W/2 - logo.width*sc/2, 128 - logo.height*sc/2, logo.width*sc, logo.height*sc); x.restore(); }
  const ink = (()=>{ const c = brand.replace('#',''); if(c.length<6) return '#111'; const r = parseInt(c.slice(0,2),16), g = parseInt(c.slice(2,4),16), bl = parseInt(c.slice(4,6),16); return (r*299+g*587+bl*114)/1000 > 150 ? '#141414' : '#FFFFFF'; })();
  x.textAlign = 'center'; x.fillStyle = ink; x.font = FB(56); x.fillText((R.name||'Restaurant').toUpperCase().slice(0, 28), W/2, logo ? 262 : 170);
  if(R.place){ x.font = FT(600, 30); x.globalAlpha = .85; x.fillText(String(R.place).slice(0, 50), W/2, logo ? 306 : 220); x.globalAlpha = 1; }
  // carte blanche
  const top = 380; x.fillStyle = '#FFFFFF'; const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X+r, Y); x.arcTo(X+w, Y, X+w, Y+h, r); x.arcTo(X+w, Y+h, X, Y+h, r); x.arcTo(X, Y+h, X, Y, r); x.arcTo(X, Y, X+w, Y, r); x.closePath(); };
  rr(P-20, top-40, W-2*(P-20), H-top-110, 36); x.fill();
  x.textAlign = 'left'; x.fillStyle = '#141414'; x.font = FB(52); x.fillText('Reçu', P+20, top+40);
  x.textAlign = 'right'; x.fillStyle = '#1E9E63'; x.font = FT(800, 34); x.strokeStyle = '#1E9E63'; x.lineWidth = 5; rr(W-P-210, top-8, 190, 64, 14); x.stroke(); x.fillText('PAYÉ ✓', W-P-40, top+36);
  x.textAlign = 'left'; x.fillStyle = '#6B6B6B'; x.font = FT(600, 30);
  const d = new Date(b.at), when = d.toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric'}) + ' à ' + hm(b.at);
  x.fillText(`N° ${b.no||'—'} · ${when}`, P+20, top+100);
  x.fillText(b.dlv ? `Commande de ${String(b.dlv).slice(0,30)}` : (b.table ? `Table ${b.table}` : ''), P+20, top+145);
  let y = top + 200; x.strokeStyle = '#E8E2D6'; x.lineWidth = 3; x.setLineDash([12, 10]); x.beginPath(); x.moveTo(P+20, y); x.lineTo(W-P-20, y); x.stroke(); x.setLineDash([]);
  y += 70; x.font = FT(600, 36);
  lines.forEach(l=>{ x.textAlign = 'left'; x.fillStyle = '#141414'; let nm = `${l.qty}× ${l.name}`; while(x.measureText(nm).width > W-2*P-300 && nm.length > 4) nm = nm.slice(0, -2); if(nm !== `${l.qty}× ${l.name}`) nm += '…'; x.fillText(nm, P+20, y); x.textAlign = 'right'; x.font = FT(700, 36); x.fillText(F(l.qty*l.price), W-P-20, y); x.font = FT(600, 36); y += 74; });
  if(b.discount){ x.textAlign = 'left'; x.fillStyle = '#C0392B'; x.fillText('Remise', P+20, y); x.textAlign = 'right'; x.fillText('-' + F(b.discount), W-P-20, y); y += 74; }
  y += 6; x.strokeStyle = '#141414'; x.lineWidth = 4; x.beginPath(); x.moveTo(P+20, y-40); x.lineTo(W-P-20, y-40); x.stroke();
  y += 30; x.textAlign = 'left'; x.fillStyle = '#141414'; x.font = FB(54); x.fillText('Total', P+20, y); x.textAlign = 'right'; x.fillText(F(b.total), W-P-20, y);
  y += 70; x.textAlign = 'left'; x.fillStyle = '#6B6B6B'; x.font = FT(600, 32); x.fillText('Payé par ' + (MODES[b.mode] || '—'), P+20, y);
  y += 90; x.textAlign = 'center'; x.fillStyle = '#141414'; x.font = FT(700, 34); x.fillText('Merci et à bientôt !', W/2, y);
  x.fillStyle = '#9A958C'; x.font = FT(600, 26); x.fillText('Reçu électronique · propulsé par Xool · xoolapp.com', W/2, H-48);
  return await new Promise(ok=>cv.toBlob(ok, 'image/png'));
}
let RIMG = null;
async function showReceiptImage(b){
  if(!b) return; toast('Préparation du reçu…');
  const blob = await receiptBlob(b); if(!blob) return toast('Impossible de créer l’image');
  if(RIMG && RIMG.url) URL.revokeObjectURL(RIMG.url);
  const name = `recu-${(S.resto.name||'xool').toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${b.no||'x'}.png`;
  RIMG = {blob, name, url:URL.createObjectURL(blob)};
  openSheet('Votre reçu', `<img src="${RIMG.url}" alt="Reçu ${esc(b.no||'')}" style="width:100%;border-radius:14px;border:1px solid var(--line);display:block">
    <p class="muted" style="font-size:.88rem;text-align:center;margin:10px 0">Sur iPhone : touchez <b>Enregistrer</b> puis « Enregistrer l’image ». Vous pouvez aussi <b>appuyer longuement</b> sur le reçu.</p>
    <button class="btn acc block" data-rsave>📸 Enregistrer dans mes photos</button>
    <button class="btn ghost block" style="margin-top:8px" data-rshare>Envoyer par WhatsApp ou autre</button>`);
}
async function saveReceiptImage(share){
  if(!RIMG) return; const file = new File([RIMG.blob], RIMG.name, {type:'image/png'});
  try{ if(navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], title:'Reçu ' + (S.resto.name||'')}); return; } }catch(e){ if(e && e.name==='AbortError') return; }
  const a = document.createElement('a'); a.href = RIMG.url; a.download = RIMG.name; document.body.appendChild(a); a.click(); a.remove();
  toast(share ? 'Image téléchargée : envoyez-la depuis vos fichiers' : 'Reçu téléchargé ✓');
}
function billById(id){ return S.bills.find(b=>String(b.id)===String(id)); }
function shopBill(o){ const lines = o.items.map(i=>({name:i.name, qty:i.qty, price:i.price})); if(o.dlv && o.dlv.fee) lines.push({name:'Livraison', qty:1, price:o.dlv.fee});
  return {no:(o.dlv && o.dlv.no) || '', lines, discount:0, total:lines.reduce((s,l)=>s+l.qty*l.price,0), mode:o.dlv && o.dlv.paid, at:(o.dlv && o.dlv.paidAt) || o.at || now(), dlv:o.dlv && o.dlv.name, table:0}; }
document.addEventListener('click', e=>{ const b = e.target.closest('[data-rimg],[data-srimg],[data-rsave],[data-rshare]'); if(!b) return;
  if('rimg' in b.dataset) return showReceiptImage(billById(b.dataset.rimg));
  if('srimg' in b.dataset){ const o = SHOP.st[b.dataset.srimg]; if(o) showReceiptImage(shopBill(o)); return; }
  if('rsave' in b.dataset) return saveReceiptImage(false);
  if('rshare' in b.dataset) return saveReceiptImage(true);
});
