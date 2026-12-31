/* ==========================================================================
   EVENTI: pagina principale con i tipi di evento, una pagina per ogni tipo e
   una per ogni evento. Dati: data/events/index.json (elenco),
   data/events/<evento>.json (tutto il resto), data/events/battle/<evento>.json
   (nemici delle battaglie) e data/events/search.json (per la ricerca).
   Testi e divisione in sezioni: event-text.js.
   Indirizzi: niente = tipi di evento, #raid = quel tipo, #trigun = quell'evento.
   Boss, mostri animati, dialoghi e scheda delle unità sono gli stessi della Storia.
   ========================================================================== */
(function () {
    'use strict';
    const EV = window.BFEV;
    const DATA = '../data/story/';            // monsters.json (disegni dei mostri)
    const DATA_EV = '../data/events/';
    const IMG_BG = '../img/Arena Battle/';
    const IMG_ITEM = '../img/Sphere/';
    const IMG_MONEY = '../img/Money/';
    const IMG_MON = '../img/Monster/';
    const IMG_GEM = '../img/gem/gem.png';
    const IMG_EVENT = '../img/Event/';
    // le unità solo europee (E davanti al numero) hanno la loro cartella
    const IMG_UNIT = id => '../img/Unit/' + (/^E/.test(id) ? 'img Europe/' : '') + 'Squere Img/unit_ills_thum_' + String(id).replace('E', '') + '.png';
    const FEW = 8;                            // ricerca in tutti gli eventi: quanti se ne mostrano per ogni tipo

    const $ = id => document.getElementById(id);
    const T = (key, vars) => (window.SiteLang && window.SiteLang.t ? window.SiteLang.t(key, vars) : key);
    const siteLang = () => EV.lang();
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fmt = n => Number(n || 0).toLocaleString(siteLang());

    /* ---------- nomi nella lingua del sito (come nella Storia) ---------- */
    let curTr = {}, nameRe = null;
    function setTr(ev) {
        curTr = (ev && ev.tr && ev.tr[siteLang()]) || {};
        const keys = Object.keys(curTr.n || {}).filter(k => k.length > 3).sort((a, b) => b.length - a.length);
        nameRe = keys.length ? new RegExp('(^|[^\\w])(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w])', 'g') : null;
    }
    const trName = s => (s && curTr.n && curTr.n[s]) || s;
    const trU = u => (u && u.id && curTr.u && curTr.u[u.id]) || trName(u && u.name);
    const trI = it => (it && it.id && curTr.i && curTr.i[it.id]) || trName(it && it.name);
    const trM = m => (m && curTr.m && curTr.m[m.k]) || (m && m.name);
    const trD = d => (d && d.id != null && curTr.d && curTr.d[d.id]) || (d && d.name);
    // "Ondata 3" si scrive nella lingua del sito, gli altri nomi restano quelli del gioco
    const missionName = m => (m.wn ? EV.ui('w_' + (m.wk || 'wave'), { n: m.wn }) : m.ph ? EV.title(m.name)[0] : trM(m)) || '';

    /* ---------- elenco: dati e filtri ---------- */
    let all = [], byId = new Map(), words = null, wordsP = null, shown = [];
    const F = { q: '', cat: '', srv: '', sort: 'game' };       // cat = tipo di evento aperto ('' = pagina principale)
    const get = f => fetch(DATA_EV + f).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const nameOf = e => e.n[Math.max(0, EV.L.indexOf(siteLang()))] || e.n[1];
    const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
    const loadWords = () => (wordsP = wordsP || get('search.json').then(j => { words = {}; Object.keys(j).forEach(k => { words[k] = fold(j[k]); }); if (F.q) apply(); }).catch(() => { wordsP = null; }));
    const lastDate = e => { let d = ''; Object.values(e.d || {}).forEach(l => l.forEach(r => { const x = r[r.length - 1]; if (/^\d{4}/.test(x) && x > d) d = x; })); return d; };
    // nome corto dentro la sua sezione: "Frontier Gate · Prova di potere" -> "Prova di potere"
    function shortName(e) {
        const n = nameOf(e), p = e.place;
        if (!F.cat || !EV.cutName(p[0], p[1])) return n;
        const k = n.replace(/^[^·:：]+(?:\s·\s|:\s|：)\s*/, '');
        return k ? k.charAt(0).toUpperCase() + k.slice(1) : n;
    }
    function apply() {
        const w = fold(F.q).split(/\s+/).filter(Boolean);
        const hit = [];
        all.forEach(e => {
            if (F.cat && e.place[0] !== F.cat) return;
            if (F.cat && F.srv && !e.v.includes(F.srv)) return;
            let r = 0;
            if (w.length) {
                const n = fold(e.n.join(' ')), deep = (words && words[e.id]) || '';
                if (!w.every(x => n.includes(x) || deep.includes(x))) return;
                r = w.every(x => n.includes(x)) ? 0 : 1;      // prima chi ha le parole nel nome
            }
            hit.push([r, e]);
        });
        if (w.length) hit.sort((a, b) => a[0] - b[0]);
        shown = hit.map(x => x[1]);
        if (F.cat && F.sort === 'name') { const co = new Intl.Collator(siteLang(), { numeric: true }); shown.sort((a, b) => co.compare(nameOf(a), nameOf(b))); }
        if (F.cat && F.sort === 'date') shown.sort((a, b) => (lastDate(b) > lastDate(a) ? 1 : lastDate(b) < lastDate(a) ? -1 : 0));
        drawList();
    }

    /* ---------- battaglie vinte (su questo dispositivo) ---------- */
    const CLEARED_KEY = 'bf_event_cleared';
    function clearedSet() {
        try { return new Set(JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]').map(String)); } catch (err) { return new Set(); }
    }
    let wonBy = {};                           // quante battaglie vinte per ogni evento
    function countWon() {
        wonBy = {};
        clearedSet().forEach(x => { const k = x.split(':')[0]; wonBy[k] = (wonBy[k] || 0) + 1; });
    }
    const wonOf = e => Math.min(wonBy[e.id] || 0, e.pl || 0);
    const playText = (n, won) => (!n ? '' : won ? EV.ui('won', { n: fmt(won), m: fmt(n) }) : n === 1 ? EV.ui('toPlay1') : EV.ui('toPlay', { n: fmt(n) }));

    /* ---------- date ---------- */
    function oneDate(s) {
        const m = /^(\d{4})?-{0,2}(\d\d)-(\d\d)$/.exec(s);
        if (!m) return s;
        const d = new Date(Date.UTC(Number(m[1] || 2020), Number(m[2]) - 1, Number(m[3])));
        return new Intl.DateTimeFormat(siteLang(), Object.assign({ day: 'numeric', month: 'short', timeZone: 'UTC' }, m[1] ? { year: 'numeric' } : {})).format(d);
    }
    const range = r => r.map(oneDate).join(' – ');
    const dayName = n => new Intl.DateTimeFormat(siteLang(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + n)));
    const daysText = l => (l.length === 7 ? EV.ui('everyDay') : l.map(dayName).join(', '));
    const srvTag = v => '<span class="ev-srv is-' + v + '">' + esc(EV.ui(v)) + '</span>';
    function sizeText(e) {
        const out = [];
        if (e.m) out.push(e.m === 1 ? EV.ui('mission1') : EV.ui('missions', { n: fmt(e.m) }));
        if (e.w) out.push(e.w === 1 ? EV.ui('wave1') : EV.ui('waves', { n: fmt(e.w) }));
        if (e.s) out.push(e.s === 1 ? EV.ui('scene1') : EV.ui('scenes', { n: fmt(e.s) }));
        return out.join(' · ');
    }

    /* ---------- elenco: disegno ---------- */
    function art(e) {
        if (e.b) return '<span class="ev-art' + (e.bc ? ' is-map' : '') + '"><img src="' + esc(IMG_EVENT + e.b) + '" alt="" loading="lazy" decoding="async"></span>';
        const el = e.el ? ' is-' + String(e.el).toLowerCase() : '';
        if (!e.u) return '<span class="ev-art is-units is-text' + esc(el) + '" aria-hidden="true">' + esc(EV.sect(e.place[0])) + '</span>';
        return '<span class="ev-art is-units' + esc(el) + '">' + e.u.map(u => '<img src="' + esc(IMG_UNIT(u)) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">').join('') + '</span>';
    }
    function card(e) {
        const d = e.d && Object.values(e.d)[0];
        const when = d ? range(d[0]) : e.day ? daysText(Object.values(e.day)[0]) : '';
        const size = sizeText(e), won = wonOf(e);
        return '<a class="ev-card" href="#' + esc(e.id) + '">' + art(e) + '<span class="ev-tx"><span class="ev-n">' + esc(shortName(e)) + '</span>' +
            '<span class="ev-meta">' + e.v.map(srvTag).join('') + '</span>' +
            (size || when ? '<span class="ev-sub">' + esc([size, when].filter(Boolean).join(' · ')) + '</span>' : '') +
            (e.pl ? '<span class="ev-play' + (won ? ' is-won' : '') + '"><span aria-hidden="true">' + (won >= e.pl ? '&#10003;' : '&#9876;') + '</span> ' + esc(playText(e.pl, won)) + '</span>' : '') + '</span></a>';
    }
    // pagina principale: un riquadro per ogni tipo di evento
    function sectCard(k) {
        const list = all.filter(e => e.place[0] === k), pic = byId.get(EV.sects[k].art) || list[0];
        const n = list.reduce((s, e) => s + (e.pl || 0), 0), won = list.reduce((s, e) => s + wonOf(e), 0);
        return '<a class="ev-card ev-sect" href="#' + k + '">' + (pic ? art(pic) : '') + '<span class="ev-tx"><span class="ev-n">' + esc(EV.sect(k)) + '</span>' +
            '<span class="ev-desc">' + esc(EV.sectDesc(k)) + '</span>' +
            '<span class="ev-sub"><b>' + esc(countText(list.length)) + '</b>' + (n ? ' · ' + esc(playText(n, won)) : '') + '</span></span></a>';
    }
    const countText = n => (n === 1 ? EV.ui('count1') : EV.ui('count', { n: fmt(n) }));
    function drawTools() {
        const opt = (v, t, sel) => '<option value="' + v + '"' + (sel === v ? ' selected' : '') + '>' + esc(t) + '</option>';
        const sel = (k, label, opts) => '<select class="fix-select" data-f="' + k + '" aria-label="' + esc(label) + '">' + opts + '</select>';
        const place = F.cat ? EV.ui('search') : EV.ui('searchAll');
        const input = '<input type="search" class="fix-input" id="evQ" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="' + esc(place) + '" aria-label="' + esc(place) + '" value="' + esc(F.q) + '">';
        if (!F.cat) { $('evTools').innerHTML = '<div class="fix-row ev-row">' + input + '</div>'; return; }
        const vs = ['gl', 'eu', 'jp'].filter(v => all.some(e => e.place[0] === F.cat && e.v.includes(v)));
        const mixed = vs.length > 1 && all.some(e => e.place[0] === F.cat && e.v.length < vs.length);
        const keys = Object.keys(EV.sects), i = keys.indexOf(F.cat);
        const nav = (k, c) => (k ? '<a class="ev-nav" href="#' + k + '" aria-label="' + esc(EV.sect(k)) + '" title="' + esc(EV.sect(k)) + '">' + c + '</a>' : '<span class="ev-nav is-off" aria-hidden="true">' + c + '</span>');
        $('evTools').innerHTML = '<div class="ev-bar is-sect"><a class="ev-back" href="#" data-home="1"><span aria-hidden="true">&#8592;</span> <span>' + esc(EV.ui('kinds')) + '</span></a><h2 class="ev-title">' + esc(EV.sect(F.cat)) + '</h2><div class="ev-navs">' + nav(keys[i - 1], '&#8249;') + nav(keys[i + 1], '&#8250;') + '</div></div>' +
            '<div class="fix-row ev-row">' + input +
            (mixed ? sel('srv', EV.ui('server'), opt('', EV.ui('srvAny'), F.srv) + vs.map(v => opt(v, EV.ui(v), F.srv)).join('')) : '') +
            sel('sort', EV.ui('sort'), opt('game', EV.ui('sGame'), F.sort) + opt('date', EV.ui('sDate'), F.sort) + opt('name', EV.ui('sName'), F.sort)) + '</div>';
    }
    const gridHtml = l => '<div class="ev-grid">' + l.map(card).join('') + '</div>';
    const headLine = (t, more) => '<div class="ev-gh"><h2 class="ev-h2">' + t + '</h2>' + (more || '') + '</div>';
    function drawList() {
        const box = $('evBox');
        const filter = !!(F.q || F.srv);
        $('evReset').hidden = !filter;
        $('evReset').textContent = EV.ui('reset');
        $('evCount').textContent = countText(shown.length);
        $('evCount').parentElement.hidden = !F.cat && !F.q;
        if (!F.cat && !F.q) {
            box.innerHTML = EV.areas.map(a => headLine(esc(EV.area(a))) + '<div class="ev-grid is-sects">' + Object.keys(EV.sects).filter(k => EV.sects[k].a === a).map(sectCard).join('') + '</div>').join('');
        } else if (!shown.length) {
            box.innerHTML = '<p class="ev-none">' + esc(EV.ui('none')) + '</p>';
        } else if (!F.cat) {
            // ricerca in tutti gli eventi: i risultati restano divisi per tipo
            box.innerHTML = Object.keys(EV.sects).map(k => {
                const l = shown.filter(e => e.place[0] === k);
                if (!l.length) return '';
                return headLine('<a href="#' + k + '">' + esc(EV.sect(k)) + '</a> <small>' + fmt(l.length) + '</small>', l.length > FEW ? '<button type="button" class="ev-more" data-all="' + k + '">' + esc(EV.ui('allOf', { n: fmt(l.length) })) + '</button>' : '') + gridHtml(l.slice(0, FEW));
            }).join('');
        } else if (F.sort !== 'game' || F.q) {
            box.innerHTML = gridHtml(shown);
        } else {
            const groups = [];
            shown.forEach(e => { let g = groups.find(x => x[0] === e.place[1]); if (!g) { g = [e.place[1], []]; groups.push(g); } g[1].push(e); });
            box.innerHTML = groups.length < 2 ? gridHtml(shown) : groups.map(g => (g[0] ? headLine(esc(EV.group(g[0])) + ' <small>' + fmt(g[1].length) + '</small>') : '') + gridHtml(g[1])).join('');
        }
    }

    /* ---------- pezzi: unità, oggetti, premi ---------- */
    let reg = [];                             // missioni dell'evento aperto (per la scheda dei boss)
    const chip = (label, n, isHtml) => '<span class="story-chip"><span class="story-chip-label notranslate">' + (isHtml ? label : esc(label)) + '</span><b class="notranslate">' + fmt(n) + '</b></span>';
    function unitHtml(u, extra) {
        const src = u.img === 1 ? IMG_UNIT(u.id) : u.img;
        if (!src && !trU(u) && !(u.ids && u.ids.length)) return '';       // il nome è già scritto accanto
        const ex = [extra, u.x > 1 ? '×' + u.x : '', u.n ? '×' + fmt(u.n) : ''].filter(Boolean).join(' · ');
        const inner = (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" onerror="this.remove()">' : '') +
            (!src && u.ids && u.ids.length ? '<canvas class="story-mon" data-mon="' + esc(u.ids[0]) + '" data-max="40" data-maxw="56" role="img" aria-label="' + esc(u.name) + '"></canvas>' : '') +
            '<span class="story-icon-name notranslate">' + esc(trU(u) || '?') + '</span>' + (ex ? '<span class="story-icon-extra notranslate">' + esc(ex) + '</span>' : '');
        return u.id && src && !u.nl
            ? '<a class="story-icon story-unit" href="../Units/library-unit.html?id=' + encodeURIComponent(u.id) + '">' + inner + '</a>'
            : '<span class="story-icon story-unit">' + inner + '</span>';
    }
    function itemHtml(it) {
        const from = it.from === 'Boss' ? T('story.boss') : it.from;
        const extra = [it.n ? '×' + fmt(it.n) : '', from ? T('story.from') + ' ' + from : ''].filter(Boolean).join(' · ');
        const nm = trI(it), alt = !it.id && nm === it.name ? EV.title(nm) : [nm, true];      // "Punti Onore", "Summon Ticket"…
        return '<span class="story-icon story-item">' + (it.img ? '<img src="' + IMG_ITEM + esc(it.img) + '.png" alt="" loading="lazy" onerror="this.remove()">' : '') +
            '<span class="story-icon-name' + (alt[1] ? ' notranslate' : '') + '">' + esc(alt[0]) + '</span>' + (extra ? '<span class="story-icon-extra notranslate">' + esc(extra) + '</span>' : '') + '</span>';
    }
    const gemHtml = n => '<span class="story-icon story-item story-gem"><span class="story-gem-pic" aria-hidden="true"><img src="' + IMG_GEM + '" alt="" loading="lazy"></span><span class="story-icon-name notranslate">' + esc(T('story.gems')) + '</span><span class="story-icon-extra notranslate">×' + fmt(n) + '</span></span>';
    const coinHtml = (k, n) => '<span class="story-icon story-item"><img src="' + IMG_MONEY + (k === 'zel' ? 'Zell' : 'Karma') + '.png" alt=""><span class="story-icon-name notranslate">' + (k === 'zel' ? 'Zel' : 'Karma') + '</span>' + (n ? '<span class="story-icon-extra notranslate">' + fmt(n) + '</span>' : '') + '</span>';
    const xpHtml = n => '<span class="story-icon story-item"><span class="story-icon-name notranslate">EXP</span><span class="story-icon-extra notranslate">' + fmt(n) + '</span></span>';
    function bonusHtml(b) {
        if (b.t === 'gem') return gemHtml(b.n);
        if (b.t === 'zel' || b.t === 'karma') return coinHtml(b.t, b.n);
        if (b.t === 'unit') return unitHtml({ id: b.id, name: b.name, img: b.img, nl: b.nl, n: b.n > 1 ? b.n : 0 });
        return itemHtml({ id: b.id, name: b.name, img: b.img, n: b.n > 1 ? b.n : 0 });
    }
    // un insieme di premi: gemme, zel, karma, unità, oggetti
    const LOTS = 24;
    function bag(c) {
        const l = [];
        if (c.g) l.push(gemHtml(c.g));
        if (c.zel) l.push(coinHtml('zel', c.zel));
        if (c.karma) l.push(coinHtml('karma', c.karma));
        if (c.xp) l.push(xpHtml(c.xp));
        (c.u || []).forEach(u => l.push(unitHtml(u)));
        (c.i || []).forEach(i => l.push(itemHtml(i)));
        if (!l.length) return '';
        if (l.length <= LOTS + 6) return '<div class="story-icons">' + l.join('') + '</div>';
        return '<div class="story-icons">' + l.slice(0, LOTS).join('') + '</div><details class="ev-lots"><summary class="notranslate">' + esc(EV.ui('showAll', { n: fmt(l.length) })) + '</summary><div class="story-icons">' + l.slice(LOTS).join('') + '</div></details>';
    }

    /* ---------- regole della missione ---------- */
    function rulesHtml(list) {
        if (!list || !list.length) return '';
        const prize = [], out = [];
        list.forEach(r => {
            if (r.k === 'rew') { if (r.g) prize.push(gemHtml(r.g)); if (r.zel) prize.push(coinHtml('zel', r.zel)); if (r.karma) prize.push(coinHtml('karma', r.karma)); return; }
            if (r.k === 'rewI') { (r.u || []).forEach(u => prize.push(unitHtml(u))); (r.i || []).forEach(i => prize.push(itemHtml(i))); return; }
            const who = (r.u || []).map(u => unitHtml(u)).join('');
            if (r.k === 'squad') { out.push('<li><b>' + esc(EV.rule('squad', { n: r.n })) + '</b>: ' + (r.s === 'summoner' ? esc(EV.rule('summoner')) : '<span class="story-icons">' + who + '</span>') + '</li>'); return; }
            if (who) { out.push('<li><b>' + esc(EV.rule(r.k)) + '</b>: <span class="story-icons">' + who + '</span></li>'); return; }
            const n = r.n == null ? '' : Number.isInteger(r.n) ? fmt(r.n) : Number(r.n).toLocaleString(siteLang(), { maximumFractionDigits: 2 });
            out.push('<li>' + esc(EV.rule(r.k, { n, b: r.b, s: trName(r.s), e: r.e && typeof r.e === 'string' ? elName(r.e) : '' })) + '</li>');
        });
        return (prize.length ? '<div class="story-block"><span class="story-label notranslate">' + esc(EV.rule('rew')) + '</span><div class="story-icons">' + prize.join('') + '</div></div>' : '') +
            (out.length ? '<div class="story-block"><span class="story-label notranslate">' + esc(EV.ui('rules')) + '</span><ul class="ev-rules notranslate">' + out.join('') + '</ul></div>' : '');
    }

    /* ---------- battaglie dell'evento: pulsanti "Gioca" ----------
       j.pl = battaglie pronte (k = missione, w = gruppo di ondate, p = boss con più fasi, a = sfide dell'Arena, r = ricostruite),
       j.pe = quelle con i nemici ricostruiti */
    let runs = {};                            // battaglia -> titolo
    const can = ref => !!(data && data.pl && data.pl.includes(ref));
    function playHtml(ref, label, title) {
        if (!can(ref)) return '';
        if (title) runs[ref] = title;
        return '<div class="story-play-row"><button type="button" class="story-play-btn notranslate" data-run="' + ref + '"><span class="story-play-btn-icon" aria-hidden="true">&#9654;</span>' + esc(label) + '</button>' +
            '<span class="story-cleared notranslate"' + (cleared.has(current + ':' + ref) ? '' : ' hidden') + ' data-cleared="' + esc(current + ':' + ref) + '">&#10003; ' + esc(T('story.cleared')) + '</span>' +
            (data.pe && data.pe.includes(ref) && ref[0] === 'k' ? '<span class="ev-est notranslate">' + esc(EV.ui('est')) + '</span>' : '') + '</div>';
    }
    let cleared = new Set();

    /* ---------- missioni ---------- */
    const sceneBtn = ev => (file, name) => {
        const sc = ev.scenes && ev.scenes[file];
        if (!sc) return '';
        return '<button type="button" class="story-scene-btn" data-scene="' + esc(file) + '" data-name="' + esc(name) + '"><span class="story-scene-icon" aria-hidden="true">&#9654;</span><span class="notranslate">' + esc(T('story.read')) + '</span>' + (sc.title ? '<span class="story-scene-title">' + esc(sc.title) + '</span>' : '') + '</button>';
    };
    const monsHtml = m => (m.monsters || []).map(x => '<span class="story-icon story-unit story-mon-icon">' +
        (x.ids && x.ids.length ? '<canvas class="story-mon" data-mon="' + esc(x.ids[0]) + '" data-max="40" data-maxw="56" role="img" aria-label="' + esc(x.name) + '"></canvas>' : '') +
        '<span class="story-icon-name notranslate">' + esc(trName(x.name)) + '</span>' + (x.hp || x.x > 1 ? '<span class="story-icon-extra notranslate">' + [x.x > 1 ? '×' + x.x : '', x.hp ? 'HP ' + fmt(x.hp) : ''].filter(Boolean).join(' · ') + '</span>' : '') + '</span>').join('');
    function fightBtn(m) {
        if (!m.fight) return '';
        reg.push(m);
        return '<button type="button" class="story-fight-btn notranslate" data-reg="' + (reg.length - 1) + '"><span class="story-fight-btn-icon" aria-hidden="true">&#9876;</span>' + esc(T('story.abilities')) + '</button>';
    }
    function missionHtml(m, btn) {
        let h = '<article class="story-mission"><h5' + (m.ph && !EV.title(m.name)[1] ? '' : ' class="notranslate"') + '>' + esc(missionName(m)) + '</h5>';
        if (m.desc) h += '<p class="story-mission-desc">' + esc(m.desc) + '</p>';
        let st = '';
        if (m.energy != null && !m.ph) st += chip(T('story.energy'), m.energy);
        if (m.battles) st += chip(T('story.battles'), m.battles);
        if (m.xp) st += chip('EXP', m.xp);
        if (m.zel) st += chip('<img src="' + IMG_MONEY + 'Zell.png" alt="Zel">', m.zel, true);
        if (m.karma) st += chip('<img src="' + IMG_MONEY + 'Karma.png" alt="Karma">', m.karma, true);
        if (st) h += '<div class="story-mission-stats">' + st + '</div>';
        if (m.ph) h += playHtml('p' + m.k, EV.ui('playBoss'), missionName(m)); else h += playHtml('k' + m.k, T('story.play'), missionName(m));
        if (m.bonus && m.bonus.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.reward')) + '</span><div class="story-icons">' + m.bonus.map(bonusHtml).join('') + '</div></div>';
        h += rulesHtml(m.rul);
        const mons = monsHtml(m), fb = fightBtn(m);
        if ((m.boss && m.boss.length) || mons) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.boss')) + '</span><div class="story-icons">' + mons + (m.boss || []).map(b => unitHtml(b, b.hp ? 'HP ' + fmt(b.hp) : '')).join('') + fb + '</div></div>';
        else if (fb) h += '<div class="story-block">' + fb + '</div>';
        if (m.capture && m.capture.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.capture')) + '</span><div class="story-icons">' + m.capture.map(c => unitHtml(c, c.rate ? c.rate + '%' : '')).join('') + '</div></div>';
        if (m.drops && m.drops.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.drops')) + '</span><div class="story-icons">' + m.drops.map(itemHtml).join('') + '</div></div>';
        if (m.scenes && m.scenes.length) h += '<div class="story-scenes">' + m.scenes.map(f => btn(f, missionName(m))).join('') + '</div>';
        return h + '</article>';
    }
    // le ondate: una riga per ogni gruppo di nemici che può uscire
    function wavesHtml(list, title) {
        const groups = [];
        list.forEach(m => {
            const key = (m.wk || '') + '|' + (m.wn || m.name), g = groups[groups.length - 1];
            if (g && g.key === key && m.alt > 1) g.list.push(m); else groups.push({ key, list: [m] });
        });
        return playHtml('w' + list[0].k, EV.ui('playWaves'), title || nameOf(byId.get(current))) + '<div class="ev-waves">' + groups.map(g => '<div class="ev-wave"><h5' + (g.list[0].wn ? ' class="notranslate"' : '') + '>' + esc(missionName(g.list[0])) + '</h5><div class="ev-wave-in">' + g.list.map((m, i) =>
            '<div class="ev-opt">' + (g.list.length > 1 ? '<span class="ev-opt-n notranslate">' + esc(EV.ui('option', { n: i + 1 })) + '</span>' : '') +
            '<div class="story-icons">' + monsHtml(m) + (m.boss || []).map(b => unitHtml(b, b.hp ? 'HP ' + fmt(b.hp) : '')).join('') + fightBtn(m) + '</div>' + rulesHtml(m.rul) + '</div>').join('') + '</div></div>').join('') + '</div>';
    }
    function dungeonHtml(d, btn, open) {
        const ms = d.missions || [];
        const en = ms.map(m => m.energy).filter(n => n != null);
        const a = en.length ? Math.min(...en) : null, b = en.length ? Math.max(...en) : null;
        let h = '<details class="story-dungeon"' + (open ? ' open' : '') + '><summary>' +
            (d.bg ? '<span class="story-dungeon-thumb" style="background-image:url(&quot;' + esc(IMG_BG + d.bg) + '&quot;)" aria-hidden="true"></span>' : '') +
            '<span class="story-dungeon-title"><span class="story-dungeon-name notranslate">' + esc(trD(d)) + '</span><span class="story-dungeon-sub notranslate">' + esc(!ms.length ? '' : ms.length === 1 ? EV.ui('mission1') : EV.ui('missions', { n: ms.length })) +
            (a != null ? ' · ' + esc(T('story.energy')) + ' ' + (a === b ? a : a + '–' + b) : '') + '</span></span><span class="story-dungeon-arrow" aria-hidden="true"></span></summary><div class="story-dungeon-body">';
        if (d.start && d.start.length) h += '<div class="story-scenes">' + d.start.map(f => btn(f, trD(d))).join('') + '</div>';
        h += ms.map(m => missionHtml(m, btn)).join('');
        const dr = (k, l) => (l && l.length ? '<div class="story-block"><span class="story-label notranslate">' + esc(T(k)) + '</span><div class="story-icons">' + l.map(itemHtml).join('') + '</div></div>' : '');
        const all = dr('story.drops', d.drops) + dr('story.dropsRare', d.dropsRare);
        if (all) h += '<div class="story-dungeon-drops">' + all + '</div>';
        return h + '</div></details>';
    }

    /* ---------- tabelle e altri blocchi ---------- */
    const ROWS = 40;
    function cellHtml(c) {
        const parts = [];
        if (c.el) parts.push(c.el.map(elChip).join(' '));
        const b = bag(c);
        if (b) parts.push(b);
        if (c.s) { const n = EV.title(c.s), l = n[0].split(' · '); parts.push('<span class="ev-cell' + (n[1] ? ' notranslate' : '') + '">' + (l.length > 2 ? l.map(esc).join('<br>') : esc(n[0])) + '</span>'); }
        if (c.nd) parts.push('<span class="ev-need notranslate">' + esc(EV.ui('needs', { s: trName(c.nd) })) + '</span>');
        if (c.fx) parts.push('<div class="sbm-fxs notranslate">' + c.fx.map(fxChip).join('') + '</div>');
        return parts.join('');
    }
    function tableHtml(t) {
        const head = t.h && t.h.length ? '<thead><tr>' + t.h.map(h => { const x = EV.title(h); return '<th scope="col"' + (x[1] ? ' class="notranslate"' : '') + '>' + esc(x[0]) + '</th>'; }).join('') + '</tr></thead>' : '';
        const row = r => '<tr>' + r.map(c => { const g = c.h ? 'th' : 'td'; return '<' + g + (c.rs ? ' rowspan="' + c.rs + '"' : '') + (c.cs ? ' colspan="' + c.cs + '"' : '') + '>' + cellHtml(c) + '</' + g + '>'; }).join('') + '</tr>';
        const span = t.r.some(r => r.some(c => c.rs));
        const wrap = b => '<div class="ev-table-wrap" tabindex="0"><table class="ev-table">' + head + '<tbody>' + b + '</tbody></table></div>';
        if (t.r.length <= ROWS + 10 || span) return wrap(t.r.map(row).join(''));
        return wrap(t.r.slice(0, ROWS).map(row).join('')) + '<details class="ev-lots"><summary class="notranslate">' + esc(EV.ui('showAll', { n: fmt(t.r.length) })) + '</summary>' + wrap(t.r.slice(ROWS).map(row).join('')) + '</details>';
    }
    const medal = a => '<li class="ev-ach is-' + esc(a.k) + '"><b class="notranslate">' + esc(EV.medal(a.k)) + ' ' + a.n + '</b> <span>' + esc(a.s) + '</span></li>';
    function blockHtml(b, btn, title) {
        if (b.m) return b.m[0] && b.m[0].wv ? wavesHtml(b.m, title) : b.m.map(m => missionHtml(m, btn)).join('');
        if (b.tab) return tableHtml(b.tab);
        if (b.il) return bag(b.il);
        if (b.rul) return '<div class="story-mission ev-box">' + rulesHtml(b.rul) + '</div>';
        if (b.ach) return '<ul class="ev-achs">' + b.ach.map(medal).join('') + '</ul>';
        if (b.as) return '<div class="ev-assist"><h5 class="notranslate">' + esc(EV.ui('assist')) + '</h5><div class="sbm-grid">' + b.as.map(skillCard).join('') + '</div></div>';
        return '';
    }
    const secTitle = t => { const n = trName(t); return n && n !== t ? [n, true] : EV.title(t); };   // il nome di un boss o un titolo
    function sectionsHtml(list, btn, alone) {
        // le sezioni grandi si aprono e si chiudono; quelle sotto stanno dentro
        const groups = [];
        list.forEach(s => { const g = groups[groups.length - 1]; if (g && s.lv > g[0].lv && g[0].lv > 1) g.push(s); else groups.push([s]); });
        const inside = s => (s.b || []).map(b => blockHtml(b, btn, secTitle(s.t)[0])).join('');
        const only = s => s.b && s.b.length === 1 && s.b[0].m && s.b[0].m.length === 1 && s.b[0].m[0].ph;       // il titolo è già quello della missione
        return groups.map((g, i) => {
            const t = secTitle(g[0].t), cls = t[1] ? ' notranslate' : '';
            const body = inside(g[0]) + g.slice(1).map(s => { const x = secTitle(s.t); return (x[0] && !only(s) ? '<h4 class="ev-h' + (x[1] ? ' notranslate' : '') + '">' + esc(x[0]) + '</h4>' : '') + inside(s); }).join('');
            if (!t[0]) return body ? '<section class="ev-sec">' + body + '</section>' : '';
            if (!body) return '<h3 class="ev-h3' + cls + '">' + esc(t[0]) + '</h3>';
            const open = (alone && i < 2) || groups.length <= 3;
            return '<details class="story-dungeon ev-group"' + (open ? ' open' : '') + '><summary><span class="story-dungeon-title"><span class="story-dungeon-name' + cls + '">' + esc(t[0]) + '</span></span><span class="story-dungeon-arrow" aria-hidden="true"></span></summary><div class="story-dungeon-body">' + body + '</div></details>';
        }).join('');
    }

    /* ---------- pagina di un evento ---------- */
    const events = new Map();
    let current = null, data = null;
    const tops = {};                          // dove si era arrivati in ogni pagina
    const loadEvent = id => { if (!events.has(id)) { const p = get(encodeURIComponent(id) + '.json'); p.catch(() => events.delete(id)); events.set(id, p); } return events.get(id); };
    function drawBar(e) {
        const list = F.cat && shown.includes(e) ? shown : all.filter(x => x.place[0] === e.place[0]), i = list.indexOf(e), a = list[i - 1], b = list[i + 1];
        const nav = (x, k, c) => (x ? '<a class="ev-nav" href="#' + esc(x.id) + '" aria-label="' + esc(EV.ui(k) + ': ' + nameOf(x)) + '" title="' + esc(nameOf(x)) + '">' + c + '</a>' : '<span class="ev-nav is-off" aria-hidden="true">' + c + '</span>');
        $('evBar').innerHTML = '<a class="ev-back" href="#' + esc(e.place[0]) + '"><span aria-hidden="true">&#8592;</span> <span>' + esc(EV.sect(e.place[0])) + '</span></a><h2 class="ev-title">' + esc(nameOf(e)) + '</h2><div class="ev-navs">' + nav(a, 'prev', '&#8249;') + nav(b, 'next', '&#8250;') + '</div>';
    }
    function headHtml(e) {
        const rows = [];
        Object.keys(e.d || {}).forEach(v => rows.push([EV.ui('when') + (Object.keys(e.d).length > 1 && EV.ui(v) !== v ? ' (' + EV.ui(v) + ')' : ''), e.d[v].map(range).join(' · ')]));
        Object.keys(e.day || {}).forEach(v => rows.push([EV.ui('days') + (Object.keys(e.day).length > 1 ? ' (' + EV.ui(v) + ')' : ''), daysText(e.day[v])]));
        return '<header class="ev-head notranslate">' + (e.b ? '<img class="ev-banner' + (e.bc ? ' is-map' : '') + '" src="' + esc(IMG_EVENT + e.b) + '" alt="">' : '') + '<div class="ev-head-tx"><div class="ev-meta">' + e.v.map(srvTag).join('') + (e.el ? elChip(e.el) : '') + '</div>' +
            (sizeText(e) ? '<p class="ev-size">' + esc(sizeText(e)) + '</p>' : '') + rows.map(r => '<p class="ev-when"><b>' + esc(r[0]) + '</b> ' + esc(r[1]) + '</p>').join('') + '</div></header>';
    }
    // calendario dei giornalieri: ogni giorno con i suoi dungeon (dai dati dell'elenco)
    function weekHtml() {
        const list = all.filter(e => e.c === 'daily' && e.id !== 'daily-overview'), link = l => '<div class="ev-links">' + l.map(e => '<a href="#' + esc(e.id) + '">' + esc(nameOf(e)) + '</a>').join('') + '</div>';
        const row = (h, l) => (l.length ? '<tr><th scope="row">' + esc(h) + '</th><td>' + link(l) + '</td></tr>' : '');
        const has = (e, v, f) => e.day && e.day[v] && f(e.day[v]);
        const table = (v, more) => '<h3 class="ev-h3">' + esc(EV.ui(v)) + '</h3><div class="ev-table-wrap"><table class="ev-table ev-week"><tbody>' +
            [1, 2, 3, 4, 5, 6, 0].map(n => row(dayName(n), list.filter(e => has(e, v, d => d.length < 7 && d.includes(n))))).join('') + row(EV.ui('everyDay'), list.filter(e => has(e, v, d => d.length === 7))) + more + '</tbody></table></div>';
        return '<div class="notranslate">' + table('gl', row(EV.ui('otherDaily'), list.filter(e => !e.day))) + table('eu', '') + '</div>';
    }
    // in cima: la prossima battaglia da vincere e, per Arena ed eventi senza nemici scritti, l'elenco delle battaglie
    function playBox(e, j) {
        const pl = j.pl || [];
        if (!pl.length) return ['gifts', 'bazaar'].includes(e.place[0]) ? '<p class="ev-few notranslate">' + esc(EV.ui('noFight')) + '</p>' : '';
        const own = pl.filter(r => r[0] === 'a' || r[0] === 'r'), won = pl.filter(r => cleared.has(e.id + ':' + r)).length;
        const prog = '<p class="ev-won notranslate" id="evWon"' + (won ? '' : ' hidden') + '>' + esc(EV.ui('won', { n: fmt(won), m: fmt(pl.length) })) + '</p>';
        if (own.length) {
            return '<section class="ev-runs"><h3 class="ev-h3 notranslate">' + esc(EV.ui('battles')) + '</h3><p class="ev-runs-note notranslate">' + esc(EV.ui(own[0][0] === 'a' ? 'arenaR' : 'estR')) + '</p>' +
                own.map(r => { const t = EV.ui('run_' + r[0], { n: r.slice(1) }); return playHtml(r, EV.ui('play') + ' · ' + t, nameOf(e) + ' · ' + t); }).join('') + prog + '</section>';
        }
        return '<div class="ev-next" id="evNext"></div>' + prog;
    }
    // "Gioca: <missione>": la prima non ancora vinta
    function drawNext() {
        const box = $('evNext');
        cleared = clearedSet();
        const pl = (data && data.pl) || [], order = [...document.querySelectorAll('#evOne .story-play-btn[data-run]')].map(b => b.dataset.run).filter(r => pl.includes(r));
        const won = pl.filter(r => cleared.has(current + ':' + r)).length, w = $('evWon');
        if (w) { w.hidden = !won; w.textContent = EV.ui('won', { n: fmt(won), m: fmt(pl.length) }); }
        document.querySelectorAll('#evOne .story-cleared[data-cleared]').forEach(el => { el.hidden = !cleared.has(el.dataset.cleared); });
        if (!box) return;
        const r = order.find(x => !cleared.has(current + ':' + x)) || order[0];
        box.innerHTML = r ? '<button type="button" class="story-play-btn ev-big notranslate" data-run="' + r + '"><span class="story-play-btn-icon" aria-hidden="true">&#9654;</span><span>' + esc(EV.ui('next1', { s: runs[r] || nameOf(byId.get(current)) })) + '</span></button>' : '';
    }
    function drawEvent(e, j) {
        reg = [];
        runs = {};
        cleared = clearedSet();
        setTr(j);
        const btn = sceneBtn(j), dun = (j.dun || []).filter(d => (d.missions && d.missions.length) || (d.start && d.start.length)), sec = j.sec || [];
        const box = $('evOne');
        let h = headHtml(e);
        if (e.few) h += '<p class="ev-few notranslate">' + esc(EV.ui('few')) + '</p>';
        h += playBox(e, j);
        if (e.id === 'daily-overview') h += weekHtml();
        if (dun.length) h += '<div class="ev-dungeons">' + dun.map(d => dungeonHtml(d, btn, dun.length === 1)).join('') + '</div>';
        if (sec.length) h += '<div class="ev-sections">' + sectionsHtml(sec, btn, !dun.length) + '</div>';
        box.innerHTML = h;
        drawNext();
        lazyMonsters(box);
    }
    // i mostri dentro le parti chiuse si preparano solo quando si aprono
    function lazyMonsters(box) {
        const mount = root => root.querySelectorAll('canvas.story-mon').forEach(c => { if (!c.closest('details:not([open])')) mountMonster(c); });
        mount(box);
        box.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (d.open) mount(d); }));
    }
    // la pagina aperta: '' = tipi di evento, un tipo, oppure un evento
    let view = null;
    // ogni pagina si ricorda la sua ricerca e i suoi filtri
    const kept = {};
    function setCat(c) {
        if (F.cat != null) kept[F.cat] = { q: F.q, srv: F.srv, sort: F.sort };
        Object.assign(F, { q: '', srv: '', sort: 'game' }, kept[c], { cat: c });
        if (F.q) loadWords();
    }
    function leave() { if (view != null) tops[view] = $('evMain').scrollTop; }
    function showEvent(id) {
        const e = byId.get(id);
        if (current === id && data) return;
        leave();
        view = id;
        if (F.cat !== e.place[0]) { setCat(e.place[0]); drawTools(); apply(); }
        current = id; data = null;
        document.body.classList.add('ev-open');
        $('evList').hidden = true;
        const box = $('evOne');
        box.hidden = false;
        box.innerHTML = '<p class="story-loading notranslate">' + esc(T('story.loading')) + '</p>';
        $('evMain').scrollTop = 0;
        drawBar(e);
        document.title = nameOf(e) + ' - Brave Frontier';
        loadEvent(id).then(j => {
            if (current !== id) return;
            data = j;
            drawEvent(e, j);
        }).catch(err => { console.error(err); if (current === id) box.innerHTML = headHtml(e) + '<p class="story-error notranslate">' + esc(EV.ui('openErr')) + '</p>'; });
    }
    function showList(cat) {
        const fresh = view !== cat;
        if (fresh) leave();
        view = cat;
        current = null; data = null;
        document.body.classList.remove('ev-open');
        $('evOne').hidden = true;
        $('evOne').innerHTML = '';
        $('evList').hidden = false;
        if (cat !== F.cat) setCat(cat);
        countWon();
        drawTools();
        apply();
        document.title = (cat ? EV.sect(cat) : T('nav.events')) + ' - Brave Frontier';
        if (fresh) $('evMain').scrollTop = tops[cat] || 0;
    }
    function route() {
        const h = decodeURIComponent(location.hash.slice(1));
        if (byId.has(h)) showEvent(h);
        else showList(EV.sects[h] ? h : '');
    }

    /* ---------- battaglia ----------
       Team/team.html?event=<evento>&run=<battaglia> in una finestra a tutto schermo, come le missioni della Storia.
       Le battaglie vinte si ricordano su questo dispositivo (localStorage "bf_event_cleared"). */
    let battleBox = null, battleFrom = null;
    // musica e suoni (sound.js) solo durante la partita: begin() quando si preme Gioca, end() quando si chiude
    const sound = fn => { (window.BFSoundQ = window.BFSoundQ || []).push(fn); };
    function openBattle(ref, from) {
        if (!can(ref)) return;
        sound(s => s.begin());
        battleFrom = from || document.activeElement;
        if (!battleBox) {
            battleBox = document.createElement('div');
            battleBox.className = 'story-battle';
            battleBox.setAttribute('role', 'dialog');
            battleBox.setAttribute('aria-modal', 'true');
            battleBox.innerHTML = '<iframe class="story-battle-frame" title="" allow="autoplay; fullscreen"></iframe>';
            document.body.appendChild(battleBox);
        }
        const frame = battleBox.querySelector('iframe');
        frame.title = T('story.play');
        frame.src = '../Team/team.html?event=' + encodeURIComponent(current) + '&run=' + ref + '&t=' + encodeURIComponent(runs[ref] || nameOf(byId.get(current)));
        battleBox.hidden = false;
        document.documentElement.classList.add('story-battle-open');
        setTimeout(() => { try { frame.focus(); } catch (err) { /* niente */ } }, 50);
    }
    function closeBattle() {
        if (!battleBox || battleBox.hidden) return;
        battleBox.hidden = true;
        battleBox.querySelector('iframe').src = 'about:blank';
        document.documentElement.classList.remove('story-battle-open');
        sound(s => s.end());
        if (current) drawNext();
        if (battleFrom && battleFrom.isConnected && battleFrom.focus) { try { battleFrom.focus({ preventScroll: true }); } catch (err) { /* niente */ } }
    }
    window.addEventListener('message', ev => {
        if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'bf-mission') return;
        if (ev.data.action === 'close') closeBattle();
    });

    /* ---------- vita e abilità dei boss (come nella Storia) ---------- */
    const keyOf = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const pct = n => (Math.round(Number(n) * 10) / 10) + '%';
    const STATUS = ['poison', 'weaken', 'sick', 'injury', 'curse', 'paralysis'];
    const stName = k => T('story.st.' + k);
    // effetti di un'abilità (dati del gioco) -> pezzi di testo nella lingua del sito
    function skillParts(sk) {
        const parts = [];
        if (sk.h) parts.push(T('story.hits', { n: sk.h }));
        (sk.e || []).forEach(e => {
            if (e['bb atk%'] != null) parts.push(T('story.power', { n: e['bb atk%'] }));
            if (e['bb dmg%']) parts.push(T('story.dmgMod', { n: (e['bb dmg%'] > 0 ? '+' : '') + e['bb dmg%'] }));
            if (e['random attack']) parts.push(T('story.random'));
            if (e['heal low'] != null) parts.push(T('story.heal', { a: fmt(e['heal low']), b: fmt(e['heal high']) }));
            if (e['gradual heal low'] != null) parts.push(T('story.regen', { a: fmt(e['gradual heal low']), b: fmt(e['gradual heal high']), t: e['gradual heal turns'] || 1 }));
            const buffs = [];
            if (e['atk% buff']) buffs.push('ATK +' + pct(e['atk% buff']));
            if (e['def% buff']) buffs.push('DEF +' + pct(e['def% buff']));
            if (buffs.length) parts.push(buffs.join(', ') + (e['buff turns'] ? ' ' + T('story.turns', { n: e['buff turns'] }) : ''));
            STATUS.forEach(k => { if (e[k + '%']) parts.push(stName(k) + ' ' + pct(e[k + '%'])); });
            if (e['remove all status ailments']) parts.push(T('story.cure'));
        });
        return parts;
    }
    // quando usa un'abilità (le regole della sua IA)
    const TARGETS = ['hp_max', 'hp_min', 'weakness', 'bb_100pr', 'atk_max', 'atk_min', 'def_min', 'hp_50pr_over', 'hp_50pr_under'];
    function ruleText(r) {
        const parts = [];
        (r.c || []).forEach(([type, v]) => {
            if (type === 'hp_pr_under') parts.push(T('story.ai.hpUnder', { n: v }));
            else if (type === 'hp_pr_over') parts.push(T('story.ai.hpOver', { n: v }));
            else if (type === 'actbetween') parts.push(T('story.ai.every', { n: v }));
            else if (type === 'act') parts.push(T('story.ai.turn', { n: v }));
            else if (type === 'limited_act') parts.push(Number(v) === 1 ? T('story.ai.once') : T('story.ai.limited', { n: v }));
            else if (type === 'party_members') parts.push(T('story.ai.party', { n: v }));
        });
        if (r.p != null && r.p < 100) parts.push(T('story.ai.chance', { n: Math.round(r.p * 10) / 10 }));
        if (r.t && TARGETS.includes(r.t)) parts.push(T('story.tg.' + r.t));
        return parts.join(' · ') || T('story.ai.always');
    }
    function passiveText(p) {
        const out = [];
        const inflict = STATUS.filter(k => p[k + '%']).map(k => stName(k) + ' ' + pct(p[k + '%']));
        if (inflict.length) out.push(T('story.pas.inflict', { list: inflict.join(', ') }));
        if (p['dmg reduction%']) out.push(T('story.pas.reduce', { c: p['dmg reduction chance%'] || 100, n: p['dmg reduction%'] }));
        if (p['atk% buff'] && p['hp below % buff requirement']) out.push(T('story.pas.lowHp', { n: p['atk% buff'], h: p['hp below % buff requirement'] }));
        else if (p['atk% buff']) out.push('ATK +' + pct(p['atk% buff']));
        if (p['def% buff']) out.push('DEF +' + pct(p['def% buff']));
        if (p['ignore def%']) out.push(T('story.pas.ignoreDef', { n: p['ignore def%'] }));
        if (p['turn heal low'] != null) out.push(T('story.pas.turnHeal', { a: fmt(p['turn heal low']), b: fmt(p['turn heal high']) }));
        if (p['hp drain chance%']) out.push(T('story.pas.drain', { c: p['hp drain chance%'], a: p['hp drain% low'], b: p['hp drain% high'] }));
        if (p['first x turns']) {
            const w = [];
            if (p['first x turns atk%']) w.push('ATK +' + pct(p['first x turns atk%']));
            if (p['first x turns def%']) w.push('DEF +' + pct(p['first x turns def%']));
            out.push(T('story.pas.firstTurns', { t: p['first x turns'], what: w.join(', ') }));
        }
        const known = /^(poison|weaken|sick|injury|curse|paralysis)%$|^dmg reduction|^atk% buff$|^hp below|^def% buff$|^ignore def|^turn heal|^rec% added|^hp drain|^first x turns/;
        Object.keys(p).filter(k => !known.test(k)).forEach(k => out.push(k + ': ' + p[k]));
        return out;
    }
    const elChip = e => '<span class="story-el notranslate story-el-' + esc(String(e).toLowerCase()) + '">' + esc(T('element.' + String(e).toLowerCase())) + '</span>';
    function statChip(label, n) {
        return n == null ? '' : '<span class="story-chip"><span class="story-chip-label notranslate">' + esc(label) + '</span><b class="notranslate">' + fmt(n) + '</b></span>';
    }
    // note del wiki (in inglese: le traduce Google come gli altri testi del gioco)
    function noteText(t) {
        let h = esc(t).replace(/\{el:(\w+)\}/g, (x, e) => elChip(e));
        if (nameRe) h = h.replace(nameRe, (x, pre, nm) => pre + '<span class="notranslate">' + esc(curTr.n[nm]) + '</span>');
        const lang = (window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it';
        if (lang === 'it') {
            // in italiano: "barrier" (la vita viola che assorbe i danni) = "scudo", e "boss" resta "boss"
            h = h.replace(/\bbarriers?\b/gi, w => '<span class="notranslate">' + (/s$/i.test(w) ? 'scudi' : 'scudo') + '</span>');
            h = h.replace(/\bboss(es)?\b/gi, '<span class="notranslate">boss</span>');
        }
        return h;
    }
    /* ---------- finestra "Vita e abilità" del boss ----------
       In alto i boss della missione (se sono più di uno si sceglie quale
       vedere); per ogni boss: disegno, elemento, HP/ATK/DEF, stati, abilità
       (ognuna con quando la usa) e note; in fondo le note della missione. */
    let fightBox = null, fightState = null, fightBack = null;
    function fightLayer() {
        if (fightBox) return fightBox;
        fightBox = document.createElement('div');
        fightBox.className = 'sbm';
        fightBox.hidden = true;
        fightBox.setAttribute('role', 'dialog');
        fightBox.setAttribute('aria-modal', 'true');
        fightBox.innerHTML = '<div class="sbm-box"><div class="sbm-top"><div class="sbm-tabs" role="tablist"></div>' +
            '<button type="button" class="sbm-close notranslate">&times;</button></div><div class="sbm-body"></div></div>';
        document.body.appendChild(fightBox);
        fightBox.querySelector('.sbm-close').addEventListener('click', closeFight);
        fightBox.addEventListener('click', e => {
            if (e.target === fightBox) { closeFight(); return; }
            const tab = e.target.closest('.sbm-tab');
            if (tab) { fightState.i = Number(tab.dataset.i); drawFight(); tab.focus(); }
        });
        // frecce sinistra/destra tra i boss
        fightBox.addEventListener('keydown', e => {
            const tab = e.target.closest && e.target.closest('.sbm-tab');
            if (!tab || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            const n = fightState.m.fight.b.length;
            fightState.i = (fightState.i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
            drawFight();
            const now = fightBox.querySelector('.sbm-tab.active');
            if (now) now.focus();
            e.preventDefault();
        });
        return fightBox;
    }
    function openFight(m, dungeonName, wanted) {
        fightLayer();
        const bosses = (m.fight && m.fight.b) || [];
        const k = keyOf(wanted);
        const i = Math.max(0, bosses.findIndex(b => keyOf(b.name) === k));
        fightState = { m, dungeonName, i };
        fightBack = document.activeElement;
        fightBox.hidden = false;
        document.body.classList.add('story-modal-open');
        drawFight();
        fightBox.querySelector('.sbm-close').focus({ preventScroll: true });
    }
    function closeFight() {
        if (!fightBox || fightBox.hidden) return;
        fightBox.hidden = true;
        fightBox.querySelector('.sbm-body').innerHTML = '';
        document.body.classList.remove('story-modal-open');
        if (fightBack && fightBack.isConnected && fightBack.focus) fightBack.focus({ preventScroll: true });
    }
    // quando la usa: le condizioni del wiki (w) o le regole dell'IA del gioco (ai)
    function trigBadge(t) {
        let txt, cls;
        if (t.t === 'every') { txt = t.n == 1 ? T('story.trig.everyTurn') : T('story.ai.every', { n: t.n }); cls = 'is-turn'; }
        else if (t.t === 'phase') { txt = T('story.trig.phase', { n: t.n }); cls = 'is-next'; }
        else if (t.t === 'turn') { txt = T('story.ai.turn', { n: t.n }); cls = 'is-turn'; }
        else if (t.t === 'turnEvery') { txt = T('story.trig.turnEvery', { n: t.n, m: t.m }); cls = 'is-turn'; }
        else if (t.t === 'hpUnder') {
            txt = T('story.ai.hpUnder', { n: t.n }) + (t.k ? ' (' + T('story.trig.nth', { n: t.k }) + ')' : '') + (t.before ? ', ' + T('story.trig.before', { n: t.before }) : '');
            cls = 'is-hp';
        }
        else if (t.t === 'hpOver') { txt = T('story.ai.hpOver', { n: t.n }); cls = 'is-hp'; }
        else if (t.t === 'next') { txt = T('story.trig.next'); cls = 'is-next'; }
        else if (t.t === 'firstHit') { txt = T('story.trig.firstHit'); cls = 'is-hit'; }
        else if (t.t === 'attacked') { txt = T('story.trig.attacked'); cls = 'is-hit'; }
        else if (t.t === 'odd' || t.t === 'even') { txt = T('story.trig.' + t.t); cls = 'is-turn'; }
        else if (t.t === 'max') { txt = t.n == 1 ? T('story.ai.once') : T('story.ai.limited', { n: t.n }); cls = 'is-chance'; }
        else if (t.t === 'ifStatus') { txt = T('story.trig.ifStatus', { st: stName(t.s) }); cls = 'is-hit'; }
        else if (t.t === 'lowDmg' || t.t === 'onUbb' || t.t === 'onDeath') { txt = T('story.trig.' + t.t); cls = 'is-hit'; }
        else if (t.t === 'after') { txt = T('story.trig.after', { s: t.s }); cls = 'is-next'; }
        else if (EV.trig(t.t)) {
            txt = EV.trig(t.t, { n: t.n, m: t.m, s: t.t === 'afterKO' ? trName(t.s) : t.s, e: t.e ? elName(t.e) : '' });
            cls = t.t === 'turns' || t.t === 'turnList' || t.t === 'later' || t.t === 'endTurn' ? 'is-turn' : t.t === 'random' || t.t === 'often' ? 'is-chance' : t.t === 'afterKO' || t.t === 'otherKO' || t.t === 'alone' || t.t === 'waves' ? 'is-next' : 'is-hit';
        }
        else if (t.s) return '<span class="sbm-when is-raw">' + noteText(t.s) + '</span>';
        else { txt = T('story.trig.special'); cls = 'is-raw'; }
        return '<span class="sbm-when notranslate ' + cls + '">' + esc(txt) + '</span>';
    }
    function ruleBadge(r) {
        const hp = (r.c || []).some(c => c[0] === 'hp_pr_under' || c[0] === 'hp_pr_over');
        const turn = (r.c || []).some(c => c[0] === 'actbetween' || c[0] === 'act');
        return '<span class="sbm-when notranslate ' + (hp ? 'is-hp' : turn ? 'is-turn' : 'is-chance') + '">' + esc(ruleText(r)) + '</span>';
    }
    function statusChips(list) {
        return list.map(x => {
            const k = String(x).toLowerCase();
            return STATUS.includes(k) ? '<span class="sbm-st notranslate">' + esc(stName(k)) + '</span>' : '';
        }).join('');
    }
    // un effetto (dati nostri) -> etichetta colorata nella lingua del sito
    const FX_GROUP = {
        idle: 'atk', normal: 'atk', hits: 'atk', times: 'atk', str: 'atk', pow: 'atk', el: 'atk', curEl: 'atk', aoe: 'atk', st: 'atk', rand: 'atk', pos: 'atk', crit: 'atk', bbAmp: 'atk', hpLost: 'atk',
        hpDmg: 'dmg', fixed: 'dmg', base: 'dmg', hpTo1: 'dmg', lethal: 'dmg', nonLethal: 'dmg', instaKO: 'dmg', big: 'dmg',
        status: 'debuff', resDown: 'debuff', dot: 'debuff', down: 'debuff', bbAtkDown: 'debuff', wipe: 'debuff', bbDown: 'debuff', bcDrain: 'debuff', bbRateDown: 'debuff', bcDown: 'debuff', bcDropDown: 'debuff', lsNull: 'debuff', mark: 'debuff',
        buff: 'buff', convert: 'buff', ignoreDef: 'buff', extraHits: 'buff', extraAttack: 'buff', allEl: 'buff', addEl: 'buff', setEl: 'buff', maxHp: 'buff', bbFill: 'buff', odFill: 'buff', angelIdol: 'buff', revive: 'buff', statusNull: 'buff',
        mitig: 'def', dotMitig: 'def', dmgTo1: 'def', barrier: 'def', reflect: 'def', bcRes: 'def',
        heal: 'heal', regen: 'heal', drain: 'heal', cure: 'heal',
        pierce: 'atk', spark: 'atk', koAll: 'dmg', koOf: 'dmg', koAlly: 'dmg', selfDmg: 'dmg', summon: 'buff', leave: 'info', useBB: 'tip', bbToWin: 'tip', guardN: 'tip', guardRest: 'tip', normalRest: 'tip',
        attackN: 'tip', guardTip: 'tip', mitigTip: 'tip', ubbTurn: 'tip', spamBB: 'atk', bbEvery: 'atk'
    };
    const elName = e => T('element.' + String(e).toLowerCase());
    const statName = (s, e) => s === 'atk' || s === 'def' || s === 'rec' ? s.toUpperCase() : s === 'elDmg' ? T('fx.stat.elDmg', { e: elName(e) }) : s === 'maxHp' ? EV.obj('maxHp') : T('fx.stat.' + s);
    const span = (a, b) => (a != null && b != null && a !== b) ? fmt(a) + '–' + fmt(b) : fmt(a != null ? a : b);
    function fxText(f) {
        const k = f.k;
        switch (k) {
            case 'hits': return T('story.hits', { n: f.n });
            case 'str': return T('fx.str.' + (f.s === 'strong' ? 'powerful' : f.s));
            case 'pow': return T('story.power', { n: f.n });
            case 'el': return T('fx.el', { list: (f.e || []).map(elName).join(', ') });
            case 'rand': return T('story.random');
            case 'bbDown': return f.n >= 100 ? T('fx.bbEmpty') : T('fx.bbDown', { n: f.n });
            case 'times': case 'fixed': case 'base': case 'crit': case 'bbAmp': case 'dot': case 'bbRateDown': case 'bcDown':
            case 'bcDropDown': case 'maxHp': case 'odFill': case 'dotMitig': case 'bcRes':
                return T('fx.' + k, { n: fmt(f.n) });
            case 'hpDmg': return T('fx.hpDmg', { n: f.b ? f.a + '–' + f.b : f.a });
            case 'status': return f.s === 'random' ? T('fx.statusRandom') : stName(f.s);
            case 'resDown': return T('fx.resDown', { st: stName(f.s) });
            case 'down': return f.n ? T('fx.down', { s: statName(f.s), n: f.n }) : T('fx.downAny', { s: statName(f.s) });
            case 'bbAtkDown': return T('fx.down', { s: T('fx.stat.bbatk'), n: f.n });
            case 'bcDrain': return T('fx.bcDrain', { a: f.a, b: f.b });
            case 'drain': return T('fx.drain', { n: f.a !== f.b ? f.a + '–' + f.b : f.a });
            case 'buff': return f.n ? statName(f.s, f.e) + ' +' + f.n + '%' : T('fx.buffAny', { s: statName(f.s, f.e) });
            case 'convert': return T('fx.convert', { s: statName(f.s), f: statName(f.f), n: f.n });
            case 'addEl': case 'setEl': return T('fx.' + k, { e: elName(f.e) });
            case 'mitig': return f.e ? T('fx.mitigEl', { e: elName(f.e), n: f.n }) : f.ex ? T('fx.mitigEx', { e: elName(f.ex), n: f.n }) : T('fx.mitig', { n: f.n });
            case 'dmgTo1': return f.e ? T('fx.dmgTo1El', { e: elName(f.e) }) : T('fx.dmgTo1');
            case 'barrier': return T('fx.barrier', { n: fmt(f.n) });
            case 'reflect': return T('fx.reflect', { n: f.a !== f.b ? f.a + '–' + f.b : f.a });
            case 'heal': return f.full ? T('fx.healFull') : T('story.heal', { a: '\u0001', b: '\u0002' }).replace('\u0001–\u0002', span(f.a, f.b)).replace('\u0001～\u0002', span(f.a, f.b));
            case 'regen': return T('fx.regen', { a: '\u0001', b: '\u0002' }).replace('\u0001–\u0002', span(f.a, f.b)).replace('\u0001～\u0002', span(f.a, f.b));
            case 'cure': return f.s ? T('fx.cureSt', { st: stName(f.s) }) : T('story.cure');
            case 'statusNull': return f.s ? T('fx.statusNullSt', { st: stName(f.s) }) : T('fx.statusNull');
            case 'thenNext': case 'replaces': return T('fx.' + k, { s: f.s });
            case 'attackN': return T('fx.attackN', { n: f.n });
            case 'bbEvery': return T('fx.bbEvery', { n: f.n });
            case 'target': return T('story.tg.' + f.s);
            case 'do': return doText(f);
            case 'pierce': return EV.fx(f.n ? 'pierceN' : 'pierce', { n: f.n });
            case 'summon': return f.s ? EV.fx('summonS', { s: trName(f.s) }) : EV.fx('summon');
            case 'koOf': return EV.fx('koOf', { s: trName(f.s) });
            default: return EV.fx(k, { n: f.n, s: f.s }) || T('fx.' + k);
        }
    }
    // effetto "azione + cosa": Toglie: potenziamenti · Infligge: condanna · schivata 30%
    function doText(f) {
        const names = { atk: 'atk', def: 'def', rec: 'rec', crit: 'crit', maxHp: 'maxHp', bb: 'bb', sbb: 'sbb', ubb: 'ubb' };
        const list = (f.l || []).map(x => (STATUS.includes(x) ? stName(x) : names[x] ? EV.obj(names[x]) : String(x).toUpperCase()));
        let s = f.o === 'stats' || f.o === 'bbs' ? list.join('/') : EV.obj(f.o, { l: list.join('/') || 'BB' });
        if (f.e && f.e.length) s += ' (' + f.e.map(elName).join(', ') + ')';
        const num = f.n == null ? '' : fmt(f.n) + (f.m != null && f.m !== f.n ? '–' + fmt(f.m) : '') + (f.p ? '%' : '');
        const minus = f.neg || f.a === 'down' || f.a === 'drain';
        if (f.a === 'purge' || f.a === 'negate') return EV.act(f.a, { s });
        if (f.a === 'inflict') return EV.act('inflict', { s: num ? s + ' ' + num : s });
        if (!num) return f.a === 'add' ? s : EV.act(f.a, { s });
        return s + ' ' + (f.a === 'add' && !f.neg ? '' : minus ? '−' : '+') + num;
    }
    const DO_DEF = { mitig: 1, elMitig: 1, shield: 1, barrier: 1, koRes: 1, idol: 1, stRes: 1, aoeRes: 1, dotRes: 1, bbRes: 1, maxHpRes: 1, normRes: 1, ewdRes: 1, sparkRes: 1, critRes: 1, reflAil: 1, evasion: 1, stealth: 1 };
    const DO_HEAL = { hp: 1, healHit: 1, drainDmg: 1 };
    function doGroup(f) {
        if (f.a === 'inflict' || f.a === 'down' || f.a === 'drain' || f.neg) return 'debuff';
        if (f.a === 'purge') return f.to === 'self' ? 'info' : 'debuff';
        return DO_DEF[f.o] ? 'def' : DO_HEAL[f.o] ? 'heal' : 'buff';
    }
    const TRIG_FX = { every: 1, turn: 1, hpUnder: 1, hpOver: 1, after: 1, phase: 1, turnEvery: 1, next: 1, firstHit: 1, attacked: 1, odd: 1, even: 1, max: 1, ifStatus: 1, lowDmg: 1, onUbb: 1, onDeath: 1 };
    function fxChip(f) {
        if (TRIG_FX[f.k] || f.k === 'special' || EV.trig(f.k)) return trigBadge(Object.assign({ t: f.k }, f));
        let txt = fxText(f);
        if (f.to === 'allies' || f.to === 'foes') txt += ' · ' + T(f.to === 'allies' ? 'fx.toAllies' : 'fx.toFoes');
        if (f.c) txt += ' (' + f.c + '%)';
        if (f.t) txt += ' · ' + (f.t >= 99 ? T('fx.always') : f.t == 1 ? T('story.turn1') : T('story.turns', { n: f.t }));
        return '<span class="sbm-fx is-' + (f.k === 'do' ? doGroup(f) : FX_GROUP[f.k] || 'info') + '">' + esc(txt) + '</span>';
    }
    function skillCard(sk) {
        let h = '<article class="sbm-skill"><h5 class="notranslate">' + esc(sk.n) + '</h5>';
        const when = (sk.w || []).map(list => list.map(trigBadge).join('<span class="sbm-and" aria-hidden="true">+</span>'));
        (sk.ai || []).forEach(r => when.push(ruleBadge(r)));
        if (when.length) h += '<div class="sbm-whens">' + when.map(w => '<span class="sbm-when-set">' + w + '</span>').join('') + '</div>';
        const parts = skillParts(sk);
        if (parts.length) h += '<div class="sbm-chips notranslate">' + parts.map(p => '<span class="sbm-chip">' + esc(p) + '</span>').join('') + '</div>';
        if ((sk.fx && sk.fx.length) || sk.oth) h += '<div class="sbm-fxs notranslate">' + (sk.fx || []).map(fxChip).join('') + (sk.oth ? '<span class="sbm-fx is-info ev-oth">' + esc(EV.ui('oth')) + '</span>' : '') + '</div>';
        if (sk.nt && sk.nt.length) h += sk.nt.map(t => '<p class="sbm-desc">' + noteText(t) + '</p>').join('');
        else if (sk.gd && !(sk.fx && sk.fx.length)) h += '<p class="sbm-desc">' + noteText(sk.gd) + '</p>';
        return h + '</article>';
    }
    const bossName = b => b.unit ? trU({ id: b.unit, name: b.name }) : trName(b.name);
    function bossSheet(b) {
        const st = fightState;
        let art;
        const none = '<span class="story-mon-missing notranslate">' + esc(T('story.noSprite')) + '</span>';
        if (b.mon) art = '<canvas class="story-mon" data-mon="' + esc(b.mon) + '" data-max="190" data-maxw="240" role="img" aria-label="' + esc(b.name) + '"></canvas>';
        else if (b.img) art = '<img class="sbm-unit-img" src="' + esc(b.img) + '" alt="' + esc(b.name) + '">';
        else art = none;
        let h = '<header class="sbm-head"><div class="sbm-art story-mon-wrap">' + art + '</div><div class="sbm-id">';
        h += '<h3 class="notranslate">' + esc(bossName(b)) + (b.x > 1 ? ' <small>×' + b.x + '</small>' : '') + '</h3>';
        if (b.el && b.el.length) h += '<div class="sbm-els">' + b.el.map(elChip).join('') + '</div>';
        h += '<div class="sbm-stats notranslate">' +
            '<span class="sbm-stat is-hp"><small>HP</small><b>' + (b.hp ? fmt(b.hp) : '—') + '</b></span>' +
            (b.atk ? '<span class="sbm-stat"><small>ATK</small><b>' + fmt(b.atk) + '</b></span>' : '') +
            (b.def ? '<span class="sbm-stat"><small>DEF</small><b>' + fmt(b.def) + '</b></span>' : '') +
            (b.act ? '<span class="sbm-stat"><small>' + esc(T('story.actions')) + '</small><b>' + esc(b.act) + '</b></span>' : '') + '</div>';
        if (!b.hp) h += '<p class="sbm-nohp notranslate">' + esc(T('story.noHp')) + '</p>';
        h += '<p class="sbm-where notranslate"><span>' + esc(T('story.where')) + '</span> ' + esc(st.dungeonName) + ' · ' + esc(missionName(st.m)) + '</p>';
        if (b.unit) h += '<a class="story-boss-unit sbm-unit notranslate" href="../Units/library-unit.html?id=' + encodeURIComponent(b.unit) + '">' + esc(T('story.asUnit')) + ' &rarr;</a>';
        h += '</div></header>';
        // stati
        const rows = [];
        if (b.inf && b.inf.length) rows.push(['story.inflicts', statusChips(b.inf)]);
        if (b.vul === 'all') rows.push(['story.vulnerable', '<span class="sbm-st notranslate">' + esc(T('story.vulAll')) + '</span>']);
        else if (b.vul === 'none') rows.push(['story.vulnerable', '<span class="sbm-st notranslate">' + esc(T('story.vulNone')) + '</span>']);
        else if (b.vul && b.vul.length) rows.push(['story.vulnerable', statusChips(b.vul)]);
        const res = Object.keys(b.res || {}).filter(k => STATUS.includes(k));
        if (res.length) rows.push(['story.resists', res.map(k => '<span class="sbm-st notranslate">' + esc(stName(k)) + ' ' + esc(pct(b.res[k])) + '</span>').join('')]);
        // vantaggi elementali (ciclo del gioco: Fuoco > Terra > Tuono > Acqua > Fuoco, Luce <> Oscurità)
        const els = (b.el || []).map(e => String(e).toLowerCase()).filter(e => BEATS[e]);
        if (els.length && els.length <= 2) {
            const good = [...new Set(els.flatMap(e => Object.keys(BEATS).filter(x => BEATS[x] === e)))];
            const bad = [...new Set(els.map(e => BEATS[e]))];
            const mutual = good.some(x => bad.includes(x));
            rows.push(['story.elGood', good.map(elChip).join('') + (mutual ? '<span class="sbm-note notranslate">' + esc(T('story.elMutual')) + '</span>' : '')]);
            const onlyBad = bad.filter(x => !good.includes(x));
            if (onlyBad.length) rows.push(['story.elBad', onlyBad.map(elChip).join('')]);
        }
        if (b.addEl && b.addEl.length) rows.push(['story.addElRow', b.addEl.map(elChip).join('')]);
        if (b.bb && b.bb.length) rows.push(['story.bbRow', b.bb.map(bbChip).join('')]);
        if (rows.length) h += '<section class="sbm-sec sbm-status">' + rows.map(([k, v]) => '<div class="sbm-row"><span class="sbm-label notranslate">' + esc(T(k)) + '</span><div class="sbm-sts">' + v + '</div></div>').join('') + '</section>';
        if (b.sk && b.sk.length) h += '<section class="sbm-sec"><h4 class="notranslate">' + esc(T('story.skills')) + '</h4><div class="sbm-grid">' + b.sk.map(skillCard).join('') + '</div></section>';
        const pas = (b.pas || []).flatMap(passiveText);
        const tips = autoTips(b);
        if (tips.length) h += '<section class="sbm-sec sbm-tips"><h4 class="notranslate">' + esc(T('story.tipsOwn')) + '</h4><ul class="sbm-list sbm-tiplist notranslate">' + tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></section>';
        if (pas.length || (b.pfx && b.pfx.length)) {
            h += '<section class="sbm-sec"><h4 class="notranslate">' + esc(T('story.passives')) + '</h4>' +
                (b.pfx && b.pfx.length ? '<div class="sbm-fxs notranslate">' + b.pfx.map(fxChip).join('') + '</div>' : '') +
                (pas.length ? '<ul class="sbm-list">' + pas.map(t => '<li class="notranslate">' + esc(t) + '</li>').join('') + '</ul>' : '') + '</section>';
        }
        if (b.nt && b.nt.length) h += '<section class="sbm-sec"><h4 class="notranslate">' + esc(T('story.notes')) + '</h4><ul class="sbm-list">' + b.nt.map(t => '<li>' + noteText(t) + '</li>').join('') + '</ul></section>';
        return h;
    }
    const BEATS = { fire: 'earth', earth: 'thunder', thunder: 'water', water: 'fire', light: 'dark', dark: 'light' };
    function bbChip(x) {
        const t = x.k === 'aoe' ? T('fx.aoe') : x.k === 'rand' ? T('story.random') : T('fx.st');
        return '<span class="sbm-fx is-atk">' + esc(t) + (x.s ? ' · ' + esc(x.s) : '') + '</span>';
    }
    // consigli calcolati dai dati del boss (scritti da noi)
    function autoTips(b) {
        const all = (b.sk || []).flatMap(s => s.fx || []).concat(b.pfx || []);
        const has = k => all.some(f => f.k === k);
        const out = [];
        const inf = (b.inf || []).map(x => String(x).toLowerCase());
        if (inf.includes('random')) out.push(T('tip.anyAil'));
        else if (inf.filter(x => STATUS.includes(x)).length) out.push(T('tip.cure', { list: inf.filter(x => STATUS.includes(x)).map(stName).join(', ') }));
        const heavy = all.some(f => f.k === 'lethal' || f.k === 'instaKO' || f.k === 'hpTo1' || f.k === 'big' || (f.k === 'hpDmg' && (f.b || f.a) >= 100) || (f.k === 'fixed' && f.n >= 5000) || (f.k === 'str' && (f.s === 'monumental' || f.s === 'apocalyptic' || f.s === 'enormous')));
        if (heavy) out.push(T('tip.guard'));
        if (has('spamBB')) out.push(T('tip.spam'));
        if (has('wipe')) out.push(T('tip.wipe'));
        if (all.some(f => f.k === 'bbDown' && f.n >= 50)) out.push(T('tip.bb'));
        if (has('lsNull')) out.push(T('tip.ls'));
        if (has('heal') || has('regen') || has('drain')) out.push(T('tip.heal'));
        if (has('angelIdol')) out.push(T('tip.idol'));
        return out;
    }
    // la missione: nemici, stanze, cosa portare, chi eliminare prima, catture, note
    function missionInfo(i) {
        if (!i) return '';
        const rows = [];
        const names = list => '<span class="sbm-names notranslate">' + list.map(x => esc(trName(x))).join(', ') + '</span>';
        if (i.team && i.team.length) rows.push(['story.team', i.team.map(elChip).join('')]);
        if (i.bring && i.bring.length) rows.push(['story.bring', names(i.bring)]);
        if (i.focus && i.focus.length) rows.push(['story.focus', names(i.focus)]);
        if (i.allInf && i.allInf.length) rows.push(['story.allInf', statusChips(i.allInf.filter(x => x !== 'random')) + (i.allInf.includes('random') ? '<span class="sbm-st notranslate">' + esc(T('fx.statusRandom')) + '</span>' : '')]);
        if (i.vul && i.vul.length) rows.push(['story.vulnerable', statusChips(i.vul)]);
        if (i.cap && i.cap.length) rows.push(['story.captures', '<span class="sbm-names notranslate">' + i.cap.map(c => esc(c.f ? T('story.capAs', { n: trName(c.n), f: trName(c.f) }) : trName(c.n))).join(', ') + '</span>']);
        if (i.noCap) rows.push(['story.captures', '<span class="sbm-st notranslate">' + esc(T('story.noCap')) + '</span>']);
        if (i.eq && i.eq.length) rows.push(['story.equip', names(i.eq)]);
        if (i.guest && i.guest.length) rows.push(['story.guest', names(i.guest)]);
        let h = '';
        if (rows.length) h += '<div class="sbm-status">' + rows.map(([k, v]) => '<div class="sbm-row"><span class="sbm-label notranslate">' + esc(T(k)) + '</span><div class="sbm-sts">' + v + '</div></div>').join('') + '</div>';
        if (i.fx && i.fx.length) h += '<div class="sbm-fxs notranslate sbm-gap">' + i.fx.map(fxChip).join('') + '</div>';
        if (i.en && i.en.length) {
            h += '<h5 class="sbm-sub notranslate">' + esc(T('story.enemies')) + '</h5><div class="sbm-enemies">' + i.en.map(e => {
                let c = '';
                if (e.inf && e.inf.length) c += '<span class="sbm-fx is-debuff">' + esc(T('story.inflicts') + ': ' + e.inf.map(x => x === 'random' ? T('fx.statusRandom') : stName(x)).join(', ')) + '</span>';
                if (e.vul === 'none') c += '<span class="sbm-fx is-info">' + esc(T('story.vulNone')) + '</span>';
                else if (e.vul === 'all') c += '<span class="sbm-fx is-heal">' + esc(T('story.vulnerable') + ': ' + T('story.vulAll')) + '</span>';
                else if (e.vul && e.vul.length) c += '<span class="sbm-fx is-heal">' + esc(T('story.vulnerable') + ': ' + e.vul.map(stName).join(', ')) + '</span>';
                if (e.addEl && e.addEl.length) c += '<span class="sbm-fx is-buff">' + esc(T('story.addElRow') + ': ' + e.addEl.map(elName).join(', ')) + '</span>';
                (e.bb || []).forEach(x => { c += bbChip(x); });
                (e.fx || []).forEach(f => { c += fxChip(f); });
                return '<div class="sbm-enemy"><b class="notranslate">' + esc(trName(e.n)) + '</b><div class="sbm-fxs notranslate">' + c + '</div></div>';
            }).join('') + '</div>';
        }
        if (i.rooms && i.rooms.length) {
            // stessa stanza più volte = gruppi alternativi ("oppure")
            const by = new Map();
            i.rooms.forEach(r => { if (!by.has(r.r)) by.set(r.r, []); by.get(r.r).push(r.e.map(x => esc((x.x > 1 ? x.x + '× ' : '') + trName(x.n))).join(', ')); });
            const rs = [...by.keys()].sort((a, b) => a - b);
            h += '<h5 class="sbm-sub notranslate">' + esc(T('story.rooms')) + '</h5><ul class="sbm-list sbm-rooms notranslate">' + rs.map(n =>
                '<li><span class="sbm-room">' + esc(T('story.room', { n })) + '</span> ' + [...new Set(by.get(n))].join(' <span class="sbm-or">' + esc(T('story.or')) + '</span> ') + '</li>').join('') + '</ul>';
        }
        if (i.sk && i.sk.length) h += '<h5 class="sbm-sub notranslate">' + esc(T('story.otherSkills')) + '</h5><div class="sbm-grid">' + i.sk.map(skillCard).join('') + '</div>';
        if (i.nt && i.nt.length) h += '<h5 class="sbm-sub notranslate">' + esc(T('story.notes')) + '</h5><ul class="sbm-list">' + i.nt.map(t => '<li>' + noteText(t) + '</li>').join('') + '</ul>';
        return h ? '<section class="sbm-sec sbm-mission"><h4 class="notranslate">' + esc(T('story.mission')) + '</h4>' + h + '</section>' : '';
    }
    function drawFight() {
        const st = fightState, f = st.m.fight || {};
        const bosses = f.b || [];
        const tabs = fightBox.querySelector('.sbm-tabs');
        fightBox.setAttribute('aria-label', T('story.abilities') + ' · ' + trM(st.m));
        fightBox.querySelector('.sbm-close').setAttribute('aria-label', T('story.close'));
        tabs.innerHTML = bosses.length > 1 ? bosses.map((b, i) => '<button type="button" class="sbm-tab notranslate' + (i === st.i ? ' active' : '') + '" role="tab" aria-selected="' + (i === st.i) + '" data-i="' + i + '">' + esc(bossName(b)) + '</button>').join('')
            : '<span class="sbm-title notranslate">' + esc(T('story.abilities')) + '</span>';
        let h = '';
        if (bosses[st.i]) h += bossSheet(bosses[st.i]);
        else {
            const line = (st.m.monsters || []).concat(st.m.boss || []);
            h += '<header class="sbm-head is-mission"><div class="sbm-id"><h3 class="notranslate">' + esc(trM(st.m)) + '</h3>' +
                '<p class="sbm-where notranslate"><span>' + esc(T('story.where')) + '</span> ' + esc(st.dungeonName) + '</p>' +
                (line.length ? '<div class="sbm-lineup notranslate">' + line.map(x => '<span class="sbm-chip">' + esc(trU(x)) + (x.hp ? ' · HP ' + fmt(x.hp) : '') + '</span>').join('') + '</div>' : '') + '</div></header>';
        }
        // la linguetta del boss scelto sempre visibile (anche sul telefono)
        const on = tabs.querySelector('.sbm-tab.active');
        if (on) tabs.scrollLeft = Math.max(0, on.offsetLeft - tabs.offsetLeft - 12);
        else tabs.scrollLeft = 0;
        h += missionInfo(f.i);
        const body = fightBox.querySelector('.sbm-body');
        body.innerHTML = h;
        body.scrollTop = 0;
        body.querySelectorAll('canvas.story-mon').forEach(mountMonster);
        // se manca l'immagine dell'unità: lo stesso riquadro di "Immagine non disponibile"
        body.querySelectorAll('.sbm-unit-img').forEach(img => img.addEventListener('error', () => {
            img.outerHTML = '<span class="story-mon-missing notranslate">' + esc(T('story.noSprite')) + '</span>';
        }, { once: true }));
    }

    /* ---------- boss: animazione dai file del gioco ----------
       Come nella pagina delle unità: il cgg dice i pezzi di ogni fotogramma
       (posizione, specchio, somma della luce, trasparenza, rotazione, ritaglio
       nel foglio) e il cgs l'ordine dei fotogrammi e quanto dura ciascuno
       (in sessantesimi di secondo). Qui si usa l'animazione "idle" del mostro. */
    const TICKS = 60;
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let monData = null;              // data/story/monsters.json
    const monSheets = new Map();     // foglio -> Promise<Image>
    const monReady = new Map();      // id mostro -> Promise<mostro pronto | null>
    const players = new Set();       // disegni che si muovono
    let raf = 0;
    const watcher = ('IntersectionObserver' in window) ? new IntersectionObserver(list => {
        list.forEach(e => { if (e.target._player) e.target._player.visible = e.isIntersecting; });
        startLoop();
    }, { rootMargin: '120px' }) : null;

    function loadMonsters() {
        if (!monData) {
            monData = fetch(DATA + 'monsters.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
            monData.catch(() => { monData = null; });
        }
        return monData;
    }
    function loadSheet(name) {
        if (!monSheets.has(name)) {
            const p = new Promise((ok, ko) => {
                const img = new Image();
                img.decoding = 'async';
                img.onload = () => ok(img);
                img.onerror = ko;
                img.src = IMG_MON + name;
            });
            p.catch(() => monSheets.delete(name));
            monSheets.set(name, p);
        }
        return monSheets.get(name);
    }
    // pezzi che si sommano (luci): si toglie il nero e si tiene la luce (come nella pagina delle unità)
    function addSheet(img, frames) {
        const rects = new Map();
        frames.forEach(parts => parts.forEach(p => { if (p.add) rects.set(p.sx + ',' + p.sy + ',' + p.cw + ',' + p.ch, p); }));
        if (!rects.size) return null;
        let W = 0, H = 0;
        rects.forEach(p => { W = Math.max(W, p.sx + p.cw); H = Math.max(H, p.sy + p.ch); });
        const src = document.createElement('canvas');
        src.width = W; src.height = H;
        const sctx = src.getContext('2d', { willReadFrequently: true });
        sctx.drawImage(img, 0, 0);
        const out = document.createElement('canvas');
        out.width = W; out.height = H;
        const octx = out.getContext('2d');
        rects.forEach(p => {
            const d = sctx.getImageData(p.sx, p.sy, p.cw, p.ch);
            const px = d.data;
            for (let i = 0; i < px.length; i += 4) {
                const a = px[i + 3] / 255;
                const r = px[i] * a, g = px[i + 1] * a, b = px[i + 2] * a;
                const m = Math.max(r, g, b);
                if (m <= 0) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
                px[i] = Math.round(r * 255 / m);
                px[i + 1] = Math.round(g * 255 / m);
                px[i + 2] = Math.round(b * 255 / m);
                px[i + 3] = Math.round(m);
            }
            octx.putImageData(d, p.sx, p.sy);
        });
        return out;
    }
    function prepareLayer(layer, img) {
        const W = img.naturalWidth, H = img.naturalHeight;
        const frames = layer.frames.map(parts => parts.map(([x, y, mirror, blend, opacity, rot, sx, sy, w, h]) => {
            const x0 = Math.max(0, sx), y0 = Math.max(0, sy);
            const cw = Math.min(W, sx + w) - x0, ch = Math.min(H, sy + h) - y0;
            return {
                x, y, w, h, mirror, rot: (rot || 0) * Math.PI / 180,
                add: blend === 1, alpha: Math.max(0, Math.min(1, opacity / 100)),
                sx: x0, sy: y0, cw, ch, ox: x0 - sx, oy: y0 - sy
            };
        }).filter(p => p.cw > 0 && p.ch > 0));
        let t = 0;
        const steps = (layer.idle.length ? layer.idle : [[0, 0, 0, 1]]).map(([f, dx, dy, ticks]) => {
            const s = { f, dx, dy, t1: t + Math.max(0, ticks) };
            t = s.t1;
            return s;
        });
        return { img, frames, add: addSheet(img, frames), steps, ticks: t };
    }
    function getMonster(id) {
        if (!monReady.has(id)) {
            const p = loadMonsters().then(all => {
                const m = all[id];
                if (!m) return null;
                return Promise.all(m.layers.map(L => loadSheet(L.img).then(img => prepareLayer(L, img))))
                    .then(layers => ({ box: m.box, layers }));
            }).catch(() => { monReady.delete(id); return null; });
            monReady.set(id, p);
        }
        return monReady.get(id);
    }
    function stepIndex(L, tick) {
        if (L.ticks <= 0) return 0;
        const t = tick % L.ticks;
        for (let i = 0; i < L.steps.length; i++) if (t < L.steps[i].t1) return i;
        return L.steps.length - 1;
    }
    // disegna un passo (pezzi dall'ultimo al primo, come il gioco)
    function drawLayer(ctx, L, step, ox, oy, scale) {
        const parts = L.frames[step.f] || [];
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            const src = p.add ? L.add : L.img;
            if (!src) continue;
            ctx.globalAlpha = p.alpha;
            ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
            ctx.setTransform(scale, 0, 0, scale, ox + (p.x + step.dx + p.w / 2) * scale, oy + (p.y + step.dy + p.h / 2) * scale);
            // prima lo specchio, poi la rotazione al contrario (come nel gioco e nell'animator)
            if (p.mirror) ctx.scale(p.mirror & 1 ? -1 : 1, p.mirror & 2 ? -1 : 1);
            if (p.rot) ctx.rotate(-p.rot);
            ctx.drawImage(src, p.sx, p.sy, p.cw, p.ch, -p.w / 2 + p.ox, -p.h / 2 + p.oy, p.cw, p.ch);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }
    function drawMonster(pl, tick) {
        const idx = pl.m.layers.map(L => stepIndex(L, tick));
        const key = idx.join(',');
        if (key === pl.last) return;
        pl.last = key;
        pl.ctx.setTransform(1, 0, 0, 1, 0, 0);
        pl.ctx.clearRect(0, 0, pl.canvas.width, pl.canvas.height);
        pl.m.layers.forEach((L, i) => drawLayer(pl.ctx, L, L.steps[idx[i]], pl.ox, pl.oy, pl.k));
    }
    function mountMonster(canvas) {
        if (canvas.dataset.ready) return;
        canvas.dataset.ready = '1';
        const wrap = canvas.closest('.story-mon-wrap');
        if (wrap) wrap.classList.add('is-loading');
        getMonster(canvas.dataset.mon).then(m => {
            if (wrap) wrap.classList.remove('is-loading');
            if (!canvas.isConnected) return;
            if (!m) {
                const miss = document.createElement('span');
                miss.className = 'story-mon-missing notranslate';
                miss.textContent = T('story.noSprite');
                canvas.replaceWith(miss);
                return;
            }
            const [l, t, r, b] = m.box;
            const w = r - l, h = b - t;
            const maxH = Number(canvas.dataset.max) || 200, maxW = Number(canvas.dataset.maxw) || 9999;
            const scale = Math.min(2, maxH / h, maxW / w);
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            canvas.width = Math.max(1, Math.round(w * scale * dpr));
            canvas.height = Math.max(1, Math.round(h * scale * dpr));
            canvas.style.width = Math.round(w * scale) + 'px';
            canvas.style.aspectRatio = w + ' / ' + h;
            const pl = {
                canvas, ctx: canvas.getContext('2d'), m,
                k: scale * dpr, ox: -l * scale * dpr, oy: -t * scale * dpr,
                t0: performance.now(), last: null, visible: !watcher
            };
            canvas._player = pl;
            drawMonster(pl, 0);
            if (reduceMotion) return;          // chi ha chiesto meno animazioni vede il primo fotogramma
            players.add(pl);
            if (watcher) watcher.observe(canvas);
            startLoop();
        });
    }
    function monLoop(now) {
        players.forEach(pl => {
            if (!pl.canvas.isConnected) {
                players.delete(pl);
                if (watcher) watcher.unobserve(pl.canvas);
                return;
            }
            if (pl.visible && !document.hidden) drawMonster(pl, (now - pl.t0) / 1000 * TICKS);
        });
        raf = players.size ? requestAnimationFrame(monLoop) : 0;
    }
    function startLoop() {
        if (!raf && players.size) raf = requestAnimationFrame(monLoop);
    }

    /* ---------- dialoghi ---------- */
    const modal = document.getElementById('storySceneModal');
    let lastFocus = null;
    function openScene(land, file, fallback) {
        const sc = land.scenes[file];
        if (!sc || !modal) return;
        lastFocus = document.activeElement;
        const head = modal.querySelector('.story-modal-head');
        head.style.backgroundImage = sc.bg ? 'linear-gradient(180deg, rgba(0,0,0,0.1), rgba(0,0,0,0.85)), url("' + IMG_BG + sc.bg + '")' : '';
        head.classList.toggle('has-bg', !!sc.bg);
        modal.querySelector('.story-modal-title').textContent = sc.title || fallback || '';
        const desc = modal.querySelector('.story-modal-desc');
        desc.textContent = sc.desc || '';
        desc.hidden = !sc.desc;
        const body = modal.querySelector('.story-modal-body');
        body.innerHTML = sc.lines.map(([who, text]) => {
            const narr = !who;
            return '<div class="story-line' + (narr ? ' is-narration' : '') + '">' +
                (narr ? '' : '<span class="story-line-name notranslate">' + esc(who) + '</span>') +
                text.split('\n').map(t => '<p>' + esc(t) + '</p>').join('') + '</div>';
        }).join('');
        body.scrollTop = 0;
        modal.hidden = false;
        document.body.classList.add('story-modal-open');
        modal.querySelector('.story-modal-close').focus();
    }
    function closeScene() {
        if (!modal || modal.hidden) return;
        modal.hidden = true;
        document.body.classList.remove('story-modal-open');
        if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    if (modal) {
        modal.querySelector('.story-modal-close').addEventListener('click', closeScene);
        modal.addEventListener('click', e => { if (e.target === modal) closeScene(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeScene(); });
    }

    /* ---------- scheda di un'unità sopra la pagina (come nella Storia) ---------- */
    const UNIT_PAGE = '../Units/library-unit.html';
    let unitBox = null, unitFrame = null, unitLoaded = false, unitWanted = null, unitOpen = false, unitBack = null, skipPop = false;

    function unitLayer() {
        if (unitBox) return;
        unitBox = document.createElement('div');
        unitBox.className = 'story-unit-box';
        unitBox.hidden = true;
        unitBox.innerHTML = '<div class="story-unit-loading notranslate" role="status">' +
            '<span class="story-unit-spinner" aria-hidden="true"></span><span class="story-unit-loading-text"></span>' +
            '<button type="button" class="story-unit-cancel">&times;</button></div>';
        unitFrame = document.createElement('iframe');
        unitFrame.className = 'story-unit-frame';
        unitFrame.setAttribute('title', T('nav.units'));
        unitFrame.src = UNIT_PAGE + '?embed=1';
        unitBox.appendChild(unitFrame);
        document.body.appendChild(unitBox);
        unitBox.querySelector('.story-unit-cancel').addEventListener('click', () => closeUnit(true));
    }
    function sendUnit(msg) {
        if (unitFrame && unitFrame.contentWindow) unitFrame.contentWindow.postMessage(Object.assign({ bfUnit: 1 }, msg), '*');
    }
    function openUnit(id, link) {
        unitLayer();
        unitBack = link || document.activeElement;
        unitWanted = String(id);
        unitBox.querySelector('.story-unit-loading-text').textContent = T('story.loading');
        unitBox.querySelector('.story-unit-cancel').setAttribute('aria-label', T('story.close'));
        unitBox.classList.remove('is-ready');
        unitBox.hidden = false;
        document.body.classList.add('story-unit-open');
        if (!unitOpen) {
            unitOpen = true;
            try { history.pushState({ storyUnit: unitWanted }, '', location.href); } catch (err) { /* ignora */ }
        }
        if (unitLoaded) sendUnit({ type: 'open', id: unitWanted });
        unitFrame.focus();
    }
    function closeUnit(fromHere) {
        if (!unitOpen) return;
        unitOpen = false;
        unitWanted = null;
        unitBox.hidden = true;
        unitBox.classList.remove('is-ready');
        document.body.classList.remove('story-unit-open');
        if (unitLoaded) sendUnit({ type: 'hide' });
        // la voce messa nella cronologia all'apertura si toglie (senza ridisegnare la pagina)
        if (fromHere && history.state && history.state.storyUnit) {
            skipPop = true;
            history.back();
        }
        if (unitBack && unitBack.isConnected && unitBack.focus) unitBack.focus({ preventScroll: true });
        unitBack = null;
    }
    window.addEventListener('message', e => {
        if (!unitFrame || e.source !== unitFrame.contentWindow || !e.data || !e.data.bfUnit) return;
        const type = e.data.type;
        if (type === 'loaded') {
            unitLoaded = true;
            if (unitOpen && unitWanted) sendUnit({ type: 'open', id: unitWanted });
        } else if (type === 'ready') {
            if (unitOpen) unitBox.classList.add('is-ready');
        } else if (type === 'close' || type === 'missing') {
            closeUnit(true);
        }
    });
    // le unità negli eventi (boss, catture, premi): la scheda si apre qui
    const unitLink = t => (t && t.closest ? t.closest('.ev-content a[href*="library-unit.html?id="], .sbm a[href*="library-unit.html?id="]') : null);
    document.addEventListener('click', e => {
        const a = unitLink(e.target);
        if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const m = /[?&]id=([^&#]+)/.exec(a.getAttribute('href') || '');
        if (!m) return;
        e.preventDefault();
        openUnit(decodeURIComponent(m[1]), a);
    });
    // appena il dito o il mouse arriva su un'unità si comincia già a caricare la scheda
    ['pointerover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, e => {
        if (!unitBox && unitLink(e.target)) unitLayer();
    }, { passive: true }));
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (unitOpen) closeUnit(true);
        else if (fightBox && !fightBox.hidden) closeFight();
    });

    /* ---------- comandi ---------- */
    $('evTools').addEventListener('input', e => {
        if (e.target.id !== 'evQ') return;
        F.q = e.target.value;
        if (F.q) loadWords();
        clearTimeout(route.t);
        route.t = setTimeout(() => { apply(); $('evMain').scrollTop = 0; }, 140);
    });
    $('evTools').addEventListener('focusin', e => { if (e.target.id === 'evQ') loadWords(); });
    $('evTools').addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.f; if (k) { F[k] = e.target.value; apply(); } });
    $('evMain').addEventListener('click', e => {
        const a = e.target.closest('[data-all]');              // ricerca: tutti i risultati di quel tipo
        if (a) { kept[a.dataset.all] = { q: F.q, srv: '', sort: 'game' }; location.hash = a.dataset.all; return; }
        if (e.target.closest('#evReset')) { F.q = F.srv = ''; drawTools(); apply(); return; }
        const p = e.target.closest('.story-play-btn[data-run]');
        if (p) { openBattle(p.dataset.run, p); return; }
        const f = e.target.closest('.story-fight-btn[data-reg]');
        if (f) { const m = reg[Number(f.dataset.reg)]; if (m) openFight(m, nameOf(byId.get(current))); return; }
        const s = e.target.closest('.story-scene-btn');
        if (s && data) openScene(data, s.dataset.scene, s.dataset.name);
    });
    // "Tipi di evento": l'indirizzo torna quello della pagina, senza #
    $('evTools').addEventListener('click', e => {
        if (!e.target.closest('[data-home]') || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        try { history.pushState(null, '', location.pathname + location.search); } catch (err) { /* niente */ }
        route();
    });

    /* ---------- avvio ---------- */
    window.addEventListener('hashchange', () => { if (unitOpen) return; closeScene(); closeFight(); route(); });
    window.addEventListener('popstate', () => {
        if (skipPop) { skipPop = false; return; }                  // la scheda si è chiusa da sola
        if (unitOpen) { closeUnit(false); return; }                // "indietro" con la scheda aperta
        if (history.state && history.state.storyUnit) return;
        closeScene();
        closeFight();
        route();
    });
    window.addEventListener('sitelanguagechange', () => {
        drawTools();
        countWon();
        apply();
        if (current) { const e = byId.get(current); drawBar(e); if (data) { const y = $('evMain').scrollTop; drawEvent(e, data); $('evMain').scrollTop = y; } }
        if (fightBox && !fightBox.hidden) drawFight();
        if (unitBox && !unitOpen) { unitBox.remove(); unitBox = unitFrame = null; unitLoaded = false; }
    });
    get('index.json').then(j => {
        all = j.e;
        byId = new Map(all.map(e => [e.id, e]));
        all.forEach(e => { e.place = EV.place(e); });
        F.cat = null;
        countWon();
        route();
    }).catch(() => { $('evBox').innerHTML = '<p class="ev-none">' + esc(T('story.error')) + '</p>'; });
})();
