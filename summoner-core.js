/* ==========================================================================
   EVOCATORE (l'avatar del 3° capitolo): dati, personaggio salvato, statistiche e disegno.
   Usato dalla pagina Evocatore (Summoner/) e dalla Squadra (Team/), quindi anche dalle missioni della Storia.
   Dati del gioco: data/summoner.json (armi, abilità, parametri, livelli) e data/summoner-anim.json (animazioni).
   Immagini: img/Summoner/ (full, battle, thum, anime, weapon, skill), copiate da Copia-evocatore.bat.
   ========================================================================== */
window.BFSUM = (() => {
    'use strict';
    const ROOT = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href;
    const IMG = ROOT + 'img/Summoner/';
    const KEY = 'bf_summoner';                      // il personaggio salvato in questo browser
    const ELEMENTS = ['', 'fire', 'water', 'earth', 'thunder', 'light', 'dark'];
    // armi nell'ordine del gioco
    const WEAPONS = ['10', '20', '30', '40', '50', '60', '70', '80', '90', '100', '110', '120', '130', '140', '150', '160', '170', '180', '190', '7011', '8010', '9010', '9020'];
    const HAIRS = 3, LV_MAX = 500, EX_MAX = 2, NAME_MAX = 14;

    let data = null, dataP = null, animP = null;
    const json = f => fetch(ROOT + 'data/' + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    const load = () => (dataP = dataP || json('summoner.json').then(d => (data = d)).catch(e => { dataP = null; throw e; }));
    const loadAnims = () => (animP = animP || json('summoner-anim.json').catch(e => { animP = null; throw e; }));

    /* ---------- il personaggio ----------
       { n: nome, g: 1 maschio / 2 femmina, h: capelli 1-3, e: elemento 1-6, w: arma, l: livello, wl: livello dell'arma,
         p: [livelli dei 18 parametri], x: [abilità EX, massimo 2], s: sfera leader } */
    const maxWl = w => data.w[w].lv.length;
    const maxP = () => data.p.map(p => p.l.length);
    function defaults() {
        const p = maxP();
        return { n: '', g: 1, h: 1, e: 1, w: '10', l: LV_MAX, wl: maxWl('10'), p, x: ['1010', '7011'].filter(i => data.x[i]), s: '' };
    }
    const int = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
    function clean(c) {
        const d = defaults();
        c = c && typeof c === 'object' ? c : {};
        const w = data.w[c.w] ? String(c.w) : d.w;
        const p = d.p.map((m, i) => (Array.isArray(c.p) ? int(c.p[i], 0, m, m) : m));
        fixParams(p);
        return {
            n: Array.from(String(c.n || '').replace(/[\u0000-\u001f<>]/g, '')).slice(0, NAME_MAX).join(''),
            g: int(c.g, 1, 2, 1), h: int(c.h, 1, HAIRS, 1), e: int(c.e, 1, 6, 1), w,
            l: int(c.l, 1, LV_MAX, LV_MAX), wl: int(c.wl, 1, maxWl(w), maxWl(w)), p,
            x: (Array.isArray(c.x) ? c.x : d.x).map(String).filter((i, k, a) => data.x[i] && a.indexOf(i) === k).slice(0, EX_MAX),
            s: /^\d+$/.test(c.s) ? String(c.s) : ''
        };
    }
    // alcuni parametri si aprono solo quando un altro è al massimo
    const pIndex = id => data.p.findIndex(p => p.id === id);
    const pOpen = (p, i) => { const q = data.p[i].q; if (!q) return true; const k = pIndex(q); return p[k] >= data.p[k].l.length && pOpen(p, k); };
    function fixParams(p) { for (let n = 0; n < 3; n++) p.forEach((v, i) => { if (v && !pOpen(p, i)) p[i] = 0; }); return p; }

    const store = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { return null; } };
    const exists = () => !!store();
    const get = () => clean(store() || defaults());
    function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); return true; } catch (err) { return false; } }

    /* ---------- codice da mettere nel link: tutto il personaggio in una riga ---------- */
    const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '~').replace(/=+$/, '');
    const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/~/g, '/')), c => c.charCodeAt(0)));
    function encode(c) {
        const full = c.p.every((v, i) => v === data.p[i].l.length), none = c.p.every(v => !v);
        return [c.g + '' + c.h + c.e, c.w, c.l.toString(36), c.wl.toString(36), full ? 'M' : none ? 'Z' : c.p.map(v => v.toString(36).padStart(2, '0')).join(''), c.x.join('.'), c.s, b64(c.n)].join('_');
    }
    function decode(s) {
        const a = String(s || '').split('_');
        if (a.length !== 8 || !/^[12][1-3][1-6]$/.test(a[0]) || !data.w[a[1]]) return null;
        let n = '';
        try { n = unb64(a[7]); } catch (err) { /* senza nome */ }
        const p = a[4] === 'M' ? undefined : a[4] === 'Z' ? data.p.map(() => 0) : (a[4].match(/../g) || []).map(v => parseInt(v, 36));
        return clean({ g: a[0][0], h: a[0][1], e: a[0][2], w: a[1], l: parseInt(a[2], 36), wl: parseInt(a[3], 36), p, x: a[5] ? a[5].split('.') : [], s: a[6], n });
    }

    /* ---------- immagini ---------- */
    // numero dell'aspetto nel gioco: sesso, capelli, arma, elemento
    const pad = (v, n) => String(v).padStart(n, '0');
    const look = (c, h) => `${c.g}${pad(h || c.h, 2)}${pad(c.w, 4)}${c.e}`;
    const file = (c, k) => {
        const id = look(c), x = data.fi[id];
        if (x && x[k]) return x[k];
        // la metà di sotto è uguale per tutte le pettinature
        return k === 'L' ? `full_${look(c, 1)}_L` : k === 'U' ? `full_${id}_U` : k === 'l' ? `anime_${look(c, 1)}_L` : `anime_${id}_U`;
    };
    const src = {
        up: c => `${IMG}full/unit_ills_${file(c, 'U')}.png`, down: c => `${IMG}full/unit_ills_${file(c, 'L')}.png`,
        battle: c => `${IMG}battle/unit_ills_battle_${look(c)}.png`, thum: (c, h) => `${IMG}thum/unit_ills_thum_${look(c, h)}.png`,
        aUp: c => `${IMG}anime/unit_${file(c, 'u')}.png`, aDown: c => `${IMG}anime/unit_${file(c, 'l')}.png`,
        weapon: w => `${IMG}weapon/weapon_thum_${data.w[w].i}.png`, param: p => `${IMG}skill/${p.i}.png`
    };
    const pics = new Map();
    // immagine pronta da disegnare (null se manca); si riprova la volta dopo se non è arrivata
    function pic(url) {
        if (!pics.has(url)) {
            pics.set(url, new Promise(ok => {
                const i = new Image();
                i.decoding = 'async';
                i.onload = () => ok(i);
                i.onerror = () => { pics.delete(url); ok(null); };
                i.src = url;
            }));
        }
        return pics.get(url);
    }
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    // illustrazione intera: metà di sopra (viso e capelli) + metà di sotto
    function art(c) {
        return Promise.all([pic(src.up(c)), pic(src.down(c))]).then(([u, l]) => {
            if (!u || !l) return null;
            const cv = canvas(Math.max(u.naturalWidth, l.naturalWidth), u.naturalHeight + l.naturalHeight), x = cv.getContext('2d');
            x.drawImage(u, 0, 0);
            x.drawImage(l, 0, u.naturalHeight);
            return cv;
        });
    }
    const arts = new Map();
    // la stessa illustrazione come indirizzo da usare in <img> (la Squadra la usa per carte e scene delle BB)
    function artUrl(c) {
        const k = look(c);
        if (!arts.has(k)) arts.set(k, art(c).then(cv => (cv ? new Promise(ok => cv.toBlob(b => ok(b ? URL.createObjectURL(b) : ''))) : '')).then(u => { if (!u) arts.delete(k); return u; }));
        return arts.get(k);
    }

    /* ---------- animazioni ---------- */
    // data/summoner-anim.json: pezzi di 11 numeri, l'ultimo è il foglio (0 = sotto, 1 = sopra). I due fogli diventano uno solo.
    const animKey = (all, c) => { const id = `${c.g}01${pad(c.w, 4)}`; return all[id + c.e] ? id + c.e : id + '1'; };
    function anim(c) {
        return Promise.all([loadAnims(), pic(src.aDown(c)), pic(src.aUp(c))]).then(([all, d, u]) => {
            const a = all[animKey(all, c)];
            if (!a || !d || !u) return null;
            const h = d.naturalHeight, sheet = canvas(Math.max(d.naturalWidth, u.naturalWidth), h + u.naturalHeight), x = sheet.getContext('2d');
            x.drawImage(d, 0, 0);
            x.drawImage(u, 0, h);
            sheet.naturalWidth = sheet.width;
            sheet.naturalHeight = sheet.height;
            const frames = a.frames.map(f => f.map(p => { const q = p.slice(0, 10); if (p[10]) q[7] += h; return q; }));
            return { data: Object.assign({}, a, { id: 'su' + look(c), frames, move: a.move || [] }), sheet };
        });
    }

    /* ---------- numeri ---------- */
    const STATS = ['hp', 'atk', 'def', 'rec'];
    function base(c) {
        const a = data.lv[c.l - 1], b = data.w[c.w].lv[c.wl - 1];
        const o = {};
        STATS.forEach((k, i) => { o[k] = a[i] + b[i]; });
        return o;
    }
    // punti SP: quanti ne servono per i livelli scelti
    const pCost = (i, lv) => { let n = 0; for (let k = 0; k < lv; k++) n += data.p[i].l[k][0]; return n; };
    const spNeed = c => c.p.reduce((n, v, i) => n + pCost(i, v), 0);
    // abilità dell'arma attive a quel livello: [id]
    const skillsAt = (w, wl) => { let s = []; data.w[w].sk.forEach(([l, ids]) => { if (wl >= l) s = ids; }); return s; };
    const burstLv = (c, k) => { const r = data.w[c.w].lv[c.wl - 1]; return r[k === 'bb' ? 5 : k === 'sbb' ? 6 : 7] || 0; };
    // BB / SBB / UBB dell'arma: { n: nomi, c: costo, dc, f: effetti, lv }, null se l'arma non ce l'ha (o non ancora)
    function burst(c, k, lv) {
        const b = data.w[c.w].b[k];
        if (!b) return null;
        const have = burstLv(c, k), l = lv || have || 1, f = Array.isArray(b.f) ? b.f : b.f[c.e];
        return { n: Array.isArray(b.n) ? b.n : b.n[c.e], c: b.c, dc: b.dc, f: f[Math.min(l, f.length) - 1] || [], lv: Math.min(l, f.length), max: f.length, have };
    }
    const hits = c => { const a = data.w[c.w].a; return Array.isArray(a) ? a : a[c.e]; };
    // tutte le abilità passive del personaggio: [{ t: tipo, n: nomi, f: effetti }]
    function passives(c) {
        const o = [];
        c.p.forEach((v, i) => { if (v) { const f = data.p[i].l[v - 1][1]; if (f.length) o.push({ t: 'param', id: data.p[i].id, n: data.p[i].n, f }); } });
        skillsAt(c.w, c.wl).forEach(i => o.push({ t: 'weapon', id: i, n: data.s[i].n, f: data.s[i].f }));
        c.x.forEach(i => o.push({ t: 'ex', id: i, n: data.x[i].n, f: data.x[i].f }));
        return o;
    }
    // statistiche finali: (evocatore + arma) x (1 + tutte le percentuali). more = altri effetti (es. la sfera leader)
    function stats(c, more) {
        const b = base(c), pct = { hp: 0, atk: 0, def: 0, rec: 0 };
        passives(c).reduce((l, s) => l.concat(s.f), []).concat(more || []).forEach(f => {
            if (f.k === 'stat' && !f.c && !f.dur && !f.els) f.stats.forEach(s => { pct[s] += f.v; });
        });
        const final = {};
        STATS.forEach(k => { final[k] = Math.floor(b[k] * (100 + pct[k]) / 100); });
        return { base: b, pct, final };
    }

    /* ---------- testi ---------- */
    const LANGS = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
    const li = () => { const l = (window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it'; const k = LANGS.indexOf(l); return k < 0 ? (/^zh/.test(l) ? 4 : 1) : k; };
    const pick = a => (Array.isArray(a) ? a[li()] || a[1] || a[0] : a);
    const TITLE = ['Evocatore', 'Summoner', 'Invocador', 'Invocateur', '召唤师', '召喚師'];
    const title = c => (c && c.n) || pick(TITLE);

    return {
        ROOT, ELEMENTS, WEAPONS, HAIRS, LV_MAX, EX_MAX, NAME_MAX, LANGS, li, pick, TITLE, title,
        load, get data() { return data; }, defaults, clean, exists, get, save, encode, decode, maxWl, maxP, pIndex, pOpen, fixParams,
        look, src, pic, art, artUrl, anim, base, stats, passives, burst, burstLv, hits, skillsAt, pCost, spNeed
    };
})();
