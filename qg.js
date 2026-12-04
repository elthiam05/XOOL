/* QG du Boss · EL THIAM — tableau de bord personnel (données enregistrées dans ce navigateur) */
'use strict';
const KEY = 'qg-boss-elthiam-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F = n => Math.round(n||0).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
const uid = () => Math.random().toString(36).slice(2, 9);
const D = 864e5, now = () => Date.now();
const dd = t => new Date(t).toLocaleDateString('fr-FR', {day:'numeric', month:'short'});
const monthStart = () => { const m = new Date(); m.setDate(1); m.setHours(0,0,0,0); return m.getTime(); };
const PLANS = {1:9900, 6:49500, 12:99000};

function seed(){
  return {goal:1000000, milliard:1000000000, video:[], comptoir:[], xool:[], prospects:[], ledger:[]};
}
let S = load();
function load(){ try{ const s = JSON.parse(localStorage.getItem(KEY)); if(s && s.ledger) return s; }catch(e){} return seed(); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} render(); }
let TAB = 'home';
const PKEY = 'qg-boss-pin';
async function hash(p){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('qg-elthiam:'+p)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
const KKEY = 'qg-boss-keep';
const qgKeep = () => { try{ return localStorage.getItem(KKEY)==='1'; }catch(e){ return false; } };
let KEEP = true;
let UNLOCKED = qgKeep() && !!localStorage.getItem(PKEY), PIN = '', PIN1 = null;
function lockScreen(){
  const has = !!localStorage.getItem(PKEY);
  const title = has ? 'Ton code secret' : (PIN1===null ? 'Choisis ton code secret' : 'Confirme ton code');
  $('#root').innerHTML = `<div class="lock"><span class="crown big2">ET</span><h1>Le QG du Boss</h1><p>${title}</p>
    <div class="dots">${[0,1,2,3].map(i=>`<i class="${PIN.length>i?'f':''}"></i>`).join('')}</div>
    <div class="pad">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(k=>k===''?'<span></span>':`<button data-k="${k}">${k}</button>`).join('')}</div>
    <label class="chk" style="color:var(--ink,#fff);margin-top:14px"><input type="checkbox" data-keep ${KEEP?'checked':''} style="width:22px;height:22px"> Rester connecté sur cet appareil</label>
    ${has?'':'<p class="muted" style="font-size:.85rem;max-width:280px;text-align:center">Ce code protège tes chiffres sur cet appareil. Ne l’oublie pas.</p>'}</div>`;
}
async function pinKey(k){
  if(k==='⌫') PIN = PIN.slice(0,-1); else if(PIN.length<4) PIN += k;
  if(PIN.length===4){
    const saved = localStorage.getItem(PKEY), h = await hash(PIN);
    if(saved){ if(h===saved){ try{ localStorage.setItem(KKEY, KEEP?'1':'0'); }catch(e){} UNLOCKED = true; PIN=''; return render(); } toast('Code incorrect'); }
    else if(PIN1===null){ PIN1 = PIN; }
    else if(PIN1===PIN){ localStorage.setItem(PKEY, h); try{ localStorage.setItem(KKEY, KEEP?'1':'0'); }catch(e){} UNLOCKED = true; PIN=''; PIN1=null; toast('Code enregistré 🔒'); return render(); }
    else { PIN1 = null; toast('Les codes ne correspondent pas'); }
    PIN = '';
  }
  lockScreen();
}
document.addEventListener('change', e=>{ if(e.target.matches && e.target.matches('[data-keep]')) KEEP = e.target.checked; });
document.addEventListener('visibilitychange', ()=>{ if(document.hidden && UNLOCKED && !qgKeep()){ UNLOCKED = false; PIN=''; closeSheet(); lockScreen(); } });

function toast(m){ const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('show'), 2400); }
function sheet(title, html){ $('#sheet').innerHTML = `<div class="sh"><h2>${title}</h2><button class="x" data-close>×</button></div>${html}`; $('#sheet').classList.add('show'); $('#scrim').classList.add('show'); }
function closeSheet(){ $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); }
function pay(src, label, amount){ S.ledger.unshift({id:uid(), at:now(), src, label, amount}); }
const wa = (phone, txt) => phone ? `https://wa.me/221${String(phone).replace(/\D/g,'')}?text=${encodeURIComponent(txt)}` : '';

/* ---------- Chiffres ---------- */
function stats(){
  const m0 = monthStart(), t = now();
  const month = S.ledger.filter(p=>p.at>=m0), life = S.ledger.reduce((s,p)=>s+p.amount,0);
  const bySrc = k => month.filter(p=>p.src===k).reduce((s,p)=>s+p.amount,0);
  const cActive = S.comptoir.filter(c=>c.status==='actif');
  const xActive = S.xool.filter(r=>r.status==='actif');
  const mrr = cActive.reduce((s,c)=>s+PLANS[c.plan]/c.plan,0) + xActive.reduce((s,r)=>s+r.price,0);
  const videoDue = S.video.filter(v=>v.status!=='annule').reduce((s,v)=>s+Math.max(0,v.total-v.paid),0);
  const lateC = S.comptoir.filter(c=>c.status==='actif' && c.nextDue<t), lateX = S.xool.filter(r=>r.status==='actif' && r.nextDue<t);
  return {month:month.reduce((s,p)=>s+p.amount,0), life, video:bySrc('video'), comptoir:bySrc('comptoir'), xool:bySrc('xool'), mrr, videoDue, lateC, lateX,
    late: lateC.reduce((s,c)=>s+PLANS[c.plan],0) + lateX.reduce((s,r)=>s+r.price,0)};
}
function todo(){
  const t = now(), L = [];
  S.video.filter(v=>v.status==='livre' && v.paid<v.total).forEach(v=>L.push({k:'video', id:v.id, txt:`Encaisser le solde : ${v.client}`, sub:`${F(v.total-v.paid)} · ${v.what}`, act:'vpay'}));
  S.video.filter(v=>['tournage','montage'].includes(v.status) && v.due<t+D).forEach(v=>L.push({k:'video', id:v.id, txt:`Livrer : ${v.client}`, sub:`${v.what} · prévu le ${dd(v.due)}`, act:'vnext'}));
  S.video.filter(v=>v.status==='tournage' && v.paid===0 && v.total>0).forEach(v=>L.push({k:'video', id:v.id, txt:`Acompte à recevoir : ${v.client}`, sub:`50 % = ${F(v.total/2)}`, act:'vdep'}));
  stats().lateC.forEach(c=>L.push({k:'comptoir', id:c.id, txt:`Comptoir en retard : ${c.name}`, sub:`${F(PLANS[c.plan])} · depuis le ${dd(c.nextDue)}`, act:'cpay', wa:wa(c.phone, `Bonjour ${c.boss||''}, c’est Comptoir. Votre abonnement est arrivé à échéance. Vous pouvez payer par Wave ou Orange Money. Merci !`)}));
  stats().lateX.forEach(r=>L.push({k:'xool', id:r.id, txt:`Xool en retard : ${r.name}`, sub:`${F(r.price)} · depuis le ${dd(r.nextDue)}`, act:'xpay', wa:wa(r.phone, `Bonjour ${r.boss||''}, c’est Xool. Votre abonnement pour ${r.name} est arrivé à échéance. Merci de régler par Wave ou Orange Money.`)}));
  S.xool.filter(r=>!r.installPaid && r.status!=='perdu').forEach(r=>L.push({k:'xool', id:r.id, txt:`Installation Xool : ${r.name}`, sub:`${F(r.install)} à encaisser`, act:'xinst'}));
  S.prospects.filter(p=>p.next<=t+D*0.5).forEach(p=>L.push({k:'prospect', id:p.id, txt:`Prospect : ${p.name}`, sub:p.note||p.what, act:'pdone'}));
  return L;
}

/* ---------- Écrans ---------- */
const SRC = {video:['🎬','Vidéo'], comptoir:['🛍️','Comptoir'], xool:['🍽️','Xool'], prospect:['🎯','Prospect']};
const VST = {devis:['Devis','blue'], tournage:['Tournage','acc'], montage:['Montage','acc'], livre:['Livré','ok'], paye:['Payé','ok'], annule:['Annulé','bad']};
const XST = {essai:['Essai','blue'], a_installer:['À installer','acc'], actif:['Actif','ok'], suspendu:['Suspendu','bad'], perdu:['Perdu','bad']};

function render(){
  if(!UNLOCKED) return lockScreen();
  const s = stats();
  const tabs = [['home','👑 Accueil'],['xool','🍽️ Xool'],['video','🎬 Vidéo'],['comptoir','🛍️ Comptoir'],['prospects','🎯 Prospects'],['money','💰 Encaissements']];
  const body = {home, video:vVideo, comptoir:vComptoir, xool:vXool, prospects:vProspects, money:vMoney}[TAB](s);
  $('#root').innerHTML = `<header class="top"><div class="wrap"><div class="brand"><span class="crown">ET</span><span><b>EL THIAM</b><small>Le QG du Boss</small></span></div>
    <div class="tools"><button class="btn sm ghost" data-lock>🔒</button><button class="btn sm ghost" data-export title="Sauvegarder">💾<span class="lbl"> Sauvegarder</span></button><label class="btn sm ghost" title="Restaurer">📂<span class="lbl"> Restaurer</span><input type="file" id="imp" accept=".json" hidden></label></div></div></header>
  <div class="wrap"><nav class="tabs">${tabs.map(([k,l])=>`<button class="${TAB===k?'on':''}" data-tab="${k}">${l}</button>`).join('')}</nav><main>${body}</main></div>`;
}
function bar(v, max){ return `<div class="bar"><i style="width:${Math.min(100, max ? 100*v/max : 0).toFixed(2)}%"></i></div>`; }
function home(s){
  const L = todo(), pctM = s.life / S.milliard * 100;
  return `<section class="hero"><div><small>${new Date().toLocaleDateString('fr-FR',{weekday:'long', day:'numeric', month:'long'})}</small><h1>Bonjour Boss 👑</h1><p>Encaissé ce mois</p><div class="big">${F(s.month)}</div>
    <div class="goal">${bar(s.month, S.goal)}<span>${Math.round(100*s.month/(S.goal||1))} % de l’objectif du mois · ${F(S.goal)} <button class="lnk" data-goal>modifier</button></span></div></div>
    <div class="road"><small>La route du milliard</small><b>${F(s.life)}</b>${bar(s.life, S.milliard)}<span>${pctM < 0.01 && s.life>0 ? '< 0,01' : pctM.toLocaleString('fr-FR',{maximumFractionDigits:2})} % de 1 000 000 000 F · chaque franc compte.</span></div></section>
  <div class="kpis">
    <div class="kpi"><small>🎬 Vidéo ce mois</small><b>${F(s.video)}</b><span>${F(s.videoDue)} restent à encaisser</span></div>
    <div class="kpi"><small>🛍️ Comptoir ce mois</small><b>${F(s.comptoir)}</b><span>${(n=>`${n} vendeur${n>1?'s':''} actif${n>1?'s':''}`)(S.comptoir.filter(c=>c.status==='actif').length)}</span></div>
    <div class="kpi"><small>🍽️ Xool ce mois</small><b>${F(s.xool)}</b><span>${(n=>`${n} restaurant${n>1?'s':''} actif${n>1?'s':''}`)(S.xool.filter(r=>r.status==='actif').length)}</span></div>
    <div class="kpi"><small>🔁 Revenus récurrents</small><b>${F(s.mrr)}</b><span>par mois (abonnements)</span></div>
  </div>
  <h2 class="h">À faire aujourd’hui ${L.length?`<span class="chip acc">${L.length}</span>`:''}</h2>
  ${L.length ? `<div class="list">${L.map(x=>`<div class="row card"><span class="ic">${SRC[x.k][0]}</span><div class="grow"><b>${esc(x.txt)}</b><small>${esc(x.sub)}</small></div>
    <div class="acts">${x.wa?`<a class="btn sm" href="${x.wa}" target="_blank" rel="noopener">💬 Relancer</a>`:''}<button class="btn sm gold" data-${x.act}="${x.id}">${({vpay:'✓ Payé', vnext:'Étape suivante', vdep:'✓ Acompte reçu', cpay:'✓ Payé', xpay:'✓ Payé', xinst:'✓ Payée', pdone:'✓ Fait'})[x.act]}</button></div></div>`).join('')}</div>` : '<div class="card empty">Rien à faire. Tout est à jour ✓</div>'}
  <h2 class="h">Derniers encaissements</h2>${ledgerHTML(S.ledger.slice(0,6))}`;
}
function ledgerHTML(list){ return list.length ? `<div class="card">${list.map(p=>`<div class="line"><span>${SRC[p.src]?.[0]||'•'} ${esc(p.label)}<small>${new Date(p.at).toLocaleDateString('fr-FR')}</small></span><b>+ ${F(p.amount)}</b></div>`).join('')}</div>` : '<div class="card empty">Aucun encaissement pour l’instant. Ils s’ajoutent tout seuls quand tu touches « Payé ».</div>'; }

function vVideo(){
  return `<div class="ph"><h1>🎬 EL THIAM Studio</h1><button class="btn gold" data-addv>➕ Nouveau projet</button></div>
  ${S.video.length ? S.video.map(v=>{ const [l,c] = VST[v.status]; const rest = Math.max(0, v.total-v.paid);
    return `<div class="card item"><div class="row"><div class="grow"><b>${esc(v.client)}</b><small>${esc(v.what)} · livraison ${dd(v.due)}</small></div><span class="chip ${c}">${l}</span></div>
    <div class="money"><span>Prix <b>${v.total?F(v.total):'à chiffrer'}</b></span><span>Reçu <b>${F(v.paid)}</b></span><span>Reste <b class="${rest?'red':''}">${F(rest)}</b></span></div>${bar(v.paid, v.total)}
    <div class="acts">${v.status!=='paye'&&v.status!=='annule'?`<button class="btn sm" data-vnext="${v.id}">Étape suivante →</button>`:''}
      ${v.paid===0&&v.total?`<button class="btn sm gold" data-vdep="${v.id}">✓ Acompte 50 %</button>`:''}
      ${rest&&v.total?`<button class="btn sm gold" data-vpay="${v.id}">✓ Tout payé</button>`:''}
      <button class="btn sm ghost" data-vedit="${v.id}">Modifier</button></div></div>`; }).join('') : '<div class="card empty">Aucun projet.</div>'}`;
}
function vComptoir(){
  const t = now();
  return `<div class="ph"><h1>🛍️ Comptoir</h1><button class="btn gold" data-addc>➕ Nouveau vendeur</button></div>
  <p class="muted">Formules : 1 mois 9 900 F · 6 mois 49 500 F · 12 mois 99 000 F.</p>
  ${S.comptoir.length ? S.comptoir.map(c=>{ const late = c.status==='actif' && c.nextDue<t;
    return `<div class="card item"><div class="row"><div class="grow"><b>${esc(c.name)}</b><small>${esc(c.boss)} · formule ${c.plan} mois (${F(PLANS[c.plan])})</small></div><span class="chip ${c.status==='actif'?(late?'bad':'ok'):'bad'}">${c.status==='actif'?(late?'En retard':'Actif'):'Suspendu'}</span></div>
    <small class="${late?'red':''}">${late?`En retard depuis le ${dd(c.nextDue)}`:`Prochain paiement le ${dd(c.nextDue)}`}</small>
    <div class="acts"><button class="btn sm gold" data-cpay="${c.id}">✓ Payé (+${c.plan} mois)</button>${late&&c.phone?`<a class="btn sm" href="${wa(c.phone,'Bonjour, c’est Comptoir. Votre abonnement est arrivé à échéance. Merci !')}" target="_blank" rel="noopener">💬 Relancer</a>`:''}
    <button class="btn sm ghost" data-ctoggle="${c.id}">${c.status==='actif'?'Suspendre':'Réactiver'}</button><button class="btn sm ghost" data-cdel="${c.id}">Retirer</button></div></div>`; }).join('') : '<div class="card empty">Aucun vendeur pour l’instant. Ajoute ton premier vendeur Comptoir.</div>'}`;
}
function vXool(){
  const t = now();
  return `<div class="ph"><h1>🍽️ Xool</h1><button class="btn gold" data-addx>➕ Nouveau restaurant</button></div>
  ${S.xool.length ? S.xool.map(r=>{ const [l,c] = XST[r.status]; const late = r.status==='actif' && r.nextDue<t;
    return `<div class="card item"><div class="row"><div class="grow"><b>${esc(r.name)}</b><small>${esc(r.area)} · ${F(r.price)}/mois · installation ${F(r.install)} ${r.installPaid?'✓ payée':'à encaisser'}</small></div><span class="chip ${late?'bad':c}">${late?'En retard':l}</span></div>
    <small class="${late?'red':''}">${r.status==='actif'?(late?`En retard depuis le ${dd(r.nextDue)}`:`Prochain paiement le ${dd(r.nextDue)}`):''}</small>
    <div class="acts">${r.status==='actif'?`<button class="btn sm gold" data-xpay="${r.id}">✓ Mois payé</button>`:`<button class="btn sm gold" data-xon="${r.id}">▶ Activer</button>`}
    ${!r.installPaid?`<button class="btn sm gold" data-xinst="${r.id}">✓ Installation payée</button>`:''}
    ${r.status==='actif'?`<button class="btn sm ghost" data-xoff="${r.id}">Suspendre</button>`:''}<button class="btn sm ghost" data-xdel="${r.id}">Retirer</button></div></div>`; }).join('') : '<div class="card empty">Aucun restaurant.</div>'}`;
}
function vProspects(){
  return `<div class="ph"><h1>🎯 Prospects</h1><button class="btn gold" data-addp>➕ Nouveau prospect</button></div>
  ${S.prospects.length ? S.prospects.slice().sort((a,b)=>a.next-b.next).map(p=>`<div class="card item"><div class="row"><div class="grow"><b>${esc(p.name)}</b><small>${esc(p.what)} · ${esc(p.note)}</small></div><span class="chip ${p.next<=now()?'acc':'blue'}">${p.next<=now()?'Aujourd’hui':dd(p.next)}</span></div>
    <div class="acts"><button class="btn sm gold" data-pwin="${p.id}">🏆 Gagné → projet vidéo</button><button class="btn sm" data-plater="${p.id}">Relancer dans 3 jours</button><button class="btn sm ghost" data-pdel="${p.id}">Perdu</button></div></div>`).join('') : '<div class="card empty">Aucun prospect.</div>'}`;
}
function vMoney(s){
  const m0 = monthStart();
  return `<div class="ph"><h1>💰 Encaissements</h1><button class="btn gold" data-addm>➕ Autre rentrée</button></div>
  <div class="kpis"><div class="kpi"><small>Ce mois</small><b>${F(s.month)}</b></div><div class="kpi"><small>Depuis le début</small><b>${F(s.life)}</b></div><div class="kpi"><small>Restent à encaisser</small><b class="red">${F(s.videoDue + s.late)}</b></div></div>
  <h2 class="h">Tout l’historique</h2>${ledgerHTML(S.ledger)}`;
}

/* ---------- Formulaires ---------- */
function formVideo(v){
  v = v || {client:'', what:'', total:'', paid:0, status:'devis', due:now()+7*D, phone:''};
  sheet(v.id?'Modifier le projet':'Nouveau projet vidéo', `<form id="fv" class="grid" data-id="${v.id||''}">
    <label>Client<input name="client" required value="${esc(v.client)}"></label>
    <label>Quoi<input name="what" placeholder="Ex. spot pub, aftermovie…" value="${esc(v.what)}"></label>
    <div class="two"><label>Prix (F)<input name="total" type="number" min="0" step="1000" value="${v.total}"></label><label>Déjà reçu (F)<input name="paid" type="number" min="0" step="1000" value="${v.paid}"></label></div>
    <div class="two"><label>Étape<select name="status">${Object.entries(VST).map(([k,[l]])=>`<option value="${k}" ${v.status===k?'selected':''}>${l}</option>`).join('')}</select></label><label>Livraison<input name="due" type="date" value="${new Date(v.due).toISOString().slice(0,10)}"></label></div>
    <label>WhatsApp du client<input name="phone" inputmode="numeric" value="${esc(v.phone)}"></label>
    <button class="btn gold" type="submit">Enregistrer</button>${v.id?`<button class="btn ghost" type="button" data-vdel="${v.id}">Supprimer ce projet</button>`:''}</form>`);
}
function formSimple(kind){
  const f = {
    c:['Nouveau vendeur Comptoir', `<label>Boutique<input name="name" required></label><label>Prénom du vendeur<input name="boss"></label><label>WhatsApp<input name="phone" inputmode="numeric"></label>
      <label>Formule<select name="plan"><option value="1">1 mois · 9 900 F</option><option value="6">6 mois · 49 500 F</option><option value="12">12 mois · 99 000 F</option></select></label><label class="chk"><input type="checkbox" name="paidnow" checked> Il a déjà payé</label>`],
    x:['Nouveau restaurant Xool', `<label>Restaurant<input name="name" required></label><div class="two"><label>Quartier<input name="area"></label><label>Patron<input name="boss"></label></div><label>WhatsApp<input name="phone" inputmode="numeric"></label>
      <div class="two"><label>Abonnement / mois (F)<input name="price" type="number" value="30000"></label><label>Installation (F)<input name="install" type="number" value="50000"></label></div>`],
    p:['Nouveau prospect', `<label>Nom<input name="name" required></label><label>Quoi<input name="what" placeholder="Ex. vidéos réseaux"></label><label>Prochaine action<input name="note" placeholder="Ex. envoyer le devis"></label><label>Quand<input name="next" type="date" value="${new Date().toISOString().slice(0,10)}"></label>`],
    m:['Autre rentrée d’argent', `<label>Libellé<input name="label" required placeholder="Ex. clipping TikTok"></label><label>Montant (F)<input name="amount" type="number" min="0" required></label><label>Activité<select name="src"><option value="video">Vidéo</option><option value="comptoir">Comptoir</option><option value="xool">Xool</option></select></label>`],
    g:['Objectif du mois', `<label>Objectif (F)<input name="goal" type="number" min="0" step="10000" value="${S.goal}"></label>`]
  }[kind];
  sheet(f[0], `<form id="f${kind}" class="grid">${f[1]}<button class="btn gold" type="submit">Enregistrer</button></form>`);
}

/* ---------- Actions ---------- */
const V = id => S.video.find(x=>x.id===id), C = id => S.comptoir.find(x=>x.id===id), X = id => S.xool.find(x=>x.id===id), P = id => S.prospects.find(x=>x.id===id);
const ORDER = ['devis','tournage','montage','livre','paye'];
document.addEventListener('click', e=>{
  const t = e.target.closest('button'); if(!t) return; const d = t.dataset;
  if(d.k!==undefined) return pinKey(d.k);
  if('lock' in d){ try{ localStorage.setItem(KKEY,'0'); }catch(e){} UNLOCKED=false; return lockScreen(); }
  if('close' in d) return closeSheet();
  if(d.tab){ TAB = d.tab; render(); window.scrollTo(0,0); return; }
  if('export' in d){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'})); a.download = `qg-boss-${new Date().toISOString().slice(0,10)}.json`; a.click(); toast('Sauvegarde téléchargée'); return; }
  if('goal' in d) return formSimple('g');
  if('addv' in d) return formVideo(); if('addc' in d) return formSimple('c'); if('addx' in d) return formSimple('x'); if('addp' in d) return formSimple('p'); if('addm' in d) return formSimple('m');
  if(d.vedit) return formVideo(V(d.vedit));
  if(d.vdel){ S.video = S.video.filter(v=>v.id!==d.vdel); closeSheet(); save(); return; }
  if(d.vnext){ const v = V(d.vnext); const i = ORDER.indexOf(v.status); v.status = ORDER[Math.min(ORDER.length-1, i+1)]; if(v.status==='paye' && v.paid<v.total){ pay('video', `${v.client} · solde`, v.total-v.paid); v.paid = v.total; } save(); toast(`${v.client} : ${VST[v.status][0]}`); return; }
  if(d.vdep){ const v = V(d.vdep); const a = Math.round(v.total/2); v.paid += a; pay('video', `${v.client} · acompte`, a); save(); toast('Acompte enregistré 💰'); return; }
  if(d.vpay){ const v = V(d.vpay); const a = v.total-v.paid; if(a>0) pay('video', `${v.client} · ${v.paid?'solde':'paiement'}`, a); v.paid = v.total; v.status = 'paye'; save(); toast('Payé 💰'); return; }
  if(d.cpay){ const c = C(d.cpay); pay('comptoir', `${c.name} · ${c.plan} mois`, PLANS[c.plan]); c.nextDue = Math.max(c.nextDue, now()) + c.plan*30*D; c.status = 'actif'; save(); toast('Abonnement Comptoir encaissé 💰'); return; }
  if(d.ctoggle){ const c = C(d.ctoggle); c.status = c.status==='actif'?'suspendu':'actif'; save(); return; }
  if(d.cdel){ S.comptoir = S.comptoir.filter(c=>c.id!==d.cdel); save(); return; }
  if(d.xpay){ const r = X(d.xpay); pay('xool', `${r.name} · abonnement`, r.price); r.nextDue = Math.max(r.nextDue, now()) + 30*D; save(); toast('Abonnement Xool encaissé 💰'); return; }
  if(d.xinst){ const r = X(d.xinst); r.installPaid = true; pay('xool', `${r.name} · installation`, r.install); save(); toast('Installation encaissée 💰'); return; }
  if(d.xon){ const r = X(d.xon); r.status = 'actif'; if(r.nextDue < now()) r.nextDue = now()+30*D; save(); return; }
  if(d.xoff){ X(d.xoff).status = 'suspendu'; save(); return; }
  if(d.xdel){ S.xool = S.xool.filter(r=>r.id!==d.xdel); save(); return; }
  if(d.pdone || d.plater){ const p = P(d.pdone||d.plater); p.next = now()+3*D; save(); toast('Prochaine relance dans 3 jours'); return; }
  if(d.pdel){ S.prospects = S.prospects.filter(p=>p.id!==d.pdel); save(); return; }
  if(d.pwin){ const p = P(d.pwin); S.prospects = S.prospects.filter(x=>x.id!==p.id); TAB = 'video'; save(); formVideo({client:p.name, what:p.what, total:'', paid:0, status:'devis', due:now()+7*D, phone:''}); toast('Bravo Boss 🏆'); return; }
});
$('#scrim').addEventListener('click', closeSheet);
document.addEventListener('submit', e=>{
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)); const num = x => Math.max(0, Number(x)||0);
  if(f.id==='fv'){ const o = {client:v.client.trim(), what:v.what.trim(), total:num(v.total), paid:num(v.paid), status:v.status, due:new Date(v.due).getTime()||now(), phone:v.phone.trim()};
    if(f.dataset.id){ const old = V(f.dataset.id); if(o.paid > old.paid) pay('video', `${o.client} · paiement`, o.paid-old.paid); Object.assign(old, o); }
    else { o.id = uid(); if(o.paid) pay('video', `${o.client} · paiement`, o.paid); S.video.unshift(o); } }
  if(f.id==='fc'){ const plan = Number(v.plan), paid = !!v.paidnow; const c = {id:uid(), name:v.name.trim(), boss:v.boss.trim(), phone:v.phone.trim(), plan, status:'actif', nextDue:now() + (paid ? plan*30*D : 0)}; S.comptoir.unshift(c); if(paid) pay('comptoir', `${c.name} · ${plan} mois`, PLANS[plan]); }
  if(f.id==='fx'){ S.xool.unshift({id:uid(), name:v.name.trim(), area:v.area.trim(), boss:v.boss.trim(), phone:v.phone.trim(), status:'a_installer', price:num(v.price), install:num(v.install), installPaid:false, nextDue:now()+30*D}); }
  if(f.id==='fp'){ S.prospects.unshift({id:uid(), name:v.name.trim(), what:v.what.trim(), note:v.note.trim(), next:new Date(v.next).getTime()||now()}); }
  if(f.id==='fm'){ pay(v.src, v.label.trim(), num(v.amount)); }
  if(f.id==='fg'){ S.goal = num(v.goal); }
  closeSheet(); save(); toast('Enregistré');
});
document.addEventListener('change', e=>{
  if(e.target.id!=='imp') return; const file = e.target.files[0]; if(!file) return;
  file.text().then(t=>{ const s = JSON.parse(t); if(!s.ledger) throw 0; S = s; save(); toast('Données restaurées'); }).catch(()=>toast('Fichier invalide'));
});
render();

if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
