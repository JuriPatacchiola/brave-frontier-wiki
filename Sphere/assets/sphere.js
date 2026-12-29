/* ==========================================================================
   SFERE: elenco, filtri e schede
   Dati: data/spheres.json (nomi, tipi, effetti) e data/sphere-craft.json
   (ricette, materiali, dove si trovano). Testi: sphere-text.js.
   Indirizzi: #30000 apre la sfera, #m10409 apre il materiale.
   ========================================================================== */
(function () {
    'use strict';

    const S = window.BFSPH;
    const { ui, pick, num, typeName, nameOf, fxGroups, fxLine, srcText } = S;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const IMG = '../img/Sphere/', DATA = '../data/';
    const STEP = 60;                       // quante sfere si aggiungono alla volta

    let db = null, craft = null, ids = [], shown = [], drawn = 0;
    const F = { q: '', type: 0, rarity: 0, version: '', origin: '', sort: 'game' };

    /* ---------- dati ---------- */
    const get = f => fetch(DATA + f).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    let craftP = null;
    const loadCraft = () => (craftP = craftP || get('sphere-craft.json').then(j => { craft = j; linkUses(); return j; }).catch(e => { craftP = null; throw e; }));

    const uses = new Map();                // materiale o sfera -> cosa si crea
    function linkUses() {
        const add = (to, list) => (list || []).forEach(([m]) => { if (!uses.has(m)) uses.set(m, []); if (!uses.get(m).includes(to)) uses.get(m).push(to); });
        Object.keys(craft.s).forEach(id => { add(id, craft.s[id].m); if (craft.s[id].me) add(id, craft.s[id].me[1]); });
        Object.keys(craft.m).forEach(id => add('m' + id, craft.m[id].m));
    }

    /* ---------- pezzi ---------- */
    const thing = id => db[id] || (craft && craft.m[id]);
    const stars = n => `<span class="sph-stars" aria-label="${n}★">${'★'.repeat(n)}</span>`;
    const typeIcon = t => (t === 99 ? '' : `<span class="sph-ti" style="--c:${t % 10};--r:${Math.floor(t / 10)}" aria-hidden="true"></span>`);
    const frameOf = (id, o) => (db[id] ? (o.t === 99 ? 7 : 3) : o.ev ? 4 : isRaid(o) ? 5 : 2);
    const isRaid = o => (o.s || []).some(s => s.t === 'raid') && !o.mp;
    const icon = (id, o, big) => `<span class="sph-ic${big ? ' is-big' : ''}"><img class="sph-ic-in" src="${IMG}${esc(o.i)}.png" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'"><img class="sph-ic-fr" src="${IMG}item_frame_${frameOf(id, o)}.png" alt="" loading="lazy" decoding="async"></span>`;
    function tags(o) {
        const t = [];
        if (o.e === 2) t.push(`<span class="sph-tag is-eu">${esc(ui('vOnlyEu'))}</span>`);
        if (o.u) t.push(`<span class="sph-tag">${esc(ui('unrelTag'))}</span>`);
        return t.join('');
    }

    /* ---------- filtri ---------- */
    let hay = new Map(), hayLang = '';
    function haystack(id) {
        if (hayLang !== S.lang()) { hay = new Map(); hayLang = S.lang(); }
        if (!hay.has(id)) {
            const o = db[id], c = craft && craft.s[id];
            const mats = c && c.m ? c.m.map(([m]) => { const x = thing(m); return x ? nameOf(x.n) + ' ' + x.n[1] : ''; }).join(' ') : '';
            hay.set(id, fold([id, o.n.filter(Boolean).join(' '), typeName(o.t), fxLine(o.fx), mats].join(' ')));
        }
        return hay.get(id);
    }
    const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
    function apply() {
        const words = fold(F.q).split(/\s+/).filter(Boolean);
        shown = ids.filter(id => {
            const o = db[id];
            if (F.type && o.t !== F.type) return false;
            if (F.rarity && o.r !== F.rarity) return false;
            if (F.version === 'g' && o.e === 2) return false;
            if (F.version === 'e' && !o.e) return false;
            if (F.version === 'eo' && o.e !== 2) return false;
            if (F.version === 'go' && o.e) return false;
            if (F.origin === 'c' && !(craft && craft.s[id].m)) return false;
            if (F.origin === 'n' && craft && craft.s[id].m) return false;
            if (F.origin === 'u' && !o.un) return false;
            if (words.length) { const h = haystack(id); if (!words.every(w => h.includes(w))) return false; }
            return true;
        });
        if (words.length) {                // prima quelle che hanno le parole nel nome
            const q = words.join(' '), rank = id => { const n = fold(nameOf(db[id].n)), e = fold(db[id].n[1]); return n === q || e === q ? 0 : n.startsWith(q) || e.startsWith(q) ? 1 : n.includes(q) || e.includes(q) ? 2 : 3; };
            const r = new Map(shown.map(id => [id, rank(id)]));
            shown.sort((a, b) => r.get(a) - r.get(b));
        }
        if (F.sort === 'name') { const co = new Intl.Collator(S.lang()); shown.sort((a, b) => co.compare(nameOf(db[a].n), nameOf(db[b].n))); }
        if (F.sort === 'rarity') shown.sort((a, b) => db[b].r - db[a].r);
        drawList(true);
    }
    const active = () => F.q || F.type || F.rarity || F.version || F.origin;

    // prime voci dei menu: dicono da sole di che filtro si tratta (come "Tutte le rarità" nella lista unità)
    const ANY = {
        rarity: ['Tutte le rarità', 'All rarities', 'Todas las rarezas', 'Toutes les raretés', '所有稀有度', 'すべてのレア度'],
        version: ['Tutte le versioni', 'All versions', 'Todas las versiones', 'Toutes les versions', '所有版本', 'すべてのバージョン'],
        origin: ['Ogni provenienza', 'Any source', 'Cualquier origen', 'Toute provenance', '所有获取方式', 'すべての入手方法'],
        name: ['Ordina per nome', 'Sort by name', 'Ordenar por nombre', 'Trier par nom', '按名称排序', '名前順'],
        byRarity: ['Ordina per rarità', 'Sort by rarity', 'Ordenar por rareza', 'Trier par rareté', '按稀有度排序', 'レア度順']
    };
    function drawTools() {
        const types = [...new Set(ids.map(id => db[id].t))].sort((a, b) => a - b);
        const opt = (v, t, sel) => `<option value="${v}"${String(sel) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
        const sel = (k, label, opts) => `<select class="fix-select" data-f="${k}" aria-label="${esc(label)}">${opts}</select>`;
        $('sphTools').innerHTML =
            `<div class="fix-row sph-row"><input type="search" class="fix-input" id="sphQ" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(ui('search'))}" aria-label="${esc(ui('search'))}" value="${esc(F.q)}">` +
            sel('rarity', ui('rarity'), opt(0, pick(ANY.rarity), F.rarity) + [1, 2, 3, 4, 5, 6, 7, 8].filter(r => ids.some(id => db[id].r === r)).map(r => opt(r, r + '★', F.rarity)).join('')) +
            sel('version', ui('version'), opt('', pick(ANY.version), F.version) + opt('g', ui('vGlobal'), F.version) + opt('e', ui('vEurope'), F.version) + opt('go', ui('vOnlyGl'), F.version) + opt('eo', ui('vOnlyEu'), F.version)) +
            sel('origin', ui('origin'), opt('', pick(ANY.origin), F.origin) + opt('c', ui('oCraft'), F.origin) + opt('n', ui('oOther'), F.origin) + opt('u', ui('oUnit'), F.origin)) +
            sel('sort', ui('sort'), opt('game', ui('sGame'), F.sort) + opt('name', pick(ANY.name), F.sort) + opt('rarity', pick(ANY.byRarity), F.sort)) + '</div>' +
            `<div class="fix-btns sph-types" role="group" aria-label="${esc(ui('type'))}"><button type="button" class="fix-btn sph-type${F.type ? '' : ' active'}" data-type="0" aria-pressed="${!F.type}">${esc(ui('all'))}</button>` +
            types.map(t => `<button type="button" class="fix-btn sph-type${F.type === t ? ' active' : ''}" data-type="${t}" aria-pressed="${F.type === t}">${typeIcon(t)}${esc(typeName(t))}</button>`).join('') + '</div>';
        $('sphReset').textContent = ui('reset');
    }

    /* ---------- elenco ---------- */
    function card(id) {
        const o = db[id];
        return `<a class="sph-card" href="#${id}" data-id="${id}">${icon(id, o)}<span class="sph-card-tx"><span class="sph-card-n">${esc(nameOf(o.n))}</span>` +
            `<span class="sph-card-m">${typeIcon(o.t)}<span>${esc(typeName(o.t))}</span>${stars(o.r)}</span>${tags(o)}` +
            `<span class="sph-card-fx">${esc(fxLine(o.fx))}</span></span></a>`;
    }
    function drawList(fresh) {
        const grid = $('sphGrid');
        if (fresh) { grid.innerHTML = ''; drawn = 0; $('sphMain').scrollTop = 0; }
        const part = shown.slice(drawn, drawn + STEP);
        grid.insertAdjacentHTML('beforeend', part.map(card).join(''));
        drawn += part.length;
        $('sphCount').textContent = shown.length === 1 ? ui('count1') : ui('count', { n: num(shown.length) });
        $('sphReset').hidden = !active();
        $('sphEnd').innerHTML = !shown.length ? `<p class="sph-none">${esc(ui('none'))}</p>` : drawn < shown.length ? `<button type="button" class="sph-more" id="sphMore">${esc(ui('more'))}</button>` : '';
    }
    // arrivando in fondo si aggiungono le altre
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (e[0].isIntersecting && db && drawn && drawn < shown.length) drawList(false); }, { root: $('sphMain'), rootMargin: '700px' }).observe($('sphEnd'));

    /* ---------- schede ---------- */
    let open = null, lastCard = null, depth = 0;
    const section = (title, body, cls) => (body ? `<section class="sph-sec${cls ? ' ' + cls : ''}"><h4>${esc(title)}</h4>${body}</section>` : '');
    const fxHtml = list => '<div class="sph-fx">' + fxGroups(list).map(g => {
        const head = [g.ls ? S.lsWord() : '', g.cond].filter(Boolean).join(' · ');
        return `<div class="sph-fg${head ? ' has-c' : ''}">${head ? `<p class="sph-fc">${esc(head)}</p>` : ''}<ul>${g.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
    }).join('') + '</div>';
    const hashOf = id => (db[id] ? id : 'm' + id);
    const matLink = ([id, q]) => { const o = thing(id); return o ? `<li><a class="sph-mat" href="#${hashOf(id)}">${icon(id, o)}<span class="sph-mat-n">${esc(nameOf(o.n))}</span><b>×${num(q)}</b></a></li>` : ''; };
    const matList = list => `<ul class="sph-mats">${list.map(matLink).join('')}</ul>`;

    // tutto quello che serve partendo da zero: le sfere e i materiali che si creano si aprono nelle loro ricette
    function fromScratch(id) {
        const c = craft.s[id], sum = new Map();
        let karma = 0, deep = false;
        const walk = (rec, times, trail) => {
            karma += rec.k * times;
            rec.m.forEach(([m, q]) => {
                const r = craft.s[m] && craft.s[m].m ? craft.s[m] : craft.m[m] && craft.m[m].m ? craft.m[m] : null;
                if (r && !trail.includes(m)) { deep = true; walk(r, times * q, trail.concat(m)); } else sum.set(m, (sum.get(m) || 0) + q * times);
            });
        };
        walk(c, 1, [id]);
        return deep ? { karma, list: [...sum].sort((a, b) => (db[b[0]] ? 1 : 0) - (db[a[0]] ? 1 : 0) || a[0] - b[0]) } : null;
    }

    const COLO = 'colo', RAID = 'raid';
    function srcList(list) {
        if (!list || !list.length) return '';
        const main = list.filter(s => s.t !== COLO && s.t !== RAID && s.t !== 'map');
        const li = t => `<li>${esc(t)}</li>`;
        let h = '<ul class="sph-src">' + [...new Set(main.map(srcText))].map(li).join('');
        const group = (k, max) => {
            const t = [...new Set(list.filter(s => s.t === k).map(srcText))];
            if (!t.length) return;
            h += t.slice(0, max).map(li).join('');
            if (t.length > max) h += `<li class="sph-rest"><details><summary>${esc(pick(['Altri {n}', '{n} more', '{n} más', '{n} de plus', '另外{n}处', '他{n}件']).replace('{n}', t.length - max))}</summary><ul class="sph-src">${t.slice(max).map(li).join('')}</ul></details></li>`;
        };
        group(COLO, 4);
        group(RAID, 5);
        return h + '</ul>';
    }
    // nomi di zone, dungeon e missioni: [inglese, italiano]
    const place = n => (!n ? '' : S.lang() === 'it' && n[1] ? n[1] : n[0]);
    function mapList(mp) {
        if (!mp || !mp.length) return '';
        const P = craft.pl;
        return '<div class="sph-map">' + mp.map(a => {
            const at = P.a[a[0]], ds = a.slice(1);
            const known = ds.filter(d => !/^x:/.test(d[0])), txt = ds.filter(d => /^x:/.test(d[0]));
            const rows = known.map(d => `<li><b>${esc(place(P.d[d[0]]))}</b>${d.length > 1 ? `<span>${d.slice(1).map(m => esc(place(P.m[m]))).join(', ')}</span>` : `<span class="is-all">${esc(ui('allMissions'))}</span>`}</li>`).join('') +
                txt.map(d => `<li><b>${esc(d[0].slice(2))}</b></li>`).join('');
            return `<div class="sph-area"><p class="sph-area-h"><span>${esc(a[0])}</span>${at ? `<a href="../Story/story.html#${esc(at[1])}/${at[0]}">${esc(ui('openStory'))}</a>` : ''}</p>${rows ? `<ul>${rows}</ul>` : `<p class="sph-area-all">${esc(ui('manyPlaces'))}</p>`}</div>`;
        }).join('') + '</div>';
    }
    function unitList(list) {
        if (!list || !list.length) return '';
        return '<ul class="sph-units">' + list.map(u => {
            const n = craft.u[u] || [];
            const name = n[S.li()] || n[1] || u;
            return `<li><a class="sph-unit" href="../Units/library-unit.html?id=${encodeURIComponent(u)}" title="${esc(name)}"><img src="../img/Unit/Squere%20Img/unit_ills_thum_${encodeURIComponent(u)}.png" alt="" loading="lazy" decoding="async"><span>${esc(name)}</span></a></li>`;
        }).join('') + '</ul>';
    }
    function usedList(id) {
        const list = uses.get(id);
        if (!list || !list.length) return '';
        const one = x => { const q = x.replace(/^m/, ''), o = thing(q); return o ? `<li><a class="sph-mat" href="#${x}">${icon(q, o)}<span class="sph-mat-n">${esc(nameOf(o.n))}</span></a></li>` : ''; };
        const first = list.slice(0, 12), rest = list.slice(12);
        return `<ul class="sph-mats">${first.map(one).join('')}</ul>` + (rest.length ? `<details class="sph-det"><summary>${esc(ui('more'))} (${rest.length})</summary><ul class="sph-mats">${rest.map(one).join('')}</ul></details>` : '');
    }

    function head(id, o, sub, isMat) {
        const i = isMat ? -1 : shown.indexOf(id), P = shown[i - 1], N = shown[i + 1];
        const nav = (to, k, ch) => (to && i >= 0 ? `<a class="sph-nav" href="#${to}" data-step="1" title="${esc(ui(k))}" aria-label="${esc(ui(k))}">${ch}</a>` : '<span class="sph-nav is-off" aria-hidden="true"></span>');
        return `<header class="sph-head">${depth > 1 ? `<button type="button" class="sph-nav" data-back title="${esc(ui('back'))}" aria-label="${esc(ui('back'))}">&#8592;</button>` : isMat ? '' : nav(P, 'prev', '&#8249;')}` +
            `${icon(id, o, true)}<div class="sph-head-tx"><h3 id="sphName">${esc(nameOf(o.n))}</h3><p class="sph-head-m">${sub}</p>${o.n[1] !== nameOf(o.n) ? `<p class="sph-alt" lang="en">${esc(o.n[1])}</p>` : ''}</div>` +
            `${isMat || depth > 1 ? '' : nav(N, 'next', '&#8250;')}<button type="button" class="sph-x" data-close title="${esc(ui('close'))}" aria-label="${esc(ui('close'))}">&times;</button></header>`;
    }
    function sphereView(id) {
        const o = db[id], c = craft.s[id];
        const sub = `${typeIcon(o.t)}<span>${esc(typeName(o.t))}</span>${stars(o.r)}${tags(o)}`;
        let left = '', right = '';
        const notes = [];
        if (o.u) notes.push(ui('unreleased'));
        if (o.t === 99) notes.push(ui('lsNote'));
        left += notes.map(t => `<p class="sph-note">${esc(t)}</p>`).join('');
        if (o.fx && o.fx.length) left += section(ui('effects'), fxHtml(o.fx));
        if (o.fe) left += section(ui('fxEu'), fxHtml(o.fe));
        if (o.gr) left += section(ui('raidFx'), fxHtml(o.gr));
        left += section(ui('units'), unitList(o.un));
        if (c.m) {
            const where = c.rn ? ui('randall') : c.l ? ui('houseLv', { n: c.l }) : ui('house');
            right += section(ui('recipe'), `<p class="sph-karma">${esc(where)} · <b>${esc(ui('karma', { n: num(c.k) }))}</b></p>${matList(c.m)}<p class="sph-tip">${esc(ui('whereMat'))}</p>` + (() => {
                const t = fromScratch(id);
                return t ? `<details class="sph-det"><summary>${esc(ui('total'))}</summary><p class="sph-karma"><b>${esc(ui('totalKarma', { n: num(t.karma) }))}</b></p>${matList(t.list)}</details>` : '';
            })());
        }
        if (c.me) right += section(ui('recipeEu'), `<p class="sph-karma"><b>${esc(ui('karma', { n: num(c.me[0]) }))}</b></p>${matList(c.me[1])}`);
        const src = srcList(c.s) + mapOf(c.s);
        if (src) right += section(ui('where'), src);
        else if (!c.m && !o.u) right += section(ui('where'), `<p class="sph-none">${esc(ui('noSrc'))}</p>`);
        right += section(ui('usedIn'), usedList(id));
        if (c.v) right += `<p class="sph-sell">${esc(ui('sell', { n: num(c.v) }))}</p>`;
        return head(id, o, sub) + `<div class="sph-body"><div class="sph-col">${left}</div><div class="sph-col">${right}</div></div>`;
    }
    const mapOf = list => mapList((list || []).filter(s => s.t === 'map').map(s => [s.a].concat(s.d ? [[s.d].concat(s.m ? [s.m] : [])] : [])));
    function matView(id) {
        const o = craft.m[id];
        let left = '', right = '';
        const src = mapList(o.mp) + srcList(o.s);
        if (o.m) left += section(ui('recipe'), `<p class="sph-karma"><b>${esc(ui('karma', { n: num(o.k) }))}</b></p>${matList(o.m)}`);
        left += section(ui('where'), src || (o.m ? '' : `<p class="sph-none">${esc(ui('noSrc'))}</p>`));
        right += section(ui('usedIn'), usedList(id));
        return head(id, o, `<span>${esc(ui(o.ev ? 'evomat' : 'material'))}</span>`, true) + `<div class="sph-body is-mat"><div class="sph-col">${left}</div><div class="sph-col">${right}</div></div>`;
    }

    const box = () => $('sphModal').querySelector('.sph-box');
    function show(key) {
        const isMat = key[0] === 'm', id = isMat ? key.slice(1) : key;
        const first = !open;
        open = key;
        $('sphModal').hidden = false;
        document.body.classList.add('sph-open');
        const draw = () => {
            if (open !== key) return;
            const ok = isMat ? craft.m[id] : db[id];
            if (!ok) { close(); return; }
            box().innerHTML = isMat ? matView(id) : sphereView(id);
            box().scrollTop = 0;
            if (first) box().focus({ preventScroll: true });
        };
        if (craft) draw();
        else {
            box().innerHTML = `<p class="sph-load">${esc(ui('loading'))}</p>`;
            loadCraft().then(draw).catch(() => { box().innerHTML = `<p class="sph-load">${esc(ui('error'))}</p><p class="sph-load"><button type="button" class="sph-more" data-close>${esc(ui('close'))}</button></p>`; });
        }
    }
    function hide() {
        if (!open) return;
        const was = open.replace(/^m/, '');
        open = null;
        depth = 0;
        $('sphModal').hidden = true;
        box().innerHTML = '';
        document.body.classList.remove('sph-open');
        const back = lastCard && lastCard.isConnected ? lastCard : document.querySelector(`.sph-card[data-id="${was}"]`);
        if (back) back.focus({ preventScroll: true });
    }
    // chiudere = tornare all'elenco, togliendo dalla cronologia le schede aperte
    let direct = false, closing = false;   // direct = la pagina è stata aperta già su una scheda
    function finish() {
        direct = closing = false;
        history.replaceState(null, '', location.pathname + location.search);
        hide();
    }
    function close() {
        if (!direct) { history.go(-depth); return; }
        if (depth > 1) { closing = true; history.go(1 - depth); } else finish();
    }
    const keyFromUrl = () => { const m = /^#(m?\d+)$/.exec(location.hash); return m ? m[1] : null; };
    function route() {
        const key = keyFromUrl();
        depth = (history.state && history.state.sph) || 0;
        if (key && (key[0] === 'm' || db[key])) show(key); else hide();
    }
    function go(key, replace) {
        if (replace) history.replaceState({ sph: depth }, '', '#' + key);
        else history.pushState({ sph: depth + 1 }, '', '#' + key);
        route();
    }
    window.addEventListener('popstate', () => { if (unitSkip) { unitSkip = false; return; } if (unitOpen) { closeUnit(false); return; } if (closing) { finish(); return; } if (db) route(); });

    /* ---------- scheda di un'unità sopra le sfere (la stessa della pagina Unità) ---------- */
    let unitBox = null, unitFrame = null, unitLoaded = false, unitWanted = null, unitOpen = false, unitSkip = false;
    function unitLayer() {
        if (unitBox) return;
        unitBox = document.createElement('div');
        unitBox.className = 'sph-unit-box';
        unitBox.hidden = true;
        unitBox.innerHTML = '<div class="sph-unit-load notranslate" role="status"><span class="sph-spin" aria-hidden="true"></span><button type="button" class="sph-x">&times;</button></div>';
        unitFrame = document.createElement('iframe');
        unitFrame.title = SiteLang.t('nav.units');
        unitFrame.src = '../Units/library-unit.html?embed=1';
        unitBox.appendChild(unitFrame);
        document.body.appendChild(unitBox);
        const x = unitBox.querySelector('.sph-x');
        x.setAttribute('aria-label', ui('close'));
        x.addEventListener('click', () => closeUnit(true));
    }
    const tell = msg => { if (unitFrame && unitFrame.contentWindow) unitFrame.contentWindow.postMessage(Object.assign({ bfUnit: 1 }, msg), '*'); };
    function openUnit(id) {
        unitLayer();
        unitWanted = String(id);
        unitBox.classList.remove('is-ready');
        unitBox.hidden = false;
        if (!unitOpen) { unitOpen = true; history.pushState({ sph: depth, unit: 1 }, '', location.href); }
        if (unitLoaded) tell({ type: 'open', id: unitWanted });
        unitFrame.focus();
    }
    function closeUnit(here) {
        if (!unitOpen) return;
        unitOpen = false;
        unitBox.hidden = true;
        if (unitLoaded) tell({ type: 'hide' });
        if (here) { unitSkip = true; history.back(); }
    }
    window.addEventListener('message', e => {
        if (!unitFrame || e.source !== unitFrame.contentWindow || !e.data || !e.data.bfUnit) return;
        if (e.data.type === 'loaded') { unitLoaded = true; if (unitOpen) tell({ type: 'open', id: unitWanted }); }
        else if (e.data.type === 'ready') { if (unitOpen) unitBox.classList.add('is-ready'); }
        else if (e.data.type === 'close' || e.data.type === 'missing') closeUnit(true);
    });

    /* ---------- comandi ---------- */
    const plainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    document.addEventListener('click', e => {
        const t = e.target.closest ? e.target : null;
        if (!t) return;
        const type = t.closest('[data-type]');
        if (type) {
            F.type = +type.dataset.type;
            document.querySelectorAll('.sph-type').forEach(b => { const on = +b.dataset.type === F.type; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
            apply();
            return;
        }
        if (t.closest('#sphReset')) { Object.assign(F, { q: '', type: 0, rarity: 0, version: '', origin: '' }); drawTools(); apply(); return; }
        if (t.closest('#sphMore')) { drawList(false); return; }
        if (t.closest('#sphRetry')) { start(); return; }
        if (t.closest('[data-back]')) { history.back(); return; }
        if (t.closest('[data-close]') || t === $('sphModal')) { close(); return; }
        if (!plainClick(e)) return;
        const unit = t.closest('.sph-unit');
        if (unit) { e.preventDefault(); openUnit(decodeURIComponent(/[?&]id=([^&]+)/.exec(unit.href)[1])); return; }
        const a = t.closest('a[href^="#"]');
        if (a && /^#m?\d+$/.test(a.getAttribute('href'))) {
            e.preventDefault();
            if (a.classList.contains('sph-card')) lastCard = a;
            go(a.getAttribute('href').slice(1), !!a.dataset.step);
        }
    });
    let typing = 0;
    document.addEventListener('input', e => {
        if (e.target.id !== 'sphQ') return;
        F.q = e.target.value;
        clearTimeout(typing);
        typing = setTimeout(apply, 140);
    });
    document.addEventListener('change', e => {
        const k = e.target.dataset && e.target.dataset.f;
        if (!k) return;
        F[k] = k === 'rarity' ? +e.target.value : e.target.value;
        apply();
    });
    document.addEventListener('keydown', e => {
        if (unitOpen) { if (e.key === 'Escape') closeUnit(true); return; }
        if (!open) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const n = box().querySelectorAll('a[data-step]'); const a = [...n].find(x => x.textContent === (e.key === 'ArrowLeft' ? '\u2039' : '\u203a')); if (a) a.click(); return; }
        if (e.key === 'Tab') {             // il tasto Tab resta dentro la scheda
            const f = [...box().querySelectorAll('a[href],button,summary')].filter(x => x.offsetParent);
            if (!f.length) return;
            const at = document.activeElement;
            if (e.shiftKey && (at === f[0] || at === box())) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && at === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
    });
    window.addEventListener('sitelanguagechange', () => {
        if (!db) return;
        drawTools();
        apply();
        if (open) show(open);
        if (unitBox && !unitOpen) { unitBox.remove(); unitBox = unitFrame = null; unitLoaded = false; }
    });

    /* ---------- avvio ---------- */
    function start() {
        $('sphEnd').innerHTML = `<p class="sph-none">${esc(ui('loading'))}</p>`;
        Promise.all([get('spheres.json'), loadCraft()]).then(([j]) => {
            db = j;
            delete db._g;                  // serve solo alla squadra
            ids = Object.keys(db).sort((a, b) => a - b);
            shown = ids.slice();
            drawTools();
            apply();
            if (keyFromUrl()) { direct = !(history.state && history.state.sph); if (direct) history.replaceState({ sph: 1 }, '', location.href); route(); }
        }).catch(() => { $('sphEnd').innerHTML = `<p class="sph-none">${esc(ui('error'))}</p><button type="button" class="sph-more" id="sphRetry">${esc(ui('retry'))}</button>`; });
    }
    start();
})();
