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
  return {resto:{name:'', brand:'', tagline:'', place:'', wave:'', om:'', approvalLimit:5000, email:''}, cats:[], menu:[], staff:[], tables:[],
    orders:[], bills:[], expenses:[], closings:[], events:[], approvals:[]};
}
let S = load();
function load(){ return blank(); }
function save(){ if(typeof queueSync==='function') queueSync(); render(); }
setInterval(()=>{ if(['kitchen','waiter','patron'].includes(view().v)) render(); }, 30000);

const item = id => S.menu.find(m=>m.id===id);
const staff = id => S.staff.find(s=>s.id===id);
const table = n => S.tables.find(t=>t.n===Number(n));
const roleLabel = r => ({patron:'Patron', serveur:'Serveur', cuisine:'Cuisine', caisse:'Caisse'})[r] || r;
const MODES = {cash:'Espèces', wave:'Wave', om:'Orange Money'};
const orderTotal = o => o.items.reduce((s,i)=>s + i.qty*i.price, 0);
const sessOrders = sess => S.orders.filter(o=>o.session===sess && o.status!=='annulee' && o.status!=='refusee');
function log(type, text, extra){ S.events.unshift(Object.assign({id:uid(), type, text, at:now()}, extra||{})); }
function notifyPatron(title, body){ try{ if('Notification' in window && Notification.permission==='granted' && ME && ME.role==='patron') new Notification(title, {body}); }catch(e){} }

/* ---------- Routage ---------- */
function view(){ const h = location.hash.replace(/^#\/?/, ''); const [v, a] = h.split('/'); return {v:v||'', a}; }
window.addEventListener('hashchange', ()=>{ closeSheet(); render(); });
let ME = (()=>{ try{ return JSON.parse(sessionStorage.getItem('xool-me')); }catch(e){ return null; } })();
function setMe(m){ ME = m; try{ m ? sessionStorage.setItem('xool-me', JSON.stringify(m)) : sessionStorage.removeItem('xool-me'); }catch(e){} }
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
const TBADGE = (sz=44) => `<img class="tbadge" src="logo-tandem.jpg" width="${sz}" height="${sz}" alt="Le Tandem" style="border-radius:50%;display:block">`;
const logoHTML = (dark) => S.resto.brand!=='tandem' ? `<span class="tlogo"><span><b>${esc((S.resto.name||'XOOL').toUpperCase())}</b><small>avec ${xoolLogo(dark).replace('class="logo','class="logo mini')}</small></span></span>` : `<span class="tlogo">${TBADGE(34)}<span><b>LE TANDEM</b><small>avec ${xoolLogo(dark).replace('class="logo','class="logo mini')}</small></span></span>`;
const initials = n => String(n).split(/\s+/).filter(w=>/^\p{L}/u.test(w)).map(w=>w[0]).slice(0,2).join('').toUpperCase() || '?';

function render(){
  const {v, a} = view(); if(v!=='table') document.body.classList.remove('tclient');
  const root = $('#root');
  if(v === 'table'){ if(!CLIENT.ready){ root.innerHTML = loadingHTML(CLIENT.err); return; } return renderClient(Number(a)||1, root); }
  if(!LIVE.ready) return renderGate(root);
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
    <div class="row"><span class="tablepill">🪑 Table ${n}</span>${S.resto.brand==='tandem'?'<span class="tablepill">☕ Ataya offert</span>':''}</div>
    <div class="thead">${S.resto.brand==='tandem'?TBADGE(84):''}<div class="tname">${esc((S.resto.name||'').toUpperCase())}</div><div class="ttag">${esc(S.resto.tagline||'')}</div><div class="tline"></div>${S.resto.brand==='tandem'?'<div class="tsub">Dining · Tapas · Cocktails</div>':''}</div>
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
      <div class="item"><div class="pic" style="background:${m.bg}">${m.emo}</div>
        <div><h3>${esc(m.name)}</h3>${m.desc?`<p>${esc(m.desc)}</p>`:'<p></p>'}
          <div class="row"><span class="pr num">${m.price?F(m.price):'Offert'}</span>${CART[m.id]?`<span class="qty"><button data-dec="${m.id}" aria-label="Moins">−</button><b class="num">${CART[m.id]}</b><button data-inc="${m.id}" aria-label="Plus">+</button></span>`:`<button class="add" data-inc="${m.id}">Ajouter</button>`}</div></div></div>`).join('')}</div>
    <p class="muted" style="text-align:center;font-size:.8rem;margin:26px 0 90px">Addition et reçu sur votre téléphone · zéro papier · propulsé par Xool</p>
  </div>
  ${cnt ? `<div class="cartbar"><button class="btn acc" data-cart><span>Voir ma commande · ${cnt}</span><b class="num">${F(tot)}</b></button></div>` : ''}`;
}
function clientBill(n){
  const t = table(n); const os = sessOrders(t.session).filter(o=>o.status!=='attente');
  const lines = mergeLines(os), tot = lines.reduce((s,l)=>s+l.qty*l.price,0);
  return `<div class="receipt" style="margin-top:14px;box-shadow:none;border:1px solid var(--line)"><div class="row"><b>Votre addition</b><span class="chip blue">Table ${n}</span></div>
    ${lines.map(l=>`<div class="rl"><span>${l.qty}× ${esc(l.name)}</span><b class="num">${F(l.qty*l.price)}</b></div>`).join('')}
    <div class="tot"><span>Total</span><span class="num">${F(tot)}</span></div>
    <p class="muted" style="font-size:.85rem;margin:10px 0 0">Payez en espèces au serveur, ou par <b>Wave ${esc(S.resto.wave)}</b> / <b>Orange Money ${esc(S.resto.om)}</b> (numéros du restaurant uniquement). Votre reçu s’affichera ici.</p></div>`;
}
function clientReceipt(b){
  const waTxt = `Reçu ${S.resto.name} · Table ${b.table} · ${new Date(b.at).toLocaleString('fr-FR')}\n` + b.lines.map(l=>`${l.qty}× ${l.name} : ${F(l.qty*l.price)}`).join('\n') + (b.discount?`\nRemise : -${F(b.discount)}`:'') + `\nTotal payé : ${F(b.total)} (${MODES[b.mode]})\nReçu n° ${b.no}`;
  return `<div class="receipt" style="margin-top:16px"><div class="row"><div><b>Votre reçu</b><div class="muted" style="font-size:.82rem">N° ${b.no} · ${hm(b.at)}</div></div><span class="paid">PAYÉ</span></div>
    ${b.lines.map(l=>`<div class="rl"><span>${l.qty}× ${esc(l.name)}</span><b class="num">${F(l.qty*l.price)}</b></div>`).join('')}
    ${b.discount?`<div class="rl"><span>Remise</span><b class="num">-${F(b.discount)}</b></div>`:''}
    <div class="tot"><span>Total</span><span class="num">${F(b.total)}</span></div>
    <div class="muted" style="font-size:.85rem">Payé par ${MODES[b.mode]} · Merci et à bientôt !</div>
    <a class="btn ok block" style="margin-top:12px" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waTxt)}">Recevoir mon reçu sur WhatsApp</a></div>`;
}
function mergeLines(os){ const m = {}; os.forEach(o=>o.items.forEach(i=>{ const k = i.id+'|'+i.price; m[k] = m[k] || {name:i.name, price:i.price, qty:0}; m[k].qty += i.qty; })); return Object.values(m); }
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
    <p style="text-align:center;margin-top:16px"><a href="#/" style="color:#AEB6C6">Retour</a></p>
  </div></div>`;
}
function pressKey(k){
  const v = view().v;
  if(k==='⌫'){ PIN = PIN.slice(0,-1); return render(); }
  if(!PICK){ toast('Choisissez d’abord votre nom'); return; }
  PIN += k; if(PIN.length < 4) return render();
  const s = staff(PICK);
  if(s && s.pin === PIN){ setMe({id:s.id, name:s.name, role:s.role}); log('login', `${s.name} (${roleLabel(s.role)}) s’est connecté`); PIN=''; PICK=null; TAB = {}; save();
    if(s.role==='patron' && 'Notification' in window && Notification.permission==='default') try{ Notification.requestPermission(); }catch(e){} }
  else { PIN = ''; render(); toast('Code incorrect'); if(v==='staff') log('alert', `Code incorrect tapé pour ${s?.name||'?'}`); }
}

/* ===================== Employés : serveur, cuisine, caisse ===================== */
function staffBar(){
  return `<div class="bar"><div class="wrap"><div class="who"><span class="av">${initials(ME.name)}</span><span>${esc(ME.name)}<br><small style="color:#AEB6C6;font-weight:600">${roleLabel(ME.role)} · ${esc(S.resto.name)}</small></span></div><button class="btn sm soft" data-logout>Changer d’employé</button></div></div>`;
}
function renderStaff(root){
  const r = ME.role;
  const tab = TAB.s || (r==='cuisine' ? 'kitchen' : r==='caisse' ? 'cash' : 'tables');
  const tabs = r==='serveur' ? [['tables','Tables'],['kitchen','Cuisine']] : r==='cuisine' ? [['kitchen','Commandes']] : [['cash','Encaissement'],['tables','Tables'],['expenses','Dépenses'],['close','Clôture']];
  const body = tab==='kitchen' ? viewKitchen() : tab==='cash' ? viewCash() : tab==='expenses' ? viewExpenses(false) : tab==='close' ? viewClose() : viewTables();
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
  const r = ME.role, canK = r==='cuisine' || r==='patron', canW = r!=='cuisine';
  if(st==='recue' && canK) return `<button class="btn block" data-kstart="${o.id}">▶ Commencer</button>`;
  if(st==='prep' && canK) return `<button class="btn ok block" data-kready="${o.id}">✓ C’est prêt</button>`;
  if(st==='prete' && canW) return `<button class="btn ok block" data-serve="${o.id}">🍽 Récupéré et posé à table</button>`;
  if(st==='prete') return `<div class="muted" style="font-size:.85rem;margin-top:6px;text-align:center">Le serveur vient le chercher</div>`;
  return '';
}
function viewKitchen(){
  const col = (st, title, cls) => { const os = S.orders.filter(o=>o.status===st).sort((a,b)=>a.at-b.at);
    return `<div class="kcol"><h2>${title} <span class="chip">${os.length}</span></h2>${os.map(o=>`<div class="kcard ${cls}"><div class="row"><span class="t">Table ${o.table}</span><span class="chip ${mins(o.at)>=20?'bad':''} num">${mins(o.at)} min</span></div>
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
    <label for="pdisc" style="margin-top:12px">Remise (facultatif)</label><input id="pdisc" type="number" min="0" step="100" value="${disc||''}" placeholder="0">
    <p class="muted" style="font-size:.82rem">Toute remise est signée à votre nom et signalée au patron${disc>=S.resto.approvalLimit?' ; celle-ci devra être validée par lui':''}.</p>
    <button class="btn ok block" data-paid="${n}">Encaisser ${F(tot-disc)} · ${MODES[PAY.mode]}</button>`);
}
function doPay(n){
  const t = table(n); const os = sessOrders(t.session).filter(o=>o.status!=='attente'); const lines = mergeLines(os); const tot = lines.reduce((s,l)=>s+l.qty*l.price,0);
  const disc = Math.min(tot, Math.max(0, Number($('#pdisc')?.value)||0));
  if(disc >= S.resto.approvalLimit && ME.role!=='patron'){ S.approvals.unshift({id:uid(), kind:'remise', table:n, amount:disc, reason:'Remise sur addition', by:ME.id, at:now(), status:'attente'}); log('approval', `${ME.name} demande une remise de ${F(disc)} (table ${n})`); notifyPatron('Remise à valider', `${ME.name} · ${F(disc)} · table ${n}`); PAY.discount = 0; closeSheet(); save(); toast('Remise envoyée au patron pour validation'); return; }
  const b = {id:uid(), no:'R' + String(S.bills.length + 1).padStart(4,'0'), table:n, session:t.session, lines, sub:tot, discount:disc, total:tot-disc, mode:PAY.mode, by:ME.id, at:now()};
  S.bills.push(b);
  os.forEach(o=>{ if(o.status!=='servie'){ o.status='servie'; } });
  if(disc){ log('discount', `${ME.name} a fait une remise de ${F(disc)} (table ${n})`); notifyPatron('Remise', `${ME.name} · ${F(disc)} · table ${n}`); }
  log('pay', `Table ${n} payée ${F(b.total)} en ${MODES[b.mode]} par ${ME.name}`);
  Object.assign(t, {open:false, by:null, at:null, call:false, bill:false, session:null});
  PAY = {}; closeSheet(); save(); toast('Payé ✓ Reçu envoyé sur le téléphone du client');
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
  const tab = TAB.p || 'today';
  const pend = S.approvals.filter(a=>a.status==='attente').length;
  const tabs = [['today','🏠 Accueil'],['alerts',`🔔 Alertes${pend?` <span class="nb">${pend}</span>`:''}`],['screens','👀 Resto'],['money','💰 Argent'],['settings','⚙️ Réglages']];
  const body = {today:pToday, alerts:pAlerts, live:pLive, screens:pScreens, money:pMoney, salle:()=>pIface('Salle', 'Vous voyez exactement ce que voient vos serveurs. Vous pouvez valider, annuler ou encaisser depuis chez vous.', viewTables()), cuisine:()=>pIface('Cuisine', 'L’écran de la cuisine, en direct.', viewKitchen()), caisse:()=>pIface('Caisse', 'L’écran de la caisse, en direct.', viewCash()), expenses:()=>viewExpenses(true), receipts:pReceipts, report:pReport, settings:pSettings}[tab]();
  root.innerHTML = `<div class="bar"><div class="wrap"><div class="who">${logoHTML()}<span style="color:#AEB6C6;font-weight:600;font-size:.85rem">· ${esc(S.resto.name)}</span></div><button class="btn sm soft" data-logout>Quitter</button></div></div>
  <div class="wrap"><div class="tabs">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-ptab="${k}">${l}</button>`).join('')}</div><div class="page">${body}</div></div>`;
}
function todayStats(){
  const d = dayKey(now());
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
  return `<div class="ph"><h1>Aujourd’hui</h1><p>${new Date().toLocaleDateString('fr-FR',{weekday:'long', day:'numeric', month:'long'})} · ${s.open} table${s.open>1?'s':''} en cours</p></div>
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
  const body = cur==='cuisine' ? viewKitchen() : cur==='caisse' ? viewCash() : viewTables();
  return `<div class="ph"><h1>Mon restaurant</h1><p>Vous voyez les mêmes écrans que vos employés, et vous pouvez tout faire, sans limite.</p></div>${seg('ps', [['salle','🍽 Salle'],['cuisine','👩🏾‍🍳 Cuisine'],['caisse','💵 Caisse']])}` + body.replace(/<div class="ph">[\s\S]*?<\/div>/, '');
}
function pMoney(){
  const cur = TAB.pm || 'report';
  const body = cur==='expenses' ? viewExpenses(true) : cur==='receipts' ? pReceipts() : pReport();
  return seg('pm', [['report','📩 Rapport du soir'],['expenses','🧾 Dépenses'],['receipts','📄 Reçus']]) + body;
}
function pIface(title, sub, html){ return `<div class="ph"><h1>${title}</h1><p>${sub}</p></div>` + html.replace(/<div class="ph">[\s\S]*?<\/div>/, ''); }
function pLive(){
  return `<div class="ph"><h1>En direct</h1><p>Ce qui se passe dans la salle et en cuisine, en ce moment.</p></div>${viewTablesReadonly()}<div style="margin-top:18px">${viewKitchen().replace(/<div class="ph">[\s\S]*?<\/div>/, '')}</div>`;
}
function viewTablesReadonly(){ return viewTables().replace(/<div class="ph">[\s\S]*?<\/div>/, '').replace(/data-table=/g, 'data-ptable='); }
function pReceipts(){
  const bs = S.bills.slice().sort((a,b)=>b.at-a.at).slice(0,80);
  return `<div class="ph"><h1>Reçus clients</h1><p>Tous les reçus électroniques, archivés.</p></div>
  <div class="card">${bs.length?bs.map(b=>`<div class="row" style="padding:10px 0;border-bottom:1px solid #F0ECE4"><span><b>${b.no}</b> · Table ${b.table}<br><span class="muted" style="font-size:.8rem">${new Date(b.at).toLocaleString('fr-FR')} · ${esc(staff(b.by)?.name||'')} · ${MODES[b.mode]}${b.discount?` · <span style="color:var(--bad)">remise ${F(b.discount)}</span>`:''}</span></span><b class="num">${F(b.total)}</b></div>`).join(''):'<div class="empty">Aucun reçu pour le moment.</div>'}</div>`;
}
function reportData(){ const s = todayStats(); return s; }
function pReport(){
  const s = reportData(), c = s.close;
  return `<div class="ph"><h1>Rapport du soir</h1><p>Envoyé automatiquement par e-mail et en notification à la clôture de caisse.</p></div>
  <div class="email"><div class="eh"><div style="font-size:.8rem;color:#AEB6C6">À : ${esc(S.resto.email)} · Objet</div><b>${esc(S.resto.name)} · rapport du ${new Date().toLocaleDateString('fr-FR')}${c&&gapBad(c)?` · ⚠️ écart de caisse`:''}</b></div>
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
  <div class="grid" style="margin-top:14px"><button class="btn acc" data-testnotif>Tester la notification sur ce téléphone</button>
  <p class="muted" style="font-size:.85rem;margin:0">Dans la version en ligne, ce rapport part tout seul à votre adresse e-mail à chaque clôture.</p></div>`;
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
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:10px">Le restaurant</h2><form id="restoForm" class="grid">
    <div><label for="rn">Nom</label><input id="rn" name="name" value="${esc(S.resto.name)}"></div>
    <div class="two"><div><label for="rw">Wave du restaurant</label><input id="rw" name="wave" value="${esc(S.resto.wave)}"></div><div><label for="ro">Orange Money du restaurant</label><input id="ro" name="om" value="${esc(S.resto.om)}"></div></div>
    <div class="two"><div><label for="rl">Validation patron au-delà de (F)</label><input id="rl" name="approvalLimit" type="number" min="0" step="500" value="${S.resto.approvalLimit}"></div><div><label for="re">E-mail du rapport</label><input id="re" name="email" type="email" value="${esc(S.resto.email)}"></div></div>
    <button class="btn" type="submit">Enregistrer</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">La carte</h2><p class="muted" style="margin-top:0;font-size:.88rem">Touchez « Modifier » pour changer un plat ou son prix. « Indispo » le cache du menu client.</p>
    ${S.cats.map(c=>`<div class="mcat">${esc(c)}</div>${S.menu.filter(m=>m.cat===c).map(m=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #F0ECE4"><span>${m.emo||'🍽️'} <b>${esc(m.name)}</b> <span class="muted num" style="font-size:.85rem">· ${m.price?F(m.price):'Offert'}</span></span><span style="display:flex;gap:6px"><button class="btn sm ${m.off?'':'ghost'}" data-moff="${m.id}">${m.off?'Indispo':'Dispo'}</button><button class="btn sm" data-medit="${m.id}">Modifier</button></span></div>`).join('')}`).join('')}
    <button class="btn acc" style="margin-top:12px" data-madd>➕ Ajouter un plat</button></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Tables</h2><div class="row"><span>Nombre de tables : <b class="num">${S.tables.length}</b></span><span style="display:flex;gap:6px"><button class="btn sm ghost" data-tdel>− Retirer</button><button class="btn sm" data-tadd>+ Ajouter</button></span></div></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Mon code patron</h2><form id="patronPin" class="two"><input name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Nouveau code (4 chiffres)" required><button class="btn" type="submit">Changer</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">Employés et codes personnels</h2><p class="muted" style="margin-top:0;font-size:.88rem">Chaque employé a son code : toutes ses actions sont signées.</p>
    ${S.staff.map(s=>`<div class="row" style="padding:8px 0;border-bottom:1px solid #F0ECE4"><span class="who"><span class="av">${initials(s.name)}</span><span>${esc(s.name)}<br><small class="muted">${roleLabel(s.role)}</small></span></span><span class="chip num">Code ${s.role==='patron'?'••••':s.pin}</span></div>`).join('')}
    <form id="staffForm" class="grid" style="margin-top:12px"><div class="two"><input name="name" placeholder="Nom" required maxlength="40"><select name="role"><option value="serveur">Serveur</option><option value="cuisine">Cuisine</option><option value="caisse">Caisse</option></select></div><button class="btn ghost" type="submit">Ajouter un employé</button></form></div>
  <div class="card"><h2 style="font-size:1.1rem;margin-bottom:6px">QR codes des tables</h2><p class="muted" style="margin-top:0;font-size:.88rem">À imprimer une fois en autocollant et coller sur chaque table.</p><div class="qrs" id="qrs">${S.tables.map(t=>`<div class="qr"><div class="qrbox" data-qr="${t.n}"></div><b>Table ${t.n}</b></div>`).join('')}</div></div>
  </div>`;
}
const tableURL = n => location.origin + location.pathname + '?r=' + encodeURIComponent(LIVE.slug||'') + '#/table/' + n;
function drawQRs(){
  const boxes = document.querySelectorAll('[data-qr]'); if(!boxes.length) return;
  const go = () => boxes.forEach(b=>{ if(b.dataset.done) return; b.dataset.done = 1; try{ new QRCode(b, {text:tableURL(b.dataset.qr), width:120, height:120, colorDark:'#0E1726', colorLight:'#ffffff'}); }catch(e){ b.innerHTML = `<div class="muted" style="font-size:.7rem;word-break:break-all">${esc(tableURL(b.dataset.qr))}</div>`; } });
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
  if(f.id==='restoForm'){ Object.assign(S.resto, {name:String(d.name||'').trim()||S.resto.name, wave:d.wave, om:d.om, approvalLimit:Math.max(0, +d.approvalLimit||0), email:d.email}); save(); toast('Réglages enregistrés'); return; }
  if(f.id==='staffForm'){ const name = String(d.name||'').trim(); if(!name) return; let pin; do{ pin = String(Math.floor(1000+Math.random()*9000)); }while(S.staff.some(s=>s.pin===pin));
    S.staff.push({id:uid(), name, role:d.role, pin}); save(); toast(`${name} ajouté · code ${pin}`); return; }
});



/* =====================================================================
   XOOL EN LIGNE : Supabase (plusieurs téléphones, en direct)
   ===================================================================== */
const CFG = window.XOOL_CONFIG || {};
const LIVE = {ready:false, user:null, resto:null, slug:'', err:'', busy:false};
const CLIENT = {ready:false, err:'', last:'', timer:null};
const COLL = {order:'orders', bill:'bills', expense:'expenses', closing:'closings', event:'events', approval:'approvals'};
let sb = null, SNAP = {}, SYNC_T = null, SYNCING = false, PENDING_RENDER = false;
const LIBS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.93.0/dist/umd/supabase.js', 'https://unpkg.com/@supabase/supabase-js@2.93.0/dist/umd/supabase.js'];
function loadScript(u){ return new Promise((ok, ko)=>{ const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
async function getSb(){
  if(sb) return sb;
  if(!(window.supabase && window.supabase.createClient)) for(const u of LIBS){ try{ await loadScript(u); if(window.supabase && window.supabase.createClient) break; }catch(e){} }
  if(!(window.supabase && window.supabase.createClient)) throw new Error('Failed to fetch');
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth:{persistSession:true, autoRefreshToken:true}});
  return sb;
}
function errText(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if(/Failed to fetch|NetworkError|network|TypeError/i.test(m)) return 'Pas de connexion internet. Réessayez.';
  if(/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect';
  if(/already registered|already been registered/i.test(m)) return 'Ce compte existe déjà : connectez-vous';
  if(/Password should|at least 6/i.test(m)) return 'Mot de passe : 6 caractères minimum';
  if(/Email not confirmed/i.test(m)) return 'E-mail pas encore confirmé (voir réglage Supabase)';
  if(/LIEN_DEJA_PRIS/.test(m)) return 'Ce lien de restaurant est déjà pris';
  if(/TROP_DE_COMMANDES/.test(m)) return 'Trop de commandes d’un coup : appelez le serveur';
  if(/COMMANDE_VIDE/.test(m)) return 'Ce plat n’est plus disponible';
  if(/TABLE_FERMEE/.test(m)) return 'Passez d’abord une commande';
  if(/RESTO_INTROUVABLE/.test(m)) return 'Restaurant introuvable';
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
  Object.entries(COLL).forEach(([k, arr])=>S[arr].forEach(x=>rows.push({kind:k, id:String(x.id), data:x})));
  return rows;
}
function applyRow(kind, id, data, del){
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
function queueSync(){ if(!LIVE.ready) return; clearTimeout(SYNC_T); SYNC_T = setTimeout(pushSync, 120); }
async function pushSync(){
  if(SYNCING){ SYNC_T = setTimeout(pushSync, 300); return; }
  const rows = toRows(), seen = new Set(), up = [], del = [];
  rows.forEach(r=>{ const k = r.kind+'|'+r.id, j = JSON.stringify(r.data); seen.add(k); if(SNAP[k]!==j) up.push({r, k, j}); });
  Object.keys(SNAP).forEach(k=>{ if(!seen.has(k)) del.push(k); });
  if(!up.length && !del.length) return setNet(true);
  SYNCING = true;
  try{
    for(let i=0; i<up.length; i+=40){
      const part = up.slice(i, i+40);
      const {error} = await sb.from('docs').upsert(part.map(x=>({resto_id:LIVE.resto.id, kind:x.r.kind, id:x.r.id, data:x.r.data})));
      if(error) throw error; part.forEach(x=>SNAP[x.k] = x.j);
    }
    for(const k of del){ const [kind, id] = k.split('|'); const {error} = await sb.from('docs').delete().match({resto_id:LIVE.resto.id, kind, id}); if(error) throw error; delete SNAP[k]; }
    setNet(true);
  }catch(e){ setNet(false); SYNC_T = setTimeout(pushSync, 5000); }
  finally{ SYNCING = false; }
}
function setNet(ok){ LIVE.offline = !ok; const b = document.getElementById('net'); if(b){ b.className = 'chip ' + (ok ? 'ok' : 'bad'); b.textContent = ok ? '● En ligne' : '● Hors connexion'; } }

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
      if(row.kind==='event' && ME && ME.role==='patron' && ['cancel','discount','gap','approval','alert'].includes(row.data.type) && Date.now()-row.data.at < 60000) notifyPatron('Xool', row.data.text); }
    sortAll(); liveRender();
  }).subscribe(st=>{ if(st==='SUBSCRIBED') setNet(true); if(st==='CHANNEL_ERROR'||st==='TIMED_OUT') setNet(false); });
}
async function loadAll(){
  const since = new Date(Date.now() - 40*864e5).toISOString();
  S = blank(); SNAP = {};
  const all = []; let from = 0;
  for(;;){
    const {data, error} = await sb.from('docs').select('kind,id,data,updated_at').eq('resto_id', LIVE.resto.id).or(`kind.in.(resto,menu,staff,table),updated_at.gte.${since}`).range(from, from+999);
    if(error) throw error; all.push(...data); if(data.length < 1000) break; from += 1000;
  }
  all.forEach(r=>{ SNAP[r.kind+'|'+r.id] = JSON.stringify(r.data); applyRow(r.kind, r.id, r.data, false); });
  sortAll();
}
// au retour sur l'appli (téléphone en veille), on recharge pour être sûr d'être à jour
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && LIVE.ready && view().v!=='table'){ loadAll().then(render).catch(()=>setNet(false)); } });

/* ---------- Connexion de l'appareil du restaurant ---------- */
let GATE = 'login';
function renderGate(root){
  if(LIVE.busy){ root.innerHTML = loadingHTML(LIVE.err); return; }
  const signup = GATE==='signup', create = GATE==='create';
  root.innerHTML = `<div class="login"><div class="box">
    <span class="tlogo">${xoolLogo(true)}</span>
    <h1>${create ? 'Installer le restaurant' : signup ? 'Nouveau compte restaurant' : 'Connexion du restaurant'}</h1>
    <p style="color:#AEB6C6;margin:0 0 14px">${create ? 'Dernière étape : les informations du restaurant.' : 'Une seule fois par téléphone. Ensuite, chaque employé entre avec son code personnel.'}</p>
    ${create ? `<form id="createForm" class="grid">
      <div><label for="cn">Nom du restaurant</label><input id="cn" name="name" required maxlength="60" placeholder="Le Tandem"></div>
      <div><label for="cs">Lien du menu (sans espace)</label><input id="cs" name="slug" required pattern="[a-z0-9-]{3,40}" maxlength="40" placeholder="le-tandem"></div>
      <div class="two"><div><label for="ct">Nombre de tables</label><input id="ct" name="tables" type="number" min="1" max="80" value="10" required></div><div><label for="cp">Code du patron</label><input id="cp" name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="4 chiffres"></div></div>
      <label style="display:flex;gap:8px;align-items:center;color:#AEB6C6"><input type="checkbox" name="tandem" checked style="width:auto"> Style et carte d’exemple du Tandem</label>
      <button class="btn acc block" type="submit">Créer le restaurant</button></form>`
    : `<form id="${signup?'signupForm':'loginForm'}" class="grid">
      <div><label for="le">E-mail du restaurant</label><input id="le" name="email" type="email" required autocomplete="username"></div>
      <div><label for="lp">Mot de passe</label><input id="lp" name="password" type="password" required minlength="6" autocomplete="${signup?'new-password':'current-password'}"></div>
      <button class="btn acc block" type="submit">${signup ? 'Créer le compte' : 'Se connecter'}</button></form>
      <p style="text-align:center;margin-top:14px"><button class="lnk" data-gate="${signup?'login':'signup'}">${signup ? 'J’ai déjà un compte' : 'Installer un nouveau restaurant'}</button></p>`}
    ${LIVE.err?`<p style="color:#FF8A7A;text-align:center">${esc(LIVE.err)}</p>`:''}
  </div></div>`;
}
document.addEventListener('click', e=>{ const b = e.target.closest('[data-gate]'); if(b){ GATE = b.dataset.gate; LIVE.err=''; render(); } });
document.addEventListener('submit', async e=>{
  const f = e.target; if(!['loginForm','signupForm','createForm'].includes(f.id)) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = Object.fromEntries(new FormData(f)); LIVE.err = '';
  const btn = f.querySelector('button[type=submit]'); if(btn){ btn.disabled = true; btn.textContent = 'Un instant…'; }
  try{
    await getSb();
    if(f.id==='loginForm'){ const {error} = await sb.auth.signInWithPassword({email:d.email.trim(), password:d.password}); if(error) throw error; return afterAuth(); }
    if(f.id==='signupForm'){ const {data, error} = await sb.auth.signUp({email:d.email.trim(), password:d.password}); if(error) throw error;
      if(!data.session) throw new Error('Email not confirmed'); GATE = 'create'; return render(); }
    if(f.id==='createForm'){ await createResto(d); return; }
  }catch(err){ LIVE.err = errText(err); render(); }
}, true);
function tandemMenu(){
  const c = (id, cat, name, price, emo, desc) => ({id, cat, name, price, emo, bg:'#24201A', desc});
  return {cats:['Lekk bu neex','Tapas','Fast food','Cocktails','Boissons & Ataya'], menu:[
    c('m3','Lekk bu neex','Thiéboudieune',4000,'🍛','Plat du jour'), c('m4','Lekk bu neex','Yassa poulet',3500,'🍗','Plat du jour'),
    c('m1','Tapas','Pastels au thon',2500,'🥟','6 pièces'), c('m6','Fast food','Burger Tandem',5000,'🍔','Frites maison'),
    c('m8','Cocktails','Mojito',4000,'🍹',''), c('m10','Boissons & Ataya','Eau minérale',1000,'💧',''), c('m11','Boissons & Ataya','Ataya',0,'🫖','Offert par la maison')]};
}
async function createResto(d){
  const slug = String(d.slug||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const nt = Math.min(80, Math.max(1, +d.tables||10)), isT = !!d.tandem;
  const resto = Object.assign(blank().resto, {name:String(d.name).trim(), brand:isT?'tandem':'', tagline:isT?'Restaurant · Lounge · Billard':'', place:isT?'Cité BCEAO, Nord Foire':''});
  const docs = [{kind:'resto', id:'main', data:resto}, {kind:'menu', id:'main', data:isT ? tandemMenu() : {cats:[], menu:[]}},
    {kind:'staff', id:'main', data:{list:[{id:'p', name:'Le patron', role:'patron', pin:String(d.pin)}]}}]
    .concat(Array.from({length:nt}, (_, i)=>({kind:'table', id:String(i+1), data:{n:i+1, open:false, by:null, at:null, call:false, bill:false, session:null}})));
  const {error} = await sb.rpc('xool_create_resto', {p_name:resto.name, p_slug:slug, p_docs:docs}); if(error) throw error;
  return afterAuth();
}
async function afterAuth(){
  LIVE.busy = true; render();
  try{
    const {data:u} = await sb.auth.getUser(); LIVE.user = u && u.user;
    if(!LIVE.user){ LIVE.busy = false; GATE = 'login'; return render(); }
    const {data, error} = await sb.rpc('xool_my_resto'); if(error) throw error;
    const r = Array.isArray(data) ? data[0] : data;
    if(!r){ LIVE.busy = false; GATE = 'create'; return render(); }
    LIVE.resto = r; LIVE.slug = r.slug;
    await loadAll(); subscribe(); LIVE.ready = true; LIVE.busy = false; render();
  }catch(e){ LIVE.busy = false; LIVE.err = errText(e); render(); }
}
async function liveSignOut(){
  if(!confirm('Déconnecter ce téléphone du restaurant ? Il faudra l’e-mail et le mot de passe pour revenir.')) return;
  try{ await sb.auth.signOut(); }catch(e){}
  setMe(null); LIVE.ready = false; LIVE.resto = null; S = blank(); SNAP = {}; GATE = 'login'; location.hash = '#/'; render();
}

/* ---------- Accueil de l'appareil ---------- */
function renderHome(root){
  root.innerHTML = `<div class="hub"><div class="wrap">
    <div class="row">${logoHTML()}<span class="chip ok" id="net">● En ligne</span></div>
    <h1>${esc(S.resto.name)}</h1>
    <p class="lead">Choisissez votre espace. Tous les téléphones connectés au restaurant se mettent à jour en direct.</p>
    <div class="hub-grid">
      <a class="h" href="#/staff"><em>Serveur · Cuisine · Caisse</em><b>🧑🏾‍🍳 Espace employés</b><span>Chacun entre avec son code personnel.</span></a>
      <a class="h" href="#/patron"><em>Patron</em><b>👁️ Espace patron</b><span>Rapport du jour, alertes, la carte, les employés, les QR codes.</span></a>
      <a class="h" href="${tableURL(1)}" target="_blank" rel="noopener"><em>Client</em><b>📱 Voir le menu client</b><span>Ce que voit un client en scannant la table 1.</span></a>
    </div>
    <p style="margin-top:22px"><button class="btn ghost" style="color:#fff;border-color:rgba(255,255,255,.25)" data-signout>Déconnecter ce téléphone</button></p>
  </div></div>`;
  setNet(!LIVE.offline);
}

/* ---------- Côté client (menu QR, sans compte) ---------- */
const SLUG = new URLSearchParams(location.search).get('r') || '';
function clientSessFor(n){ try{ return localStorage.getItem('xool-mysession-'+n) || ''; }catch(e){ return ''; } }
async function clientRefresh(force){
  const n = Number(view().a)||1;
  try{
    await getSb();
    const {data, error} = await sb.rpc('xool_client_state', {p_slug:SLUG, p_table:n, p_session:clientSessFor(n)});
    if(error) throw error;
    const j = JSON.stringify(data); if(!force && j===CLIENT.last && CLIENT.ready) return; CLIENT.last = j;
    S = blank(); Object.assign(S.resto, data.resto||{}); S.cats = data.cats||[]; S.menu = data.menu||[]; S.tables = [data.table]; S.orders = data.orders||[]; S.bills = data.bill ? [data.bill] : [];
    CLIENT.ready = true; CLIENT.err = ''; render();
  }catch(e){ if(!CLIENT.ready){ CLIENT.err = errText(e); render(); } }
}
async function clientOrder(n, items, note){ await getSb(); const {data, error} = await sb.rpc('xool_client_order', {p_slug:SLUG, p_table:n, p_items:items, p_note:note}); if(error) throw error; return data; }
async function clientFlag(n, flag){ await getSb(); const {error} = await sb.rpc('xool_client_flag', {p_slug:SLUG, p_table:n, p_flag:flag}); if(error) throw error; }

/* ---------- Démarrage ---------- */
(async function boot(){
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
