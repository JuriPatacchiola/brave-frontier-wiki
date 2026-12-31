/* ==========================================================================
   MOTORE DEGLI EFFETTI DI BATTAGLIA (attacco normale, BB, SBB, UBB, Dual Brave Burst)
   Un file solo per la Squadra, le missioni della Storia e la sezione Unità ("Guarda in grande").
   Usa i dati del gioco:
   - video/animazioniUBB/web/fx-timeline.json: per ogni unità quali effetti, in che fotogramma, dove e quanto grandi,
     e i fotogrammi dei colpi (60 al secondo, gli stessi dell'animazione d'attacco)
   - video/animazioniUBB/sam/<nome>: animazioni .sam (tagli, esplosioni, sfondo scuro, raggi...)
   - video/animazioniUBB/web/particles.json + web/tex: particelle (scintille, fiamme, luci...)
   - data/sound-fx.json: i suoni di ogni mossa, nei fotogrammi del gioco (li suona sound.js)
   Gli effetti vanno SEMPRE su chi viene colpito; a tutto campo restano solo sfondo scuro, lampi e raggi.
   ========================================================================== */
window.BFFX = (() => {
/* ---------- lettore dei file .sam (come nel gioco) ---------- */
function parseDungeonSam(buffer) {
    try {
        const anim = readDungeonSam(buffer, false);
        if (anim.complete) return anim;
    } catch (err) { /* si prova l'altro modo */ }
    return readDungeonSam(buffer, true);
}

function readDungeonSam(buffer, longHeader) {
    const v = new DataView(buffer);
    const u8 = new Uint8Array(buffer);
    let p = 0;
    const byte = () => u8[p++];
    const short = () => { const n = v.getInt16(p, true); p += 2; return n; };
    const ushort = () => { const n = v.getUint16(p, true); p += 2; return n; };
    const long = () => { const n = v.getInt32(p, true); p += 4; return n; };
    const text = () => { const n = ushort(); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + i]); p += n; return s; };

    if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'MAS.') throw new Error('file .sam non valido');
    p = 8;                                        // "MAS." + versione
    const fps = byte() || DUNGEON_FX_FPS;
    p += longHeader ? 16 : 8;                     // x, y, larghezza, altezza della scena (640x640)

    // immagini dei pezzi: nome, grandezza e posizione di base
    const nImg = ushort();
    const images = [];
    for (let i = 0; i < nImg; i++) {
        const name = text();
        const w = short(), h = short();
        const l0 = long(), l1 = long(), l2 = long(), l3 = long();
        const tx = short(), ty = short();
        // sul foglio (y verso il basso): a = l0, c = l1, b = l2, d = l3
        images.push({ name, w, h, a: l0 / 65536, b: l2 / 65536, c: l1 / 65536, d: l3 / 65536, tx, ty });
    }

    const nFrames = ushort();
    const objects = new Map();                    // pezzi sulla scena in questo momento
    const frames = [];
    const labels = {};
    for (let f = 0; f < nFrames && p < u8.length; f++) {
        const flags = byte();
        if (flags & 0x01) {                        // pezzi tolti
            const n = byte();
            for (let i = 0; i < n; i++) objects.delete(ushort());
        }
        if (flags & 0x02) {                        // pezzi aggiunti
            const n = byte();
            for (let i = 0; i < n; i++) {
                const id = ushort() & 0x07FF;
                const img = byte();
                const o = objects.get(id) || { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
                o.img = img;
                o.alpha = 1;
                objects.set(id, o);
            }
        }
        if (flags & 0x04) {                        // pezzi spostati
            const n = byte();
            for (let i = 0; i < n; i++) {
                const head = ushort();
                const id = head & 0x03FF;
                const o = objects.get(id) || { img: 0, alpha: 1 };
                // come nel gioco: senza grandezza o rotazione nuova il pezzo torna dritto
                o.a = 1; o.b = 0; o.c = 0; o.d = 1;
                if (head & 0x1000) {               // grandezza, rotazione e inclinazione
                    const l0 = long(), l1 = long(), l2 = long(), l3 = long();
                    o.a = l0 / 65536; o.c = l1 / 65536; o.b = l2 / 65536; o.d = l3 / 65536;
                } else if (head & 0x4000) {        // solo rotazione (millesimi di radiante)
                    const r = short() / 1000;
                    o.a = Math.cos(r); o.c = -Math.sin(r); o.b = Math.sin(r); o.d = Math.cos(r);
                }
                if (head & 0x0800) { o.x = long(); o.y = long(); }
                else { o.x = short(); o.y = short(); }
                if (head & 0x2000) {               // colore e trasparenza
                    p += 3;
                    o.alpha = byte() / 255;
                }
                objects.set(id, o);
            }
        }
        if (flags & 0x08) labels[text()] = f;      // nome del punto ("start", "loop")
        const list = [];
        [...objects.keys()].sort((x, y) => x - y).forEach(id => {
            const o = objects.get(id);
            if (images[o.img]) list.push([id, o.img, o.a, o.b, o.c, o.d, o.x, o.y, o.alpha]);
        });
        frames.push(list);
    }
    const loopFrame = Math.min(labels.loop !== undefined ? labels.loop : 0, Math.max(0, frames.length - 1));
    return { fps, images, frames, loopFrame, complete: p === u8.length && frames.length === nFrames };
}

/* ---------- dati ---------- */
const TWIPS = 20;                         // nei file .sam le misure sono in ventesimi di pixel
const DUNGEON_FX_FPS = 24;                // se il file .sam non lo dice
const SAM_STAGE = 320;                    // centro della scena dei file .sam (640x640)
const TICKS = 60;                         // fotogrammi al secondo del gioco
const PARTICLE_SCALE = 2;                 // particelle: i file .plist sono in punti (schermo 320 x 480) = 2 pixel del gioco
const FIELD_H = 465;                      // altezza del campo (pixel del gioco)
const TAIL_MAX = 45;                      // fotogrammi al massimo di solo sfondo dopo l'ultimo effetto vero
const SCREEN = /BgBlack|BlackB|Dim|Flash|CanonFront|HitzFront|StripeRush|BlastLine|Speed_?Line|WhiteOut|WhiteB|FadeOut|FadeIn|Shade/i;   // sfondi, lampi e raggi a tutto campo
const LAMPS = /^effect_prt_(01[0-5]|020|1101|1103)$/;       // particella unica, quadrata e piena: un lampo a tutto campo
const BACKS = /Bg|Back|Black|White|Line|Fade/i;       // questi solo se sono davvero grandi come il campo
const KEYS = { atk: 'a', bb: 'b', sbb: 's', ubb: 'u' };
const DEF = [0, 0, 100, 1, 2, 2, 0, 0, 0];
const ROOT = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href;
const DIR = ROOT + 'video/animazioniUBB/';

let data = null, loading = null;
function load() {
    if (!loading) {
        const json = f => fetch(DIR + 'web/' + f).then(r => (r.ok ? r.json() : null)).catch(() => null);
        loading = Promise.all([json('fx-timeline.json'), json('particles.json')]).then(([fx, pa]) => {
            if (!fx) return null;
            const parts = {};
            const add = list => Object.entries(list || {}).forEach(([name, v]) => { const o = {}; pa.keys.forEach((k, n) => { o[k] = v[n]; }); parts[name] = o; });
            if (pa && pa.keys) { add(pa.p); add(fx.p); }
            data = { fx, parts, keys: pa && pa.keys };
            return data;
        });
    }
    return loading;
}

/* pacchetti in più con le stesse regole, ma con i loro elenchi (es. web/fx-summoner.json: le armi dell'evocatore).
   Le loro mosse si chiamano su<arma>e<elemento> */
const packs = new Map();
let packUnits = {};
function addPack(file) {
    if (!packs.has(file)) {
        packs.set(file, Promise.all([load(), fetch(DIR + 'web/' + file).then(r => (r.ok ? r.json() : null)).catch(() => null)]).then(([d, fx]) => {
            if (!d || !fx) { packs.delete(file); return null; }
            if (d.keys) Object.entries(fx.p || {}).forEach(([name, v]) => { if (d.parts[name]) return; const o = {}; d.keys.forEach((k, n) => { o[k] = v[n]; }); d.parts[name] = o; });
            Object.keys(fx.u).forEach(id => { packUnits[id] = fx; });
            return fx;
        }));
    }
    return packs.get(file);
}

/* ---------- animazioni .sam ---------- */
const samCache = new Map(), samReady = new Map();
// dir = cartella (di solito quella degli effetti)
function loadSam(name, dir) {
    const id = (dir || '') + name;
    if (!samCache.has(id)) {
        const base = (dir || DIR + 'sam/') + name + '/';
        samCache.set(id, fetch(base + name + '.sam')
            .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then(buffer => {
                const anim = parseDungeonSam(buffer);
                return Promise.all(anim.images.map(im => loadImg(base + im.name))).then(pics => {
                    anim.pics = pics;
                    anim.add = /add$/i.test(name);       // le cartelle "Add" sono luci: si sommano a quello che c'è sotto
                    samReady.set(id, anim);
                    return anim;
                });
            })
            .catch(() => null));
    }
    return samCache.get(id);
}
// immagine già decodificata (così il primo disegno non fa scatti)
function loadImg(src) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => (img.decode ? img.decode().then(() => resolve(img), () => resolve(img)) : resolve(img));
        img.onerror = () => resolve(null);
        img.src = src;
    });
}
// quanto è grande un'animazione .sam, in pixel del gioco
function samSize(anim) {
    if (!anim.size) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const step = Math.max(1, Math.floor(anim.frames.length / 8));
        for (let n = 0; n < anim.frames.length; n += step) anim.frames[n].forEach(o => {
            const pic = anim.pics[o[1]], im = anim.images[o[1]];
            if (!pic || o[8] <= 0.05) return;
            [[0, 0], [pic.naturalWidth, 0], [0, pic.naturalHeight], [pic.naturalWidth, pic.naturalHeight]].forEach(([a, b]) => {
                const x = im.a * a + im.c * b + im.tx, y = im.b * a + im.d * b + im.ty;
                const X = (o[2] * x + o[4] * y + o[6]) / TWIPS, Y = (o[3] * x + o[5] * y + o[7]) / TWIPS;
                x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
            });
        });
        anim.size = [Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
    }
    return anim.size;
}
// effetto a tutto campo?
function isWide(e) {
    if (!e.sam) return LAMPS.test(e.n);
    if (SCREEN.test(e.n)) return true;
    if (!BACKS.test(e.n)) return false;
    const anim = samReady.get(e.n);
    const z = anim ? samSize(anim) : [0, 0];
    return z[0] * e.sc >= 600 && z[1] * e.sc >= 420;
}
// parte non vuota di un'immagine [x, y, larghezza, altezza]: i bordi trasparenti (o neri, per le luci) non si disegnano
function solidBox(img, add) {
    const key = add ? 'boxAdd' : 'box';
    if (img[key]) return img[key];
    const w = img.naturalWidth, h = img.naturalHeight, all = [0, 0, w, h];
    if (!w || !h) return all;
    let out = all;
    try {
        const N = 64, cv = document.createElement('canvas');
        cv.width = cv.height = N;
        const c = cv.getContext('2d', { willReadFrequently: true });
        c.drawImage(img, 0, 0, N, N);
        const d = c.getImageData(0, 0, N, N).data;
        let x0 = N, y0 = N, x1 = -1, y1 = -1, full = 0, black = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const i = (y * N + x) * 4, a = d[i + 3];
            if (a > 60) { full += a; if (Math.max(d[i], d[i + 1], d[i + 2]) < 28) black += a; }
            if (a < 5 || (add && Math.max(d[i], d[i + 1], d[i + 2]) * a < 5 * 255)) continue;
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        img.dark = full > N * N * 25 ? black / full : 0;      // parte nera, da 0 a 1 (solo se l'immagine non è quasi vuota)
        if (x1 >= 0) {
            x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(N, x1 + 2); y1 = Math.min(N, y1 + 2);
            out = [x0 * w / N, y0 * h / N, (x1 - x0) * w / N, (y1 - y0) * h / N];
        }
    } catch (err) { /* immagine non leggibile: intera */ }
    return (img[key] = out);
}
const texCache = new Map();
function particleImg(h) {
    if (!texCache.has(h)) {
        const t = { img: null };
        loadImg(DIR + 'web/tex/' + h + '.png').then(img => { t.img = img; });
        texCache.set(h, t);
    }
    return texCache.get(h);
}

/* ---------- le mosse delle unità ---------- */
// { ev: [{ f, n, sam, sc, at, ax, ay, dx, dy, flip, layer, side }], hits: [[fotogrammi], ...] }
function build(parts, hits, pack) {
    const fx = pack || data.fx, ev = [];
    (parts || []).forEach(p => {
        for (let k = 1; k + 2 < p.length; k += 3) {
            (fx.g[p[k + 1]] || []).forEach(r => {
                const v = DEF.map((d, n) => (r[n] === undefined ? d : r[n]));
                ev.push({ f: p[k] + v[0], n: fx.n[v[1]], sam: v[1] < fx.s, sc: v[2] / 100, at: v[3], ax: v[4], ay: v[5], dx: v[6], dy: v[7], flip: !!v[8], layer: p[k + 2], side: p[0] });
            });
        }
    });
    ev.sort((x, y) => x.f - y.f);
    return { ev, hits: (hits || []).map(h => h.filter((v, k) => k % 2 === 0)) };
}
const moves = new Map();
// kind = atk | bb | sbb | ubb. Le unità che nei file del gioco non ci sono usano gli effetti normali del loro elemento
function move(id, kind, el, monster) {
    if (!data || !id) return null;
    if (/^su\d/.test(id) && !packUnits[id]) return null;      // pacchetto non ancora arrivato
    const key = id + ':' + kind;
    if (!moves.has(key)) {
        const pack = packUnits[id], fx = pack || data.fx, k = KEYS[kind];
        let d = fx.u[id];
        if (typeof d === 'string') d = fx.u[d];
        if (!pack && (!d || (!d[k] && !d['h' + k] && kind === 'atk'))) {
            const x = fx.x[el] || fx.x.fire;
            d = kind === 'atk' ? x : (monster ? null : fx.u[x.id]);
        }
        const m = d && (d[k] || d['h' + k]) ? build(d[k], d['h' + k], pack) : null;
        moves.set(key, m && (m.ev.length || m.hits.length) ? Object.assign(m, { id, kind, el, monster: !!monster }) : null);
    }
    return moves.get(key);
}
/* ---------- i suoni delle mosse ----------
   data/sound-fx.json: n = nomi, g = gruppi [fotogramma, suono, ...], u = unità, d = Dual Brave Burst, x = attacco normale di ogni elemento */
let seData = null, seLoad = null;
function loadSounds() {
    if (!window.BFSoundQ) return Promise.resolve(null);        // pagina senza audio (script.js decide quali)
    if (!seLoad) seLoad = fetch(ROOT + 'data/sound-fx.json').then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => { seData = d; return d; });
    return seLoad;
}
// [[fotogramma, nome del suono], ...] in ordine
function sounds(m) {
    if (!m) return [];
    if (m.se) return m.se;
    if (!seData) { loadSounds(); return []; }
    let l = null;
    if (m.dbb) l = seData.d[m.dbb];
    else if (m.id) {
        const k = KEYS[m.kind], x = seData.x[m.el] || seData.x.fire;
        let u = seData.u[m.id];
        if (typeof u === 'string') u = seData.u[u];
        l = u && u[k];
        if (!l && !u && m.kind !== 'atk' && !m.monster) l = (seData.u[x.id] || {})[k];
        // attacco normale senza suoni nei file: quelli del suo elemento, a ogni colpo
        if (!l && m.kind === 'atk' && x.a.length) l = m.hits.length ? m.hits.reduce((a, h) => a.concat(h), []).reduce((a, f) => a.concat(f, x.a[1]), []) : x.a;
    }
    const out = [];
    for (let k = 0; l && k + 1 < l.length; k += 2) {
        const g = seData.g[l[k + 1]] || [];
        for (let n = 0; n + 1 < g.length; n += 2) out.push([l[k] + g[n], seData.n[g[n + 1]]]);
    }
    m.se = out.sort((a, b) => a[0] - b[0]);
    return m.se;
}
const hear = name => { const s = window.BFSound; if (s) s.se(name); };
// quanti fotogrammi resta visibile un effetto
function frames(e) {
    if (!e.sam) {
        const p = data.parts[e.n];
        if (!p) return 0;
        const d = p.duration === -1 ? 3 : Math.max(0, p.duration);      // niente effetti infiniti
        return Math.ceil((d + Math.max(0, p.particleLifespan) + Math.max(0, p.particleLifespanVariance || 0)) * TICKS);
    }
    const anim = samReady.get(e.n);
    return anim ? Math.ceil(anim.frames.length / (anim.fps || 30) * TICKS) : 0;
}
// fotogramma di ogni colpo: segs = [{ hits }] (se ci sono più colpi che nel gioco, quelli in più vanno subito dopo gli altri)
function hitFrames(m, segs) {
    const all = m.hits.reduce((l, h) => l.concat(h), []).sort((x, y) => x - y);
    const out = [];
    segs.forEach((sg, s) => {
        const fr = m.hits[s] && (m.hits[s].length > 1 || sg.hits === 1 || !all.length) ? m.hits[s] : all;
        if (!fr.length) return;
        const used = {};
        for (let k = 0; k < sg.hits; k++) {
            const f = fr[sg.hits === 1 ? 0 : Math.round(k * (fr.length - 1) / (sg.hits - 1))];
            used[f] = (used[f] || 0) + 1;
            out.push(f + (used[f] - 1) * 2);
        }
    });
    return out;
}

/* ==========================================================================
   DISEGNO: una tela WebGL sola per livello, senza "mix-blend-mode" (che sull'iPhone è lentissimo).
   Trucco: con i colori già moltiplicati per la trasparenza, un pezzo con trasparenza 0 si SOMMA a quello che
   c'è sotto nella pagina (luci), uno con trasparenza normale lo copre. Così luci e immagini stanno sulla stessa tela.
   ========================================================================== */
const MAX_QUADS = 1500;
const VERT = 'attribute vec2 p;attribute vec2 t;attribute vec4 c;uniform vec2 s;varying vec2 v;varying vec4 k;void main(){v=t;k=c;gl_Position=vec4(p.x*s.x-1.0,1.0-p.y*s.y,0.0,1.0);}';
/* MAI IL NERO ASSOLUTO: nei file del gioco molti attacchi spengono lo schermo con sfondi neri pieni.
   Qui lo scuro resta (serve a far risaltare le luci) ma il campo si deve sempre vedere: gli effetti si disegnano
   prima da parte, poi si copiano sul campo limitando quanto possono coprirlo i punti scuri.
   DARK_MAX = quanto si può scurire il campo al massimo (0 = niente, 1 = nero), sommando la tela dietro e quella davanti */
const DARK_MAX = 0.55;
const VERT_END = 'attribute vec2 p;varying vec2 v;void main(){v=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
// m = quanto può coprire un punto nero, k = quanto in fretta i colori tornano pieni (q è già moltiplicato per la trasparenza)
const FRAG_END = 'precision mediump float;uniform sampler2D x;uniform vec2 m;varying vec2 v;void main(){vec4 q=texture2D(x,v);float l=0.5*max(q.r,max(q.g,q.b))+dot(q.rgb,vec3(0.15,0.29,0.06));gl_FragColor=vec4(q.rgb,min(q.a,m.x+m.y*l));}';
const FRAG = 'precision mediump float;uniform sampler2D x;varying vec2 v;varying vec4 k;void main(){vec4 q=texture2D(x,v);gl_FragColor=vec4(q.rgb*k.rgb,q.a*k.a);}';
function glLayer(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: !window.BFFX_SOFT });
    if (!gl) return null;
    let prog, vb, ib, loc, tex = new Map(), lost = false, n = 0, cur = null, W = 1, H = 1, uploads = 0;
    let end = null, off = null, aside = false;        // disegno da parte: programma per la copia, tela nascosta
    const verts = new Float32Array(MAX_QUADS * 32);
    // torna al disegno normale dei pezzi
    const usual = () => {
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        [[2, 0], [2, 8], [4, 16]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, at); });
    };
    // la tela nascosta, grande come quella vera
    const hidden = (w, h) => {
        if (off && off.w === w && off.h === h) return off;
        if (!off) off = { t: gl.createTexture(), f: gl.createFramebuffer() };
        gl.bindTexture(gl.TEXTURE_2D, off.t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, off.f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, off.t, 0);
        off.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        off.w = w; off.h = h;
        cur = null;
        return off;
    };
    const setup = () => {
        const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
        // (stessi numeri per i dati dei due programmi: 0 = posizione, 1 = immagine, 2 = colore)
        const make = (v, f) => {
            const o = gl.createProgram();
            gl.attachShader(o, sh(gl.VERTEX_SHADER, v));
            gl.attachShader(o, sh(gl.FRAGMENT_SHADER, f));
            ['p', 't', 'c'].forEach((name, i) => gl.bindAttribLocation(o, i, name));
            gl.linkProgram(o);
            return gl.getProgramParameter(o, gl.LINK_STATUS) ? o : null;
        };
        prog = make(VERT, FRAG);
        if (!prog) return false;
        off = null;
        aside = false;
        const last = make(VERT_END, FRAG_END);
        end = last && { prog: last, m: gl.getUniformLocation(last, 'm'), vb: gl.createBuffer() };
        if (end) {
            gl.bindBuffer(gl.ARRAY_BUFFER, end.vb);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        }
        gl.useProgram(prog);
        loc = gl.getUniformLocation(prog, 's');
        vb = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
        ib = gl.createBuffer();
        const idx = new Uint16Array(MAX_QUADS * 6);
        for (let k = 0; k < MAX_QUADS; k++) idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3], k * 6);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
        usual();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 0);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        return true;
    };
    if (!setup()) return null;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { tex = new Map(); lost = !setup(); });
    const flush = () => {
        if (n && cur) {
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, n * 32));
            gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
        }
        n = 0;
    };
    const upload = img => {
        const t = { t: gl.createTexture(), w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, last: performance.now() };
        gl.bindTexture(gl.TEXTURE_2D, t.t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        tex.set(img, t);
        cur = null;
        uploads += 1;
        return t;
    };
    return {
        // fx = ci sono effetti: si disegnano da parte e poi si passa da settle()
        begin(w, h, res, fx) {
            if (lost) return false;
            W = w; H = h;
            const cw = Math.max(1, Math.round(w * res)), ch = Math.max(1, Math.round(h * res));
            if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
            aside = !!(fx && end && hidden(cw, ch).ok);
            gl.bindFramebuffer(gl.FRAMEBUFFER, aside ? off.f : null);
            gl.viewport(0, 0, cw, ch);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(loc, 2 / W, 2 / H);
            n = 0; cur = null; uploads = 0;
            return true;
        },
        // gli effetti sono finiti: si copiano sulla tela vera senza nero assoluto. Quello che si disegna dopo
        // (cristalli, numeri, scritte) non viene toccato
        settle(m, k) {
            flush();
            if (!aside) return;
            aside = false;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.disable(gl.BLEND);
            gl.useProgram(end.prog);
            gl.uniform2f(end.m, m, k);
            gl.bindBuffer(gl.ARRAY_BUFFER, end.vb);
            gl.disableVertexAttribArray(1);
            gl.disableVertexAttribArray(2);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            gl.bindTexture(gl.TEXTURE_2D, off.t);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.enable(gl.BLEND);
            usual();
            cur = null;
        },
        // img = immagine, (a b c d e f) = dove va (pixel della pagina), (sx sy sw sh) = pezzo dell'immagine, colore, luce
        quad(img, a, b, c, d, e, f, sx, sy, sw, sh, r, g, bl, al, add) {
            let t = tex.get(img);
            if (!t) { if (uploads >= 6) return; flush(); t = upload(img); }
            t.last = performance.now();
            if (cur !== t) { flush(); cur = t; gl.bindTexture(gl.TEXTURE_2D, t.t); }
            if (n >= MAX_QUADS) flush();
            const u0 = sx / t.w, v0 = sy / t.h, u1 = (sx + sw) / t.w, v1 = (sy + sh) / t.h;
            const R = r * al, G = g * al, B = bl * al, A = add ? 0 : al;
            let o = n * 32;
            for (let k = 0; k < 4; k++) {
                const x = k & 1 ? sw : 0, y = k & 2 ? sh : 0;
                verts[o++] = a * x + c * y + e;
                verts[o++] = b * x + d * y + f;
                verts[o++] = k & 1 ? u1 : u0;
                verts[o++] = k & 2 ? v1 : v0;
                verts[o++] = R; verts[o++] = G; verts[o++] = B; verts[o++] = A;
            }
            n += 1;
        },
        end() { flush(); },
        // carica prima un'immagine nella scheda grafica
        warm(img) { if (!lost && img && !tex.has(img)) upload(img); },
        // libera le immagini che non servono da un po'
        trim() {
            if (tex.size < 110) return;
            const old = performance.now() - 25000;
            tex.forEach((t, img) => { if (t.last < old) { gl.deleteTexture(t.t); tex.delete(img); } });
            cur = null;
        },
        clear() { if (!lost) gl.clear(gl.COLOR_BUFFER_BIT); }
    };
}
// browser senza WebGL: la stessa cosa con una tela normale (luci un po' più dense)
function flatLayer(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const tints = new Map();
    const tint = (img, r, g, b) => {
        const q = v => Math.max(0, Math.min(3, Math.round(v * 3)));
        if (q(r) + q(g) + q(b) === 9) return img;
        const key = q(r) * 16 + q(g) * 4 + q(b);
        let m = tints.get(img);
        if (!m) tints.set(img, m = new Map());
        if (!m.has(key)) {
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
            const c = cv.getContext('2d');
            c.drawImage(img, 0, 0);
            c.globalCompositeOperation = 'multiply';
            c.fillStyle = `rgb(${q(r) * 85},${q(g) * 85},${q(b) * 85})`;
            c.fillRect(0, 0, cv.width, cv.height);
            c.globalCompositeOperation = 'destination-in';
            c.drawImage(img, 0, 0);
            m.set(key, cv);
        }
        return m.get(key);
    };
    // luci: il nero diventa trasparente, altrimenti sommandolo coprirebbe il campo
    const lits = new Map();
    const lit = img => {
        if (!lits.has(img)) {
            let out = img;
            try {
                const cv = document.createElement('canvas');
                cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
                const c = cv.getContext('2d', { willReadFrequently: true });
                c.drawImage(img, 0, 0);
                const d = c.getImageData(0, 0, cv.width, cv.height), q = d.data;
                for (let i = 0; i < q.length; i += 4) {
                    const m = Math.max(q[i], q[i + 1], q[i + 2]);
                    if (m < 2) { q[i + 3] = 0; continue; }
                    q[i + 3] = q[i + 3] * m / 255;
                    q[i] = q[i] * 255 / m; q[i + 1] = q[i + 1] * 255 / m; q[i + 2] = q[i + 2] * 255 / m;
                }
                c.putImageData(d, 0, 0);
                out = cv;
            } catch (err) { /* immagine non leggibile: com'è */ }
            lits.set(img, out);
        }
        return lits.get(img);
    };
    let z = 1, area = 1, dark = 0;
    return {
        begin(w, h, res, fx, behind) {
            area = w * h;
            dark = behind || 0;
            const cw = Math.max(1, Math.round(w * res)), ch = Math.max(1, Math.round(h * res));
            if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
            z = res;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.clearRect(0, 0, cw, ch);
            return true;
        },
        quad(img, a, b, c, d, e, f, sx, sy, sw, sh, r, g, bl, al, add) {
            // immagine nera: può coprire il campo solo fino a DARK_MAX, contando anche quelle già disegnate
            const dk = add ? 0 : r + g + bl < 0.15 ? 1 : img.dark || 0;
            if (dk > 0.5) {
                const big = Math.abs(a * d - b * c) * sw * sh > area * 0.2;
                al = Math.min(al, big ? Math.max(0, 1 - (1 - DARK_MAX) / (1 - dark)) : DARK_MAX);
                if (big) dark = 1 - (1 - dark) * (1 - al * dk);
                if (al <= 0.004) return;
            }
            ctx.globalCompositeOperation = add ? 'lighter' : 'source-over';
            ctx.globalAlpha = Math.min(1, al);
            ctx.setTransform(a * z, b * z, c * z, d * z, e * z, f * z);
            ctx.drawImage(tint(add ? lit(img) : img, r, g, bl), sx, sy, sw, sh, 0, 0, sw, sh);
        },
        settle() { },
        end() { },
        warm() { },
        trim() { },
        clear() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    };
}
const makeLayer = canvas => { let l = null; try { l = glLayer(canvas); } catch (err) { /* niente WebGL */ } return l || flatLayer(canvas); };

/* ---------- qualità: se il telefono fa fatica si disegnano meno particelle e a risoluzione più bassa ---------- */
const COARSE = window.matchMedia('(pointer: coarse)').matches;
const PARTICLES = COARSE ? 650 : 1300;    // particelle insieme sul campo, al massimo
/* quanto si può dipingere in un fotogramma, contato in "campi interi": certe nuvole del gioco hanno 40 particelle grandi
   4 volte lo schermo (il campo ridipinto centinaia di volte: nessun telefono ce la fa). Oltre il limite si disegnano meno
   particelle, ma più luminose in proporzione: la luce che si vede è la stessa */
const FILL_ALL = COARSE ? 12 : 18, FILL_ONE = COARSE ? 5 : 7, BOOST_MAX = 2.6;
const quality = { v: 1, slow: 0, fast: 0, base: 16.7 };
function gauge(ms) {
    if (ms > 200) return;                 // pagina nascosta o caricamento: non conta
    // base = ritmo normale di questo schermo (con il risparmio energetico l'iPhone va a 30 al secondo: non è colpa degli effetti)
    quality.base = Math.max(8, Math.min(34, ms < quality.base ? quality.base * 0.8 + ms * 0.2 : quality.base * 1.004));
    if (ms > Math.max(27, quality.base * 1.6)) { quality.slow += 1; quality.fast = 0; } else { quality.fast += 1; quality.slow = Math.max(0, quality.slow - 0.5); }
    if (quality.slow > 10 && quality.v > 0.4) { quality.v = Math.max(0.4, quality.v * 0.8); quality.slow = 0; }
    if (quality.fast > 240 && quality.v < 1) { quality.v = Math.min(1, quality.v * 1.12); quality.fast = 0; }
}

/* ---------- una scena: una tela dietro alle unità (back) e una davanti (front) ----------
   Il livello 'top' (numeri, SPARK, CRITICAL) sta sulla tela davanti, disegnato per ultimo: una tela in meno da comporre
   clock() = orologio in millisecondi: quando si ferma lui si fermano anche gli effetti */
const NAMES = ['back', 'front'];
const rnd = () => Math.random() * 2 - 1;
const cl = v => (v < 0 ? 0 : v > 1 ? 1 : v);
function stage({ back, front, clock }) {
    const cvs = { back, front }, layers = {};
    NAMES.forEach(n => { layers[n] = cvs[n] ? makeLayer(cvs[n]) : null; });
    if (!layers.front) return null;
    const on = l => (layers[l] ? l : 'front');         // tela di un disegno (se non c'è va davanti)
    const sams = [], ems = [], runs = [], things = [];
    let seq = 0, raf = 0, ticking = false, last = 0, lastReal = 0, W = 0, H = 0, used = { back: false, front: false }, slowTimer = 0;
    const measure = () => { W = front.clientWidth; H = front.clientHeight; };
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(front);
    window.addEventListener('resize', measure);
    const warmList = [];
    let warmTimer = 0;
    const warmNext = () => {
        warmTimer = 0;
        for (let k = 0; k < 2 && warmList.length; k++) { const [l, img, add] = warmList.shift(); if (layers[l]) { solidBox(img, add); layers[l].warm(img); } }
        if (warmList.length) warmTimer = setTimeout(warmNext, 40);
    };
    const warm = (l, img, add) => { if (img) { warmList.push([l, img, add]); if (!warmTimer) warmTimer = setTimeout(warmNext, 60); } };
    const start = () => {
        if (slowTimer) { clearTimeout(slowTimer); slowTimer = 0; }
        if (!raf && !ticking) { last = clock(); lastReal = 0; raf = requestAnimationFrame(tick); }
    };

    const S = {
        get W() { if (!W) measure(); return W; },
        get H() { if (!H) measure(); return H; },
        measure,
        // un disegno in più: { l: livello, draw(tela, now, dt) } ; draw ritorna false quando ha finito,
        // 'still' = fermo (basta ridisegnarlo ogni tanto)
        add(thing) { thing.top = thing.l === 'top'; thing.l = on(thing.l || 'front'); things.push(thing); start(); return thing; },
        wake: start,
        // un'animazione .sam (oggetto già caricato) centrata in (x, y); k = grandezza
        sam(anim, x, y, k, o) {
            const p = Object.assign({ anim, x, y, k, t0: clock(), l: 'front', flip: false }, o || {});
            p.top = p.l === 'top';
            p.l = on(p.l);
            p.seq = seq++;
            sams.push(p);
            start();
            return p;
        },
        fxSam(name, x, y, k, layer, flip, run) {
            const asked = clock(), anim = samReady.get(name);
            const go = an => { if (an && clock() - asked < 900) S.sam(an, x, y, k, { l: layer === 2 ? 'back' : 'front', flip: !!flip, run, wide: isWide({ sam: true, n: name, sc: 1 }) }); };
            if (anim) go(anim); else loadSam(name).then(go);
        },
        particles(name, x, y, k, layer, flip, share, run) {
            const p = data && data.parts[name];
            if (!p || !p.tex) return;
            const tex = particleImg(p.tex), add = p.blendFuncDestination === 1, dark = p.blendFuncSource === 0;
            let busy = 0, fill = 0;
            ems.forEach(em => { busy += em.active ? em.max : em.list.length; fill += em.active ? em.fill : em.fill * em.list.length / em.max; });
            const lim = PARTICLES * quality.v;
            const room = Math.max(0.15, Math.min(1, (lim - busy) / lim * 1.6)) * (share || 1) * (quality.v < 1 ? 0.5 + quality.v / 2 : 1);
            let max = p.maxParticles <= 4 ? p.maxParticles : Math.max(3, Math.round(p.maxParticles * room));
            // area dipinta: grandezza media, senza i bordi vuoti, ritagliata sul campo
            const s0 = p.startParticleSize, s1 = p.finishParticleSize === -1 ? s0 : p.finishParticleSize;
            const box = tex.img ? solidBox(tex.img, add) : null, part = box ? box[2] * box[3] / (tex.img.naturalWidth * tex.img.naturalHeight) : 0.7;
            const one = Math.min(0.9, (s0 * s0 + s0 * s1 + s1 * s1) / 3 * k * k * part / Math.max(1, S.W * S.H));
            const life = Math.max(0.01, p.particleLifespan), dur = p.duration === -1 ? 3 : p.duration;
            const together = max * Math.min(1, Math.max(0.1, dur) / life), want = together * one;
            const free = Math.max(FILL_ALL * 0.1, Math.min(FILL_ONE, FILL_ALL - fill)) * quality.v;
            const less = Math.min(1, free / Math.max(0.001, want));
            let boost = 1;
            if (less < 1 && max > 3) { const m = Math.max(3, Math.round(max * less)); boost = Math.min(BOOST_MAX, max / m); max = m; }
            ems.push({ seq: seq++, p, tex, x, y, k, l: on(layer === 2 ? 'back' : 'front'), add, dark, list: [], elapsed: 0, acc: 0, max, flip: !!flip, run, boost, fill: Math.min(max, together) * one,
                rate: p.particleLifespan > 0 ? max / p.particleLifespan : max * 10, active: true });
            start();
        },
        // prepara (scarica e manda alla scheda grafica) gli effetti di una mossa
        preload(m) {
            if (!m || m.ready) return;
            m.ready = true;
            loadSounds().then(() => { const s = window.BFSound; if (s && s.preload) s.preload(sounds(m).map(q => q[1])); });
            m.ev.forEach(e => {
                const l = on(e.layer === 2 ? 'back' : 'front');
                if (e.sam) loadSam(e.n).then(an => { if (an) an.pics.forEach(img => warm(l, img, an.add)); });
                else {
                    const p = data.parts[e.n];
                    if (!p || !p.tex) return;
                    const t = particleImg(p.tex);
                    const wait = n => { if (t.img) warm(l, t.img, p.blendFuncDestination === 1); else if (n) setTimeout(() => wait(n - 1), 300); };
                    wait(12);
                }
            });
        },
        /* parte una mossa. o = {
             g: pixel della pagina per ogni pixel del gioco, k: ingrandimento degli effetti (1 = come nel gioco),
             foe: attacca un nemico (tutto specchiato), all: colpisce tutti, segs: [{ hits }],
             group(side): chi riceve l'effetto, [{ x, y, up, foot }] (side 0 = i colpiti, 1 = i compagni di chi attacca),
             alive(): false = chi attacca non c'è più }
           Ritorna { hitFrames, end, left(f), done() } */
        play(m, o) {
            if (!m) return null;
            const t0 = clock(), hf = hitFrames(m, o.segs || []);
            let live = hf.length ? Math.max(...hf) + 10 : 0, bg = 0;
            m.ev.forEach(e => { const n = e.f + frames(e); if (isWide(e)) bg = Math.max(bg, n); else live = Math.max(live, n); });
            const run = {
                m, o, t0, i: 0, se: sounds(m), si: 0, hitFrames: hf, end: Math.max(12, live, Math.min(bg, live + TAIL_MAX)),
                left: f => Math.max(0, t0 + f * 1000 / TICKS - clock()),
                done: () => run.i >= m.ev.length && !sams.some(x => x.run === run && !x.wide) && !ems.some(x => x.run === run)
            };
            runs.push(run);
            start();
            return run;
        },
        stop() { sams.length = ems.length = runs.length = things.length = 0; },
        get busy() { return !!(sams.length || ems.length || things.length || runs.some(r => r.i < r.m.ev.length)); }
    };

    // dove va un effetto: su chi viene colpito
    const places = (e, o) => {
        const g = o.g, s = g * e.sc * (o.k || 1), mir = o.foe ? -1 : 1;
        const h = (e.ax - 1) % 3 - 1, v = (e.ay - 1) % 3 - 1;            // -1 = sinistra / alto, 0 = centro, 1 = destra / basso
        const dx = e.dx * 2, dy = e.dy * 2, z = g * (o.k || 1);           // punti -> pixel del gioco -> pagina
        if (isWide(e)) return [{ x: S.W / 2, y: (o.fieldH || FIELD_H * g) / 2, s: g * e.sc }];
        if (e.at === 1) return o.group(e.side).map(q => ({ x: q.x + mir * (h * q.up * 0.35 + dx * z), y: (v === 0 ? q.y : v < 0 ? q.y - q.up * 0.5 : q.foot) + dy * z, s }));
        // gli altri nei dati hanno un posto sul campo: si riporta sul bersaglio (r = quanto è largo il gruppo colpito)
        let rx = dx, ry = dy, side = e.side, abs = false;
        if (e.at === 4) {
            // coordinate fisse: nel gioco i nemici stanno a (165, 292), la squadra a (475, 292)
            const px = 320 + h * 320 + dx;
            if (px > 370) side = 1;
            rx = px < 270 ? px - 165 : px > 370 ? px - 475 : px - 320;
            ry = dy - 60;
            abs = true;
        }
        const l = o.group(side);
        if (!l.length) return [];
        const mean = f => l.reduce((n, q) => n + f(q), 0) / l.length;
        const cx = mean(q => q.x), cy = mean(q => q.y), foot = mean(q => q.foot);
        const r = 45 + (Math.max(...l.map(q => q.x)) - Math.min(...l.map(q => q.x))) / 2 / z;
        if (!abs) { rx = h * r + dx * (e.at === 2 ? 0.45 : 0.8); ry = dy * (e.at === 2 ? 0.5 : 0.8); }
        rx = Math.max(-r - 30, Math.min(r + 30, rx));
        return [{ x: cx + mir * rx * z, y: v === 0 ? cy + ry * z : v < 0 ? cy + (ry - 130) * z : foot + ry * 0.6 * z, s }];
    };
    const launch = (run, e) => {
        const o = run.o;
        if (o.alive && !o.alive()) return;
        const list = places(e, o);
        list.forEach((q, k) => {
            if (e.sam) S.fxSam(e.n, q.x, q.y, q.s, e.layer, o.foe, run);
            else S.particles(e.n, q.x, q.y, q.s * PARTICLE_SCALE, e.layer, o.foe, k ? 1 / Math.sqrt(list.length) : 1, run);
        });
    };

    // particelle: stesse regole del gioco (cocos2d)
    const born = em => {
        const p = em.p;
        const life = Math.max(0.01, p.particleLifespan + p.particleLifespanVariance * rnd());
        const s0 = Math.max(0, p.startParticleSize + p.startParticleSizeVariance * rnd());
        const s1 = p.finishParticleSize === -1 ? s0 : Math.max(0, p.finishParticleSize + p.finishParticleSizeVariance * rnd());
        const q = {
            life, age: 0, x: p.sourcePositionVariancex * rnd(), y: p.sourcePositionVariancey * rnd(), s0, s1,
            r0: p.rotationStart + p.rotationStartVariance * rnd(), r1: p.rotationEnd + p.rotationEndVariance * rnd(),
            cr: cl(p.startColorRed + p.startColorVarianceRed * rnd()), cg: cl(p.startColorGreen + p.startColorVarianceGreen * rnd()), cb: cl(p.startColorBlue + p.startColorVarianceBlue * rnd()), ca: cl(p.startColorAlpha + p.startColorVarianceAlpha * rnd()),
            er: cl(p.finishColorRed + p.finishColorVarianceRed * rnd()), eg: cl(p.finishColorGreen + p.finishColorVarianceGreen * rnd()), eb: cl(p.finishColorBlue + p.finishColorVarianceBlue * rnd()), ea: cl(p.finishColorAlpha + p.finishColorVarianceAlpha * rnd()),
            rad: 0, drad: 0, ang: 0, dps: 0, dx: 0, dy: 0, ra: 0, ta: 0
        };
        const ang = (p.angle + p.angleVariance * rnd()) * Math.PI / 180;
        if (p.emitterType === 1) {
            q.rad = p.maxRadius + p.maxRadiusVariance * rnd();
            const end = p.minRadius === -1 ? q.rad : p.minRadius + (p.minRadiusVariance || 0) * rnd();
            q.drad = (end - q.rad) / life;
            q.ang = ang;
            q.dps = (p.rotatePerSecond + p.rotatePerSecondVariance * rnd()) * Math.PI / 180;
            q.x = -Math.cos(ang) * q.rad;
            q.y = -Math.sin(ang) * q.rad;
        } else {
            const v = p.speed + p.speedVariance * rnd();
            q.dx = Math.cos(ang) * v;
            q.dy = Math.sin(ang) * v;
            q.ra = p.radialAcceleration + p.radialAccelVariance * rnd();
            q.ta = p.tangentialAcceleration + p.tangentialAccelVariance * rnd();
        }
        return q;
    };
    const stepEmitter = (em, dt) => {
        const p = em.p, list = em.list;
        if (em.active) {
            em.elapsed += dt;
            em.acc += dt;
            const each = 1 / Math.max(0.0001, em.rate);
            while (list.length < em.max && em.acc > each) { list.push(born(em)); em.acc -= each; }
            if (list.length >= em.max) em.acc = 0;
            if (p.duration !== -1 && em.elapsed > p.duration) em.active = false;
            if (p.duration === -1 && em.elapsed > 3) em.active = false;     // per sicurezza: nessun effetto infinito
        }
        let n = 0;
        for (let k = 0; k < list.length; k++) {
            const q = list[k];
            q.age += dt;
            if (q.age >= q.life) continue;
            if (p.emitterType === 1) {
                q.ang += q.dps * dt;
                q.rad += q.drad * dt;
                q.x = -Math.cos(q.ang) * q.rad;
                q.y = -Math.sin(q.ang) * q.rad;
            } else {
                const len = Math.sqrt(q.x * q.x + q.y * q.y) || 1;
                const nx = q.x / len, ny = q.y / len;
                q.dx += (nx * q.ra - ny * q.ta + p.gravityx) * dt;
                q.dy += (ny * q.ra + nx * q.ta + p.gravityy) * dt;
                q.x += q.dx * dt;
                q.y += q.dy * dt;
            }
            list[n++] = q;
        }
        list.length = n;
        return em.active || n > 0;
    };
    const drawEmitter = (em, L) => {
        const img = em.tex.img;
        if (!img) return;
        const tw = img.naturalWidth, th = img.naturalHeight, m = em.flip ? -1 : 1, k = em.k, bo = em.boost;
        const [bx, by, bw, bh] = solidBox(img, em.add);
        const reach = 0.75;                     // mezza diagonale, in parti della grandezza
        for (let n = 0; n < em.list.length; n++) {
            const q = em.list[n], f = q.age / q.life;
            let al = q.ca + (q.ea - q.ca) * f;
            const size = (q.s0 + (q.s1 - q.s0) * f) * k;
            if (al <= 0.01 || size <= 0.5) continue;
            const px = em.x + m * q.x * k, py = em.y - q.y * k, far = size * reach;
            if (px + far < 0 || px - far > W || py + far < 0 || py - far > H) continue;      // fuori dal campo
            // luci: più luminose; immagini normali: più coprenti (come tante sovrapposte)
            if (bo > 1) al = em.add ? al * bo : 1 - Math.pow(1 - Math.min(0.98, al), bo);
            const rot = (q.r0 + (q.r1 - q.r0) * f) * Math.PI / 180;
            const sc = size / tw, co = Math.cos(rot) * sc, si = Math.sin(rot) * sc;
            const a = m * co, b = si, c = -m * si, d = co;
            const ox = bx - tw / 2, oy = by - th / 2;
            const x = px + a * ox + c * oy, y = py + b * ox + d * oy;
            if (em.dark) L.quad(img, a, b, c, d, x, y, bx, by, bw, bh, 0, 0, 0, al, false);
            else L.quad(img, a, b, c, d, x, y, bx, by, bw, bh, q.cr + (q.er - q.cr) * f, q.cg + (q.eg - q.cg) * f, q.cb + (q.eb - q.cb) * f, al, em.add);
        }
    };
    let veil = 0;                              // quanto scuriscono il campo gli sfondi neri disegnati su questa tela
    const drawSam = (p, L, now) => {
        const anim = p.anim, pos = (now - p.t0) / 1000 * (p.fps || anim.fps || 30);
        const f = Math.floor(Math.max(0, pos));
        if (f >= anim.frames.length) return false;
        const cur = anim.frames[f], frac = p.smooth && f + 1 < anim.frames.length ? pos - f : 0;
        const next = frac > 0 ? anim.frames[f + 1] : null;
        const k = p.k / TWIPS, m = p.flip ? -k : k;
        const ox = p.x + (p.flip ? SAM_STAGE : -SAM_STAGE) * p.k, oy = p.y - SAM_STAGE * p.k;
        for (let n = 0; n < cur.length; n++) {
            const o = cur[n], img = anim.pics[o[1]];
            if (!img) continue;
            let a = o[2], b = o[3], c = o[4], d = o[5], x = o[6], y = o[7], al = o[8];
            if (next) {
                const q = next[n] && next[n][0] === o[0] ? next[n] : next.find(z => z[0] === o[0]);
                if (q && q[1] === o[1]) { const r = 1 - frac; a = a * r + q[2] * frac; b = b * r + q[3] * frac; c = c * r + q[4] * frac; d = d * r + q[5] * frac; x = x * r + q[6] * frac; y = y * r + q[7] * frac; al = al * r + q[8] * frac; }
            }
            if (al <= 0.004) continue;
            const i = anim.images[o[1]], [bx, by, bw, bh] = solidBox(img, anim.add);
            const A = m * (a * i.a + c * i.b), B = k * (b * i.a + d * i.b), C = m * (a * i.c + c * i.d), D = k * (b * i.c + d * i.d);
            const X = ox + m * (a * i.tx + c * i.ty + x) + A * bx + C * by, Y = oy + k * (b * i.tx + d * i.ty + y) + B * bx + D * by;
            const w1 = A * bw, w2 = C * bh, h1 = B * bw, h2 = D * bh;
            if (X + Math.max(0, w1, w2, w1 + w2) < 0 || X + Math.min(0, w1, w2, w1 + w2) > W || Y + Math.max(0, h1, h2, h1 + h2) < 0 || Y + Math.min(0, h1, h2, h1 + h2) > H) continue;
            if (!anim.add && img.dark > 0.5 && Math.abs(A * D - B * C) * bw * bh > W * H * 0.5) veil = 1 - (1 - veil) * (1 - Math.min(1, al) * img.dark);
            L.quad(img, A, B, C, D, X, Y, bx, by, bw, bh, 1, 1, 1, Math.min(1, al), anim.add);
        }
        return true;
    };
    const keep = (list, test) => { let n = 0; for (let k = 0; k < list.length; k++) if (test(list[k])) list[n++] = list[k]; list.length = n; };

    const tick = () => { raf = 0; ticking = true; try { frame(); } finally { ticking = false; } };
    const frame = () => {
        const now = clock(), real = performance.now();
        const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
        if (lastReal && ems.length + sams.length) gauge(real - lastReal);
        last = now;
        lastReal = real;
        if (!W || !H) measure();
        keep(runs, r => {
            while (r.i < r.m.ev.length && r.m.ev[r.i].f * 1000 / TICKS <= now - r.t0) launch(r, r.m.ev[r.i++]);
            while (r.si < r.se.length && r.se[r.si][0] * 1000 / TICKS <= now - r.t0) { const q = r.se[r.si++]; if (!r.o.alive || r.o.alive()) hear(q[1]); }
            return r.i < r.m.ev.length || r.si < r.se.length;
        });
        keep(ems, em => stepEmitter(em, dt));
        // la grafica del gioco è larga 640 pixel: disegnare più fitto non serve
        const res = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, 720 / Math.max(1, W))) * (quality.v < 0.7 ? 0.75 : 1);
        let still = !sams.length && !ems.length && !runs.length, behind = 0;
        NAMES.forEach(name => {
            const L = layers[name];
            if (!L) return;
            const mine = x => x.l === name;
            if (!sams.some(mine) && !ems.some(mine) && !things.some(mine)) {
                if (used[name]) { L.clear(); L.trim(); used[name] = false; cvs[name].style.visibility = 'hidden'; }
                return;
            }
            if (!used[name]) { used[name] = true; cvs[name].style.visibility = ''; }
            const fx = sams.some(p => !p.top && mine(p)) || ems.some(mine);
            if (!L.begin(W, H, res, fx, behind)) { still = false; return; }
            veil = 0;
            // nell'ordine in cui sono partiti (come nel gioco): l'ultimo sta sopra
            let k = 0;
            keep(sams, p => {
                if (p.top || !mine(p)) return true;
                for (; k < ems.length && ems[k].seq < p.seq; k++) if (mine(ems[k])) drawEmitter(ems[k], L);
                return drawSam(p, L, now);
            });
            for (; k < ems.length; k++) if (mine(ems[k])) drawEmitter(ems[k], L);
            if (fx) {
                // quello che resta da scurire: la tela davanti tiene conto di quella dietro
                const left = 1 - behind, m = Math.max(0.05, 1 - (1 - DARK_MAX) / left);
                L.settle(Math.min(DARK_MAX, m), 0.75 / left);
                if (name === 'back') behind = Math.min(DARK_MAX, veil);
            }
            const others = top => keep(things, t => {
                if (t.top !== top || !mine(t)) return true;
                const r = t.draw(L, now, dt);
                if (r !== 'still') still = false;
                return r !== false;
            });
            others(false);                              // cristalli
            keep(sams, p => !p.top || !mine(p) || drawSam(p, L, now));      // SPARK, CRITICAL, GUARD
            others(true);                               // numeri
            L.end();
        });
        if (!S.busy && !runs.length && !used.back && !used.front) return;
        // solo cose ferme (cristalli a terra): si ridisegna poche volte al secondo
        if (still && things.length) slowTimer = setTimeout(() => { slowTimer = 0; last = clock(); lastReal = 0; if (!raf) raf = requestAnimationFrame(tick); }, 90);
        else raf = requestAnimationFrame(tick);
    };
    NAMES.forEach(n => { if (cvs[n]) cvs[n].style.visibility = 'hidden'; });
    return S;
}

return { addPack, load, get data() { return data; }, move, build, sounds, loadSounds, hitFrames, loadSam, samReady, stage, quality, TICKS };
})();
