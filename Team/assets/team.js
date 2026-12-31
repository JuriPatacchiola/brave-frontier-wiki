/* ==========================================================================
   PAGINA SQUADRA (Team/team.html)
   - Formazione di 6 unità come nel gioco, con l'animazione idle sullo sfondo di un dungeon
   - Riquadri delle unità con statistiche per tipo (Lord, Anima...) e imp al massimo
   - Totale della squadra, consigli automatici e guida
   - La squadra si salva nell'indirizzo della pagina: basta copiare il link per condividerla
   Le funzioni per sfondi, animazioni e dungeon sono le stesse della lista unità (main.js).
   ========================================================================== */
(function () {
    'use strict';

/* musiche e suoni (sound.js), solo nelle missioni della Storia e degli Eventi: snd('nome') fa partire un effetto,
   sound(s => ...) chiede una musica anche se il motore non è ancora pronto. Nella pagina della Squadra non suona niente */
const snd = (key, o) => { const s = window.BFSound; if (s) s.se(key, o); };
const sound = fn => { (window.BFSoundQ = window.BFSoundQ || []).push(fn); };

/* ==========================================================================
   SPRITE DEL GIOCO (al posto dei video)
   Le unità che hanno i file in sprite/ (creati da tools/crea-sprite.bat dalla cartella
   "Animaction Files") si disegnano come nel gioco, pezzo per pezzo:
     sprite/index.json   elenco delle unità con lo sprite
     sprite/<id>.json    mosse idle, atk e move + come si monta ogni fotogramma
     sprite/<id>.png     il foglio dei pezzi
   Il disegno è una <canvas> che si comporta come un <video> (play, pause, currentTime,
   duration, loop, playbackRate, eventi loadeddata/seeked/ended): così il resto del sito
   la usa come prima. È grande il doppio dei pixel del gioco, come i vecchi .webm e .webp.
   Mosse: 'idle', 'atk', 'move' e 'default' (idle, idle, move, atk: come i vecchi video "default").
   Le unità SuperAnim (file .sam del gioco, dentro sprite/<id>.json) si disegnano allo stesso modo.
   Le unità senza sprite continuano a usare i video.
   (Questo blocco è uguale in Units/assets/main.js e in Team/assets/team.js)
   ========================================================================== */
const GameSprite = (() => {
    const ROOT = '../sprite/';
    const SCALE = 2;     // 1 pixel del gioco = 2 pixel (come i .webm e le .webp)
    const TICKS = 60;    // il gioco conta il tempo in sessantesimi di secondo
    const ADD_DARK = 0;  // pezzi che si sommano (luci): si toglie solo il nero del tutto (sommato non cambia niente)
    let indexPromise = null;
    let indexSet = null;
    const cache = new Map();   // id -> Promise<sprite | null>
    const ticking = new Set(); // disegni che stanno andando
    let raf = 0;

    // elenco delle unità con lo sprite (si scarica una volta sola)
    function index() {
        if (!indexPromise) {
            // "no-cache": il browser chiede sempre se il file è cambiato (dopo crea-sprite si vede subito)
            indexPromise = fetch(ROOT + 'index.json', { cache: 'no-cache' })
                .then(r => (r.ok ? r.json() : null))
                .catch(() => null)
                .then(data => {
                    indexSet = new Set(((data && data.ids) || []).map(String));
                    return indexSet;
                });
        }
        return indexPromise;
    }
    // true / false se l'elenco è già arrivato, undefined se non ancora
    function hasNow(id) {
        return indexSet ? indexSet.has(String(id)) : undefined;
    }
    function has(id) {
        return index().then(set => set.has(String(id)));
    }

    // il foglio dei pezzi (anche lui sempre aggiornato, insieme al suo .json)
    function loadImage(src) {
        return fetch(src, { cache: 'no-cache' })
            .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
            .then(blob => new Promise((resolve, reject) => {
                const url = URL.createObjectURL(blob);
                const img = new Image();
                img.decoding = 'async';
                img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
                img.onerror = err => { URL.revokeObjectURL(url); reject(err); };
                img.src = url;
            }));
    }

    // i pezzi che si sommano (luci): il nero diventa trasparente, così sopra lo sfondo del sito
    // si vedono come nel gioco e sopra l'unità si sommano davvero (si disegnano con 'lighter')
    function buildAddSheet(img, frames) {
        const rects = new Map();
        frames.forEach(parts => parts.forEach(p => {
            if (p.add) rects.set(`${p.sx},${p.sy},${p.cw},${p.ch}`, p);
        }));
        if (!rects.size) return null;
        let W = 0, H = 0;
        rects.forEach(p => { W = Math.max(W, p.sx + p.cw); H = Math.max(H, p.sy + p.ch); });
        const src = document.createElement('canvas');
        src.width = W;
        src.height = H;
        const sctx = src.getContext('2d', { willReadFrequently: true });
        sctx.drawImage(img, 0, 0);
        const out = document.createElement('canvas');
        out.width = W;
        out.height = H;
        const octx = out.getContext('2d');
        rects.forEach(p => {
            const d = sctx.getImageData(p.sx, p.sy, p.cw, p.ch);
            const px = d.data;
            for (let i = 0; i < px.length; i += 4) {
                const a = px[i + 3] / 255;
                const r = px[i] * a, g = px[i + 1] * a, b = px[i + 2] * a;
                const m = Math.max(r, g, b);
                if (m <= ADD_DARK) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
                px[i] = Math.round(r * 255 / m);
                px[i + 1] = Math.round(g * 255 / m);
                px[i + 2] = Math.round(b * 255 / m);
                px[i + 3] = Math.round(m);
            }
            octx.putImageData(d, p.sx, p.sy);
        });
        return out;
    }

    // passi di una mossa, con il tempo di inizio e di fine (in sessantesimi)
    function makeSeq(steps) {
        let t = 0;
        const list = steps.map(([f, dx, dy, ticks]) => {
            const s = { f, dx, dy, t0: t, t1: t + Math.max(0, ticks) };
            t = s.t1;
            return s;
        });
        return { steps: list, ticks: t };
    }

    /* ---- unità SuperAnim (.sam): stesso lettore del gioco ---- */
    function readSam(buffer, longHeader) {
        const v = new DataView(buffer);
        const u8 = new Uint8Array(buffer);
        let p = 0;
        const byte = () => u8[p++];
        const short = () => { const n = v.getInt16(p, true); p += 2; return n; };
        const ushort = () => { const n = v.getUint16(p, true); p += 2; return n; };
        const long = () => { const n = v.getInt32(p, true); p += 4; return n; };
        const text = () => { const n = ushort(); let t = ''; for (let i = 0; i < n; i++) t += String.fromCharCode(u8[p + i]); p += n; return t; };
        if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'MAS.') throw new Error('sam');
        p = 9;
        p += longHeader ? 16 : 8;
        const nImg = ushort();
        const images = [];
        for (let i = 0; i < nImg; i++) {
            text();
            short(); short();
            const l0 = long(), l1 = long(), l2 = long(), l3 = long();
            const tx = short(), ty = short();
            images.push([l0 / 65536, l2 / 65536, l1 / 65536, l3 / 65536, tx, ty]);
        }
        const nFrames = ushort();
        const objects = new Map();
        const frames = [];
        for (let f = 0; f < nFrames && p < u8.length; f++) {
            const flags = byte();
            if (flags & 0x01) { const n = byte(); for (let i = 0; i < n; i++) objects.delete(ushort()); }
            if (flags & 0x02) {
                const n = byte();
                for (let i = 0; i < n; i++) {
                    const id = ushort() & 0x07FF;
                    const im = byte();
                    const o = objects.get(id) || { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
                    o.img = im;
                    o.alpha = 1;
                    objects.set(id, o);
                }
            }
            if (flags & 0x04) {
                const n = byte();
                for (let i = 0; i < n; i++) {
                    const head = ushort();
                    const id = head & 0x03FF;
                    const o = objects.get(id) || { img: 0, alpha: 1 };
                    o.a = 1; o.b = 0; o.c = 0; o.d = 1;
                    if (head & 0x1000) {
                        const l0 = long(), l1 = long(), l2 = long(), l3 = long();
                        o.a = l0 / 65536; o.c = l1 / 65536; o.b = l2 / 65536; o.d = l3 / 65536;
                    } else if (head & 0x4000) {
                        const r = short() / 1000;
                        o.a = Math.cos(r); o.c = -Math.sin(r); o.b = Math.sin(r); o.d = Math.cos(r);
                    }
                    if (head & 0x0800) { o.x = long(); o.y = long(); } else { o.x = short(); o.y = short(); }
                    if (head & 0x2000) { p += 3; o.alpha = byte() / 255; }
                    objects.set(id, o);
                }
            }
            if (flags & 0x08) text();
            const list = [];
            [...objects.keys()].sort((x, y) => x - y).forEach(id => {
                const o = objects.get(id);
                if (images[o.img]) list.push([o.img, o.a, o.b, o.c, o.d, o.x, o.y, o.alpha]);
            });
            frames.push(list);
        }
        return { images, frames, complete: p === u8.length && frames.length === nFrames };
    }
    function parseSam(base64) {
        const bin = atob(base64);
        const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        try {
            const s = readSam(u8.buffer, false);
            if (s.complete) return s;
        } catch (err) { /* numeri lunghi */ }
        return readSam(u8.buffer, true);
    }
    // passi di una mossa SuperAnim: un fotogramma dopo l'altro, alla velocità del file
    function samSteps(range, fps) {
        if (!range) return [];
        const per = TICKS / (fps || 60);
        const out = [];
        for (let f = range[0]; f < range[1]; f++) out.push([f, 0, 0, per]);
        return out;
    }
    function prepareSam(data, img) {
        const sam = parseSam(data.sam);
        const seq = data.seq || {};
        const idle = samSteps(seq.idle, data.fps);
        const atk = seq.atk ? samSteps(seq.atk, data.fps) : idle;
        const move = samSteps(seq.move, data.fps);
        const [l, t, r, b] = data.box;
        const sp = {
            id: String(data.id), data, img, frames: [], add: null,
            sam: { frames: sam.frames, images: sam.images, pics: data.pics, ax: data.anchor[0], ay: data.anchor[1] },
            seqs: {
                idle: makeSeq(idle),
                atk: makeSeq(atk),
                move: makeSeq(move.length ? move : [idle[0]]),
                default: makeSeq(idle.concat(idle, move, atk))
            },
            w: (r - l) * SCALE, h: (b - t) * SCALE, ox: -l * SCALE, oy: -t * SCALE,
            box: data.box, boxes: data.boxes || {}, stand: data.stand || data.box
        };
        // per chi guarda se c'è il "move" (come nei file cgs)
        data.move = move;
        sp.moveStart = (2 * sp.seqs.idle.ticks) / TICKS;
        sp.atkStart = (2 * sp.seqs.idle.ticks + makeSeq(move).ticks) / TICKS;
        return sp;
    }

    function prepare(data, img) {
        if (data.type === 'sam') return prepareSam(data, img);
        const W = img.naturalWidth, H = img.naturalHeight;
        // i pezzi, già pronti da disegnare (ritagliati al foglio: Safari non disegna i pezzi che escono)
        const frames = data.frames.map(parts => parts.map(([x, y, mirror, blend, opacity, rot, sx, sy, w, h]) => {
            const x0 = Math.max(0, sx), y0 = Math.max(0, sy);
            const cw = Math.min(W, sx + w) - x0, ch = Math.min(H, sy + h) - y0;
            return {
                x, y, w, h, mirror, rot: (rot || 0) * Math.PI / 180,
                add: blend === 1, alpha: Math.max(0, Math.min(1, opacity / 100)),
                sx: x0, sy: y0, cw, ch, ox: x0 - sx, oy: y0 - sy
            };
        }).filter(p => p.cw > 0 && p.ch > 0));
        const [l, t, r, b] = data.box;
        const idle = data.idle.length ? data.idle : [[0, 0, 0, 1]];
        const atk = data.atk.length ? data.atk : idle;
        const move = data.move.length ? data.move : [idle[0]];
        const seqs = {
            idle: makeSeq(idle),
            atk: makeSeq(atk),
            move: makeSeq(move),
            default: makeSeq(idle.concat(idle, data.move, atk))
        };
        const sp = {
            id: String(data.id), data, img, frames, seqs,
            add: buildAddSheet(img, frames),
            w: (r - l) * SCALE,
            h: (b - t) * SCALE,
            ox: -l * SCALE,          // dove sta l'unità (il suo punto nel gioco) dentro il disegno
            oy: -t * SCALE,
            box: data.box,
            boxes: data.boxes || {},
            stand: data.stand || data.box
        };
        // nel "default": dove comincia lo scatto (move) e dove comincia l'attacco, in secondi
        sp.moveStart = (2 * sp.seqs.idle.ticks) / TICKS;
        sp.atkStart = (2 * sp.seqs.idle.ticks + makeSeq(data.move).ticks) / TICKS;
        return sp;
    }

    // sprite che non stanno nella cartella sprite/ (evocatore): id -> funzione che lo prepara
    const custom = new Map();
    const forget = id => cache.delete(String(id));

    // carica lo sprite di un'unità (una volta sola); null se non c'è
    function load(id) {
        id = String(id || '');
        if (custom.has(id)) {
            if (!cache.has(id)) cache.set(id, custom.get(id)().catch(err => { console.warn('Sprite non caricato:', id, err); cache.delete(id); return null; }));
            return cache.get(id);
        }
        if (!/^\d+$/.test(id)) return Promise.resolve(null);
        if (!cache.has(id)) {
            cache.set(id, has(id).then(ok => {
                if (!ok) return null;
                return fetch(`${ROOT}${id}.json`, { cache: 'no-cache' })
                    .then(r => (r.ok ? r.json() : null))
                    .then(data => (data && (data.frames || data.sam) ? loadImage(ROOT + (data.img || `${id}.png`)).then(img => prepare(data, img)) : null));
            }).catch(err => {
                console.warn('Sprite non caricato:', id, err);
                return null;
            }));
        }
        return cache.get(id);
    }

    function stepAt(seq, tick) {
        const steps = seq.steps;
        if (!steps.length) return null;
        if (seq.ticks <= 0) return steps[0];
        for (let i = 0; i < steps.length; i++) {
            if (tick < steps[i].t1) return steps[i];
        }
        return steps[steps.length - 1];
    }

    // disegna un passo di una mossa (pezzi dall'ultimo al primo, come il gioco)
    function drawStep(ctx, sp, step, ox = sp.ox, oy = sp.oy, scale = SCALE) {
        if (sp.sam) {
            // SuperAnim: misure in ventesimi di pixel, il punto dell'unità è "ax, ay"
            const S = sp.sam, k = scale / 20;
            const list = S.frames[step.f] || [];
            ctx.globalCompositeOperation = 'source-over';
            for (let i = 0; i < list.length; i++) {
                const [im, a, b, c, d, x, y, alpha] = list[i];
                const pic = S.pics[im], info = S.images[im];
                if (!pic || !pic[2] || alpha <= 0.004) continue;
                ctx.globalAlpha = Math.min(1, alpha);
                ctx.setTransform(k, 0, 0, k, ox - S.ax * k, oy - S.ay * k);
                ctx.transform(a, b, c, d, x, y);
                ctx.transform(info[0], info[1], info[2], info[3], info[4], info[5]);
                ctx.drawImage(sp.img, pic[0], pic[1], pic[2], pic[3], 0, 0, pic[2], pic[3]);
            }
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            return;
        }
        const parts = sp.frames[step.f] || [];
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            const src = p.add ? sp.add : sp.img;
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

    function loop(now) {
        // (raf resta pieno mentre si disegna: così nessuno chiede un secondo giro)
        ticking.forEach(c => c._tick(now));
        raf = ticking.size ? requestAnimationFrame(loop) : 0;
    }
    function startLoop() {
        if (!raf && ticking.size) raf = requestAnimationFrame(loop);
    }

    // il disegno che fa da <video>
    function createPlayer(sp, motion = 'default', opts = {}) {
        const c = document.createElement('canvas');
        c.width = sp.w;
        c.height = sp.h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const st = {
            motion: sp.seqs[motion] ? motion : 'default',
            t: 0, paused: true, ended: false, loop: !!opts.loop, rate: 1, last: 0,
            drawn: null, over: null, overT0: 0
        };
        let seq = sp.seqs[st.motion];
        const dur = () => seq.ticks / TICKS;
        const fire = name => c.dispatchEvent(new Event(name));
        const fireLater = name => setTimeout(() => fire(name), 0);
        const render = force => {
            let step;
            if (st.over) {
                const now = performance.now();
                const tick = Math.floor((now - st.overT0) / 1000 * st.rate * TICKS);
                step = stepAt(st.over, st.over.ticks > 0 ? tick % st.over.ticks : 0);
            } else {
                step = stepAt(seq, Math.floor(st.t * TICKS + 1e-6));
            }
            if (!step || (!force && step === st.drawn)) return;
            st.drawn = step;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, c.width, c.height);
            drawStep(ctx, sp, step);
        };
        const keepTicking = () => {
            if (!st.paused || st.over) { ticking.add(c); startLoop(); } else ticking.delete(c);
        };
        c._tick = now => {
            // tolto dalla pagina: si ferma (come un video che non serve più)
            if (c.isConnected) st.seen = true;
            else if (st.seen) { c.stop(); return; }
            const dt = Math.max(0, Math.min(0.25, (now - st.last) / 1000));
            st.last = now;
            if (!st.paused) {
                const d = dur();
                st.t += dt * st.rate;
                if (st.t >= d) {
                    if (st.loop && d > 0) st.t %= d;
                    else {
                        st.t = d;
                        st.paused = true;
                        st.ended = true;
                        render();
                        keepTicking();
                        fire('pause');
                        fire('ended');
                        return;
                    }
                }
            }
            if (c.isConnected) render();
            keepTicking();
        };
        Object.defineProperties(c, {
            isSprite: { value: true },
            sprite: { value: sp },
            videoWidth: { get: () => c.width },
            videoHeight: { get: () => c.height },
            readyState: { get: () => 4 },
            duration: { get: () => dur() },
            currentTime: {
                get: () => st.t,
                set: v => {
                    const d = dur();
                    st.t = Math.max(0, Math.min(d, Number(v) || 0));
                    st.ended = false;
                    st.last = performance.now();
                    render();
                    fireLater('seeked');
                    fireLater('timeupdate');
                }
            },
            paused: { get: () => st.paused },
            ended: { get: () => st.ended },
            loop: { get: () => st.loop, set: v => { st.loop = !!v; } },
            playbackRate: { get: () => st.rate, set: v => { st.rate = Math.max(0.0625, Number(v) || 1); } },
            defaultPlaybackRate: { get: () => 1, set: () => { } },
            motion: {
                get: () => st.motion,
                set: m => {
                    if (!sp.seqs[m] || m === st.motion) return;
                    st.motion = m;
                    seq = sp.seqs[m];
                    st.t = 0;
                    st.ended = false;
                    render(true);
                }
            },
            currentSrc: { get: () => `sprite:${sp.id}/${st.motion}` }
        });
        c.muted = true;
        c.playsInline = true;
        c.autoplay = !!opts.autoplay;
        c.play = () => {
            if (st.ended || st.t >= dur()) st.t = 0;
            st.ended = false;
            if (st.paused) {
                st.paused = false;
                st.last = performance.now();
                fire('play');
                fire('playing');
            }
            keepTicking();
            return Promise.resolve();
        };
        c.pause = () => {
            if (st.paused) return;
            st.paused = true;
            keepTicking();
            fire('pause');
        };
        c.load = () => { };
        // al posto della mossa scelta si vede un'altra mossa che gira da sola (es. il move mentre corre);
        // null = si torna alla mossa di prima
        c.showOver = m => {
            const next = m && sp.seqs[m] ? sp.seqs[m] : null;
            if (next === st.over) return;
            st.over = next;
            st.overT0 = performance.now();
            render(true);
            keepTicking();
        };
        // si ferma del tutto (quando il disegno non serve più)
        c.stop = () => {
            st.paused = true;
            st.over = null;
            ticking.delete(c);
        };
        render(true);
        // come un video: gli eventi arrivano subito dopo
        setTimeout(() => {
            fire('loadedmetadata');
            fire('loadeddata');
            fire('canplay');
            fire('canplaythrough');
            if (c.autoplay && st.paused) c.play();
        }, 0);
        return c;
    }

    // un fotogramma fermo di una mossa, su una tela nuova (per le icone e le pose ferme)
    function still(sp, motion = 'idle', time = 0) {
        const c = document.createElement('canvas');
        c.width = sp.w;
        c.height = sp.h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const seq = sp.seqs[motion] || sp.seqs.idle;
        const step = stepAt(seq, Math.floor(time * TICKS));
        if (step) drawStep(ctx, sp, step);
        return c;
    }

    // misure del personaggio nel disegno (come quelle che il sito ricava dai video, ma esatte):
    // punto a terra = il punto dell'unità nel gioco (più in basso se i piedi scendono sotto)
    function measure(sp) {
        const [l, t, r, b] = sp.stand;
        const w = sp.w, h = sp.h;
        const gx = sp.ox, gy = sp.oy + Math.max(0, b) * SCALE;
        // riquadro di una mossa, in frazioni del disegno
        const part = k => {
            const bb = sp.boxes[k] || sp.box;
            return {
                left: (sp.ox + bb[0] * SCALE) / w, top: (sp.oy + bb[1] * SCALE) / h,
                right: (sp.ox + bb[2] * SCALE) / w, bottom: (sp.oy + bb[3] * SCALE) / h
            };
        };
        return {
            w, h,
            groundX: gx / w, groundY: gy / h,
            standX: sp.ox / w, standY: sp.oy / h,
            left: (sp.ox + l * SCALE) / w, right: (sp.ox + r * SCALE) / w,
            top: (sp.oy + t * SCALE) / h, bottom: (sp.oy + b * SCALE) / h,
            fullLeft: 0, fullRight: 1, fullTop: 0, fullBottom: 1,
            charW: (r - l) * SCALE, charH: (b - t) * SCALE,
            charUp: Math.max(1, gy - (sp.oy + t * SCALE)),
            charSide: Math.max(1, Math.max(gx - (sp.ox + l * SCALE), sp.ox + r * SCALE - gx)),
            // fin dove arriva tutta l'animazione, dal punto a terra
            ext: { left: gx, right: w - gx, up: gy, down: h - gy },
            idle: part('idle'),
            atk: part('atk')
        };
    }

    // mostri della Storia (data/story/monsters.json): stesso formato dei pezzi (cgg) delle unità: posa ferma, attacco e scatto.
    // Un boss può essere fatto di più fogli uno sopra l'altro (Supreme Goddess Mora): diventano un foglio solo
    function stackLayers(layers, imgs) {
        const cv = document.createElement('canvas');
        cv.width = Math.max(...imgs.map(i => i.naturalWidth));
        cv.height = imgs.reduce((s, i) => s + i.naturalHeight, 0);
        cv.naturalWidth = cv.width;
        cv.naturalHeight = cv.height;
        const c = cv.getContext('2d'), frames = layers[0].frames.map(() => []);
        let y = 0;
        layers.forEach((l, k) => {
            c.drawImage(imgs[k], 0, y);
            // il primo pezzo sta davanti: i fogli vanno dal più lontano al più vicino
            l.frames.forEach((parts, f) => { if (frames[f]) frames[f] = parts.map(p => { const q = p.slice(); q[7] += y; return q; }).concat(frames[f]); });
            y += imgs[k].naturalHeight;
        });
        return { img: cv, frames };
    }
    let monsterList = null;
    const monsterCache = new Map();
    function loadMonster(id) {
        id = String(id || '');
        if (!monsterCache.has(id)) {
            if (!monsterList) monsterList = fetch('../data/story/monsters.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
            monsterCache.set(id, monsterList.then(all => {
                const m = all[id];
                const layers = (m && m.layers) || [], layer = layers[0];
                if (!layer) return null;
                return Promise.all(layers.map(l => loadImage('../img/Monster/' + l.img))).then(imgs => {
                    const all = imgs.length > 1 ? stackLayers(layers, imgs) : { img: imgs[0], frames: layer.frames };
                    return prepare({ id: 'm' + id, box: m.abox || m.box, stand: m.box, cut: m.cut || 0, cutB: m.cutB || 0, fill: m.fill || null, frames: all.frames, idle: layer.idle || [], atk: layer.atk || [], move: layer.move || [] }, all.img);
                });
            }).catch(err => {
                console.warn('Mostro non caricato:', id, err);
                return null;
            }));
        }
        return monsterCache.get(id);
    }

    return { ROOT, SCALE, TICKS, custom, forget, prepare, index, has, hasNow, load, loadMonster, createPlayer, still, measure, drawStep, stepAt };
})();
// l'elenco delle unità con lo sprite si scarica subito (è piccolo)
GameSprite.index();

/* --------------------------------------------------------------------------
   PARTI IN COMUNE CON LA LISTA UNITÀ (copiate da Units/assets/main.js)
   -------------------------------------------------------------------------- */
// Array completo di tutte le arene estratte dal video
const arenaBackgrounds = [
    '../img/Arena Battle/dungeon_battle_10100.jpg',
    '../img/Arena Battle/dungeon_battle_10200.jpg',
    '../img/Arena Battle/dungeon_battle_10300.jpg',
    '../img/Arena Battle/dungeon_battle_10400.jpg',
    '../img/Arena Battle/dungeon_battle_10500.jpg',
    '../img/Arena Battle/dungeon_battle_20200.jpg',
    '../img/Arena Battle/dungeon_battle_20300.jpg',
    '../img/Arena Battle/dungeon_battle_20400.jpg',
    '../img/Arena Battle/dungeon_battle_20500.jpg',
    '../img/Arena Battle/dungeon_battle_20600.jpg',
    '../img/Arena Battle/dungeon_battle_20700.jpg',
    '../img/Arena Battle/dungeon_battle_30100.jpg',
    '../img/Arena Battle/dungeon_battle_30300.jpg',
    '../img/Arena Battle/dungeon_battle_30400.jpg',
    '../img/Arena Battle/dungeon_battle_30500.jpg',
    '../img/Arena Battle/dungeon_battle_30600.jpg',
    '../img/Arena Battle/dungeon_battle_30700.jpg',
    '../img/Arena Battle/dungeon_battle_40100.jpg',
    '../img/Arena Battle/dungeon_battle_40200.jpg',
    '../img/Arena Battle/dungeon_battle_40300.jpg',
    '../img/Arena Battle/dungeon_battle_40400.jpg',
    '../img/Arena Battle/dungeon_battle_40500.jpg',
    '../img/Arena Battle/dungeon_battle_40600.jpg',
    '../img/Arena Battle/dungeon_battle_40700.jpg',
    '../img/Arena Battle/dungeon_battle_50100.jpg',
    '../img/Arena Battle/dungeon_battle_50200.jpg',
    '../img/Arena Battle/dungeon_battle_50300.jpg',
    '../img/Arena Battle/dungeon_battle_50400.jpg',
    '../img/Arena Battle/dungeon_battle_50500.jpg',
    '../img/Arena Battle/dungeon_battle_50600.jpg',
    '../img/Arena Battle/dungeon_battle_60100.jpg',
    '../img/Arena Battle/dungeon_battle_60200.jpg',
    '../img/Arena Battle/dungeon_battle_60300.jpg',
    '../img/Arena Battle/dungeon_battle_60400.jpg',
    '../img/Arena Battle/dungeon_battle_60500.jpg',
    '../img/Arena Battle/dungeon_battle_60600.jpg',
    '../img/Arena Battle/dungeon_battle_60700.jpg',
    '../img/Arena Battle/dungeon_battle_70100.jpg',
    '../img/Arena Battle/dungeon_battle_70200.jpg',
    '../img/Arena Battle/dungeon_battle_70300.jpg',
    '../img/Arena Battle/dungeon_battle_70400.jpg',
    '../img/Arena Battle/dungeon_battle_70500.jpg',
    '../img/Arena Battle/dungeon_battle_70600.jpg',
    '../img/Arena Battle/dungeon_battle_80000.jpg',
    '../img/Arena Battle/dungeon_battle_80001.jpg',
    '../img/Arena Battle/dungeon_battle_80002.jpg',
    '../img/Arena Battle/dungeon_battle_80003.jpg',
    '../img/Arena Battle/dungeon_battle_80004.jpg',
    '../img/Arena Battle/dungeon_battle_80005.jpg',
    '../img/Arena Battle/dungeon_battle_80006.jpg',
    '../img/Arena Battle/dungeon_battle_80007.jpg',
    '../img/Arena Battle/dungeon_battle_80010.jpg',
    '../img/Arena Battle/dungeon_battle_80011.jpg',
    '../img/Arena Battle/dungeon_battle_80012.jpg',
    '../img/Arena Battle/dungeon_battle_80013.jpg',
    '../img/Arena Battle/dungeon_battle_80014.jpg',
    '../img/Arena Battle/dungeon_battle_80015.jpg',
    '../img/Arena Battle/dungeon_battle_80016.jpg',
    '../img/Arena Battle/dungeon_battle_80020.jpg',
    '../img/Arena Battle/dungeon_battle_80021.jpg',
    '../img/Arena Battle/dungeon_battle_80022.jpg',
    '../img/Arena Battle/dungeon_battle_80023.jpg',
    '../img/Arena Battle/dungeon_battle_80024.jpg',
    '../img/Arena Battle/dungeon_battle_80025.jpg',
    '../img/Arena Battle/dungeon_battle_80026.jpg',
    '../img/Arena Battle/dungeon_battle_80030.jpg',
    '../img/Arena Battle/dungeon_battle_80031.jpg',
    '../img/Arena Battle/dungeon_battle_80032.jpg',
    '../img/Arena Battle/dungeon_battle_80033.jpg',
    '../img/Arena Battle/dungeon_battle_80034.jpg',
    '../img/Arena Battle/dungeon_battle_80035.jpg',
    '../img/Arena Battle/dungeon_battle_80036.jpg',
    '../img/Arena Battle/dungeon_battle_80040.jpg',
    '../img/Arena Battle/dungeon_battle_80041.jpg',
    '../img/Arena Battle/dungeon_battle_80042.jpg',
    '../img/Arena Battle/dungeon_battle_80043.jpg',
    '../img/Arena Battle/dungeon_battle_80044.jpg',
    '../img/Arena Battle/dungeon_battle_80045.jpg',
    '../img/Arena Battle/dungeon_battle_80046.jpg',
    '../img/Arena Battle/dungeon_battle_80050.jpg',
    '../img/Arena Battle/dungeon_battle_80051.jpg',
    '../img/Arena Battle/dungeon_battle_80052.jpg',
    '../img/Arena Battle/dungeon_battle_80053.jpg',
    '../img/Arena Battle/dungeon_battle_80054.jpg',
    '../img/Arena Battle/dungeon_battle_80055.jpg',
    '../img/Arena Battle/dungeon_battle_80056.jpg',
    '../img/Arena Battle/dungeon_battle_80060.jpg',
    '../img/Arena Battle/dungeon_battle_80061.jpg',
    '../img/Arena Battle/dungeon_battle_80062.jpg',
    '../img/Arena Battle/dungeon_battle_80063.jpg',
    '../img/Arena Battle/dungeon_battle_80064.jpg',
    '../img/Arena Battle/dungeon_battle_80065.jpg',
    '../img/Arena Battle/dungeon_battle_80066.jpg',
    '../img/Arena Battle/dungeon_battle_80067.jpg',
    '../img/Arena Battle/dungeon_battle_80068.jpg',
    '../img/Arena Battle/dungeon_battle_80070.jpg',
    '../img/Arena Battle/dungeon_battle_80071.jpg',
    '../img/Arena Battle/dungeon_battle_80072.jpg',
    '../img/Arena Battle/dungeon_battle_80073.jpg',
    '../img/Arena Battle/dungeon_battle_80074.jpg',
    '../img/Arena Battle/dungeon_battle_80075.jpg',
    '../img/Arena Battle/dungeon_battle_80076.jpg',
    '../img/Arena Battle/dungeon_battle_80077.jpg',
    '../img/Arena Battle/dungeon_battle_80080.jpg',
    '../img/Arena Battle/dungeon_battle_80081.jpg',
    '../img/Arena Battle/dungeon_battle_80082.jpg',
    '../img/Arena Battle/dungeon_battle_80083.jpg',
    '../img/Arena Battle/dungeon_battle_80084.jpg',
    '../img/Arena Battle/dungeon_battle_80087.jpg',
    '../img/Arena Battle/dungeon_battle_80090.jpg',
    '../img/Arena Battle/dungeon_battle_80091.jpg',
    '../img/Arena Battle/dungeon_battle_80092.jpg',
    '../img/Arena Battle/dungeon_battle_80100.jpg',
    '../img/Arena Battle/dungeon_battle_80101.jpg',
    '../img/Arena Battle/dungeon_battle_80102.jpg',
    '../img/Arena Battle/dungeon_battle_80103.jpg',
    '../img/Arena Battle/dungeon_battle_80104.jpg',
    '../img/Arena Battle/dungeon_battle_80105.jpg',
    '../img/Arena Battle/dungeon_battle_80106.jpg',
    '../img/Arena Battle/dungeon_battle_80107.jpg',
    '../img/Arena Battle/dungeon_battle_80108.jpg',
    '../img/Arena Battle/dungeon_battle_80110.jpg',
    '../img/Arena Battle/dungeon_battle_80111.jpg',
    '../img/Arena Battle/dungeon_battle_80112.jpg',
    '../img/Arena Battle/dungeon_battle_80113.jpg',
    '../img/Arena Battle/dungeon_battle_80114.jpg',
    '../img/Arena Battle/dungeon_battle_80115.jpg',
    '../img/Arena Battle/dungeon_battle_80116.jpg',
    '../img/Arena Battle/dungeon_battle_80117.jpg',
    '../img/Arena Battle/dungeon_battle_80120.jpg',
    '../img/Arena Battle/dungeon_battle_80121.jpg',
    '../img/Arena Battle/dungeon_battle_80122.jpg',
    '../img/Arena Battle/dungeon_battle_80123.jpg',
    '../img/Arena Battle/dungeon_battle_80124.jpg',
    '../img/Arena Battle/dungeon_battle_80125.jpg',
    '../img/Arena Battle/dungeon_battle_80126.jpg',
    '../img/Arena Battle/dungeon_battle_80127.jpg',
    '../img/Arena Battle/dungeon_battle_80130.jpg',
    '../img/Arena Battle/dungeon_battle_80131.jpg',
    '../img/Arena Battle/dungeon_battle_80132.jpg',
    '../img/Arena Battle/dungeon_battle_80133.jpg',
    '../img/Arena Battle/dungeon_battle_80134.jpg',
    '../img/Arena Battle/dungeon_battle_80135.jpg',
    '../img/Arena Battle/dungeon_battle_80136.jpg',
    '../img/Arena Battle/dungeon_battle_80140.jpg',
    '../img/Arena Battle/dungeon_battle_80141.jpg',
    '../img/Arena Battle/dungeon_battle_80142.jpg',
    '../img/Arena Battle/dungeon_battle_80143.jpg',
    '../img/Arena Battle/dungeon_battle_80144.jpg',
    '../img/Arena Battle/dungeon_battle_80145.jpg',
    '../img/Arena Battle/dungeon_battle_80146.jpg',
    '../img/Arena Battle/dungeon_battle_80147.jpg',
    '../img/Arena Battle/dungeon_battle_80150.jpg',
    '../img/Arena Battle/dungeon_battle_80151.jpg',
    '../img/Arena Battle/dungeon_battle_80152.jpg',
    '../img/Arena Battle/dungeon_battle_80153.jpg',
    '../img/Arena Battle/dungeon_battle_80154.jpg',
    '../img/Arena Battle/dungeon_battle_80155.jpg',
    '../img/Arena Battle/dungeon_battle_80156.jpg',
    '../img/Arena Battle/dungeon_battle_80157.jpg',
    '../img/Arena Battle/dungeon_battle_80160.jpg',
    '../img/Arena Battle/dungeon_battle_80161.jpg',
    '../img/Arena Battle/dungeon_battle_80162.jpg',
    '../img/Arena Battle/dungeon_battle_80163.jpg',
    '../img/Arena Battle/dungeon_battle_80166.jpg',
    '../img/Arena Battle/dungeon_battle_80167.jpg',
    '../img/Arena Battle/dungeon_battle_80170.jpg',
    '../img/Arena Battle/dungeon_battle_80171.jpg',
    '../img/Arena Battle/dungeon_battle_80172.jpg',
    '../img/Arena Battle/dungeon_battle_80173.jpg',
    '../img/Arena Battle/dungeon_battle_80174.jpg',
    '../img/Arena Battle/dungeon_battle_80175.jpg',
    '../img/Arena Battle/dungeon_battle_80176.jpg',
    '../img/Arena Battle/dungeon_battle_80177.jpg',
    '../img/Arena Battle/dungeon_battle_80180.jpg',
    '../img/Arena Battle/dungeon_battle_80181.jpg',
    '../img/Arena Battle/dungeon_battle_80182.jpg',
    '../img/Arena Battle/dungeon_battle_80183.jpg',
    '../img/Arena Battle/dungeon_battle_80184.jpg',
    '../img/Arena Battle/dungeon_battle_80185.jpg',
    '../img/Arena Battle/dungeon_battle_80186_01.jpg',
    '../img/Arena Battle/dungeon_battle_80186_02.jpg',
    '../img/Arena Battle/dungeon_battle_80186_03.jpg',
    '../img/Arena Battle/dungeon_battle_80187.jpg',
    '../img/Arena Battle/dungeon_battle_80190.jpg',
    '../img/Arena Battle/dungeon_battle_80191.jpg',
    '../img/Arena Battle/dungeon_battle_80192.jpg',
    '../img/Arena Battle/dungeon_battle_80193.jpg',
    '../img/Arena Battle/dungeon_battle_80194.jpg',
    '../img/Arena Battle/dungeon_battle_80195.jpg',
    '../img/Arena Battle/dungeon_battle_80801.jpg',
    '../img/Arena Battle/dungeon_battle_80802.jpg',
    '../img/Arena Battle/dungeon_battle_81000.jpg',
    '../img/Arena Battle/dungeon_battle_81001.jpg',
    '../img/Arena Battle/dungeon_battle_81002.jpg',
    '../img/Arena Battle/dungeon_battle_81003.jpg',
    '../img/Arena Battle/dungeon_battle_81004.jpg',
    '../img/Arena Battle/dungeon_battle_81005.jpg',
    '../img/Arena Battle/dungeon_battle_81006.jpg',
    '../img/Arena Battle/dungeon_battle_81007.jpg',
    '../img/Arena Battle/dungeon_battle_81010.jpg',
    '../img/Arena Battle/dungeon_battle_81011.jpg',
    '../img/Arena Battle/dungeon_battle_81012.jpg',
    '../img/Arena Battle/dungeon_battle_81013.jpg',
    '../img/Arena Battle/dungeon_battle_81014.jpg',
    '../img/Arena Battle/dungeon_battle_81015.jpg',
    '../img/Arena Battle/dungeon_battle_81016.jpg',
    '../img/Arena Battle/dungeon_battle_81017.jpg',
    '../img/Arena Battle/dungeon_battle_81018.jpg',
    '../img/Arena Battle/dungeon_battle_81019.jpg',
    '../img/Arena Battle/dungeon_battle_81020.jpg',
    '../img/Arena Battle/dungeon_battle_81021.jpg',
    '../img/Arena Battle/dungeon_battle_81022.jpg',
    '../img/Arena Battle/dungeon_battle_81023.jpg',
    '../img/Arena Battle/dungeon_battle_81024.jpg',
    '../img/Arena Battle/dungeon_battle_81025.jpg',
    '../img/Arena Battle/dungeon_battle_81026.jpg',
    '../img/Arena Battle/dungeon_battle_81027.jpg',
    '../img/Arena Battle/dungeon_battle_81028.jpg',
    '../img/Arena Battle/dungeon_battle_81029.jpg',
    '../img/Arena Battle/dungeon_battle_81030.jpg',
    '../img/Arena Battle/dungeon_battle_81031.jpg',
    '../img/Arena Battle/dungeon_battle_81032.jpg',
    '../img/Arena Battle/dungeon_battle_81033.jpg',
    '../img/Arena Battle/dungeon_battle_81034.jpg',
    '../img/Arena Battle/dungeon_battle_81035.jpg',
    '../img/Arena Battle/dungeon_battle_81036.jpg',
    '../img/Arena Battle/dungeon_battle_81037.jpg',
    '../img/Arena Battle/dungeon_battle_81040.jpg',
    '../img/Arena Battle/dungeon_battle_81041.jpg',
    '../img/Arena Battle/dungeon_battle_81042.jpg',
    '../img/Arena Battle/dungeon_battle_81043.jpg',
    '../img/Arena Battle/dungeon_battle_81044.jpg',
    '../img/Arena Battle/dungeon_battle_81045.jpg',
    '../img/Arena Battle/dungeon_battle_81046.jpg',
    '../img/Arena Battle/dungeon_battle_81047.jpg',
    '../img/Arena Battle/dungeon_battle_81048.jpg',
    '../img/Arena Battle/dungeon_battle_81049.jpg',
    '../img/Arena Battle/dungeon_battle_81050.jpg',
    '../img/Arena Battle/dungeon_battle_81060.jpg',
    '../img/Arena Battle/dungeon_battle_81061.jpg',
    '../img/Arena Battle/dungeon_battle_81062.jpg',
    '../img/Arena Battle/dungeon_battle_81063.jpg',
    '../img/Arena Battle/dungeon_battle_81064.jpg',
    '../img/Arena Battle/dungeon_battle_81065.jpg',
    '../img/Arena Battle/dungeon_battle_81066.jpg',
    '../img/Arena Battle/dungeon_battle_100000.jpg',
    '../img/Arena Battle/dungeon_battle_100100.jpg',
    '../img/Arena Battle/dungeon_battle_100200.jpg',
    '../img/Arena Battle/dungeon_battle_100300.jpg',
    '../img/Arena Battle/dungeon_battle_100400.jpg',
    '../img/Arena Battle/dungeon_battle_100500.jpg',
    '../img/Arena Battle/dungeon_battle_100600.jpg',
    '../img/Arena Battle/dungeon_battle_100800.jpg',
    '../img/Arena Battle/dungeon_battle_101400.jpg',
    '../img/Arena Battle/dungeon_battle_101401.jpg',
    '../img/Arena Battle/dungeon_battle_101402.jpg',
    '../img/Arena Battle/dungeon_battle_101403.jpg',
    '../img/Arena Battle/dungeon_battle_101404.jpg',
    '../img/Arena Battle/dungeon_battle_101500.jpg',
    '../img/Arena Battle/dungeon_battle_101600.jpg',
    '../img/Arena Battle/dungeon_battle_101700.jpg',
    '../img/Arena Battle/dungeon_battle_101800.jpg',
    '../img/Arena Battle/dungeon_battle_101900.jpg',
    '../img/Arena Battle/dungeon_battle_102000.jpg',
    '../img/Arena Battle/dungeon_battle_102100.jpg',
    '../img/Arena Battle/dungeon_battle_102200.jpg',
    '../img/Arena Battle/dungeon_battle_102300.jpg',
    '../img/Arena Battle/dungeon_battle_102400.jpg',
    '../img/Arena Battle/dungeon_battle_102500.jpg',
    '../img/Arena Battle/dungeon_battle_102600.jpg',
    '../img/Arena Battle/dungeon_battle_102700.jpg',
    '../img/Arena Battle/dungeon_battle_102701.jpg',
    '../img/Arena Battle/dungeon_battle_102702.jpg',
    '../img/Arena Battle/dungeon_battle_102800.jpg',
    '../img/Arena Battle/dungeon_battle_102900.jpg',
    '../img/Arena Battle/dungeon_battle_102901.jpg',
    '../img/Arena Battle/dungeon_battle_103001.jpg',
    '../img/Arena Battle/dungeon_battle_103010.jpg',
    '../img/Arena Battle/dungeon_battle_103011.jpg',
    '../img/Arena Battle/dungeon_battle_103012.jpg',
    '../img/Arena Battle/dungeon_battle_103013.jpg',
    '../img/Arena Battle/dungeon_battle_103014.jpg',
    '../img/Arena Battle/dungeon_battle_103015.jpg',
    '../img/Arena Battle/dungeon_battle_103020.jpg',
    '../img/Arena Battle/dungeon_battle_103021.jpg',
    '../img/Arena Battle/dungeon_battle_103030.jpg',
    '../img/Arena Battle/dungeon_battle_103042.jpg',
    '../img/Arena Battle/dungeon_battle_103050.jpg',
    '../img/Arena Battle/dungeon_battle_103070.jpg',
    '../img/Arena Battle/dungeon_battle_103071.jpg',
    '../img/Arena Battle/dungeon_battle_103072.jpg',
    '../img/Arena Battle/dungeon_battle_103080.jpg',
    '../img/Arena Battle/dungeon_battle_103081.jpg',
    '../img/Arena Battle/dungeon_battle_103082.jpg',
    '../img/Arena Battle/dungeon_battle_103083.jpg',
    '../img/Arena Battle/dungeon_battle_103090.jpg',
    '../img/Arena Battle/dungeon_battle_103091.jpg',
    '../img/Arena Battle/dungeon_battle_800117.jpg',
    '../img/Arena Battle/dungeon_battle_800118.jpg',
    '../img/Arena Battle/dungeon_battle_830124.jpg',
    '../img/Arena Battle/dungeon_battle_830125.jpg',
    '../img/Arena Battle/dungeon_battle_830127.jpg',
    '../img/Arena Battle/dungeon_battle_1000000.jpg',
    '../img/Arena Battle/dungeon_battle_2000000.jpg',
    '../img/Arena Battle/dungeon_battle_2001000.jpg',
    '../img/Arena Battle/dungeon_battle_2002000.jpg',
    '../img/Arena Battle/dungeon_battle_3000000.jpg',
    '../img/Arena Battle/dungeon_battle_3000001.jpg',
    '../img/Arena Battle/dungeon_battle_8000110.jpg',
    '../img/Arena Battle/dungeon_battle_8000120.jpg',
    '../img/Arena Battle/dungeon_battle_8000130.jpg',
    '../img/Arena Battle/dungeon_battle_8001422.jpg',
    '../img/Arena Battle/dungeon_battle_8001423.jpg',
    '../img/Arena Battle/dungeon_battle_8001431.jpg',
    '../img/Arena Battle/dungeon_battle_8001432.jpg',
    '../img/Arena Battle/dungeon_battle_8300101.jpg',
    '../img/Arena Battle/dungeon_battle_8300102.jpg',
    '../img/Arena Battle/dungeon_battle_8300103.jpg',
    '../img/Arena Battle/dungeon_battle_8300104.jpg',
    '../img/Arena Battle/dungeon_battle_8300105.jpg',
    '../img/Arena Battle/dungeon_battle_8300106.jpg',
    '../img/Arena Battle/dungeon_battle_8300107.jpg',
    '../img/Arena Battle/dungeon_battle_8300108.jpg',
    '../img/Arena Battle/dungeon_battle_8300109.jpg',
    '../img/Arena Battle/dungeon_battle_8300110.jpg',
    '../img/Arena Battle/dungeon_battle_8300111.jpg',
    '../img/Arena Battle/dungeon_battle_8300112.jpg',
    '../img/Arena Battle/dungeon_battle_8300113.jpg',
    '../img/Arena Battle/dungeon_battle_8300114.jpg',
    '../img/Arena Battle/dungeon_battle_8300115.jpg',
    '../img/Arena Battle/dungeon_battle_8300116.jpg',
    '../img/Arena Battle/dungeon_battle_8300117.jpg',
    '../img/Arena Battle/dungeon_battle_8301200.png',
    '../img/Arena Battle/dungeon_battle_8310060.jpg',
    '../img/Arena Battle/dungeon_battle_8320060.jpg',
    '../img/Arena Battle/dungeon_battle_8330060.jpg',
    '../img/Arena Battle/dungeon_battle_8340060.jpg',
    '../img/Arena Battle/dungeon_battle_8350060.jpg',
    '../img/Arena Battle/dungeon_battle_8360060.jpg',
    '../img/Arena Battle/dungeon_battle_8510001.jpg',
    '../img/Arena Battle/dungeon_battle_8510002.jpg',
    // sfondi che erano nella cartella ma non nella lista (hanno anche le animazioni)
    '../img/Arena Battle/dungeon_battle_103041.jpg',
    '../img/Arena Battle/dungeon_battle_10600.jpg',
    '../img/Arena Battle/dungeon_battle_10700.jpg',
    '../img/Arena Battle/dungeon_battle_10800.jpg',
    '../img/Arena Battle/dungeon_battle_20100.jpg',
    '../img/Arena Battle/dungeon_battle_30200.jpg',
    '../img/Arena Battle/dungeon_battle_50700.jpg',
    '../img/Arena Battle/dungeon_battle_70700.jpg',
    '../img/Arena Battle/dungeon_battle_80085.jpg',
    '../img/Arena Battle/dungeon_battle_80086.jpg',
    '../img/Arena Battle/dungeon_battle_80137.jpg',
    '../img/Arena Battle/dungeon_battle_80164.jpg',
    '../img/Arena Battle/dungeon_battle_80165.jpg',
    '../img/Arena Battle/dungeon_battle_80901.jpg',
    '../img/Arena Battle/dungeon_battle_80902.jpg'
];

function evoCanReadPixels(el) {
    try {
        const c = document.createElement('canvas');
        c.width = c.height = 1;
        const ctx = c.getContext('2d');
        ctx.drawImage(el, 0, 0, 1, 1);
        ctx.getImageData(0, 0, 1, 1);
        return true;
    } catch (err) {
        return false;
    }
}

const NO_WEBM_ALPHA = (() => {
    const ua = navigator.userAgent || '';
    const isIOS = /iP(hone|ad|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isMacSafari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android/i.test(ua);
    return isIOS || isMacSafari;
})();

const WEBM_RE = /\.webm(\?.*)?$/i;

const MOV_RE = /\.mov(\?.*)?$/i;

function withExtension(src, ext) {
    return WEBM_RE.test(src || '') ? String(src).replace(WEBM_RE, ext) : '';
}

// Elenco dei file da provare, in ordine, per un'animazione del JSON
// (nel JSON va bene anche il .mov: viene trattato come il .webm con lo stesso nome)
function getAnimationCandidates(src) {
    if (!src) return [];
    // .gif nel JSON: si usa sempre la .webp con lo stesso nome, mai la .gif
    if (/\.gif(\?.*)?$/i.test(src)) return [String(src).replace(/\.gif(\?.*)?$/i, '.webp')];
    const base = MOV_RE.test(src) ? String(src).replace(MOV_RE, '.webm') : src;
    if (!WEBM_RE.test(base)) return [src];
    return NO_WEBM_ALPHA
        ? [withExtension(base, '.webp')]   // iPhone, iPad, Safari: solo la .webp
        : [base];                          // PC e Android: solo il .webm
}

function pickAnimationSrc(src) {
    return getAnimationCandidates(src)[0] || '';
}

// posizione della tela della gif dentro la tela del webm (misurata sulle unità, 0.1 = 10%)
const GIF_IN_WEBM = { left: -0.1377, top: -0.0912, width: 0.8838 };

const GIF_RE = /\.gif(\?.*)?$/i;

function readCssNumber(el, name, fallback) {
    const v = parseFloat(getComputedStyle(el).getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
}

const CENTER_SAMPLE_WIDTH = 2700;   // i video .webm si leggono interi (rimpiccioliti, l'ombra si confonde e l'unità si sposta)

const CENTER_SAMPLE_WIDTH_IMG = 2600;   // le .webp si leggono intere, pixel per pixel (anche quelle molto larghe)

const CENTER_MIN_ALPHA = 40;       // sotto questo valore il pixel è considerato trasparente

const CENTER_TRIM = 0.02;

const GROUND_TRIM = 0.003;         // per il bordo basso si ignora pochissimo, così l'ombra resta dentro

const GROUND_BAND = 0.12;          // la "parte bassa" usata per il centro orizzontale: 12% dell'altezza

const SHADOW_RATIO = 3.3;   // le ombre del gioco sono ellissi circa 3,3 volte più larghe che alte

// relaxed = seconda prova, per le ombre "colorate": quando l'ombra è disegnata sopra un cerchio
// magico o un effetto di luce prende un po' del suo colore (es. blu scuro su Leviathan Sage Elimo).
// Allora conta quanto è scura (luminosità), non solo se è grigia/nera.
function findShadowGround(pixels, cw, ch, top, bottom, charWidth, relaxed = false) {
    const isShadow = i => {
        const a = pixels[i + 3];
        if (a < 25 || a > 235) return false;
        if (relaxed) return 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2] <= 70;
        return Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) <= 60;
    };
    const alphaAt = (x, y) => pixels[(y * cw + x) * 4 + 3];
    const start = top + Math.floor((bottom - top) * 0.5);
    const rows = new Array(ch).fill(0);
    for (let y = start; y < ch; y++) {
        for (let x = 0; x < cw; x++) if (isShadow((y * cw + x) * 4)) rows[y]++;
    }
    // la fascia di righe consecutive con più pixel d'ombra
    let best = null;
    for (let y = start; y < ch;) {
        if (rows[y] > 0) {
            const s = y; let tot = 0;
            while (y < ch && rows[y] > 0) { tot += rows[y]; y++; }
            if (!best || tot > best.tot) best = { s, e: y, tot };
        } else y++;
    }
    if (!best) return null;
    // bordi dell'ombra riga per riga. Un bordo è "libero" se accanto c'è il vuoto;
    // se invece accanto c'è il personaggio o un effetto (ali, scie di luce), quel pezzo
    // d'ombra è coperto e il vero bordo non si vede.
    let minX = cw, maxX = -1, freeLeft = false, freeRight = false;
    const mids = [];
    for (let y = best.s; y < best.e; y++) {
        let l = -1, r = -1;
        for (let x = 0; x < cw; x++) {
            if (isShadow((y * cw + x) * 4)) { if (l < 0) l = x; r = x; }
        }
        if (l < 0) continue;
        if (l < minX) minX = l;
        if (r > maxX) maxX = r;
        const lf = l < 2 || (alphaAt(l - 1, y) < 25 && alphaAt(l - 2, y) < 25);
        const rf = r > cw - 3 || (alphaAt(r + 1, y) < 25 && alphaAt(r + 2, y) < 25);
        if (lf) freeLeft = true;
        if (rf) freeRight = true;
        if (lf && rf) mids.push((l + r + 1) / 2);
    }
    const width = maxX - minX + 1, height = best.e - best.s;
    // deve sembrare un'ombra: abbastanza larga e più larga che alta
    if (best.tot < 12 || width < 6 || width < 0.12 * charWidth || height > 0.6 * width) return null;
    // nella seconda prova l'ombra deve essere anche bassa (non una zona scura qualsiasi del disegno)
    if (relaxed && height > 40) return null;
    // e deve stare in fondo al disegno (non una parte scura del corpo, come ali o capelli)
    if (relaxed && best.e < bottom - 0.12 * (bottom - top)) return null;
    let cx;
    if (mids.length) {
        // righe con tutti e due i bordi visibili: il centro è a metà (si prende il valore di mezzo)
        mids.sort((a, b) => a - b);
        const k = mids.length >> 1;
        cx = mids.length % 2 ? mids[k] : (mids[k - 1] + mids[k]) / 2;
    } else {
        // un lato è sempre coperto: la larghezza vera si stima dall'altezza dell'ombra
        const est = Math.max(width, SHADOW_RATIO * height);
        if (freeLeft && !freeRight) cx = minX + est / 2;
        else if (freeRight && !freeLeft) cx = maxX + 1 - est / 2;
        else cx = (minX + maxX + 1) / 2;
    }
    // y = bordo basso dell'ombra, cy = centro dell'ombra.
    // Se si vede solo una striscia sottile in fondo (il resto è coperto, per esempio da cristalli
    // o da un vestito lungo), il centro vero è più in alto: si stima dalla larghezza dell'ombra.
    let cy = (best.s + best.e) / 2;
    const expectedHeight = width / SHADOW_RATIO;
    if (height < 10 && height < 0.6 * expectedHeight) cy = best.e - expectedHeight / 2;
    return { x: cx / cw, y: best.e / ch, cy: cy / ch };
}

// Unità senza ombra ma con un alone luminoso sul terreno (es. Lux Halcyon Atro): la parte più bassa
// è tutta semitrasparente e il punto più basso è il bordo dell'alone, non i piedi.
// Il centro dell'alone si stima come per le ombre (ellisse 3,3 volte più larga che alta).
// Restituisce null se in basso ci sono i piedi o il corpo (pixel pieni).
function groundGlowCenter(pixels, cw, ch, top, lowest, bottom) {
    // "lowest" = ultima riga con qualcosa (per vedere se in fondo c'è solo luce trasparente),
    // "bottom" = bordo basso senza le punte isolate (per stimare il centro dell'alone)
    const thin = Math.max(2, Math.round((lowest - top) * 0.06));
    let vis = 0, soft = 0;
    for (let y = Math.max(0, lowest - thin); y < lowest; y++) {
        for (let x = 0; x < cw; x++) {
            const a = pixels[(y * cw + x) * 4 + 3];
            if (a >= CENTER_MIN_ALPHA) { vis++; if (a < 235) soft++; }
        }
    }
    if (!vis || soft / vis < 0.8) return null;
    const h = bottom - top;
    const band = Math.max(2, Math.round(h * GROUND_BAND));
    let maxW = 0;
    for (let y = Math.max(0, bottom - band); y < bottom; y++) {
        let l = -1, r = -1;
        for (let x = 0; x < cw; x++) {
            if (pixels[(y * cw + x) * 4 + 3] >= CENTER_MIN_ALPHA) { if (l < 0) l = x; r = x; }
        }
        if (l >= 0) maxW = Math.max(maxW, r - l + 1);
    }
    if (!maxW) return null;
    // quante righe in fondo sono solo luce trasparente: se sono poche rispetto a un alone
    // tondo, è una striscia piatta di luce sul terreno (es. Sorrow Sibyl Eliza): i piedi
    // stanno al centro della striscia
    let softH = 0;
    for (let y = lowest - 1; y >= top; y--) {
        let v = 0, sf = 0;
        for (let x = 0; x < cw; x++) {
            const a = pixels[(y * cw + x) * 4 + 3];
            if (a >= CENTER_MIN_ALPHA) { v++; if (a < 235) sf++; }
        }
        if (!v || sf / v < 0.8) break;
        softH++;
    }
    const expected = maxW / SHADOW_RATIO;
    if (softH < 0.35 * expected) return (lowest - softH / 2) / ch;
    return Math.max(top, bottom - expected / 2) / ch;
}

// Ombra "piena": su alcune unità l'ombra è disegnata sopra un alone di luce e nel file è diventata
// una macchia scura NON trasparente sotto i piedi. Si cerca, nella parte bassa, la fascia di righe
// con una lunga striscia orizzontale di pixel scuri (più lunga di stivali e contorni).
function findDarkShadow(pixels, cw, ch, top, bottom, charWidth) {
    const isDark = i => pixels[i + 3] >= 200 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) <= 100;
    const minRun = Math.max(8, 0.1 * charWidth);
    const start = Math.max(0, bottom - Math.floor((bottom - top) * 0.35));
    const rows = [];
    for (let y = start; y < bottom; y++) {
        // la striscia scura più lunga della riga (si saltano buchi di 1-2 pixel)
        let best = { n: 0, s: -1, e: -1 }, s = -1, last = -10;
        for (let x = 0; x < cw; x++) {
            if (!isDark((y * cw + x) * 4)) continue;
            if (s < 0 || x - last > 3) {
                if (s >= 0 && last - s + 1 > best.n) best = { n: last - s + 1, s, e: last };
                s = x;
            }
            last = x;
        }
        if (s >= 0 && last - s + 1 > best.n) best = { n: last - s + 1, s, e: last };
        rows.push({ y, ...best });
    }
    // la fascia di righe consecutive con le strisce lunghe
    let pick = null, cur = [];
    const close = () => {
        if (cur.length >= 3) {
            const tot = cur.reduce((t, r) => t + r.n, 0);
            if (!pick || tot > pick.tot) pick = { tot, rows: cur };
        }
        cur = [];
    };
    rows.forEach(r => { if (r.n >= minRun) cur.push(r); else close(); });
    close();
    if (!pick) return null;
    const mids = pick.rows.map(r => (r.s + r.e + 1) / 2).sort((a, b) => a - b);
    const k = mids.length >> 1;
    const cx = mids.length % 2 ? mids[k] : (mids[k - 1] + mids[k]) / 2;
    const first = pick.rows[0].y, last = pick.rows[pick.rows.length - 1].y + 1;
    // y = bordo basso della macchia, cy = suo centro (come per le ombre normali)
    return { x: cx / cw, y: last / ch, cy: (first + last) / 2 / ch };
}

// prima e ultima riga (o colonna) occupate dal personaggio, ignorando i puntini isolati ai bordi
function trimmedRange(counts, total, trim = CENTER_TRIM) {
    const skip = total * trim;
    let seen = 0, first = 0, last = counts.length - 1;
    for (let i = 0; i < counts.length; i++) {
        seen += counts[i];
        if (seen > skip) { first = i; break; }
    }
    seen = 0;
    for (let i = counts.length - 1; i >= 0; i--) {
        seen += counts[i];
        if (seen > skip) { last = i; break; }
    }
    return { first, last };
}

function trimmedCenter(counts, total) {
    const { first, last } = trimmedRange(counts, total);
    return (first + last + 1) / 2 / counts.length;
}

const WEBM_PER_GIF = [
    { width: 2127, scale: 1 },
    { width: 2614, scale: GIF_IN_WEBM.width * 2614 / 1197 }   // circa 1,93
];

// le animazioni .png di library.bravefrontier.jp (tela 640x400) sono disegnate a metà grandezza
// rispetto ai nostri .webp/.gif: stessa unità 94 px contro 188 px (Lucina), 55 contro 110 (Vargas).
// Si raddoppiano, così hanno la stessa grandezza delle altre unità
const OUTSIDE_PNG_SCALE = 2;

// misure dello sprite (esatte: il gioco dice dove sta l'unità), nello stesso formato di measureCharacter
function spriteCharacter(el) {
    const g = GameSprite.measure(el.sprite);
    return {
        w: g.w, h: g.h,
        standX: g.standX, standY: g.standY,
        left: g.left, right: g.right, top: g.top, bottom: g.bottom,
        fullLeft: g.idle.left, fullRight: g.idle.right, fullTop: g.idle.top, fullBottom: g.idle.bottom,
        charX: ((0.5 - g.groundX) * 100).toFixed(2),
        charY: ((0.5 - g.groundY) * 100).toFixed(2),
        charW: g.charW.toFixed(1),
        charH: g.charH.toFixed(1),
        charUp: g.charUp.toFixed(1),
        charSide: g.charSide.toFixed(1),
        sprite: true
    };
}

// quanto va ridotto o ingrandito questo file per avere la scala delle .gif (0 = regola di prima)
function pixelFileScale(el, width) {
    // lo sprite è disegnato alla stessa grandezza dei .webm e delle .webp
    if (el.isSprite) return 1;
    if (el.tagName === 'VIDEO') {
        // i vecchi .webm con tela 2614x1535 sono ingranditi: si riducono; tutti gli altri sono 1:1
        const family = WEBM_PER_GIF.find(f => Math.abs(width - f.width) <= 4);
        return family ? 1 / family.scale : 1;
    }
    const src = (el.getAttribute('src') || '').split('?')[0].toLowerCase();
    if (/\.png$/.test(src)) return OUTSIDE_PNG_SCALE;
    return /\.(gif|webp)$/.test(src) ? 1 : 0;
}

const ANIM_GROUND_FIX = {
    'Phantom-Victor-Zephyr': { x: 0.5855, y: 0.762, cy: 0.742 }   // Zefiro fantasma vincente
};

function animGroundFix(el) {
    let src = String(el.currentSrc || el.src || '');
    try { src = decodeURIComponent(src); } catch (err) { /* nome già leggibile */ }
    const name = src.split(/[?#]/)[0].split('/').pop().replace(/-(default|idle|atk)\.\w+$/i, '');
    return ANIM_GROUND_FIX[name] || null;
}

// Misura il personaggio sul primo fotogramma del file: punto a terra (ombra o piedi) e grandezza.
// Restituisce null se il file non è ancora pronto. Si usa per l'animazione grande e per le basi delle evoluzioni.
function measureCharacter(el) {
    if (el.isSprite) return spriteCharacter(el);
    const w = el.naturalWidth || el.videoWidth;
    const h = el.naturalHeight || el.videoHeight;
    if (!w || !h) return null;
    const m = { w, h };
    // file di un altro sito (library.bravefrontier.jp): i pixel non si possono leggere,
    // si lascia il personaggio centrato senza scrivere errori nella console
    if (!evoCanReadPixels(el)) return m;

    try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(w, el.tagName === 'IMG' ? CENTER_SAMPLE_WIDTH_IMG : CENTER_SAMPLE_WIDTH);
        canvas.height = Math.max(1, Math.round(canvas.width * h / w));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

        const cols = new Array(canvas.width).fill(0);
        const rows = new Array(canvas.height).fill(0);
        let total = 0;
        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                if (pixels[(y * canvas.width + x) * 4 + 3] >= CENTER_MIN_ALPHA) {
                    cols[x]++; rows[y]++; total++;
                }
            }
        }
        // tela vuota o senza trasparenza: resta centrata la tela intera
        if (total && total < canvas.width * canvas.height) {
            const cr = trimmedRange(cols, total);
            const rr = trimmedRange(rows, total);
            // PUNTO A TERRA: il bordo più basso del personaggio (piedi o ombra) e,
            // in orizzontale, il centro della sua parte più bassa. È questo punto che
            // il CSS mette sul "pavimento" del riquadro (--ground-y).
            const bottom = trimmedRange(rows, total, GROUND_TRIM).last + 1;
            const band = Math.max(2, Math.round((bottom - rr.first) * GROUND_BAND));
            let sumX = 0, count = 0;
            for (let y = Math.max(0, bottom - band); y < bottom; y++) {
                for (let x = 0; x < canvas.width; x++) {
                    if (pixels[(y * canvas.width + x) * 4 + 3] >= CENTER_MIN_ALPHA) { sumX += x + 0.5; count++; }
                }
            }
            let groundX = count ? sumX / count / canvas.width : trimmedCenter(cols, total);
            let groundY = bottom / canvas.height;
            const shadow = findShadowGround(pixels, canvas.width, canvas.height, rr.first, bottom, cr.last - cr.first + 1)
                || findShadowGround(pixels, canvas.width, canvas.height, rr.first, bottom, cr.last - cr.first + 1, true);
            if (shadow) { groundX = shadow.x; groundY = shadow.y; }
            // senza ombra trasparente ma con un alone sul terreno: forse l'ombra è "fusa" con l'alone
            // (macchia scura piena sotto i piedi, come Ice Legend Selena)
            // (qui si usa il bordo basso vero, senza togliere le punte sottili dell'alone)
            const lowest = trimmedRange(rows, total, 0).last + 1;
            const glowY = shadow ? null : groundGlowCenter(pixels, canvas.width, canvas.height, rr.first, lowest, bottom);
            const blob = glowY === null ? null : findDarkShadow(pixels, canvas.width, canvas.height, rr.first, lowest, cr.last - cr.first + 1);
            if (blob) { groundX = blob.x; groundY = blob.y; }
            // ombra sistemata a mano (ANIM_GROUND_FIX), se c'è
            const fix = animGroundFix(el);
            if (fix) { groundX = fix.x; groundY = fix.y; }
            // per le basi delle evoluzioni: il centro dell'ombra (o i piedi, se l'ombra non c'è)
            m.standX = groundX;
            m.standY = fix ? fix.cy : (shadow ? shadow.cy : (blob ? blob.cy : (glowY !== null ? glowY : groundY)));
            m.left = cr.first / canvas.width;
            m.right = (cr.last + 1) / canvas.width;
            m.top = rr.first / canvas.height;
            // bordi completi (anche punte sottili, scintille): per non far uscire niente dai riquadri
            const fullC = trimmedRange(cols, total, 0);
            const fullR = trimmedRange(rows, total, 0);
            m.fullLeft = fullC.first / canvas.width;
            m.fullRight = (fullC.last + 1) / canvas.width;
            m.fullTop = fullR.first / canvas.height;
            m.fullBottom = (fullR.last + 1) / canvas.height;
            m.charX = ((0.5 - groundX) * 100).toFixed(2);
            m.charY = ((0.5 - groundY) * 100).toFixed(2);
            // grandezza del personaggio nel file, per non farlo uscire dal riquadro
            m.charW = ((cr.last - cr.first + 1) / canvas.width * w).toFixed(1);
            m.charH = ((rr.last - rr.first + 1) / canvas.height * h).toFixed(1);
            m.charUp = Math.max(1, (groundY - rr.first / canvas.height) * h).toFixed(1);
            m.charSide = Math.max(1, Math.max(groundX - cr.first / canvas.width, (cr.last + 1) / canvas.width - groundX) * w).toFixed(1);
        }
    } catch (err) {
        console.warn('Centratura automatica non riuscita:', err);
    }
    return m;
}

const DUNGEON_FX_LIST_URL = '../data/dungeon-fx.json';

const DUNGEON_FX_FOLDER = '../video/battle dungeon/';

const DUNGEON_STAGE_W = 640;     // grandezza dello sfondo nel gioco

const DUNGEON_STAGE_H = 440;

const DUNGEON_STAGE_TOP = 100;   // lo sfondo comincia 100 pixel sotto il bordo della scena (640x640)

const DUNGEON_FX_FPS = 24;       // se il file non lo dice

const DUNGEON_TWIPS = 20;        // nei file .sam le misure sono in ventesimi di pixel

let dungeonFxList = null;

let dungeonFxListPromise = null;

const dungeonSamCache = new Map();     // cartella -> Promise(animazione pronta)

function loadDungeonFxList() {
    if (!dungeonFxListPromise) {
        dungeonFxListPromise = fetch(DUNGEON_FX_LIST_URL)
            .then(r => (r.ok ? r.json() : {}))
            .catch(() => ({}))
            .then(data => { dungeonFxList = data || {}; return dungeonFxList; });
    }
    return dungeonFxListPromise;
}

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

const DUNGEON_LIGHT_FOLDER = /(light|flare|flash|shine|sun|fire|thunder|magma|kira|krkr|fyfy|gorst|\dlake|tyndall|tyundall|komorebi)/i;

function dungeonPieceBlend(pic, folderIsAdd, folderIsLight) {
    try {
        const w = Math.max(1, Math.min(64, pic.naturalWidth)), h = Math.max(1, Math.min(64, pic.naturalHeight));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(pic, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data;
        const total = w * h;
        let visible = 0, bright = 0, opaque = 0, alphaSum = 0, darkAlpha = 0, lumAlpha = 0;
        for (let i = 0; i < px.length; i += 4) {
            const a = px[i + 3];
            if (a < 8) continue;
            visible++;
            const m = Math.max(px[i], px[i + 1], px[i + 2]);
            if (m > 12) bright++;
            if (a > 250) opaque++;
            alphaSum += a;
            if (m < 40) darkAlpha += a;
            lumAlpha += a * (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]);
        }
        if (visible > 0 && bright === 0 && opaque / total > 0.9) return 'skip';   // rettangolo nero
        if (!folderIsAdd) return 'normal';
        if (folderIsLight) return 'add';                                          // cartella di luci: si somma tutto
        if (opaque / total < 0.12) return 'add';                                  // luce leggera
        const darkPart = alphaSum ? darkAlpha / alphaSum : 0;                     // quanto è scuro
        const lum = alphaSum ? lumAlpha / alphaSum : 0;                           // luminosità media
        if (darkPart > 0.6 || lum < 30) return 'add';                             // luce su fondo scuro
        if (dungeonBlackEdge(pic) >= 2) return 'add';                             // luce con un bordo di nero pieno
        return 'normal';
    } catch (err) {
        return 'normal';
    }
}

// Righe (o colonne) di nero pieno attaccate a un lato del pezzo: è una luce disegnata sul nero
// (es. la scala di luce del dungeon 102701, con la banda nera sotto). Nel gioco i pezzi delle
// cartelle "Add" si sommano e il nero sparisce: nei dungeon non ci deve essere nero pieno.
// Dice quante righe/colonne nere ci sono sul lato che ne ha di più (controllato su tutti i dungeon:
// solo 3 pezzi, 102701, 80166 e 8510002, tutti luci).
function dungeonBlackEdge(pic) {
    try {
        const w = pic.naturalWidth, h = pic.naturalHeight;
        if (!w || !h) return 0;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(pic, 0, 0);
        const px = ctx.getImageData(0, 0, w, h).data;
        const black = i => px[i + 3] > 240 && Math.max(px[i], px[i + 1], px[i + 2]) <= 16;
        const row = y => { let n = 0; for (let x = 0; x < w; x++) if (black((y * w + x) * 4)) n++; return n > w * 0.9; };
        const col = x => { let n = 0; for (let y = 0; y < h; y++) if (black((y * w + x) * 4)) n++; return n > h * 0.9; };
        const side = (test, len, fromEnd) => { let k = 0; while (k < len && test(fromEnd ? len - 1 - k : k)) k++; return k; };
        return Math.max(side(row, h, false), side(row, h, true), side(col, w, false), side(col, w, true));
    } catch (err) {
        return 0;
    }
}

// file .sam dal sito: se non arriva (rete lenta, server occupato) si riprova una volta
function fetchDungeonFile(url) {
    const once = () => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    return once().catch(() => new Promise(res => setTimeout(res, 800)).then(once));
}

// immagine di un pezzo: se non arriva si riprova una volta, poi il pezzo non si disegna
function loadDungeonPic(url) {
    const once = () => new Promise(resolve => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
    });
    return once().then(img => img || new Promise(res => setTimeout(res, 800)).then(once));
}

/* Pezzi lunghi che scorrono di lato (nebbia, nuvole, cielo...): nel gioco si ripetono uno dopo l'altro.
   Se nel file c'è un solo pezzo che in tutta l'animazione si sposta di quanto è largo, se ne disegna
   una copia attaccata dalla parte da cui arriva, così non si vede mai il bordo del pezzo che scorre.
   Ritorna: numero del pezzo -> di quanto spostare la copia (in ventesimi di pixel). */
function dungeonWrapCopies(anim) {
    const wraps = new Map();
    const n = anim.frames.length;
    if (n < 8) return wraps;
    const tracks = new Map();
    anim.frames.forEach(fr => fr.forEach(o => {
        let t = tracks.get(o[0]);
        if (!t) tracks.set(o[0], t = []);
        t.push(o);
    }));
    tracks.forEach((list, id) => {
        const img = list[0][1];
        if (list.length < n * 0.9 || list.some(o => o[1] !== img)) return;
        const im = anim.images[img];
        const w = im.w * Math.abs(im.a * list[0][2]);
        if (w < 300 * DUNGEON_TWIPS) return;
        // sempre stessa grandezza, niente rotazione, sempre alla stessa altezza
        if (list.some(o => Math.abs(o[2] - list[0][2]) > 0.01 || Math.abs(o[3]) > 0.01 || Math.abs(o[4]) > 0.01)) return;
        const ys = list.map(o => o[7]);
        if (Math.max(...ys) - Math.min(...ys) > 3 * DUNGEON_TWIPS) return;
        // va sempre dalla stessa parte, e in tutta l'animazione si sposta di quanto è largo
        let right = 0, left = 0;
        for (let k = 1; k < list.length; k++) {
            if (list[k][6] > list[k - 1][6]) right++;
            else if (list[k][6] < list[k - 1][6]) left++;
        }
        if (Math.min(right, left) > 2) return;
        const travel = Math.abs(list[list.length - 1][6] - list[0][6]);
        if (travel < w * 0.88 || travel > w * 1.12) return;
        const dx = right > left ? -w : w;
        // se accanto c'è già un pezzo uguale, si ripete già da solo
        let partner = 0, checks = 0;
        for (let f = 0; f < n; f += Math.max(1, Math.floor(n / 8))) {
            const o = anim.frames[f].find(q => q[0] === id);
            if (!o) continue;
            checks++;
            const cx = o[6] + dx;
            if (anim.frames[f].some(p => p[0] !== id && anim.images[p[1]].w === im.w && anim.images[p[1]].h === im.h &&
                Math.abs(p[6] - cx) < w * 0.7 && Math.abs(p[7] - o[7]) < 40 * DUNGEON_TWIPS)) partner++;
        }
        if (checks && partner * 2 >= checks) return;
        wraps.set(id, dx);
    });
    return wraps;
}

// ordine delle cartelle dietro all'unità: prima le scene (Back, Obj, BgCut...), poi le luci "Add" sopra;
// orderList = numeri scritti a mano in data/dungeon-fx.json ("order"), per le cartelle che vanno ancora più sopra
// (es. le rocce che coprono la base delle colonne di luce)
function dungeonFolderOrder(folder, orderList) {
    if (orderList && orderList[folder] !== undefined) return orderList[folder];
    return /add/i.test(folder) ? 1 : 0;
}

// foglio a parte per una cartella da ricolorare ("tint" in data/dungeon-fx.json, per gli sfondi gemelli)
function dungeonTintLayer(run, cw, ch) {
    if (!run.layer) run.layer = document.createElement('canvas');
    const c = run.layer;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, cw, ch);
    return ctx;
}

// tint = [r, g, b, quanto]: il colore si stende solo sui pezzi della cartella, poi il foglio va sopra lo sfondo
function dungeonApplyTint(layer, tint, target) {
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.globalAlpha = 1;
    layer.globalCompositeOperation = 'source-atop';
    layer.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${tint[3]})`;
    layer.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = 1;
    target.globalCompositeOperation = 'source-over';
    target.drawImage(layer.canvas, 0, 0);
}

// blendList = come disegnare certi pezzi ({ nome immagine: 'add' | 'normal' | 'skip' }), da data/dungeon-fx.json
function loadDungeonAnim(folder, samName, blendList) {
    if (!dungeonSamCache.has(folder)) {
        const base = DUNGEON_FX_FOLDER + folder + '/';
        const folderIsAdd = /add/i.test(folder);
        const folderIsLight = folderIsAdd && DUNGEON_LIGHT_FOLDER.test(folder);
        const promise = fetchDungeonFile(base + (samName || folder + '.sam'))
            .then(buffer => {
                const anim = parseDungeonSam(buffer);
                anim.wrap = dungeonWrapCopies(anim);
                return Promise.all(anim.images.map(im => loadDungeonPic(base + im.name))).then(pics => {
                    anim.pics = pics;
                    anim.blend = pics.map((pic, i) => {
                        if (!pic) return 'skip';
                        const fixed = blendList && blendList[anim.images[i].name];
                        return fixed || dungeonPieceBlend(pic, folderIsAdd, folderIsLight);
                    });
                    return anim;
                });
            })
            .catch(() => {
                dungeonSamCache.delete(folder);   // la prossima volta si riprova
                return null;
            });
        dungeonSamCache.set(folder, promise);
        // si tengono in memoria solo le ultime 40 animazioni usate
        while (dungeonSamCache.size > 40) dungeonSamCache.delete(dungeonSamCache.keys().next().value);
    }
    return dungeonSamCache.get(folder);
}

// ID dello sfondo dal nome del file: ".../dungeon_battle_10100.jpg" -> "10100"
function dungeonIdFromBackground(src) {
    let s = String(src || '');
    try { s = decodeURIComponent(s); } catch (err) { /* già leggibile */ }
    const m = s.match(/dungeon_battle_([^/.'")]+)\.\w+/i);
    return m ? m[1] : '';
}

// fotogramma da mostrare al tempo t (secondi): numero intero + quanto manca al prossimo
function dungeonFramePos(anim, t) {
    const n = anim.frames.length;
    let pos = Math.max(0, t * anim.fps);
    if (pos >= n) {
        const loopLen = Math.max(1, n - anim.loopFrame);
        pos = anim.loopFrame + (pos - n) % loopLen;
    }
    const f = Math.min(n - 1, Math.floor(pos));
    return { f, frac: f >= n - 1 ? 0 : pos - f };
}

// true se il file è un video (mp4/webm/mov), false se è un'immagine animata (gif/webp/png)
function isVideoFile(src) {
    return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(src || ''));
}
const ANIM_MOVE_TELEPORT = new Set(('10181,10182,10302,10503,10504,10505,11096,11097,20365,20366,20644,20645,20646,20886,20887,21106,21107,'
    + '30424,30425,30624,30625,30626,30627,30822,30823,31066,31067,40233,40234,40235,40236,40313,40314,40315,40316,40423,40424,40425,'
    + '40473,40474,40475,40856,40857,50011,50012,50013,50014,50015,50112,50113,50114,50115,50116,50263,50264,50265,50333,50334,50413,'
    + '50414,50415,50525,50864,50865,50866,51106,51107,51147,51256,51257,51317,51336,51337,60084,60085,60095,60096,60097,60142,60143,'
    + '60144,60151,60152,60153,60154,60155,60175,60176,60177,60191,60192,60224,60273,60274,60275,60293,60294,60295,60533,60534,60535,'
    + '60536,60643,60644,60645,60914,60915,60916,61006,61007,61036,61086,61087,61125,61126,61196,61197,61207,61286,61287,720167,750122,'
    + '750166,750167,810108,810277,810278,810408,810418,810437,810438,810517,810518,810718,810798,820357,820358,820567,820568,820577,'
    + '820578,820668,820687,820688,820747,820748,820798,820898,820938,820948,830044,830045,830047,830048,830325,830326,830327,830328,'
    + '830408,830504,830505,830688,840325,840326,840327,840437,840438,850154,850155,850156,850157,850158,850328,850417,850418,850437,'
    + '850438,850568,850928,860034,860108,860148,860255,860256,860258,860356,860357,860417,860418,860437,860438,860517,860518,860547,'
    + '860548,860577,860578,861008').split(','));
const ANIM_MOVE_STAY = new Set(('10040,10041,10042,10081,10082,10083,10092,10093,10094,10095,10130,10131,10132,10133,10191,10222,10223,'
    + '10312,10313,10323,10324,10373,10374,10375,10452,10522,10563,10564,10612,10613,10704,10705,10855,10884,10885,10886,20040,20041,'
    + '20042,20081,20082,20083,20092,20093,20094,20095,20112,20113,20114,20115,20130,20131,20132,20133,20152,20153,20154,20155,20156,'
    + '20157,20162,20163,20164,20165,20191,20212,20213,20214,20215,20217,20253,20254,20255,20273,20274,20275,20276,20302,20433,20434,'
    + '20435,20442,20694,20695,20696,20704,20705,20706,20754,20755,20756,20804,20805,20806,21036,21037,21086,21087,30021,30022,30023,'
    + '30024,30025,30040,30041,30042,30050,30051,30052,30071,30072,30073,30081,30082,30083,30092,30093,30094,30095,30112,30113,30114,'
    + '30115,30116,30122,30123,30124,30125,30130,30131,30132,30133,30181,30182,30191,30293,30294,30295,30303,30304,30313,30314,30315,'
    + '30316,30393,30394,30432,30494,30495,30533,30534,30535,30674,30675,30676,30764,30765,30786,30907,30916,30917,30946,30947,30986,'
    + '30987,30996,30997,40021,40022,40023,40024,40025,40061,40062,40063,40081,40082,40083,40092,40093,40094,40095,40130,40131,40132,'
    + '40133,40162,40163,40164,40165,40166,40167,40191,40262,40283,40284,40285,40293,40294,40295,40343,40344,40345,40346,40353,40354,'
    + '40355,40432,40513,40514,40515,40714,40715,40716,40802,40803,40866,40867,41036,41037,50040,50041,50042,50071,50072,50073,50092,'
    + '50093,50094,50095,50102,50103,50104,50105,50106,50120,50121,50122,50123,50191,50242,50243,50253,50254,50255,50256,50344,50354,'
    + '50463,50464,50465,50612,50623,50624,50643,50644,50645,50672,50673,50682,50683,50786,50844,50845,50955,51075,51076,51112,51113,'
    + '51227,51367,60040,60041,60042,60061,60062,60063,60071,60072,60073,60092,60093,60094,60120,60121,60122,60123,60162,60163,60164,'
    + '60165,60201,60243,60244,60245,60425,60435,60445,60584,60585,60613,60614,60692,60693,60894,60895,60896,60974,60975,60976,61026,'
    + '61027,61107,710164,710165,710166,710176,710234,710237,720012,720153,720154,720155,720157,720217,720226,720227,720237,720244,'
    + '720247,720254,720255,730113,730114,730115,730125,730146,730186,730227,730257,730264,730302,740133,740134,740135,740176,740226,'
    + '740227,740284,740285,750003,750012,750136,750137,750153,750154,750155,750156,750186,760006,760153,760154,760164,760165,760166,'
    + '760247,760264,810003,810004,810005,810006,810034,810124,810125,810204,810205,810206,810265,810266,810337,810338,810427,810428,'
    + '810557,810558,810617,810618,810657,810658,810687,810688,810708,810900,820003,820004,820005,820006,820034,820044,820045,820047,'
    + '820048,820124,820125,820147,820148,820204,820205,820206,820287,820288,820437,820438,820507,820508,820547,820548,820657,820658,'
    + '820717,820718,820757,820758,820867,820868,820900,820958,830034,830124,830125,830134,830135,830146,830147,830148,830277,830278,'
    + '830297,830298,830377,830378,830437,830438,830525,830526,830527,830528,830557,830558,830587,830588,830597,830598,830628,830697,'
    + '830698,830757,830758,830798,830818,830827,830828,830838,830867,830868,830888,830900,830978,830998,840003,840004,840005,840006,'
    + '840034,840044,840045,840047,840048,840114,840115,840116,840117,840118,840148,840155,840156,840204,840205,840206,840287,840288,'
    + '840357,840358,840367,840368,840567,840568,840587,840627,840628,840657,840658,840688,840708,840748,840757,840758,840767,840768,'
    + '840788,840848,840868,840878,840888,840900,840998,850003,850004,850005,850006,850013,850014,850015,850017,850018,850034,850047,'
    + '850048,850134,850135,850146,850147,850148,850165,850166,850167,850196,850197,850198,850205,850206,850287,850288,850297,850298,'
    + '850315,850316,850317,850318,850357,850358,850397,850398,850547,850548,850557,850558,850627,850628,850637,850638,850647,850648,'
    + '850657,850658,850688,850808,850900,850958,850988,851018,860104,860105,860107,860127,860128,860156,860158,860165,860166,860167,'
    + '860377,860378,860568,860687,860688,860728,860757,860758,860787,860788,860798,860808,860867,860868,860900,860958,87102601,'
    + '87102602,87102603,87202601,87202602,87202603,87302601,87302602,87302603,87402601,87402602,87402603,87502601,87502602,87502603,'
    + '87602601,87602602,87602603').split(','));

// unità con i video nel sito: com'è il MOVE nel loro video "default" (idle, idle, MOVE, attacco), controllato fotogramma per fotogramma
//   d = scatto in avanti (l'unità resta visibile)   t = teletrasporto (l'unità sparisce)   s = resta al suo posto (nel video non c'è MOVE)
//   poi inizio e fine del MOVE dentro il video default (millisecondi). Per queste unità vale questo, non le due liste qui sopra
//   (che restano per le unità con le animazioni di library.bravefrontier.jp, dove il MOVE non c'è).
const UNIT_MOVE = new Map(('10011:d:1534:1550,10012:d:1600:1800,10013:d:1600:1800,10014:d:1600:1800,10015:d:1600:1800,10016:d:1600:1800,'
    + '10017:d:1600:1800,10021:d:1600:1766,10022:d:1600:1800,10023:d:1600:1800,10024:d:1600:1800,10025:d:2000:2200,'
    + '10030:d:1400:1900,10031:d:1200:1867,10032:d:3200:3300,10040:s,10041:s,10042:s,10050:d:1334:2000,'
    + '10051:d:1334:2000,10052:d:1600:2267,10061:d:2000:2167,10062:d:2000:2167,10063:d:2000:2167,10071:d:2234:2767,'
    + '10072:d:1600:2133,10073:d:1600:2133,10081:s,10082:s,10083:s,10092:s,10093:s,10094:s,10095:s,10102:d:2666:3167,'
    + '10103:d:2666:3167,10104:d:2666:3167,10105:d:1866:2000,10112:d:2400:2533,10113:d:2266:2400,10114:d:2666:2800,'
    + '10115:d:2666:2800,10116:d:3200:3400,10122:d:2000:2150,10123:d:2000:2150,10124:d:2000:2150,10125:d:4000:4150,'
    + '10126:d:1866:1950,10127:d:1600:1683,10130:s,10131:s,10132:s,10133:s,10141:d:1600:1800,10142:d:1600:1800,'
    + '10143:d:1600:1800,10144:d:1600:1700,10145:d:3734:3900,10152:d:1334:1533,10153:d:1534:1734,10154:d:1334:1533,'
    + '10155:d:1866:2067,10162:d:1200:1300,10163:d:1200:1300,10164:d:1200:1300,10165:d:2400:2500,10171:d:2000:2666,'
    + '10172:d:1500:2100,10181:d:2000:2200,10182:d:2000:2200,10191:s,10202:d:934:1400,10203:d:1334:1933,'
    + '10204:d:1600:2200,10212:d:1600:1800,10213:d:1600:1800,10214:d:1600:1800,10215:d:2000:2200,10222:s,10223:s,'
    + '10233:d:1600:1700,10234:d:1600:1700,10235:d:1600:1800,10236:d:1600:1683,10243:d:1866:2200,10244:d:1866:2200,'
    + '10245:d:1866:2200,10253:d:2334:2500,10254:d:2334:2500,10255:d:2000:2150,10256:d:1800:1950,10257:d:1966:2066,'
    + '10261:d:1866:2933,10262:d:1600:2667,10273:d:4000:5333,10274:d:4000:5333,10275:d:4000:4250,10283:d:1734:1867,'
    + '10284:d:1734:1834,10285:d:1734:1833,10286:d:1600:1800,10293:d:1866:2100,10294:d:1866:2100,10295:d:1866:2100,'
    + '10302:t:1600:2367,10312:d:6400:7200,10323:s,10324:s,10333:d:1600:1683,10334:d:1600:1684,10335:d:1600:1684,'
    + '10336:d:2134:2217,10363:d:1600:1650,10364:d:1600:1650,10365:d:1600:1650,10366:d:2134:2183,10373:s,10374:s,'
    + '10375:s,10443:d:1600:1700,10444:d:1600:1700,10445:d:1600:1700,10452:s,10463:d:1800:1984,10464:d:1800:1984,'
    + '10465:d:1734:1917,10466:d:1734:1917,10483:d:3200:3300,10484:d:3200:3300,10493:d:1866:2050,10494:d:1866:2050,'
    + '10495:d:1866:2050,10503:d:2000:2650,10504:d:2000:2650,10505:d:2000:2650,10522:s,20011:d:1600:1800,'
    + '20012:d:1600:1800,20013:d:1600:1800,20014:d:1600:1800,20015:d:1600:1800,20016:d:4266:4316,20017:d:1866:1917,'
    + '20021:d:1600:1800,20022:d:1600:1800,20023:d:1600:1800,20024:d:1600:1800,20025:d:1600:1800,20030:d:1400:1900,'
    + '20031:d:1200:1867,20032:d:3200:3300,20040:s,20041:s,20042:s,20050:d:1334:1416,20051:d:1334:1417,'
    + '20052:d:1334:1416,20061:d:1334:1866,20062:d:1334:2000,20063:d:1334:2000,20071:d:1600:1800,20072:d:1334:1533,'
    + '20073:d:1334:1500,20081:s,20082:s,20083:s,20092:s,20093:s,20094:s,20095:s,20102:d:1334:1666,20103:d:1334:1666,'
    + '20104:d:1334:1667,20105:d:1734:1950,20112:s,20113:s,20114:s,20115:s,20122:d:2000:2150,20123:d:2000:2150,'
    + '20124:d:4000:4150,20125:d:4000:4150,20126:d:2534:2616,20130:s,20131:s,20132:s,20133:s,20141:d:1600:1800,'
    + '20142:d:1600:1800,20143:d:1600:1800,20144:d:1600:1800,20145:d:1600:1800,20152:s,20153:s,20154:s,20155:s,'
    + '20156:s,20157:s,20162:s,20163:s,20164:s,20165:s,20171:d:1400:1567,20172:d:2200:2367,20181:d:1600:1800,'
    + '20182:d:1600:1800,20191:s,20202:d:934:1400,20203:d:1334:1933,20204:d:1600:2200,20212:s,20213:s,20214:s,'
    + '20215:s,20217:s,20222:d:2000:2250,20223:d:2000:2250,20233:d:1600:1800,20234:d:1600:1800,20235:d:4266:4600,'
    + '20236:d:5066:5266,20243:d:1866:2200,20244:d:1866:2200,20245:d:2134:2400,20253:s,20254:s,20255:s,'
    + '20261:d:2400:3733,20262:d:2400:3333,20273:s,20274:s,20275:s,20276:s,20283:d:1834:2000,20284:d:1834:2000,'
    + '20285:d:1800:2400,20286:d:3000:3400,20293:d:1734:1950,20294:d:1734:1950,20295:d:1734:1950,20302:s,'
    + '20313:d:4000:4167,20314:d:4000:4167,20323:d:2400:2483,20324:d:2400:2483,20325:d:2400:2484,20326:d:2466:2550,'
    + '20327:d:2400:2450,20334:d:1600:2200,20353:d:2666:2867,20354:d:2666:2867,20355:d:2666:2867,20356:d:1600:1800,'
    + '20363:d:1600:1800,20364:d:1600:1800,20365:t:1600:1750,20366:t:1600:1750,20433:s,20434:s,20435:s,20442:s,'
    + '20453:d:2666:2767,20454:d:2666:2767,20455:d:2666:2766,20473:d:2666:2833,20474:d:4800:4966,20475:d:4800:4966,'
    + '20483:d:1866:1983,20484:d:1866:1984,20485:d:1866:1984,30011:d:1600:1783,30012:d:1834:2016,30013:d:1834:2016,'
    + '30014:d:1834:2016,30015:d:1834:2017,30016:d:3734:3817,30017:d:1600:1683,30021:s,30022:s,30023:s,30024:s,'
    + '30025:s,30030:d:1400:1900,30031:d:1200:1850,30032:d:3200:3300,30040:s,30041:s,30042:s,30050:s,30051:s,30052:s,'
    + '30061:d:1266:1350,30062:d:1266:1350,30063:d:1266:1350,30071:s,30072:s,30073:s,30081:s,30082:s,30083:s,30092:s,'
    + '30093:s,30094:s,30095:s,30102:d:2000:2333,30103:d:2000:2333,30104:s,30105:d:3066:3867,30112:s,30113:s,30114:s,'
    + '30115:s,30116:s,30122:s,30123:s,30124:s,30125:s,30130:s,30131:s,30132:s,30133:s,30141:d:1200:1300,'
    + '30142:d:1200:1300,30143:d:1200:1300,30144:d:1200:1300,30145:d:2334:2466,30152:d:1200:1750,30153:d:1466:2017,'
    + '30154:d:1866:2417,30155:d:2866:3367,30162:d:1600:1800,30163:d:1600:1800,30164:d:1600:1800,30165:d:2400:2500,'
    + '30166:d:2400:2667,30167:d:1866:1934,30171:d:1600:1767,30172:d:1800:2050,30181:s,30182:s,30191:s,'
    + '30202:d:934:1400,30203:d:1334:1933,30204:d:1600:2200,30212:d:1466:1867,30213:d:1466:1866,30214:d:1466:1866,'
    + '30215:d:1466:1866,30222:d:2000:2250,30223:d:2000:2250,30233:d:3200:3400,30234:d:3200:3400,30235:d:2134:2267,'
    + '30236:d:2134:2267,30243:d:2334:2667,30244:d:2334:2666,30245:d:3200:3266,30253:d:1600:1784,30254:d:1600:1784,'
    + '30255:d:1600:1783,30261:d:2666:4000,30262:d:2666:4000,30273:d:3334:4667,30274:d:3266:4866,30275:d:3000:4733,'
    + '30276:d:3066:5600,30283:d:1600:1733,30284:d:1334:1467,30285:d:1600:1734,30293:s,30294:s,30295:s,30304:s,'
    + '30313:s,30314:s,30315:s,30316:s,30324:d:1600:2200,30343:d:1600:1683,30344:d:1600:1683,30345:d:1600:1684,'
    + '30346:d:1600:1683,30353:d:4000:6000,30354:d:4000:6166,30355:d:4000:6166,30423:d:2200:2367,30424:t:2200:2450,'
    + '30425:t:2334:2600,30432:s,30443:d:2134:2216,30444:d:2134:2217,30445:d:2134:2217,30446:d:3400:3533,'
    + '30447:d:1600:1733,30463:d:1600:1783,30464:d:1600:1783,30465:d:1600:1784,30473:d:1866:1950,30474:d:1866:1950,'
    + '30475:d:1866:1950,40011:d:1734:1950,40012:d:1734:1950,40013:d:1734:1950,40014:d:1734:1950,40015:d:1734:1950,'
    + '40016:d:2000:2250,40017:d:2000:2050,40021:s,40022:s,40023:s,40024:s,40025:s,40030:d:1400:1900,'
    + '40031:d:1200:1867,40032:d:3200:3300,40040:d:1600:1700,40041:d:1600:1700,40042:d:1600:1700,40050:d:2000:2167,'
    + '40051:d:2200:2367,40052:d:2000:2267,40061:s,40062:s,40063:s,40071:d:2400:2567,40072:d:1334:1500,'
    + '40073:d:1900:2067,40081:s,40082:s,40083:s,40092:s,40093:s,40094:s,40095:s,40102:d:2000:2150,40103:d:2000:2150,'
    + '40104:d:1200:1350,40105:d:2000:2150,40112:d:2134:2800,40113:d:2134:2800,40114:d:1866:2467,40115:d:1866:2467,'
    + '40117:d:1666:2134,40122:d:2000:2250,40123:d:2000:2250,40124:d:2000:2250,40125:d:3734:3983,40130:s,40131:s,'
    + '40132:s,40133:s,40141:d:1334:1417,40142:d:1334:1417,40143:d:1334:1417,40144:d:1334:1417,40145:d:1334:1416,'
    + '40152:d:1466:1633,40153:d:1466:1633,40154:d:1466:1633,40155:d:1200:1367,40162:s,40163:s,40164:s,40165:s,'
    + '40166:s,40167:s,40171:d:1334:1434,40172:d:1734:1867,40181:d:1600:2133,40182:d:1600:2133,40191:s,'
    + '40212:d:2000:2500,40213:d:2000:2500,40214:d:2000:2500,40215:d:2000:2500,40222:d:2000:2167,40223:d:2000:2166,'
    + '40233:d:2000:2200,40234:d:2000:2200,40235:d:1600:1700,40236:t:1866:2350,40243:d:1866:2200,40244:d:1866:2200,'
    + '40245:d:1866:2200,40253:d:1466:1550,40254:d:1734:1900,40255:d:1734:1883,40261:d:2666:3267,40262:s,'
    + '40273:d:2400:2567,40274:d:2400:2567,40275:d:2400:2566,40276:d:1600:1683,40283:s,40284:s,40285:s,40293:s,'
    + '40294:s,40295:s,40303:d:2400:2600,40304:d:2400:2600,40313:t:1334:2166,40314:t:1334:2166,40315:t:1334:2167,'
    + '40316:t:1734:2367,40324:d:1600:2200,40343:s,40344:s,40345:s,40346:s,40353:s,40354:s,40355:s,40423:t:1600:2200,'
    + '40424:t:1600:2200,40425:t:1600:1750,40432:s,40443:d:2134:2800,40444:d:2134:2800,40445:d:2134:2800,'
    + '40446:d:2134:2800,40463:d:2134:2434,40464:d:2134:2433,40465:d:2400:2700,40473:t:1600:2033,40474:t:1600:2033,'
    + '40475:t:1600:2033,50011:d:1600:1783,50012:d:1600:1783,50013:d:1834:2016,50014:d:1834:2016,50015:d:1834:2016,'
    + '50016:d:3200:3250,50017:d:1600:1650,50021:d:1600:1800,50022:d:1600:1800,50023:d:1600:1800,50024:d:1600:1800,'
    + '50025:d:4000:4100,50030:d:1400:1900,50031:d:1200:1850,50032:d:3200:3300,50040:s,50041:s,50042:s,'
    + '50050:d:2400:2533,50051:d:2400:2534,50052:d:1600:1866,50060:d:1334:1733,50061:d:1334:1733,50063:d:4800:5600,'
    + '50071:s,50072:s,50073:s,50082:d:2000:2084,50083:d:2000:2084,50084:d:3334:3417,50085:d:4266:4350,50092:s,'
    + '50093:s,50094:s,50095:s,50102:s,50103:s,50104:s,50105:s,50106:s,50112:t:2000:2850,50113:t:2000:2850,'
    + '50114:t:2000:2850,50115:t:2666:3516,50116:t:1866:2467,50120:s,50121:s,50122:s,50123:s,50131:d:1600:2400,'
    + '50132:d:1600:2667,50133:d:2000:3000,50134:d:3600:5400,50141:d:2000:3783,50142:d:2000:3067,50143:d:2000:3067,'
    + '50144:d:2000:2200,50145:d:2000:2200,50152:d:1600:1934,50153:d:1600:1934,50154:d:1600:2066,50155:d:3200:4000,'
    + '50162:d:1866:2666,50163:d:1866:2667,50164:d:1866:2667,50165:d:2000:2533,50166:d:2400:2667,50167:d:1866:2133,'
    + '50171:d:1466:1867,50172:d:1200:1600,50181:d:1600:2000,50182:d:1600:2000,50191:s,50202:d:934:1400,'
    + '50203:d:1334:1933,50204:d:1600:2200,50242:s,50243:s,50253:s,50254:s,50255:s,50256:s,50263:t:1600:1850,'
    + '50264:t:1600:1850,50265:t:1600:2034,50273:d:1334:1517,50274:d:1334:1517,50275:d:1334:1516,50276:d:2800:2867,'
    + '50291:s,50292:s,50303:d:2134:2666,50304:d:2134:2666,50305:d:2134:2666,50313:d:1600:1800,50314:d:2000:2200,'
    + '50315:d:1600:1800,50316:d:2134:2334,50317:d:2134:2333,50323:d:4000:4067,50324:d:4000:4067,50325:d:4000:4067,'
    + '50333:s,50334:s,50344:s,50354:s,50364:d:1600:2200,50383:d:1866:2400,50384:d:1866:2400,50385:d:1866:2467,'
    + '50386:d:1600:2050,50403:d:3200:3283,50404:d:3200:3283,50405:d:1600:1683,50406:d:4266:4350,50413:t:1600:1816,'
    + '50414:t:3200:3417,50415:t:1600:1817,50473:d:2666:2750,50474:d:2666:2750,50475:d:2666:2750,50477:d:1666:1750,'
    + '50483:d:3734:3866,50484:d:3734:3867,50485:d:3734:3867,50503:d:1600:1683,50504:d:1600:1683,50505:d:1600:1683,'
    + '50513:d:1800:2000,50514:d:2934:3133,50515:d:2934:3133,50525:t:2666:2933,50534:d:1600:2200,50544:d:1600:2200,'
    + '50553:d:2000:3000,50563:d:2000:2067,50564:d:2000:2067,50565:d:2000:2066,60011:d:3500:5167,60012:d:3500:5167,'
    + '60013:d:3200:5200,60014:d:3134:5000,60015:d:3000:3800,60016:d:3200:4533,60017:d:2734:2817,60021:d:1600:2100,'
    + '60022:d:1600:1850,60023:d:1600:1850,60024:d:1600:1850,60025:d:1600:1850,60027:d:1666:1750,60030:d:1400:1900,'
    + '60031:d:1200:1850,60032:d:3200:3300,60040:s,60041:s,60042:s,60050:d:2000:2734,60051:d:1866:2400,'
    + '60052:d:1400:1533,60061:s,60062:s,60063:s,60071:s,60072:s,60073:s,60082:d:2400:2533,60083:d:2400:2600,'
    + '60084:t:1600:2000,60085:t:2000:2317,60092:s,60093:s,60094:s,60095:t:1600:1867,60096:t:1600:1866,'
    + '60097:t:1934:2433,60102:d:934:1000,60103:d:1466:1533,60104:d:1866:1933,60105:d:2134:2200,60112:d:1334:1500,'
    + '60113:d:1334:1500,60114:d:1334:1500,60115:d:1334:1500,60116:d:1866:1966,60117:d:1866:1967,60120:s,60121:s,'
    + '60122:s,60123:s,60132:d:934:1400,60133:d:1334:1933,60134:d:1600:2200,60142:t:2240:4960,60143:t:2240:4840,'
    + '60144:t:1600:2450,60151:d:1600:1700,60152:d:1600:1700,60153:d:1600:1800,60154:d:1600:1800,60155:t:3200:3633,'
    + '60162:s,60163:s,60164:s,60165:s,60172:d:2666:2750,60173:d:2000:2083,60174:d:2000:2084,60175:t:4000:4133,'
    + '60176:t:6400:6733,60177:t:1866:2383,60181:d:1200:1333,60182:d:1134:1267,60191:t:1600:1800,60192:t:1600:1800,'
    + '60201:s,60212:d:2134:2333,60213:d:2134:2333,60224:s,60233:d:2666:2866,60234:d:3200:3400,60243:s,60244:s,'
    + '60245:s,60253:d:1734:2266,60254:d:1600:2200,60255:d:1600:1900,60257:d:1600:2000,60261:d:3000:3083,'
    + '60262:d:3000:3167,60273:t:1866:2534,60274:t:1866:2533,60275:t:1334:2000,60283:d:1600:1783,60284:d:1600:1784,'
    + '60285:d:1600:1783,60286:d:1866:1950,60293:d:2400:3167,60294:d:2400:3167,60295:d:2400:3167,60303:s,60304:s,'
    + '60313:d:1600:1700,60314:d:1600:1700,60315:d:1600:1700,60316:d:2400:2566,60317:d:1600:1783,60324:d:1866:2100,'
    + '60325:d:2000:2033,60326:d:2000:2034,60334:d:1600:2200,60353:d:1334:1500,60354:d:1334:1500,60355:d:2000:2166,'
    + '60356:d:2134:2216,60357:d:1600:1650,60363:d:2400:2500,60364:d:2400:2500,60365:d:2400:2500,60473:d:2400:2467,'
    + '60474:d:2400:2467,60475:d:1600:1667,60476:d:2000:2200,60483:d:1600:1683,60484:d:1600:1683,60493:d:2400:2600,'
    + '60494:d:2400:2600,60495:d:2400:2600,60497:d:2400:2600,60523:d:1600:1783,60524:d:1600:1784,60525:d:1600:1783,'
    + '60526:d:1600:1783,60527:d:1600:1783,60533:t:1600:2167,60534:t:1600:2167,60535:t:1600:2183,60536:t:2000:2500,'
    + '60543:d:1866:2000,60544:d:1866:2000,710013:s,710014:d:3000:3100,710015:d:7000:7133,710016:d:2800:2900,'
    + '710113:d:2000:2100,710114:d:2800:2900,710115:d:2400:2500,710116:d:1866:1967,710147:d:2800:2900,'
    + '720104:d:1334:1667,720105:d:1734:1950,720113:d:2800:2900,720114:d:2800:2900,720115:d:2800:2900,730113:s,'
    + '730114:d:2800:3800,730115:d:2800:4200,730125:s,740113:d:2800:2900,740114:d:2800:2900,810134:d:1636:1748,'
    + '810135:d:1644:1717,810146:d:2008:2083,810147:d:1996:2145,810148:d:2666:2750,820134:d:1600:1711,'
    + '820135:d:1860:1997,820146:d:1500:1661,820147:d:3038:3113,820148:s,830134:s,830135:s,830146:s,830147:s,'
    + '830148:s,840134:d:1600:1674,840135:d:1600:1674,840146:d:1978:2052,840147:d:1650:1686,840148:s,850134:s,'
    + '850135:s,850146:s,850147:s,850148:s,860134:d:1600:1674,860135:d:1600:1711,860146:d:1078:1141,'
    + '860147:d:2442:2504,860148:d:1600:1683').split(',').filter(Boolean).map(s => {
    const [id, t, ms, me] = s.split(':');
    return [id, { t, ms: +ms || 0, me: +me || 0 }];
}));

/* --------------------------------------------------------------------------
   EFFETTI DELLE ABILITÀ (abilità leader, extra skill, BB, SBB, UBB)
   Si leggono dalla descrizione in inglese della wiki, frase per frase.
   Quando la wiki scrive il numero (es. "60% boost to max HP") si usa quel numero.
   Quando scrive solo una parola ("hugely boosts Atk") si usa la tabella qui sotto.
   -------------------------------------------------------------------------- */

// parola -> quante volte il valore "normale" (boosts Atk = x1, hugely boosts Atk = x2.5 ...)
const FX_WORDS = [
    [/\bmassive(ly)?\b|\bimmense(ly)?\b/i, 4],
    [/\benormous(ly)?\b/i, 3.2],
    [/\bhuge(ly)?\b|\btremendous(ly)?\b/i, 2.5],
    [/\bgreat(ly)?\b|\blarge(ly)?\b|\bsharp(ly)?\b|\bhigh(ly)?\b|\bbig\b|\bpowerful(ly)?\b|\bstrong(ly)?\b/i, 2],
    [/\bconsiderabl[ey]\b|\bsignificant(ly)?\b|\bnotabl[ey]\b/i, 1.5],
    [/\bslight(ly)?\b|\bsmall\b|\blittle\b|\bminor\b|\blow\b/i, 0.4]
];
// valore "normale" (in %) di ogni effetto quando la wiki non scrive il numero
const FX_BASE = {
    stat: 50,        // ATK, DEF, REC
    hp: 20,          // HP massimi
    crit: 20,        // probabilità di colpo critico
    critdmg: 50,     // danni critici
    spark: 50,       // danni Spark
    bbatk: 100,      // ATK della BB (danni delle BB/SBB/UBB)
    elem: 50,        // danni elementali (contro il punto debole)
    drop: 20,        // probabilità di cristalli (CB, CC), oggetti, Zel, Karma
    eff: 20,         // efficacia dei cristalli
    bbfill: 20,      // velocità della barra BB
    odfill: 20,      // velocità della barra OD
    bbcost: 15,      // la BB costa meno
    bc: 8,           // CB aggiunti alla barra BB in un colpo solo
    bcturn: 4,       // CB aggiunti a ogni turno
    bchit: 3,        // CB quando si viene colpiti / si fa Spark / si fa critico
    dr: 20,          // riduzione dei danni
    drel: 20,        // riduzione dei danni di un elemento
    critred: 50,     // riduzione dei danni critici
    sparkred: 25,    // riduzione dei danni Spark
    evasion: 20,     // probabilità di schivare
    chance: 30,      // "probable": probabilità di un effetto
    debuff: 25,      // riduzione di ATK/DEF/REC dei nemici
    vuln: 25,        // vulnerabilità dei nemici (Spark, critico, elementale)
    afflicted: 50,   // danni in più contro nemici con stati alterati
    heal: 2,         // cura: REC x questo (x la parola)
    regen: 0.8,      // cura graduale a ogni turno: REC x questo
    hitheal: 20,     // "damage taken may restore HP": % del danno preso
    drain: 15,       // assorbe HP: % del danno fatto
    counter: 50,     // contrattacco: % del danno preso
    hits: 50,        // colpi in più dell'attacco normale
    shield: 1500,    // scudo ("barrier" in inglese): HP dello scudo (x la parola)
    endatk: 150,     // attacco in più a fine turno: % dell'ATK
    relstat: 20,     // "boosts Atk relative to Def": % dell'altra statistica
    hprel: 50,       // danni in base agli HP rimasti
    ko: 30,          // resistenza al KO / rianimare
    double: 20,      // BB doppia
    ailres: 30,      // resistenza a uno stato alterato
    limit: 0         // limiti delle statistiche (solo scritto)
};
const FX_STATS = ['atk', 'def', 'rec', 'hp'];
const FX_AILMENTS = ['poison', 'weak', 'sick', 'injury', 'curse', 'paralysis'];
const FX_ELS_RX = /\b(fire|water|earth|thunder|light|dark)\b/gi;

function fxWord(text) {
    for (const [rx, f] of FX_WORDS) if (rx.test(text)) return f;
    return 1;
}
// riduzione dei danni: valori della wiki per le parole ("slightly reduces damage taken" = 25%, "greatly" = 40%...)
const FX_DR_WORDS = { 0.4: 25, 1: 30, 1.5: 35, 2: 40, 2.5: 50, 3.2: 60, 4: 75 };
const drPct = c => FX_DR_WORDS[fxWord(c)] || 30;

// numeri scritti nella frase: "60%", "(130%)", "2-5", "(5000)"
function fxPercents(text) {
    const out = [];
    const rx = /(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?)\s*)?%/g;
    let m;
    while ((m = rx.exec(text))) out.push({ v: +m[1], v2: m[2] ? +m[2] : 0, at: m.index });
    return out;
}

function fxElements(text) {
    const out = [];
    let m;
    const rx = new RegExp(FX_ELS_RX.source, 'gi');
    while ((m = rx.exec(text))) { const e = m[1].toLowerCase(); if (!out.includes(e)) out.push(e); }
    return out;
}

/* ---------- 1. dividere la descrizione in frasi ---------- */
const FX_VERB = /\b(boost|increas|rais|enhanc|improv|reduc|lower|decreas|negat|nullif|nulls?\b|immun|protect|attack|combo|restor|recover|heal|regenerat|cure|remov|purg|fill|adds?\b|added|inflict|probab|chance|may\b|activat|cast|ignor|convert|absorb|drain|evasion|evade|revive|resist|counter|taunt|stealth|angel idol|hits? all|double|extra action|shield|barrier|reflect|bypass|grant|prevent|halv|lessen|consum|sacrific|summon|transform|swap|switch|deal|lose|cuts?\b|steal|sets?\b|makes?\b|gives?\b|enables?|allows?|fully|guard|survive|endure|revers)/i;
const FX_STATWORD = /^(?:(?:and|or)\s+)?(?:max\s+)?(atk|def|rec|hp|bc|hc|zel|karma|exp|item|fire|water|earth|thunder|light|dark|critical|spark|bb atk|od)\b/i;
const FX_DANGLING = /\b(atk|def|rec|hp|bc|hc|zel|karma|fire|water|earth|thunder|light|dark|item)\s*$/i;

function fxSplit(desc) {
    // virgole dentro le parentesi: non dividono
    let s = String(desc || '').replace(/\s+/g, ' ').trim();
    // "critical, elemental and Spark vulnerability" -> "critical/elemental/spark vulnerability": una frase sola (le virgole la dividerebbero)
    s = s.replace(/\b((?:critical|elemental|spark)(?:\s*(?:,\s*(?:and\s+)?|and\s+|&\s*)(?:critical|elemental|spark))+)(\s+(?:damage\s+)?vulnerability)/gi,
        (m, list, tail) => list.split(/\s*(?:,\s*(?:and\s+)?|and\s+|&\s*)/).map(w => w.toLowerCase()).join('/') + tail);
    let depth = 0, buf = '';
    for (const ch of s) {
        if (ch === '(') depth++;
        if (ch === ')') depth = Math.max(0, depth - 1);
        buf += depth && (ch === ',' || ch === '&' || ch === ';') ? (ch === ',' ? '\u0001' : ch === '&' ? '\u0002' : '\u0003') : ch;
    }
    const raw = buf.split(/\s*(?:,|&|;|\.\s)\s*/).map(x => x.trim()).filter(Boolean);
    const merged = [];
    let prefix = '';
    raw.forEach(f => {
        if (prefix) { f = f + ' ' + prefix; prefix = ''; }
        if (/^(?:when|if|while|upon)\b/i.test(f) && !FX_VERB.test(f.replace(/\b(?:is|are) in\b/i, ''))) { prefix = f; return; }
        const prev = merged[merged.length - 1];
        const noVerb = !FX_VERB.test(f) && !/^\d/.test(f);
        const listy = prev && FX_DANGLING.test(prev) && FX_STATWORD.test(f) && !/^\d/.test(f);
        if (prev && (noVerb || listy)) merged[merged.length - 1] = prev + ', ' + f;
        else merged.push(f);
    });
    if (prefix) { if (merged.length) merged[merged.length - 1] += ' ' + prefix; else merged.push(prefix); }
    // "... and boosts ...": due effetti nella stessa frase
    const out = [];
    const AND_SPLIT = / and (?=(?:\d+(?:\.\d+)?%|probab|boosts?\b|fills?\b|restores?\b|adds?\b|negates?\b|nullifies\b|reduces?\b|increases?\b|raises?\b|recovers?\b|cures?\b|removes?\b|inflicts?\b|hugely|greatly|enormously|massively|considerably|slightly|significantly|damage taken (?:may )?(?:\w+ )?(?:boosts?|fills?|restores?|heals?)|spark damage (?:\w+ )?(?:boosts?|fills?|restores?|heals?)|may\b|activates?\b|casts?\b|ignores?\b|absorbs?\b|grants?\b|gives?\b|enables?\b|lowers?\b|heals?\b|recovery\b|purges?\b|revives?\b|fully\b|boost to\b|reduction\b))/i;
    merged.forEach(c => {
        const parts = c.split(AND_SPLIT).map(x => x.trim()).filter(Boolean);
        if (parts.length > 1) {
            const last = parts[parts.length - 1];
            const quals = [
                [/\bfor (?:the )?first \d+ turns?\b/i, /\bfirst \d+ turns?\b/i],
                [/\bfor \d+ turns?\b/i, /\bfor \d+ turns?\b|\bfor (?:the )?first\b/i],
                [/\b(?:of|for) (?:all )?(?:(?:fire|water|earth|thunder|light|dark)(?:,? (?:and |or )?)?)+ (?:types|units|allies)\b/i, /\btypes\b|\bunits\b/i],
                [/\b(?:for|to) all allies\b/i, /\ballies\b|\bown\b|\bself\b/i],
                [/\bwhen .+$/i, /\bwhen\b|\bif\b/i]
            ];
            for (let k = 0; k < parts.length - 1; k++) {
                quals.forEach(([rx, has]) => {
                    const m = last.match(rx);
                    if (m && !has.test(parts[k])) parts[k] += ' ' + m[0];
                });
            }
        }
        parts.forEach(p => out.push(p.replace(/\u0001/g, ',').replace(/\u0002/g, '&').replace(/\u0003/g, ';')));
    });
    return out;
}

/* ---------- 2. capire una frase ---------- */
function fxContext(c) {
    const ctx = {};
    let m;
    if ((m = c.match(/\bfor (?:the )?first (\d+) turns?\b|\bfirst (\d+) turns?\b/i))) ctx.firstTurns = +(m[1] || m[2]);
    else if ((m = c.match(/\bfor (?:the )?(?:next )?(\d+) turns?\b/i))) ctx.dur = +m[1];
    else if (/\bfor (?:the )?next turn\b/i.test(c)) ctx.dur = 1;
    if (/\bto (?:all allies'? )?(?:normal )?attacks?\b|infliction to attack|effect to attack|when attacking|to attacks? for/i.test(c)) ctx.onAtk = true;
    if (/\b(own|self|caster|oneself|one's|for self|to self|itself)\b|while stealthed|\bunit gains\b/i.test(c)) ctx.who = 'self';
    else if (/\b(all allies|allies'|for allies|to allies|all units|party|team)\b/i.test(c)) ctx.who = 'all';
    if ((m = c.match(/\b(?:of|for|to)\s+((?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|or\s+)?)?)+)\s*(?:type|types|units|elemental units|allies)\b/i)) || (m = c.match(/((?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|or\s+)?)?)+)\s*types'/i))) ctx.els = fxElements(m[1]);
    else if ((m = c.match(/^((?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|or\s+)?)?)+)\s*types?\b/i))) ctx.els = fxElements(m[1]);
    else if ((m = c.match(/\((fire|water|earth|thunder|light|dark)\)/i))) ctx.els = [m[1].toLowerCase()];
    // condizioni
    const cond = {};
    if ((m = c.match(/hp is (?:above|over|higher than|more than|at least)\s*(\d+)%|hp (?:above|over) (\d+)%|above (\d+)% hp|hp is (?:over|above) (\d+)/i))) cond.hpAbove = +(m[1] || m[2] || m[3] || m[4]);
    if ((m = c.match(/hp is (?:below|under|lower than|less than)\s*(\d+)%|hp (?:below|under) (\d+)%|below (\d+)% hp/i))) cond.hpBelow = +(m[1] || m[2] || m[3]);
    if (/\bhp is full\b|\bfull hp\b|\bhp is at max/i.test(c)) cond.hpAbove = 100;
    if (/bb gauge is full|when bb gauge is max/i.test(c)) cond.bbFull = true;
    if ((m = c.match(/bb gauge is (?:over|above|at least)\s*(\d+)%/i))) cond.bbOver = +m[1];
    if (/when (?:a )?spark|sparks? (?:exceed|over|has exceeded|have exceeded)|sparks? count/i.test(c) && /\bwhen\b/i.test(c)) cond.sparks = +((c.match(/sparks?[^()]*\((\d+)\)/i) || [])[1] || 10);
    if (/damage taken (?:has |have )?exceed|damage taken (?:is )?over|when damage taken exceeds|damage taken has exceeded/i.test(c)) cond.dmgTaken = +((c.match(/\((\d+)\)/i) || [])[1] || 0) || +(((c.match(/(?:over|exceeds?) (\d+)k/i) || [])[1] || 0) * 1000) || +((c.match(/\((\d+)k\)/i) || [])[1] || 0) * 1000 || 5000;
    if (/damage dealt (?:has )?exceed/i.test(c)) cond.dmgDealt = +((c.match(/\((\d+)\)/) || [])[1] || 100000);
    if (/bc (?:collected|received) (?:has )?exceed|bc collected/i.test(c)) cond.bcOver = +((c.match(/\((\d+)\)/) || [])[1] || 30);
    if (/hc (?:collected|received) (?:has )?exceed|hc collected/i.test(c)) cond.hcOver = +((c.match(/\((\d+)\)/) || [])[1] || 10);
    if (/sphere|equipped|equips/i.test(c)) cond.sphere = ((c.match(/(?:when|if) ((?:(?!when |if ).)+?) (?:is |are )?equipped/i) || [])[1] || 'sphere').replace(/^an? /i, '').trim();
    if ((m = c.match(/when ([A-Z][\w'. ]+?) (?:is |are )?in (?:the )?(?:same )?(?:squad|team|party)/i))) cond.unitIn = m[1].trim();
    if (cond.sphere && cond.unitIn && /\bor when\b|\bor if\b/i.test(c)) cond.or = true;
    if (/(?:when|if) (?:all )?(?:squad|team|allies|units)? ?(?:are|is)? ?(?:of )?(?:the )?same element/i.test(c)) cond.mono = true;
    if ((m = c.match(/when ((?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+)\s*types? (?:are )?in (?:the )?(?:squad|team|party)/i))) cond.elsIn = fxElements(m[1]);
    if (/when (?:\d+ |all )?(?:different )?elements? (?:or more )?(?:are )?(?:in (?:the )?(?:squad|team|party)|present)|elements? in squad|elements? or more are present/i.test(c)) cond.elsCount = +((c.match(/(\d+) (?:different )?elements?/i) || [])[1] || 6);
    if (/when attacked|when hit|when receiving|when being attacked|when struck/i.test(c)) cond.attacked = true;
    if (/when guarding|while guarding/i.test(c)) cond.guard = true;
    if (/when (?:a )?critical|on critical|critical hits?\b.*(?:fill|boost) bb/i.test(c)) cond.crit = true;
    if (/each turn|every turn|per turn|turn's end|end of turn/i.test(c)) cond.eachTurn = true;
    if ((m = c.match(/up to (\d+) turns?/i))) cond.upTo = +m[1];
    if (/after (?:using|activating) (?:a )?(?:bb|sbb|ubb)|when (?:bb|sbb|ubb) is (?:used|activated)|after bb|upon (?:bb|sbb) use/i.test(c)) cond.afterBurst = true;
    if (/when (?:ally|allies|units?) (?:is |are )?ko|when (?:an )?ally (?:is )?(?:ko'd|defeated|fallen)/i.test(c)) cond.allyKo = true;
    if (/(?:female|male|genderless) units?/i.test(c)) cond.gender = (c.match(/(female|male|genderless)/i) || [])[1].toLowerCase();
    if (/(?:when|if|while) .*?(?:status ailment|afflicted)/i.test(c) && !/against status afflicted/i.test(c)) cond.ailed = true;
    if (Object.keys(cond).length) ctx.cond = cond;
    return ctx;
}

// regole: ognuna riconosce un tipo di effetto; il pezzo riconosciuto si "cancella" dalla frase
// make(m, c, ctx, near) -> effetto (o lista) | null
const FX_RULES = [];
const rule = (rx, make) => FX_RULES.push({ rx, make });

// numero vicino al pezzo riconosciuto: prima "60% ...", dopo "(60%)", o l'unico numero della frase
function fxNear(c, at, end) {
    const before = c.slice(Math.max(0, at - 14), at);
    let m = before.match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%\s*(?:boost (?:to|in)\s*)?(?:of\s*)?$/i);
    if (m) return m[2] ? Math.max(+m[1], +m[2]) : +m[1];
    const inside = c.slice(at, end).match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%/);
    if (inside) return inside[2] ? Math.max(+inside[1], +inside[2]) : +inside[1];
    const after = c.slice(end, end + 40).match(/^[^%&,]*?\((?:[^)]*?)(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%/);
    if (after) return after[2] ? Math.max(+after[1], +after[2]) : +after[1];
    return null;
}
const pct = (near, base, c) => (near != null ? near : Math.round(base * fxWord(c)));

function fxStatsIn(text) {
    const t = text.replace(/\bbb atk\b|\bbb attack\b/ig, ' ');
    if (/all (?:parameters|stats|status|params)|all parameters/i.test(t)) return ['atk', 'def', 'rec', 'hp'];
    const out = [];
    if (/\batk\b|\battack power\b|\battack\b(?! on| to all|s? (?:hit|deal))/i.test(t)) out.push('atk');
    if (/\bdef\b|\bdefen[cs]e\b/i.test(t)) out.push('def');
    if (/\brec\b|\brecovery (?:power|stat|parameter)/i.test(t)) out.push('rec');
    if (/\b(?:max(?:imum)?\.?\s*)?hp\b/i.test(t) && !/hp (?:recovery|restor|absorb|drain)|restores? hp|recovers? hp|remaining hp|of hp|hp is|hp (?:above|below|over|under)|max hp of foe/i.test(t)) out.push('hp');
    return out;
}

/* annullare i danni critici / elementali / Spark (prima delle altre regole sui danni) */
rule(/(?:negates?|nullif\w*|nulls?)\s+(?:all\s+)?(?:enemies'?\s+|foes'?\s+)?(?:critical|crit)(?:\s+hits?)?(?:\s*(?:,|and)\s*(?:spark|elemental|element based))*(?:\s+(?:damage|dmg|hits?))?|(?:and )?critical hits? from (?:enemies|foes)/i, (m, c) => {
    if (!/negat|nullif|null/i.test(c)) return null;
    const out = [{ k: 'nocrit' }];
    if (/elemental|element based/i.test(m[0])) out.push({ k: 'noelem' });
    if (/spark/i.test(m[0])) out.push({ k: 'sparkred', v: 100 });
    return out;
});

/* "adds ... effect to BB/SBB\": l'effetto si aggiunge quando l'unità usa la BB/SBB */
rule(/adds? (?:an? )?(.+?)\s*(?:effects?\s+)?to (?:own )?(bb\/sbb\/ubb|bb\/sbb|bb and sbb|bb|sbb|ubb)\b(?:\s*\(([^)]*)\))?|add to (bb\/sbb\/ubb|bb\/sbb|bb|sbb|ubb)\s*\(([^)]*)\)/i, (m, c, ctx) => {
    const what = m[4] ? m[5] : (m[1] + (m[3] ? ', ' + m[3] : ''));
    const which = (m[2] || m[4] || 'bb/sbb').toLowerCase().split(/\/| and /);
    const inner = [];
    fxSplit(what.replace(/\bto attack\b/i, '')).forEach(t => parseClause(t).fx.forEach(f => inner.push(f)));
    if (!inner.length) return null;
    if (ctx.dur) inner.forEach(f => { if (f.dur == null && !['attack', 'heal', 'bc', 'bbmax', 'cure'].includes(f.k)) f.dur = ctx.dur; });
    return { k: 'onburst', bursts: which, fx: inner };
});

rule(/(?:probable\s+|may\s+|chance\s+(?:of\s+)?)?normal attacks?\s+(?:may\s+|can\s+|will\s+)?(?:on|hits?|hitting|to|attacks?) all (?:foes|enemies)/i, (m, c) => ({ k: 'hitall', chance: /may|probab|chance/i.test(c) ? Math.round(FX_BASE.chance * fxWord(c)) : 100 }));

/* attacchi scritti in altro modo: "22 Earth and Dark combo on all foes", "2 Water attacks on all enemies", "30 light and dark atk on all foes" */
rule(/(?:(\d+)\s+(?:combo\s+)?)?((?:(?:incredibly |very |extremely )?(?:powerful|massive|mighty|strong)\s+)?(?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+\s*(?:elemental\s+)?)(?:combo|attacks|atk)\s+(?:on|to|against)\s+(all|a single|single|\d+ random|random|one|an?)?\s*(?:foes?|enemies|enemy|targets?)(?:\s*\(([^)]*)\))?/i, (m, c) => {
    const words = m[2] || '';
    const mode = /all/i.test(m[3] || '') ? 'all' : /random/i.test(m[3] || '') ? 'random' : 'single';
    const fx = { k: 'attack', hits: m[1] ? +m[1] : 0, mode, els: fxElements(words), power: /massive/i.test(words) ? 'massive' : /powerful|mighty|strong/i.test(words) ? 'powerful' : '' };
    const inner = m[4] || '';
    if (/crit/i.test(inner)) fx.selfCrit = +((inner.match(/(\d+)%\s*crit/i) || [])[1] || Math.round(FX_BASE.crit * 1.5));
    if (/relative to (?:remaining|current|own) hp/i.test(inner)) fx.hpRel = true;
    return fx;
});

/* attacco della BB: "15 combo Fire attack on all foes (damage relative to remaining HP)" */
rule(/(?:(\d+)\s*combo\s+)?((?:random\s+)?(?:(?:slightly |very |extremely )?(?:powerful|massive|mighty|strong|enormous|huge|great|weak|light|ultimate)\s+)?(?:random\s+)?(?:(?:fire|water|earth|thunder|light|dark|random|non-elemental|elemental)(?:,?\s*(?:and\s+|or\s+)?)?)*\s*(?:elemental\s+)?(?:power\s+)?(?:powerful\s+)?(?:attack|strike|blow|damage))\s+(?:on|to|against|at)\s+(all|a single|single|\d+ random|random|one|an?|all of the)?\s*(?:foes?|enemies|enemy|targets?|opponents?)(?:\s*\(([^)]*)\))?/i, (m, c) => {
    const words = m[2] || '';
    const els = fxElements(words);
    const mode = /all/i.test(m[3] || '') ? 'all' : /random/i.test(m[3] || '') ? 'random' : 'single';
    const fx = { k: 'attack', hits: m[1] ? +m[1] : 0, mode, els, power: /massive|ultimate/i.test(words) ? 'massive' : /powerful|mighty|strong/i.test(words) ? 'powerful' : '' };
    const inner = m[4] || '';
    if (/relative to (?:remaining|current|own) hp|relative to hp/i.test(inner)) fx.hpRel = true;
    if (/lost hp|as hp decreases|the lower|missing hp|hp lost/i.test(inner)) { fx.hpRel = false; fx.hpLow = true; }
    if (/critical/i.test(inner)) fx.selfCrit = Math.round(FX_BASE.crit * fxWord(inner) * 1.5);
    if (/ignor\w* def/i.test(inner)) fx.defIgnore = true;
    if (/max hp/i.test(inner)) fx.maxHpDmg = true;
    if (/consecutive|repeated/i.test(inner)) fx.combo = true;
    if (/spark/i.test(inner)) fx.selfSpark = Math.round(FX_BASE.spark * fxWord(inner));
    if (/random element/i.test(words)) fx.randomEl = true;
    return fx;
});
// "Powerful Thunder attack" senza bersaglio scritto
rule(/(?:additional\s+)?(?:(\d+)\s*combo\s+)((?:random\s+)?(?:powerful|massive|mighty|strong)?\s*(?:(?:fire|water|earth|thunder|light|dark|random)(?:,?\s*(?:and\s+)?)?)+\s*(?:elemental\s+)?(?:power\s+)?(?:attack)?(?:\s+on\s+(?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+\s*(?:types|foes|enemies))?)/i, (m) => ({ k: 'attack', hits: +m[1], mode: 'all', els: fxElements(m[2]), power: /massive/i.test(m[2]) ? 'massive' : /powerful/i.test(m[2]) ? 'powerful' : '' }));
rule(/(?:damage|attack) (?:relative to|based on|scaling with) (?:remaining|current|own) hp/i, () => ({ k: 'attackmod', hpRel: true }));
rule(/consecutive uses boost damage/i, () => ({ k: 'attackmod', combo: true }));

/* attacco in più a fine turno */
rule(/(?:additional|extra|follow[- ]up)\s+(?:\w+\s+)?attack (?:at|on|during)?\s*(?:turn'?s? end|the end of (?:the )?turn|end of turn)|attack at turn'?s end/i, (m, c, ctx) => ({ k: 'endatk', v: Math.round(FX_BASE.endatk * fxWord(c)) }));

/* cure */
rule(/fully (?:restores?|recovers?|heals?) (?:own |all allies'? |allies'? )?hp|full hp (?:recovery|restore)|hp (?:is )?fully (?:restored|recovered)/i, () => ({ k: 'heal', full: true }));
rule(/(?:gradual(?:ly)?|regenerat\w*)\s+(?:\w+\s+)?(?:recover\w*|restor\w*|heal\w*|hp recovery)|(?:recover\w*|restor\w*|heal\w*) (?:all allies'? )?hp (?:gradually|each turn|every turn|per turn)|hp (?:recovery|regen\w*) (?:each|every|per) turn|(?:restores?|recovers?|heals?) hp (?:at turn'?s end|over \d+ turns)/i, (m, c, ctx, near) => ({ k: ctx.dur ? 'regen' : 'hpturn', v: +(FX_BASE.regen * fxWord(c)).toFixed(2), pctv: near }));
rule(/(?:spark damage|sparks?)\s+(?:\w+\s+)?(?:restores?|recovers?|heals?)\s+hp|hp recovery during spark/i, (m, c, ctx, near) => ({ k: 'sparkheal', v: pct(near, 5, c) }));
rule(/(?:damage taken|damage received)\s+(?:\w+\s+)?(?:may\s+)?(?:\w+\s+)?(?:restores?|recovers?|heals?)\s+hp|(?:probable\s+)?(?:\w+\s+)?hp recovery when attacked|damage taken restores hp|recovery of hp when attacked|(?:hp|heal) when attacked/i, (m, c, ctx, near) => ({ k: 'hitheal', v: pct(near, FX_BASE.hitheal, c), chance: /may|probab|chance/i.test(c) ? 50 : 100 }));
rule(/(?:\w+\s+)?(?:hp absorption|absorb\w* (?:max )?hp|hp drain|drain\w* hp|recovers? hp (?:relative to|from) damage (?:dealt|inflicted)|damage dealt (?:may )?(?:\w+ )?absorbs?)/i, (m, c, ctx, near) => ({ k: 'drain', v: pct(near, FX_BASE.drain, c), chance: /probab|may|chance/i.test(c) ? 50 : 100 }));
rule(/(?:restores?|recovers?|heals?|recovery of|recovery to|restoration of|replenish\w*)\s+(?:[\w']+\s+){0,3}hp|hp (?:recovery|restoration)\b|\bheals?\b(?! effect)/i, (m, c, ctx, near) => ({ k: 'heal', v: +(FX_BASE.heal * fxWord(c)).toFixed(2), pctv: near }));

/* barra BB */
rule(/fills? (?:own |all allies'? |allies'? )?bb gauge to max|fills? (?:own |all allies'? )?bb gauge (?:to )?(?:full|completely)|bb gauge (?:is )?fully (?:filled|charged)|fully (?:fills|charges) (?:the )?bb gauge/i, () => ({ k: 'bbmax' }));
rule(/(?:damage taken|damage received|when attacked|being hit)[^,]*?(?:boosts?|fills?|raises?|increases?|charges?) (?:\w+ )?bb gauge|bb gauge (?:boost|fill) when (?:attacked|hit|damage taken)|(?:boosts?|fills?|boost in|increase in) (?:the )?bb gauge when (?:attacked|hit|damaged)|bb gauge (?:\w+ )?(?:fills?|filling) when attacked/i, (m, c) => ({ k: 'bbhit', v: bcRange(c) || Math.round(FX_BASE.bchit * fxWord(c)) }));
rule(/spark(?:s| damage)?[^,]*?(?:boosts?|fills?|raises?|increases?|charges?) (?:\w+ )?bb gauge|bb gauge boost during spark|bb gauge (?:boost|fill) (?:when|on|during) spark/i, (m, c) => ({ k: 'bbspark', v: bcRange(c) || Math.round(FX_BASE.bchit * fxWord(c) * 0.5 * 10) / 10 }));
rule(/critical (?:hits?|damage)?[^,]*?(?:boosts?|fills?) (?:\w+ )?bb gauge|bb gauge (?:boost|fill) (?:when|on) critical/i, (m, c) => ({ k: 'bbcrit', v: bcRange(c) || Math.round(FX_BASE.bchit * fxWord(c)) }));
rule(/(?:normal attacks?|attacking|when attacking)[^,]*?(?:boosts?|fills?) (?:\w+ )?bb gauge|bb gauge (?:boost|fill) when attacking|bb gauge (?:\w+ )?(?:fills?|filling) when attacking/i, (m, c) => ({ k: 'bbonhit', v: bcRange(c) || 1 }));
rule(/gradual(?:ly)? (?:\w+ )?(?:boosts?|fills?|recovers?|charges?|restores?) (?:own )?bb gauge|bb gauge (?:receives )?gradual boost|gradually (?:recovers|fills) bb/i, (m, c, ctx) => ({ k: 'bbturn', v: Math.round(FX_BASE.bcturn * fxWord(c)) }));
rule(/(?:boosts?|fills?) (?:bb gauge|bb) (?:each|every|per|after each) turn|bb gauge (?:each|every|per|after each) turn|bb gauge (?:\w+ )?fills (?:after )?each turn|boost in bb gauge after each turn|(?:boosts?|fills?) (?:\w+ )?bb gauge at turn'?s end|fills? bb gauge for \d+ turns/i, (m, c, ctx) => ({ k: 'bbturn', v: bcRange(c) || Math.round(FX_BASE.bcturn * fxWord(c)) }));
rule(/(?:boosts?|increases?|raises?) (?:in )?(?:the )?(?:bb gauge|bb) fill(?:ing)? (?:rate|speed)|bb gauge fill rate|(?:boosts?|increases?) (?:in )?bb fill rate|fill rate of bb/i, (m, c, ctx, near) => ({ k: 'bbfill', v: pct(near, FX_BASE.bbfill, c) }));
rule(/bb gauge consumed reduction|(?:reduc\w*|lowers?|decreases?|cuts?)\s+(?:\w+\s+)?(?:bb gauge required|bb cost|bb activation cost|bb gauge (?:needed|consumption|consumed)|amount of bb gauge|bb gauge usage)|(?:reduction|decrease) (?:to|in|of) bb (?:activation )?cost|bb gauge (?:required|consumption) (?:reduc|lower)|reduction to bb activation cost/i, (m, c, ctx, near) => ({ k: 'bbcost', v: pct(near, FX_BASE.bbcost, c) }));
rule(/(?:boosts?|fills?|increases?|raises?|charges?|restores?|recovers?)\s+(?:own\s+|all allies'?\s+|allies'?\s+|the\s+)?bb gauge|bb gauge (?:boost|fill|charge)|increases? allies'? bb gauge|(?:boost|fill) to bb gauge/i, (m, c, ctx) => ({ k: 'bc', v: bcRange(c) || Math.round(FX_BASE.bc * fxWord(c)) }));

/* barra OD */
rule(/(?:boosts?|increases?|raises?)?\s*(?:in )?od gauge fill(?:ing)? (?:rate|speed)|od fill rate/i, (m, c, ctx, near) => ({ k: 'odfill', v: pct(near, FX_BASE.odfill, c) }));
rule(/(?:boosts?|fills?|increases?)\s+(?:\w+\s+)?od gauge (?:fill rate )?(?:at turn'?s end|each turn|every turn)|od gauge boost each turn/i, (m, c, ctx, near) => ({ k: 'odturn', v: near != null ? near : Math.round(3 * fxWord(c)) }));
rule(/(?:boosts?|fills?|increases?|raises?|charges?)\s+(?:\w+\s+)?od gauge|od gauge (?:boost|fill)|fills? od/i, (m, c, ctx, near) => ({ k: 'od', v: near != null ? near : Math.round(5 * fxWord(c)) }));

/* cristalli, oggetti, Zel, Karma */
rule(/(?:bc|hc|battle crystals?|heart crystals?|item|items|zel|karma|exp|bc, hc|bc and hc|bc & hc)[^%]*?(?:efficacy|efficiency|effectiveness|effect)|(?:efficacy|efficiency|effectiveness) of (?:bc|hc|battle crystals?|heart crystals?)(?:,? (?:and )?(?:bc|hc))*/i, (m, c, ctx, near) => {
    const t = m[0];
    const kinds = [];
    if (/\bbc\b|battle crystal/i.test(t)) kinds.push('bceff');
    if (/\bhc\b|heart crystal/i.test(t)) kinds.push('hceff');
    return kinds.map(k => ({ k, v: pct(near, FX_BASE.eff, c) }));
});
rule(/(?:(?:bc|hc|battle crystals?|heart crystals?|items?|zel|karma|exp|sphere|crystals?)(?:,?\s*(?:and\s+|&\s+)?))+(?:drop|drops)\s*(?:rates?)?|drop rates? (?:of|for) (?:(?:bc|hc|items?|zel|karma)(?:,?\s*(?:and\s+)?)?)+|(?:boost|increase) (?:to|in) drop rates?/i, (m, c, ctx, near) => {
    const t = m[0] + ' ' + c.slice(c.indexOf(m[0]) + m[0].length, c.indexOf(m[0]) + m[0].length + 30);
    const out = [];
    const v = pct(near, FX_BASE.drop, c);
    if (/\bbc\b|battle crystal|crystals(?! of)/i.test(t)) out.push({ k: 'bcdrop', v });
    if (/\bhc\b|heart crystal/i.test(t)) out.push({ k: 'hcdrop', v });
    if (/\bitems?\b/i.test(t)) out.push({ k: 'itemdrop', v });
    if (/\bzel\b/i.test(t)) out.push({ k: 'zel', v });
    if (/\bkarma\b/i.test(t)) out.push({ k: 'karma', v });
    if (/\bexp\b/i.test(t)) out.push({ k: 'exp', v });
    if (!out.length) out.push({ k: 'bcdrop', v }, { k: 'hcdrop', v });
    return out;
});
rule(/^\s*\d+(?:\.\d+)?%\s*(?:(?:bc|hc|items?|zel|karma|exp)(?:,?\s*(?:and\s+)?)?)+(?:\s*gained)?\s*$/i, (m, c, ctx, near) => {
    const v = fxPercents(m[0])[0].v, out = [];
    if (/\bbc\b/i.test(m[0])) out.push({ k: 'bcdrop', v });
    if (/\bhc\b/i.test(m[0])) out.push({ k: 'hcdrop', v });
    if (/\bitems?\b/i.test(m[0])) out.push({ k: 'itemdrop', v });
    if (/\bzel\b/i.test(m[0])) out.push({ k: 'zel', v });
    if (/\bkarma\b/i.test(m[0])) out.push({ k: 'karma', v });
    if (/\bexp\b/i.test(m[0])) out.push({ k: 'exp', v });
    return out;
});
rule(/(?:battle crystals?|bc) produced during spark|bc (?:drop|produced) (?:during|on) spark/i, (m, c, ctx, near) => ({ k: 'sparkbc', v: pct(near, FX_BASE.drop, c) }));
rule(/\b(?:abp|cbp)\b(?:\s*(?:and|&)\s*(?:abp|cbp))?(?:\s*gain)?|arena points|colosseum/i, (m, c) => ({ k: 'arena', text: m[0] }));
rule(/(?:bb\/sbb|bb and sbb|bb|sbb)(?:\/ubb)? activation rates?/i, (m, c, ctx, near) => ({ k: 'bbrate', v: pct(near, 20, c) }));
rule(/\(?pvp modes? only\)?|purg\w* (?:\w+ )*?(?:negation|boost|lock|skip|disable)\w*(?: effects?)?(?: from (?:\w+ )+)?|ls lock|es lock|turn skip/i, (m, c) => ({ k: 'other', text: c.trim() }));
rule(/(?:probable |adds? |chance of )*(?:powerful |great |massive )?spark critical/i, (m, c, ctx, near) => ({ k: 'sparkcrit', v: near != null ? near : chanceOf(c) === 100 ? FX_BASE.chance : chanceOf(c), mult: /powerful|great|massive/i.test(m[0]) ? 2.5 : 2 }));
rule(/(?:\d+ turns? )?(?:\bdot\b|damage over time)(?: infliction)?/i, (m, c, ctx, near) => ({ k: 'dot', v: pct(near, 10, c), turns: +((c.match(/(\d+) turns? (?:dot|damage over)/i) || [])[1] || 2) }));
rule(/(?:boost|increase)s? (?:to |in )?(?:zel|karma|exp)(?: and (?:zel|karma|exp))*(?: (?:gain|obtained|earned))?/i, (m, c, ctx, near) => {
    const out = [];
    const v = pct(near, FX_BASE.drop, c);
    if (/zel/i.test(m[0])) out.push({ k: 'zel', v });
    if (/karma/i.test(m[0])) out.push({ k: 'karma', v });
    if (/exp/i.test(m[0])) out.push({ k: 'exp', v });
    return out;
});

/* danni */
rule(/(?:boosts?|increases?|raises?|enhances?)?\s*(?:\w+\s+)?(?:bb\/sbb\/ubb|bb|brave burst) (?:atk|attack|damage|power)|bb atk|bb damage/i, (m, c, ctx, near) => ({ k: 'bbatk', v: pct(near, FX_BASE.bbatk, c) }));
// più vulnerabilità insieme ("critical/elemental/spark vulnerability", vedi fxSplit)
rule(/\b((?:critical|elemental|spark)(?:\/(?:critical|elemental|spark))+)\s+(?:damage\s+)?vulnerability/i, (m, c, ctx, near) =>
    m[1].toLowerCase().split('/').map(w => ({ k: { spark: 'vspark', critical: 'vcrit', elemental: 'velem' }[w], v: pct(near, FX_BASE.vuln, c), chance: chanceOf(c) })));
rule(/spark (?:damage )?(?:vulnerability|weakness)|vulnerab\w* (?:to|against) spark/i, (m, c, ctx, near) => ({ k: 'vspark', v: pct(near, FX_BASE.vuln, c), chance: chanceOf(c) }));
rule(/critical (?:damage )?(?:vulnerability|weakness)|vulnerab\w* (?:to|against) critical/i, (m, c, ctx, near) => ({ k: 'vcrit', v: pct(near, FX_BASE.vuln, c), chance: chanceOf(c) }));
rule(/elemental (?:damage )?(?:vulnerability|weakness)|vulnerab\w* (?:to|against) elemental/i, (m, c, ctx, near) => ({ k: 'velem', v: pct(near, FX_BASE.vuln, c), chance: chanceOf(c) }));
rule(/spark damage reduc\w*|reduc\w* (?:\w+ )?spark damage|negates? spark|spark (?:damage )?negation|nullif\w* spark/i, (m, c, ctx, near) => ({ k: 'sparkred', v: /negat|nullif/i.test(m[0]) ? 100 : pct(near, FX_BASE.sparkred, c) }));
rule(/(?:boosts?|increases?|raises?|enhances?)?\s*(?:\w+\s+)?(?:own\s+)?spark (?:damage|dmg)|spark damage|spark dmg|(?:boost|increase) (?:to|in) spark/i, (m, c, ctx, near) => ({ k: 'spark', v: pct(near, FX_BASE.spark, c) }));
rule(/critical(?:,|\s+and)\s+spark damage(?! reduc)/i, (m, c, ctx, near) => [{ k: 'critdmg', v: pct(near, FX_BASE.critdmg, c) }, { k: 'spark', v: pct(near, FX_BASE.spark, c) }]);
rule(/critical(?:,| and) elemental damage reduc\w*/i, (m, c, ctx, near) => [{ k: 'critred', v: pct(near, FX_BASE.critred, c) }, { k: 'drel', els: ELEMENTS.slice(), v: pct(near, FX_BASE.drel, c), weakOnly: true }]);
rule(/critical damage (?:reduc\w*|resist\w*)|reduc\w* (?:\w+ )?critical damage|critical (?:damage )?negation/i, (m, c, ctx, near) => ({ k: 'critred', v: pct(near, FX_BASE.critred, c) }));
rule(/(?:boosts?|increases?|raises?)?\s*(?:\w+\s+)?critical (?:hit )?(?:damage|dmg)|crit(?:ical)? (?:hit )?dmg|crit damage/i, (m, c, ctx, near) => ({ k: 'critdmg', v: pct(near, FX_BASE.critdmg, c) }));
rule(/(?:boosts?|increases?|raises?)?\s*(?:\w+\s+)?(?:own\s+)?critical (?:hit )?(?:rate|chance|hits?)|crit(?:ical)? rate|crit chance|critical(?=\s*(?:for|\(|&)|\s*$)/i, (m, c, ctx, near) => ({ k: 'crit', v: pct(near, FX_BASE.crit, c) }));
rule(/(?:boosts?|increases?|raises?|enhances?)?\s*(?:\w+\s+)?(?:(?:fire|water|earth|thunder|light|dark|all)(?:,?\s*(?:and\s+)?)*)*\s*(?:elemental|element based) (?:weakness )?damage(?! reduc)(?! taken)(?! received)|elemental damage/i, (m, c, ctx, near) => {
    if (/reduc|resist|mitigat|taken|received|negat/i.test(c)) return { k: 'drel', els: fxElements(c).length ? fxElements(c) : ELEMENTS.slice(), v: pct(near, FX_BASE.drel, c), weakOnly: !fxElements(c).length };
    const fx = { k: 'elem', v: pct(near, FX_BASE.elem, c) };
    const els = fxElements(m[0]);
    if (els.length && !ctx.els) fx.els = els;
    return fx;
});
rule(/(?:damage (?:dealt )?(?:to|against) weak elements?|weakness damage|elemental weakness damage|damage to (?:foes|enemies) weak to (?:\w+ )?element)/i, (m, c, ctx, near) => ({ k: 'elem', v: pct(near, FX_BASE.elem, c) }));
rule(/damage (?:against|to|vs\.?) (?:status )?(?:afflicted|ailment)|(?:afflicted|ailing) (?:foes|enemies)|against status afflicted/i, (m, c, ctx, near) => ({ k: 'afflicted', v: pct(near, FX_BASE.afflicted, c) }));
rule(/(?:boosts?|increases?)?\s*(?:\w+\s+)?damage (?:against|to|vs\.?) (?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+\s*(?:types|foes|enemies)/i, (m, c, ctx, near) => ({ k: 'dmgvs', v: pct(near, 50, c), els: fxElements(m[0]) }));
rule(/(?:boosts?|increases?)\s+(?:\w+\s+)?(?:damage|dmg)\b(?! reduc)(?! taken)/i, (m, c, ctx, near) => ({ k: 'dmgup', v: pct(near, 30, c) }));

/* difesa ignorata, elementi aggiunti, colpi in più, attacco a tutti */
rule(/(?:negates?|nullif\w*|prevents?)\s+(?:\w+\s+)?(?:def(?:ense)?[- ]ignor\w*|ignore def\w*)(?:\s+effects?)?/i, () => ({ k: 'nodefign' }));
rule(/(?:ignor\w*|disregard\w*|bypass\w*|piercing)\s+(?:of\s+)?(?:an?\s+)?(?:enemy\s+|enemies'?\s+|enemy's\s+|foes'?\s+|foe's\s+|opponents?'?\s+|opponent's\s+)?def(?:ense)?|def(?:ense)?[- ]ignor\w*|ignores? defense/i, (m, c) => ({ k: 'defign', chance: /chance|probab|may/i.test(c) ? Math.round(FX_BASE.chance * fxWord(c)) : 100 }));
rule(/^\s*(?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|&\s+)?)?)+\s*elements?\b|adds? (?:all elements|(?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|&\s+)?)?)+)\s*(?:elements?)?\s*(?:to (?:all allies'? )?(?:attacks?|bb|sbb|ubb))?|(?:fire|water|earth|thunder|light|dark) element added|elements? (?:added )?to attack|adds? element/i, (m) => ({ k: 'addel', els: /all elements/i.test(m[0]) ? ELEMENTS.slice() : fxElements(m[0]) }));
rule(/(?:raises?|increases?|boosts?)?\s*(?:\w+\s+)?normal (?:hit|attack) (?:amount|count|number|hits?)|number of hits|hit count|extra hits? (?:to|for) normal|normal attacks? (?:hits?|deal) (?:\d+ )?(?:extra|additional) (?:hits?|times)/i, (m, c, ctx, near) => ({ k: 'hits', v: pct(near, FX_BASE.hits, c) }));
rule(/normal attacks?\s+(?:may\s+|can\s+|will\s+)?(?:hits?|hitting|attacks?|damages?|deal damage to|on) all (?:foes|enemies)|(?:attack|hit) all (?:foes|enemies) with normal attacks?/i, (m, c) => ({ k: 'hitall', chance: /may|probab|chance/i.test(c) ? Math.round(FX_BASE.chance * fxWord(c)) : 100 }));
rule(/(?:may|probab\w*|chance\w* (?:of|to)|activates?)\s+(?:\w+\s+)?(?:cast|activate|use|trigger)?\s*(?:bb\/sbb\/ubb|bb|sbb|ubb|brave burst)\s+(?:twice|double)|(?:bb\/sbb\/ubb|bb\/sbb|bb|sbb) twice|double (?:bb|brave burst)|cast double|(?:bb|sbb|ubb)(?:\/(?:bb|sbb|ubb))*\s+double activation/i, (m, c, ctx, near) => ({ k: 'double', v: near != null ? near : /may|probab|chance/i.test(c) ? Math.round(FX_BASE.double * fxWord(c)) : 100 }));
rule(/(\d+)?\s*extra action|additional action|act (?:twice|again)/i, (m, c) => ({ k: 'extraact', v: +(m[1] || 1) }));

/* stati alterati e indebolimenti dei nemici */
rule(/(?:negates?|nullif\w*|immun\w*|prevents?|resist\w* (?:to|against)|protect\w* (?:from|against)|nulls?)\s+(?:\w+\s+)?(?:all\s+)?(?:status ailments?|ailments?|status (?:effects|conditions))(?:\s+and\s+(?:all\s+)?(?:atk|def|rec)(?:,?\s*(?:and\s+)?(?:atk|def|rec))*\s*(?:reductions?|debuffs?))?|status ailments? (?:negation|nullif\w*|immunity)|(?:all )?ailments? null/i, (m) => {
    const out = [{ k: 'immune' }];
    if (/reduc|debuff/i.test(m[0])) out.push({ k: 'nodebuff', stats: fxStatsIn(m[0].replace(/^.*?ailments?/i, '')).filter(s => s !== 'hp') });
    return out;
});
rule(/(?:negates?|nullif\w*|prevents?|immun\w* to|resist\w* (?:to|against))\s+(?:\w+\s+)?(?:(?:atk|def|rec|attack|defense|recovery)(?:,?\s*(?:and\s+)?))+\s*(?:reduction|debuff|down|decrease)s?(?:\s+effects?)?|(?:atk|def|rec)(?:,? (?:and )?(?:atk|def|rec))* reduction (?:negation|immunity|resistance)/i, (m) => ({ k: 'nodebuff', stats: fxStatsIn(m[0].replace(/negat\w*|nullif\w*|reduction|resist\w*/ig, '')) }));
rule(/(?:negates?|nullif\w*|resist\w* (?:to|against)|immun\w* (?:to|against))\s+(?:\w+\s+)?(poison|weak(?:ness)?|sick(?:ness)?|injury|curse|paralysis)(?:(?:,?\s*(?:and\s+)?)(?:poison|weak(?:ness)?|sick(?:ness)?|injury|curse|paralysis))*/i, (m) => ({ k: 'immune', ails: ailmentsIn(m[0]) }));
rule(/negates them|nullifies them/i, () => [{ k: 'immune' }]);
rule(/(?:removes?|cures?|purges?|clears?|recover\w* from|heals?)\s+(?:all\s+)?(?:allies'?\s+)?(?:negative\s+)?(?:status ailments?|ailments?|status (?:effects|conditions))|(?:status ailments?|ailments?) (?:removal|cure|recovery)|removal of (?:all )?(?:status )?ailments?|reverses? all irregular conditions|reverses? (?:all )?(?:status|ailments)/i, () => ({ k: 'cure' }));
rule(/(?:removes?|purges?|clears?)\s+(?:all\s+)?(?:atk|def|rec|stat)(?:,?\s*(?:and\s+)?(?:atk|def|rec))*\s*(?:reductions?|debuffs?)|purges? (?:\w+ )+ (?:disable|reduction) effects?/i, () => ({ k: 'cure', debuffs: true }));
rule(/(?:random|all) (?:status )?ailments?(?:\s+(?:infliction|counter))?|(?:random|all) status ailment|status ailments? (?:infliction|to attack)/i, (m, c) => ({ k: /counter|when attacked|damage taken/i.test(c) ? 'counterail' : 'inflict', ails: /all/i.test(m[0]) ? FX_AILMENTS.slice() : ['random'], chance: chanceOf(c) }));
rule(/counter\w*(?: attacks?)? with ((?:(?:poison|weak(?:ness)?|sick(?:ness)?|injury|curse|paralysis|random status ailments?)(?:,?\s*(?:and\s+|or\s+)?)?)+)/i, (m, c) => ({ k: 'counterail', ails: /random/i.test(m[1]) ? ['random'] : ailmentsIn(m[1]), chance: chanceOf(c) }));
rule(/(?:poison|weak(?:ness)?(?! elem)(?!er)|sick(?:ness)?|injury|curse|paralysis)(?:(?:,?\s*(?:and\s+|or\s+|&\s+)?)(?:poison|weak(?:ness)?(?! elem)|sick(?:ness)?|injury|curse|paralysis))*/i, (m, c) => {
    if (/(?:when attacked|damage taken|counter)/i.test(c)) return { k: 'counterail', ails: ailmentsIn(m[0]), chance: chanceOf(c) };
    return { k: 'inflict', ails: ailmentsIn(m[0]), chance: chanceOf(c) };
});
rule(/(?:\d+ turns? )?(?:(?:atk|def|rec|attack|defense|recovery)(?:,?\s*(?:and\s+|&\s+)?))+\s*(?:reductions?|reduce|reducing|down|decrease|debuffs?)(?:\s+(?:infliction|effects?|counter))?|(?:lower\w*|reduc\w*|decreas\w*)\s+(?:enemy|enemies'?|enemy's|foes'?|foe's|target'?s?|opponents?'?\s+)?\s*(?:(?:atk|def|rec)\b(?:,?\s*(?:and\s+)?)?)+/i, (m, c, ctx, near) => {
    const stats = fxStatsIn(m[0]).filter(s => s !== 'hp');
    const counter = /counter|when attacked|damage taken/i.test(c);
    const self = /own|self|lowers own/i.test(c);
    const turns = +((c.match(/(\d+) turns? (?:\w+ )?(?:atk|def|rec|attack)/i) || c.match(/(\d+) turns?\)?\s*$/i) || [])[1] || (ctx.onAtk ? 1 : ctx.dur) || 1);
    return { k: self ? 'selfdown' : counter ? 'counterdebuff' : 'debuff', stats: stats.length ? stats : ['atk'], v: pct(near, FX_BASE.debuff, c), chance: self ? 100 : chanceOf(c), turns };
});
rule(/(?:bb gauge|bb fill rate|bb gauge fill rate) reduc\w*|reduc\w* (?:\w+ )*?(?:of )?(?:foe's |foes'? |enemy's |enemies'? )?bb gauge(?: fill rate)?|bb gauge reduction/i, (m, c, ctx, near) => ({ k: 'enemybb', v: pct(near, 30, c), chance: chanceOf(c) }));
rule(/taunt\w*|draws? (?:enemy )?attacks?|targeted by (?:all )?(?:enemies|foes)/i, () => ({ k: 'taunt', who: 'self' }));
rule(/stealth|(?:less|unlikely) (?:likely )?to be targeted/i, () => ({ k: 'stealth', who: 'self' }));

/* difesa */
rule(/(?:negates?|nullif\w*|nulls?)\s+(?:all\s+)?(?:critical(?:\s+hits?)?|crit)(?:\s*(?:,|and)\s*(?:spark|elemental))*\s*(?:and\s+(?:spark|elemental)\s+)?(?:damage|dmg|hits?)?/i, (m) => {
    const out = [{ k: 'nocrit' }];
    if (/elemental/i.test(m[0])) out.push({ k: 'noelem' });
    if (/spark/i.test(m[0])) out.push({ k: 'sparkred', v: 100 });
    return out;
});
rule(/(?:negates?|nullif\w*|nulls?)\s+(?:all\s+)?(?:elemental|element based)(?:\s+(?:weakness|damage|dmg))*(?:\s+and\s+critical(?:\s+damage)?)?/i, (m) => {
    const out = [{ k: 'noelem' }];
    if (/critical/i.test(m[0])) out.push({ k: 'nocrit' });
    return out;
});
rule(/(?:chance|probab\w*) (?:of|to)? ?(?:reduc\w*|lower\w*) (?:\w+ )*damage (?:taken )?to 1|damage (?:taken )?(?:reduction )?to 1\b|reduces? (?:\w+ )*damage (?:taken )?to 1/i, (m, c, ctx, near) => ({ k: 'dr1', v: near != null ? near : Math.round(15 * fxWord(c)) }));
rule(/(?:chance|probab\w*|may)\s+(?:of\s+)?(?:\w+\s+)?(?:\d+%\s+)?(?:\w+\s+)?damage reduction|(?:probable|chance of) (?:\w+ )?reduc\w* (?:\w+ )?damage/i, (m, c, ctx, near) => ({ k: 'drchance', v: near != null ? near : Math.round(FX_BASE.dr * fxWord(c) * 1.5), chance: chanceOf(c) }));
rule(/(?:reduc\w*|resist\w*|mitigat\w*|cuts?)\s+(?:\w+\s+)?(?:damage|dmg)\s+(?:taken\s+)?(?:\(\d+%\)\s+)?(?:from|by|of)\s+(?:all\s+)?((?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+|&\s+)?)?)+)\s*(?:elements?|elemental|types?|units?|foes|attacks)?|(?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+\s*(?:elemental )?damage (?:taken )?(?:reduction|reduc\w*)|(?:damage )?reduction (?:in damage )?from (?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+|reduc\w* (?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+\s*(?:elemental )?damage|resistance (?:to|against) (?:(?:fire|water|earth|thunder|light|dark)(?:,?\s*(?:and\s+)?)?)+|(?:fire|water|earth|thunder|light|dark) (?:element )?(?:resistance|resistant)/i, (m, c, ctx, near) => ({ k: 'drel', els: fxElements(m[0]).length ? fxElements(m[0]) : ELEMENTS.slice(), v: pct(near, FX_BASE.drel, c) }));
rule(/(?:reduc\w*|resist\w*)\s+(?:\w+\s+)?damage\s+(?:taken\s+)?from all (?:elements?|types)|all elemental damage (?:reduc\w*|taken)|elemental (?:based )?damage reduc\w*|reduc\w* (?:\w+ )?elemental damage/i, (m, c, ctx, near) => ({ k: 'drel', els: ELEMENTS.slice(), v: pct(near, FX_BASE.drel, c) }));
rule(/(?:reduc\w*|lowers?|decreases?)\s+(?:\w+\s+)?damage (?:taken|received)?\s*(?:by half|in half|by 50%)|halves? damage|damage (?:taken )?(?:is )?halved/i, () => ({ k: 'dr', v: 50 }));
rule(/(?:boosts? )?damage reduction (?:when|while) guarding|guard\w* (?:damage )?reduc\w*/i, (m, c, ctx, near) => ({ k: 'guard', v: pct(near, 30, c) }));
rule(/(?:dot|damage over time|poison damage) (?:reduc\w*|resist\w*)/i, (m, c, ctx, near) => ({ k: 'dotred', v: pct(near, 50, c) }));
rule(/(?:additional|extra|end of turn|turn'?s? end) (?:\w+ )?damage reduction|damage reduction at turn'?s end/i, (m, c, ctx, near) => ({ k: 'dr2', v: pct(near, FX_BASE.dr, c) }));
rule(/(?:reduc\w*|lowers?|decreases?|mitigat\w*|cuts?|resist\w*)\s+(?:\w+\s+){0,2}(?:damage|dmg)(?:\s+(?:taken|received))?|damage (?:taken )?(?:reduction|mitigation|reduced)|mitigat\w*|damage (?:resistance|cut)|reduction in damage|resistance to damage/i, (m, c, ctx, near) => ({ k: 'dr', v: near != null ? near : drPct(c) }));
rule(/(?:probable\s+|chance\s+(?:of|to)\s+|may\s+)?(?:evasion|evade|dodge)/i, (m, c, ctx, near) => ({ k: 'evasion', v: near != null ? near : Math.round(FX_BASE.evasion * fxWord(c)) }));
rule(/angel idol|(?:resistance|resist\w*|survive) (?:against )?(?:\d+ )?(?:ko|fatal)(?: attacks?)?|ko resistance|prevent\w* (?:against )?ko|endure|survive (?:a )?fatal|guts/i, (m, c, ctx, near) => ({ k: 'ko', v: near != null ? near : /angel idol/i.test(m[0]) ? 100 : /probab|chance|may|low/i.test(c) ? Math.round(FX_BASE.ko * fxWord(c)) : 100, times: +((c.match(/(\d+) ko/i) || [])[1] || 1) }));
rule(/(?:reviv\w*|rais\w*(?: of)?|resurrect\w*|recovers?)\s+(?:\w+\s+)?(?:allies )?(?:from )?(?:ko|fallen|defeated)|ko'?d allies|revival/i, (m, c, ctx, near) => ({ k: 'revive', v: near != null ? near : /probab|may|chance/i.test(c) ? Math.round(FX_BASE.ko * fxWord(c)) : 100 }));
rule(/(?:(?:fire|water|earth|thunder|light|dark)\s+)?(?:barrier|shield)/i, (m, c, ctx, near) => {
    const hp = c.match(/\((\d[\d,.]*)\s*(k)?\s*hp\)|(\d[\d,.]*)\s*(k)?\s*hp barrier/i);
    const v = hp ? Math.round(parseFloat(String(hp[1] || hp[3]).replace(/,/g, '')) * ((hp[2] || hp[4]) ? 1000 : 1)) : Math.round(FX_BASE.shield * fxWord(c));
    const rec = /mana bubble|\(\d+% rec\)/i.test(c) ? +((c.match(/(\d+)% rec/i) || [])[1] || 0) : 0;
    return { k: 'shield', v, rec, els: fxElements(m[0]) };
});
rule(/(?:counter\w*|reflect\w*)\s+(?:\w+\s+)*?(?:damage|attacks?)|damage (?:taken|received) (?:is )?(?:counter|reflect)\w*|counter ?attack|damage counter/i, (m, c, ctx, near) => ({ k: 'counter', v: pct(near, FX_BASE.counter, c), chance: chanceOf(c) }));

/* statistiche in base ad altre statistiche: "boosts Atk relative to Def" / "convert Def into Atk" */
rule(/(?:boosts?|increases?|raises?|converts?)?\s*(?:\w+\s+)?(?:(?:atk|def|rec|max hp|hp)(?:,?\s*(?:and\s+)?))+\s*(?:relative to|based on|by|according to|in proportion to)\s+(?:own\s+)?(?:remaining\s+|current\s+|max(?:imum)?\s+)?(atk|def|rec|hp)|converts? (?:[\w']+ )*?(atk|def|rec|hp) (?:into|to) (atk|def|rec)/i, (m, c, ctx, near) => {
    const t = m[0];
    let from, to;
    const conv = t.match(/converts? (?:[\w']+ )*?(atk|def|rec|hp) (?:into|to) (atk|def|rec)/i);
    if (conv) { from = conv[1].toLowerCase(); to = [conv[2].toLowerCase()]; }
    else {
        const parts = t.split(/relative to|based on|according to|in proportion to|\bby\b/i);
        to = fxStatsIn(parts[0] || '');
        from = (m[1] || '').toLowerCase();
        if (/remaining|current/i.test(t) && from === 'hp') return { k: 'hprelstat', stats: to.length ? to : ['atk'], v: pct(near, FX_BASE.hprel, c), low: /low|inverse/i.test(c) };
    }
    if (!to || !to.length) to = ['atk'];
    return { k: 'relstat', stats: to.filter(s => s !== from), from, v: pct(near, /half/i.test(c) ? 50 : FX_BASE.relstat, c) };
});
rule(/(?:boosts?|increases?)\s+(?:\w+\s+)?(?:atk|damage|attack)\s+(?:relative to|based on|the lower|the more)\s+(?:remaining|current|own)?\s*hp/i, (m, c, ctx, near) => ({ k: 'hprelstat', stats: ['atk'], v: pct(near, FX_BASE.hprel, c), low: /low|lower|less/i.test(c) }));
rule(/(?:boosts?|increases?)\s+(?:\w+\s+)?(?:atk|attack|stats?)\s+each turn|each turn (?:\w+ )?boosts? (?:\w+ )?atk|^\s*\d+%\s*(?:(?:atk|def|rec)(?:,?\s*(?:and\s+)?)?)+\s*each turn/i, (m, c, ctx, near) => ({ k: 'stack', stats: fxStatsIn(m[0]).length ? fxStatsIn(m[0]) : ['atk'], v: pct(near, 20, c) }));
rule(/(?:lowers?|reduces?|decreases?) own (?:(?:atk|def|rec)(?:,? (?:and )?)?)+/i, (m, c, ctx, near) => ({ k: 'selfdown', stats: fxStatsIn(m[0]), v: pct(near, 50, c), turns: ctx.dur || 1, chance: 100 }));

/* limiti dei parametri (solo scritto) */
rule(/(?:raises?|increases?|breaks?) (?:\w+ )*?(?:parameter |stat |atk |def |rec |hp )*(?:limits?|caps?|max(?:imum)? (?:atk )?value)|(?:atk|def|rec|hp) limit|parameter limit/i, (m, c) => ({ k: 'limit', text: m[0] }));

/* aumenti di statistiche (alla fine: prendono quello che resta) */
rule(/(?:(?:\d+(?:\.\d+)?%\s*)?(?:boosts?|boosting|increases?|raises?|enhances?|boost (?:to|in)|boost \d+(?:\.\d+)?% to|increase (?:to|in)|ups?)\s+(?:[\w']+\s+){0,4}?|^\s*\d+(?:\.\d+)?%\s*(?:boost\s*(?:to|in)?\s*)?)(?:(?:max(?:imum)?\.?\s+)?(?:atk|def|rec|hp|attack|defense|recovery|all parameters|all stats|parameters|stats)(?:\s+power)?(?:,?\s*(?:and\s+|&\s+)?(?:\d+(?:\.\d+)?%\s*)?(?:boost to\s+)?))+/i, (m, c, ctx, near) => {
    const stats = fxStatsIn(m[0]);
    if (!stats.length) return null;
    const pcts = fxPercents(m[0]);
    const after = c.slice(c.indexOf(m[0]) + m[0].length).match(/^\s*\((\d+(?:\.\d+)?)%\)/);
    let v = pcts.length ? (pcts[0].v2 ? Math.max(pcts[0].v, pcts[0].v2) : pcts[0].v) : after ? +after[1] : near;
    const out = [];
    const base = stats.length === 1 && stats[0] === 'hp' ? FX_BASE.hp : FX_BASE.stat;
    out.push({ k: 'stat', stats, v: v != null ? v : Math.round(base * fxWord(c)) });
    return out;
});
// "60% Atk", "Atk, Def (50%)": statistiche senza verbo
rule(/^\s*(?:\d+(?:\.\d+)?%\s*)?(?:(?:max(?:imum)?\.?\s+)?(?:atk|def|rec|hp|attack|all parameters|all stats)(?:,?\s*(?:and\s+|&\s+)?(?:\d+(?:\.\d+)?%\s*)?))+(?:\s*\(\d+(?:\.\d+)?%\))?/i, (m, c, ctx, near) => {
    const stats = fxStatsIn(m[0]);
    if (!stats.length) return null;
    const p = fxPercents(m[0]);
    const v = p.length ? p[0].v : near;
    return { k: 'stat', stats, v: v != null ? v : Math.round(FX_BASE.stat * fxWord(c)) };
});

function ailmentsIn(t) {
    const out = [];
    if (/poison/i.test(t)) out.push('poison');
    if (/weak/i.test(t)) out.push('weak');
    if (/sick/i.test(t)) out.push('sick');
    if (/injur/i.test(t)) out.push('injury');
    if (/curse/i.test(t)) out.push('curse');
    if (/paraly/i.test(t)) out.push('paralysis');
    return out;
}

// probabilità scritta: "probable" = 30%, "high probability" = 60%, "(20%)" = 20%, niente = sempre
function chanceOf(c) {
    const m = c.match(/(\d+(?:\.\d+)?)%\s*(?:chance|probability)|(?:chance|probability)\s*(?:of\s*)?\(?(\d+(?:\.\d+)?)%/i);
    if (m) return +(m[1] || m[2]);
    if (/high(?:ly)? probab|great probab|likely/i.test(c)) return 60;
    if (/low probab|slight probab|small chance|small probab/i.test(c)) return 15;
    if (/probab|may\b|chance|random(?:ly)? inflict|occasional/i.test(c)) return FX_BASE.chance;
    return 100;
}
// CB scritti: "(2-5 BC)", "(10 BC)", "by 5 BC"
function bcRange(c) {
    const m = c.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?)\s*)?bc\b/i);
    if (!m) return 0;
    return m[2] ? [+m[1], +m[2]] : +m[1];
}

function parseClause(text, src) {
    const ctx = fxContext(text);
    let rest = ' ' + text + ' ';
    const out = [];
    for (let pass = 0; pass < 6; pass++) {
        let found = false;
        for (const r of FX_RULES) {
            const m = rest.match(r.rx);
            if (!m || !m[0].trim()) continue;
            const at = m.index, end = at + m[0].length;
            const near = fxNear(rest, at, end);
            let fx = r.make(m, rest, ctx, near);
            rest = rest.slice(0, at) + ' \u00a6 ' + rest.slice(end);
            if (!fx) continue;
            (Array.isArray(fx) ? fx : [fx]).forEach(f => {
                if (!f) return;
                if (f.k === 'heal' && ctx.dur && !/gradual/i.test(text)) { f.k = 'regen'; if (f.full) f.v = 100; }
                if (f.k === 'bc' && ctx.dur) f.k = 'bbturn';
                const onEnemy = ['debuff', 'inflict', 'vspark', 'vcrit', 'velem', 'enemybb', 'dot'].includes(f.k);
                if (onEnemy && ctx.onAtk) f.onAtk = true;
                if (onEnemy && !f.turns) {
                    const tm = text.match(/(\d+) turns? (?:\w+ ){0,3}(?:atk|def|rec|attack|spark|critical|elemental|dot|damage|bb|vulnerab|poison|weak|sick|injury|curse|paralysis)/i);
                    f.turns = tm ? +tm[1] : (!ctx.onAtk && ctx.dur) || (f.k === 'inflict' ? 2 : 1);
                }
                if (ctx.dur && f.dur == null && !['attack', 'attackmod', 'heal', 'bc', 'bbmax', 'od', 'cure', 'revive', 'limit'].includes(f.k) && (!onEnemy || ctx.onAtk)) f.dur = ctx.dur;
                if (ctx.who && !f.who) f.who = ctx.who;
                if (ctx.els && !f.els && f.k !== 'attack' && f.k !== 'drel' && f.k !== 'addel') f.els = ctx.els;
                if (ctx.cond && !f.cond) f.cond = ctx.cond;
                if (ctx.firstTurns && !f.cond) f.cond = { firstTurns: ctx.firstTurns };
                else if (ctx.firstTurns) f.cond = Object.assign({ firstTurns: ctx.firstTurns }, f.cond);
                out.push(f);
            });
            found = true;
            break;
        }
        if (!found) break;
    }
    // cosa è rimasto senza significato
    const left = rest.replace(/\b(for|to|of|the|a|an|and|or|all|allies'?|ally|own|self|foes?|enemies|enemy|turns?|types?|units?|effects?|when|is|are|has|have|with|by|in|on|at|from|its|their|that|this|each|every|per|chance|probable|probability|may|slightly|hugely|greatly|enormously|massively|considerably|significantly|boosts?|boost|effect|added|adds?|attack|infliction|inflicts?|turn|while|during|over|certain|amount|exceeded|exceeds?|up|max|target|squad|team|party|gauge|bb|also|than|after|before|first|then|be|being|its|it)\b|[\d%().,:;+\/&'\-\u00a6]|\s+/gi, ' ').trim();
    return { text, fx: out, left };
}

function parseSkillFx(desc) {
    const list = fxSplit(desc).map(c => parseClause(c));
    // "A, B & C when X is equipped": la sfera (o l'unità in squadra) vale per tutte le frasi prima, finché una non ha la sua condizione
    for (let k = list.length - 1; k > 0; k--) {
        const cond = list[k].fx.map(f => f.cond).find(x => x && (x.sphere || x.unitIn));
        if (!cond || !/(?:equipped|squad|team|party)\W*$/i.test(list[k].text)) continue;
        for (let j = k - 1; j >= 0; j--) {
            if (list[j].fx.some(f => f.cond)) break;
            list[j].fx.forEach(f => { f.cond = Object.assign({}, cond); });
        }
        break;
    }
    return list;
}


/* ==========================================================================
   EFFETTI IN BATTAGLIA: abilità leader (leader + amico), extra skill, BB / SBB / UBB
   Tutto quello che c'è scritto nella descrizione della wiki diventa un effetto:
   - statistiche che cambiano (HP, ATK, DEF, REC)
   - critici, Spark, danni elementali, ATK della BB
   - riduzioni dei danni, critici ed elementi annullati, scudi, schivate, resistenza al KO
   - cure, barra BB, barra OD, cristalli
   - stati alterati e indebolimenti dati ai nemici (e presi dai nemici)
   ========================================================================== */
const BURST_TURNS = 3;            // effetti delle BB senza turni scritti: durano 3 turni (come nel gioco)
const ENEMY_CRIT = 0.10;          // probabilità di colpo critico dei nemici (x1,5)
const CRIT_MULT = 1.5;            // colpo critico: danni x1,5 (+ i "danni critici" in più)
const ENEMY_AIL_CHANCE = 0.08;    // probabilità che un nemico dia uno stato alterato quando attacca
const ENEMY_DEBUFF_CHANCE = 0.06; // probabilità che un nemico abbassi ATK, DEF o REC
const ENEMY_DEBUFF = 20;          // ...di questa percentuale
const AIL_TURNS = 2;              // turni degli stati alterati senza turni scritti
const AIL_STAT = 30;              // Ferita = ATK -30%, Indebolimento = DEF -30%, Stordimento = REC -30%
const POISON_PCT = 6;             // Veleno: la tua unità perde il 6% degli HP massimi a ogni turno
const ENEMY_POISON_PCT = 2;       // Veleno sui nemici: 2% degli HP massimi a ogni turno
const DOT_PCT = 3;                // "DoT": 3% degli HP massimi del nemico a ogni turno
const REVIVE_HP = 0.25;           // chi torna dal KO riparte con il 25% degli HP
const POWER_MULT = { '': 1, powerful: 1.2, massive: 1.4 };
const CAP = { crit: 100, evasion: 90, dr: 100, bbcost: 75 };

const AIL_NAMES = {
    poison: { it: 'Veleno', en: 'Poison' },
    weak: { it: 'Indebolimento', en: 'Weak' },
    sick: { it: 'Stordimento', en: 'Sick' },
    injury: { it: 'Ferita', en: 'Injury' },
    curse: { it: 'Maledizione', en: 'Curse' },
    paralysis: { it: 'Paralisi', en: 'Paralysis' }
};
const AIL_SHORT = { poison: 'VEL', weak: 'IND', sick: 'STO', injury: 'FER', curse: 'MAL', paralysis: 'PAR' };
const EL_NAMES = {
    fire: { it: 'Fuoco', en: 'Fire' }, water: { it: 'Acqua', en: 'Water' }, earth: { it: 'Terra', en: 'Earth' },
    thunder: { it: 'Tuono', en: 'Thunder' }, light: { it: 'Luce', en: 'Light' }, dark: { it: 'Oscurità', en: 'Dark' }
};
const SKILL_KINDS = ['ls', 'extra', 'bb', 'sbb', 'ubb'];

/* ---------- testi degli effetti (italiano / inglese: le altre lingue le traduce Google) ---------- */
const fxIt = () => lang() === 'it';
const L2 = (it, en) => (fxIt() ? it : en);
const elName = e => (EL_NAMES[e] ? L2(EL_NAMES[e].it, EL_NAMES[e].en) : e);
const ailName = x => (x === 'random' ? L2('stato alterato a caso', 'random ailment') : AIL_NAMES[x] ? L2(AIL_NAMES[x].it, AIL_NAMES[x].en) : x);
const statNames = s => (s.length === 4 ? L2('tutti i parametri', 'all stats') : s.map(x => x.toUpperCase()).join('/'));
const pctTxt = v => `${Math.round(v * 10) / 10}%`;
const bcTxt = v => (Array.isArray(v) ? `${v[0]}-${v[1]}` : String(Math.round(v * 10) / 10));

function fxLabel(f) {
    const v = f.v;
    if (f.lab && ST) return ST.fxText(f.lab);         // sfere ed evocatore: testo già pronto
    switch (f.k) {
        case 'attack': {
            const els = (f.els || []).map(elName).join('/');
            const who = f.mode === 'all' ? L2('tutti i nemici', 'all foes') : f.mode === 'random' ? L2('nemici a caso', 'random foes') : L2('un nemico', 'one foe');
            const extra = [f.hpRel && L2('più forte con più HP', 'stronger with more HP'), f.hpLow && L2('più forte con meno HP', 'stronger with less HP'), f.selfCrit && L2(`critico +${f.selfCrit}%`, `crit +${f.selfCrit}%`), f.defIgnore && L2('ignora DEF', 'ignores DEF')].filter(Boolean).join(', ');
            return L2(`Attacco${f.hits ? ' da ' + f.hits + ' colpi' : ''}${els ? ' ' + els : ''} su ${who}`, `${f.hits ? f.hits + '-hit ' : ''}${els ? els + ' ' : ''}attack on ${who}`) + (extra ? ` (${extra})` : '');
        }
        case 'attackmod': return f.hpRel ? L2('Danni in base agli HP rimasti', 'Damage relative to remaining HP') : L2('Danni che crescono se la usi di seguito', 'Damage grows with consecutive uses');
        case 'stat': return `${statNames(f.stats)} +${pctTxt(v)}`;
        case 'selfdown': return L2(`${statNames(f.stats)} proprio −${pctTxt(v)}`, `own ${statNames(f.stats)} −${pctTxt(v)}`);
        case 'stack': return L2(`${statNames(f.stats)} +${pctTxt(v)} a ogni turno`, `${statNames(f.stats)} +${pctTxt(v)} each turn`) + (f.cond && f.cond.upTo ? L2(` (max ${f.cond.upTo} volte)`, ` (up to ${f.cond.upTo} times)`) : '');
        case 'relstat': return L2(`${statNames(f.stats)} + ${pctTxt(v)} della ${f.from.toUpperCase()}`, `${statNames(f.stats)} + ${pctTxt(v)} of ${f.from.toUpperCase()}`);
        case 'hprelstat': return L2(`${statNames(f.stats)} fino a +${pctTxt(v)} ${f.low ? 'con meno HP' : 'con più HP'}`, `${statNames(f.stats)} up to +${pctTxt(v)} ${f.low ? 'with less HP' : 'with more HP'}`);
        case 'crit': return L2(`Probabilità di critico +${pctTxt(v)}`, `Critical rate +${pctTxt(v)}`);
        case 'critdmg': return L2(`Danni critici +${pctTxt(v)}`, `Critical damage +${pctTxt(v)}`);
        case 'spark': return L2(`Danni Spark +${pctTxt(v)}`, `Spark damage +${pctTxt(v)}`);
        case 'sparkcrit': return L2(`Spark critico (${pctTxt(v)}, danni x${f.mult})`, `Spark critical (${pctTxt(v)}, x${f.mult} damage)`);
        case 'bbatk': return L2(`ATK della BB +${pctTxt(v)}`, `BB ATK +${pctTxt(v)}`);
        case 'elem': return L2(`Danni elementali +${pctTxt(v)}`, `Elemental damage +${pctTxt(v)}`) + (f.els ? ` (${f.els.map(elName).join('/')})` : '');
        case 'afflicted': return L2(`Danni ai nemici con stati alterati +${pctTxt(v)}`, `Damage to afflicted foes +${pctTxt(v)}`);
        case 'dmgup': return L2(`Danni +${pctTxt(v)}`, `Damage +${pctTxt(v)}`);
        case 'dmgvs': return L2(`Danni contro ${(f.els || []).map(elName).join('/')} +${pctTxt(v)}`, `Damage vs ${(f.els || []).map(elName).join('/')} +${pctTxt(v)}`);
        case 'bcdrop': return L2(`Cristalli di battaglia +${pctTxt(v)}`, `BC drop rate +${pctTxt(v)}`);
        case 'hcdrop': return L2(`Cristalli di cura +${pctTxt(v)}`, `HC drop rate +${pctTxt(v)}`);
        case 'sparkbc': return L2(`Cristalli di battaglia negli Spark +${pctTxt(v)}`, `BC during Spark +${pctTxt(v)}`);
        case 'bceff': return L2(`Efficacia dei cristalli di battaglia +${pctTxt(v)}`, `BC efficacy +${pctTxt(v)}`);
        case 'hceff': return L2(`Efficacia dei cristalli di cura +${pctTxt(v)}`, `HC efficacy +${pctTxt(v)}`);
        case 'itemdrop': return L2(`Oggetti trovati +${pctTxt(v)}`, `Item drop rate +${pctTxt(v)}`);
        case 'zel': return `Zel +${pctTxt(v)}`;
        case 'karma': return `Karma +${pctTxt(v)}`;
        case 'exp': return `EXP +${pctTxt(v)}`;
        case 'arena': return L2(`Punti Arena/Colosseo (${f.text})`, `Arena/Colosseum points (${f.text})`);
        case 'bbrate': return L2(`Probabilità di usare la BB in Arena +${pctTxt(v)}`, `BB activation rate (Arena) +${pctTxt(v)}`);
        case 'limit': return L2(`Limite dei parametri più alto (${f.text})`, `Higher parameter limit (${f.text})`);
        case 'other': return f.text;
        case 'bbfill': return L2(`Barra BB si riempie più in fretta +${pctTxt(v)}`, `BB gauge fill rate +${pctTxt(v)}`);
        case 'odfill': return L2(`Barra OD più veloce +${pctTxt(v)}`, `OD gauge fill rate +${pctTxt(v)}`);
        case 'bbcost': return L2(`La BB costa meno: −${pctTxt(v)}`, `BB cost −${pctTxt(v)}`);
        case 'bc': return L2(`Barra BB +${bcTxt(v)} CB`, `BB gauge +${bcTxt(v)} BC`);
        case 'bbmax': return L2('Barra BB piena', 'BB gauge to max');
        case 'bbturn': return L2(`Barra BB +${bcTxt(v)} CB a ogni turno`, `BB gauge +${bcTxt(v)} BC each turn`);
        case 'bbhit': return L2(`Quando è colpita: barra BB +${bcTxt(v)} CB`, `When hit: BB gauge +${bcTxt(v)} BC`);
        case 'bbspark': return L2(`Con lo Spark: barra BB +${bcTxt(v)} CB`, `On Spark: BB gauge +${bcTxt(v)} BC`);
        case 'bbcrit': return L2(`Con un critico: barra BB +${bcTxt(v)} CB`, `On critical: BB gauge +${bcTxt(v)} BC`);
        case 'bbonhit': return L2(`Quando attacca: barra BB +${bcTxt(v)} CB`, `When attacking: BB gauge +${bcTxt(v)} BC`);
        case 'od': return L2(`Barra OD +${pctTxt(v)}`, `OD gauge +${pctTxt(v)}`);
        case 'odturn': return L2(`Barra OD +${pctTxt(v)} a ogni turno`, `OD gauge +${pctTxt(v)} each turn`);
        case 'heal': return f.full ? L2('Cura tutti gli HP', 'Fully restores HP') : f.pctv ? L2(`Cura il ${pctTxt(f.pctv)} degli HP`, `Heals ${pctTxt(f.pctv)} HP`) : L2(`Cura (REC x${v})`, `Heals (REC x${v})`);
        case 'regen': return f.full ? L2('Cura tutti gli HP a ogni turno', 'Full HP each turn') : L2(`Cura a ogni turno (REC x${v})`, `Heals each turn (REC x${v})`);
        case 'hpturn': return f.pctv ? L2(`Cura il ${pctTxt(f.pctv)} degli HP a ogni turno`, `Heals ${pctTxt(f.pctv)} HP each turn`) : L2(`Cura a ogni turno (REC x${v})`, `Heals each turn (REC x${v})`);
        case 'hitheal': return L2(`Quando è colpita: recupera il ${pctTxt(v)} del danno${f.chance < 100 ? ` (${f.chance}% prob.)` : ''}`, `When hit: heals ${pctTxt(v)} of damage${f.chance < 100 ? ` (${f.chance}%)` : ''}`);
        case 'drain': return L2(`Assorbe il ${pctTxt(v)} dei danni fatti${f.chance < 100 ? ` (${f.chance}% prob.)` : ''}`, `Absorbs ${pctTxt(v)} of damage dealt${f.chance < 100 ? ` (${f.chance}%)` : ''}`);
        case 'syn': return DT ? DT.synBuffText(f) : f.s;
        case 'extraall': return L2('Azione in più', 'Extra action');
        case 'sparkheal': return f.flat ? L2(`Con lo Spark: cura ${fmt(f.flat[0])}-${fmt(f.flat[1])} HP`, `On Spark: heals ${fmt(f.flat[0])}-${fmt(f.flat[1])} HP`) : L2(`Con lo Spark: cura il ${pctTxt(v)} del danno`, `On Spark: heals ${pctTxt(v)} of damage`);
        case 'dr': return L2(`Danni presi −${pctTxt(v)}`, `Damage taken −${pctTxt(v)}`);
        case 'dr2': return L2(`Altra riduzione dei danni −${pctTxt(v)}`, `Additional damage reduction −${pctTxt(v)}`);
        case 'drel': return f.weakOnly ? L2(`Danni elementali presi −${pctTxt(v)}`, `Elemental damage taken −${pctTxt(v)}`) : L2(`Danni da ${f.els.map(elName).join('/')} −${pctTxt(v)}`, `Damage from ${f.els.map(elName).join('/')} −${pctTxt(v)}`);
        case 'drchance': return L2(`Probabilità (${f.chance}%) di prendere −${pctTxt(v)} danni`, `${f.chance}% chance of −${pctTxt(v)} damage`);
        case 'dr1': return L2(`Probabilità (${pctTxt(v)}) di prendere solo 1 danno`, `${pctTxt(v)} chance to take only 1 damage`);
        case 'critred': return L2(`Danni critici presi −${pctTxt(v)}`, `Critical damage taken −${pctTxt(v)}`);
        case 'sparkred': return v >= 100 ? L2('Annulla i danni Spark', 'Negates Spark damage') : L2(`Danni Spark presi −${pctTxt(v)}`, `Spark damage taken −${pctTxt(v)}`);
        case 'nocrit': return L2('Annulla i danni critici', 'Negates critical damage');
        case 'noelem': return L2('Annulla i danni elementali', 'Negates elemental damage');
        case 'guard': return L2(`Difesa più forte quando si para −${pctTxt(v)}`, `Guard damage reduction −${pctTxt(v)}`);
        case 'dotred': return L2(`Danni a ogni turno presi −${pctTxt(v)}`, `DoT damage taken −${pctTxt(v)}`);
        case 'immune': return f.ails ? L2(`Immune a ${f.ails.map(ailName).join(', ')}`, `Immune to ${f.ails.map(ailName).join(', ')}`) : L2('Immune agli stati alterati', 'Immune to status ailments');
        case 'nodebuff': return L2(`Immune a ${(f.stats && f.stats.length ? f.stats : ['atk', 'def', 'rec']).map(s => s.toUpperCase()).join('/')} ridotti`, `Immune to ${(f.stats && f.stats.length ? f.stats : ['atk', 'def', 'rec']).map(s => s.toUpperCase()).join('/')} reduction`);
        case 'nodefign': return L2('Annulla "ignora DEF" dei nemici', 'Negates enemy DEF ignore');
        case 'cure': return f.debuffs ? L2('Toglie ATK/DEF/REC ridotti', 'Removes ATK/DEF/REC reductions') : L2('Cura gli stati alterati', 'Cures status ailments');
        case 'evasion': return L2(`Schiva il ${pctTxt(v)} degli attacchi`, `${pctTxt(v)} evasion`);
        case 'ko': return L2(`Resiste a ${f.times || 1} colpo mortale (${pctTxt(v)})`, `Survives ${f.times || 1} KO attack (${pctTxt(v)})`);
        case 'revive': return L2(`Rianima gli alleati KO (${pctTxt(v)})`, `Revives KO'd allies (${pctTxt(v)})`);
        case 'shield': return L2(`Scudo${f.els && f.els.length ? ' di ' + f.els.map(elName).join('/') : ''}: ${fmt(v)} HP`, `${f.els && f.els.length ? f.els.map(elName).join('/') + ' ' : ''}barrier: ${fmt(v)} HP`);
        case 'counter': return L2(`Contrattacco: ${pctTxt(v)} del danno preso${f.chance < 100 ? ` (${f.chance}% prob.)` : ''}`, `Counter: ${pctTxt(v)} of damage taken${f.chance < 100 ? ` (${f.chance}%)` : ''}`);
        case 'counterail': return L2(`Quando è colpita: ${f.ails.map(ailName).join(', ')} al nemico (${f.chance}%)`, `When hit: ${f.ails.map(ailName).join(', ')} to the foe (${f.chance}%)`);
        case 'counterdebuff': return L2(`Quando è colpita: ${statNames(f.stats)} del nemico −${pctTxt(v)} (${f.chance}%)`, `When hit: foe ${statNames(f.stats)} −${pctTxt(v)} (${f.chance}%)`);
        case 'defign': return L2(`Ignora la DEF dei nemici${f.chance < 100 ? ` (${f.chance}%)` : ''}`, `Ignores enemy DEF${f.chance < 100 ? ` (${f.chance}%)` : ''}`);
        case 'addel': return L2(`Aggiunge ${f.els.map(elName).join('/')} all'attacco`, `Adds ${f.els.map(elName).join('/')} to attack`);
        case 'hits': return L2(`Colpi dell'attacco normale +${pctTxt(v)}`, `Normal hits +${pctTxt(v)}`);
        case 'hitall': return L2(`Attacco normale su tutti i nemici${f.chance < 100 ? ` (${f.chance}%)` : ''}`, `Normal attack hits all foes${f.chance < 100 ? ` (${f.chance}%)` : ''}`);
        case 'double': return L2(`BB doppia (${pctTxt(v)})`, `Double BB (${pctTxt(v)})`);
        case 'extraact': return L2('Azione in più', 'Extra action');
        case 'taunt': return L2('Provocazione: i nemici attaccano lei', 'Taunt');
        case 'stealth': return L2('Furtività: i nemici non la attaccano', 'Stealth');
        case 'endatk': return L2(`Attacco in più a fine turno (${pctTxt(v)} ATK)`, `Extra attack at turn end (${pctTxt(v)} ATK)`);
        case 'debuff': return L2(`Nemici: ${statNames(f.stats)} −${pctTxt(v)} per ${f.turns} turn${f.turns === 1 ? 'o' : 'i'} (${f.chance}%)`, `Foes: ${statNames(f.stats)} −${pctTxt(v)} for ${f.turns} turn${f.turns === 1 ? '' : 's'} (${f.chance}%)`) + (f.onAtk ? L2(' quando attacca', ' on attack') : '');
        case 'inflict': return L2(`Nemici: ${f.ails.map(ailName).join(', ')} (${f.chance}%)`, `Foes: ${f.ails.map(ailName).join(', ')} (${f.chance}%)`) + (f.onAtk ? L2(' quando attacca', ' on attack') : '');
        case 'vspark': return L2(`Nemici più deboli allo Spark +${pctTxt(v)}`, `Foes: Spark vulnerability +${pctTxt(v)}`);
        case 'vcrit': return L2(`Nemici più deboli ai critici +${pctTxt(v)}`, `Foes: critical vulnerability +${pctTxt(v)}`);
        case 'velem': return L2(`Nemici più deboli agli elementi +${pctTxt(v)}`, `Foes: elemental vulnerability +${pctTxt(v)}`);
        case 'dot': return L2(`Nemici: danni a ogni turno per ${f.turns} turni`, `Foes: damage over time for ${f.turns} turns`);
        case 'enemybb': return L2('Nemici: barra BB ridotta', "Foes: BB gauge reduced");
        case 'onburst': return L2(`Si aggiunge alla ${f.bursts.join('/').toUpperCase()}: `, `Added to ${f.bursts.join('/').toUpperCase()}: `) + f.fx.map(fxLabel).join(', ');
        default: return f.k;
    }
}

function condLabel(c, f) {
    if (!c) return '';
    const out = [];
    if (c.firstTurns) out.push(L2(`primi ${c.firstTurns} turni`, `first ${c.firstTurns} turns`));
    if (c.hpAbove != null) out.push(L2(`HP sopra il ${c.hpAbove}%`, `HP above ${c.hpAbove}%`));
    if (c.hpBelow != null) out.push(L2(`HP sotto il ${c.hpBelow}%`, `HP below ${c.hpBelow}%`));
    if (c.bbFull) out.push(L2('barra BB piena', 'BB gauge full'));
    if (c.bbOver) out.push(L2(`barra BB sopra il ${c.bbOver}%`, `BB gauge over ${c.bbOver}%`));
    if (c.sparks) out.push(L2(`dopo ${c.sparks} Spark in un turno`, `after ${c.sparks} Sparks in a turn`));
    if (c.dmgTaken) out.push(L2(`dopo ${fmt(c.dmgTaken)} danni presi in un turno`, `after ${fmt(c.dmgTaken)} damage taken in a turn`));
    if (c.dmgDealt) out.push(L2(`dopo ${fmt(c.dmgDealt)} danni fatti in un turno`, `after ${fmt(c.dmgDealt)} damage dealt in a turn`));
    if (c.bcOver) out.push(L2(`dopo ${c.bcOver} CB presi`, `after ${c.bcOver} BC collected`));
    if (c.hcOver) out.push(L2(`dopo ${c.hcOver} cristalli di cura`, `after ${c.hcOver} HC collected`));
    if (c.sphere) out.push(L2(`con la sfera "${sphLabel(c.sphere)}"`, `with "${sphLabel(c.sphere)}" equipped`));
    if (c.unitIn) out.push(L2(`con ${c.unitIn} in squadra`, `with ${c.unitIn} in the team`));
    if (c.mono) out.push(L2('squadra tutta dello stesso elemento', 'all units of the same element'));
    if (c.elsIn) out.push(L2(`con ${c.elsIn.map(elName).join(', ')} in squadra`, `with ${c.elsIn.map(elName).join(', ')} in the team`));
    if (c.elsCount) out.push(L2(`con ${c.elsCount} elementi diversi in squadra`, `with ${c.elsCount} different elements`));
    if (c.guard) out.push(L2('quando si para', 'when guarding'));
    if (c.afterBurst) out.push(L2('dopo la BB', 'after BB'));
    if (c.allyKo) out.push(L2('quando un alleato è KO', 'when an ally is KO'));
    if (c.gender) out.push(L2({ male: 'unità maschili', female: 'unità femminili' }[c.gender] || 'unità senza sesso', `${c.gender} units`));
    if (c.ailed) out.push(L2('con uno stato alterato', 'when afflicted'));
    return out.join(', ');
}

// effetti che nella demo non cambiano la battaglia (oggetti, Zel, Arena...): si mostrano lo stesso
const FX_SHOW_ONLY = ['itemdrop', 'zel', 'karma', 'exp', 'arena', 'bbrate', 'limit', 'other', 'enemybb'];

/* ---------- abilità lette (una volta sola per unità) ---------- */
const fxCache = new Map();
const realDesc = d => !!d && !/^(?:undefined|null|none|-+|n\/a)$/i.test(String(d).trim());
function skillFx(u, kind) {
    const key = u.id + ':' + kind;
    if (u.su && !SPH) return suFx(kind);          // sfere non ancora arrivate: non si tiene da parte
    if (u.su && !fxCache.has(key)) fxCache.set(key, suFx(kind));
    if (!fxCache.has(key)) {
        const d = realDesc(skillDesc(u, kind).en) ? skillDesc(u, kind).en : '';
        let list = [];
        try { list = d ? parseSkillFx(d) : []; } catch (err) { list = [{ text: d, fx: [], left: d }]; }
        fxCache.set(key, list);
    }
    return fxCache.get(key);
}
const flatFx = clauses => clauses.reduce((all, c) => all.concat(c.fx), []);

/* ---------- stato di battaglia di ogni unità e nemico ---------- */
function fxInit(a) {
    a.buffs = [];      // effetti delle BB con i turni che restano
    a.ails = {};       // stati alterati: nome -> turni
    a.debuffs = [];    // ATK/DEF/REC ridotti: { stat, v, turns }
    a.vuln = {};       // nemici: vulnerabilità { spark|crit|elem: { v, turns } }
    a.dot = null;      // nemici: danni a ogni turno
    a.shield = null;   // scudo { hp, max, els, turns }: seconda barra della vita, viola
    a.koUsed = 0;      // colpi mortali già resistiti
    a.trig = {};       // effetti "quando ..." accesi: chiave -> turni
    a.stack = 0;       // turni passati (per "boosts Atk each turn")
    a.turnDmg = 0;     // danni presi in questo turno
    a.turnDealt = 0;   // danni fatti in questo turno
    a.bcGot = 0;       // CB presi in tutta la battaglia
    a.hcGot = 0;
    a.lastBurst = '';
    a.sphT = {};       // sfere: "una volta per turno"
    a.sphKo = {};      // sfere: KO già resistiti
    a.lsOff = 0;       // missioni: abilità leader annullata da un boss (turni)
    a.slow = null;     // missioni: barra BB più lenta { v: %, t: turni }
    a.leak = null;     // missioni: la barra BB si svuota a ogni turno
    a.sting = null;    // missioni: danni a ogni turno { d, t }
}

function slotBase(i) {
    const a = actors[i];
    const slot = team.slots[i];
    return a ? unitStats(a.u, slot ? slot.type : DEFAULT_TYPE, slot) : { hp: 0, atk: 0, def: 0, rec: 0 };
}

function teamUnits() {
    return team.slots.map((s, j) => (s && unitById.get(s.id) ? { j, u: unitById.get(s.id) } : null)).filter(Boolean);
}

/* chi riceve un effetto: "of Fire types" solo le unità di quell'elemento */
const FX_ELEM_FILTER = ['stat', 'crit', 'critdmg', 'spark', 'bbatk', 'elem', 'bcdrop', 'hcdrop', 'bbfill', 'odfill', 'bbcost', 'hits', 'hitall', 'dr', 'regen', 'hpturn', 'heal', 'bc', 'bbturn', 'immune', 'nodebuff', 'evasion', 'ko', 'sparkcrit', 'relstat', 'hprelstat', 'stack', 'defign', 'drain', 'hitheal', 'bbhit', 'bbspark', 'afflicted', 'dmgup'];
function fitsUnit(f, j) {
    if (!f.els || !f.els.length || !FX_ELEM_FILTER.includes(f.k)) return true;
    const a = actors[j];
    return !!a && f.els.includes(elementKey(a.u));
}

// le condizioni che non dipendono dal momento (sfera, squadra, elementi)
// owner = posto dell'unità che ha l'abilità (per le sfere: se non si sa, la sfera c'è)
function staticCondOk(c, owner) {
    if (!c) return true;
    if (c.gender && !sphGender) return false;     // il sesso delle unità sta nei dati delle sfere
    const list = teamUnits();
    const unitOk = () => {
        const want = c.unitIn.toLowerCase().replace(/[^a-z0-9 ]/g, '');
        return list.some(({ u }) => [u.name, unitName(u), (u.names || {}).en].some(n => String(n || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(want)));
    };
    if (c.sphere && !sphereOn(c, owner) && !(c.or && c.unitIn && unitOk())) return false;   // sfera tolta (finestra "Sfere")
    if (c.unitIn && !c.or && !unitOk()) return false;
    const els = [...new Set(list.map(({ u }) => elementKey(u)).filter(Boolean))];
    if (c.mono && els.length !== 1) return false;
    if (c.elsIn && !c.elsIn.every(e => els.includes(e))) return false;
    if (c.elsCount && els.length < c.elsCount) return false;
    return true;
}

// effetti che si accendono dopo un fatto (Spark, danni presi, CB...) e durano qualche turno
const trigKey = f => f.sph || JSON.stringify([f.k, f.stats, f.v, f.cond]);
function isTrigger(c) { return !!c && !!(c.sparks || c.dmgTaken || c.dmgDealt || c.bcOver || c.hcOver || c.afterBurst || c.afterOd || c.onCrit || c.onGuard); }

function condOk(f, j, src, skipTrig, from) {
    const c = f.cond;
    if (!c) return true;
    if (!staticCondOk(c, from != null ? from : j)) return false;
    const a = actors[j];
    if (!a) return false;
    if (!genderOk(c, j)) return false;
    if (c.utype && !(team.slots[j] && team.slots[j].type === c.utype)) return false;
    if (c.firstTurns && turn > c.firstTurns) return false;
    const hpP = a.maxHp ? a.hp / a.maxHp * 100 : 100;
    if (c.hpAbove != null && hpP < c.hpAbove) return false;
    if (c.hpBelow != null && hpP >= c.hpBelow) return false;
    const gm = gaugeMax(a);
    if (c.bbFull && (!gm || a.gauge < gm)) return false;
    if (c.bbOver && (!gm || a.gauge / gm * 100 < c.bbOver)) return false;
    if (c.bbBelow != null && gm && a.gauge / gm * 100 >= c.bbBelow) return false;
    if (c.allyKo && !actors.some(x => x && x.dead)) return false;
    if (c.ailed && !Object.keys(a.ails || {}).length) return false;
    if (c.guard && !a.guarding) return false;
    if (!skipTrig && isTrigger(c) && !((a.trig || {})[trigKey(f)] > 0)) return false;
    return true;
}

/* ---------- tutti gli effetti di un'unità: abilità leader + amico, extra skill, BB attive ---------- */
function passiveSources(j) {
    const out = [];
    [team.leader, team.friend].forEach((k, n) => {
        if (k < 0 || !team.slots[k]) return;
        const u = unitById.get(team.slots[k].id);
        if (!u) return;
        flatFx(skillFx(u, 'ls')).forEach(f => out.push({ f, src: n ? 'fls' : 'ls', from: k }));
    });
    team.slots.forEach((s, k) => {
        if (!s) return;
        const u = unitById.get(s.id);
        if (!u) return;
        flatFx(skillFx(u, 'extra')).forEach(f => {
            if (f.k === 'onburst') return;
            if (k === j || f.who === 'all') out.push({ f, src: 'es', from: k });
        });
        // abilità SP scelte: valgono come una extra skill dell'unità
        // (quelle aggiunte all'abilità leader valgono per tutti, se l'unità è leader o amico)
        spFx(k).forEach(f => {
            if (f.k === 'onburst') return;
            if (f.spLs) { if (k === team.leader || k === team.friend) out.push({ f, src: 'sp', from: k }); return; }
            if (k === j || f.who === 'all') out.push({ f, src: 'sp', from: k });
        });
        // sfere equipaggiate: valgono per chi le porta
        sphFx(k).forEach(f => {
            if (f.k === 'onburst') return;
            if (f.spLs) { if (k === team.leader || k === team.friend) out.push({ f, src: 'sph', from: k }); return; }
            if (k === j || f.who === 'all') out.push({ f, src: 'sph', from: k });
        });
    });
    return out.filter(x => fitsUnit(x.f, j));
}

function activeFx(j) {
    const a = actors[j];
    if (!a || a.dead) return [];
    const noLead = msLeaderOff(j);           // alcuni boss annullano le abilità leader per qualche turno
    const out = passiveSources(j).filter(x => !(noLead && (x.src === 'ls' || x.src === 'fls')) && condOk(x.f, j, x.src, false, x.from));
    (a.buffs || []).forEach(b => { if (b.turns > 0 && (!b.f.cond || condOk(b.f, j, b.src, true, b.from))) {
        out.push({ f: b.f, src: b.src, from: b.from, turns: b.turns });
        if (b.f.sub) b.f.sub.forEach(f => out.push({ f, src: b.src, from: b.from, turns: b.turns }));     // più effetti in uno (sinergia Prism)
    } });
    return out;
}

function fxSum(list, k, test) {
    let s = 0;
    list.forEach(({ f }) => { if (f.k === k && (!test || test(f))) s += Array.isArray(f.v) ? (f.v[0] + f.v[1]) / 2 : (f.v || 0); });
    return s;
}
const fxAny = (list, k, test) => list.some(({ f }) => f.k === k && (!test || test(f)));

/* ---------- statistiche finali (si vedono a destra e contano in battaglia) ---------- */
function unitFinal(j, list) {
    const a = actors[j];
    const base = slotBase(j);
    if (!a) return { base, final: base, pct: { hp: 0, atk: 0, def: 0, rec: 0 } };
    const act = list || activeFx(j);
    const pct = { hp: 0, atk: 0, def: 0, rec: 0 };
    act.forEach(({ f }) => {
        if (f.k === 'stat') f.stats.forEach(s => { pct[s] += f.v; });
        if (f.k === 'stack') f.stats.forEach(s => { pct[s] += f.v * Math.min(a.stack || 0, (f.cond && f.cond.upTo) || 99); });
        if (f.k === 'selfdown') f.stats.forEach(s => { pct[s] -= f.v; });
    });
    if (a.ails && a.ails.injury) pct.atk -= AIL_STAT;
    if (a.ails && a.ails.weak) pct.def -= AIL_STAT;
    if (a.ails && a.ails.sick) pct.rec -= AIL_STAT;
    (a.debuffs || []).forEach(d => { pct[d.stat] -= d.v; });
    const final = {};
    FX_STATS.forEach(s => { final[s] = Math.max(s === 'hp' ? 1 : 0, Math.round(base[s] * (1 + pct[s] / 100))); });
    const before = Object.assign({}, final);
    act.forEach(({ f }) => {
        if (f.k === 'relstat' && before[f.from] != null) f.stats.forEach(s => { if (s !== 'hp') final[s] += Math.round(before[f.from] * f.v / 100); });
        if (f.k === 'hprelstat') {
            const r = a.maxHp ? Math.max(0, Math.min(1, a.hp / a.maxHp)) : 1;
            f.stats.forEach(s => { if (s !== 'hp') final[s] += Math.round(base[s] * f.v / 100 * (f.low ? 1 - r : r)); });
        }
        if (f.k === 'syn' && f.s === 'hp') final.hp += Math.round(before.rec * f.v / 100);      // sinergia Twilight
    });
    return { base, final, pct };
}

// HP massimi cambiati (abilità leader, BB "boosts max HP"): se crescono crescono anche quelli attuali
function refreshMaxHp(j) {
    const a = actors[j];
    if (!a || !a.maxHp) return;
    const max = Math.max(1, unitFinal(j).final.hp);
    if (max === a.maxHp) return;
    if (max > a.maxHp && !a.dead) a.hp += max - a.maxHp;
    a.maxHp = max;
    a.hp = Math.min(a.hp, max);
    updateCardHp(j);
}

/* ---------- numeri e scritte che salgono sulle unità e sui nemici ---------- */
function floatOnEnemy(e, text, cls) {
    const W = $('teamScene').clientWidth;
    const b = enemyBody(e);
    const d = document.createElement('div');
    d.className = 'dmg notranslate ' + (cls || '');
    d.textContent = text;
    d.style.left = `${(b.x + (Math.random() - 0.5) * W * 0.05).toFixed(1)}px`;
    d.style.top = `${(b.y - b.up * (0.2 + Math.random() * 0.3)).toFixed(1)}px`;
    $('sceneFx').appendChild(d);
    d.addEventListener('animationend', () => d.remove(), { once: true });
    later(() => d.remove(), 2200);
}

// sigla corta per i cartellini sopra la testa (come le icone del gioco)
function fxShort(f) {
    switch (f.k) {
        case 'stat': return f.stats.length === 4 ? 'ALL↑' : f.stats.map(s => s.toUpperCase() + '↑').join(' ');
        case 'stack': return 'ATK↑+';
        case 'relstat': case 'hprelstat': return f.stats.map(s => s.toUpperCase() + '↑').join(' ');
        case 'crit': return 'CRT↑';
        case 'critdmg': return 'CRT DMG↑';
        case 'spark': return 'SPARK↑';
        case 'sparkcrit': return 'SPARK CRT';
        case 'bbatk': return 'BB ATK↑';
        case 'elem': return 'ELEM↑';
        case 'dr': case 'dr2': case 'drchance': return 'DMG↓';
        case 'drel': return 'ELEM DMG↓';
        case 'nocrit': return 'CRT ✕';
        case 'noelem': return 'ELEM ✕';
        case 'critred': return 'CRT DMG↓';
        case 'sparkred': return 'SPARK ✕';
        case 'immune': return 'STATUS ✕';
        case 'nodebuff': return 'DEBUFF ✕';
        case 'evasion': return 'EVA';
        case 'ko': return 'KO ✕';
        case 'regen': case 'hpturn': return 'HP+';
        case 'bbturn': case 'bbhit': case 'bbspark': case 'bbcrit': case 'bbonhit': return 'BB+';
        case 'bbfill': return 'BB FILL↑';
        case 'bcdrop': case 'bceff': return 'CB↑';
        case 'hcdrop': case 'hceff': return 'HC↑';
        case 'odfill': case 'odturn': return 'OD↑';
        case 'defign': return 'DEF IGN';
        case 'addel': return f.els.length > 2 ? 'ELEM+' : f.els.map(e => elName(e).slice(0, 3).toUpperCase()).join('+');
        case 'hits': return 'HIT↑';
        case 'hitall': return 'AOE';
        case 'counter': case 'counterail': case 'counterdebuff': return 'COUNTER';
        case 'hitheal': case 'drain': case 'sparkheal': return 'DRAIN';
        case 'double': return 'BB x2';
        case 'taunt': return 'TAUNT';
        case 'stealth': return 'STEALTH';
        case 'endatk': return 'END ATK';
        case 'afflicted': case 'dmgup': case 'dmgvs': return 'DMG↑';
        case 'debuff': case 'inflict': return 'ADD';
        default: return '';
    }
}

/* ---------- icone sopra la testa (come nel gioco): una alla volta, cambiano ogni secondo ----------
   Si vedono solo gli effetti delle BB / SBB / UBB (non quelli fissi dell'abilità leader e dell'extra skill),
   gli stati alterati e gli indebolimenti. Le icone sono in img/Battle img:
   battle_buff_icon.png (a), battle_buff_icon_sg.png (s), battle_bad_icon.png (b) — quadretti da 32x32 */
const ICON_SHEETS = {
    a: { src: 'battle_buff_icon.png', cols: 15, rows: 13 },
    s: { src: 'battle_buff_icon_sg.png', cols: 15, rows: 6 },
    b: { src: 'battle_bad_icon.png', cols: 6, rows: 1 }
};
const ICON_TIME = 1000;   // millisecondi per ogni icona
const EL_ORDER = ['fire', 'water', 'earth', 'thunder', 'light', 'dark'];
const elIdx = e => Math.max(0, EL_ORDER.indexOf(e));
const STAT_UP = { atk: ['a', 0, 0], def: ['a', 2, 0], rec: ['a', 4, 0], hp: ['s', 6, 3] };
const STAT_DOWN = { atk: ['a', 1, 0], def: ['a', 3, 0], rec: ['a', 5, 0], hp: ['s', 8, 2] };
// ATK/DEF/REC su delle unità di un elemento: fuoco riga 0 (12-14), poi acqua, terra, tuono, luce, buio nella riga 1
function elStatUp(el, stat) {
    const k = { atk: 0, def: 1, rec: 2 }[stat];
    if (k == null) return STAT_UP[stat];
    const n = 12 + elIdx(el) * 3 + k;
    return ['a', n % 15, Math.floor(n / 15)];
}
const AIL_ORDER = ['poison', 'weak', 'sick', 'injury', 'curse', 'paralysis'];
const ailIcon = x => ['b', Math.max(0, AIL_ORDER.indexOf(x)), 0];
const EL_SPARK = { fire: ['s', 11, 1], water: ['s', 12, 1], dark: ['s', 13, 1], earth: ['s', 14, 1], thunder: ['s', 0, 2], light: ['s', 1, 2] };
const EL_CRIT = { fire: ['s', 2, 2], water: ['s', 3, 2], dark: ['s', 4, 2], earth: ['s', 5, 2], thunder: ['s', 6, 2], light: ['s', 7, 2] };
const EL_DMG = { fire: ['a', 13, 6], water: ['a', 14, 6], earth: ['a', 0, 7], thunder: ['a', 1, 7], light: ['a', 2, 7], dark: ['a', 3, 7] };

// sinergie del Dual Brave Burst: le icone del gioco (PURGE, DRAIN, SKIP, DOOM, LOCK... sbarrati)
const SYN_ICONS = { purge: [['s', 10, 3]], drain: [['s', 11, 3]], amnesia: [['s', 1, 4]], lock: [['s', 7, 3]], doom: [['s', 13, 3]], healcut: [['s', 8, 3], ['s', 9, 3]], skip: [['s', 12, 3]], hp: [['s', 6, 3]], invul: [['s', 10, 0]], martyr: [['s', 14, 3]] };
const SYN_FOE_ICONS = { dot: ['a', 5, 6], noko: ['s', 12, 2], heal: ['s', 11, 2] };
function fxIcons(f, owner) {
    const els = f.els && f.els.length ? f.els : null;
    const one = (els && els.length === 1) ? els[0] : null;
    switch (f.k) {
        case 'stat': return f.stats.map(s => (one ? elStatUp(one, s) : STAT_UP[s]));
        case 'selfdown': return f.stats.map(s => STAT_DOWN[s]);
        case 'stack': return f.stats.map(s => ['a', { atk: 12, def: 13, rec: 14 }[s] || 12, 9]);
        case 'relstat': return f.stats.map(s => ['a', { atk: 4, def: 5, rec: 6 }[s] || 4, 9]);
        case 'hprelstat': return f.stats.map(s => ['a', { atk: 4, def: 5, rec: 6 }[s] || 4, 10]);
        case 'crit': return [one ? EL_CRIT[one] : ['a', 6, 0]];
        case 'critdmg': return [['a', 12, 6]];
        case 'spark': return [one ? EL_SPARK[one] : ['a', 14, 4]];
        case 'sparkcrit': return [['a', 0, 9]];
        case 'bbatk': return [['a', 6, 6]];
        case 'elem': {
            const e = one || (owner ? elementKey(owner.u) : 'fire');
            return [EL_DMG[e] || EL_DMG.fire];
        }
        case 'afflicted': case 'dmgup': case 'dmgvs': case 'endatk': return [['a', 5, 4]];
        case 'bcdrop': case 'bceff': return [['a', 9, 0]];
        case 'hcdrop': case 'hceff': return [['a', 8, 0]];
        case 'sparkbc': return [['a', 1, 5]];
        case 'itemdrop': case 'zel': case 'karma': return [['a', 10, 0]];
        case 'bbfill': return [['a', 11, 6]];
        case 'bbturn': case 'bbonhit': return [['a', 0, 4]];
        case 'bbhit': return [['a', 1, 4]];
        case 'bbspark': case 'bbcrit': return [['a', 7, 8]];
        case 'bbcost': return [['s', 2, 4]];
        case 'odfill': return [['a', 8, 9]];
        case 'odturn': return [['a', 14, 10]];
        case 'regen': case 'hpturn': return [['a', 7, 0]];
        case 'hitheal': return [['a', 9, 9]];
        case 'drain': return [['a', 10, 9]];
        case 'sparkheal': return [['a', 11, 9]];
        case 'dr': case 'drchance': case 'dr1': return [['a', 13, 4]];
        case 'dr2': return [['a', 0, 11]];
        case 'drel': return f.weakOnly || !f.els || f.els.length > 2 ? [['a', 8, 10]] : f.els.map(e => ['a', 3 + elIdx(e), 3]);
        case 'critred': case 'nocrit': return [['a', 7, 10]];
        case 'noelem': return [['a', 8, 10]];
        case 'sparkred': return [['a', 9, 10]];
        case 'guard': return [['a', 8, 8]];
        case 'immune': return (f.ails && f.ails.length ? f.ails : ['poison']).map(x => ['a', 9 + Math.max(0, AIL_ORDER.indexOf(x)), 3]);
        case 'nodebuff': return (f.stats && f.stats.length ? f.stats : ['atk', 'def', 'rec']).filter(s => s !== 'hp').map(s => ['a', { atk: 1, def: 2, rec: 3 }[s], 9]);
        case 'evasion': return [['s', 1, 0]];
        case 'ko': return [f.v >= 100 ? ['a', 11, 0] : ['a', 10, 7]];
        case 'counter': return [['a', 7, 6]];
        case 'counterail': return f.ails.filter(x => x !== 'random').map(x => ['a', 4 + Math.max(0, AIL_ORDER.indexOf(x)), 7]);
        case 'counterdebuff': return f.stats.filter(s => s !== 'hp').map(s => ['a', { atk: 2, def: 3, rec: 4 }[s], 11]);
        case 'defign': return [['a', 4, 4]];
        case 'addel': return f.els.map(e => ['a', 7 + elIdx(e), 4]);
        case 'hits': return [['a', 6, 4]];
        case 'hitall': return [['a', 10, 10]];
        case 'double': return [['s', 9, 1]];
        case 'taunt': return [['a', 1, 11]];
        case 'stealth': return [['s', 13, 0]];
        case 'syn': return SYN_ICONS[f.s] || [['s', 14, 3]];
        case 'dotred': return [['a', 0, 11]];
        case 'debuff': return f.onAtk ? f.stats.filter(s => s !== 'hp').map(s => ['a', { atk: 8, def: 9, rec: 10 }[s], 6]) : [];
        case 'inflict': {
            if (!f.onAtk) return [];
            const list = f.ails.includes('random') ? AIL_ORDER : f.ails;
            return list.map(x => { const n = 12 + Math.max(0, AIL_ORDER.indexOf(x)); return ['a', n % 15, n < 15 ? 5 : 6]; });
        }
        default: return [];
    }
}

function badgeItems(x, isEnemy) {
    const out = [];
    const seen = new Set();
    const add = ic => { if (!ic) return; const k = ic.join(','); if (!seen.has(k)) { seen.add(k); out.push(ic); } };
    if (isEnemy) {
        (x.debuffs || []).forEach(d => add(STAT_DOWN[d.stat]));
        Object.keys(x.ails || {}).forEach(k => add(ailIcon(k)));
        if (x.vuln) {
            if (x.vuln.spark) add(['a', 13, 7]);
            if (x.vuln.crit) add(['a', 5, 11]);
            if (x.vuln.elem) add(['a', 6, 11]);
        }
        if (x.dot) add(['a', 5, 6]);
        Object.keys(x.synFx || {}).forEach(k => add(SYN_FOE_ICONS[k]));
        if (x.ms) {
            const m = x.ms;
            if (msBuf(x, 'atk') > 0) add(STAT_UP.atk);
            if (msBuf(x, 'def') > 0) add(STAT_UP.def);
            if (msBuf(x, 'crit') > 0) add(['a', 6, 0]);
            if (msBuf(x, 'ign') > 0) add(['a', 4, 4]);
            if (msBuf(x, 'xh') > 0) add(['a', 6, 4]);
            m.mits.forEach(y => (y.e ? y.e.map(k => ['a', 3 + elIdx(k), 3]) : [['a', 13, 4]]).forEach(add));
            if (m.idol > 0) add(['a', 11, 0]);
            if (m.refl) add(['a', 7, 6]);
            if (m.bar > 0) add(['a', 7, 11]);
            if (m.regen) add(['a', 7, 0]);
            m.els.forEach(k => add(['a', 7 + elIdx(k), 4]));
        }
        return out;
    }
    // solo gli effetti delle BB / SBB / UBB (quelli dell'abilità leader e dell'extra skill non si vedono)
    (x.buffs || []).forEach(bf => fxIcons(bf.f, x).forEach(add));
    if (x.shield && x.shield.hp > 0) {
        add(x.shield.els && x.shield.els.length ? ['a', elIdx(x.shield.els[0]), 8] : ['a', 7, 11]);
    }
    (x.debuffs || []).forEach(d => add(STAT_DOWN[d.stat]));
    Object.keys(x.ails || {}).forEach(k => add(ailIcon(k)));
    return out;
}

let badgeTick = 0;
function updateBadges() {
    // la prima volta si caricano le immagini delle icone (così non lampeggiano)
    if (!badgeTick) Object.values(ICON_SHEETS).forEach(sh => { const im = new Image(); im.src = BATTLE_IMG_DIR + sh.src; });
    badgeTick++;
    const H = $('teamScene').clientHeight;
    const size = Math.max(14, Math.round(H * 0.07));
    const put = x => {
        if (!x || !x.wrap) return;
        let el = x.wrap.querySelector('.fx-badge');
        const items = x.dead ? [] : badgeItems(x, x.mirror);
        if (!items.length) { if (el) el.hidden = true; return; }
        if (!el) {
            el = document.createElement('span');
            el.className = 'fx-badge';
            x.wrap.appendChild(el);
        }
        const [sheet, c, r] = items[badgeTick % items.length];
        const sh = ICON_SHEETS[sheet];
        el.hidden = false;
        el.style.width = el.style.height = `${size}px`;
        el.style.backgroundImage = `url("${BATTLE_IMG_DIR}${sh.src}")`;
        el.style.backgroundSize = `${sh.cols * size}px ${sh.rows * size}px`;
        el.style.backgroundPosition = `${-c * size}px ${-r * size}px`;
        el.classList.remove('is-pop');
        void el.offsetWidth;
        el.classList.add('is-pop');
        const up = x.idle && x.idle.m ? (x.idle.icon ? H * 0.16 : x.idle.m.up * actorScale(x) * x.idle.scale) : H * 0.15;
        const over = x.mirror && x.spot ? size * 0.15 - x.spot.y * H : -1e4;          // sui boss alti l'icona resta dentro lo schermo
        el.style.top = `${Math.max(over, -up - H * 0.01).toFixed(1)}px`;
    };
    actors.forEach(put);
    enemies.forEach(put);
    showStealth();
}
setInterval(updateBadges, ICON_TIME);

/* ---------- applicare gli effetti di una BB / SBB / UBB ---------- */
const BUFF_KINDS = ['stat', 'stack', 'relstat', 'hprelstat', 'crit', 'critdmg', 'spark', 'sparkcrit', 'bbatk', 'elem', 'afflicted', 'dmgup', 'dmgvs', 'bcdrop', 'hcdrop', 'sparkbc', 'bceff', 'hceff', 'itemdrop', 'zel', 'karma', 'exp', 'bbfill', 'odfill', 'bbcost', 'bbturn', 'bbhit', 'bbspark', 'bbcrit', 'bbonhit', 'odturn', 'regen', 'hpturn', 'hitheal', 'drain', 'sparkheal', 'dr', 'dr2', 'drel', 'drchance', 'dr1', 'critred', 'sparkred', 'nocrit', 'noelem', 'guard', 'dotred', 'immune', 'nodebuff', 'nodefign', 'evasion', 'ko', 'counter', 'counterail', 'counterdebuff', 'defign', 'addel', 'hits', 'morehits', 'hitall', 'bbrefund', 'sparkhc', 'hpkill', 'double', 'taunt', 'stealth', 'endatk', 'selfdown'];
const ENEMY_KINDS = ['debuff', 'inflict', 'vspark', 'vcrit', 'velem', 'dot', 'enemybb'];
const buffKey = f => JSON.stringify([f.k, f.stats, f.els, f.ails, f.onAtk ? 1 : 0, f.s || 0]);

// effetti della BB di un'unità (con quelli che l'extra skill aggiunge a quella BB)
function burstFx(u, kind, j) {
    const list = flatFx(skillFx(u, kind)).slice();
    flatFx(skillFx(u, 'extra')).forEach(f => {
        if (f.k === 'onburst' && f.bursts.includes(kind) && staticCondOk(f.cond, j)) f.fx.forEach(x => list.push(x));
    });
    // abilità SP "Adds ... effect to BB/SBB/UBB" dell'unità di questo posto
    if (j != null) spFx(j).forEach(f => {
        if (f.k === 'onburst' && f.bursts.includes(kind) && staticCondOk(f.cond, j)) f.fx.forEach(x => list.push(x));
    });
    // sfere: effetti aggiunti alla BB / SBB / UBB
    if (j != null) sphFx(j).forEach(f => {
        if (f.k === 'onburst' && f.bursts.includes(kind)) f.fx.forEach(x => list.push(x));
    });
    // "furtività per 2 turni; mentre è furtiva...": conta una volta sola, con i turni scritti
    if (list.some(f => f.k === 'stealth' && f.dur)) return list.filter(f => f.k !== 'stealth' || f.dur);
    return list;
}

function burstTargets(i, f) {
    if (f.who === 'self') return [i];
    return actors.map((x, j) => (x && !x.dead && fitsUnit(f, j) && genderOk(f.cond, j) ? j : -1)).filter(j => j >= 0);
}

// scudo (vita viola, "barrier" in inglese) senza turni scritti: dura 1 turno (il turno dei nemici che segue)
const SHIELD_TURNS = 1;

function giveBuff(j, f, src, from) {
    const a = actors[j];
    if (!a || a.dead) return;
    const hpOnly = f.k === 'stat' && f.stats.every(s => s === 'hp');
    const turns = (f.dur || (hpOnly ? 999 : BURST_TURNS)) + (hpOnly ? 0 : sphMoreTurns(j, f));
    const key = buffKey(f);
    a.buffs = a.buffs.filter(b => b.key !== key);       // lo stesso tipo di effetto delle BB non si somma: si rinnova
    a.buffs.push({ key, f, turns, src, from });
    if (f.k === 'stat' || f.k === 'relstat' || f.k === 'selfdown') refreshMaxHp(j);
    if (f.k === 'stealth') showStealth();
}
// Furtività: l'unità resta al suo posto ma si vede quasi trasparente. I nemici non la possono scegliere (pickUnit, msPickUnit):
// la colpiscono solo gli attacchi su tutta la squadra, oppure se sono rimaste in piedi solo unità furtive
function showStealth() {
    actors.forEach((a, j) => { if (a && a.wrap) a.wrap.classList.toggle('is-stealth', !a.dead && fxAny(activeFx(j), 'stealth')); });
}

function fillGauge(j, bc) {
    const a = actors[j];
    if (!a || a.dead || !gaugeMax(a)) return;
    if (a.ails && a.ails.curse) return;   // Maledizione: la barra BB non si riempie
    let v = Array.isArray(bc) ? bc[0] + Math.random() * (bc[1] - bc[0]) : bc;
    if (a.slow && v < 900) v *= Math.max(0, 1 - a.slow.v / 100);           // un boss ha rallentato la barra BB
    const was = readyKind(a);
    a.gauge = Math.max(a.gauge, Math.min(gaugeMax(a), a.gauge + v));
    if (readyKind(a) !== was) snd('full');
    updateCardGauge(j);
}

function cureUnit(j, debuffsToo) {
    const a = actors[j];
    if (!a) return;
    a.ails = {};
    if (debuffsToo !== false) a.debuffs = [];
    refreshMaxHp(j);
}

// gli effetti della BB che non sono colpi: aumenti, cure, barre, barriere, rianimare...
// given = elenco di effetti già pronto (Dual Brave Burst) oppure l'unità di cui si usa la BB (compagno di legame)
function applyBurstEffects(i, a, kind, given) {
    const list = Array.isArray(given) ? given : burstFx(given || a.u, kind, i);
    const base = slotBase(i);
    const rec = unitFinal(i).final.rec || base.rec;
    // come nel gioco: sulle unità non sale nessuna scritta degli aumenti (si vedono le icone sopra l'unità);
    // con le cure sale solo il numero verde
    const note = () => {};
    list.forEach(f => {
        if (f.k === 'attack' || f.k === 'attackmod' || ENEMY_KINDS.includes(f.k) && !f.onAtk) return;
        if (f.cond && !staticCondOk(f.cond, i)) return;
        const targets = burstTargets(i, f);
        if (f.k === 'heal') {
            targets.forEach(j => {
                const x = actors[j];
                const amount = f.flat ? sphRand(f.flat) + rec * f.rec / 100 : f.full ? x.maxHp : f.pctv ? x.maxHp * f.pctv / 100 : rec * f.v * (0.95 + Math.random() * 0.1);
                healUnit(j, amount);
            });
        } else if (f.k === 'bc') targets.forEach(j => { fillGauge(j, f.v); note(j, 'BB+'); });
        else if (f.k === 'bbmax') targets.forEach(j => { fillGauge(j, 999); note(j, 'BB MAX'); });
        else if (f.k === 'od') { addOd(f.v); updateOd(); }
        else if (f.k === 'cure') targets.forEach(j => { cureUnit(j, true); note(j, L2('CURA', 'CURE')); });
        else if (f.k === 'revive') {
            actors.forEach((x, j) => {
                if (!x || !x.dead || x.doom || Math.random() * 100 >= f.v) return;
                x.dead = false;
                x.hp = Math.max(1, Math.round(x.maxHp * (f.hp ? f.hp / 100 : REVIVE_HP)));
                x.wrap.classList.remove('is-dead');
                updateCardHp(j);
                setCardState(j);
                floatOnUnit(j, L2('RIANIMATA!', 'REVIVED!'), 'is-heal');
            });
        } else if (f.k === 'shield') {
            targets.forEach(j => {
                const x = actors[j];
                const hp = f.rec ? Math.round(rec * f.rec / 100) : f.v;
                x.shield = { hp, max: hp, els: f.els || [], turns: f.dur || SHIELD_TURNS };
                updateCardHp(j);           // seconda barra viola sopra la vita
                note(j, L2('SCUDO', 'BARRIER'));
            });
        } else if (f.k === 'selfdown') giveBuff(i, f, kind, i);
        else if (f.k === 'extraact') { if (!a.extraDone) a.extraAct = true; }
        else if (f.k === 'extraall') {
            // un'altra azione in questo turno: subito per chi ha già attaccato, dopo il suo attacco per gli altri
            targets.forEach(j => {
                const x = actors[j];
                if (x.extraDone) return;
                x.extraAct = true;
                if (j !== i && !x.busy && acted.has(j)) takeExtra(j);
            });
        }
        else if (BUFF_KINDS.includes(f.k) || f.onAtk) {
            targets.forEach(j => { giveBuff(j, f, kind, i); note(j, fxShort(f)); });
        }
    });
    // di solito cure, aumenti e scudi hanno già il loro suono dentro alla mossa (fx-engine.js): qui solo se manca
    const has = new Set(FX && FX.sounds && !Array.isArray(given) ? FX.sounds(fxMove(given || a.u, kind)).map(q => q[1]) : []);
    const any = t => list.some(f => (!f.cond || staticCondOk(f.cond, i)) && t(f));
    if (any(f => f.k === 'revive')) snd('revive');
    if (!has.has('bf224_se_cure') && any(f => f.k === 'heal')) snd('cure');
    if (!has.has('bf308_se_barrier_move') && any(f => f.k === 'shield')) snd('shield');
    if (!has.has('bf225_se_buff') && any(f => BUFF_KINDS.includes(f.k) && !f.onAtk)) snd('buff');
    renderEffectsSoon();
}

/* azione in più: come nel gioco è UNA sola a turno per ogni unità, anche se la BB usata nell'azione in più la dà di nuovo.
   Con AUTO acceso l'unità attacca di nuovo da sola; se i nemici sono già tutti a 0 non serve e si salta */
function takeExtra(j) {
    const x = actors[j];
    if (!x || !x.extraAct || x.dead) return;
    x.extraAct = false;
    if (x.extraDone || !enemies.some(e => !e.dead && !e.ko)) return;
    x.extraDone = true;
    x.guarding = false;
    acted.delete(j);
    setCardState(j);
    floatOnUnit(j, L2('AZIONE IN PIÙ', 'EXTRA ACTION'), 'is-buff');
    if (autoOn) later(() => { if (autoOn && actors[j] === x && !acted.has(j)) attack(j, !!readyKind(x)); }, 450);
}

/* ---------- effetti sui nemici (indebolimenti, stati alterati, vulnerabilità) ---------- */
function enemyHasAil(e) { return !!Object.keys(e.ails || {}).length; }

function applyToEnemy(e, f) {
    if (!e || e.dead || e.ko) return;
    if (Math.random() * 100 >= (f.chance == null ? 100 : f.chance)) return;
    const turns = f.turns || 1;
    if (f.k === 'debuff') {
        f.stats.forEach(s => {
            e.debuffs = e.debuffs.filter(d => d.stat !== s);
            e.debuffs.push({ stat: s, v: f.v, turns });
        });
        floatOnEnemy(e, f.stats.map(s => s.toUpperCase() + '↓').join(' '), 'is-debuff');
        snd('debuff');
    } else if (f.k === 'inflict') {
        let ails = f.ails.slice();
        if (ails.includes('random')) ails = [FX_AILMENTS[Math.floor(Math.random() * FX_AILMENTS.length)]];
        if (e.md) {
            const no = ails.filter(x => msResists(e, x));
            if (no.length) floatOnEnemy(e, tx(MT.immune), 'is-buff');
            ails = ails.filter(x => !no.includes(x));
            if (!ails.length) return;
        }
        ails.forEach(x => { e.ails[x] = Math.max(e.ails[x] || 0, f.turns || AIL_TURNS); });
        snd(ails[0]);
        floatOnEnemy(e, ails.map(ailName).join(' '), 'is-ail');
    } else if (f.k === 'vspark' || f.k === 'vcrit' || f.k === 'velem') {
        const k = f.k.slice(1);
        e.vuln[k] = { v: f.v, turns: Math.max(turns, f.dur || 0) };
        snd('debuff');
        floatOnEnemy(e, (k === 'spark' ? 'SPARK' : k === 'crit' ? 'CRT' : 'ELEM') + ' VULN', 'is-debuff');
    } else if (f.k === 'dot') {
        e.dot = { turns: f.turns || 2 };
        floatOnEnemy(e, 'DOT', 'is-ail');
    }
}

function enemyStat(e, s) {
    let p = 0;
    (e.debuffs || []).forEach(d => { if (d.stat === s) p += d.v; });
    if (s === 'def' && e.md) p -= msDefUp(e);
    if (s === 'atk' && e.ails.injury) p += AIL_STAT;
    if (s === 'def' && e.ails.weak) p += AIL_STAT;
    return Math.max(0.05, 1 - p / 100);
}

/* ---------- elemento più forte tra quelli dell'attacco ---------- */
function bestElement(els, defEl) {
    let best = { m: 1, tag: '', el: els[0] || '' };
    let first = true;
    els.forEach(el => {
        const r = elementMultiplier(el, defEl);
        if (first || r.m > best.m) best = Object.assign({ el }, r);
        first = false;
    });
    return best;
}

/* ---------- testo dei consigli: effetti dell'abilità leader in numeri ---------- */
let effectsTimer = 0;
function renderEffectsSoon() {
    clearTimeout(effectsTimer);
    effectsTimer = setTimeout(renderEffects, 400);
}

/* ==========================================================================
   BATTAGLIA CON GLI EFFETTI (sostituisce i calcoli "semplici" di prima)
   ========================================================================== */

/* ---------- barra BB: costo (anche ridotto dalle abilità), SBB e UBB ---------- */
function bbCostCut(a) {
    const j = actors.indexOf(a);
    if (j < 0) return 0;
    let s = 0;
    passiveSources(j).forEach(({ f, from }) => {
        if (f.k !== 'bbcost' || !staticCondOk(f.cond, from)) return;
        if (f.cond && (f.cond.bbFull || f.cond.bbOver || isTrigger(f.cond))) return;
        s += f.v || 0;
    });
    if ((a.buffs || []).some(b => b.f.k === 'bbcost' && b.f.free)) return 100;      // sinergia Mist: le BB non consumano CB
    (a.buffs || []).forEach(b => { if (b.f.k === 'bbcost') s += b.f.v || 0; });
    return Math.min(CAP.bbcost, s);
}
function burstCostsCut(a) {
    const c = burstCosts(a.u);
    const off = bbCostCut(a);
    const cut = (v, p) => (v ? Math.max(1, Math.round(v * (1 - p / 100))) : 0);
    return { bb: cut(c.bb, off), sbb: cut(c.sbb, off), ubb: cut(c.ubb || c.bb + c.sbb, Math.min(CAP.bbcost, off)) };
}
// barra BB: normale = BB + SBB; dopo l'OVER DRIVE = la barra rossa della UBB
function gaugeMax(a) {
    const c = burstCostsCut(a);
    if (a.ubbMode) return c.ubb;
    return c.bb ? c.bb + c.sbb : 0;
}
const hasUbb = u => realDesc(skillDesc(u, 'ubb').en);
// la barra OVERDRIVE piena NON cambia la BB / SBB: la UBB si usa solo dopo aver attivato l'OVER DRIVE
// sull'unità (trascinando a sinistra) e dopo aver ricaricato la sua barra rossa
function readyKind(a) {
    const c = burstCostsCut(a);
    if (a.ails && a.ails.curse) return '';
    if (a.ubbMode) return c.ubb && a.gauge >= c.ubb ? 'ubb' : '';
    if (!c.bb) return '';
    if (c.sbb && a.gauge >= c.bb + c.sbb) return 'sbb';
    if (a.gauge >= c.bb) return 'bb';
    return '';
}

// barra BB: primo giro blu (BB), secondo giro dorato (SBB); UBB quando anche la barra OD è piena
function updateCardGauge(i) { soon('gauge' + i, () => drawCardGauge(i)); }
function drawCardGauge(i) {
    const a = actors[i];
    const card = cardOf(i);
    if (!a || !card || card.classList.contains('is-empty')) return;
    const c = burstCostsCut(a);
    const ready = readyKind(a);
    const ubbMode = !!a.ubbMode;
    // dopo l'OVER DRIVE: una sola barra rossa (UBB) che si ricarica
    const p1 = ubbMode ? (c.ubb ? Math.min(1, a.gauge / c.ubb) : 0) : (c.bb ? Math.min(1, a.gauge / c.bb) : 0);
    const p2 = ubbMode ? 0 : (c.sbb ? Math.min(1, Math.max(0, a.gauge - c.bb) / c.sbb) : 0);
    card.querySelector('.bc-fill-wrap.is-bb').style.setProperty('--p', p1.toFixed(3));
    card.querySelector('.bc-fill-wrap.is-sbb').style.setProperty('--p', p2.toFixed(3));
    card.classList.toggle('is-ready', !!ready);
    card.classList.toggle('is-cursed', !!(a.ails && a.ails.curse));
    card.classList.toggle('is-ubb', ubbMode);
    card.classList.toggle('is-ubbmode', ubbMode);
    card.dataset.bolt = ready || '';
    if (ready) startBolts();
    const label = card.querySelector('.bc-bblabel');
    label.classList.toggle('lv-ubb', ubbMode);
    label.classList.toggle('lv-sbb', ready === 'sbb');
    label.classList.toggle('lv-bb', !ubbMode && ready !== 'sbb');
    label.classList.toggle('is-full', !!ready);
}

function updateOd() { soon('od', drawOdBar); }
function drawOdBar() {
    $('odFill').style.setProperty('--p', (od / 100).toFixed(3));
    $('bfScreen').classList.toggle('is-od-full', od >= 100);
    // Over Drive attivato e UBB non ancora usata: barra e scritta grigie (non si ricarica)
    const bar = document.querySelector('.bf-od');
    if (bar) bar.classList.toggle('is-locked', odLocked());
    actors.forEach((a, j) => { if (a) drawCardGauge(j); });
}

/* Over Drive: quando un'unità lo attiva la barra in basso si svuota e NON si ricarica più finché quell'unità
   non usa la sua UBB (se va KO prima, la barra torna a caricarsi) */
function odLocked() {
    return actors.some(a => a && !a.dead && !a.removed && (a.ubbMode || a.odStarting));
}
function addOd(v) {
    if (odLocked()) return;
    od = Math.min(100, od + (v || 0));
}

/* ---------- vita della squadra ---------- */
function syncTeamHp() {
    actors.forEach((a, i) => {
        if (!a) return;
        const max = Math.max(1, unitFinal(i).final.hp);
        a.hp = a.maxHp ? Math.round(a.hp / a.maxHp * max) : max;
        a.maxHp = max;
    });
}

function healUnit(i, amount) {
    const a = actors[i];
    if (!a || a.dead || amount <= 0) return;
    const heal = Math.round(amount);
    const healed = Math.min(heal, a.maxHp - a.hp);
    a.hp += healed;
    healFlash(i);
    updateCardHp(i);
    // come nel gioco: si vede sempre quanto cura, anche se la vita è già piena
    // (cifre verdi di img/Battle img/number/heal_badge_number.png)
    if (heal > 0) floatOnUnit(i, String(heal), 'is-num is-heal');
}

function floatOnUnit(i, text, cls, small) {
    const b = unitBody(i);
    const W = $('teamScene').clientWidth;
    if (!small && /\bis-num\b/.test(cls || '') && floatNumber(text, b.x + (Math.random() - 0.5) * W * 0.05, b.y - b.up * (0.1 + Math.random() * 0.3), 1,
        /is-heal/.test(cls) ? 'heal' : /is-barrier/.test(cls) ? 'barrier' : 'hit')) return;
    const d = document.createElement('div');
    d.className = 'dmg notranslate ' + (cls || '');
    if (small) {
        const s = document.createElement('small');
        s.textContent = small;
        d.appendChild(s);
    }
    if (/\bis-num\b/.test(cls || '')) {
        // numero fatto con le cifre del gioco (un'immagine per cifra, come i danni ai nemici)
        d.setAttribute('aria-label', text);
        String(text).split('').forEach(ch => {
            const sp = document.createElement('span');
            sp.className = 'dn';
            sp.style.setProperty('--d', ch);
            d.appendChild(sp);
        });
    } else {
        d.appendChild(document.createTextNode(text));
    }
    d.style.left = `${(b.x + (Math.random() - 0.5) * W * 0.05).toFixed(1)}px`;
    d.style.top = `${(b.y - b.up * (0.1 + Math.random() * 0.3)).toFixed(1)}px`;
    $('sceneFx').appendChild(d);
    d.addEventListener('animationend', () => d.remove(), { once: true });
    later(() => d.remove(), 2200);
}

// "quando ..." (danni presi, Spark, CB raccolti, dopo la BB): l'effetto si accende per qualche turno
function fireTriggers(j, test) {
    const a = actors[j];
    if (!a || a.dead) return;
    let any = false;
    passiveSources(j).forEach(({ f, from }) => {
        const c = f.cond;
        if (!c || !isTrigger(c) || !staticCondOk(c, from) || !test(c, a)) return;
        const key = trigKey(f);
        if (a.trig[key] > 0) return;
        if (f.k === 'shield') {            // scudo che si crea da solo
            if (a.shield && a.shield.hp > 0) return;
            a.shield = { hp: f.v, max: f.v, els: f.els || [], turns: f.dur ? f.dur + 1 : 999 };
            updateCardHp(j);
        }
        a.trig[key] = f.k === 'ko' && !f.dur ? 999 : (f.dur || 1) + 1;
        any = true;
    });
    if (any) {
        refreshMaxHp(j);
        renderEffectsSoon();
    }
}

function koSave(j, act) {
    const a = actors[j];
    const list = act.filter(x => x.f.k === 'ko');
    for (const x of list) {
        if (x.f.once) {
            if (Math.random() * 100 >= x.f.v) continue;
            a.buffs = a.buffs.filter(b => b.f !== x.f);
            if (x.f.full) later(() => { if (actors[j] === a && !a.dead) healUnit(j, a.maxHp); }, 300);
            return true;
        }
        const times = x.f.times || 1;
        if (x.f.sph) {                     // sfera: conta per conto suo e può ridare i PS
            a.sphKo = a.sphKo || {};
            if ((a.sphKo[x.f.sph] || 0) >= times || Math.random() * 100 >= x.f.v) continue;
            a.sphKo[x.f.sph] = (a.sphKo[x.f.sph] || 0) + 1;
            if (x.f.healPct) later(() => { if (actors[j] === a && !a.dead) healUnit(j, a.maxHp * x.f.healPct / 100); }, 300);
            return true;
        }
        if (a.koUsed >= times) continue;
        if (Math.random() * 100 < (x.f.v == null ? 100 : x.f.v)) { a.koUsed += 1; return true; }
    }
    return false;
}

function hurtUnit(i, dmg, opts) {
    const a = actors[i];
    if (!a || a.dead) return;
    opts = opts || {};
    if (dbbSt.invul > 0) return;          // sinergia Blast: squadra invincibile
    if (a.hp - dmg <= 0 && !opts.noSave && koSave(i, activeFx(i))) {
        dmg = Math.max(0, a.hp - 1);
        later(() => floatOnUnit(i, L2('RESISTE!', 'ENDURED!'), 'is-buff'), 250);
    }
    a.hp = Math.max(0, a.hp - dmg);
    a.turnDmg += dmg;
    // danno preso: cifre bianche del gioco, come i danni ai nemici (niente 0: se "resiste" con 1 PS non c'è numero)
    if (!opts.noNum && dmg > 0) floatOnUnit(i, String(dmg), 'is-num is-taken' + (opts.crit ? ' is-crit' : '') + (opts.poison ? ' is-poison' : ''), opts.small);
    hitFlash(a);
    if (opts.poison) snd('poison');
    const card = cardOf(i);
    // colpo preso tutto dallo scudo: il riquadro lampeggia viola invece che rosso
    const hurtCls = opts.noNum && opts.barrier ? 'is-shield-hit' : 'is-hurt';
    if (card) soon('hurt' + i, () => { card.classList.remove('is-hurt', 'is-shield-hit'); void card.offsetWidth; card.classList.add(hurtCls); });
    updateCardHp(i);
    if (a.hp <= 0) {
        a.dead = true;
        snd('ko');
        MS.now.died += 1;
        a.gauge = 0;
        a.ubbMode = false;
        later(updateOd, 0);
        a.buffs = [];
        a.ails = {};
        a.debuffs = [];
        a.shield = null;
        updateCardHp(i);
        a.wrap.classList.add('is-dead');
        updateCardGauge(i);
        setCardState(i);
        dbbDrawSoon();
        if (actors.every(x => !x || x.dead)) later(MS.on ? msDefeat : reviveTeam, MS.on ? 900 : TEAM_REVIVE);
    } else {
        fireTriggers(i, (c, x) => c.dmgTaken && x.turnDmg >= c.dmgTaken);
        sphOnce(i, 'bbtaken', a.turnDmg);
    }
    renderEffectsSoon();
}

// tutta la squadra sconfitta: dopo un attimo torna in piedi con la vita piena
function reviveTeam() {
    dbbResetTeam();
    actors.forEach((a, i) => {
        if (!a) return;
        fxInit(a);
        a.dead = false;
        a.wrap.classList.remove('is-dead');
        a.maxHp = Math.max(1, unitFinal(i).final.hp);
        a.hp = a.maxHp;
        updateCardHp(i);
        updateCardGauge(i);
        setCardState(i);
    });
    renderEffectsSoon();
    if (autoOn && phase === 'player') later(() => attackAll(true), 300);
}

/* ---------- cristalli: più cristalli e più efficaci con le abilità ---------- */
function dropCrystals(e, i, a, dc, spark) {
    const act = activeFx(i);
    const per = (1 + fxSum(act, 'bceff') / 100) * (1 + fxSum(act, 'bbfill') / 100);
    // le abilità che aumentano la caduta di CB o di CC cambiano quanti sono di un tipo o dell'altro (il totale resta = DC)
    const wBc = (1 - HC_SHARE) * (1 + (fxSum(act, 'bcdrop') + (spark ? fxSum(act, 'sparkbc') : 0)) / 100);
    const wHc = HC_SHARE * (1 + (fxSum(act, 'hcdrop') + (spark ? fxSum(act, 'sparkhc') : 0)) / 100);
    const pHc = wHc / Math.max(0.0001, wHc + wBc);
    for (let k = 0; k < dc; k++) {
        if (Math.random() >= pHc) {
            spawnCrystal('bc', e, i, () => {
                if (actors[i] !== a || a.dead || !gaugeMax(a)) return;
                a.bcGot += 1;
                fillGauge(i, per);
                fireTriggers(i, (c, x) => c.bcOver && x.bcGot >= c.bcOver && x.bcGot % c.bcOver === 0);
            });
            continue;
        }
        const list = actors.map((x, j) => (x && !x.dead ? j : -1)).filter(j => j >= 0);
        const j = list[Math.floor(Math.random() * list.length)];
        if (j !== undefined) spawnCrystal('hc', e, j, () => {
            const x = actors[j];
            if (!x || x.dead) return;
            const actJ = activeFx(j);
            x.hcGot += 1;
            healUnit(j, unitFinal(j, actJ).final.rec * HC_HEAL * (1 + fxSum(actJ, 'hceff') / 100));
            fireTriggers(j, (c, y) => c.hcOver && y.hcGot >= c.hcOver && y.hcGot % c.hcOver === 0);
            x.hcTurn = x.hcTurnAt === turn ? (x.hcTurn || 0) + 1 : 1;
            x.hcTurnAt = turn;
            sphOnce(j, 'bbhc', x.hcTurn);
        });
    }
}

/* ---------- colpo su un nemico: tutti gli effetti contano ---------- */
function showDamage(e, value, tag) {
    const W = $('teamScene').clientWidth;
    const b = enemyBody(e);
    // numeri del gioco (img/Battle img/number/home_badge_number.png): più grandi se l'elemento è in vantaggio
    floatNumber(Math.max(1, Math.round(value)), b.x + (Math.random() - 0.5) * W * 0.08, b.y + b.up * 0.5 - b.up * (0.3 + Math.random() * 0.5),
        tag === 'weak' ? 1.5 : tag === 'resist' ? 0.85 : 1, 'hit');
}

function addedEls(act) {
    const out = [];
    act.forEach(({ f }) => { if (f.k === 'addel') f.els.forEach(e => { if (!out.includes(e)) out.push(e); }); });
    return out;
}

// potenza scritta nei file del gioco (evocatore): 1 = quella normale di BB, SBB e UBB; a volte cresce con i PS rimasti.
// Come nel gioco gli aumenti dei danni della BB si sommano alla potenza
const POWER_REF = { bb: 500, sbb: 800, ubb: 2000 };
function powerOf(seg, kind, hpR, bbAtk) {
    const [lo, hi] = seg.pow, p = lo + (hi - lo) * (seg.powLow ? 1 - hpR : hpR);
    return Math.max(0.4, Math.min(3, (p + bbAtk) / (POWER_REF[kind] || 500)));
}
function hitEnemy(e, i, a, kind, seg, spark, plan) {
    if (e.dead) return;
    const act = activeFx(i);
    const st = unitFinal(i, act).final;
    let def = e.def * enemyStat(e, 'def');
    if (seg.defIgnore || act.some(x => x.f.k === 'defign' && Math.random() * 100 < (x.f.chance == null ? 100 : x.f.chance))) def = 0;
    let dmg = Math.max(1, st.atk - def / 3);
    const hpR = a.maxHp ? a.hp / a.maxHp : 1;
    const bbAtk = kind === 'atk' ? 0 : fxSum(act, 'bbatk', f => !f.b || f.b.includes(kind));
    if (seg.pow) dmg *= (DMG[kind] || 1) * powerOf(seg, kind, hpR, bbAtk);
    else if (kind !== 'atk') dmg *= (seg.mul || (DMG[kind] || 1) * (POWER_MULT[seg.power || ''] || 1)) * (1 + bbAtk / 100);
    if (seg.hpRel) dmg *= 0.75 + 0.5 * hpR;
    if (seg.hpLow) dmg *= 0.75 + 0.5 * (1 - hpR);
    // elemento: il migliore tra quello dell'unità, quelli dell'attacco e quelli aggiunti dalle BB
    const els = [elementKey(a.u)].concat(seg.els || [], addedEls(act)).filter((x, k, arr) => x && arr.indexOf(x) === k);
    const el = bestElement(els, e.el);
    let em = el.m;
    if (el.tag === 'weak') em += fxSum(act, 'elem', f => !f.els || f.els.includes(el.el) || f.els.includes(elementKey(a.u))) / 100 + (e.vuln.elem ? e.vuln.elem.v / 100 : 0);
    dmg *= em;
    // critico
    const crit = !(e.md && e.md.nocrit) && Math.random() * 100 < Math.min(CAP.crit, CRIT_BASE + fxSum(act, 'crit') + (seg.selfCrit || 0));
    if (crit) dmg *= CRIT_MULT + fxSum(act, 'critdmg') / 100 + (e.vuln.crit ? e.vuln.crit.v / 100 : 0);
    // Spark (e Spark critico)
    let sparkCrit = false;
    if (spark) {
        dmg *= DMG.spark + fxSum(act, 'spark', f => !f.els || f.els.includes(elementKey(a.u))) / 100 + (e.vuln.spark ? e.vuln.spark.v / 100 : 0);
        const sc = act.find(x => x.f.k === 'sparkcrit');
        if (sc && Math.random() * 100 < sc.f.v) { sparkCrit = true; dmg *= sc.f.mult || 2; }
    }
    if (enemyHasAil(e)) dmg *= 1 + fxSum(act, 'afflicted') / 100;
    dmg *= 1 + fxSum(act, 'dmgup') / 100;
    dmg *= 1 + fxSum(act, 'dmgvs', f => (f.els || []).includes(e.el)) / 100;
    if (seg.more) dmg *= seg.more;       // sfere con colpi in più: ogni colpo fa il suo danno
    dmg /= Math.max(1, seg.hits);
    dmg *= 1 + (Math.random() * 2 - 1) * DMG.variance;
    dmg = Math.max(1, Math.round(dmg));
    if (e.md) dmg = msDmgToEnemy(e, dmg, el.el, i);
    e.hp = Math.max(0, e.hp - dmg);
    a.turnDealt += dmg;
    showDamage(e, dmg, el.tag, spark, { crit, sparkCrit });
    // animazioni del gioco: SPARK!! (a volte quello dell'elemento) e CRITICAL!!
    if (spark) enemyHitText(e, sparkKind(a));
    if (crit || sparkCrit) enemyHitText(e, 'crit');
    addCombo(dmg, spark, crit || sparkCrit);
    enemyHitFlash(e);
    // dopo il colpo: HP assorbiti, barra BB, barra OD, cristalli
    act.forEach(({ f }) => {
        if (f.k === 'drain' && Math.random() * 100 < (f.chance == null ? 100 : f.chance)) healUnit(i, dmg * f.v / 100);
        if (f.k === 'sparkheal' && spark && Math.random() * 100 < (f.chance == null ? 100 : f.chance)) healUnit(i, f.flat ? f.flat[0] + Math.random() * (f.flat[1] - f.flat[0]) : dmg * f.v / 100);
        if (f.k === 'bbcrit' && crit && Math.random() * 100 < (f.chance == null ? 100 : f.chance)) fillGauge(i, f.v);
        if (f.k === 'bbspark' && spark && Math.random() * 100 < (f.chance == null ? 100 : f.chance)) fillGauge(i, f.v);
        if (f.k === 'sparkvuln' && spark && !(e.vuln.spark && e.vuln.spark.v >= f.v && e.vuln.spark.turns >= f.turns)) applyToEnemy(e, { k: 'vspark', v: f.v, chance: f.chance, turns: f.turns });
        if (f.k === 'critail' && crit && !e.ails[f.ails[0]]) applyToEnemy(e, { k: 'inflict', ails: f.ails, chance: f.chance });
    });
    if (crit) fireTriggers(i, c => c.onCrit && Math.random() * 100 < c.onCrit);
    sphOnce(i, 'bbdealt', a.turnDealt);
    if (!plan.bbOnHit) {
        plan.bbOnHit = true;
        act.forEach(({ f }) => { if (f.k === 'bbonhit' && (!f.sph || (kind === 'atk' && Math.random() * 100 < f.chance))) fillGauge(i, f.v); });
    }
    addOd(OD_PER_HIT * (1 + fxSum(act, 'odfill') / 100));
    updateOd();
    dropCrystals(e, i, a, seg.dc || 1, spark);
    if (MS.on) msLootHit(e);
    // indebolimenti e stati alterati: quelli della BB (una volta per nemico) e quelli "aggiunti all'attacco"
    if (!plan.touched.has(e)) {
        plan.touched.add(e);
        plan.enemyFx.forEach(f => applyToEnemy(e, f));
        act.forEach(({ f, src }) => {
            if (ENEMY_KINDS.includes(f.k) && (f.onAtk || src === 'ls' || src === 'fls' || src === 'es' || src === 'sp')) applyToEnemy(e, f);
        });
    }
    // la striscia col drago NON cambia nemico: si aggiorna solo se il colpito è quello mostrato
    if (enemies.indexOf(e) === infoIdx) soon('target', updateTargetInfo);
    if (e.hp <= 0) { if (!e.ko) sphKill(i, act); defeatEnemy(e); }
}

function landHit(i, a, kind, seg, plan) {
    if (actors[i] !== a || a.dead) return;
    let targets;
    if (seg.mode === 'all') targets = enemies.filter(x => !x.dead);
    else if (seg.mode === 'random') { const t = pickTarget(true); targets = t ? [t] : []; }
    else {
        if (!a.target || a.target.dead || !enemies.includes(a.target)) a.target = pickTarget();
        targets = a.target ? [a.target] : [];
    }
    if (!targets.length) return;
    const now = gameNow() / 1000;                // Spark: colpi vicini nel tempo della battaglia
    recentHits = recentHits.filter(h => now - h.t < 1);
    const spark = recentHits.some(h => h.slot !== i && now - h.t <= SPARK_WINDOW);
    recentHits.push({ slot: i, t: now });
    if (spark) turnSparks += 1;
    targets.forEach(e => hitEnemy(e, i, a, kind, seg, spark, plan));
}
let turnSparks = 0;

/* ---------- cosa fa l'attacco: colpi (anche più attacchi nella stessa BB) ed effetti sui nemici ---------- */
function attackPlan(i, a, kind, via) {
    const u = via || a.u;
    const act = activeFx(i);
    const plan = { kind, segs: [], enemyFx: [], touched: new Set() };
    if (kind === 'atk') {
        const b = (battle[u.id] || {}).atk || {};
        const hits = Math.max(1, Math.round(Math.max(1, num(b.hits) || 1) * (1 + fxSum(act, 'hits') / 100)));
        const all = act.some(x => x.f.k === 'hitall' && Math.random() * 100 < (x.f.chance == null ? 100 : x.f.chance));
        // sfere: "+N colpi per ogni colpo"; i colpi in più fanno danno (di più o di meno, secondo la sfera)
        let extra = 0, power = 0;
        act.forEach(({ f }) => { if (f.k === 'morehits') { extra += f.n; power += f.n * (1 + f.d / 100); } });
        plan.segs.push({ hits: hits * (1 + extra), more: 1 + power, mode: all ? 'all' : 'single', els: [], dc: Math.max(1, num(b.dc) || 1) });
    } else {
        const list = burstFx(u, kind, i);
        const bd = (battle[u.id] || {})[kind] || {};
        const dc = Math.max(1, num(bd.dc) || 1);
        const mod = list.find(f => f.k === 'attackmod') || {};
        list.forEach(f => {
            if (f.k !== 'attack') return;
            plan.segs.push({ hits: f.hits || Math.max(1, num(bd.hits) || 1), mode: f.mode, els: f.els || [], power: f.power, pow: f.pow, powLow: f.powLow, hpRel: f.hpRel || mod.hpRel, hpLow: f.hpLow, selfCrit: f.selfCrit, defIgnore: f.defIgnore, dc });
        });
        // nessun attacco scritto (solo cure, aumenti, barriere...): la BB non colpisce i nemici e non fa danni
        plan.enemyFx = list.filter(f => ENEMY_KINDS.includes(f.k) && !f.onAtk);
    }
    plan.hits = plan.segs.reduce((s, x) => s + x.hits, 0);
    return plan;
}
function segOf(plan, k) {
    let n = k;
    for (const s of plan.segs) { if (n < s.hits) return s; n -= s.hits; }
    return plan.segs[plan.segs.length - 1];
}

/* ---------- turno dei nemici ---------- */
function pickUnit() {
    const alive = actors.map((a, i) => (a && !a.dead ? i : -1)).filter(i => i >= 0);
    if (!alive.length) return -1;
    const taunt = alive.filter(j => fxAny(activeFx(j), 'taunt'));
    if (taunt.length) return taunt[Math.floor(Math.random() * taunt.length)];
    const seen = alive.filter(j => !fxAny(activeFx(j), 'stealth'));
    const list = seen.length ? seen : alive;
    return sphTarget(list);
}

function enemyBaseStats(e) {
    return baseStats(e.u, 'lord').hp ? baseStats(e.u, 'lord') : baseStats(e.u, 'base');
}

// un colpo del nemico su un'unità: schivata, elementi, critici, riduzioni, barriera, contrattacco...
function enemyHit(e, j, hits) {
    let a = actors[j];
    if (!a || a.dead) { j = pickUnit(); a = actors[j]; }
    if (!a || e.dead || e.ko) return j;
    const act = activeFx(j);
    if (Math.random() * 100 < Math.min(CAP.evasion, fxSum(act, 'evasion'))) {
        floatOnUnit(j, 'MISS', 'is-miss');
        return j;
    }
    const fin = unitFinal(j, act).final;
    const cur = e.md ? (e.cur || {}) : null;
    const sk = cur && cur.sk;
    let dmg;
    if (e.md) {
        const pas = e.md.pas || {};
        const ign = ((sk && sk.ign) || msBuf(e, 'ign') || (!sk && pas.ign && Math.random() * 100 < pas.ign)) && !fxAny(act, 'nodefign');
        dmg = Math.max(1, e.md.atk * msAtkMult(e) * (sk ? (sk.m || 1) : 1 + Math.min(3, msBuf(e, 'xh')) * 0.6) * enemyStat(e, 'atk') - (ign ? 0 : fin.def / 3));
    } else {
        const st = enemyBaseStats(e);
        dmg = Math.max(1, st.atk * ENEMY_ATK_MULT * enemyStat(e, 'atk') - fin.def / 3);
    }
    const tags = [];
    let el = e.md && e.ms.els.length ? bestElement([(sk && sk.el) || e.el].concat(e.ms.els), elementKey(a.u)) : elementMultiplier((sk && sk.el) || (e.md && e.md.atkEl) || e.el, elementKey(a.u));
    if (sk && (sk.fix || sk.hpd || sk.kill || sk.hp1)) el = { m: 1, tag: '' };
    if (el.tag === 'weak' && fxAny(act, 'noelem')) { el = { m: 1, tag: '' }; tags.push('ELEM ✕'); }
    dmg *= el.m;
    const critUp = e.md ? (((e.md.pas || {}).cr || 0) + msBuf(e, 'crit') + ((sk && sk.cr) || 0)) / 100 : 0;
    let crit = Math.random() < ENEMY_CRIT + critUp;
    if (crit && fxAny(act, 'nocrit')) { crit = false; tags.push('CRITICAL ✕'); }
    if (crit) dmg *= (CRIT_MULT + (e.md ? ((e.md.pas || {}).cd || 0) / 100 : 0)) * Math.max(0, 1 - fxSum(act, 'critred') / 100);
    // percentuale della vita: si conta sulla vita che l'unità aveva al primo colpo
    const hpAt = sk && cur.base ? (cur.base.has(j) ? cur.base.get(j) : (cur.base.set(j, { hp: a.hp, p: Array.isArray(sk.hpd) ? sk.hpd[0] + Math.random() * (sk.hpd[1] - sk.hpd[0]) : sk.hpd }), cur.base.get(j))) : { hp: a.hp, p: 0 };
    if (sk && sk.fix) dmg = sk.fix;
    else if (sk && sk.hpd) dmg = hpAt.hp * hpAt.p / 100;
    let dr = fxSum(act, 'dr') + fxSum(act, 'dr2') + fxSum(act, 'drel', f => (f.weakOnly ? el.tag === 'weak' : (f.els || []).includes(e.el)));
    if (!sk) dr += fxSum(act, 'drnormal');
    if (a.guarding) { dr += GUARD_CUT + fxSum(act, 'guard'); tags.push('GUARD'); }
    act.forEach(({ f }) => { if (f.k === 'drchance' && Math.random() * 100 < (f.chance == null ? FX_BASE.chance : f.chance)) dr += f.v; });
    dmg *= Math.max(0, 1 - Math.min(CAP.dr, dr) / 100);
    if (sk && sk.d && sk.d[cur.k] != null) dmg *= sk.d[cur.k] / sk.d.reduce((s, v) => s + v, 0);
    else dmg /= Math.max(1, hits);
    dmg *= 1 + (Math.random() * 2 - 1) * DMG.variance;
    dmg = Math.max(1, Math.round(dmg));          // come nel gioco: il danno più piccolo è 1, lo 0 non c'è
    if (dmg > 1 && act.some(({ f }) => f.k === 'dr1' && Math.random() * 100 < f.v)) { dmg = 1; tags.push('1!'); }
    if (sk && sk.hp1) dmg = Math.max(0, a.hp - 1);            // "lascia tutti con 1 PS"
    if (sk && sk.end === 2) dmg = Math.min(dmg, Math.max(0, a.hp - 1));       // l'attacco che chiude lo scontro: la missione va avanti comunque
    if (sk && sk.kill) { hurtUnit(j, a.maxHp * 9, { noNum: true }); if (a.dead) floatOnUnit(j, 'K.O.', 'is-ail'); return j; }
    let took = 0;
    if (dmg > 0 && a.shield && a.shield.hp > 0) {
        // lo scudo (vita viola) prende il colpo per primo: numero con le cifre del gioco, viola chiaro
        took = Math.min(a.shield.hp, dmg);
        a.shield.hp -= took;
        dmg -= took;
        snd(a.shield.hp <= 0 ? 'shieldbreak' : 'shieldhit');
        if (a.shield.hp <= 0) a.shield = null;
        floatOnUnit(j, String(took), 'is-num is-barrier' + (crit ? ' is-crit' : ''), dmg > 0 ? '' : tags.join(' '));
    }
    // quello che passa lo scudo va sulla vita (se lo scudo ha preso tutto: niente numero rosso)
    hurtUnit(j, dmg, { crit, small: tags.join(' '), noNum: took > 0 && dmg === 0, barrier: took > 0 });
    if (crit) unitHitText(j, 'crit');          // animazione CRITICAL!! del gioco
    if (a.dead) return j;
    // dopo il colpo: barra BB, cure, contrattacchi
    act.forEach(({ f }) => {
        const ok = Math.random() * 100 < (f.chance == null ? 100 : f.chance);
        if (f.k === 'bbhit') ok && fillGauge(j, Array.isArray(f.v) ? f.v.map(x => x / Math.max(1, hits)) : f.v / Math.max(1, hits));
        else if (f.k === 'hitheal' && ok) healUnit(j, dmg * f.v / 100);
        else if (f.k === 'counter' && ok && dmg > 0 && !e.dead && !e.ko) {
            const back = Math.max(1, Math.round(dmg * f.v / 100));
            e.hp = Math.max(0, e.hp - back);
            showDamage(e, back, '', false);
            if (MS.on) msLootHit(e);
            if (e.hp <= 0) defeatEnemy(e);
        } else if (f.k === 'counterail' && ok) applyToEnemy(e, { k: 'inflict', ails: f.ails, chance: 100, turns: AIL_TURNS });
        else if (f.k === 'counterdebuff' && ok) applyToEnemy(e, { k: 'debuff', stats: f.stats, v: f.v, chance: 100, turns: f.turns || 1 });
    });
    return j;
}

// a volte i nemici danno uno stato alterato o abbassano ATK/DEF/REC (se l'unità non è immune)
function enemyStatusAttack(e, j) {
    const a = actors[j];
    if (!a || a.dead) return;
    const act = activeFx(j);
    if (Math.random() < ENEMY_AIL_CHANCE) {
        const ail = FX_AILMENTS[Math.floor(Math.random() * FX_AILMENTS.length)];
        const immune = ailBlocked(act, ail);
        if (immune) floatOnUnit(j, L2('IMMUNE', 'IMMUNE'), 'is-buff', ailName(ail) + ' ✕');
        else {
            a.ails[ail] = (ail === 'paralysis' ? 1 : AIL_TURNS) + 1;
            floatOnUnit(j, ailName(ail), 'is-ail');
            snd(ail);
            refreshMaxHp(j);
            updateCardGauge(j);
        }
    }
    if (Math.random() < ENEMY_DEBUFF_CHANCE) {
        const s = ['atk', 'def', 'rec'][Math.floor(Math.random() * 3)];
        const nulled = act.some(({ f }) => f.k === 'nodebuff' && (!f.stats || !f.stats.length || f.stats.includes(s)));
        if (nulled) floatOnUnit(j, L2('IMMUNE', 'IMMUNE'), 'is-buff', s.toUpperCase() + '↓ ✕');
        else {
            a.debuffs = a.debuffs.filter(d => d.stat !== s);
            a.debuffs.push({ stat: s, v: ENEMY_DEBUFF, turns: 3 });
            floatOnUnit(j, s.toUpperCase() + '↓', 'is-debuff');
            snd('debuff');
        }
    }
    renderEffectsSoon();
}

async function enemyAttack(e) {
    if (e.dead || e.ko || e.busy) return;
    if (e.ails.paralysis) { floatOnEnemy(e, ailName('paralysis'), 'is-ail'); return; }
    let ti = pickUnit();
    if (ti < 0) return;
    e.busy = true;
    const atk = await Promise.race([ensureAtk(e), waitReal(3000).then(() => null)]);
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const move = unitMoveType(e.u);
    const spot = attackSpot(e, ti, actors[ti], -1);       // arriva davanti all'unità attaccata
    const away = `translate(${((spot.x - e.spot.x) * W).toFixed(1)}px, ${((spot.y - e.spot.y) * H).toFixed(1)}px)`;
    const still = 'translate(0px, 0px)';
    e.wrap.classList.add('is-busy');
    layoutScene();
    await goToSpot(e, move, still, away);
    let dur = UNKNOWN_ATK_TIME / speed;            // dur = secondi veri dell'animazione d'attacco
    if (atk && !e.removed) {
        e.wrap.classList.add('is-attacking');
        dur = await playMedia(atk);
    }
    const info = burstInfo(e.u, 'atk');
    const run = startFx(fxMove(e.u, 'atk', e.el), { who: e, foe: true, target: () => actors[ti], all: false, segs: [{ hits: info.hits }] });
    for (let k = 0; k < info.hits; k++) {
        const hit = () => { if (!e.dead && !e.ko) ti = enemyHit(e, ti, info.hits); };
        if (run && k < run.hitFrames.length) { later(hit, run.left(run.hitFrames[k])); continue; }
        const f = info.hits === 1 ? HIT_START : HIT_START + (HIT_END - HIT_START) * k / (info.hits - 1);
        battleTimeout(hit, f * dur * 1000);
    }
    battleTimeout(() => { if (!e.dead && !e.ko) enemyStatusAttack(e, ti); }, HIT_END * dur * 1000 + 50);
    await waitReal(dur * 1000);
    e.wrap.classList.remove('is-attacking');
    endAtkHold(e);
    if (atk && atk.video) atk.el.pause();
    if (move === 1) await animateTo(e.wrap, { transform: away }, { transform: still }, MOVE_BACK, 'ease-in-out');
    else if (move === 2) {
        await animateTo(e.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE);
        e.wrap.style.transform = still;
        await animateTo(e.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
    }
    e.busy = false;
    e.wrap.classList.remove('is-busy');
    layoutScene();
}

async function enemyTurn() {
    phase = 'enemy';
    $('bfScreen').classList.add('is-enemy-turn');
    // veleno e "DoT" sui nemici
    enemies.forEach(e => {
        if (e.dead || e.ko) return;
        let d = 0;
        if (e.ails.poison && !(e.md && e.md.pas && e.md.pas.nopois)) d += e.maxHp * ENEMY_POISON_PCT / 100;
        if (e.dot) d += e.maxHp * DOT_PCT / 100;
        d += synDot(e);
        if (!d) return;
        d = Math.max(1, Math.round(d));
        // appena salvato dalla resistenza al KO: i danni a ogni turno non lo finiscono prima che agisca
        e.hp = Math.max(e.ms && e.ms.savedAt === MS.bturn ? 1 : 0, e.hp - d);
        showDamage(e, d, 'poison', false);
        snd('poison');
        if (e.hp <= 0) defeatEnemy(e);
    });
    updateTargetInfo();
    if (MS.on) await msEnemyTurn();
    else {
        const list = enemies.filter(e => !e.dead && !e.ko);
        const runs = list.map((e, k) => wait(k * ENEMY_TURN_GAP).then(() => enemyAttack(e)));
        await Promise.all(runs);
    }
    phase = 'player';
    $('bfScreen').classList.remove('is-enemy-turn');
}

/* ---------- fine del turno della squadra: attacchi in più e effetti "quando ..." ---------- */
async function endOfPlayerTurn() {
    let any = false;
    actors.forEach((a, i) => {
        if (!a || a.dead) return;
        const act = activeFx(i);
        act.forEach(({ f }) => {
            if (f.k !== 'endatk') return;
            const t = pickTarget(true);
            if (!t) return;
            any = true;
            const st = unitFinal(i, act).final;
            const el = bestElement([elementKey(a.u)].concat(addedEls(act)), t.el);
            let d = Math.max(1, st.atk * f.v / 100 - t.def * enemyStat(t, 'def') / 3) * el.m;
            d = Math.max(1, Math.round(d * (1 + (Math.random() * 2 - 1) * DMG.variance)));
            t.hp = Math.max(0, t.hp - d);
            showDamage(t, d, el.tag, false);
            enemyHitFlash(t);
            if (t.hp <= 0) defeatEnemy(t);
        });
        fireTriggers(i, (c, x) => (c.sparks && turnSparks >= c.sparks) || (c.dmgDealt && x.turnDealt >= c.dmgDealt));
    });
    if (any) { updateTargetInfo(); await wait(500); }
    // cure "a ogni turno": alla fine del turno della squadra, appena tutte le unità hanno attaccato
    // (prima che attacchino i nemici, non dopo)
    let healed = false;
    actors.forEach((a, j) => {
        if (!a || a.dead) return;
        const act = activeFx(j);
        const rec = unitFinal(j, act).final.rec;
        act.forEach(({ f }) => {
            if (f.k === 'regen') { healUnit(j, f.full ? a.maxHp : f.pctv ? a.maxHp * f.pctv / 100 : rec * f.v * (0.95 + Math.random() * 0.1)); healed = true; }
            else if (f.k === 'hpturn' && (f.full || f.flat)) { healUnit(j, f.full ? a.maxHp : sphRand(f.flat) + rec * f.rec / 100); healed = true; }
            else if (f.k === 'hpturn') { healUnit(j, f.pctv ? a.maxHp * f.pctv / 100 : rec * f.v * (0.95 + Math.random() * 0.1)); healed = true; }
        });
    });
    if (healed) await wait(450);
    dbbTurnEnd();
}

// inizio di un nuovo turno: i turni degli effetti scendono, veleno e barre "a ogni turno" (le cure sono a fine turno della squadra)
function newTurn() {
    acted.clear();
    turn += 1;
    if (MS.on) {
        // battaglia appena cominciata: è il suo primo turno
        if (MS.fresh) { MS.fresh = false; MS.bturn = 1; } else MS.bturn += 1;
        MS.turns += 1;
        msTeamTurn();
    }
    turnSparks = 0;
    $('turnNum').textContent = String(turn);
    actors.forEach((a, j) => {
        if (!a) return;
        a.buffs.forEach(b => { b.turns -= 1; });
        a.buffs = a.buffs.filter(b => b.turns > 0);
        if (a.wrap.classList.contains('is-stealth')) showStealth();
        Object.keys(a.ails).forEach(k => { a.ails[k] -= 1; if (a.ails[k] <= 0) delete a.ails[k]; });
        a.debuffs.forEach(d => { d.turns -= 1; });
        a.debuffs = a.debuffs.filter(d => d.turns > 0);
        if (a.shield) { a.shield.turns = (a.shield.turns || SHIELD_TURNS) - 1; if (a.shield.turns <= 0) a.shield = null; }
        updateCardHp(j);
        Object.keys(a.trig).forEach(k => { a.trig[k] -= 1; if (a.trig[k] <= 0) delete a.trig[k]; });
        a.stack += 1;
        a.guarding = false;
        a.turnDmg = 0;
        a.turnDealt = 0;
        a.sphT = {};
        a.extraAct = a.extraDone = false;
        if (a.dead) return;
        refreshMaxHp(j);
        const act = activeFx(j);
        if (a.ails.poison) hurtUnit(j, Math.max(1, Math.round(a.maxHp * POISON_PCT / 100 * Math.max(0, 1 - fxSum(act, 'dotred') / 100))), { poison: true, small: ailName('poison'), noSave: true });
        if (a.dead) return;
        // (le cure "a ogni turno" sono in endOfPlayerTurn: subito dopo gli attacchi della squadra)
        act.forEach(({ f }) => {
            if (f.k === 'bbturn') fillGauge(j, f.v);
            else if (f.k === 'odturn') addOd(f.v);
        });
        updateCardGauge(j);
    });
    enemies.forEach(e => {
        e.debuffs.forEach(d => { d.turns -= 1; });
        e.debuffs = e.debuffs.filter(d => d.turns > 0);
        Object.keys(e.ails).forEach(k => { e.ails[k] -= 1; if (e.ails[k] <= 0) delete e.ails[k]; });
        Object.keys(e.vuln).forEach(k => { e.vuln[k].turns -= 1; if (e.vuln[k].turns <= 0) delete e.vuln[k]; });
        if (e.dot) { e.dot.turns -= 1; if (e.dot.turns <= 0) e.dot = null; }
    });
    dbbNewTurn();
    updateOd();
    team.slots.forEach((s, i) => setCardState(i));
    renderEffectsSoon();
    if (autoOn) later(() => attackAll(true), 300);
}

/* ---------- pannello a destra: abilità ed effetti, con quello che è attivo adesso ---------- */
const fxOpen = new Set();
const isBurstKind = k => k === 'bb' || k === 'sbb' || k === 'ubb';

function chipHtml(f, kind, owner) {
    let state = isBurstKind(kind) ? 'burst' : 'on';
    let why = '';
    if (FX_SHOW_ONLY.includes(f.k)) { state = 'info'; why = L2('non c\'è in questa demo', 'not in this demo'); }
    if (f.cond) {
        const cl = condLabel(f.cond, f);
        if (!staticCondOk(f.cond, owner)) {
            state = 'off';
            why = cl + (f.cond.sphere && !sphereOn(f.cond, owner) ? L2(' — sfera non equipaggiata', ' — sphere not equipped') : '');
        } else {
            why = cl;
            if (!isBurstKind(kind) && state === 'on') {
                const holders = kind === 'ls' ? actors.map((x, j) => (x ? j : -1)).filter(j => j >= 0 && fitsUnit(f, j)) : [owner];
                if (!holders.some(j => condOk(f, j, undefined, false, owner))) state = 'wait';
            }
        }
    }
    const dur = isBurstKind(kind) && f.dur && f.k !== 'debuff' && f.k !== 'inflict' ? L2(` · ${f.dur} ${f.dur === 1 ? 'turno' : 'turni'}`, ` · ${f.dur} ${f.dur === 1 ? 'turn' : 'turns'}`) : '';
    return `<span class="fx-chip is-${state}">${esc(fxLabel(f))}${esc(dur)}${why ? ` <i>(${esc(why)})</i>` : ''}</span>`;
}

function skillBlock(u, kind, title, owner) {
    if (u.su) return ST ? suBlock(kind, title, owner) : '';
    const clauses = skillFx(u, kind);
    if (!clauses.length) return '';
    const d = skillDesc(u, kind);
    const it = fxIt();
    const rows = clauses.map(c => {
        const chips = c.fx.map(f => chipHtml(f, kind, owner)).join('') || `<span class="fx-chip is-info">${esc(L2('solo scritto', 'text only'))}</span>`;
        return `<li><span class="fx-chips ${it ? 'notranslate' : ''}">${chips}</span><span class="fx-src">${esc(c.text)}</span></li>`;
    }).join('');
    return `<div class="fx-skill"><div class="fx-skill-h"><b class="notranslate">${esc(title)}</b> <span class="notranslate">${esc(skillName(u, kind))}</span></div>` +
        (d.localized && lang() !== 'en' ? `<p class="fx-desc notranslate">${esc(d.text)}</p>` : '') +
        `<ul class="fx-list">${rows}</ul></div>`;
}

function liveChips(j) {
    const a = actors[j];
    if (!a) return '';
    if (a.dead) return `<span class="fx-chip is-off">KO</span>`;
    const out = [];
    a.buffs.forEach(b => out.push(`<span class="fx-chip is-burst">${esc(fxLabel(b.f))} · ${esc(b.turns >= 900 ? '∞' : L2(b.turns + (b.turns === 1 ? ' turno' : ' turni'), b.turns + (b.turns === 1 ? ' turn' : ' turns')))}</span>`));
    if (a.shield) out.push(`<span class="fx-chip is-burst">${esc(L2('Scudo', 'Barrier'))} ${fmt(a.shield.hp)}/${fmt(a.shield.max)}</span>`);
    Object.keys(a.trig || {}).forEach(() => {});
    Object.keys(a.ails).forEach(k => out.push(`<span class="fx-chip is-ail">${esc(ailName(k))}</span>`));
    a.debuffs.forEach(d => out.push(`<span class="fx-chip is-ail">${d.stat.toUpperCase()} −${d.v}%</span>`));
    return out.join('');
}

const STAT_ORDER = ['hp', 'atk', 'def', 'rec'];
function statLine(j) {
    const r = unitFinal(j);
    return STAT_ORDER.map(s => {
        const diff = r.final[s] - r.base[s];
        const p = r.base[s] ? Math.round(diff / r.base[s] * 100) : 0;
        return `<span>${s.toUpperCase()} <b class="${diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : ''}">${fmt(r.final[s])}</b>${diff ? `<em class="${diff > 0 ? 'is-up' : 'is-down'}">${p > 0 ? '+' : ''}${p}%</em>` : ''}</span>`;
    }).join('');
}

function renderEffects() {
    const box = $('teamEffects');
    if (!box) return;
    box.querySelectorAll('details[data-key]').forEach(d => { if (d.open) fxOpen.add(d.dataset.key); else fxOpen.delete(d.dataset.key); });
    const list = teamUnits();
    // statistiche dal vivo anche nei riquadri di "Gestisci squadra"
    updateSquadStats();
    if (!list.length) { box.innerHTML = ''; return; }
    let html = `<h2 class="notranslate">${esc(tx(TT.fxTitle))}</h2><p class="fx-intro ${txClass(TT.fxIntro)}">${esc(tx(TT.fxIntro))}</p>`;
    html += `<div class="fx-legend ${fxIt() ? 'notranslate' : ''}"><span class="fx-chip is-on">${esc(L2('attivo', 'active'))}</span><span class="fx-chip is-wait">${esc(L2('aspetta la condizione', 'waiting for condition'))}</span><span class="fx-chip is-burst">${esc(L2('con la BB', 'with the BB'))}</span><span class="fx-chip is-off">${esc(L2('condizione impossibile qui', 'condition not possible here'))}</span><span class="fx-chip is-info">${esc(L2('solo scritto', 'text only'))}</span></div>`;
    const lsBlock = (k, title) => {
        if (k < 0 || !team.slots[k]) return '';
        const u = unitById.get(team.slots[k].id);
        if (!u || !skillFx(u, 'ls').length) return '';
        const key = 'ls' + k;
        return `<details class="fx-unit is-ls" data-key="${key}"${fxOpen.has(key) || !fxOpen.size ? ' open' : ''}><summary><img class="fx-thumb" src="${esc(u.image || '')}" alt="" loading="lazy"><span class="fx-name"><b class="notranslate">${esc(title)}</b> <span class="notranslate">${esc(unitName(u))}</span></span></summary>${skillBlock(u, 'ls', tx(TT.fxLs), k)}</details>`;
    };
    html += lsBlock(team.leader, tx(TT.leader));
    html += lsBlock(team.friend, tx(TT.friend));
    list.forEach(({ j, u }) => {
        const key = 'u' + j;
        const r = unitFinal(j);
        const rows = STAT_ORDER.map(s => {
            const diff = r.final[s] - r.base[s];
            return `<tr><th>${s.toUpperCase()}</th><td>${fmt(r.base[s])}</td><td class="${diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : ''}">${fmt(r.final[s])}</td><td class="${diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : ''}">${diff ? (diff > 0 ? '+' : '') + fmt(diff) : ''}</td></tr>`;
        }).join('');
        html += `<details class="fx-unit" data-key="${key}"${fxOpen.has(key) ? ' open' : ''}><summary><img class="fx-thumb" src="${esc(u.image || '')}" alt="" loading="lazy"><span class="fx-name notranslate">${esc(unitName(u))}</span><span class="fx-live ${fxIt() ? 'notranslate' : ''}">${liveChips(j)}</span></summary>
            <table class="fx-stats notranslate"><thead><tr><th></th><th>${esc(L2('base', 'base'))}</th><th>${esc(L2('adesso', 'now'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table>
            ${skillBlock(u, 'extra', 'Extra skill', j)}${sphBlock(j)}${spBlock(j)}${skillBlock(u, 'bb', 'BB', j)}${skillBlock(u, 'sbb', 'SBB', j)}${skillBlock(u, 'ubb', 'UBB', j)}</details>`;
    });
    box.innerHTML = html;
}

/* ==========================================================================
   DIFESA (GUARD), come nel gioco:
   - tenendo premuto un riquadro compaiono in alto BB / SBB / UBB dell'unità e sul riquadro la guida
     della difesa (animazione GuardSlideMotion: cerchio, scritta GUARD e mano che scorre verso il basso)
   - trascinando il riquadro verso il BASSO l'unità si mette in difesa: per questo turno prende metà danni
     e sopra di lei compare la scritta GUARD (animazioni Guard + GuardAdd)
   Le animazioni sono i file .sam della cartella img/Battle img/Guard.
   ========================================================================== */
const GUARD_CUT = 50;              // in difesa i danni presi si dimezzano
const LONG_PRESS = 380;            // millisecondi tenendo premuto per vedere le BB e la guida della difesa
const SAM_STAGE = 320;             // centro della scena dei file .sam (640x640)
const GUIDE_SCALE = 0.85;          // grandezza della guida sul riquadro (come nel video del gioco)
// guida mostrata tenendo premuto il riquadro: come nel gioco il cerchio della guida sta SEMPRE al centro del riquadro,
// dovunque si prema (anchor = centro del cerchio nella scena .sam)
const GUIDES = {
    guard: { path: 'Guard/GuardSlideMotion', anchor: [319, 320] },                 // solo difesa (barra BB non piena)
    bb: { path: 'BB/BraveBurstSlideMotion', anchor: [285, 463] },                  // su = BB, giù = difesa
    sbb: { path: 'SBB/SuperBraveBurstSlideMotion', anchor: [285, 463] },           // su = BB, su a destra = SBB, giù = difesa
    ubb: { path: 'UBB/UltimateBraveBurstSlideMotion', anchor: [285, 463] }         // su = UBB, giù = difesa
};

const samCache = new Map();
const samReady = new Map();      // animazioni .sam già caricate (per sapere subito quanto durano)
// path = cartella dentro img/Battle img, per esempio 'Guard/GuardSlideMotion' o 'BB/BraveBurstCutin'
function loadSam(path) {
    if (!samCache.has(path)) {
        const folder = path.split('/').pop();
        // path dentro img/Battle img, oppure un percorso completo che comincia con ../ (es. le animazioni delle UBB)
        const base = (path.startsWith('../') ? path : BATTLE_IMG_DIR + path) + '/';
        const isAdd = /add$/i.test(folder);
        samCache.set(path, fetch(base + folder + '.sam')
            .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then(buffer => {
                const anim = parseDungeonSam(buffer);
                return Promise.all(anim.images.map(im => new Promise(resolve => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = () => resolve(null);
                    img.src = base + im.name;
                }))).then(pics => {
                    anim.pics = pics;
                    anim.add = isAdd;          // le cartelle "Add" sono luci: si sommano a quello che c'è sotto
                    samReady.set(path, anim);
                    return anim;
                });
            })
            .catch(() => null));
    }
    return samCache.get(path);
}

const samPlays = [];
let samRaf = 0;
// fa partire un'animazione .sam centrata nel punto (x, y) della schermata di battaglia
function playSam(folders, x, y, opts) {
    const anchor = (opts && opts.anchor) || [SAM_STAGE, SAM_STAGE];   // punto della scena .sam che va in (x, y)
    const play = { anims: [], x, y, ax: anchor[0], ay: anchor[1], t0: 0, loop: !!(opts && opts.loop), scale: (opts && opts.scale) || 1, fps: (opts && opts.fps) || 0, stopped: false,
        real: !!(opts && opts.loop),                  // le guide (in loop) vanno sempre a velocità normale; il resto segue la velocità della battaglia
        under: (opts && opts.under) || null, over: (opts && opts.over) || null,   // disegni in più (in pixel della scena .sam) sotto e sopra l'animazione
        ui: !!(opts && opts.ui),                      // lama delle illustrazioni: orologio delle illustrazioni
        custom: (opts && opts.custom) || null };                                     // disegno speciale al posto dell'animazione (guida OVER DRIVE)
    play.stop = () => { play.stopped = true; };
    Promise.all(folders.map(loadSam)).then(list => {
        if (play.stopped) return;
        play.anims = list.filter(Boolean);
        // in loop (guide tenendo premuto): il giro finisce prima della dissolvenza finale, così la guida non sparisce mai
        const main = play.anims.find(an => !an.add);
        if (play.loop && main) play.loopEnd = samLoopEnd(main);
        if (!play.anims.length) return;
        play.t0 = (opts && opts.start) || (play.real ? performance.now() : (play.ui ? uiNow() : gameNow()));
        samPlays.push(play);
        if (!samRaf) samRaf = requestAnimationFrame(drawSamPlays);
    });
    return play;
}

// end = dove ricomincia il giro (per le guide: prima che svaniscano, così restano sempre visibili)
function samFrame(anim, t, loop, end) {
    const n = Math.min(anim.frames.length, end || anim.frames.length);
    let pos = Math.max(0, t * anim.fps);
    if (pos >= n) {
        if (!loop) return null;
        const start = anim.loopFrame < n - 1 ? anim.loopFrame : 0;
        const loopLen = Math.max(1, n - start);
        pos = start + (pos - n) % loopLen;
    }
    const f = Math.min(n - 1, Math.floor(pos));
    return { f, frac: f >= n - 1 ? 0 : pos - f };
}

// ultimo fotogramma prima che l'animazione svanisca del tutto (alla fine dei file delle guide)
function samLoopEnd(anim) {
    if (anim.loopEnd) return anim.loopEnd;
    const sums = anim.frames.map(fr => fr.reduce((sum, o) => sum + o[8], 0));
    let e = sums.length - 1;
    while (e > 0 && sums[e] <= 0.004) e--;                       // fotogrammi vuoti in fondo
    let k = e;
    while (k > 0 && sums[k - 1] > sums[k] + 0.004) k--;           // dissolvenza finale
    anim.loopEnd = k + 1 > anim.loopFrame + 2 ? k + 1 : anim.frames.length;
    return anim.loopEnd;
}

function drawSamPlays(now) {
    samRaf = 0;
    const gNow = gameNow(), uNow = uiNow();
    const screen = $('bfScreen');
    const cvUi = screen.querySelector('.ui-fx'), cvUiAdd = screen.querySelector('.ui-fx-add');
    if (!cvUi || !cvUiAdd) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = screen.clientWidth, H = screen.clientHeight;
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    [cvUi, cvUiAdd].forEach(c => { if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } });
    const pair = [cvUi.getContext('2d'), cvUiAdd.getContext('2d')], [ctx, ctxAdd] = pair;
    pair.forEach(c => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, cw, ch); });
    const g = parseFloat(getComputedStyle(screen).getPropertyValue('--g')) || 1;
    for (let p = samPlays.length - 1; p >= 0; p--) {
        const play = samPlays[p];
        const t = ((play.real ? now : (play.ui ? uNow : gNow)) - play.t0) / 1000;
        let alive = false;
        const stage = () => {        // pixel della scena .sam -> pixel della tela
            const k = g * play.scale * dpr;
            ctx.setTransform(k, 0, 0, k, (play.x - play.ax * g * play.scale) * dpr, (play.y - play.ay * g * play.scale) * dpr);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
        };
        if (play.under && !play.stopped) { stage(); play.under(ctx, t); }
        if (play.custom) {
            alive = !play.stopped && play.custom(play, ctx, ctxAdd, t, g * play.scale * dpr, (play.x - play.ax * g * play.scale) * dpr, (play.y - play.ay * g * play.scale) * dpr);
        } else play.anims.forEach(anim => {
            if (play.stopped) return;
            const pos = samFrame(anim, play.fps ? t * play.fps / anim.fps : t, play.loop, play.loopEnd);   // fps: velocità scelta (il gioco va a 30)
            if (!pos) return;
            alive = true;
            const cur = anim.frames[pos.f];
            let next = null;
            if (pos.frac > 0) { next = new Map(); anim.frames[pos.f + 1].forEach(o => next.set(o[0], o)); }
            const c = anim.add ? ctxAdd : ctx;
            const k = g * play.scale * dpr / DUNGEON_TWIPS;
            const ox = (play.x - play.ax * g * play.scale) * dpr, oy = (play.y - play.ay * g * play.scale) * dpr;
            cur.forEach(o => {
                const im = o[1];
                const pic = anim.pics[im];
                if (!pic) return;
                let [, , a, b, cc, d, x, y, alpha] = o;
                const n2 = next && next.get(o[0]);
                if (n2 && n2[1] === im) {
                    const q = pos.frac, r = 1 - pos.frac;
                    a = a * r + n2[2] * q; b = b * r + n2[3] * q; cc = cc * r + n2[4] * q; d = d * r + n2[5] * q;
                    x = x * r + n2[6] * q; y = y * r + n2[7] * q; alpha = alpha * r + n2[8] * q;
                }
                if (alpha <= 0.004) return;
                const info = anim.images[im];
                c.globalCompositeOperation = anim.add ? 'lighter' : 'source-over';
                c.globalAlpha = Math.min(1, alpha);
                c.setTransform(k, 0, 0, k, ox, oy);
                c.transform(a, b, cc, d, x, y);
                c.transform(info.a, info.b, info.c, info.d, info.tx, info.ty);
                c.drawImage(pic, 0, 0);
            });
        });
        if (play.over && alive) { stage(); play.over(ctx, t); }
        if (!alive) samPlays.splice(p, 1);
    }
    if (samPlays.length) samRaf = requestAnimationFrame(drawSamPlays);
    else pair.forEach(c => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); });
}

/* ---------- tenere premuto: BB / SBB / UBB in alto e guida della difesa sul riquadro ---------- */
let holdPlay = null;
function showHold(i, clientX, clientY) {
    const a = actors[i];
    if (cardLocked(i)) { hideHold(); return; }
    const u = a ? a.u : (team.slots[i] && unitById.get(team.slots[i].id));
    if (!u) return;
    const box = $('skillInfo');
    const bond = bondSkillsHtml(i);          // in Over Drive: BB e SBB del compagno di legame
    const kinds = [['bb', 'BRAVE BURST'], ['sbb', 'SUPER BRAVE BURST'], ['ubb', 'ULTIMATE BRAVE BURST']]
        .filter(([k]) => realDesc(skillDesc(u, k).en) || realDesc(skillDesc(u, k).text));
    box.innerHTML = kinds.map(([k], n) => {
        const d = skillDesc(u, k);
        return `<div class="si-box is-${k}" style="--n:${n}"><span class="si-label spr"></span>
            <div class="si-head"><span class="si-name notranslate">${esc(skillName(u, k))}</span><span class="si-lv notranslate">Lv.10</span></div>
            <p class="si-desc ${d.localized ? 'notranslate' : ''}">${esc(d.text)}</p></div>`;
    }).join('');
    if (bond) box.innerHTML = bond;
    box.hidden = !kinds.length;
    if (holdPlay) holdPlay.stop();
    holdPlay = null;
    if (a && !a.dead && !acted.has(i) && phase === 'player') {
        // centro del riquadro (non il punto in cui si preme)
        const r = $('bfScreen').getBoundingClientRect();
        const card = cardOf(i);
        const cr = card ? card.getBoundingClientRect() : null;
        const x = cr ? cr.left + cr.width / 2 - r.left : clientX - r.left;
        const y = cr ? cr.top + cr.height / 2 - r.top : clientY - r.top;
        if (canOverDrive(a)) {
            // barra OVERDRIVE piena: guida a 4 strade (BRAVE BURST, OVER DRIVE, SUPER BRAVE BURST, GUARD)
            loadOdGuide();
            holdPlay = playSam([GUIDES.sbb.path, GUIDES.sbb.path + 'Add'], x, y, { loop: true, scale: GUIDE_SCALE, anchor: GUIDES.sbb.anchor, custom: drawOdGuide });
        } else {
            const gd = bondGuide(i) || GUIDES[readyKind(a) || 'guard'];
            holdPlay = playSam([gd.path, gd.path + 'Add'], x, y, { loop: true, scale: GUIDE_SCALE, anchor: gd.anchor });
        }
    }
}
function hideHold() {
    $('skillInfo').hidden = true;
    if (holdPlay) holdPlay.stop();
    holdPlay = null;
}

/* ---------- trascinare verso il basso: difesa ---------- */
function guardUnit(i) {
    const a = actors[i];
    if (!a || a.busy || a.dead || acted.has(i) || phase !== 'player') return;
    acted.add(i);
    a.guarding = true;
    snd('guard');
    setCardState(i);
    const b = unitBody(i);
    const g = parseFloat(getComputedStyle($('bfScreen')).getPropertyValue('--g')) || 1;
    // la scritta GUARD resta dentro lo schermo anche per le unità vicino al bordo
    fieldText(['Guard/Guard', 'Guard/GuardAdd'], Math.max(95 * g, Math.min(545 * g, b.x)), b.y, 1);
    // effetti "quando si difende" (abilità leader, extra skill e BB attive): barra BB e cure
    fireTriggers(i, c => c.onGuard && Math.random() * 100 < c.onGuard);
    activeFx(i).forEach(({ f }) => {
        if (!f.cond || !f.cond.guard) return;
        if (f.k === 'bc' || f.k === 'bbturn') fillGauge(i, f.v);
        else if (f.k === 'heal' || f.k === 'regen' || f.k === 'hpturn') {
            const rec = unitFinal(i).final.rec;
            healUnit(i, f.full ? a.maxHp : f.pctv ? a.maxHp * f.pctv / 100 : rec * f.v);
        }
    });
    renderEffectsSoon();
    checkTurnEnd();
}


/* ==========================================================================
   SCENA DELLA BB / SBB / UBB (come nel gioco, misurata sui video):
   il campo si scurisce, passano strisce bianche, dal lato destro entra l'immagine grande
   dell'unità (molto ingrandita) che scorre piano verso sinistra e poi esce di corsa a sinistra;
   in basso la lama (file .sam: grigia per la BB, dorata per la SBB, rossa per la UBB) con il nome.
   Le scene di più unità vengono una dopo l'altra. Dopo la UBB: raggi rossi e bianchi sul campo.
   ========================================================================== */
const CUTIN_FPS = 30;                 // il gioco va a 30 fotogrammi al secondo
const CUTIN_BLADE_FPS = 26;           // la lama: resta piena finché l'illustrazione comincia a uscire (misurato sui video)
const CUTIN_END = 42;                 // fotogramma in cui il campo torna normale (1,4 secondi)
const CUTIN_STAGE = 0.6;              // grandezza della lama (file .sam)
const CUTIN_WEDGE_UP = 67;            // centro della lama: pixel del gioco sopra i riquadri
// immagine grande: ogni unità ha la sua inquadratura nei dati del gioco (vedi CUTIN_RECT_TOP qui sotto).
// Per le poche che nei dati non ci sono (collaborazioni ed Europa): il VISO va sempre nello stesso punto e con la stessa
// grandezza. Il viso si trova cercando nell'illustrazione l'immagine del riquadro (Battle Img), che è proprio il viso.
const CUTIN_FACE_SIZE = 235;          // lato del viso (pixel del gioco)
const CUTIN_FACE_UP = 300;            // centro del viso: pixel sopra i riquadri
const CUTIN_FACE_X = 490;             // centro del viso quando l'illustrazione è arrivata
// senza immagine del riquadro: illustrazione centrata, con le misure medie del gioco
const CUTIN_ART_SCALE = 1.15;
const CUTIN_ART_UP = 290;
const CUTIN_ART_X = 476;
// INQUADRATURA DEL GIOCO: data/unit-cutin.json = per ogni unità [x, y, larghezza, altezza] dell'illustrazione sulla scena
// (dati originali; misurata sui video: y = 0 è 472 pixel sopra i riquadri)
const CUTIN_RECT_TOP = 472;
let cutRects = null;
const cutRectsReady = fetch('../data/unit-cutin.json').then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => { cutRects = d; });
function cutRect(u, img) {
    const r = u && u.su ? SU.data.cut[`${suCfg.g}${suCfg.w}`] : cutRects && u && cutRects[u.id];
    if (!r) return null;
    // se l'immagine del sito è un'altra (proporzioni diverse) si usa il viso
    if (img && img.naturalWidth && Math.abs((r[2] / r[3]) / (img.naturalWidth / img.naturalHeight) - 1) > 0.06) return null;
    return r;
}
// movimento dell'illustrazione, misurato fotogramma per fotogramma sui video del gioco (30 al secondo):
// entra veloce da destra, scorre piano verso sinistra, poi esce di corsa. [fotogramma, spostamento in pixel]
const CUTIN_PATH = [[0, 870], [1, 737], [3, 475], [5, 124], [6, 1], [35, -62], [36, -110], [37, -230], [38, -391], [39, -588], [40, -838], [41, -1128], [42, -1450]];
function cutinDx(f) {
    if (f <= 0) return 870 + 130 * -f;
    let k = 1;
    while (k < CUTIN_PATH.length - 1 && CUTIN_PATH[k][0] < f) k++;
    const [f0, d0] = CUTIN_PATH[k - 1], [f1, d1] = CUTIN_PATH[k];
    return d0 + (d1 - d0) * (Math.min(f, f1) - f0) / (f1 - f0);
}
const CUTIN_NAME_X = 15;              // il nome della BB parte da qui (pixel del gioco)
const CUTIN_VEIL = 0.55;              // quanto si scurisce il campo (mai nero: dietro all'illustrazione si vede la battaglia)
const CUTIN_TAIL = 330;               // dopo la scena le strisce restano ancora un attimo sul campo
const UBB_RAYS_MS = 650;              // UBB: raggi dopo la scena
const FULLART_DIR = '../img/Unit/Full Art/unit_ills_full_';
const CUTINS = {
    bb: 'BB/BraveBurstCutin',
    sbb: 'SBB/SuperBraveBurstCutin',
    ubb: 'UBB/UltimateBraveBurstCutin'
};

const fullartCache = new Map();
function fullartImage(u) {
    if (!fullartCache.has(u.id)) {
        const img = new Image();
        img.decoding = 'async';
        if (u.su) SU.artUrl(suCfg).then(src => { if (src) img.src = src; });
        else img.src = fullartSrc(u);
        fullartCache.set(u.id, img);
    }
    return fullartCache.get(u.id);
}
// si preparano prima le immagini grandi della squadra e le animazioni (così la scena non aspetta)
function preloadCutins() {
    team.slots.forEach(s => { const u = s && unitById.get(s.id); if (u) fullartImage(u); });
    // il viso si cerca solo per le unità senza l'inquadratura del gioco
    cutRectsReady.then(() => team.slots.forEach(s => { const u = s && unitById.get(s.id); if (u && !cutRect(u)) findFace(u); }));
    Object.values(CUTINS).forEach(p => { loadSam(p); loadSam(p + 'Add'); });
    Object.values(GUIDES).forEach(gd => { loadSam(gd.path); loadSam(gd.path + 'Add'); });
}

let cutinChain = Promise.resolve();
// la scena di una unità (aspetta che finisca quella di prima); finisce quando il campo torna normale
function playCutin(i, kind, via) {
    const run = () => cutinNow(i, kind, via);
    const p = cutinChain.then(run, run);
    cutinChain = p.catch(() => {});
    return p;
}

const cutin = { run: null, tailUntil: 0, streaks: [], rays: null, raf: 0, last: 0 };
const imgReady = img => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));

async function cutinNow(i, kind, via) {
    const a = actors[i];
    if (!a) return;
    const u = via || a.u;
    const img = fullartImage(u);
    const path = CUTINS[kind] || CUTINS.bb;
    // si aspetta (poco) che immagine e lama siano pronte
    await Promise.race([Promise.all([imgReady(img), loadSam(path), loadSam(path + 'Add')]), waitUi(800)]);
    await Promise.race([cutRectsReady, waitUi(400)]);
    const face = cutRect(u, img) ? null : await Promise.race([findFace(u), waitUi(400).then(() => null)]);
    const screen = $('bfScreen');
    const g = parseFloat(getComputedStyle(screen).getPropertyValue('--g')) || 1;
    const cardsTop = $('teamCards').offsetTop / g || 465;
    const name = $('cutinName');
    name.textContent = skillName(u, kind) || (kind === 'ubb' ? 'ULTIMATE BRAVE BURST' : kind === 'sbb' ? 'SUPER BRAVE BURST' : 'BRAVE BURST');
    name.style.top = `${((cardsTop - CUTIN_WEDGE_UP) * g).toFixed(1)}px`;
    name.style.left = `${(CUTIN_NAME_X * g).toFixed(1)}px`;
    name.style.opacity = '0';
    name.hidden = false;
    const t0 = uiNow();
    snd('cutin');
    playSam([path, path + 'Add'], 320 * g, (cardsTop - CUTIN_WEDGE_UP) * g, { scale: CUTIN_STAGE, fps: CUTIN_BLADE_FPS, start: t0, ui: true });
    return new Promise(resolve => {
        cutin.run = { t0, img: img.naturalWidth ? img : null, art: img.naturalWidth ? cutinArtBox(img, face, cutRect(u, img)) : null, cardsTop, kind, resolve, noRays: kind === 'ubb' && !!fxMove(u, 'ubb') };
        freezeBattle(true);         // da qui la battaglia è ferma, dietro all'illustrazione
        $('bfScreen').parentElement.classList.add('is-cutin');      // nelle missioni si scurisce anche la barra in alto
        startCutinLoop();
    });
}

function startCutinLoop() {
    const box = $('cutin');
    box.hidden = false;
    if (!cutin.raf) cutin.raf = requestAnimationFrame(drawCutin);
}

// dove va l'immagine grande quando è arrivata: x = bordo sinistro, up = bordo alto (pixel sopra i riquadri), aw e ah = grandezza
function cutinArtBox(img, face, rect) {
    const W = img.naturalWidth, H = img.naturalHeight;
    if (rect) return { x: rect[0], up: CUTIN_RECT_TOP - rect[1], aw: rect[2], ah: rect[3] };
    const s = face ? Math.max(0.75, Math.min(2.2, CUTIN_FACE_SIZE / face.size)) : CUTIN_ART_SCALE;
    const cx = face ? face.x : 0.5, cy = face ? face.y : 0.42;
    return { x: (face ? CUTIN_FACE_X : CUTIN_ART_X) - cx * W * s, up: (face ? CUTIN_FACE_UP : CUTIN_ART_UP) + cy * H * s, aw: W * s, ah: H * s };
}

// dove sta il viso nell'illustrazione: si cerca l'immagine del riquadro (Battle Img) dentro l'illustrazione
// rimpicciolita (confronto delle forme in scala di grigi, a varie grandezze). Si fa una volta per unità.
const faceCache = new Map();
const FACE_W = 90;                     // larghezza dell'illustrazione rimpicciolita per la ricerca
function findFace(u) {
    if (faceCache.has(u.id)) return faceCache.get(u.id);
    const p = new Promise(resolve => {
        const art = fullartImage(u);
        const bat = new Image();
        bat.src = battleImgSrc(u);
        Promise.all([imgReady(art), imgReady(bat)]).then(() => {
            if (!art.naturalWidth || !bat.naturalWidth) { resolve(null); return; }
            // un po' più tardi, per non rallentare la pagina mentre si carica
            setTimeout(() => {
                try { resolve(matchFace(art, bat)); } catch (err) { resolve(null); }
            }, 30 + faceCache.size * 40);
        });
    });
    faceCache.set(u.id, p);
    return p;
}
function grayOf(img, w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgb(40,40,40)';
    c.fillRect(0, 0, w, h);
    c.drawImage(img, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    for (let k = 0, o = 0; k < g.length; k++, o += 4) g[k] = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
    return g;
}
function matchFace(art, bat) {
    const W = art.naturalWidth, H = art.naturalHeight;
    const w = FACE_W, h = Math.round(H * FACE_W / W);
    const A = grayOf(art, w, h);
    // somme per finestre veloci
    const S = new Float64Array((w + 1) * (h + 1)), S2 = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
        let r = 0, r2 = 0;
        for (let x = 0; x < w; x++) {
            const v = A[y * w + x];
            r += v;
            r2 += v * v;
            S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + r;
            S2[(y + 1) * (w + 1) + x + 1] = S2[y * (w + 1) + x + 1] + r2;
        }
    }
    let best = null;
    for (let sc = 1.4; sc <= 2.81; sc += 0.1) {
        const T = Math.round(bat.naturalWidth * sc * w / W);
        if (T < 8 || T >= Math.min(w, h)) continue;
        const t = grayOf(bat, T, T);
        let mean = 0;
        for (let k = 0; k < t.length; k++) mean += t[k];
        mean /= t.length;
        let tn = 0;
        for (let k = 0; k < t.length; k++) { t[k] -= mean; tn += t[k] * t[k]; }
        tn = Math.sqrt(tn);
        if (tn < 1e-3) continue;
        const n = T * T;
        for (let y = 0; y + T <= h; y++) {
            for (let x = 0; x + T <= w; x++) {
                const i1 = y * (w + 1) + x, i2 = (y + T) * (w + 1) + x;
                const sum = S[i2 + T] - S[i1 + T] - S[i2] + S[i1];
                const sq = S2[i2 + T] - S2[i1 + T] - S2[i2] + S2[i1];
                const vr = sq - sum * sum / n;
                if (vr <= 1e-3) continue;
                let acc = 0;
                for (let ty = 0; ty < T; ty++) {
                    const ro = (y + ty) * w + x, to = ty * T;
                    for (let tx = 0; tx < T; tx++) acc += A[ro + tx] * t[to + tx];
                }
                const v = acc / (Math.sqrt(vr) * tn);
                if (!best || v > best.v) best = { v, x, y, T };
            }
        }
    }
    if (!best || best.v < 0.6) return null;
    return { x: (best.x + best.T / 2) / w, y: (best.y + best.T / 2) / h, size: best.T * W / w };
}

function drawCutin() {
    cutin.raf = 0;
    const now = uiNow();            // orologio delle illustrazioni (più veloce alle velocità 2 e 3; non si ferma)
    const box = $('cutin');
    const cv = box.querySelector('canvas');
    const screen = $('bfScreen');
    const g = parseFloat(getComputedStyle(screen).getPropertyValue('--g')) || 1;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wc = cv.clientWidth, Hc = cv.clientHeight;
    const cw = Math.round(Wc * dpr), ch = Math.round(Hc * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const k = g * dpr;                      // pixel del gioco -> pixel della tela
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const W = 640, H = Hc / g;
    const dt = cutin.last ? Math.min(100, now - cutin.last) : 16;
    cutin.last = now;
    const run = cutin.run;
    let streakAlpha = 0;
    if (run) {
        const f = (now - run.t0) / (1000 / CUTIN_FPS);
        if (f >= CUTIN_END) {
            cutin.run = null;
            $('cutinName').hidden = true;
            cutin.tailUntil = now + (run.noRays ? 0 : CUTIN_TAIL);   // UBB del gioco: subito i suoi raggi
            if (run.kind === 'ubb' && !run.noRays) cutin.rays = { t0: now, list: makeUbbRays() };   // solo se mancano le animazioni UBB del gioco
            freezeBattle(false);    // l'illustrazione se n'è andata: la battaglia riparte da dov'era
            $('bfScreen').parentElement.classList.remove('is-cutin');
            run.resolve();
        } else {
            // campo scuro
            const veil = Math.min(1, (f + 1) / 2) * (f > CUTIN_END - 2 ? (CUTIN_END - f) / 2 : 1);
            ctx.fillStyle = `rgba(14, 16, 34, ${(CUTIN_VEIL * veil).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
            streakAlpha = 1;
            drawStreaks(ctx, dt, W, run.cardsTop, 1);
            // immagine grande dell'unità
            if (run.img && run.art && f < 41.5) {
                const art = run.art;
                ctx.drawImage(run.img, art.x + cutinDx(f), run.cardsTop - art.up, art.aw, art.ah);
            }
            // nome della BB: entra da sinistra, poi svanisce
            const name = $('cutinName');
            const slide = Math.max(0, Math.min(1, (f - 1) / 4));
            const fade = f < 36 ? 1 : Math.max(0, 1 - (f - 36) / 3);
            name.style.opacity = f < 1 ? '0' : fade.toFixed(3);
            name.style.transform = `translate(${((1 - slide) * -110).toFixed(1)}%, -50%)`;
        }
    }
    if (!cutin.run && now < cutin.tailUntil) {
        streakAlpha = Math.min(1, (cutin.tailUntil - now) / 120);
        drawStreaks(ctx, dt, W, H, streakAlpha);
    }
    if (cutin.rays) {
        const t = (now - cutin.rays.t0) / UBB_RAYS_MS;
        if (t >= 1) cutin.rays = null;
        else drawUbbRays(ctx, t, W, H);
    }
    if (cutin.run || now < cutin.tailUntil || cutin.rays) cutin.raf = requestAnimationFrame(drawCutin);
    else {
        cutin.streaks.length = 0;
        cutin.last = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cw, ch);
        box.hidden = true;
    }
}

// strisce bianche velocissime (nascono e spariscono di continuo, come nel gioco)
function drawStreaks(ctx, dt, W, H, alpha) {
    const list = cutin.streaks;
    // ne nascono sempre di nuove, fino a circa 22 sullo schermo
    let born = Math.max(1, Math.round(dt / 16 * 5));
    while (born-- > 0 && list.length < 22) {
        const len = 110 + Math.random() * 400;
        list.push({
            x: Math.random() * (W + len) - len * 0.3, y: 8 + Math.random() * (H - 24), len,
            th: 6 + Math.random() * 14, v: 2600 + Math.random() * 2600, life: 70 + Math.random() * 130, age: 0,
            a: 0.7 + Math.random() * 0.3
        });
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let n = list.length - 1; n >= 0; n--) {
        const s = list[n];
        s.age += dt;
        s.x -= s.v * dt / 1000;
        if (s.age > s.life || s.x + s.len < 0) { list.splice(n, 1); continue; }
        const life = Math.sin(Math.min(1, s.age / s.life) * Math.PI);
        const al = s.a * Math.min(1, life * 1.6) * alpha;
        const grad = ctx.createLinearGradient(s.x, 0, s.x + s.len, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.2, `rgba(255,255,255,${(al * 0.9).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(255,255,255,${al.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        // alone morbido e centro più chiaro
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(s.x + s.len / 2, s.y, s.len / 2, s.th, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.ellipse(s.x + s.len / 2, s.y, s.len / 2, s.th / 2, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

// UBB: raggi bianchi, arancioni e rossi che dai bordi corrono verso il centro del campo (come un'esplosione di velocità)
function makeUbbRays() {
    const cols = ['255,255,255', '255,255,255', '255,150,50', '255,80,40', '255,215,110'];
    return Array.from({ length: 200 }, () => ({
        an: Math.random() * Math.PI * 2, w: 0.012 + Math.random() * 0.045,
        r0: 0.08 + Math.random() * 0.3, c: cols[Math.floor(Math.random() * cols.length)], a: 0.75 + Math.random() * 0.25
    }));
}
function drawUbbRays(ctx, t, W, H) {
    const cx = W * 0.56, cy = H * 0.5, R = Math.hypot(W, H) * 0.75;
    const al = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // bagliore arancione e bianco ai bordi
    const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
    glow.addColorStop(0, 'rgba(255,140,50,0)');
    glow.addColorStop(0.5, `rgba(255,120,40,${(0.6 * al).toFixed(3)})`);
    glow.addColorStop(1, `rgba(255,240,215,${al.toFixed(3)})`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    cutin.rays.list.forEach(r => {
        const r0 = R * r.r0 * (1 - 0.35 * t);
        const x0 = cx + Math.cos(r.an) * r0, y0 = cy + Math.sin(r.an) * r0;
        const x1 = cx + Math.cos(r.an) * R, y1 = cy + Math.sin(r.an) * R;
        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, `rgba(${r.c},0)`);
        grad.addColorStop(0.35, `rgba(${r.c},${(r.a * al * 0.85).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r.c},${(r.a * al).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(cx + Math.cos(r.an - r.w) * R, cy + Math.sin(r.an - r.w) * R);
        ctx.lineTo(cx + Math.cos(r.an + r.w) * R, cy + Math.sin(r.an + r.w) * R);
        ctx.closePath();
        ctx.fill();
    });
    ctx.restore();
}


/* ==========================================================================
   OVER DRIVE (come nei video): la barra OVERDRIVE piena NON sostituisce la BB o la SBB.
   Tenendo premuto un'unità che ha la UBB, nella guida compare anche OVER DRIVE (a sinistra):
   trascinando a sinistra l'unità attiva l'Over Drive. La barra OVERDRIVE si svuota, il campo
   diventa nero e l'unità si illumina; poi il suo riquadro diventa rosso (ULTIMATE BRAVE BURST)
   con la barra vuota, che va ricaricata come una BB. Quando la barra rossa è piena:
   verso l'alto = UBB. Dopo la UBB l'unità torna normale (BB / SBB).
   ========================================================================== */
const OD_ANIM_MS = 2600;              // durata della scena dell'Over Drive (come nel video del gioco)
const OD_CIRCLE = [282, 455];         // centro del cerchio della guida (pixel della scena .sam)
const OD_ARM_TURN = -24;              // il braccio della SBB, specchiato e girato verso sinistra

function canOverDrive(a) {
    return !!a && od >= 100 && !a.dead && !a.ubbMode && phase === 'player' && hasUbb(a.u) && !(a.ails && a.ails.curse);
}

// guida a 4 strade con la barra OVERDRIVE piena (come nel video): l'immagine della guida è
// img/Battle img/UBB/UltimateBraveBustStructorpreuse/UltimateBraveBustStructor.png; la manina e le luci sono
// quelle della guida SBB (SuperBraveBurstSlideMotion + Add). La manina fa, uno dopo l'altro:
// SUPER BRAVE BURST (su a destra) -> BRAVE BURST (su) -> OVER DRIVE (a sinistra) -> GUARD (giù), e ricomincia.
const OD_GUIDE_IMG = 'UBB/UltimateBraveBustStructorpreuse/UltimateBraveBustStructor.png';
const OD_GUIDE_POS = { x: 36, y: 94, scale: 0.42 };     // immagine della guida nella scena .sam: il suo cerchio sta sul cerchio della guida SBB
const OD_GUIDE_CIRCLE = [285, 463];                     // centro del cerchio (scena .sam)
const OD_GUIDE_FPS = 24;
// pezzi della guida SBB usati per ogni gesto: [primo fotogramma, quanti fotogrammi]
const OD_GUIDE_DEMOS = [
    { from: 0, len: 41 },               // SUPER BRAVE BURST
    { from: 41, len: 41 },              // BRAVE BURST
    { from: 0, len: 41, od: true },     // OVER DRIVE: il gesto della SBB girato verso il braccio di sinistra
    { from: 82, len: 47 }               // GUARD
];
const OD_HAND_TIP = [-58, -60];         // punta del dito rispetto al centro della manina (pixel)
let odGuideImg = null;
function loadOdGuide() {
    if (!odGuideImg) {
        odGuideImg = new Image();
        odGuideImg.onload = () => { try { odLabels = cutOdLabels(odGuideImg); } catch (err) { odLabels = {}; } };
        odGuideImg.src = BATTLE_IMG_DIR + OD_GUIDE_IMG;
    }
    return odGuideImg;
}

// scritte della guida a 4 strade: quando la manina va su una scritta, la scritta si illumina e si ingrandisce un
// attimo (come nel gioco). BRAVE BURST, OVER DRIVE e SUPER BRAVE BURST si ritagliano dall'immagine della guida
// (riquadri in pixel dell'immagine); GUARD è l'immagine "luce" della guida SBB, messa sopra la scritta GUARD.
const OD_LABEL_BOXES = { bb: [220, 300, 770, 600], od: [50, 560, 500, 850], sbb: [690, 710, 1130, 1070] };
const OD_GUARD_LABEL = { x: 266.5, y: 546, scale: 1.12 };   // centro e grandezza della scritta GUARD nella scena .sam
let odLabels = null;
function cutOdLabels(img) {
    const out = {};
    Object.entries(OD_LABEL_BOXES).forEach(([k, [x0, y0, x1, y1]]) => {
        const w = x1 - x0, h = y1 - y0;
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const c = cv.getContext('2d');
        c.drawImage(img, -x0, -y0);
        const d = c.getImageData(0, 0, w, h), px = d.data, n = w * h;
        // bordo bianco della scritta (allargato di 2 pixel, così non ha buchi)
        const white = new Uint8Array(n);
        for (let i = 0, o = 0; i < n; i++, o += 4) white[i] = px[o + 3] > 200 && Math.min(px[o], px[o + 1], px[o + 2]) > 205 ? 1 : 0;
        const wall = new Uint8Array(n), tmp = new Uint8Array(n);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let v = 0;
            for (let k2 = -2; k2 <= 2 && !v; k2++) { const xx = x + k2; if (xx >= 0 && xx < w && white[y * w + xx]) v = 1; }
            tmp[y * w + x] = v;
        }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let v = 0;
            for (let k2 = -2; k2 <= 2 && !v; k2++) { const yy = y + k2; if (yy >= 0 && yy < h && tmp[yy * w + x]) v = 1; }
            wall[y * w + x] = v;
        }
        // tutto quello che si raggiunge dal bordo senza passare il contorno bianco è "fuori"
        const outside = new Uint8Array(n), stack = [];
        const push = i => { if (!wall[i] && !outside[i]) { outside[i] = 1; stack.push(i); } };
        for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
        for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
        while (stack.length) {
            const i = stack.pop(), x = i % w;
            if (x > 0) push(i - 1);
            if (x < w - 1) push(i + 1);
            if (i >= w) push(i - w);
            if (i < n - w) push(i + w);
        }
        // si tiene solo il pezzo più grande (la scritta), non i pezzetti delle altre scritte vicine
        const comp = new Int32Array(n);
        let best = 0, bestSize = 0, id = 0;
        for (let i = 0; i < n; i++) {
            if (outside[i] || comp[i]) continue;
            id++;
            let size = 0;
            stack.push(i);
            comp[i] = id;
            while (stack.length) {
                const j = stack.pop(), x = j % w;
                size++;
                const near = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j >= w ? j - w : -1, j < n - w ? j + w : -1];
                near.forEach(q => { if (q >= 0 && !outside[q] && !comp[q]) { comp[q] = id; stack.push(q); } });
            }
            if (size > bestSize) { bestSize = size; best = id; }
        }
        let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
        for (let i = 0, o = 0; i < n; i++, o += 4) {
            if (comp[i] !== best) { px[o + 3] = 0; continue; }
            const x = i % w, y = (i - x) / w;
            if (x < bx0) bx0 = x;
            if (x > bx1) bx1 = x;
            if (y < by0) by0 = y;
            if (y > by1) by1 = y;
        }
        if (!best) return;
        c.putImageData(d, 0, 0);
        const lw = bx1 - bx0 + 1, lh = by1 - by0 + 1;
        const lab = document.createElement('canvas');
        lab.width = lw;
        lab.height = lh;
        lab.getContext('2d').drawImage(cv, -bx0, -by0);
        // centro e grandezza nella scena .sam
        const S = OD_GUIDE_POS.scale;
        out[k] = { cv: lab, x: OD_GUIDE_POS.x + (x0 + bx0 + lw / 2) * S, y: OD_GUIDE_POS.y + (y0 + by0 + lh / 2) * S, w: lw * S, h: lh * S };
    });
    return out;
}
// gesto della SBB (su a destra) -> verso il braccio OVER DRIVE (a sinistra): specchiato e girato intorno al cerchio
const OD_TURN = (() => {
    const sbb = Math.atan2(-107, -169);          // direzione del gesto SBB, specchiato
    const od = Math.atan2(6, -242);               // direzione del braccio OVER DRIVE nell'immagine
    return od - sbb;
})();
function odGuidePoint(x, y) {
    const [cx, cy] = OD_GUIDE_CIRCLE;
    const mx = cx - (x - cx), my = y - cy;        // specchio
    const c = Math.cos(OD_TURN), s = Math.sin(OD_TURN);
    return [cx + (mx - cx) * c - my * s, cy + (mx - cx) * s + my * c];
}

function drawOdGuide(play, ctx, ctxAdd, t, kS, ox, oy) {
    const img = loadOdGuide();
    const [main, add] = [play.anims.find(an => !an.add), play.anims.find(an => an.add)];
    // immagine della guida (ferma)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.setTransform(kS, 0, 0, kS, ox, oy);
    if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, OD_GUIDE_POS.x, OD_GUIDE_POS.y, img.naturalWidth * OD_GUIDE_POS.scale, img.naturalHeight * OD_GUIDE_POS.scale);
    }
    // quale gesto e quale fotogramma
    const total = OD_GUIDE_DEMOS.reduce((n, d) => n + d.len, 0);
    let pos = (t * OD_GUIDE_FPS) % total;
    let demo = OD_GUIDE_DEMOS[0];
    for (const d of OD_GUIDE_DEMOS) { if (pos < d.len) { demo = d; break; } pos -= d.len; }
    const f = Math.floor(pos), frac = pos - f;
    const src = demo.from + f;
    const kT = kS / DUNGEON_TWIPS;
    [add, main].forEach(anim => {
        if (!anim || !anim.frames[src]) return;
        const c = anim.add ? ctxAdd : ctx;
        const cur = anim.frames[src];
        let next = null;
        if (frac > 0 && f + 1 < demo.len && anim.frames[src + 1]) { next = new Map(); anim.frames[src + 1].forEach(o => next.set(o[0], o)); }
        cur.forEach(o => {
            const im = o[1];
            const pic = anim.pics[im];
            const info = anim.images[im];
            if (!pic || !info) return;
            const hand = /164x164/.test(info.name);
            if (!anim.add && !hand) return;        // della guida SBB si prende solo la manina: il resto è nell'immagine
            // scritta che si illumina: quella giusta, sopra la scritta dell'immagine (nel gesto OVER DRIVE: OVER DRIVE)
            const label = anim.add && (/177x153/.test(info.name) ? (demo.od ? 'od' : 'sbb') : /219x124/.test(info.name) ? 'bb' : /183x86/.test(info.name) ? 'guard' : '');
            let [, , a, b, cc, d, x, y, alpha] = o;
            const n2 = next && next.get(o[0]);
            if (n2 && n2[1] === im) {
                const q = frac, r = 1 - frac;
                a = a * r + n2[2] * q; b = b * r + n2[3] * q; cc = cc * r + n2[4] * q; d = d * r + n2[5] * q;
                x = x * r + n2[6] * q; y = y * r + n2[7] * q; alpha = alpha * r + n2[8] * q;
            }
            if (alpha <= 0.004) return;
            c.globalCompositeOperation = anim.add ? 'lighter' : 'source-over';
            c.globalAlpha = Math.min(1, alpha);
            if (label) {
                c.setTransform(kS, 0, 0, kS, ox, oy);
                if (label === 'guard') {
                    const G = OD_GUARD_LABEL;
                    c.translate(G.x, G.y);
                    c.scale(a * G.scale, d * G.scale);
                    c.drawImage(pic, -pic.naturalWidth / 2, -pic.naturalHeight / 2);
                } else {
                    const L = odLabels && odLabels[label];
                    if (!L) return;
                    c.translate(L.x, L.y);
                    c.scale(a, d);
                    c.drawImage(L.cv, -L.w / 2, -L.h / 2, L.w, L.h);
                }
                return;
            }
            if (demo.od && hand) {
                // la manina resta dritta: si sposta solo la punta del dito lungo il braccio di sinistra
                const tipX = x / DUNGEON_TWIPS + OD_HAND_TIP[0] * a, tipY = y / DUNGEON_TWIPS + OD_HAND_TIP[1] * d;
                const [nx, ny] = odGuidePoint(tipX, tipY);
                x = (nx - OD_HAND_TIP[0] * a) * DUNGEON_TWIPS;
                y = (ny - OD_HAND_TIP[1] * d) * DUNGEON_TWIPS;
                c.setTransform(kT, 0, 0, kT, ox, oy);
            } else if (demo.od) {
                // luci: specchiate e girate verso il braccio OVER DRIVE
                const [cx, cy] = OD_GUIDE_CIRCLE;
                c.setTransform(kS, 0, 0, kS, ox, oy);
                c.translate(cx, cy);
                c.rotate(OD_TURN);
                c.scale(-1, 1);
                c.translate(-cx, -cy);
                c.scale(1 / DUNGEON_TWIPS, 1 / DUNGEON_TWIPS);
            } else c.setTransform(kT, 0, 0, kT, ox, oy);
            c.transform(a, b, cc, d, x, y);
            c.transform(info.a, info.b, info.c, info.d, info.tx, info.ty);
            c.drawImage(pic, 0, 0);
        });
    });
    ctx.globalAlpha = 1;
    ctxAdd.globalAlpha = 1;
    return true;
}

// trascinare a sinistra con la barra OVERDRIVE piena
async function overDrive(i) {
    const a = actors[i];
    if (!canOverDrive(a) || a.busy) return;
    a.busy = true;
    a.odStarting = true;      // da subito la barra OVERDRIVE è ferma (grigia)
    setCardState(i);
    od = 0;
    updateOd();
    await playOverDrive(i);
    if (actors[i] === a && !a.dead) {
        a.odShards = 0;
        a.ubbMode = true;     // da adesso la barra BB è quella rossa della UBB, vuota: va ricaricata
        a.gauge = 0;
        fireTriggers(i, c => c.afterOd);
    }
    a.odStarting = false;
    a.busy = false;
    updateOd();
    updateCardGauge(i);
    setCardState(i);
    layoutScene();
    renderEffectsSoon();
    checkTurnEnd();
}

/* scena dell'Over Drive, come nel video del gioco (misurata fotogramma per fotogramma, ~2,6 s):
   0,00-0,75 s  il campo si scurisce piano piano (mai nero); squadra e nemici si vedono appena, risalta solo l'unità
   0,97-1,25 s  due anelli si allargano ai piedi dell'unità (metà dietro e metà davanti)
   1,08-1,45 s  una palla di luce sul petto che si allunga verso l'alto in una grande fiammata
   1,40-1,95 s  la fiammata si apre in nuvole e bolle di luce che salgono e si spengono; resta una fiamma gialla
   1,45-2,30 s  scintille che salgono
   1,60-2,55 s  un raggio sottile verticale dalla testa dell'unità fino in cima
   1,75-2,60 s  il campo torna normale piano piano
   Colori dall'elemento dell'unità (il fuoco è quello del video). */
const OD_COLORS = {
    fire:    { core: '255,250,225', mid: '255,214,74',  out: '255,106,26', smoke: '255,72,30',  ring: '255,128,40', beam: '255,45,40' },
    water:   { core: '235,252,255', mid: '150,230,255', out: '40,150,255', smoke: '30,100,255', ring: '70,180,255', beam: '60,130,255' },
    earth:   { core: '245,255,225', mid: '200,255,120', out: '70,205,60',  smoke: '40,160,50',  ring: '110,220,80', beam: '60,210,70' },
    thunder: { core: '255,255,235', mid: '255,240,130', out: '255,196,30', smoke: '255,160,20', ring: '255,215,70', beam: '255,225,50' },
    light:   { core: '255,255,255', mid: '255,250,225', out: '255,225,150', smoke: '255,205,120', ring: '255,240,180', beam: '255,250,220' },
    dark:    { core: '255,235,255', mid: '225,160,255', out: '150,60,255', smoke: '110,30,220', ring: '180,90,255', beam: '190,60,255' }
};
const OD_VEIL = 0.6;                   // quanto si scurisce il campo
const odClamp = v => Math.max(0, Math.min(1, v));
const odEaseOut = v => 1 - (1 - v) * (1 - v);
// luce rotonda e morbida (sy = schiacciata / allungata in verticale)
function odGlow(c, x, y, r, col, a, sy) {
    if (r <= 0.5 || a <= 0.004) return;
    c.save();
    c.translate(x, y);
    if (sy && sy !== 1) c.scale(1, sy);
    const gr = c.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, `rgba(${col},${Math.min(1, a).toFixed(3)})`);
    gr.addColorStop(0.45, `rgba(${col},${Math.min(1, a * 0.6).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = gr;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
}
function playOverDrive(i) {
    const run = () => new Promise(resolve => {
        const a = actors[i];
        if (!a) { resolve(); return; }
        const box = $('cutin');
        const cv = box.querySelector('canvas');
        const screen = $('bfScreen');
        const g = parseFloat(getComputedStyle(screen).getPropertyValue('--g')) || 1;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        // davanti all'unità: la fiammata, le bolle, le scintille e il raggio (si sommano ai colori dell'unità)
        let front = screen.querySelector('canvas.od-front');
        if (!front) {
            front = document.createElement('canvas');
            front.className = 'od-front';
            screen.appendChild(front);
        }
        box.hidden = false;
        front.hidden = false;
        const Wc = cv.clientWidth, Hc = cv.clientHeight;
        [cv, front].forEach(c => { c.width = Math.round(Wc * dpr); c.height = Math.round(Hc * dpr); });
        const ctx = cv.getContext('2d');
        const fx = front.getContext('2d');
        // l'unità sta sopra lo scuro; le altre (squadra e nemici) si vedono appena; la striscia col drago resta (come nel gioco)
        const units = $('sceneUnits');
        const oldZ = units.style.zIndex;
        units.style.zIndex = '595';
        const banner = screen.querySelector('.bf-banner');
        const oldBannerZ = banner ? banner.style.zIndex : '';
        if (banner) banner.style.zIndex = '597';
        const others = [...units.children].filter(el => el !== a.wrap).map(el => ({ el, op: el.style.opacity }));
        const C = OD_COLORS[elementKey(a.u)] || OD_COLORS.fire;
        snd('od1');
        snd('od2', { late: 100 });
        const body = unitBody(i);
        const up = body.up;
        const feet = { x: body.x, y: body.y + up * 0.5 };
        const chest = { x: body.x, y: body.y - up * 0.05 };
        const bubbles = [], sparks = [];
        let bubblesMade = false;
        const t0 = gameNow();
        let last = t0;
        const ring = (c, ms, from, half, k) => {
            const q = (ms - from) / 260;
            if (q <= 0 || q >= 1) return;
            const rx = up * k * (0.35 + 1.9 * odEaseOut(q)), ry = rx * 0.2;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = `rgba(${C.ring},${(0.9 * (1 - q)).toFixed(3)})`;
            c.lineWidth = (4.5 - 2 * q) * g;
            c.shadowColor = `rgb(${C.ring})`;
            c.shadowBlur = 10 * g;
            c.beginPath();
            // half: 'back' = metà lontana (dietro l'unità), 'front' = metà vicina (davanti)
            c.ellipse(feet.x, feet.y, rx, ry, 0, half === 'back' ? Math.PI : 0, half === 'back' ? Math.PI * 2 : Math.PI);
            c.stroke();
            c.restore();
        };
        const step = () => {
            const now = gameNow();       // orologio della battaglia
            const ms = now - t0, dt = Math.min(60 * speed, now - last);
            last = now;
            [ctx, fx].forEach(c => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, Wc, Hc); });
            if (ms >= OD_ANIM_MS) {
                units.style.zIndex = oldZ;
                if (banner) banner.style.zIndex = oldBannerZ;
                others.forEach(o => { o.el.style.opacity = o.op; });
                [ctx, fx].forEach(c => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); });
                box.hidden = true;
                front.hidden = true;
                resolve();
                return;
            }
            // scuro: entra piano (0,75 s), resta, poi esce piano
            const dark = Math.min(odClamp(ms / 750), 1 - odClamp((ms - 1750) / 850));
            others.forEach(o => { o.el.style.opacity = ((o.op === '' ? 1 : +o.op) * (1 - 0.65 * dark)).toFixed(3); });
            ctx.fillStyle = `rgba(14, 16, 34, ${(OD_VEIL * dark).toFixed(3)})`;
            ctx.fillRect(0, 0, Wc, Hc);
            // anelli ai piedi: uno grande e uno dentro, un attimo dopo
            ring(ctx, ms, 970, 'back', 1);
            ring(ctx, ms, 1030, 'back', 0.8);
            ring(fx, ms, 970, 'front', 1);
            ring(fx, ms, 1030, 'front', 0.8);
            fx.globalCompositeOperation = 'lighter';
            // palla di luce che si allunga in una grande fiammata, poi si apre
            const grow = odEaseOut(odClamp((ms - 1080) / 150));
            const tall = odEaseOut(odClamp((ms - 1200) / 230));
            const open = odClamp((ms - 1380) / 140);
            if (grow > 0 && open < 1) {
                const r = up * 0.5 * grow, k = 1 - open;
                const topY = chest.y - up * 0.8 * tall;
                odGlow(fx, chest.x, chest.y - up * 0.4 * tall, up * (0.65 + 0.55 * tall) * grow, C.out, 0.6 * k, 1 + 0.5 * tall);
                odGlow(fx, chest.x, chest.y - up * 0.4 * tall, r * 0.9, C.mid, 0.8 * k * tall, 1.9);
                odGlow(fx, chest.x, chest.y, r, C.mid, 0.95 * k);
                odGlow(fx, chest.x, chest.y, r * 0.6, C.core, k);
                if (tall > 0) {
                    odGlow(fx, chest.x, topY, r * 0.85, C.mid, 0.9 * tall * k);
                    odGlow(fx, chest.x, topY, r * 0.45, C.core, 0.85 * tall * k);
                }
            }
            // la fiammata si apre: nuvole grandi e bolle di luce che salgono e si spengono
            if (!bubblesMade && ms >= 1380) {
                bubblesMade = true;
                for (let n = 0; n < 7; n++) {
                    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
                    bubbles.push({ x: chest.x + Math.cos(ang) * up * 0.3, y: chest.y - up * 0.45 + Math.sin(ang) * up * 0.3, vx: Math.cos(ang) * up * 1.4, vy: Math.sin(ang) * up * 1.4 - up * 0.3, r: up * (0.35 + Math.random() * 0.3), life: 260 + Math.random() * 120, age: 0, a: 0.6 });
                }
                for (let n = 0; n < 30; n++) {
                    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 3.6;
                    const v = up * (0.8 + Math.random() * 1.9);
                    bubbles.push({ x: chest.x + (Math.random() - 0.5) * up * 0.6, y: chest.y - up * (0.2 + Math.random() * 0.8), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - up * 0.35, r: up * (0.07 + Math.random() * 0.2), life: 450 + Math.random() * 420, age: 0, a: 0.55 + Math.random() * 0.35 });
                }
            }
            for (let n = bubbles.length - 1; n >= 0; n--) {
                const b = bubbles[n];
                b.age += dt;
                if (b.age >= b.life) { bubbles.splice(n, 1); continue; }
                b.x += b.vx * dt / 1000;
                b.y += b.vy * dt / 1000;
                const q = b.age / b.life;
                odGlow(fx, b.x, b.y, b.r * (1 + 0.4 * q), C.smoke, b.a * Math.pow(1 - q, 1.3));
            }
            // fiamma gialla che resta sull'unità (trema un po') e si spegne
            const flame = odClamp((ms - 1400) / 80) * (1 - odClamp((ms - 1800) / 300));
            if (flame > 0) {
                const fl = 0.85 + 0.15 * Math.sin(ms / 35) + 0.08 * Math.sin(ms / 13);
                odGlow(fx, chest.x, chest.y - up * 0.25, up * 0.36 * fl, C.mid, 0.9 * flame, 1.9);
                odGlow(fx, chest.x, chest.y - up * 0.1, up * 0.2 * fl, C.core, 0.9 * flame, 1.6);
            }
            // scintille che salgono
            if (ms > 1450 && ms < 2150 && Math.random() < dt / 16 * 0.9) {
                sparks.push({ x: chest.x + (Math.random() - 0.5) * up * 0.9, y: chest.y - Math.random() * up * 0.7, vx: (Math.random() - 0.5) * 50 * g, vy: -(70 + Math.random() * 160) * g, life: 400 + Math.random() * 450, age: 0, r: (1.2 + Math.random() * 2) * g });
            }
            for (let n = sparks.length - 1; n >= 0; n--) {
                const sp = sparks[n];
                sp.age += dt;
                if (sp.age >= sp.life) { sparks.splice(n, 1); continue; }
                sp.x += sp.vx * dt / 1000;
                sp.y += sp.vy * dt / 1000;
                const al = Math.sin(sp.age / sp.life * Math.PI);
                odGlow(fx, sp.x, sp.y, sp.r * 2.6, C.mid, al);
                odGlow(fx, sp.x, sp.y, sp.r, C.core, al);
            }
            // raggio sottile verticale dalla testa fino in cima
            const beam = odClamp((ms - 1600) / 150) * (1 - odClamp((ms - 2150) / 400));
            if (beam > 0) {
                const top = 0, bottom = feet.y - up * 1.05;
                const grow2 = odClamp((ms - 1600) / 220);
                const y1 = bottom - (bottom - top) * grow2;
                const lg = fx.createLinearGradient(0, bottom, 0, y1);
                lg.addColorStop(0, `rgba(${C.beam},0)`);
                lg.addColorStop(0.15, `rgba(${C.beam},${(0.85 * beam).toFixed(3)})`);
                lg.addColorStop(1, `rgba(${C.beam},${(0.55 * beam).toFixed(3)})`);
                fx.fillStyle = lg;
                fx.fillRect(body.x - 4.5 * g, y1, 9 * g, bottom - y1);
                fx.fillRect(body.x - 1.4 * g, y1, 2.8 * g, bottom - y1);
            }
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
    const p = cutinChain.then(run, run);
    cutinChain = p.catch(() => {});
    return p;
}


/* ==========================================================================
   SPARK e CRITICAL con le animazioni del gioco (img/Battle img/Spark e img/Battle img/Critical)
   - SPARK!!: lo Spark classico (Spark + SparkAdd)
   - X SPARK!!: lo Spark dell'elemento di chi colpisce (XSparkFire, XSparkWater, XSparkGreen = terra,
     XSparkThunder, XSparkLight, XSparkDark), più raro
   - CRITICAL!!: il colpo critico (Critical + CriticalAdd), più frequente (c'è anche una probabilità di base)
   ========================================================================== */
const CRIT_BASE = 10;                   // % di critico di base per ogni colpo delle unità (più i potenziamenti)
const XSPARK_CHANCE = 12;               // % degli Spark che diventano lo Spark dell'elemento
const XSPARK_FOLDERS = { fire: 'XSparkFire', water: 'XSparkWater', earth: 'XSparkGreen', thunder: 'XSparkThunder', light: 'XSparkLight', dark: 'XSparkDark' };
const HIT_TEXT_SCALE = 0.55;            // grandezza delle scritte (scena .sam 640x640)
const HIT_TEXT_GAP = 240;               // millisecondi (della battaglia) tra due scritte uguali sullo stesso bersaglio
const HIT_TEXT_MAX = 14;                // scritte insieme al massimo (con le combo molto lunghe)
const hitTextLast = new Map();
function sparkKind(a) {
    const folder = XSPARK_FOLDERS[elementKey(a.u)];
    return folder && Math.random() * 100 < XSPARK_CHANCE ? folder : 'spark';
}
function hitTextPaths(kind) {
    if (kind === 'crit') return ['Critical/Critical', 'Critical/CriticalAdd'];
    if (kind === 'spark') return ['Spark/Spark', 'Spark/SparkAdd'];
    return ['Spark/' + kind, 'Spark/' + kind + 'Add'];
}
function preloadHitTexts() {
    ['crit', 'spark'].concat(Object.values(XSPARK_FOLDERS)).forEach(k => hitTextPaths(k).forEach(loadSam));
}
function playHitText(kind, owner, x, y) {
    const now = gameNow();
    const key = owner + '|' + (kind === 'crit' ? 'crit' : 'spark');
    if (now - (hitTextLast.get(key) || -1e9) < HIT_TEXT_GAP) return;
    if (hitTexts >= HIT_TEXT_MAX) return;
    hitTextLast.set(key, now);
    hitTexts += 1;
    later(() => { hitTexts -= 1; }, 700);
    fieldText(hitTextPaths(kind), x, y, HIT_TEXT_SCALE);
    if (kind === 'crit') snd('crit'); else if (kind !== 'spark') snd('xspark');
}
let hitTexts = 0;                       // scritte sullo schermo adesso
// una scritta del gioco (SPARK, CRITICAL, GUARD) sul campo, sopra alle unità e agli effetti
function fieldText(paths, x, y, scale) {
    const stage = battleStage();
    if (!stage) return;
    const asked = gameNow();
    Promise.all(paths.map(loadSam)).then(list => {
        if (gameNow() - asked > 600) return;
        const t0 = gameNow();
        list.filter(Boolean).forEach(anim => stage.sam(anim, x, y, stage.W / 640 * scale, { l: 'top', smooth: true, t0 }));
    });
}
// sopra il nemico colpito (lo Spark un po' più su del critico, così si vedono tutti e due)
function enemyHitText(e, kind) {
    const b = enemyBody(e);
    const g = parseFloat(getComputedStyle($('bfScreen')).getPropertyValue('--g')) || 1;
    const dx = (Math.random() - 0.5) * 30 * g;
    playHitText(kind, 'e' + enemies.indexOf(e), b.x + dx, b.y - b.up * 0.15 + (kind === 'crit' ? 22 * g : -10 * g));
}
function unitHitText(j, kind) {
    const b = unitBody(j);
    const g = parseFloat(getComputedStyle($('bfScreen')).getPropertyValue('--g')) || 1;
    playHitText(kind, 'u' + j, b.x, b.y - b.up * 0.15 + 18 * g);
}


/* ---------- conta in alto a sinistra: SPARK e CRITICAL con le scritte del gioco ----------
   le lettere sono quelle dei file Spark.sam e Critical.sam (cartelle img/Battle img/Spark/Spark e
   img/Battle img/Critical/Critical), disegnate ferme come appaiono a metà animazione */
const COMBO_LABELS = { spark: 'Spark/Spark', crit: 'Critical/Critical' };
const COMBO_LABEL_FRAME = 12;          // fotogramma in cui tutte le lettere sono ferme e piene
function drawComboLabels() {
    document.querySelectorAll('#comboBox canvas.cb-label').forEach(cv => {
        const path = COMBO_LABELS[cv.dataset.label];
        if (!path) return;
        loadSam(path).then(anim => {
            if (!anim) return;
            const fr = anim.frames[Math.min(COMBO_LABEL_FRAME, anim.frames.length - 1)] || [];
            const seen = new Set();
            const parts = [];
            fr.forEach(o => {
                const key = o[1] + ':' + Math.round(o[6]) + ':' + Math.round(o[7]);
                if (o[8] < 0.99 || seen.has(key) || !anim.pics[o[1]]) return;
                seen.add(key);
                parts.push(o);
            });
            if (!parts.length) return;
            // grandezza della scritta: dai bordi di tutte le lettere
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            parts.forEach(o => {
                const info = anim.images[o[1]];
                const w = anim.pics[o[1]].naturalWidth, h = anim.pics[o[1]].naturalHeight;
                [[0, 0], [w, 0], [0, h], [w, h]].forEach(([u, v]) => {
                    const ix = info.a * u + info.c * v + info.tx, iy = info.b * u + info.d * v + info.ty;
                    const X = (o[2] * ix + o[4] * iy + o[6]) / DUNGEON_TWIPS, Y = (o[3] * ix + o[5] * iy + o[7]) / DUNGEON_TWIPS;
                    x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
                });
            });
            const S = 2;                     // disegnata al doppio, così resta nitida
            cv.width = Math.ceil((x1 - x0) * S);
            cv.height = Math.ceil((y1 - y0) * S);
            const c = cv.getContext('2d');
            parts.forEach(o => {
                const info = anim.images[o[1]];
                c.setTransform(S / DUNGEON_TWIPS, 0, 0, S / DUNGEON_TWIPS, -x0 * S, -y0 * S);
                c.transform(o[2], o[3], o[4], o[5], o[6], o[7]);
                c.transform(info.a, info.b, info.c, info.d, info.tx, info.ty);
                c.drawImage(anim.pics[o[1]], 0, 0);
            });
            cv.classList.add('is-ready');
        });
    });
}
// numero con le cifre del gioco (img/Battle img/number)
function setDigits(el, n) {
    if (!el) return;
    const txt = String(Math.max(0, Math.round(n || 0)));
    if (el.dataset.v === txt) return;
    el.dataset.v = txt;
    el.setAttribute('aria-label', txt);
    el.innerHTML = '';
    txt.split('').forEach(ch => {
        const sp = document.createElement('span');
        sp.className = 'dn';
        sp.style.setProperty('--d', ch);
        el.appendChild(sp);
    });
}


/* ==========================================================================
   EFFETTI DELLA BATTAGLIA: li disegna il motore comune ../fx-engine.js (window.BFFX), lo stesso della sezione Unità.
   Usa la scheda grafica (WebGL) con 2 tele sole: dietro e davanti alle unità.
   Anche i numeri dei danni e i cristalli si disegnano lì: prima erano centinaia di elementi della pagina
   e il telefono andava a scatti a ogni colpo.
   Gli effetti vanno SEMPRE su chi viene colpito (cure e aumenti sulla squadra); a tutto campo solo sfondo scuro, lampi e raggi.
   ========================================================================== */
const FX_TICKS = 60;                      // fotogrammi al secondo del gioco
let FX = null, fxData = null, fxLoad = null, fxStage = null;
function loadUbbData() {
    if (!fxLoad) {
        fxLoad = new Promise(resolve => {
            if (window.BFFX) { resolve(); return; }
            const s = document.createElement('script');
            s.src = '../fx-engine.js';
            s.onload = s.onerror = () => resolve();
            document.head.appendChild(s);
        }).then(() => {
            FX = window.BFFX || null;
            if (FX) battleStage();
            return FX ? FX.load() : null;
        }).then(d => { fxData = d; return d; });
    }
    return fxLoad;
}
loadUbbData();
// le tele stanno nel campo (team.html)
function battleStage() {
    if (fxStage || !FX) return fxStage;
    const sc = $('teamScene');
    const back = sc && sc.querySelector('.ubb-fx-back'), front = sc && sc.querySelector('.ubb-fx-front');
    if (!back || !front) return null;
    sc.querySelectorAll('.ubb-fx-back-add, .ubb-fx-front-add').forEach(c => c.remove());      // non servono più
    fxStage = FX.stage({ back, front, clock: gameNow });
    return fxStage;
}
const fxBusy = () => !!(fxStage && fxStage.busy);
const fxMove = (u, kind, el) => (FX && u ? FX.move(u.fxId || u.id, kind, el || elementKey(u), !!u.monster) : null);
const fxBuild = (parts, hits) => FX.build(parts, hits);
const fxPreload = m => { const s = battleStage(); if (s) s.preload(m); };
// prima gli attacchi normali di tutta la squadra, poi BB, SBB e UBB un po' alla volta
// gli effetti delle armi dell'evocatore stanno in un file a parte
function preloadUbbFx() {
    loadUbbData().then(d => (d && suSlot() >= 0 ? FX.addPack('fx-summoner.json').then(() => d) : d)).then(d => {
        if (!d) return;
        const us = team.slots.map(sl => sl && unitById.get(sl.id)).filter(Boolean);
        us.forEach(u => fxPreload(fxMove(u, 'atk')));
        ['bb', 'sbb', 'ubb'].forEach((k, n) => us.forEach((u, j) => setTimeout(() => fxPreload(fxMove(u, k)), 700 + (n * us.length + j) * 260)));
    });
}

/* parte la mossa. o = { who: chi attacca, foe: true se è un nemico, target: bersaglio, all: colpisce tutti, segs: attacchi }
   Ritorna { hitFrames, end, left(fotogramma), done() }: end = fotogramma in cui è tutto finito */
function startFx(m, o) {
    const stage = m && battleStage();
    if (!stage) return null;
    const squad = () => actors.map((a, j) => { if (!a || a.dead) return null; const b = unitBody(j); return { who: a, x: b.x, y: b.y, up: b.up, foot: TEAM_SLOTS[j].y * stage.H }; }).filter(Boolean);
    const foes = () => {
        const l = enemies.filter(e => !e.dead && !e.ko);
        return (l.length ? l : enemies.filter(e => !e.dead)).map(e => { const b = enemyBody(e); return { who: e, x: b.x, y: b.y, up: b.up, foot: groundY(e) * stage.H }; });
    };
    return stage.play(m, {
        g: stage.W / 640, foe: o.foe, segs: o.segs,
        // lato = 0: chi viene colpito, 1: i compagni di chi attacca (cure, aumenti, scudi)
        group: side => {
            const l = (o.foe ? !side : !!side) ? squad() : foes();
            if (side || o.all) return l;
            const t = o.target(), one = l.filter(q => q.who === t);
            return one.length ? one : l.slice(0, 1);
        },
        alive: () => !o.who.removed
    });
}
// aspetta che gli effetti di una mossa siano spariti davvero dallo schermo (al massimo fino a run.end)
async function fxWait(run) {
    const last = run.hitFrames.length ? Math.max(...run.hitFrames) + 10 : 0;
    await wait(run.left(last));
    while (run.left(run.end) > 0 && !run.done()) await wait(60);
}

/* ---------- una volta sola per fotogramma: barre, combo, striscia del nemico (con tanti colpi insieme bastava questo a rallentare) ---------- */
const soonJobs = new Map();
let soonRaf = 0;
function soon(key, fn) {
    soonJobs.set(key, fn);
    if (soonRaf) return;
    soonRaf = requestAnimationFrame(() => {
        soonRaf = 0;
        const list = [...soonJobs.values()];
        soonJobs.clear();
        list.forEach(f => f());
    });
}

/* ---------- numeri dei danni, delle cure e dello scudo, con le cifre del gioco (10 cifre da 15 x 19 pixel) ---------- */
const NUM_DIR = '../img/Battle img/number/';
const NUM_PICS = {};
[['hit', 'home_badge_number.png'], ['heal', 'heal_badge_number.png'], ['barrier', 'barrier_badge_number.png']].forEach(([k, f]) => { NUM_PICS[k] = new Image(); NUM_PICS[k].src = NUM_DIR + f; });
const NUM_TIME = 1000;                    // millisecondi: il numero spunta, si ferma e sale sparendo
const easeOut = p => 1 - Math.pow(1 - p, 1.8);
// (x, y) = centro; size = 1 normale, 1.5 elemento in vantaggio, 0.85 in svantaggio
function floatNumber(value, x, y, size, pic) {
    const stage = battleStage(), img = NUM_PICS[pic] || NUM_PICS.hit;
    if (!stage || !img.naturalWidth) return false;
    const txt = String(value), t0 = gameNow();
    stage.add({
        l: 'top',
        draw(L, now) {
            const p = (now - t0) / NUM_TIME;
            if (p >= 1) return false;
            let up, sc, al = 1;
            if (p < 0.15) { const q = easeOut(p / 0.15); al = q; up = 0.2 + 0.45 * q; sc = 0.6 + 0.55 * q; }
            else if (p < 0.3) { const q = easeOut((p - 0.15) / 0.15); up = 0.65 + 0.1 * q; sc = 1.15 - 0.15 * q; }
            else { const q = easeOut((p - 0.3) / 0.7); al = 1 - q; up = 0.75 + 0.95 * q; sc = 1; }
            const g = stage.W / 640 * size, iw = img.naturalWidth / 10, ih = img.naturalHeight;
            const w = 15 * g * sc, h = 19 * g * sc, step = 13.5 * g * sc;
            const cy = y + (0.5 - up) * 19 * g;
            let left = x - (step * (txt.length - 1) + w) / 2;
            for (let k = 0; k < txt.length; k++, left += step) L.quad(img, w / iw, 0, 0, h / ih, left, cy - h / 2, (txt.charCodeAt(k) - 48) * iw, 0, iw, ih, 1, 1, 1, al, false);
            return true;
        }
    });
    return true;
}

/* ==========================================================================
   PAGINA SQUADRA
   ========================================================================== */
const UNITS_URL = '../data/units.json';
const BATTLE_URL = '../data/unit-battle.json';
// unità europee: nomi esatti delle loro immagini (img/Unit/img Europe), che non seguono sempre lo stesso schema
const EUROPE_IMG_URL = '../data/europe-img.json';
const EUROPE_IMG_DIR = '../img/Unit/img Europe/';
const TYPES = ['base', 'lord', 'anima', 'breaker', 'guardian', 'oracle'];
const TYPE_LABELS = { base: 'Base', lord: 'Lord', anima: 'Anima', breaker: 'Breaker', guardian: 'Guardian', oracle: 'Oracle' };
const DEFAULT_TYPE = 'lord';

/* POSTI DELLA FORMAZIONE (come nel gioco: 3 file da 2, a destra; i nemici sarebbero a sinistra)
   x, y = dove l'unità tocca terra, da 0 a 1 sullo sfondo (0,0 = in alto a sinistra).
   L'ordine è quello dei riquadri sotto: 1 2 / 3 4 / 5 6 */
const TEAM_SLOTS = [
    { x: 0.61, y: 0.58 }, { x: 0.80, y: 0.56 },   // fila dietro
    { x: 0.69, y: 0.72 }, { x: 0.88, y: 0.72 },   // fila in mezzo (il posto 4 è sempre l'AMICO)
    { x: 0.62, y: 0.87 }, { x: 0.81, y: 0.86 }    // fila davanti
];   // come nel gioco: unità vicine tra loro, non distanziate
const FRIEND_SLOT = 3;         // posto 4 (fila in mezzo, a destra): dove va l'amico se non si sceglie altro (può essere spostato)
const TEAM_UNIT_SCALE = 0.55;  // grandezza dei personaggi (più grande = personaggi più grandi)
// animazioni prese da library.bravefrontier.jp (tela 640x400): i pixel non si possono leggere,
// i piedi stanno sempre più o meno qui. In basso a sinistra hanno il logo del gioco: si nasconde (CSS .is-outside)
const OUTSIDE_GROUND_X = 0.68;
const OUTSIDE_GROUND_Y = 0.685;
const PICK_PAGE = 120;          // unità mostrate per volta nella finestra di scelta

/* ELEMENTI: chi batte chi (fa più danni) */
const ELEMENTS = ['fire', 'water', 'earth', 'thunder', 'light', 'dark'];
const ELEMENT_STRONG = { fire: ['earth'], earth: ['thunder'], thunder: ['water'], water: ['fire'], light: ['dark'], dark: ['light'] };
const ELEMENT_COLORS = { fire: '#e8542e', water: '#3d8ee8', earth: '#4fb34a', thunder: '#e8c52e', light: '#f2f2f2', dark: '#9b5de5' };

/* RUOLI delle BB/SBB/UBB (si leggono dalla descrizione in inglese del gioco) */
const ROLES = [
    { key: 'heal', rx: /heal|recover(s|y)? (hp|of hp)|restores? hp|hp recovery|hp regen/i, need: true },
    { key: 'bbfill', rx: /bb gauge|bc (drop|fill)|fills? (bb|gauge)|bb fill/i, need: true },
    { key: 'mitig', rx: /reduc\w* damage|damage (taken|reduction)|mitigat/i, need: true },
    { key: 'atk', rx: /(boost|increase|raise)s?\w* (to )?(atk|attack)|atk boost|atk, def|atk & def/i, need: true },
    { key: 'status', rx: /negates? (all )?status|status (ailment )?(negation|null)|removes? (all )?status/i, need: false },
    { key: 'spark', rx: /spark/i, need: false },
    { key: 'crit', rx: /critical/i, need: false },
    { key: 'element', rx: /adds? \w+(, \w+)* (and \w+ )?elements?/i, need: false },
    { key: 'debuff', rx: /(reduces?|lowers?) (enemy|enemies'|foes'?)? ?(atk|def|rec)|\b(poison|weak|sick|injury|curse|paralysis)\b/i, need: false }
];

/* TESTI DELLA PAGINA (lingue: it, en, es, fr, zh-CN, ja) */
const TT = {
    title: { it: 'Squadra', en: 'Team', es: 'Equipo', fr: 'Équipe', 'zh-CN': '队伍', ja: 'パーティ' },
    intro: {
        it: 'Scegli 6 unità come nel gioco (5 tue + 1 amico), il loro tipo e se hanno gli imp al massimo: vedi come stanno in battaglia, falle attaccare un nemico cliccando sui loro riquadri e leggi i consigli per migliorare la squadra.',
        en: 'Pick 6 units like in the game (5 of yours + 1 friend), their type and whether they have max imps: see how they look in battle, make them attack an enemy by clicking their cards and read the tips to improve the team.'
    },
    imp: { it: 'Imp al massimo', en: 'Max imps', es: 'Imps al máximo', fr: 'Imps au max', 'zh-CN': 'Imp全满', ja: 'インプ最大' },
    changeBg: { it: 'Cambia sfondo', en: 'Change area', es: 'Cambiar fondo', fr: 'Changer de décor', 'zh-CN': '更换背景', ja: '背景を変更' },
    changeDungeon: { it: 'Cambia dungeon', en: 'Change dungeon', es: 'Cambiar mazmorra', fr: 'Changer de donjon', 'zh-CN': '更换地下城', ja: 'ダンジョン 変更' },
    copyLink: { it: 'Copia link della squadra', en: 'Copy team link', es: 'Copiar enlace del equipo', fr: "Copier le lien de l'équipe", 'zh-CN': '复制队伍链接', ja: 'パーティのリンクをコピー' },
    copied: { it: 'Link copiato!', en: 'Link copied!', es: '¡Enlace copiado!', fr: 'Lien copié !', 'zh-CN': '已复制链接！', ja: 'リンクをコピーしました！' },
    clear: { it: 'Svuota', en: 'Clear', es: 'Vaciar', fr: 'Vider', 'zh-CN': '清空', ja: 'クリア' },
    add: { it: '+ Aggiungi unità', en: '+ Add unit', es: '+ Añadir unidad', fr: '+ Ajouter une unité', 'zh-CN': '+ 添加单位', ja: '+ ユニットを追加' },
    change: { it: 'Cambia', en: 'Change', es: 'Cambiar', fr: 'Changer', 'zh-CN': '更换', ja: '変更' },
    remove: { it: 'Togli', en: 'Remove', es: 'Quitar', fr: 'Retirer', 'zh-CN': '移除', ja: '外す' },
    leader: { it: 'Leader', en: 'Leader', es: 'Líder', fr: 'Chef', 'zh-CN': '队长', ja: 'リーダー' },
    friend: { it: 'Amico', en: 'Friend', es: 'Amigo', fr: 'Ami', 'zh-CN': '好友', ja: 'フレンド' },
    totals: { it: 'Totale della squadra', en: 'Team total', es: 'Total del equipo', fr: "Total de l'équipe", 'zh-CN': '队伍合计', ja: 'パーティ合計' },
    hits: { it: 'Colpi attacco normale', en: 'Normal attack hits', es: 'Golpes del ataque normal', fr: "Coups de l'attaque normale", 'zh-CN': '普通攻击连击', ja: '通常攻撃ヒット数' },
    maxBc: { it: 'CB max per turno', en: 'Max BC per turn', es: 'BC máx. por turno', fr: 'BC max par tour', 'zh-CN': '每回合最多BC', ja: '1ターン最大BC' },
    cost: { it: 'Costo', en: 'Cost', es: 'Coste', fr: 'Coût', 'zh-CN': '消耗', ja: 'コスト' },
    advice: { it: 'Consigli per questa squadra', en: 'Tips for this team', es: 'Consejos para este equipo', fr: 'Conseils pour cette équipe', 'zh-CN': '队伍建议', ja: 'このパーティへのアドバイス' },
    guide: { it: 'Guida: come fare una squadra forte', en: 'Guide: how to build a strong team', es: 'Guía: cómo crear un equipo fuerte', fr: 'Guide : créer une équipe forte', 'zh-CN': '指南：如何组建强力队伍', ja: 'ガイド：強いパーティの作り方' },
    pickTitle: { it: "Scegli un'unità", en: 'Choose a unit', es: 'Elige una unidad', fr: 'Choisis une unité', 'zh-CN': '选择单位', ja: 'ユニットを選択' },
    search: { it: 'Cerca (nome o ID)...', en: 'Search (name or ID)...', es: 'Buscar (nombre o ID)...', fr: 'Rechercher (nom ou ID)...', 'zh-CN': '搜索（名称或ID）...', ja: '検索（名前またはID）...' },
    allRar: { it: 'Tutte le rarità', en: 'All rarities', es: 'Todas las rarezas', fr: 'Toutes les raretés', 'zh-CN': '全部稀有度', ja: '全レアリティ' },
    more: { it: 'Mostra altre unità ({n} di {t})', en: 'Show more units ({n} of {t})', es: 'Mostrar más unidades ({n} de {t})', fr: "Afficher plus d'unités ({n} sur {t})", 'zh-CN': '显示更多单位（{n}/{t}）', ja: 'もっと見る（{n} / {t}）' },
    loading: { it: 'Carico le unità...', en: 'Loading units...', es: 'Cargando unidades...', fr: 'Chargement des unités...', 'zh-CN': '正在加载单位...', ja: 'ユニットを読み込み中...' },
    empty: { it: 'La squadra è vuota: premi "+ Aggiungi unità" in uno dei 6 posti.', en: 'The team is empty: press "+ Add unit" in one of the 6 slots.' },
    enemies: { it: 'Nemici', en: 'Enemies', es: 'Enemigos', fr: 'Ennemis', 'zh-CN': '敌人', ja: '敵' },
    enemyCount: { it: 'Quanti', en: 'How many', es: 'Cuántos', fr: 'Combien', 'zh-CN': '数量', ja: '数' },
    randomEnemies: { it: 'Nemici a caso', en: 'Random enemies', es: 'Enemigos al azar', fr: 'Ennemis au hasard', 'zh-CN': '随机敌人', ja: 'ランダムな敵' },
    enemyRows: { it: 'Nemici in campo: scegli quale cambiare', en: 'Enemies on the field: choose which one to change', es: 'Enemigos en el campo: elige cuál cambiar', fr: 'Ennemis sur le terrain : choisis lequel changer', 'zh-CN': '场上的敌人：选择要更换哪一个', ja: 'フィールドの敵：変更する敵を選んでください' },
    teamList: { it: 'La tua squadra', en: 'Your team', es: 'Tu equipo', fr: 'Ton équipe', 'zh-CN': '你的队伍', ja: 'あなたのパーティ' },
    autoLabel: { it: 'AUTO', en: 'AUTO', es: 'AUTO', fr: 'AUTO', 'zh-CN': '自动', ja: 'オート' },
    changeUnits: { it: 'Cambio unità', en: 'Change units', es: 'Cambiar unidades', fr: 'Changer les unités', 'zh-CN': '更换单位', ja: 'ユニット変更' },
    changeUnitsHint: {
        it: 'Tocca un\'unità (o ⇄) per cambiarla subito, un piedistallo vuoto per aggiungerne una. Sotto ogni unità scegli il tipo, le abilità SP, le due sfere e ✕ per toglierla. Con "Cambia leader" e "Cambia posizione" fai come nel gioco (anche l\'amico si può spostare): le unità si spostano anche nel campo.',
        en: 'Tap a unit (or ⇄) to change it right away, an empty pedestal to add one. Under each unit pick the type, SP enhancements, its two spheres and ✕ to remove it. Use "Change Leader" and "Change Position" like in the game (the friend can be moved too): units also move on the battlefield.',
        es: 'Toca una unidad (o ⇄) para cambiarla al momento, un pedestal vacío para añadir una. Debajo de cada unidad eliges el tipo, las mejoras SP, sus dos esferas y ✕ para quitarla. Con "Cambiar líder" y "Cambiar posición" haces como en el juego (también puedes mover al amigo): las unidades también se mueven en el campo.',
        fr: 'Touchez une unité (ou ⇄) pour la changer tout de suite, un piédestal vide pour en ajouter une. Sous chaque unité, choisissez le type, les améliorations SP, ses deux sphères et ✕ pour la retirer. Avec "Changer de chef" et "Changer de place", faites comme dans le jeu (l\'ami aussi peut bouger) : les unités bougent aussi sur le terrain.',
        'zh-CN': '点击单位（或⇄）立即更换，点击空台座添加单位。每个单位下方可选择类型、SP强化和两个球体，按✕移除。用“更换队长”和“更换位置”像游戏里一样操作（好友也能移动）：单位在战场上也会移动。',
        ja: 'ユニット（または⇄）をタップですぐ変更、空の台座で追加。各ユニットの下でタイプ・SP強化・スフィア2つを選び、✕で外します。「リーダー変更」と「配置変更」はゲームと同じで（フレンドも移動可能）、戦場のユニットも移動します。'
    },
    back: { it: 'Indietro', en: 'Back', es: 'Atrás', fr: 'Retour', 'zh-CN': '返回', ja: '戻る' },
    prev: { it: 'Precedente', en: 'Previous', es: 'Anterior', fr: 'Précédent', 'zh-CN': '上一个', ja: '前へ' },
    next: { it: 'Successivo', en: 'Next', es: 'Siguiente', fr: 'Suivant', 'zh-CN': '下一个', ja: '次へ' },
    enemySettings: { it: 'Imposta nemici', en: 'Enemy settings', es: 'Ajustes de enemigos', fr: 'Réglages ennemis', 'zh-CN': '敌人设置', ja: '敵の設定' },
    done: { it: 'Fatto', en: 'Done', es: 'Listo', fr: 'Terminé', 'zh-CN': '完成', ja: '完了' },
    closeWin: { it: 'Chiudi', en: 'Close', es: 'Cerrar', fr: 'Fermer', 'zh-CN': '关闭', ja: '閉じる' },
    auto: { it: 'Attacco automatico a ogni turno', en: 'Automatic attack every turn' },
    attackHint: { it: "Clic = attacco. Con la barra BB piena: trascina verso l'alto per la BB", en: 'Click = attack. With a full BB gauge: drag up for the BB' },
    battleHint: { it: "Clicca su un riquadro: l'unità va verso un nemico a caso e lo attacca. Se clicchi un nemico compare il mirino e tutti attaccano quello; clicca di nuovo sullo stesso nemico (o in un punto vuoto del campo) per togliere il mirino. Ogni unità attacca una volta per turno; quando tutte hanno attaccato comincia il turno dopo. I colpi riempiono la barra BB: quando è piena il riquadro si illumina e trascinandolo verso l'alto l'unità fa la BB. Se aspetti, la barra si riempie una seconda volta (dorata) per la SBB. Dal nemico colpito escono i cristalli di battaglia (riempiono la barra BB di chi ha colpito) e a volte quelli di cura. Più unità che colpiscono insieme fanno Spark. Tenendo premuto un riquadro vedi in alto le sue BB, SBB e UBB; trascinandolo verso il BASSO l'unità si mette in difesa (GUARD): per quel turno prende metà danni. Quando la barra OVERDRIVE in basso è piena, le unità che hanno la UBB (con la barra dorata piena) fanno la UBB. AUTO: attaccano da sole e usano anche le BB.", en: 'Click a card: the unit goes to a random enemy and attacks it. Click an enemy to show the target mark and everyone attacks that one; click the same enemy again (or an empty spot on the field) to remove the mark. Each unit attacks once per turn; when all have attacked the next turn begins. Hits fill the BB gauge: when it is full the card lights up and dragging it up makes the unit use its BB. If you wait, the gauge fills a second time (gold) for the SBB. The hit enemy drops battle crystals (they fill the BB gauge of the attacker) and sometimes heart crystals. Several units hitting together make Sparks. Holding a card shows its BB, SBB and UBB at the top; dragging it DOWN makes the unit guard (GUARD): it takes half damage that turn. When the OVERDRIVE gauge at the bottom is full, units with a UBB (and a full gold gauge) use their UBB. AUTO: they attack by themselves and also use their BBs.' },
    dmgNote: { it: 'Danni indicativi con tutti gli effetti delle abilità: ATK attuale − DEF del nemico ÷ 3, × elemento (×1,5 se il nemico è debole, + i danni elementali in più; ×0,75 se lo resiste), × critico (×1,5 + i danni critici in più), × Spark (×1,5 + i danni Spark in più), × BB (+ l\'ATK della BB). I nemici fanno colpi critici (10%) e a volte danno stati alterati o abbassano ATK/DEF/REC: le abilità che li annullano funzionano davvero.', en: "Indicative damage with every skill effect: current ATK − enemy DEF ÷ 3, × element (×1.5 if the enemy is weak, + extra elemental damage; ×0.75 if it resists), × critical (×1.5 + extra critical damage), × Spark (×1.5 + extra Spark damage), × BB (+ BB ATK). Enemies land critical hits (10%) and sometimes inflict status ailments or lower ATK/DEF/REC: skills that negate them really work." },
    type: { it: 'Tipo', en: 'Type', es: 'Tipo', fr: 'Type', 'zh-CN': '类型', ja: 'タイプ' },
    fxTitle: { it: 'Abilità ed effetti in battaglia', en: 'Skills and effects in battle', es: 'Habilidades y efectos en batalla', fr: 'Compétences et effets en combat', 'zh-CN': '战斗中的技能与效果', ja: 'バトル中のスキルと効果' },
    fxIntro: {
        it: "Qui c'è, frase per frase, tutto quello che dicono l'abilità leader (del leader e dell'amico), le extra skill e le BB, SBB e UBB, e cosa fa in questa battaglia. Le statistiche cambiano davvero: HP, ATK, DEF e REC \"adesso\" sono quelli usati per i danni. Se la wiki scrive il numero si usa quel numero; se scrive solo una parola (per esempio \"hugely boosts\") si usa un valore indicativo. Apri un'unità per vedere i suoi effetti attivi e quanti turni durano.",
        en: 'Here, sentence by sentence, is everything the leader skill (of the leader and the friend), the extra skills and the BB, SBB and UBB say, and what it does in this battle. Stats really change: HP, ATK, DEF and REC "now" are the ones used for damage. If the wiki writes the number that number is used; if it only writes a word (for example "hugely boosts") an indicative value is used. Open a unit to see its active effects and how many turns they last.'
    },
    fxLs: { it: 'Abilità leader', en: 'Leader skill', es: 'Habilidad de líder', fr: 'Compétence de chef', 'zh-CN': '队长技能', ja: 'リーダースキル' }
};

/* CONSIGLI AUTOMATICI: {..} sono parti che il codice riempie */
const AT = {
    count: { it: 'La squadra ha {n} unità su 6: nel gioco conviene riempire tutti i posti.', en: 'The team has {n} of 6 units: in the game it is best to fill every slot.' },
    noLeader: { it: "Nessun leader: scegli un'unità con il tasto L. La sua abilità leader vale per tutta la squadra.", en: 'No leader: pick a unit with the L button. Its leader skill works for the whole team.' },
    noFriend: { it: 'Nessun amico: metti un\'unità nel posto dell\'amico (all\'inizio il posto 4; con "Cambia posizione" puoi spostarlo dove vuoi). Anche l\'abilità leader dell\'amico vale per tutta la squadra.', en: 'No friend: put a unit in the friend\'s spot (slot 4 at first; with "Change Position" you can move it anywhere). The friend\'s leader skill also works for the whole team.', es: 'Sin amigo: pon una unidad en el puesto del amigo (al principio el puesto 4; con "Cambiar posición" puedes moverlo donde quieras). La habilidad de líder del amigo también vale para todo el equipo.', fr: 'Pas d\'ami : mettez une unité à la place de l\'ami (la place 4 au début ; avec "Changer de place" vous pouvez la déplacer). La compétence de chef de l\'ami compte aussi pour toute l\'équipe.', 'zh-CN': '没有好友：在好友的位置放一个单位（一开始是4号位；用“更换位置”可以移到任何位置）。好友的队长技能也对全队有效。', ja: 'フレンドなし：フレンドの位置にユニットを置いてください（最初は4番。「配置変更」で好きな位置に動かせます）。フレンドのリーダースキルもチーム全体に有効です。' },
    leaderSkill: { it: 'Abilità leader di {name}:', en: '{name} leader skill:', es: 'Habilidad de líder de {name}:', fr: 'Compétence de chef de {name} :', 'zh-CN': '{name} 的队长技能：', ja: '{name}のリーダースキル：' },
    friendSkill: { it: "Abilità leader dell'amico {name}:", en: 'Friend {name} leader skill:', es: 'Habilidad de líder del amigo {name}:', fr: "Compétence de chef de l'ami {name} :", 'zh-CN': '好友 {name} 的队长技能：', ja: 'フレンド{name}のリーダースキル：' },
    elements: { it: 'Elementi: {list}.', en: 'Elements: {list}.' },
    strong: { it: 'Fanno più danni contro i nemici di: {list}.', en: 'They deal more damage to enemies of: {list}.' },
    mono: { it: "Squadra di un solo elemento: va bene se l'abilità leader premia quell'elemento, ma soffre contro i nemici che lo battono.", en: 'Single-element team: good if the leader skill rewards that element, but it struggles against enemies strong against it.' },
    rainbow: { it: 'Tanti elementi diversi: molte abilità leader danno bonus quando la squadra ha 3, 4 o più elementi diversi.', en: 'Many different elements: many leader skills give bonuses when the team has 3, 4 or more different elements.' },
    roleOk: { it: '{role}: {names}.', en: '{role}: {names}.' },
    heal: { it: 'Nessuna BB cura gli HP: aggiungi un\'unità la cui BB, SBB o UBB cura ("Recovers HP").', en: 'No BB heals HP: add a unit whose BB, SBB or UBB heals ("Recovers HP").' },
    bbfill: { it: 'Nessuna BB riempie la barra BB: le BB delle altre unità arriveranno più lentamente.', en: 'No BB fills the BB gauge: the other units will get their BB more slowly.' },
    mitig: { it: 'Nessuna BB riduce i danni: contro i boss forti serve un\'unità con "Reduces damage taken".', en: 'No BB reduces damage: against strong bosses you need a unit with "Reduces damage taken".' },
    atk: { it: "Nessuna BB aumenta l'ATK: un aumento di ATK dalla BB (si somma a quello dell'abilità leader) fa crescere molto i danni di tutta la squadra.", en: "No BB boosts ATK: an ATK boost from a BB (it adds to the leader skill one) raises the damage of the whole team a lot." },
    twice: { it: '{role} arriva dalle BB di più unità ({names}): nel gioco lo stesso tipo di aumento delle BB non si somma, quindi una di loro potrebbe fare un altro ruolo.', en: '{role} comes from the BBs of several units ({names}): in the game the same kind of BB boost does not stack, so one of them could take another role.' },
    hitsInfo: { it: 'Colpi dell\'attacco normale: {n} in tutto. Più colpi vuol dire più Spark e più CB per riempire la barra BB. I più veloci: {names}.', en: 'Normal attack hits: {n} in total. More hits means more Sparks and more BC to fill the BB gauge. The fastest: {names}.' }
};
const ROLE_NAMES = {
    heal: { it: 'Cura', en: 'Healing' },
    bbfill: { it: 'Riempie la barra BB', en: 'BB gauge fill' },
    mitig: { it: 'Riduzione dei danni', en: 'Damage reduction' },
    atk: { it: 'Aumento ATK', en: 'ATK boost' },
    status: { it: 'Protezione dagli stati alterati', en: 'Status protection' },
    spark: { it: 'Danni Spark in più', en: 'Spark damage boost' },
    crit: { it: 'Colpi critici', en: 'Critical hits' },
    element: { it: 'Aggiunge elementi', en: 'Adds elements' },
    debuff: { it: 'Indebolisce i nemici', en: 'Weakens enemies' }
};

/* GUIDA (testo fisso) */
const GUIDE = [
    {
        title: { it: '1. Leader e amico', en: '1. Leader and friend' },
        text: {
            it: "Nel gioco la squadra ha 5 unità tue e 1 unità di un amico. Valgono solo due abilità leader: quella del tuo leader e quella dell'amico. Scegli due abilità leader che si aiutano (per esempio una che aumenta l'ATK e una che aumenta gli HP o riempie la barra BB), non due uguali.",
            en: 'In the game the team has 5 of your units and 1 unit from a friend. Only two leader skills count: your leader\'s and your friend\'s. Pick two leader skills that help each other (for example one that boosts ATK and one that boosts HP or fills the BB gauge), not two identical ones.'
        }
    },
    {
        title: { it: '2. I ruoli: ognuno fa una cosa diversa', en: '2. Roles: everyone does something different' },
        text: {
            it: "Una squadra forte ha unità con compiti diversi: chi cura gli HP, chi riempie la barra BB (così le BB arrivano prima), chi riduce i danni presi, chi aumenta l'ATK. Nel gioco lo stesso tipo di aumento non si somma: due unità che aumentano l'ATK valgono come una sola, quindi meglio ruoli diversi.",
            en: 'A strong team has units with different jobs: someone heals HP, someone fills the BB gauge (so BBs come sooner), someone reduces damage taken, someone boosts ATK. In the game the same kind of boost does not stack: two units boosting ATK count as one, so different roles are better.'
        }
    },
    {
        title: { it: '3. Elementi', en: '3. Elements' },
        text: {
            it: "Fuoco batte Terra, Terra batte Tuono, Tuono batte Acqua, Acqua batte Fuoco; Luce e Oscurità si battono a vicenda. Contro un nemico debole al tuo elemento fai più danni. Alcune BB aggiungono elementi all'attacco di tutta la squadra: così colpisci il punto debole anche con unità di un altro elemento.",
            en: 'Fire beats Earth, Earth beats Thunder, Thunder beats Water, Water beats Fire; Light and Dark beat each other. Against an enemy weak to your element you deal more damage. Some BBs add elements to the whole team\'s attack, so you hit weak points even with units of another element.'
        }
    },
    {
        title: { it: '4. Combo e Spark', en: '4. Combos and Sparks' },
        text: {
            it: "Quando i colpi di due unità arrivano sullo stesso nemico nello stesso momento fanno uno Spark: più danni e più cristalli. Le unità con tanti colpi (combo) fanno più Spark e riempiono di più la barra BB. Mettere vicine unità con attacchi di durata simile aiuta a fare Spark.",
            en: "When the hits of two units land on the same enemy at the same moment they make a Spark: more damage and more crystals. Units with many hits (combos) spark more and fill the BB gauge more. Using units with similar attack timing helps you spark."
        }
    },
    {
        title: { it: '5. Tipi e imp', en: '5. Types and imps' },
        text: {
            it: "Ogni unità ha un tipo: Lord è equilibrato, Anima ha più HP e meno REC, Breaker più ATK e meno DEF, Guardian più DEF e meno ATK, Oracle più REC e meno HP. Gli imp aumentano HP, ATK, DEF e REC: con \"Imp al massimo\" vedi quanto cresce la tua squadra.",
            en: 'Every unit has a type: Lord is balanced, Anima has more HP and less REC, Breaker more ATK and less DEF, Guardian more DEF and less ATK, Oracle more REC and less HP. Imps raise HP, ATK, DEF and REC: with "Max imps" you see how much your team grows.'
        }
    },
    {
        title: { it: '6. Una squadra di esempio', en: '6. An example team' },
        text: {
            it: "1 unità che cura e riduce i danni, 1 che riempie la barra BB, 1 che aumenta l'ATK, 2-3 unità con tanti colpi che fanno danni, e un amico con un'abilità leader che aiuta quella del tuo leader. Poi guarda i consigli qui sopra: ti dicono cosa manca alla tua squadra.",
            en: '1 unit that heals and reduces damage, 1 that fills the BB gauge, 1 that boosts ATK, 2-3 units with many hits that deal damage, and a friend whose leader skill helps your leader\'s. Then check the tips above: they tell you what your team is missing.'
        }
    }
];

/* ---------- stato ---------- */
let units = [];
const unitById = new Map();
let battle = {};
const team = {
    slots: [null, null, null, null, null, null],   // { id, type }
    leader: -1,
    friend: -1,
    imp: false,
    bg: '',
    enemies: []
};
let pickSlot = -1;
let sceneRun = null;   // animazioni del dungeon dello sfondo

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (window.SiteLang && window.SiteLang.get()) || 'it';
function tx(obj, vars) {
    if (!obj) return '';
    const l = lang();
    let s = obj[l] || obj.en || obj.it || '';
    if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
}
// testo nella lingua scelta: se è solo in inglese, lo traduce Google (niente "notranslate")
function txClass(obj) {
    const l = lang();
    return obj && obj[l] ? 'notranslate' : '';
}
function siteT(key, fallback) {
    return (window.SiteLang && window.SiteLang.t) ? window.SiteLang.t(key) : (fallback || key);
}
const num = v => (typeof v === 'number' ? v : parseInt(String(v || '').replace(/[^\d-]/g, ''), 10) || 0);
const fmt = n => Number(n || 0).toLocaleString('en-US');

/* ---------- dati delle unità ---------- */
function unitName(u) {
    const n = u.names || {};
    return String(n[lang()] || u.name || n.en || u.realId).replace(/,/g, '').trim();
}

function hasSkillContent(skill) {
    if (!skill) return false;
    const has = v => v && (typeof v === 'string' ? v.trim() && v.trim() !== '---' : Object.values(v).some(x => x && String(x).trim()));
    return has(skill.name) || has(skill.desc);
}

function elementKey(u) {
    return String(u && u.element || '').replace(/^Element\s+/i, '').trim().toLowerCase();
}

const statIsEmpty = v => v === undefined || v === null || String(v).trim() === '' || String(v).trim() === '---';

// come nella lista unità: le statistiche scritte in units.json vincono, quelle dei dati del gioco riempiono i buchi
function baseStats(u, type) {
    const b = battle[u.id] || {};
    const fromJson = u.stats && u.stats[type];
    const fromBattle = b.stats && b.stats[type];
    const s = {};
    ['hp', 'atk', 'def', 'rec'].forEach(k => {
        const j = fromJson && fromJson[k];
        s[k] = !statIsEmpty(j) ? num(j) : num(fromBattle && fromBattle[k]);
    });
    return s;
}

function unitStats(u, type, slot) {
    const s = baseStats(u, type);
    const b = battle[u.id] || {};
    if (team.imp && b.imp) ['hp', 'atk', 'def', 'rec'].forEach(k => { s[k] += num(b.imp[k]); });
    // Omni+ (scelto nella finestra delle abilità SP)
    if (slot && slot.op) { const g = omniPlusStats(slot); ['hp', 'atk', 'def', 'rec'].forEach(k => { s[k] += g[k]; }); }
    return s;
}

function availableTypes(u) {
    const list = TYPES.filter(type => baseStats(u, type).hp > 0);
    return list.length ? list : ['base'];
}

function skillDesc(u, key) {
    const s = u.skills && u.skills[key];
    if (!s || !s.desc) return { text: '', en: '' };
    const en = s.desc.en || '';
    const loc = s.desc[lang()] || '';
    return { text: loc || en, en, localized: !!loc };
}

function skillName(u, key) {
    const s = u.skills && u.skills[key];
    return s && s.name ? (s.name[lang()] || s.name.en || '') : '';
}

function burstLevel(u) {
    const b = battle[u.id] || {};
    if (b.ubb || skillDesc(u, 'ubb').en) return 'ubb';
    if (b.sbb || skillDesc(u, 'sbb').en) return 'sbb';
    return 'bb';
}

function idleSrc(u) {
    const a = u.animations || {};
    return pickAnimationSrc(a.idle || '') || pickAnimationSrc(a.default || '');
}

/* ==========================================================================
   ABILITÀ SP (unità Omni e Dream Evolution), come nel gioco
   I dati sono gli stessi della scheda delle unità: data/unit-sp.json
     "830137": [ [categoria, costo in SP, descrizione in inglese, posizione dell'abilità richiesta (-1 = nessuna)], ... ]
   Traduzioni: data/sp-text/<lingua>.json  { "testo inglese": "traduzione" }
   Si scelgono con il bottone "SP" nell'elenco della squadra. Quelle scelte contano in battaglia:
   - aumenti dei parametri, Spark, critici, riduzioni dei danni, barra BB, cure... = come una extra skill dell'unità
   - "Adds ... effect to BB/SBB/UBB" = l'effetto si aggiunge quando l'unità usa quella BB
   - "Enhances ...", "Allows ... to last", "from 40% to 60%"... = solo scritte (il gioco non dice di quanto)
   Limite: 100 SP. Le unità Omni possono avere Omni+ (+5, +5, +10 SP = fino a 120) che alza anche le statistiche.
   Nell'indirizzo della pagina: sp=<abilità scelte in base 36>.<livello Omni+>,...  (una voce per posto)
   ========================================================================== */
const SP_DATA_URL = '../data/unit-sp.json';
const SP_TEXT_URL = l => `../data/sp-text/${l}.json`;
const SP_LIMIT = 100;
// Omni+: quanto dà ogni livello (come nella scheda delle unità); i livelli si sommano
const OMNI_PLUS = [
    { sp: 5, hp: 150, atk: 60, def: 60, rec: 60 },
    { sp: 5, hp: 300, atk: 120, def: 120, rec: 120 },
    { sp: 10, hp: 450, atk: 180, def: 180, rec: 180 }
];
const SP_CATEGORY_ORDER = ['param', 'attack', 'spark', 'critical', 'reduction', 'bbgauge', 'heal', 'ailres', 'ailinf', 'drop', 'special'];
const SP_CATEGORIES = {
    param: { it: 'Potenziamento parametri', en: 'Parameter Boost', es: 'Mejora de parámetros', fr: 'Bonus de paramètres', 'zh-CN': '能力提升', ja: 'ステアップ系' },
    attack: { it: 'Potenziamento attacco', en: 'Attack Boost', es: 'Mejora de ataque', fr: "Bonus d'attaque", 'zh-CN': '攻击强化', ja: '攻撃強化系' },
    spark: { it: 'Scintilla', en: 'Spark', es: 'Chispa', fr: 'Étincelle', 'zh-CN': '火花', ja: 'スパーク系' },
    critical: { it: 'Colpo critico', en: 'Critical Hit', es: 'Golpe crítico', fr: 'Coup critique', 'zh-CN': '暴击', ja: 'クリティカル系' },
    reduction: { it: 'Riduzione danni', en: 'Damage Reduction', es: 'Reducción de daño', fr: 'Réduction des dégâts', 'zh-CN': '伤害减轻', ja: 'ダメージ軽減系' },
    bbgauge: { it: 'Barra BB', en: 'BB Gauge', es: 'Barra de BB', fr: 'Jauge de BB', 'zh-CN': 'BB槽', ja: 'ＢＢゲージ系' },
    heal: { it: 'Recupero PS', en: 'HP Recovery', es: 'Recuperación de PV', fr: 'Récupération de PV', 'zh-CN': 'HP回复', ja: 'ＨＰ回復系' },
    ailres: { it: 'Resistenza alle anomalie', en: 'Ailment Resistance', es: 'Resistencia a estados', fr: 'Résistance aux altérations', 'zh-CN': '异常抗性', ja: '異常耐性系' },
    ailinf: { it: 'Infliggere anomalie', en: 'Ailment Infliction', es: 'Infligir estados', fr: 'Infliger des altérations', 'zh-CN': '附加异常状态', ja: '状態異常付与系' },
    drop: { it: 'Ricompense', en: 'Drops', es: 'Botín', fr: 'Butin', 'zh-CN': '掉落', ja: 'ドロップ系' },
    special: { it: 'Speciale', en: 'Special', es: 'Especial', fr: 'Spécial', 'zh-CN': '特殊', ja: '特殊' }
};
const SP_T = {
    title: { it: 'Abilità SP', en: 'SP Enhancements', es: 'Mejoras SP', fr: 'Améliorations SP', 'zh-CN': 'SP强化', ja: 'SP強化' },
    button: { it: 'Abilità SP (potenziamenti dell\'unità)', en: 'SP Enhancements (unit upgrades)', es: 'Mejoras SP (mejoras de la unidad)', fr: "Améliorations SP (bonus de l'unité)", 'zh-CN': 'SP强化（单位强化）', ja: 'SP強化（ユニット強化）' },
    used: { it: 'SP usati', en: 'SP used', es: 'SP usados', fr: 'SP utilisés', 'zh-CN': '已用SP', ja: '使用SP' },
    hint: {
        it: 'Tocca un\'abilità per sceglierla o toglierla. Quelle scelte contano in battaglia e nelle statistiche. Se un\'abilità ne richiede un\'altra, viene scelta anche quella.',
        en: 'Tap an enhancement to pick it or remove it. The ones you pick count in battle and in the stats. If an enhancement needs another one, that one is picked too.',
        es: 'Toca una mejora para elegirla o quitarla. Las elegidas cuentan en la batalla y en las estadísticas. Si una mejora necesita otra, también se elige.',
        fr: "Touchez une amélioration pour la choisir ou l'enlever. Celles choisies comptent en combat et dans les stats. Si une amélioration en demande une autre, celle-ci est choisie aussi.",
        'zh-CN': '点击强化项即可选择或取消。选中的强化会计入战斗和能力值。如果某项需要另一项，会一起选择。',
        ja: '強化をタップして選択・解除します。選んだ強化はバトルとステータスに反映されます。前提の強化が必要な場合は一緒に選ばれます。'
    },
    omni: { it: 'Livello', en: 'Level', es: 'Nivel', fr: 'Niveau', 'zh-CN': '等级', ja: 'レベル' },
    omniGain: { it: 'limite {sp} SP · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}', en: 'SP limit {sp} · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}', es: 'límite {sp} SP · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}', fr: 'limite {sp} SP · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}', 'zh-CN': 'SP上限 {sp} · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}', ja: 'SP上限 {sp} · HP +{hp} · ATK +{atk} · DEF +{def} · REC +{rec}' },
    requires: { it: 'Richiede', en: 'Requires', es: 'Requiere', fr: 'Nécessite', 'zh-CN': '需要', ja: '必要' },
    noRoom: { it: 'SP non bastano', en: 'Not enough SP', es: 'No hay SP suficientes', fr: 'Pas assez de SP', 'zh-CN': 'SP不足', ja: 'SP不足' },
    textOnly: { it: 'solo scritto: non calcolato in battaglia', en: 'text only: not counted in battle', es: 'solo texto: no cuenta en la batalla', fr: 'texte seulement : non compté en combat', 'zh-CN': '仅文字：战斗中不计算', ja: '説明のみ：バトルでは計算されません' },
    clear: { it: 'Togli tutte', en: 'Remove all', es: 'Quitar todas', fr: 'Tout enlever', 'zh-CN': '全部取消', ja: 'すべて解除' },
    done: { it: 'Fatto', en: 'Done', es: 'Listo', fr: 'Terminé', 'zh-CN': '完成', ja: '完了' },
    close: { it: 'Chiudi', en: 'Close', es: 'Cerrar', fr: 'Fermer', 'zh-CN': '关闭', ja: '閉じる' }
};
let spData = {};
const spTextCache = {};
let spTr = {};                  // traduzioni delle descrizioni nella lingua della pagina
let spOpen = -1;                // posto della squadra con la finestra SP aperta

function spList(u) {
    const list = u && spData[String(u.realId)];
    return list && list.length ? list : null;
}
const isOmni = u => /^omni$/i.test(String(u && u.rarity || '').trim());

function spLimit(slot) {
    let lim = SP_LIMIT;
    for (let k = 0; k < (slot && slot.op || 0); k++) lim += OMNI_PLUS[k].sp;
    return lim;
}
function spUsed(slot, list) {
    if (!slot || !slot.sp || !list) return 0;
    return slot.sp.reduce((t, n) => t + (list[n] ? Number(list[n][1]) || 0 : 0), 0);
}
// statistiche in più di Omni+ (livelli sommati)
function omniPlusStats(slot) {
    const out = { hp: 0, atk: 0, def: 0, rec: 0 };
    for (let k = 0; k < (slot && slot.op || 0); k++) Object.keys(out).forEach(s => { out[s] += OMNI_PLUS[k][s]; });
    return out;
}
// l'abilità e quelle che richiede (a catena)
function spChain(list, n) {
    const out = [];
    let k = n;
    while (k >= 0 && list[k] && !out.includes(k)) { out.push(k); k = Number(list[k][3]); }
    return out;
}

// testo da mostrare (tradotto se c'è la traduzione) e se è già tradotto
function spTextOf(en) {
    const l = lang();
    return { text: (l !== 'en' && spTr[en]) || en, done: l === 'en' || !!spTr[en] };
}
function spTextHtml(text) {
    return String(text || '').split(/<br\s*\/?>/i).map(esc).join('<br>');
}
async function loadSpLang() {
    const l = lang();
    if (l === 'en') { spTr = {}; return; }
    if (!spTextCache[l]) spTextCache[l] = fetch(SP_TEXT_URL(l)).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
    const tr = await spTextCache[l];
    if (lang() !== l) return;
    spTr = tr || {};
    if (spOpen >= 0) renderSpDialog();
    renderEffects();
}

/* ---------- cosa fa in battaglia un'abilità SP ---------- */
const spFxCache = new Map();
// abilità che cambiano un effetto senza dire di quanto: si leggono soltanto
// (anche "... BB/SBB's ... effect", "LS's ...": cambiano un effetto che l'unità ha già)
const SP_TEXT_ONLY = /^\s*(?:further\s+)?enhance[sd]?\b|^\s*allows?\b|^\s*activates?\b|^\s*replaces?\b|^\s*removes?\s+(?:bb|sbb|ubb|ls|es)\b|\b(?:bb|sbb|ubb|ls|es)(?:\/(?:bb|sbb|ubb))*'s\b|\d+(?:\.\d+)?%[^%]*?\bto\s+\d+(?:\.\d+)?%|\bfrom\s+\d+(?:\.\d+)?%?\s+to\s+\d+/i;
const SP_ADD_RX = /^\s*adds?\s+(?:an?\s+)?(.+?)\s*(?:effects?\s+)?to\s+(?:own\s+)?(bb\/sbb\/ubb|bb\/sbb|sbb\/ubb|bb\/ubb|bb and sbb|bb|sbb|ubb)\b\s*(?:\(([^)]*)\))?\s*\.?\s*$/i;
const SP_ADD_RX2 = /^\s*add to (bb\/sbb\/ubb|bb\/sbb|sbb\/ubb|bb\/ubb|bb|sbb|ubb)\s*\((.*)\)\s*\.?\s*$/i;
// "Adds ... effect to LS" / "Add to LS (...)": vale come l'abilità leader (solo se l'unità è leader o amico); "to ES" = extra skill
const SP_SKILL_RX = /^\s*adds?\s+(?:an?\s+)?(.+?)\s*(?:effects?\s+)?to\s+(?:own\s+)?(ls|leader skill|es|extra skill)\b\s*(?:\(([^)]*)\))?\s*\.?\s*$/i;
const SP_SKILL_RX2 = /^\s*add to (ls|leader skill|es|extra skill)\s*\((.*)\)\s*\.?\s*$/i;
// "huge Atk, Def boost for 3 turns" -> "boosts huge Atk, Def for 3 turns" (come scrivono le BB)
function spInner(t) {
    return String(t).replace(/^(\s*(?:(?:probable|slight|great|huge|enormous|considerable|massive|powerful|incredible|hugely|greatly|enormously|considerably)\s+)*)((?:(?:atk|def|rec|max hp|hp)(?:,?\s*(?:and\s+|&\s+)?)?)+)\s+boosts?\b/i, 'boosts $1$2');
}
function spParse(desc) {
    if (spFxCache.has(desc)) return spFxCache.get(desc);
    let out = [];
    // le note dopo un a capo ("(Prerequisite: ...)") non sono effetti
    const d = String(desc || '').split(/<br\s*\/?>/i).filter(t => !/^\s*\(?\s*prerequisite/i.test(t)).join(' & ')
        .replace(/(atk|def|rec) (?:reducing|reduction) effects? negation/gi, '$1 reduction negation')
        .replace(/reducing effects?/gi, 'reduction effects')
        .replace(/def ignore effects? negation/gi, 'negates def ignore')
        .trim();
    if (d && !SP_TEXT_ONLY.test(d)) {
        try {
            let what = null, which = null, skill = null, m = d.match(SP_ADD_RX);
            if (m) { what = m[1] + (m[3] ? ` (${m[3]})` : ''); which = m[2]; }
            else if ((m = d.match(SP_ADD_RX2))) { what = m[2]; which = m[1]; }
            else if ((m = d.match(SP_SKILL_RX))) { skill = m[2]; what = m[1] + (m[3] ? ` (${m[3]})` : ''); }
            else if ((m = d.match(SP_SKILL_RX2))) { skill = m[1]; what = m[2]; }
            if (skill) {
                // aggiunto all'abilità leader: lo prendono tutti, ma solo se l'unità è leader o amico
                const toLs = /^l/i.test(skill);
                out = flatFx(parseSkillFx(spInner(what))).filter(f => f.k !== 'onburst' && f.k !== 'attack' && f.k !== 'attackmod')
                    .map(f => (toLs ? Object.assign({}, f, { spLs: true }) : f));
            } else if (what) {
                // "Adds ... effect to BB/SBB": l'effetto si aggiunge quando l'unità usa quella BB (anche un attacco in più)
                const inner = flatFx(parseSkillFx(spInner(what))).filter(f => f.k !== 'onburst');
                if (inner.length) out = [{ k: 'onburst', bursts: which.toLowerCase().split(/\/| and /), fx: inner }];
            } else {
                out = flatFx(parseSkillFx(d)).filter(f => f.k !== 'attack' && f.k !== 'attackmod');
            }
        } catch (err) { out = []; }
    }
    spFxCache.set(desc, out);
    return out;
}
// effetti di un'abilità SP. "Raises Spark damage boost from 50% to 70%" (con l'abilità richiesta che dà il 50%)
// = lo stesso effetto dell'abilità richiesta, con la differenza (+20%)
function spItemFx(list, n) {
    const r = list && list[n];
    if (!r) return [];
    const own = spParse(r[2]);
    if (own.length) return own;
    const m = String(r[2]).match(/(\d+(?:\.\d+)?)%[^%]*?\bto\s+(\d+(?:\.\d+)?)%/i);
    let k = Number(r[3]);
    if (!m || k < 0) return [];
    let fx = [];
    const seen = new Set();
    while (k >= 0 && list[k] && !seen.has(k) && !(fx = spParse(list[k][2])).length) { seen.add(k); k = Number(list[k][3]); }
    const delta = +m[2] - +m[1];
    if (!(delta > 0)) return [];
    return fx.filter(f => typeof f.v === 'number' && f.k !== 'onburst').map(f => Object.assign({}, f, { v: delta }));
}
// effetti delle abilità SP scelte per un posto della squadra
function spFx(k) {
    const s = team.slots[k];
    const list = s && s.sp && s.sp.length ? spList(unitById.get(s.id)) : null;
    if (!list) return [];
    const out = [];
    s.sp.forEach(n => spItemFx(list, n).forEach(f => out.push(f)));
    return out;
}

// abilità SP valide per l'unità del posto (richieste presenti, limite rispettato)
function spSanitize(slot) {
    if (!slot) return;
    const u = unitById.get(slot.id);
    const list = spList(u);
    slot.op = isOmni(u) ? Math.max(0, Math.min(3, slot.op | 0)) : 0;
    if (!list) { slot.sp = []; return; }
    let sel = [...new Set((slot.sp || []).filter(n => Number.isInteger(n) && n >= 0 && n < list.length))];
    // senza l'abilità richiesta non si può avere
    let changed = true;
    while (changed) {
        changed = false;
        sel = sel.filter(n => {
            const need = Number(list[n][3]);
            if (need >= 0 && !sel.includes(need)) { changed = true; return false; }
            return true;
        });
    }
    sel.sort((a, b) => a - b);
    // oltre il limite: si tolgono le ultime (con quelle che le richiedono)
    const lim = spLimit(slot);
    while (sel.length && sel.reduce((t, n) => t + (Number(list[n][1]) || 0), 0) > lim) {
        const last = sel[sel.length - 1];
        sel = sel.filter(n => n !== last && !spChain(list, n).includes(last));
    }
    slot.sp = sel;
}

// indirizzo: abilità scelte = bit in base 36 (abilità 0 = 1, abilità 1 = 2, ...), poi ".livello Omni+"
function spToUrl(slot) {
    if (!slot) return '';
    const mask = (slot.sp || []).reduce((t, n) => t + Math.pow(2, n), 0);
    if (!mask && !slot.op) return '';
    return (mask ? mask.toString(36) : '0') + (slot.op ? '.' + slot.op : '');
}
function spFromUrl(slot, text) {
    if (!slot || !text) return;
    const [m, op] = String(text).split('.');
    const mask = parseInt(m, 36) || 0;
    const sel = [];
    for (let n = 0; n < 40 && Math.pow(2, n) <= mask; n++) if (Math.floor(mask / Math.pow(2, n)) % 2 === 1) sel.push(n);
    slot.sp = sel;
    slot.op = parseInt(op, 10) || 0;
    spSanitize(slot);
}

/* ---------- finestra delle abilità SP (sopra all'elenco della squadra) ---------- */
function ensureSpDialog() {
    let box = $('spDialog');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'spDialog';
    box.className = 'picker team-dialog sp-dialog';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<div class="picker-box team-dialog-box sp-box" role="dialog" aria-modal="true" aria-labelledby="spTitle">
            <div class="picker-head">
                <h3 id="spTitle" class="notranslate"></h3>
                <button type="button" class="picker-close" data-sp="close">&times;</button>
            </div>
            <div id="spTop" class="sp-top"></div>
            <div id="spBody" class="team-dialog-body sp-body"></div>
            <div class="team-dialog-foot sp-foot">
                <button type="button" class="team-btn notranslate" data-sp="clear"></button>
                <button type="button" class="team-btn is-gold notranslate" data-sp="close"></button>
            </div>
        </div>`;
    document.body.appendChild(box);
    box.addEventListener('click', e => {
        if (e.target === box) { closeSpDialog(); return; }
        const btn = e.target.closest('[data-sp], [data-sp-n]');
        if (!btn || btn.disabled) return;
        if (btn.dataset.spN != null) spToggle(spOpen, +btn.dataset.spN);
        else if (btn.dataset.sp === 'close') closeSpDialog();
        else if (btn.dataset.sp === 'clear') { const s = team.slots[spOpen]; if (s) { s.sp = []; spChanged(); } }
    });
    box.addEventListener('change', e => {
        const sel = e.target.closest('select[data-sp="op"]');
        const s = team.slots[spOpen];
        if (!sel || !s) return;
        s.op = +sel.value || 0;
        spSanitize(s);
        spChanged();
    });
    return box;
}

function openSpDialog(i) {
    const s = team.slots[i];
    if (!s || !spList(unitById.get(s.id))) return;
    const box = ensureSpDialog();
    spOpen = i;
    renderSpDialog();
    box.classList.add('is-open');
    box.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dialog-open');
    $('spBody').scrollTop = 0;
}

function closeSpDialog() {
    const box = $('spDialog');
    if (!box || spOpen < 0) return;
    spOpen = -1;
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    if (!openDialog) document.body.classList.remove('dialog-open');
}

function spToggle(i, n) {
    const s = team.slots[i];
    const list = s && spList(unitById.get(s.id));
    if (!list || !list[n]) return;
    const sel = new Set(s.sp || []);
    if (sel.has(n)) {
        // si toglie anche quello che la richiede
        list.forEach((r, k) => { if (sel.has(k) && spChain(list, k).includes(n)) sel.delete(k); });
    } else {
        const need = spChain(list, n).filter(k => !sel.has(k));
        const cost = need.reduce((t, k) => t + (Number(list[k][1]) || 0), 0);
        if (spUsed(s, list) + cost > spLimit(s)) return;
        need.forEach(k => sel.add(k));
    }
    s.sp = [...sel].sort((a, b) => a - b);
    spChanged();
}

// abilità cambiate: statistiche, effetti, elenco della squadra, indirizzo
function spChanged() {
    renderAll();
    if (spOpen >= 0) renderSpDialog();
}

function renderSpDialog() {
    const i = spOpen;
    const s = team.slots[i];
    const u = s && unitById.get(s.id);
    const list = spList(u);
    if (!list) { closeSpDialog(); return; }
    const used = spUsed(s, list), lim = spLimit(s);
    $('spTitle').textContent = tx(SP_T.title);
    const box = $('spDialog');
    box.querySelector('.picker-close').setAttribute('aria-label', tx(SP_T.close));
    box.querySelector('[data-sp="clear"]').textContent = tx(SP_T.clear);
    box.querySelector('[data-sp="clear"]').disabled = !used;
    box.querySelector('.sp-foot [data-sp="close"]').textContent = tx(SP_T.done);
    // in alto: unità, SP usati, livello Omni+
    let omni = '';
    if (isOmni(u)) {
        const opts = [0, 1, 2, 3].map(k => `<option value="${k}"${k === (s.op || 0) ? ' selected' : ''}>${k ? 'Omni+' + k : 'Omni'}</option>`).join('');
        const g = omniPlusStats(s);
        const gain = s.op ? tx(SP_T.omniGain, { sp: lim, hp: fmt(g.hp), atk: fmt(g.atk), def: fmt(g.def), rec: fmt(g.rec) }) : '';
        omni = `<label class="sp-omni"><span>${esc(tx(SP_T.omni))}</span><select data-sp="op" class="te-type notranslate">${opts}</select></label>${gain ? `<span class="sp-omni-gain">${esc(gain)}</span>` : ''}`;
    }
    const pct = Math.min(100, used / lim * 100);
    $('spTop').innerHTML = `<div class="sp-unit">
            <img class="te-thumb" src="${esc(u.image || '')}" alt="" loading="lazy" draggable="false">
            <span class="sp-unit-main">
                <b class="sp-unit-name notranslate">${esc(unitName(u))}</b>
                <span class="sp-meter-row notranslate"><span class="sp-meter"><span style="width:${pct.toFixed(1)}%"></span></span><b class="sp-count${used >= lim ? ' is-full' : ''}">${esc(tx(SP_T.used))}: ${used} / ${lim}</b></span>
            </span>
        </div>
        <div class="sp-tools notranslate">${omni}</div>
        <p class="sp-hint ${txClass(SP_T.hint)}">${esc(tx(SP_T.hint))}</p>`;
    // abilità divise per tipo
    const sel = new Set(s.sp || []);
    const groups = SP_CATEGORY_ORDER.map(cat => {
        const items = list.map((r, n) => ({ r, n })).filter(x => x.r[0] === cat);
        if (!items.length) return '';
        const rows = items.map(({ r, n }) => {
            const on = sel.has(n);
            const need = spChain(list, n).filter(k => !sel.has(k));
            const cost = need.reduce((t, k) => t + (Number(list[k][1]) || 0), 0);
            const room = on || used + cost <= lim;
            const t = spTextOf(r[2]);
            const dep = Number(r[3]) >= 0 && list[r[3]] ? spTextOf(list[r[3]][2]) : null;
            const req = dep ? `<small class="sp-req"><span class="notranslate">${esc(tx(SP_T.requires))}:</span> <span${dep.done ? ' class="notranslate"' : ''}>${spTextHtml(dep.text)}</span></small>` : '';
            const only = spItemFx(list, n).every(f => FX_SHOW_ONLY.includes(f.k)) ? `<small class="sp-only ${txClass(SP_T.textOnly)}">${esc(tx(SP_T.textOnly))}</small>` : '';
            const full = !room ? `<small class="sp-full ${txClass(SP_T.noRoom)}">${esc(tx(SP_T.noRoom))}</small>` : '';
            return `<button type="button" class="sp-item${on ? ' is-on' : ''}" data-sp-n="${n}" aria-pressed="${on}"${room ? '' : ' disabled'}>
                    <span class="sp-check" aria-hidden="true"></span>
                    <span class="sp-cost notranslate">${esc(String(r[1]))} SP</span>
                    <span class="sp-desc"><span${t.done ? ' class="notranslate"' : ''}>${spTextHtml(t.text)}</span>${req}${only}${full}</span>
                </button>`;
        }).join('');
        return `<div class="sp-group"><h4 class="notranslate">${esc(tx(SP_CATEGORIES[cat]))}</h4><div class="sp-list">${rows}</div></div>`;
    }).join('');
    const body = $('spBody');
    const top = body.scrollTop;
    body.innerHTML = groups;
    body.scrollTop = top;
}

/* ---------- SFERE EQUIPAGGIATE ----------
   Ogni unità ha due posti per le sfere, di due tipi diversi (come nel gioco). Gli effetti delle sfere valgono
   per l'unità che le porta: statistiche, danni, barra BB, cure, riduzioni, effetti "quando ..." e quelli aggiunti alle BB.
   slot.sph = [sfera, sfera] scelte a mano ('' = posto vuoto); se manca, il sito mette da solo le sfere
   che servono alle abilità dell'unità ("when X is equipped").
   Dati: data/spheres.json. Testi ed effetti scritti: sphere-text.js. */
let SPH = null;                 // dati delle sfere (null = non ancora caricati)
let ST = null;                  // window.BFSPH (sphere-text.js)
let sphLoad = null;
let sphStarted = false;         // la squadra è già stata letta
let sphGender = null;           // sesso delle unità: id -> 'male' | 'female' | 'genderless'
const SPH_IMG = '../img/Sphere/';

function loadSph() {
    if (!sphLoad) {
        const text = new Promise(resolve => {
            if (window.BFSPH) { resolve(); return; }
            const s = document.createElement('script');
            s.src = '../sphere-text.js';
            s.onload = s.onerror = () => resolve();
            document.head.appendChild(s);
        });
        sphLoad = Promise.all([text, fetch('../data/spheres.json').then(r => (r.ok ? r.json() : null)).catch(() => null)]).then(([, d]) => {
            ST = window.BFSPH || null;
            if (!ST || !d) { sphLoad = null; return null; }
            sphGender = new Map();
            Object.keys(d._g || {}).forEach(k => String(d._g[k]).split(' ').forEach(id => sphGender.set(id, k)));
            delete d._g;
            SPH = d;
            sphAutoCache.clear();
            [...fxCache.keys()].filter(k => k.startsWith(SU_ID + ':')).forEach(k => fxCache.delete(k));
            // arrivate dopo la squadra (rete lenta): si aggiungono adesso; prima della squadra non si ridisegna
            // niente, altrimenti si salverebbe una squadra vuota al posto di quella dell'utente
            if (sphStarted) { actors.forEach((a, j) => { if (a) refreshMaxHp(j); }); renderAll(); }
            return d;
        });
    }
    return sphLoad;
}

// le sfere che chiedono le abilità di un'unità: [{ name, from: ['es', 'ls', ...] }]
const SPH_FROM = {
    es: { it: 'Extra skill', en: 'Extra skill', es: 'Habilidad extra', fr: 'Compétence extra', 'zh-CN': '额外技能', ja: 'エクストラスキル' },
    ls: { it: 'Abilità leader', en: 'Leader skill', es: 'Habilidad de líder', fr: 'Compétence de chef', 'zh-CN': '队长技能', ja: 'リーダースキル' },
    sp: { it: 'Abilità SP', en: 'SP enhancement', es: 'Mejora SP', fr: 'Amélioration SP', 'zh-CN': 'SP强化', ja: 'SP強化' },
    bb: { it: 'BB / SBB / UBB', en: 'BB / SBB / UBB', es: 'BB / SBB / UBB', fr: 'BB / SBB / UBB', 'zh-CN': 'BB / SBB / UBB', ja: 'BB / SBB / UBB' }
};
function unitSpheres(u) {
    const found = new Map();
    const add = (name, from) => {
        if (!found.has(name)) found.set(name, { name, from: [] });
        const x = found.get(name);
        if (!x.from.includes(from)) x.from.push(from);
    };
    const walk = (list, from) => list.forEach(f => {
        if (f.cond && f.cond.sphere && f.cond.sphere !== 'sphere') add(f.cond.sphere, from);
        if (f.fx) walk(f.fx, from);
    });
    if (!u) return [];
    // si legge la frase intera: così contano anche gli effetti che la battaglia non riconosce
    [['extra', 'es'], ['ls', 'ls'], ['bb', 'bb'], ['sbb', 'bb'], ['ubb', 'bb']].forEach(([k, from]) => {
        const d = String(skillDesc(u, k).en || '');
        for (const m of d.matchAll(/(?:when|if) ((?:(?!when |if ).)+?) (?:is |are )?equipped/ig)) add(m[1].replace(/^an? /i, '').trim(), from);
    });
    const list = spList(u);
    if (list) list.forEach((r, n) => walk(spItemFx(list, n), 'sp'));
    return [...found.values()];
}

// si può dare a un'unità? (non quelle dell'Avatar, né quelle mai uscite)
const sphUsable = id => !!(SPH && SPH[id] && SPH[id].t !== 99 && !SPH[id].u);
const sphFits = (id, other) => sphUsable(id) && (!other || SPH[id].t !== SPH[other].t);

// scelta automatica: le sfere che accendono le abilità dell'unità (al massimo due, di tipi diversi)
const sphAutoCache = new Map();
function sphAuto(u) {
    if (!SPH || !u) return ['', ''];
    if (!sphAutoCache.has(u.id)) {
        const got = [];
        const best = ids => ids.filter(id => sphFits(id, got[0])).sort((a, b) => SPH[b].r - SPH[a].r || a - b)[0];
        unitSpheres(u).forEach(({ name }) => {
            if (got.length > 1) return;
            const req = ST.condReq(name, SPH);
            if (ST.reqMet(req, got, SPH)) return;
            const id = best(req.ids) || (req.types.length ? best(Object.keys(SPH).filter(x => req.types.includes(SPH[x].t) && SPH[x].e && SPH[x].fx.length && SPH[x].fx.every(f => !f.c))) : '');
            if (id) got.push(id);
        });
        sphAutoCache.set(u.id, [got[0] || '', got[1] || '']);
    }
    return sphAutoCache.get(u.id);
}
function sphOf(slot) {
    if (!slot || !SPH || slot.id === SU_ID) return ['', ''];
    return slot.sph || sphAuto(unitById.get(slot.id));
}

// una condizione "con la sfera": vale se l'unità del posto "owner" ha la sfera giusta (o una del tipo giusto)
function sphereOn(c, owner) {
    if (!c || !c.sphere) return true;
    const s = owner != null && owner >= 0 ? team.slots[owner] : null;
    if (!s || !SPH) return true;
    const eq = sphOf(s);
    if (c.sphere === 'sphere') return eq.some(Boolean);
    const req = ST.condReq(c.sphere, SPH);
    return !req.ids.length && !req.types.length ? true : ST.reqMet(req, eq, SPH);
}

// nome della sfera chiesta da un'abilità, nella lingua del sito
function sphLabel(name) {
    if (!SPH) return name;
    const r = ST.condReq(name, SPH);
    return r.ids.length === 1 && !r.types.length ? ST.nameOf(SPH[r.ids[0]].n) : name;
}

/* ---------- effetti delle sfere -> effetti della battaglia ---------- */
const ALL_ELS = ['fire', 'water', 'earth', 'thunder', 'light', 'dark'];
const sphAvg = v => (Array.isArray(v) ? (v[0] + v[1]) / 2 : v);
// ogni effetto ricorda la sua scritta nelle 6 lingue (senza i turni e la condizione, scritti a parte)
function sphConvert(f) {
    const lab = f.dur || f.c || f.who ? Object.assign({}, f, { dur: undefined, c: undefined, who: undefined }) : f;
    return sphConvert0(f).map(x => { x.lab = lab; return x; });
}
function sphConvert0(f) {
    const c = f.c || {}, cond = {};
    if (c.hpAbove != null) cond.hpAbove = c.hpAbove;
    if (c.hpBelow != null) cond.hpBelow = c.hpBelow;
    if (c.bbOver != null) { if (c.bbOver >= 100) cond.bbFull = true; else cond.bbOver = c.bbOver; }
    if (c.guard != null) cond.onGuard = c.guard;
    if (c.crit != null) cond.onCrit = c.crit;
    ['bbBelow', 'firstTurns', 'elsCount', 'gender', 'utype', 'dmgTaken', 'dmgDealt', 'bcOver', 'hcOver', 'sparks', 'afterOd'].forEach(k => { if (c[k] != null) cond[k] = c[k]; });
    const base = {};
    if (Object.keys(cond).length) base.cond = cond;
    if (f.who) base.who = f.who;
    if (f.dur) base.dur = f.dur;
    if (f.els && f.k !== 'addel') base.els = f.els;
    if (f.ls) base.spLs = true;
    const mk = o => Object.assign({}, base, o);
    const chance = f.chance == null ? 100 : f.chance;
    const v = sphAvg(f.v);
    switch (f.k) {
        case 'stat': case 'selfdown': return [mk({ k: f.k, stats: f.stats, v })];
        case 'bbatk': return [mk(f.b ? { k: 'bbatk', v, b: f.b } : { k: 'bbatk', v })];
        case 'crit': case 'critdmg': case 'spark': case 'afflicted': case 'sparkbc': case 'sparkhc':
        case 'bcdrop': case 'hcdrop': case 'itemdrop': case 'zel': case 'karma': case 'hceff': case 'bbfill': case 'odfill': case 'od':
        case 'bbcost': case 'dr': case 'dr1': case 'drnormal': case 'critred': case 'sparkred': case 'dotred': case 'guard': case 'evasion':
        case 'target': case 'nocrit': case 'noelem': case 'nodefign': case 'stealth': return [mk({ k: f.k, v })];
        case 'bbcostup': return [mk({ k: 'bbcost', v: -v })];
        case 'dmgtaken': return [mk({ k: 'dr', v: -v })];
        case 'sparkcrit': return [mk({ k: 'sparkcrit', v, mult: 1 + f.d / 100 })];
        case 'elem': return [mk(f.de ? { k: 'elem', v, els: f.de } : { k: 'elem', v })];
        case 'hprelstat': return (f.v[0] ? [mk({ k: 'stat', stats: f.stats, v: f.v[0] })] : []).concat(mk({ k: 'hprelstat', stats: f.stats, v: f.v[1] - f.v[0], low: !!f.low }));
        case 'relstat': return [mk({ k: 'relstat', stats: f.stats, v, from: f.from })];
        case 'stack': return f.dec ? [mk({ k: 'stat', stats: f.stats, v, cond: Object.assign({ firstTurns: f.n }, cond) })] : [mk({ k: 'stack', stats: f.stats, v: v / f.n, cond: Object.assign({ upTo: f.n }, cond) })];
        case 'bbturn': return [mk({ k: 'bbturn', v: f.v })];
        case 'bbhit': case 'bbonhit': case 'bbspark': case 'bbcrit': case 'bbkill': return [mk({ k: f.k, v: f.v, chance })];
        case 'bbrefund': return [mk({ k: 'bbrefund', v, chance })];
        case 'bbguard': return [mk({ k: 'bc', v, cond: { guard: true } })];
        case 'bbguardhit': return [mk({ k: 'bbhit', v, cond: { guard: true }, chance: 100 })];
        case 'bbwin': case 'hpwin': case 'hpkill': return [mk({ k: f.k, v: f.v })];
        case 'bbtaken': case 'bbdealt': case 'bbhc': return [mk({ k: f.k, v: f.k === 'bbdealt' && !f.v ? 999 : v, n: f.n })];
        case 'hpturn': return [mk(f.full ? { k: 'hpturn', full: true } : { k: 'hpturn', v: 0, flat: f.v, rec: f.rec || 0 })];
        case 'heal': return [mk({ k: 'heal', flat: f.v, rec: f.rec || 0 })];
        case 'sparkheal': return [mk({ k: 'sparkheal', flat: Array.isArray(f.v) ? f.v : [f.v, f.v], chance })];
        case 'hitheal': case 'drain': case 'counter': return [mk({ k: f.k, v, chance })];
        case 'drchance': return [mk({ k: 'drchance', v, chance })];
        case 'drel': return [mk({ k: 'drel', v, els: f.de || ALL_ELS })];
        case 'elred': return [mk({ k: 'drel', v, els: ALL_ELS, weakOnly: true })];
        case 'immune': return [mk(f.ails ? { k: 'immune', ails: f.ails } : { k: 'immune' })];
        case 'ailres': return [mk({ k: 'ailres', v, ails: f.ails })];
        case 'nodebuff': return [mk({ k: 'nodebuff', stats: f.stats })];
        case 'ko': return [mk({ k: 'ko', v, times: f.n || 1, healPct: f.hp || 0 })];
        case 'counterail': return f.ails.map(x => mk({ k: 'counterail', ails: [x], chance }));
        case 'counterdebuff': return [mk({ k: 'counterdebuff', stats: f.stats, v, chance, turns: f.turns || 1 })];
        case 'atkdebuff': return [mk({ k: 'debuff', stats: f.stats, v, chance, turns: f.turns || 1, onAtk: true })];
        case 'defign': return [mk({ k: 'defign', chance })];
        case 'addel': return [mk({ k: 'addel', els: f.els })];
        case 'hits': return [mk({ k: 'morehits', n: f.n, d: f.d || 0 })];
        case 'hitall': return [mk({ k: 'hitall', chance })];
        case 'inflict':
            if (f.on === 'crit') return f.ails.map(x => mk({ k: 'critail', ails: [x], chance }));
            return f.ails.map(x => mk({ k: 'inflict', ails: [x], chance, onAtk: f.on === 'atk' }));
        case 'sparkvuln': return [mk({ k: 'sparkvuln', v, chance, turns: f.turns || 1 })];
        case 'vspark': return [mk({ k: 'vspark', v, chance, turns: f.turns || 1 })];
        case 'dot': return [mk({ k: 'dot', turns: f.turns || 3 })];
        case 'attack': return [mk({ k: 'attack', hits: 5, mode: f.mode === 'all' ? 'all' : 'single', els: [], power: 'powerful' })];
        case 'cure': return [mk(f.debuffs ? { k: 'cure', debuffs: true } : { k: 'cure' })];
        case 'shield': return [mk({ k: 'shield', v, els: f.el ? [f.el] : [] })];
        case 'dur': return [mk({ k: 'moredur', w: f.w, n: f.v })];
        case 'onburst': return [mk({ k: 'onburst', bursts: f.bursts, fx: f.fx.reduce((l, x) => l.concat(sphConvert(x)), []) })];
        // solo nelle BB dell'evocatore
        case 'combo': return [mk({ k: 'attack', hits: f.h, mode: f.mode, els: [], power: '', pow: Array.isArray(f.p) ? f.p : [f.p, f.p], powLow: !!f.low })];
        case 'bcnow': return [mk({ k: 'bc', v: f.v })];
        case 'dr2': return [mk({ k: 'dr2', v })];
        case 'velem': return [mk({ k: 'velem', v, chance, turns: f.turns || 1 })];
        case 'debuff': return [mk({ k: 'debuff', stats: f.stats, v, chance, turns: f.turns || 1 })];
        default: return [];          // solo scritti: limite dell'ATT, Arena, effetti contro altri giocatori...
    }
}
const sphFxCache = new Map();
function sphereFx(id) {
    if (!SPH || !SPH[id]) return [];
    if (!sphFxCache.has(id)) {
        const list = SPH[id].fx.reduce((l, f) => l.concat(sphConvert(f)), []);
        list.forEach((f, n) => { f.sph = id + ':' + n; });
        sphFxCache.set(id, list);
    }
    return sphFxCache.get(id);
}
// tutti gli effetti delle sfere dell'unità del posto k
function sphFx(k) {
    const s = team.slots[k];
    if (!s || !SPH) return [];
    const [a, b] = sphOf(s);
    if (!a && !b) return [];
    return a && b ? sphereFx(a).concat(sphereFx(b)) : sphereFx(a || b);
}

/* ---------- momenti della battaglia ---------- */
// una volta per turno: "+CB dopo N danni" e simili
function sphOnce(i, kind, got) {
    const a = actors[i];
    if (!a || a.dead) return;
    passiveSources(i).forEach(({ f, from }) => {
        if (f.k !== kind || got < f.n) return;
        const key = f.sph || trigKey(f);
        a.sphT = a.sphT || {};
        if (a.sphT[key] || !condOk(f, i, undefined, false, from)) return;
        a.sphT[key] = true;
        fillGauge(i, f.v);
    });
}
// nemico sconfitto da un'unità
function sphKill(i, act) {
    act.forEach(({ f }) => {
        if (f.k === 'bbkill' && Math.random() * 100 < f.chance) fillGauge(i, f.v);
        if (f.k === 'hpkill') healUnit(i, actors[i].maxHp * sphRand(f.v) / 100);
    });
}
const sphRand = v => (Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v);
// battaglia vinta
function sphWin() {
    actors.forEach((a, i) => {
        if (!a || a.dead) return;
        activeFx(i).forEach(({ f }) => {
            if (f.k === 'bbwin') fillGauge(i, f.v);
            if (f.k === 'hpwin') healUnit(i, a.maxHp * sphRand(f.v) / 100);
        });
    });
}
// parte della barra che torna dopo aver usato la BB
function sphRefund(i, a, cost) {
    activeFx(i).forEach(({ f }) => { if (f.k === 'bbrefund' && Math.random() * 100 < f.chance) a.gauge = Math.min(gaugeMax(a), a.gauge + cost * f.v / 100); });
}
// i nemici scelgono: alcune sfere rendono l'unità un bersaglio più (o meno) probabile
function sphTarget(list) {
    const w = list.map(j => Math.max(0, 1 + fxSum(activeFx(j), 'target') / 100));
    const tot = w.reduce((s, x) => s + x, 0);
    if (!tot) return list[Math.floor(Math.random() * list.length)];
    let r = Math.random() * tot;
    for (let n = 0; n < list.length; n++) { r -= w[n]; if (r < 0) return list[n]; }
    return list[list.length - 1];
}
// resistenza a uno stato alterato (oltre all'immunità)
function ailBlocked(act, ail) {
    if (act.some(({ f }) => f.k === 'immune' && (!f.ails || f.ails.includes(ail)))) return true;
    return Math.random() * 100 < fxSum(act, 'ailres', f => !f.ails || f.ails.includes(ail));
}
// turni in più per gli effetti ricevuti
const SPH_DUR = { stat: ['stat', 'crit', 'relstat', 'hprelstat'], dr: ['dr', 'drel', 'dr2'], sparkcrit: ['spark', 'critdmg', 'elem', 'sparkcrit'] };
function sphMoreTurns(j, f) {
    let n = 0;
    passiveSources(j).forEach(x => { if (x.f.k === 'moredur' && (SPH_DUR[x.f.w] || []).includes(f.k)) n += x.f.n; });
    return n;
}
const genderOk = (c, j) => {
    if (!c || !c.gender) return true;
    const a = actors[j];
    return !!(a && sphGender) && (a.u.su ? (suCfg.g === 1 ? 'male' : 'female') : sphGender.get(String(a.u.realId || a.u.id))) === (c.gender === 'other' ? 'genderless' : c.gender);
};

/* ---------- indirizzo della pagina: "sfera.sfera" per ogni posto (0 = vuoto; niente = scelta automatica) ---------- */
const sphToUrl = slot => (slot && slot.sph ? `${slot.sph[0] || 0}.${slot.sph[1] || 0}` : '');
function sphFromUrl(slot, text) {
    if (!slot) return;
    const m = /^(\d+)\.(\d+)$/.exec(text || '');
    if (m) slot.sph = [m[1] === '0' ? '' : m[1], m[2] === '0' ? '' : m[2]];
}

/* ---------- bottone sotto l'unità: le due sfere ---------- */
const sphPic = (id, cls) => (id && SPH[id] ? `<span class="${cls} is-full" style="background-image:url('${SPH_IMG}${SPH[id].i}.png')"></span>` : `<span class="${cls}"></span>`);
function sphBtn(slot, u) {
    if (!SPH || !u || u.su) return '';
    const eq = sphOf(slot);
    const off = unitSpheres(u).some(x => { const r = ST.condReq(x.name, SPH); return (r.ids.length || r.types.length) && !ST.reqMet(r, eq, SPH); });
    const label = `${ST.ui('title')}: ${eq.filter(Boolean).map(id => ST.nameOf(SPH[id].n)).join(', ') || ST.ui('tEmpty')}`;
    return `<button type="button" class="sq-tb te-sph notranslate${off ? ' is-off' : ''}" data-act="sph" title="${esc(label)}" aria-label="${esc(label)}">${sphPic(eq[0], 'te-sph-i')}${sphPic(eq[1], 'te-sph-i')}</button>`;
}

/* ---------- finestra "Sfere" ---------- */
let sphOpen = -1;               // posto della squadra con la finestra aperta
let sphAt = 0;                  // quale dei due posti si sta riempiendo
let sphFind = { q: '', type: 0, n: 0 };
const SPH_STEP = 40;

function ensureSphDialog() {
    let box = $('sphDialog');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'sphDialog';
    box.className = 'picker team-dialog sp-dialog sph-dialog';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<div class="picker-box team-dialog-box sp-box" role="dialog" aria-modal="true" aria-labelledby="sphTitle">
            <div class="picker-head">
                <h3 id="sphTitle" class="notranslate"></h3>
                <button type="button" class="picker-close" data-sph="close">&times;</button>
            </div>
            <div id="sphBody" class="team-dialog-body sp-body sph-body notranslate">
                <div id="sphTop"></div>
                <div class="sph-find"><input type="search" id="sphQ" autocomplete="off" spellcheck="false" enterkeyhint="search"><select id="sphType"></select></div>
                <div id="sphList" class="sph-list"></div>
            </div>
            <div class="team-dialog-foot sp-foot">
                <button type="button" class="team-btn notranslate" data-sph="auto"></button>
                <button type="button" class="team-btn notranslate" data-sph="none"></button>
                <button type="button" class="team-btn is-gold notranslate" data-sph="close"></button>
            </div>
        </div>`;
    document.body.appendChild(box);
    let wait = 0;
    box.addEventListener('input', e => {
        if (e.target.id !== 'sphQ') return;
        clearTimeout(wait);
        wait = setTimeout(() => { sphFind.q = e.target.value; sphFind.n = 0; renderSphList(); }, 140);
    });
    box.addEventListener('change', e => { if (e.target.id === 'sphType') { sphFind.type = +e.target.value; sphFind.n = 0; renderSphList(); } });
    box.addEventListener('click', e => {
        if (e.target === box) { closeSphDialog(); return; }
        const btn = e.target.closest('[data-sph], [data-sph-id], [data-sph-at], [data-sph-x], [data-sph-more]');
        if (!btn || btn.disabled) return;
        const s = team.slots[sphOpen];
        if (btn.dataset.sph === 'close' || !s) { closeSphDialog(); return; }
        if (btn.dataset.sphMore != null) { sphFind.n += SPH_STEP; renderSphList(); return; }
        const eq = sphOf(s).slice();
        if (btn.dataset.sphX != null) { eq[+btn.dataset.sphX] = ''; sphAt = +btn.dataset.sphX; s.sph = eq; }
        else if (btn.dataset.sphAt != null) { sphAt = +btn.dataset.sphAt; renderSphDialog(); return; }
        else if (btn.dataset.sphId != null) {
            const id = btn.dataset.sphId;
            if (eq.includes(id)) eq[eq.indexOf(id)] = '';
            else {
                // una sfera dello stesso tipo di quella già presente prende il suo posto
                const same = eq.findIndex(x => x && SPH[x].t === SPH[id].t);
                const at = same >= 0 ? same : sphAt;
                eq[at] = id;
                if (!eq[1 - at]) sphAt = 1 - at;
            }
            s.sph = eq;
        } else if (btn.dataset.sph === 'auto') { delete s.sph; sphAt = 0; }
        else if (btn.dataset.sph === 'none') { s.sph = ['', '']; sphAt = 0; }
        sphChanged();
    });
    return box;
}

function openSphDialog(i) {
    const s = team.slots[i];
    if (!s || !SPH) return;
    const box = ensureSphDialog();
    sphOpen = i;
    const eq = sphOf(s);
    sphAt = eq[0] && !eq[1] ? 1 : 0;
    sphFind = { q: '', type: 0, n: 0 };
    $('sphQ').value = '';
    renderSphDialog();
    $('sphBody').scrollTop = 0;
    box.classList.add('is-open');
    box.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dialog-open');
}

function closeSphDialog() {
    const box = $('sphDialog');
    if (!box || sphOpen < 0) return;
    sphOpen = -1;
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    if (!openDialog && spOpen < 0) document.body.classList.remove('dialog-open');
}

// sfere cambiate: statistiche (PS massimi), effetti, elenco della squadra, indirizzo
function sphChanged() {
    actors.forEach((a, j) => { if (a) refreshMaxHp(j); });
    renderAll();
    if (sphOpen >= 0) renderSphDialog();
}

function renderSphDialog() {
    const s = team.slots[sphOpen];
    const u = s && unitById.get(s.id);
    if (!u || !SPH) { closeSphDialog(); return; }
    const box = $('sphDialog'), eq = sphOf(s), ui = ST.ui;
    $('sphTitle').textContent = ui('title');
    box.querySelector('.picker-close').setAttribute('aria-label', ui('close'));
    box.querySelector('[data-sph="auto"]').textContent = ui('tAuto');
    box.querySelector('[data-sph="auto"]').disabled = !s.sph;
    box.querySelector('[data-sph="none"]').textContent = ui('tNone');
    box.querySelector('[data-sph="none"]').disabled = !eq[0] && !eq[1];
    box.querySelector('.sp-foot [data-sph="close"]').textContent = tx(SP_T.done);
    const slots = eq.map((id, n) => {
        const o = SPH[id];
        return `<div class="sph-slot${sphAt === n ? ' is-at' : ''}"><button type="button" class="sph-slot-b" data-sph-at="${n}" aria-pressed="${sphAt === n}">${sphPic(id, 'sph-pic')}` +
            `<span class="sph-slot-t">${o ? `<b>${esc(ST.nameOf(o.n))}</b><small>${esc(ST.typeName(o.t))}</small><span>${esc(ST.fxLine(o.fx))}</span>` : `<b>${esc(ui('tEmpty'))}</b><small>${esc(ui('tPick'))}</small>`}</span></button>` +
            (o ? `<button type="button" class="sph-slot-x" data-sph-x="${n}" title="${esc(ui('tRemove'))}" aria-label="${esc(ui('tRemove'))}: ${esc(ST.nameOf(o.n))}">&times;</button>` : '') + '</div>';
    }).join('');
    const needs = unitSpheres(u).map(x => {
        const r = ST.condReq(x.name, SPH), ok = ST.reqMet(r, eq, SPH);
        const from = x.from.map(k => tx(SPH_FROM[k])).join(', ');
        if (!r.ids.length && !r.types.length) return '';
        const btns = r.ids.filter(sphUsable).slice(0, 4).map(id => `<button type="button" class="sph-need-b${eq.includes(id) ? ' is-on' : ''}" data-sph-id="${id}" aria-pressed="${eq.includes(id)}">${sphPic(id, 'sph-pic')}${esc(ST.nameOf(SPH[id].n))}</button>`).join('') +
            r.types.map(t => `<span class="sph-need-t">${esc(ui('tOfType', { x: ST.typeName(t) }))}</span>`).join('');
        return `<li class="${ok ? 'is-ok' : 'is-no'}"><span>${esc(from)}</span><div>${btns}</div></li>`;
    }).join('');
    $('sphTop').innerHTML = `<div class="sp-unit"><img class="te-thumb" src="${esc(u.image || '')}" alt="" draggable="false"><span class="sp-unit-main"><b class="sp-unit-name">${esc(unitName(u))}</b></span></div>` +
        `<p class="sp-hint">${esc(ui('two'))}${s.sph ? '' : ' ' + esc(ui('tAutoNote'))}</p><div class="sph-slots">${slots}</div>` +
        (needs ? `<div class="sph-needs"><h4>${esc(ui('tNeeds'))}</h4><ul>${needs}</ul></div>` : '');
    const q = $('sphQ'), sel = $('sphType');
    q.placeholder = ui('tSearch');
    q.setAttribute('aria-label', ui('tSearch'));
    sel.setAttribute('aria-label', ui('type'));
    const types = [...new Set(Object.keys(SPH).filter(sphUsable).map(id => SPH[id].t))].sort((a, b) => a - b);
    sel.innerHTML = `<option value="0">${esc(ui('type'))}: ${esc(ui('all'))}</option>` + types.map(t => `<option value="${t}"${sphFind.type === t ? ' selected' : ''}>${esc(ST.typeName(t))}</option>`).join('');
    renderSphList();
}

const sphFold = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'");
let sphHay = { lang: '', m: new Map() };
function sphHaystack(id) {
    if (sphHay.lang !== lang()) sphHay = { lang: lang(), m: new Map() };
    if (!sphHay.m.has(id)) { const o = SPH[id]; sphHay.m.set(id, sphFold([o.n.filter(Boolean).join(' '), ST.typeName(o.t), ST.fxLine(o.fx)].join(' '))); }
    return sphHay.m.get(id);
}
function renderSphList() {
    const s = team.slots[sphOpen];
    if (!s) return;
    const eq = sphOf(s), other = eq[1 - sphAt];
    const words = sphFold(sphFind.q).split(/\s+/).filter(Boolean);
    const list = Object.keys(SPH).filter(id => sphUsable(id) && (!sphFind.type || SPH[id].t === sphFind.type) && (!words.length || words.every(w => sphHaystack(id).includes(w))));
    const q = words.join(' '), rank = id => (!q ? 0 : [ST.nameOf(SPH[id].n), SPH[id].n[1]].some(n => sphFold(n).includes(q)) ? 0 : 1);
    list.sort((a, b) => rank(a) - rank(b) || SPH[b].r - SPH[a].r || b - a);
    const show = list.slice(0, sphFind.n + SPH_STEP);
    $('sphList').innerHTML = (show.map(id => {
        const o = SPH[id], on = eq.includes(id), same = !on && other && SPH[other].t === o.t;
        return `<button type="button" class="sph-item${on ? ' is-on' : ''}" data-sph-id="${id}" aria-pressed="${on}">${sphPic(id, 'sph-pic')}<span class="sph-item-t"><b>${esc(ST.nameOf(o.n))}</b>` +
            `<small>${esc(ST.typeName(o.t))} <i>${'★'.repeat(o.r)}</i>${on ? ` <em>${esc(ui1('tOn'))}</em>` : same ? ` <em class="is-same">${esc(ui1('tSame', { x: ST.nameOf(SPH[other].n) }))}</em>` : ''}</small><span>${esc(ST.fxLine(o.fx))}</span></span></button>`;
    }).join('') || `<p class="sp-hint">${esc(ST.ui('none'))}</p>`) + (list.length > show.length ? `<button type="button" class="team-btn sph-more" data-sph-more>${esc(ST.ui('more'))}</button>` : '');
}
const ui1 = (k, o) => ST.ui(k, o);

// nell'elenco "Effetti in battaglia": le sfere dell'unità
function sphBlock(j) {
    const s = team.slots[j];
    if (!s || !SPH) return '';
    const ids = sphOf(s).filter(Boolean);
    if (!ids.length) return '';
    const lead = j === team.leader || j === team.friend;
    const rows = ids.map(id => {
        const chips = SPH[id].fx.map(f => {
            const conv = sphConvert(f);
            const state = !conv.length ? 'info' : f.k === 'onburst' ? 'burst' : f.ls && !lead ? 'off' : f.c || f.els ? (conv.some(x => fitsUnit(x, j) && condOk(x, j, undefined, false, j)) ? 'on' : 'wait') : 'on';
            return `<span class="fx-chip is-${state}">${esc(ST.fxText(f))}</span>`;
        }).join('');
        return `<li><span class="fx-src"><b>${esc(ST.nameOf(SPH[id].n))}</b> (${esc(ST.typeName(SPH[id].t))})</span><span class="fx-chips">${chips}</span></li>`;
    }).join('');
    return `<div class="fx-skill notranslate"><div class="fx-skill-h"><b>${esc(ST.ui('title'))}</b></div><ul class="fx-list">${rows}</ul></div>`;
}

// nell'elenco "Effetti in battaglia": le abilità SP scelte dell'unità
function spBlock(j) {
    const s = team.slots[j];
    const u = s && unitById.get(s.id);
    const list = spList(u);
    if (!list || !s.sp || !s.sp.length) return '';
    const it = fxIt();
    const rows = s.sp.filter(n => list[n]).map(n => {
        const r = list[n];
        const t = spTextOf(r[2]);
        const lead = j === team.leader || j === team.friend;
        const chips = spItemFx(list, n).map(f => (f.spLs && !lead
            ? `<span class="fx-chip is-off">${esc(fxLabel(f))} <i>(${esc(L2('solo se è leader o amico', 'only as leader or friend'))})</i></span>`
            : chipHtml(f, 'extra', j))).join('') || `<span class="fx-chip is-info">${esc(L2('solo scritto', 'text only'))}</span>`;
        return `<li><span class="fx-chips ${it ? 'notranslate' : ''}">${chips}</span><span class="fx-src${t.done ? ' notranslate' : ''}">${spTextHtml(t.text)} <b class="notranslate">(${esc(String(r[1]))} SP)</b></span></li>`;
    }).join('');
    return `<div class="fx-skill"><div class="fx-skill-h"><b class="notranslate">${esc(tx(SP_T.title))}</b> <span class="notranslate">${spUsed(s, list)} / ${spLimit(s)} SP${s.op ? ' · Omni+' + s.op : ''}</span></div><ul class="fx-list">${rows}</ul></div>`;
}

/* ==========================================================================
   EVOCATORE (avatar del 3° capitolo) in Squadra e nelle missioni della Storia
   Il personaggio si crea nella pagina Evocatore (Summoner/) e si legge da summoner-core.js (window.BFSUM).
   In squadra è un'unità con id "su": uno solo per squadra, senza tipo, sfere normali, abilità SP o legami.
   - statistiche: evocatore + arma; parametri, abilità dell'arma e abilità EX valgono come la sua extra skill
   - la sfera dell'evocatore è la sua Leader Skill; BB, SBB e UBB sono quelle dell'arma, con gli effetti del gioco
   Nell'indirizzo: u=su-base; nei link condivisi anche su=<codice del personaggio>
   ========================================================================== */
const SU_ID = 'su';
let SU = null;                  // window.BFSUM
let suCfg = null;               // il personaggio in uso
let suGuest = '';               // codice di un personaggio arrivato con un link (non quello salvato qui)
let suLoad = null;
const SU_T = {
    edit: { it: 'Modifica', en: 'Edit', es: 'Editar', fr: 'Modifier', 'zh-CN': '编辑', ja: '編集' },
    skills: { it: 'Arma, abilità EX e parametri', en: 'Weapon, EX Skills and parameters', es: 'Arma, habilidades EX y parámetros', fr: 'Arme, compétences EX et paramètres', 'zh-CN': '武器、EX技能与能力强化', ja: '武器・EXスキル・パラメータ' },
    full: { it: 'La squadra è piena: tocca l’unità da sostituire con l’evocatore', en: 'The squad is full: tap the unit to replace with the summoner', es: 'El equipo está lleno: toca la unidad que quieres cambiar por el invocador', fr: 'L’équipe est complète : touchez l’unité à remplacer par l’invocateur', 'zh-CN': '队伍已满：点击要替换为召唤师的单位', ja: 'パーティがいっぱいです：召喚師と入れ替えるユニットをタップ' }
};
function loadSu() {
    if (!suLoad) {
        suLoad = new Promise(resolve => {
            if (window.BFSUM) { resolve(); return; }
            const s = document.createElement('script');
            s.src = '../summoner-core.js';
            s.onload = s.onerror = () => resolve();
            document.head.appendChild(s);
        }).then(() => (window.BFSUM ? window.BFSUM.load() : null)).then(d => { SU = d ? window.BFSUM : null; return SU; })
            .catch(() => null).then(s => { if (!s) suLoad = null; return s; });
    }
    return suLoad;
}
const suNames = a => { const o = {}; SU.LANGS.forEach((l, i) => { o[l] = a[i]; }); return o; };

// code = personaggio del link; senza codice (o se non è valido) quello salvato in questo browser
function suInit(code) {
    if (!SU) return;
    const own = SU.get(), got = code ? SU.decode(code) : null;
    suCfg = got || own;
    suGuest = got && SU.encode(got) !== SU.encode(own) ? String(code) : '';
    suBuild();
}
function suBuild() {
    const c = suCfg, w = SU.data.w[c.w], el = SU.ELEMENTS[c.e], hit = SU.hits(c);
    const u = {
        id: SU_ID, realId: SU_ID, su: true, fxId: `su${c.w}e${c.e}`, move: w.mv,
        name: c.n || SU.TITLE[1], names: c.n ? {} : suNames(SU.TITLE), element: 'Element ' + el[0].toUpperCase() + el.slice(1),
        rarity: '', image: SU.src.thum(c), animations: {}, skills: {}
    };
    const add = (k, names) => Object.defineProperty(u.skills, k, { enumerable: true, get: () => { const n = names(), t = suText(k); return n && t ? { name: suNames(n), desc: { en: t, [lang()]: t } } : undefined; } });
    add('ls', () => (c.s && ST && SPH && SPH[c.s] ? SU.LANGS.map(() => ST.nameOf(SPH[c.s].n)) : null));
    add('extra', () => w.n);
    const b = { cost: 0, atk: { hits: hit[0], dc: hit[1] }, stats: { base: SU.base(c) } };
    ['bb', 'sbb', 'ubb'].forEach(k => {
        const x = SU.burst(c, k);
        if (!x || !x.have) return;
        b[k] = { cost: x.c, dc: x.dc, hits: x.f.reduce((n, f) => n + (f.k === 'combo' ? f.h : 0), 0) };
        add(k, () => x.n);
    });
    battle[SU_ID] = b;
    unitById.set(SU_ID, u);
    // tutto quello che era già pronto per il personaggio di prima
    [...fxCache.keys()].filter(k => k.startsWith(SU_ID + ':')).forEach(k => fxCache.delete(k));
    [...tableIdle.keys()].filter(k => k.startsWith(SU_ID + '#')).forEach(k => tableIdle.delete(k));
    [fullartCache, faceCache].forEach(m => m.delete(SU_ID));
    GameSprite.custom.set(SU_ID, () => SU.anim(c).then(a => (a ? GameSprite.prepare(a.data, a.sheet) : null)));
    GameSprite.forget(SU_ID);
}

/* ---------- abilità: dagli effetti dei file del gioco a quelli della battaglia ---------- */
function suRaw(kind) {
    const c = suCfg;
    if (!c) return [];
    if (kind === 'ls') return c.s && SPH && SPH[c.s] ? [{ n: SPH[c.s].n, f: SPH[c.s].fx }] : [];
    if (kind === 'extra') { const o = { weapon: 0, ex: 1, param: 2 }; return SU.passives(c).sort((a, b) => o[a.t] - o[b.t]); }
    const b = SU.burst(c, kind);
    return b && b.have ? [{ n: b.n, f: b.f }] : [];
}
// i nomi delle abilità ci sono nelle 6 lingue; quelli delle sfere li sceglie sphere-text.js
const suName = n => (n.length === 6 ? SU.pick(n) : ST.nameOf(n));
const suText = kind => (ST ? suRaw(kind).map(x => (kind === 'extra' ? suName(x.n) + ': ' : '') + ST.fxLine(x.f)).join(kind === 'extra' ? '\n' : ' · ') : '');
function suFx(kind) {
    const out = [];
    suRaw(kind).forEach((x, n) => x.f.forEach((f, k) => {
        const fx = sphConvert(f);
        fx.forEach((y, i) => { y.sph = `su${kind}${n}.${k}.${i}`; });
        out.push({ text: '', fx, raw: f, n: x.n });
    }));
    return out;
}
// nell'elenco "Effetti in battaglia": ogni abilità con il suo nome
function suBlock(kind, title, j) {
    const list = skillFx(unitById.get(SU_ID), kind);
    if (!list.length) return '';
    const burst = isBurstKind(kind), by = [];
    list.forEach(c => { let g = by.find(x => x.n === c.n); if (!g) by.push(g = { n: c.n, l: [] }); g.l.push(c); });
    const chip = c => {
        const f = c.raw;
        const state = !c.fx.length ? 'info' : burst || f.k === 'onburst' ? 'burst' : f.c || f.els ? (c.fx.some(x => fitsUnit(x, j) && condOk(x, j, undefined, false, j)) ? 'on' : 'wait') : 'on';
        return `<span class="fx-chip is-${state}">${esc(ST.fxText(f))}</span>`;
    };
    const rows = by.map(g => `<li>${burst || kind === 'ls' ? '' : `<span class="fx-src"><b>${esc(suName(g.n))}</b></span>`}<span class="fx-chips">${g.l.map(chip).join('')}</span></li>`).join('');
    return `<div class="fx-skill notranslate"><div class="fx-skill-h"><b>${esc(kind === 'extra' ? tx(SU_T.skills) : title)}</b>${kind === 'extra' ? '' : ` <span>${esc(suName(by[0].n))}</span>`}</div><ul class="fx-list">${rows}</ul></div>`;
}
// consigli: cosa fanno le BB dell'evocatore
const SU_ROLES = {
    heal: ['heal', 'hpturn'], bbfill: ['bcnow', 'bbturn', 'bbhit', 'bbspark', 'bbonhit', 'bcdrop', 'bbfill'], mitig: ['dr', 'dr2'], status: ['immune', 'cure'],
    spark: ['spark', 'vspark', 'sparkcrit'], crit: ['crit', 'critdmg'], element: ['addel'], debuff: ['debuff', 'inflict']
};
const suRole = (role, k) => suRaw(k).some(x => x.f.some(f => (role === 'atk' ? f.k === 'stat' && f.stats.includes('atk') : (SU_ROLES[role] || []).includes(f.k))));

/* ---------- entrata in squadra ---------- */
const suSlot = () => team.slots.findIndex(s => s && s.id === SU_ID);
// dalla pagina Evocatore ("Usa in Squadra"): primo posto libero; a squadra piena si tocca chi togliere
function suJoin(code) {
    if (!SU) return;
    suInit(code);
    const at = suSlot();
    if (at >= 0) { team.slots[at].type = 'base'; return; }
    const free = team.slots.findIndex((s, i) => !s && i !== (team.friendSpot >= 0 ? team.friendSpot : FRIEND_SLOT));
    const i = free >= 0 ? free : team.slots.findIndex(s => !s);
    if (i < 0) { squadMode = 'su'; return; }
    team.slots[i] = { id: SU_ID, type: 'base' };
    if (team.leader < 0 && i !== team.friend) team.leader = i;
}
function suAskPlace() {
    if (squadMode !== 'su') return;
    if (window.matchMedia('(max-width: 900px)').matches && $('teamBtn').offsetParent) openPageDialog('team');
    else $('teamEditor').scrollIntoView({ block: 'center' });
}
// la prima carta della finestra "Scegli un'unità"
function suCard(words, rar) {
    const u = unitById.get(SU_ID);
    if (!u || rar !== 'all' || (pickElement && elementKey(u) !== pickElement)) return '';
    const hay = (unitName(u) + ' ' + SU.TITLE.join(' ')).toLowerCase();
    if (!words.every(w => hay.includes(w))) return '';
    return `<button type="button" class="pitem is-su" data-id="${SU_ID}" title="${esc(unitName(u))}">
            <img src="${esc(u.image)}" alt="" draggable="false">
            <span class="notranslate">${esc(unitName(u))}</span></button>`;
}
const suEditBtn = () => `<a class="sq-tb te-su notranslate" href="../Summoner/summoner.html">${esc(tx(SU_T.edit))}</a>`;

/* ---------- squadra nell'indirizzo della pagina (link da condividere) ---------- */
// esempio: team.html?u=10017-lord,30445-breaker,,,,&l=1&f=2&imp=1&bg=10100
// share = link da mandare ad altri: con il personaggio dentro
function teamToUrl(share) {
    const parts = [];
    if (team.slots.some(Boolean)) parts.push('u=' + team.slots.map(s => (s ? `${encodeURIComponent(s.id)}-${s.type}` : '')).join(','));
    if (team.leader >= 0) parts.push('l=' + (team.leader + 1));
    if (team.friend >= 0) parts.push('f=' + (team.friend + 1));
    if (team.slots.some(s => spToUrl(s))) parts.push('sp=' + team.slots.map(spToUrl).join(','));
    if (team.slots.some(s => sphToUrl(s))) parts.push('sph=' + team.slots.map(sphToUrl).join(','));
    if (team.slots.some(s => bdToUrl(s))) parts.push('bd=' + team.slots.map(bdToUrl).join(','));
    if (suCfg && suSlot() >= 0 && (suGuest || share === true)) parts.push('su=' + (suGuest || SU.encode(suCfg)));
    if (team.imp) parts.push('imp=1');
    const bgId = dungeonIdFromBackground(team.bg);
    if (bgId) parts.push('bg=' + encodeURIComponent(bgId));
    if (team.enemies.length) parts.push('e=' + team.enemies.map(encodeURIComponent).join(','));
    return location.pathname + (parts.length ? '?' + parts.join('&') : '');
}

// l'amico è un'unità della squadra (all'inizio quella del posto 4); con "Cambia posizione" può andare in qualsiasi posto.
// Se il suo posto resta vuoto non c'è amico, ma il posto si ricorda (team.friendSpot): la prossima unità messa lì è l'amico.
// L'amico non può essere anche il leader.
function fixFriend() {
    if (team.friend >= 0 && !team.slots[team.friend]) { team.friendSpot = team.friend; team.friend = -1; }
    if (team.friend >= 0) team.friendSpot = team.friend;
    if (team.leader >= 0 && team.leader === team.friend) team.leader = -1;
}

// l'ultima squadra resta salvata su questo dispositivo: riaprendo la pagina (senza un link di squadra) si ritrova
const TEAM_SAVE_KEY = 'bf_team_last';
function savedTeamQuery() {
    try { return localStorage.getItem(TEAM_SAVE_KEY) || ''; } catch (err) { return ''; }
}

function teamFromUrl() {
    let p = new URLSearchParams(location.search);
    // nessuna squadra nell'indirizzo: si usa l'ultima squadra salvata
    if (!p.get('u') && !p.get('e')) {
        const saved = savedTeamQuery();
        if (saved) p = new URLSearchParams(saved);
    }
    suInit(p.get('su'));
    const u = (p.get('u') || '').split(',');
    if (u.filter(x => /^su-/.test(x)).length > 1) u.forEach((x, i) => { if (/^su-/.test(x) && u.findIndex(y => /^su-/.test(y)) !== i) u[i] = ''; });
    for (let i = 0; i < 6; i++) {
        const [id, type] = String(u[i] || '').split('-');
        const unit = unitById.get(id);
        team.slots[i] = unit ? { id, type: availableTypes(unit).includes(type) ? type : defaultType(unit) } : null;
    }
    // abilità SP e Omni+ di ogni posto
    const sp = (p.get('sp') || '').split(',');
    team.slots.forEach((s, i) => spFromUrl(s, sp[i]));
    // sfere tolte di ogni posto
    const sph = (p.get('sph') || '').split(',');
    team.slots.forEach((s, i) => sphFromUrl(s, sph[i]));
    // legami del Dual Brave Burst
    const bd = (p.get('bd') || '').split(',');
    team.slots.forEach((s, i) => bdFromUrl(s, bd[i]));
    const l = parseInt(p.get('l'), 10), f = parseInt(p.get('f'), 10);
    team.leader = l >= 1 && l <= 6 && team.slots[l - 1] ? l - 1 : -1;
    team.friend = f >= 1 && f <= 6 && team.slots[f - 1] ? f - 1 : -1;
    fixFriend();
    team.imp = p.get('imp') === '1';
    const bg = p.get('bg');
    team.bg = (bg && arenaBackgrounds.find(src => dungeonIdFromBackground(src) === bg)) || '';
    team.enemies = (p.get('e') || '').split(',').filter(Boolean).slice(0, 6);
}

function saveUrl() {
    if (MS.on) return;
    const url = teamToUrl();
    try { history.replaceState(null, '', url); } catch (err) { /* indirizzo non modificabile */ }
    try { localStorage.setItem(TEAM_SAVE_KEY, url.split('?')[1] || ''); } catch (err) { /* memoria del browser non disponibile */ }
}

function defaultType(u) {
    const types = availableTypes(u);
    return types.includes(DEFAULT_TYPE) ? DEFAULT_TYPE : types[types.length - 1];
}

/* ---------- scena di battaglia ---------- */
// un altro dungeon a caso (mai lo stesso di adesso)
function otherBackground() {
    const list = arenaBackgrounds.filter(src => src !== team.bg);
    return list.length ? list[Math.floor(Math.random() * list.length)] : '';
}

function setBackground(src) {
    team.bg = src || arenaBackgrounds[Math.floor(Math.random() * arenaBackgrounds.length)];
    $('teamScene').style.backgroundImage = `url("${team.bg}")`;
    startSceneFx(team.bg);
    saveUrl();
}

// le animazioni del dungeon sopra lo sfondo (stesso disegno della scheda delle unità)
async function startSceneFx(backgroundSrc) {
    stopSceneFx();
    const box = $('teamScene');
    const id = dungeonIdFromBackground(backgroundSrc);
    const data = await loadDungeonFxList();
    const list = ((data.list || data)[id]) || [];
    const samNames = data.sam || {};
    const blends = data.blend || {};
    const offsets = data.offset || {};
    const orders = data.order || {};
    const tints = (data.tint || {})[id] || {};
    if (!list.length) return;
    const run = { stopped: false, raf: 0, last: 0 };
    sceneRun = run;
    // anche lo sfondo: dietro all'unità si disegna tutto su un solo foglio, nell'ordine del gioco
    const [bgPic, loaded] = await Promise.all([
        loadDungeonPic(backgroundSrc),
        Promise.all(list.map(folder => loadDungeonAnim(folder, samNames[folder], blends[folder]).then(anim => (anim ? { folder, anim, off: offsets[folder] || [0, 0], tint: tints[folder] } : null))))
    ]);
    const anims = loaded.filter(Boolean).sort((p, q) => dungeonFolderOrder(p.folder, orders) - dungeonFolderOrder(q.folder, orders));
    if (run.stopped || !anims.length) return;
    // con lo sfondo sul foglio di dietro, le luci si sommano davvero allo sfondo e ai pezzi già disegnati,
    // e i pezzi che vengono dopo le coprono (come nel gioco)
    const inOrder = !!bgPic;
    const canvases = {};
    const used = new Set();
    anims.forEach(({ folder, anim }) => {
        const side = /front/i.test(folder) ? 'front' : 'back';
        anim.blend.forEach(b => {
            if (b === 'skip') return;
            used.add(side === 'back' && inOrder ? 'back' : side + (b === 'add' ? '-add' : ''));
        });
    });
    ['back', 'back-add', 'front', 'front-add'].forEach(name => {
        const c = box.querySelector(`.scene-fx-${name}`);
        c.classList.toggle('is-on', used.has(name));
        canvases[name] = c;
    });
    const start = performance.now();
    const draw = now => {
        if (run.stopped) return;
        run.raf = requestAnimationFrame(draw);
        const W = box.clientWidth, H = box.clientHeight;
        if (!W || (fxBusy() && now - run.last < 30)) return;
        run.last = now;
        const dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, 720 / W));
        const s = Math.max(W / DUNGEON_STAGE_W, H / DUNGEON_STAGE_H);
        const ox = (W - DUNGEON_STAGE_W * s) / 2, oy = (H - DUNGEON_STAGE_H * s) / 2 - DUNGEON_STAGE_TOP * s;
        const k = s * dpr / DUNGEON_TWIPS;
        const t = Math.max(0, now - start) / 1000;
        const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
        const ctxs = {};
        Object.keys(canvases).forEach(name => {
            if (!used.has(name)) return;
            const c = canvases[name];
            if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
            const ctx = c.getContext('2d');
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, cw, ch);
            ctxs[name] = ctx;
        });
        // lo sfondo sul foglio di dietro (stesso ritaglio del CSS: cover, al centro)
        if (inOrder && ctxs.back) {
            const bw = bgPic.naturalWidth, bh = bgPic.naturalHeight;
            const bs = Math.max(W / bw, H / bh);
            ctxs.back.drawImage(bgPic, (W - bw * bs) / 2 * dpr, (H - bh * bs) / 2 * dpr, bw * bs * dpr, bh * bs * dpr);
        }
        anims.forEach(({ folder, anim, off, tint }) => {
            if (!anim.frames.length) return;
            const side = /front/i.test(folder) ? 'front' : 'back';
            // cartella da ricolorare (sfondo gemello con altri colori): i suoi pezzi si disegnano su un foglio a parte
            const layer = tint && side === 'back' && inOrder && ctxs.back ? dungeonTintLayer(run, cw, ch) : null;
            const { f, frac } = dungeonFramePos(anim, t);
            const cur = anim.frames[f];
            let next = null;
            if (frac > 0) {
                next = new Map();
                anim.frames[f + 1].forEach(o => next.set(o[0], o));
            }
            cur.forEach(o => {
                const im = o[1];
                const blend = anim.blend[im];
                if (blend === 'skip') return;
                const pic = anim.pics[im];
                if (!pic) return;
                let [, , a, b, c, d, x, y, alpha] = o;
                const n2 = next && next.get(o[0]);
                if (n2 && n2[1] === im) {
                    const q = frac, r = 1 - frac;
                    a = a * r + n2[2] * q; b = b * r + n2[3] * q; c = c * r + n2[4] * q; d = d * r + n2[5] * q;
                    x = x * r + n2[6] * q; y = y * r + n2[7] * q; alpha = alpha * r + n2[8] * q;
                }
                if (alpha <= 0.004) return;
                const ctx = layer || (side === 'back' && inOrder ? ctxs.back : ctxs[side + (blend === 'add' ? '-add' : '')]);
                if (!ctx) return;
                const info = anim.images[im];
                ctx.globalCompositeOperation = blend === 'add' ? 'lighter' : 'source-over';
                ctx.globalAlpha = Math.min(1, alpha);
                // off = spostamento della cartella (pochi dungeon disegnati 100 pixel più in alto)
                // pezzo che scorre di lato: anche la sua copia attaccata (vedi dungeonWrapCopies)
                const copy = anim.wrap && anim.wrap.get(o[0]);
                const shifts = copy ? [0, copy] : [0];
                shifts.forEach(dx => {
                    ctx.setTransform(k, 0, 0, k, (ox + off[0] * s) * dpr, (oy + off[1] * s) * dpr);
                    ctx.transform(a, b, c, d, x + dx, y);
                    ctx.transform(info.a, info.b, info.c, info.d, info.tx, info.ty);
                    ctx.drawImage(pic, 0, 0);
                });
            });
            if (layer) dungeonApplyTint(layer, tint, ctxs.back);
        });
    };
    run.raf = requestAnimationFrame(draw);
}

function stopSceneFx() {
    if (sceneRun) {
        sceneRun.stopped = true;
        cancelAnimationFrame(sceneRun.raf);
        sceneRun = null;
    }
    document.querySelectorAll('#teamScene .scene-fx').forEach(c => {
        c.getContext('2d').clearRect(0, 0, c.width, c.height);
        c.classList.remove('is-on');
    });
}

/* le unità sullo sfondo: animazione idle, appoggiate al loro posto della formazione */
/* ---------- schermata di battaglia: unità, nemici, turni ---------- */
/* Come nel gioco: clicchi un riquadro e l'unità va verso il nemico scelto, attacca e torna al suo posto.
   Con la barra BB piena il riquadro si illumina: trascinandolo verso l'alto l'unità fa la BB
   (o la SBB, se la barra si è riempita anche la seconda volta).
   Ogni unità attacca una volta per turno (poi il riquadro diventa grigio); quando tutte hanno
   attaccato comincia il turno dopo. AUTO = attaccano da sole a ogni turno.
   I danni sono INDICATIVI (senza buff e senza abilità leader):
     danno = ATK - DEF del nemico / 3, diviso tra i colpi (combo) dell'attacco
     x1,5 se il nemico è debole all'elemento, x0,75 se lo resiste, x1,5 se fa Spark */
const SCREEN_W = 640;                     // schermata del gioco: 640 pixel di larghezza...
const SCREEN_H = 839;                     // ...e 839 di altezza (campo 440 + drago + 6 riquadri + overdrive)
// posti dei nemici (a sinistra, come la squadra ma allo specchio); con un solo nemico sta al centro
const ENEMY_SLOTS = [
    { x: 0.30, y: 0.70 }, { x: 0.37, y: 0.55 }, { x: 0.34, y: 0.86 },
    { x: 0.12, y: 0.72 }, { x: 0.18, y: 0.56 }, { x: 0.15, y: 0.87 }
];
const ENEMY_SINGLE = { x: 0.27, y: 0.74 };
const ENEMY_SCALE = 1;                    // grandezza dei nemici rispetto alle unità
// chi attacca arriva DAVANTI al bersaglio, quasi attaccato (come nel gioco): la distanza dipende da quanto sono larghi
const ATTACK_TOUCH = 0.8;                 // 1 = i corpi si toccano appena, meno di 1 = un po' sovrapposti
const ATTACK_GAP_MIN = 0.05, ATTACK_GAP_MAX = 0.14;   // distanza minima e massima (frazione della larghezza del campo)
const ATTACK_ROW_STEP = 0.025;            // più unità sullo stesso nemico: un pelo più su o più giù a seconda della fila
const ATTACK_COL_STEP = 0.03;             // ...e la colonna di destra un pelo più indietro
// attacchi su TUTTI i nemici (BB / SBB / UBB "on all foes"): l'unità va al centro del campo, non verso un nemico
const AOE_SPOT = { x: 0.47, y: 0.65 };
const AOE_ROW_STEP = 0.035, AOE_COL_STEP = 0.04;   // più unità insieme al centro: vicine, un pelo spostate
const MOVE_GO = 320;                      // millisecondi per andare verso il nemico
const MOVE_BACK = 300;                    // millisecondi per tornare al proprio posto
const TELEPORT_FADE = 130;                // millisecondi per sparire / ricomparire (teletrasporto)
const HIT_START = 0;                      // il primo colpo arriva appena l'unità è davanti al nemico...
const HIT_END = 0.85;                     // ...gli altri si distribuiscono fino all'85% dell'animazione d'attacco
const UNKNOWN_ATK_TIME = 1.5;             // secondi, se il file non dice quanto dura
const SPARK_WINDOW = 0.06;                // secondi: colpi di unità diverse così vicini fanno Spark
const DMG = { weak: 1.5, resist: 0.75, spark: 1.5, bb: 2.5, sbb: 4, ubb: 6, variance: 0.08 };
// cristalli: ogni colpo fa cadere ESATTAMENTE tanti cristalli quanti sono i suoi DC (2 colpi x 2 DC = 4 cristalli),
// come il numero "CB max" della squadra; ognuno è di battaglia (CB) o di cura (CC)
const HC_SHARE = 0.2;                     // parte dei cristalli che è di cura (cuore); il resto è di battaglia
// cristalli: animazioni del gioco in img/Battle img/Crystal (Crystal Battle = 32x64, Crystal Heart = 32x32, 3 fotogrammi);
// grandezza nel campo: il cristallo di battaglia è grande la metà (come nel gioco); il cuore un po' più piccolo del cristallo
const CRYSTAL_SPRITES = { bc: { w: 32, h: 64, scale: 0.5 }, hc: { w: 32, h: 32, scale: 0.8 } };
const BATTLE_IMG_DIR = '../img/Battle img/';
const OD_PER_HIT = 0.4;                   // % della barra OVERDRIVE per ogni colpo
const ENEMY_HP_MULT = 10;                 // HP del nemico = HP (Lord) dell'unità x questo numero
const ENEMY_MIN_HP = 10000;
const ENEMY_DEATH_TIME = 650;             // millisecondi: il nemico sconfitto sparisce (a fine turno, dopo tutti gli attacchi)
const ENTER_DASH = 450;                   // millisecondi: i nemici che si muovono entrano in campo con uno scatto da sinistra
const ENTER_TELEPORT = 550;               // millisecondi: gli altri compaiono con un lampo (teletrasporto)
const ENTER_GAP = 150;                    // millisecondi tra un nemico e l'altro quando entrano
const ENEMY_ATK_MULT = 1.5;               // forza dei nemici quando attaccano la squadra (ATK x questo numero)
const ENEMY_TURN_GAP = 450;               // millisecondi tra l'attacco di un nemico e il successivo
const HC_HEAL = 0.6;                      // cristallo di cura: cura REC dell'unità x questo numero
// cure delle BB (indicative): REC di chi cura x questo numero, a seconda della parola nella descrizione
const TEAM_REVIVE = 1800;                 // millisecondi prima che la squadra sconfitta torni in piedi
const TURN_PAUSE = 600;                   // millisecondi tra un turno e l'altro
const ENEMY_FOLDERS = /\/video\/(Base enemy|Enemy boss basic|God Boss)\//i;
const BATTLE_IMG = id => `../img/Unit/Battle Img/unit_ills_battle_${id}.png`;
let europeImg = { battle: {}, full: {} };   // da data/europe-img.json
// immagine del riquadro (viso): per le unità europee quella di img Europe/Battle Img
function battleImgSrc(u) {
    if (u.su) return SU.src.battle(suCfg);
    const f = europeImg.battle[String(u.id)];
    return f ? `${EUROPE_IMG_DIR}Battle Img/${f}` : BATTLE_IMG(u.id);
}
// illustrazione grande (scena della BB): per le unità europee quella di img Europe/Full Art
function fullartSrc(u) {
    const f = europeImg.full[String(u.id)];
    return f ? `${EUROPE_IMG_DIR}Full Art/${f}` : FULLART_DIR + u.id + '.png';
}

function unitMoveType(u) {
    if (u && u.monster) return 3;
    if (u && u.su) return u.move;
    const id = String(u && u.realId);
    const mv = UNIT_MOVE.get(id);
    if (mv) return mv.t === 's' ? 3 : (mv.t === 't' ? 2 : 1);
    if (ANIM_MOVE_STAY.has(id)) return 3;
    if (ANIM_MOVE_TELEPORT.has(id)) return 2;
    return 1;
}

const actors = [];      // per ogni posto: { id, u, wrap, idle, atk, busy, gauge }
let enemies = [];       // { id, u, wrap, idle, hp, maxHp, def, el, dead, spot }
let targetIdx = -1;     // nemico scelto con il mirino (-1 = nessuno: ognuno attacca un nemico a caso)
let infoIdx = 0;        // nemico mostrato nella striscia con il drago
let enemyList = [];
let recentHits = [];    // per lo Spark: { slot, t }
let restartCount = 0;
let turn = 1;
let od = 0;
let autoOn = false;
const acted = new Set();
let phase = 'player';   // 'player' = tocca alla squadra, 'enemy' = attaccano i nemici
const combo = { hits: 0, dmg: 0, sparks: 0, crits: 0, turn: 0 };   // colpi e danni di tutto il turno

/* ---------- VELOCITÀ DELLA BATTAGLIA (bottone con le frecce accanto ad AUTO: x1, x2, x3) ----------
   wait / later = tempi della battaglia (più corti alle velocità 2 e 3); waitReal = tempi veri (caricamenti).
   gameNow = orologio della battaglia: corre 2 o 3 volte più veloce (animazioni .sam, scena della BB, Spark...). */
const SPEEDS = [1, 2, 3];
const SPEED_KEY = 'bf_team_speed';
let speed = 1;
try { const v = +localStorage.getItem(SPEED_KEY); if (SPEEDS.includes(v)) speed = v; } catch (err) { /* niente */ }
const gClock = { real: performance.now(), game: performance.now() };
// illustrazione della BB / SBB / UBB sullo schermo: la battaglia è FERMA (colpi, numeri, cristalli, SPARK, unità, effetti)
// e riparte appena l'illustrazione se n'è andata. La scena dell'illustrazione usa il suo orologio (uiNow)
const freeze = { on: false, since: 0, total: 0, anims: [], videos: [], waiters: [] };
const uiClock = { real: performance.now(), t: performance.now() };
function gameNow() {
    const r = performance.now();
    if (!freeze.on) gClock.game += (r - gClock.real) * speed;
    gClock.real = r;
    return gClock.game;
}
// orologio delle illustrazioni (non si ferma mai)
function uiNow() {
    const r = performance.now();
    uiClock.t += (r - uiClock.real) * speed;
    uiClock.real = r;
    return uiClock.t;
}
// tempo vero della battaglia: senza i momenti in cui era ferma
function battleReal() {
    const r = performance.now();
    return r - freeze.total - (freeze.on ? r - freeze.since : 0);
}
// come setTimeout, ma mentre la battaglia è ferma il tempo non passa
function battleTimeout(fn, ms) {
    const due = battleReal() + Math.max(0, ms);
    const tick = () => {
        if (freeze.on) { setTimeout(tick, 40); return; }
        const left = due - battleReal();
        if (left > 1) setTimeout(tick, left);
        else fn();
    };
    setTimeout(tick, Math.max(0, ms));
}
const wait = ms => new Promise(r => battleTimeout(r, ms / speed));
const waitReal = ms => new Promise(r => battleTimeout(r, ms));
const later = (fn, ms) => battleTimeout(fn, ms / speed);
// attese delle illustrazioni stesse (non si fermano)
const waitUi = ms => new Promise(r => setTimeout(r, ms));
// niente parte (movimenti, attacchi) mentre la battaglia è ferma: si aspetta che riparta
const battleGo = () => (freeze.on ? new Promise(r => freeze.waiters.push(r)) : Promise.resolve());

// ferma / fa ripartire tutto quello che si muove nel campo (video, movimenti, numeri, cristalli...)
function freezeBattle(on) {
    if (on === freeze.on) return;
    const scene = $('teamScene');
    if (on) {
        gameNow();
        freeze.on = true;
        const since = freeze.since = performance.now();
        // per sicurezza: la battaglia non resta mai ferma per sempre
        setTimeout(() => { if (freeze.on && freeze.since === since) freezeBattle(false); }, 8000);
        freeze.videos = scene ? [...scene.querySelectorAll('video, canvas.sprite-media')].filter(v => !v.paused) : [];
        freeze.videos.forEach(v => { try { v.pause(); } catch (err) { /* niente */ } });
        freeze.anims = (document.getAnimations ? document.getAnimations() : []).filter(an => {
            const t = an.effect && an.effect.target;
            return t && scene && scene.contains(t) && an.playState === 'running';
        });
        freeze.anims.forEach(an => { try { an.pause(); } catch (err) { /* niente */ } });
        holdWebpAttacks();
        return;
    }
    const r = performance.now();
    gameNow();
    freeze.total += r - freeze.since;
    freeze.on = false;
    gClock.real = r;
    freeze.videos.forEach(v => { if (v.isConnected) v.play().catch(() => {}); });
    freeze.anims.forEach(an => { try { an.play(); } catch (err) { /* niente */ } });
    freeze.videos = [];
    freeze.anims = [];
    resumeWebpAttacks();
    freeze.waiters.splice(0).forEach(r => r());
}

/* iPhone: le animazioni d'attacco sono immagini .webp, che non si possono fermare. Se un'unità sta attaccando quando
   arriva un'illustrazione, la sua animazione continua su una tela, dal punto in cui era, ferma finché la battaglia è ferma */
const atkHolds = new Set();
function holdWebpAttacks() {
    [...actors, ...enemies].forEach(a => {
        if (!a || !a.wrap || !a.wrap.classList.contains('is-attacking')) return;
        const m = a.atk;
        if (!m || m.video || !m.el || !m.playStart || !m.m || a.atkHold) return;
        const hold = { a, media: m, at: battleReal() - m.playStart, el: null, seq: null, k: 0, t: 0, run: 0 };
        a.atkHold = hold;
        atkHolds.add(hold);
        webpSequence(m.src).then(seq => {
            if (a.atkHold !== hold || !seq) return;
            hold.seq = seq;
            const el = document.createElement('canvas');
            el.width = seq.W;
            el.height = seq.H;
            el.className = 'scene-media media-atk-hold';
            hold.el = el;
            hold.g = el.getContext('2d');
            a.wrap.appendChild(el);
            hold.at = battleReal() - m.playStart;            // dov'era l'animazione quando la battaglia si è fermata
            atkHoldDrawTo(hold, hold.at);
            a.wrap.classList.add('is-atk-hold');
            layoutScene();
            if (!freeze.on) atkHoldPlay(hold);
        }).catch(() => {});
    });
}
function resumeWebpAttacks() {
    atkHolds.forEach(h => { if (h.seq) atkHoldPlay(h); });
}
// disegna i fotogrammi fino al tempo t (millisecondi dall'inizio dell'animazione)
function atkHoldDrawTo(h, t) {
    const fr = h.seq.frames;
    while (h.k < fr.length && h.t + fr[h.k].dur <= t) atkHoldStep(h);
    if (h.k < fr.length && h.k === 0) atkHoldStep(h);
}
function atkHoldStep(h) {
    const fr = h.seq.frames;
    const f = fr[h.k];
    const prev = h.k ? fr[h.k - 1] : null;
    if (prev && (prev.fl & 1)) h.g.clearRect(prev.x, prev.y, prev.w, prev.h);
    if (f.fl & 2) h.g.clearRect(f.x, f.y, f.w, f.h);
    h.g.drawImage(f.img, f.x, f.y);
    h.t += f.dur;
    h.k++;
}
function atkHoldPlay(h) {
    const run = ++h.run;
    const next = () => {
        if (h.run !== run || h.a.atkHold !== h) return;
        const fr = h.seq.frames;
        if (h.k >= fr.length) return;                    // ultimo fotogramma: resta lì fino alla fine dell'attacco
        const now = battleReal() - h.media.playStart;
        if (now >= h.t) atkHoldStep(h);
        battleTimeout(next, Math.max(5, h.t - (battleReal() - h.media.playStart)));
    };
    next();
}
function endAtkHold(a) {
    const h = a && a.atkHold;
    if (!h) return;
    a.atkHold = null;
    h.run++;
    atkHolds.delete(h);
    if (h.el) h.el.remove();
    a.wrap.classList.remove('is-atk-hold');
}
// tutti i fotogrammi di una .webp animata, già pronti da disegnare (una volta sola per file)
const webpSeqCache = new Map();
function webpSequence(src) {
    const key = String(src).split('#')[0];
    if (!webpSeqCache.has(key)) webpSeqCache.set(key, loadWebpSequence(key).catch(() => null));
    return webpSeqCache.get(key);
}
async function loadWebpSequence(src) {
    const r = await fetch(src);
    if (!r.ok) return null;
    const anim = webpFrames(await r.arrayBuffer());
    if (!anim.frames.length) return null;
    for (const f of anim.frames) f.img = await blobImage(webpStill(f));
    return anim;
}
// i video (webm) vanno alla velocità scelta; le immagini animate (.webp, iPhone) non si possono accelerare
function applySpeedTo(el) {
    if (!el || (el.tagName !== 'VIDEO' && !el.isSprite)) return;
    if (el.dataset.speed1) {               // animazioni di "Gestisci squadra": sempre a velocità 1
        try { el.defaultPlaybackRate = 1; el.playbackRate = 1; } catch (err) { /* niente */ }
        return;
    }
    try { el.defaultPlaybackRate = speed; el.playbackRate = speed; } catch (err) { /* niente */ }
}
function setSpeed(v) {
    gameNow();                      // il tempo passato finora conta alla velocità di prima
    speed = SPEEDS.includes(v) ? v : 1;
    try { localStorage.setItem(SPEED_KEY, String(speed)); } catch (err) { /* niente */ }
    const screen = $('bfScreen');
    if (screen) {
        screen.style.setProperty('--spd', String(speed));
        screen.querySelectorAll('video, canvas.sprite-media').forEach(applySpeedTo);
    }
    const btn = $('speedBtn');
    if (btn) {
        btn.dataset.speed = String(speed);
        btn.setAttribute('aria-label', 'x' + speed);
        btn.title = L2('Velocità', 'Speed') + ' x' + speed;
    }
}

// sposta / fa sparire un elemento in modo fluido; alla fine lo lascia dove è arrivato
function animateTo(el, from, to, ms, easing) {
    if (freeze.on) return battleGo().then(() => animateTo(el, from, to, ms, easing));
    if (!el.animate) { Object.assign(el.style, to); return Promise.resolve(); }
    const anim = el.animate([from, to], { duration: ms / speed, easing: easing || 'ease-in-out', fill: 'forwards' });
    return anim.finished.catch(() => { }).then(() => { Object.assign(el.style, to); anim.cancel(); });
}

/* durata di una .webp animata: somma dei tempi dei fotogrammi (blocchi ANMF del file) */
const webpDurCache = new Map();
function webpDuration(src) {
    const clean = String(src || '').split('#')[0];
    if (!/\.webp(\?|$)/i.test(clean)) return Promise.resolve(0);
    if (!webpDurCache.has(clean)) {
        webpDurCache.set(clean, fetch(clean).then(r => (r.ok ? r.arrayBuffer() : null)).then(buf => {
            if (!buf || buf.byteLength < 20) return 0;
            const v = new DataView(buf);
            let p = 12, total = 0;
            while (p + 8 <= v.byteLength) {
                const id = String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));
                const size = v.getUint32(p + 4, true);
                if (id === 'ANMF' && p + 23 <= v.byteLength) {
                    total += v.getUint8(p + 20) | (v.getUint8(p + 21) << 8) | (v.getUint8(p + 22) << 16);
                }
                p += 8 + size + (size & 1);
            }
            return total / 1000;
        }).catch(() => 0));
    }
    return webpDurCache.get(clean);
}

function atkSrc(u) {
    const a = u.animations || {};
    return pickAnimationSrc(a.atk || '');
}

/* un'animazione (sprite del gioco, video o immagine) dentro il campo: si misura da sola quando è pronta.
   opts.sprite = id dell'unità: se ha lo sprite del gioco (cartella sprite/) si usa quello (mossa opts.motion),
   altrimenti il video o l'immagine di prima (src). opts.speed1 = sempre a velocità 1 */
function createMedia(src, opts) {
    const media = { src, el: null, m: null, scale: 1, video: false, dur: 0, failed: false, icon: false };
    const spriteId = opts.sprite != null ? String(opts.sprite) : '';
    if (opts.monster) {
        const ph = document.createElement('canvas');
        ph.width = ph.height = 1;
        ph.className = 'scene-media ' + (opts.cls || '');
        ph.style.visibility = 'hidden';
        media.el = ph;
        media.ready = GameSprite.loadMonster(opts.monster).then(sp => {
            if (sp) { useSprite(media, sp, opts); ph.replaceWith(media.el); }
            else media.failed = true;
            return media;
        });
        return media;
    }
    if (GameSprite.custom.has(spriteId) || (/^\d+$/.test(spriteId) && GameSprite.hasNow(spriteId) !== false)) {
        // un posto vuoto finché arriva lo sprite; se l'unità non ce l'ha, al suo posto il video di prima
        const ph = document.createElement('canvas');
        ph.width = ph.height = 1;
        ph.className = 'scene-media ' + (opts.cls || '');
        ph.style.visibility = 'hidden';
        media.el = ph;
        media.ready = GameSprite.load(spriteId).then(sp => {
            if (sp) useSprite(media, sp, opts);
            else fileMedia(media, src, opts);
            ph.replaceWith(media.el);
            return media.ready === ready ? media : media.ready;
        });
        const ready = media.ready;
        return media;
    }
    fileMedia(media, src, opts);
    return media;
}

// lo sprite del gioco nel media (si comporta come un video)
function useSprite(media, sp, opts) {
    const el = GameSprite.createPlayer(sp, opts.motion || 'idle', { loop: !!opts.loop, autoplay: !!opts.loop });
    el.className = 'scene-media sprite-media ' + (opts.cls || '');
    el.setAttribute('aria-hidden', 'true');
    if (opts.speed1) el.dataset.speed1 = '1';
    applySpeedTo(el);
    media.el = el;
    media.video = true;
    media.sprite = sp;
    measureMedia(media);
    return media;
}

// un'altra mossa dello stesso sprite (attacco, move), subito pronta
function spriteMedia(sp, motion, opts) {
    const media = { src: '', el: null, m: null, scale: 1, video: true, dur: 0, failed: false, icon: false };
    useSprite(media, sp, Object.assign({}, opts, { motion }));
    media.ready = Promise.resolve(media);
    return media;
}

// video o immagine (le unità senza sprite)
function fileMedia(media, src, opts) {
    let el;
    if (src && isVideoFile(src)) {
        el = document.createElement('video');
        el.muted = true;
        el.playsInline = true;
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.preload = 'auto';
        el.loop = !!opts.loop;
        el.autoplay = !!opts.loop;
        media.video = true;
        if (opts.speed1) el.dataset.speed1 = '1';
        applySpeedTo(el);
        el.addEventListener('loadedmetadata', () => applySpeedTo(el));
    } else {
        el = document.createElement('img');
        el.alt = '';
        el.decoding = 'async';
    }
    el.className = 'scene-media ' + (opts.cls || '');
    el.draggable = false;
    media.el = el;
    media.ready = new Promise(resolve => {
        const ok = () => {
            measureMedia(media);
            if (media.video && opts.loop) el.play().catch(() => { });
            resolve(media);
        };
        el.addEventListener(media.video ? 'loadeddata' : 'load', ok, { once: true });
        el.addEventListener('error', () => {
            if (opts.fallback) {
                // animazione che non c'è: al suo posto l'icona dell'unità
                const img = document.createElement('img');
                img.className = 'scene-media is-icon ' + (opts.cls || '');
                img.alt = '';
                img.draggable = false;
                img.addEventListener('load', () => { media.icon = true; measureMedia(media); resolve(media); }, { once: true });
                img.addEventListener('error', () => { media.failed = true; resolve(media); }, { once: true });
                img.src = opts.fallback;
                el.replaceWith(img);
                media.el = img;
                media.video = false;
            } else {
                media.failed = true;
                resolve(media);
            }
        }, { once: true });
    });
    if (src) el.src = src;
    else setTimeout(() => el.dispatchEvent(new Event('error')), 0);
    return media.ready;
}

function measureMedia(media) {
    const el = media.el;
    if (media.icon || el.classList.contains('is-icon')) {
        media.icon = true;
        media.m = { w: el.naturalWidth || 100, h: el.naturalHeight || 100, gx: 0.5, gy: 1, up: el.naturalHeight || 100, side: (el.naturalWidth || 100) / 2 };
        media.scale = 1;
        return;
    }
    const m = measureCharacter(el);
    if (!m) return;
    const outside = !evoCanReadPixels(el);
    const found = m.charX !== undefined;
    el.classList.toggle('is-outside', outside);
    media.m = {
        w: m.w, h: m.h,
        gx: found ? 0.5 - parseFloat(m.charX) / 100 : (outside ? OUTSIDE_GROUND_X : 0.5),
        gy: found ? 0.5 - parseFloat(m.charY) / 100 : (outside ? OUTSIDE_GROUND_Y : 0.9),
        // centro dell'ombra (o dei piedi): dove l'unità sta sul piedistallo dell'elenco della squadra
        sx: found && m.standX != null ? m.standX : null,
        sy: found && m.standY != null ? m.standY : null,
        up: found ? parseFloat(m.charUp) || m.h * 0.4 : m.h * 0.25,
        side: found ? parseFloat(m.charSide) || m.w * 0.15 : m.w * 0.08
    };
    media.scale = pixelFileScale(el, m.w) || 1;
}

function createActor(u, mirror) {
    const wrap = document.createElement('div');
    wrap.className = 'scene-actor' + (mirror ? ' is-enemy' : '');
    const idle = createMedia(idleSrc(u), { loop: true, cls: 'media-idle', fallback: u.image || '', sprite: u.realId, motion: 'idle', monster: u.monster || '' });
    wrap.appendChild(idle.el);
    const actor = { id: u.id, u, wrap, idle, atk: null, atkPromise: null, busy: false, gauge: 0, mirror: !!mirror, hp: 0, maxHp: 0, dead: false };
    fxInit(actor);
    idle.ready.then(() => {
        layoutScene();
        ensureAtk(actor).then(() => ensureMove(actor));
    });
    return actor;
}

// l'animazione d'attacco si prepara dopo quella ferma (così il primo clic è già pronto)
function ensureAtk(a) {
    if (a.atkPromise) return a.atkPromise;
    const src = atkSrc(a.u);
    const sp = a.idle.sprite;
    if ((!src && !sp) || a.idle.failed || a.idle.icon) {
        a.atkPromise = Promise.resolve(null);
        return a.atkPromise;
    }
    // con lo sprite del gioco: la mossa "atk" dello stesso sprite
    const media = sp ? spriteMedia(sp, 'atk', { cls: 'media-atk' }) : createMedia(src, { loop: false, cls: 'media-atk' });
    a.atk = media;
    a.wrap.appendChild(media.el);
    a.atkPromise = media.ready.then(async m => {
        if (m.failed || !m.m) return null;
        // stessa tela dell'animazione ferma: stesso punto a terra (come nella scheda dell'unità)
        const im = a.idle.m;
        if (im && im.w === m.m.w && im.h === m.m.h) { m.m.gx = im.gx; m.m.gy = im.gy; m.scale = a.idle.scale; }
        m.dur = m.video ? (isFinite(m.el.duration) ? m.el.duration : 0) : await webpDuration(src);
        layoutScene();
        return m;
    });
    return a.atkPromise;
}

function removeActor(a) {
    endAtkHold(a);
    if (!a) return;
    a.removed = true;
    a.wrap.remove();
}

/* ---------- MOVE: lo scatto in avanti (o il teletrasporto) preso dal video "default" dell'unità ----------
   Nel video default c'è: idle, idle, MOVE, attacco. Il pezzo MOVE (tempi in UNIT_MOVE) si vede mentre l'unità va dal nemico:
   - scatto in avanti: l'unità scivola verso il nemico con la posa del MOVE
   - teletrasporto: al suo posto fa l'animazione in cui sparisce, poi ricompare davanti al nemico
   PC: si usa il .webm del default (si salta al pezzo giusto). iPhone: dalla .webp del default si ricavano i fotogrammi del pezzo. */
const MOVE_SLIDE_MAX = 800;      // millisecondi al massimo per lo scatto, se il pezzo MOVE è lungo

function ensureMove(a) {
    if (a.movePromise) return a.movePromise;
    // con lo sprite del gioco: la sua mossa "move" (dall'inizio alla fine), se l'unità si sposta
    const sp = a.idle && a.idle.sprite;
    if (sp) {
        let mv = null;
        if (!a.removed && unitMoveType(a.u) !== 3 && sp.data.move.length) {
            mv = spriteMedia(sp, 'move', { cls: 'media-move' });
            mv.ms = 0;
            mv.me = sp.seqs.move.ticks * 1000 / GameSprite.TICKS;
            a.wrap.appendChild(mv.el);
            a.move = mv;
            layoutScene();
        }
        a.movePromise = Promise.resolve(mv);
        return a.movePromise;
    }
    const info = UNIT_MOVE.get(String(a.u && a.u.realId));
    const anim = (a.u && a.u.animations) || {};
    const src = pickAnimationSrc(anim.default || '');
    if (!info || info.t === 's' || info.me - info.ms < 1 || !src || a.idle.failed || a.idle.icon || !a.idle.m) {
        a.movePromise = Promise.resolve(null);
        return a.movePromise;
    }
    a.movePromise = (isVideoFile(src) ? moveFromVideo(a, src, info) : moveFromWebp(a, src, info))
        .catch(() => null)
        .then(mv => {
            if (mv && !a.removed) { a.move = mv; layoutScene(); return mv; }
            return null;
        });
    return a.movePromise;
}

function seekVideo(el, t) {
    return new Promise(resolve => {
        let timer = 0;
        const done = () => { clearTimeout(timer); resolve(); };
        timer = setTimeout(done, 1500);
        el.addEventListener('seeked', done, { once: true });
        try { el.currentTime = t; } catch (err) { done(); }
    });
}

// PC: il video default, fermo all'inizio del MOVE
function moveFromVideo(a, src, info) {
    const media = createMedia(src, { loop: false, cls: 'media-move' });
    a.wrap.appendChild(media.el);
    return media.ready.then(async m => {
        if (m.failed || !m.m) { media.el.remove(); return null; }
        const im = a.idle.m;
        if (im && im.w === m.m.w && im.h === m.m.h) { m.m.gx = im.gx; m.m.gy = im.gy; m.scale = a.idle.scale; }
        m.ms = info.ms;
        m.me = info.me;
        await seekVideo(m.el, info.ms / 1000 + 0.004);
        return m;
    });
}

// .webp animata: fotogrammi (blocchi ANMF) con posizione, grandezza, durata e regole di disegno
function webpFrames(buf) {
    const b = new Uint8Array(buf), v = new DataView(buf);
    const u24 = q => b[q] | (b[q + 1] << 8) | (b[q + 2] << 16);
    let p = 12, W = 0, H = 0;
    const frames = [];
    while (p + 8 <= b.length) {
        const id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
        const size = v.getUint32(p + 4, true);
        if (id === 'VP8X') { W = 1 + u24(p + 12); H = 1 + u24(p + 15); }
        else if (id === 'ANMF') {
            const q = p + 8;
            frames.push({ x: 2 * u24(q), y: 2 * u24(q + 3), w: 1 + u24(q + 6), h: 1 + u24(q + 9), dur: u24(q + 12), fl: b[q + 15], data: b.subarray(q + 16, q + size) });
        }
        p += 8 + size + (size & 1);
    }
    return { W, H, frames };
}

// un fotogramma della .webp animata come immagine .webp normale (ferma)
function webpStill(f) {
    const d = f.data;
    let body = d;
    if (String.fromCharCode(d[0], d[1], d[2], d[3]) !== 'VP8L') {
        // fotogramma VP8 con la trasparenza a parte (ALPH): serve l'intestazione VP8X
        const x = new Uint8Array(18);
        x.set([86, 80, 56, 88, 10, 0, 0, 0, 0x10, 0, 0, 0]);
        const w1 = f.w - 1, h1 = f.h - 1;
        x.set([w1 & 255, (w1 >> 8) & 255, (w1 >> 16) & 255, h1 & 255, (h1 >> 8) & 255, (h1 >> 16) & 255], 12);
        body = new Uint8Array(18 + d.length);
        body.set(x, 0);
        body.set(d, 18);
    }
    const out = new Uint8Array(12 + body.length);
    out.set([82, 73, 70, 70], 0);
    new DataView(out.buffer).setUint32(4, 4 + body.length, true);
    out.set([87, 69, 66, 80], 8);
    out.set(body, 12);
    return new Blob([out], { type: 'image/webp' });
}

function blobImage(blob) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('webp')); };
        img.src = url;
    });
}

// iPhone: i fotogrammi del MOVE ricavati dalla .webp del default, su una tela grande come l'animazione ferma
async function moveFromWebp(a, src, info) {
    const r = await fetch(String(src).split('#')[0]);
    if (!r.ok) return null;
    const anim = webpFrames(await r.arrayBuffer());
    const im = a.idle.m;
    if (!anim.frames.length || !im || im.w !== anim.W || im.h !== anim.H) return null;
    const big = document.createElement('canvas');
    big.width = anim.W;
    big.height = anim.H;
    const g = big.getContext('2d');
    const shots = [];
    let t = 0, prev = null;
    for (const f of anim.frames) {
        if (t >= info.me - 1) break;
        if (prev && (prev.fl & 1)) g.clearRect(prev.x, prev.y, prev.w, prev.h);   // il fotogramma prima va cancellato
        if (f.fl & 2) g.clearRect(f.x, f.y, f.w, f.h);                            // questo non si fonde con quello sotto
        g.drawImage(await blobImage(webpStill(f)), f.x, f.y);
        if (t + f.dur > info.ms + 1) {
            const c = document.createElement('canvas');
            c.width = anim.W;
            c.height = anim.H;
            c.getContext('2d').drawImage(big, 0, 0);
            shots.push({ c, dur: Math.min(t + f.dur, info.me) - Math.max(t, info.ms) });
        }
        t += f.dur;
        prev = f;
    }
    if (!shots.length || a.removed) return null;
    const el = document.createElement('canvas');
    el.width = anim.W;
    el.height = anim.H;
    el.className = 'scene-media media-move';
    el.getContext('2d').drawImage(shots[0].c, 0, 0);
    a.wrap.appendChild(el);
    return { el, m: Object.assign({}, im), scale: a.idle.scale, video: false, shots, ms: info.ms, me: info.me };
}

// fa vedere il pezzo MOVE una volta sola, poi resta fermo sull'ultimo fotogramma; finisce quando il pezzo è finito
async function playMove(mv) {
    const len = mv.me - mv.ms;                    // millisecondi del gioco
    const run = mv.run = (mv.run || 0) + 1;      // se intanto il MOVE viene rimesso all'inizio, questo giro si ferma
    await battleGo();
    if (mv.run !== run) return;
    if (mv.video) {
        const el = mv.el;
        applySpeedTo(el);
        if (len < 80) return;                     // uno o due fotogrammi: sono già lì
        try { await el.play(); } catch (err) { return; }
        await new Promise(resolve => {
            let done = false;
            const stop = () => { if (done) return; done = true; if (mv.run === run) el.pause(); resolve(); };
            const end = mv.me / 1000 - 0.02;
            // mentre la battaglia è ferma il video è in pausa: si aspetta, non è finito
            const tick = () => (done ? 0 : freeze.on ? requestAnimationFrame(tick)
                : (mv.run !== run || el.currentTime >= end || el.paused || el.ended ? stop() : requestAnimationFrame(tick)));
            battleTimeout(stop, len / speed + 400);
            requestAnimationFrame(tick);
        });
        return;
    }
    const ctx = mv.el.getContext('2d');
    for (const sh of mv.shots) {
        if (mv.run !== run) return;
        ctx.clearRect(0, 0, mv.el.width, mv.el.height);
        ctx.drawImage(sh.c, 0, 0);
        await wait(sh.dur);
    }
}

// dopo: il MOVE torna all'inizio (pronto per la prossima volta)
function resetMove(mv) {
    if (!mv) return;
    mv.run = (mv.run || 0) + 1;
    if (mv.video) { mv.el.pause(); seekVideo(mv.el, mv.ms / 1000 + 0.004); return; }
    const ctx = mv.el.getContext('2d');
    ctx.clearRect(0, 0, mv.el.width, mv.el.height);
    ctx.drawImage(mv.shots[0].c, 0, 0);
}

// l'unità va davanti al nemico: scatto in avanti (move 1) o teletrasporto (move 2), col pezzo MOVE del video default se c'è
async function goToSpot(a, move, still, away) {
    const mv = !a.removed ? a.move : null;
    if (move === 1) {
        const len = mv ? Math.min(MOVE_SLIDE_MAX, Math.max(MOVE_GO, mv.me - mv.ms)) : MOVE_GO;
        if (mv) {
            a.wrap.classList.add('is-moving');
            playMove(mv);
        }
        await animateTo(a.wrap, { transform: still }, { transform: away }, len, 'ease-out');
        a.wrap.classList.remove('is-moving');
    } else if (move === 2) {
        if (mv) {
            // sparisce come nel video (fascio di luce, ombra...), poi lo stesso ultimo fotogramma compare davanti al nemico
            // e da lì parte subito l'attacco (che nel gioco comincia proprio con l'unità che ricompare)
            a.wrap.classList.add('is-moving');
            await playMove(mv);
            a.wrap.style.transform = away;
            await wait(60);
            a.wrap.classList.remove('is-moving');
        } else {
            await animateTo(a.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE);
            a.wrap.style.transform = away;
            await animateTo(a.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
        }
    }
    if (mv) resetMove(mv);
}

/* le 6 unità della squadra */
function renderSceneUnits() {
    const layer = $('sceneUnits');
    for (let i = 0; i < 6; i++) {
        const slot = team.slots[i];
        const cur = actors[i];
        if (cur && (!slot || cur.id !== slot.id)) {
            removeActor(cur);
            actors[i] = null;
            acted.delete(i);
        }
        if (!slot || actors[i]) continue;
        const u = unitById.get(slot.id);
        if (!u) continue;
        actors[i] = createActor(u, false);
        layer.appendChild(actors[i].wrap);
    }
    layoutScene();
    checkTurnEnd();
}

function sizeMedia(media, k0, mirror) {
    if (!media || !media.el) return;
    const el = media.el;
    if (!media.m) { el.style.visibility = 'hidden'; return; }
    const scene = $('teamScene');
    const k = media.icon ? (scene.clientHeight * 0.16) / media.m.h : k0 * media.scale;
    const w = media.m.w * k, h = media.m.h * k;
    el.style.width = `${w.toFixed(1)}px`;
    el.style.height = `${h.toFixed(1)}px`;
    el.style.left = `${(-(mirror ? 1 - media.m.gx : media.m.gx) * w).toFixed(1)}px`;
    el.style.top = `${(-media.m.gy * h).toFixed(1)}px`;
    el.style.transform = mirror ? 'scaleX(-1)' : '';
    el.style.visibility = '';
}

// più boss giganti nella stessa battaglia (md.nf): stanno nei posti normali, un po' più piccoli
const bossFill = a => (a.mirror && !(a.md && a.md.nf) && a.idle && a.idle.sprite && a.idle.sprite.data.fill) || null;
const BOSS_FRONT = 0.6;                   // fin dove arrivano, in larghezza, i boss che riempiono il loro lato
function actorScale(a) {
    const H = $('teamScene').clientHeight;
    const f = bossFill(a);
    if (f) return BOSS_LOW * H * 1.01 / (f[3] - f[1]) / (GameSprite.SCALE * (a.idle.scale || 1));       // dal bordo in alto alla striscia col drago
    return TEAM_UNIT_SCALE * (H / DUNGEON_STAGE_H) * (a.mirror ? ENEMY_SCALE : 1) * (a.md && a.md.nf ? 0.72 : 1);
}

const BOSS_LOW = 0.95;                    // dove finiscono i boss tagliati in basso (frazione dell'altezza del campo)
function placeActor(a, spot) {
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    // boss enormi: nel gioco il loro disegno è tagliato dietro, quel lato sta contro il bordo sinistro dello schermo
    // (e quelli tagliati anche sotto finiscono dietro la striscia col drago)
    const fill = bossFill(a), cut = fill || (a.mirror && !(a.md && a.md.nf) && a.idle.sprite && a.idle.sprite.data.cut);
    if (fill && spot === a.spot && W) {
        // il dietro contro il bordo sinistro; se il disegno è troppo largo la parte dietro esce un po' dallo schermo
        const px = GameSprite.SCALE * actorScale(a) * a.idle.scale, wide = (fill[2] - fill[0]) * px;
        const out = Math.max(2, Math.min(wide * 0.16, wide - W * BOSS_FRONT));
        spot = a.spot = { x: (fill[2] * px - out) / W, y: (-fill[1] * px - H * 0.005) / H, g: ENEMY_SINGLE.y };
    } else if (cut && spot === a.spot && W) {
        const px = GameSprite.SCALE * actorScale(a) * a.idle.scale, low = a.idle.sprite.data.cutB;
        spot = a.spot = { x: (cut * px - 1) / W + (spot.dx || 0), dx: spot.dx || 0, y: low ? Math.max(0.6, BOSS_LOW - low * px / H) : spot.y };
    }
    a.wrap.style.left = `${(spot.x * W).toFixed(1)}px`;
    a.wrap.style.top = `${(spot.y * H).toFixed(1)}px`;
    // profondità: le unità della squadra tengono SEMPRE quella del loro posto nella formazione (anche mentre attaccano);
    // i nemici che attaccano vengono davanti
    // i boss enormi stanno dietro agli altri nemici, che altrimenti non si vedrebbero
    a.wrap.style.zIndex = String(a.busy && a.mirror && !cut ? 300 : cut ? 30 + Math.round(spot.y * 20) + ((a.md && a.md.part) || 0) : 10 + Math.round(spot.y * 100));
    const k = actorScale(a);
    const flip = a.mirror;
    sizeMedia(a.idle, k, flip);
    sizeMedia(a.atk, k, flip);
    sizeMedia(a.move, k, flip);
    if (a.atkHold && a.atkHold.el && a.atk) sizeMedia({ el: a.atkHold.el, m: a.atk.m, scale: a.atk.scale, icon: false }, k, flip);
}

function layoutScene() {
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    if (!W || !H) return;
    actors.forEach((a, i) => { if (a) placeActor(a, TEAM_SLOTS[i]); });
    enemies.forEach(e => placeActor(e, e.spot));
    scene.style.setProperty('--scene-h', `${H}px`);
    scene.querySelectorAll('.scene-slot').forEach((b, i) => {
        const slot = TEAM_SLOTS[i];
        b.style.left = `${(slot.x * 100).toFixed(1)}%`;
        b.style.top = `${(slot.y * 100).toFixed(1)}%`;
        b.hidden = !!team.slots[i];
    });
    placeTargetMark();
}

/* la schermata di battaglia si adatta allo spazio: deve stare tutta senza scorrere */
function sizeScreen() {
    const screen = $('bfScreen');
    const content = $('teamContent');
    const wrap = screen.parentElement;
    if (MS.on) {
        // in missione: barra in alto (40) + schermata + barra in basso (64), tutto nella finestra
        const g = Math.max(0.3, Math.min(window.innerWidth / SCREEN_W, window.innerHeight / (SCREEN_H + 40 + (dbbFootH() || 64))));
        wrap.style.setProperty('--g', `${g.toFixed(4)}px`);
        screen.style.setProperty('--g', `${g.toFixed(4)}px`);
        screen.style.width = `${Math.floor(SCREEN_W * g)}px`;
        screen.style.height = `${Math.floor(SCREEN_H * g)}px`;
        $('teamCards').style.setProperty('--u', `${g.toFixed(4)}px`);
        layoutScene();
        return;
    }
    if (!content.clientHeight) return;
    const wide = window.matchMedia('(min-width: 1000px)').matches;
    const cs = getComputedStyle(content);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const availH = content.clientHeight - padY;
    const availW = wide ? Math.min(wrap.parentElement.clientWidth * 0.58, 760) : wrap.clientWidth;
    let g = Math.min(availW / SCREEN_W, availH / (SCREEN_H + dbbFootH()));
    if (!wide) g = Math.max(g, Math.min(availW / SCREEN_W, 0.45));   // su telefono non troppo piccola
    g = Math.max(0.3, g);
    wrap.style.setProperty('--g', `${g.toFixed(4)}px`);
    screen.style.setProperty('--g', `${g.toFixed(4)}px`);
    screen.style.width = `${Math.floor(SCREEN_W * g)}px`;
    screen.style.height = `${Math.floor(SCREEN_H * g)}px`;
    $('teamCards').style.setProperty('--u', `${g.toFixed(4)}px`);
    layoutScene();
}

/* ---------- i nemici ---------- */
function buildEnemyList() {
    const order = el => { const i = ELEMENTS.indexOf(el); return i < 0 ? 9 : i; };
    enemyList = units.filter(u => ENEMY_FOLDERS.test((u.animations || {}).idle || ''))
        .sort((a, b) => order(elementKey(a)) - order(elementKey(b)) || unitName(a).localeCompare(unitName(b)));
}

// tendina con tutti i nemici divisi per elemento (uguale per ogni riga: si prepara una volta per lingua)
let enemyOpts = { lang: '', html: '' };
function enemyOptionsHtml() {
    const l = lang();
    if (enemyOpts.lang === l && enemyOpts.html) return enemyOpts.html;
    const html = ELEMENTS.map(el => {
        const list = enemyList.filter(u => elementKey(u) === el);
        if (!list.length) return '';
        return `<optgroup label="${esc(siteT('element.' + el, el))}">${list.map(u => `<option value="${esc(u.id)}">${esc(unitName(u))}</option>`).join('')}</optgroup>`;
    }).join('');
    enemyOpts = { lang: l, html };
    return html;
}

// i nemici in campo, uno per riga: numero, icona e tendina per cambiare proprio quel nemico
function renderEnemyRows() {
    const box = $('enemyRows');
    if (!box) return;
    const opts = enemyOptionsHtml();
    box.innerHTML = enemies.map((e, i) => `<li class="enemy-row" data-i="${i}">
        <span class="er-num">${i + 1}</span>
        <img class="er-thumb" src="${esc(e.u.image || '')}" alt="" draggable="false">
        <select class="er-select notranslate" data-i="${i}" aria-label="${i + 1}. ${esc(unitName(e.u))}">${opts}</select>
    </li>`).join('');
    box.querySelectorAll('.er-select').forEach(sel => { sel.value = enemies[+sel.dataset.i].id; });
    markEnemyRows();
}

// riga dorata = nemico mostrato nella striscia col drago
function markEnemyRows() {
    const box = $('enemyRows');
    if (!box) return;
    box.querySelectorAll('.enemy-row').forEach(r => r.classList.toggle('is-info', +r.dataset.i === infoIdx));
}

function randomEnemyId(not) {
    const list = enemyList.filter(u => u.id !== not);
    const u = list[Math.floor(Math.random() * list.length)];
    return u ? u.id : '';
}

function enemySpot(i, n) {
    return n === 1 ? ENEMY_SINGLE : ENEMY_SLOTS[i];
}

function makeEnemy(id, i, n) {
    const u = unitById.get(String(id));
    if (!u) return null;
    const st = baseStats(u, 'lord').hp ? baseStats(u, 'lord') : baseStats(u, 'base');
    const e = createActor(u, true);
    e.el = elementKey(u);
    e.maxHp = Math.max(ENEMY_MIN_HP, st.hp * ENEMY_HP_MULT);
    e.hp = e.maxHp;
    e.def = st.def;
    e.dead = false;
    e.ko = false;
    e.spot = enemySpot(i, n);
    $('sceneUnits').appendChild(e.wrap);
    return e;
}

// mette in campo i nemici (elenco di ID); quelli che mancano si scelgono a caso
function setEnemies(ids) {
    enemies.forEach(removeActor);
    enemies = [];
    const list = (ids || []).filter(id => unitById.has(String(id))).slice(0, 6);
    if (!list.length && enemyList.length) list.push(randomEnemyId());
    list.forEach((id, i) => {
        const e = makeEnemy(id, i, list.length);
        if (e) enemies.push(e);
    });
    enemies.forEach(enemyEnter);
    targetIdx = -1;
    infoIdx = 0;
    team.enemies = enemies.map(e => e.id);
    $('enemyCount').value = String(Math.max(1, enemies.length));
    renderEnemyRows();
    updateTargetInfo();
    layoutScene();
    saveUrl();
}

// clic su un nemico: diventa il bersaglio (compare il mirino); clic di nuovo sullo stesso: si toglie
function setTarget(i) {
    if (i < 0 || !enemies[i] || enemies[i].dead || i === targetIdx) {
        targetIdx = -1;
    } else {
        targetIdx = i;
        showEnemyInfo(i);
    }
    placeTargetMark();
}

function showEnemyInfo(i) {
    if (!enemies[i]) return;
    infoIdx = i;
    updateTargetInfo();
}

// chi attacca: il nemico col mirino, oppure (senza mirino) uno a caso tra quelli vivi
function pickTarget(anyEnemy) {
    const t = enemies[targetIdx];
    if (!anyEnemy && t && !t.dead) return t;
    let alive = enemies.filter(x => !x.dead && !x.ko);
    if (!alive.length) alive = enemies.filter(x => !x.dead);
    return alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
}

// striscia con il drago: elemento, nome e vita del nemico scelto (o dell'ultimo colpito)
function updateTargetInfo() {
    const e = enemies[infoIdx];
    markEnemyRows();
    const elem = $('targetElem');
    if (!e) {
        $('targetName').textContent = '';
        elem.style.visibility = 'hidden';
        $('targetHpFill').style.setProperty('--p', 0);
        $('targetHpText').textContent = '';
        return;
    }
    elem.style.visibility = '';
    elem.style.setProperty('--i', Math.max(0, ELEMENTS.indexOf(e.el)));
    $('targetName').textContent = unitName(e.u);
    const p = Math.max(0, e.hp / e.maxHp);
    $('targetHpFill').style.setProperty('--p', p.toFixed(4));
    $('targetHpText').textContent = `HP: ${e.hp > 0 ? Math.max(1, Math.ceil(p * 100)) : 0}%`;
}

// mezza larghezza del corpo (pixel dello schermo), per far arrivare chi attacca proprio davanti al bersaglio
function bodyHalf(x) {
    const W = $('teamScene').clientWidth;
    const m = x && x.idle && x.idle.m;
    if (!m) return W * 0.045;
    if (x.idle.icon) return W * 0.05;
    return Math.max(W * 0.025, Math.min(W * 0.09, m.side * actorScale(x) * x.idle.scale));
}
const groundY = e => e.spot.g || e.spot.y;
// dove si ferma chi attacca: side = 1 per la squadra (si ferma a destra del nemico), -1 per i nemici (a sinistra dell'unità)
// slot = posto nella formazione di chi attacca (la squadra) o di chi viene attaccato (i nemici non si spostano di fila)
function attackSpot(attacker, slot, target, side) {
    const W = $('teamScene').clientWidth || 1;
    const home = side > 0 ? target.spot : TEAM_SLOTS[slot];
    const gap = Math.max(ATTACK_GAP_MIN, Math.min(ATTACK_GAP_MAX, (bodyHalf(attacker) + bodyHalf(target)) * ATTACK_TOUCH / W));
    if (side < 0) return { x: home.x - gap, y: home.y };
    const row = Math.floor(slot / 2) - 1, col = slot % 2;
    return { x: home.x + gap + col * ATTACK_COL_STEP, y: Math.max(0.45, Math.min(0.95, groundY(target) + row * ATTACK_ROW_STEP)) };
}

// dove si ferma chi attacca tutti i nemici: al centro del campo
function aoeSpot(slot) {
    const row = Math.floor(slot / 2) - 1, col = slot % 2;
    return { x: AOE_SPOT.x + col * AOE_COL_STEP, y: AOE_SPOT.y + row * AOE_ROW_STEP };
}

// centro del corpo di un nemico (dove escono i numeri e i cristalli)
function enemyBody(e) {
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const up = e.idle.m ? (e.idle.icon ? H * 0.16 : e.idle.m.up * actorScale(e) * e.idle.scale) : H * 0.15;
    if (e.aim && e.idle.m) {
        const px = GameSprite.SCALE * actorScale(e) * e.idle.scale;
        return { x: e.spot.x * W + e.aim[0] * px, y: e.spot.y * H + e.aim[1] * px, up: e.aim[2] * px };
    }
    return { x: e.spot.x * W, y: e.spot.y * H - up * 0.5, up };
}

// mirino sul nemico scelto (gira su se stesso)
function placeTargetMark() {
    const mark = $('targetMark');
    const e = enemies[targetIdx];
    if (targetIdx < 0 || !e || e.dead || !e.idle.m) { mark.hidden = true; return; }
    const b = enemyBody(e);
    mark.hidden = false;
    mark.style.left = `${b.x.toFixed(1)}px`;
    mark.style.top = `${b.y.toFixed(1)}px`;
}

// scossa e lampo di chi viene colpito (non a ogni colpo: con le combo lunghe non si vede la differenza)
const HIT_SHAKE = [{ translate: '0 0' }, { translate: '-3px 0', offset: 0.25 }, { translate: '3px 0', offset: 0.75 }, { translate: '0 0' }];
const HIT_LIGHT = [{ filter: 'brightness(2.6)' }, { filter: 'brightness(1)' }];
function hitFlash(x) {
    const now = gameNow();
    if (!x.wrap || !x.wrap.animate || now - (x.flashAt || -1e9) < 140) return;
    x.flashAt = now;
    const o = { duration: 160 / speed };
    x.wrap.animate(HIT_SHAKE, o);
    const cl = x.wrap.classList;
    x.wrap.querySelectorAll(cl.contains('is-moving') ? '.media-move' : cl.contains('is-attacking') ? '.media-atk, .media-atk-hold' : '.media-idle').forEach(m => m.animate(HIT_LIGHT, o));
}
const enemyHitFlash = hitFlash;

// HP a 0: il nemico RESTA in campo (si vedono tutti i colpi, le combo e i danni di tutti), sparisce a fine turno
function defeatEnemy(e) {
    if (e.dead || e.ko) return;
    e.ko = true;
    e.hp = 0;
    e.wrap.classList.add('is-ko');
    if (MS.on && msHolds(e)) return;          // non è ancora finita: resiste al KO o ha un'altra forma (msPhases)
    if (MS.on) msDrop(e);
}

// a fine turno: i nemici a 0% spariscono; se non ne resta nessuno arrivano nuovi nemici a caso
async function resolveDeaths() {
    if (MS.on && actors.every(x => !x || x.dead)) return false;          // squadra a terra: prima "Continua" o "Riprova"
    const grown = MS.on ? await msPhases() : false;                      // boss con più forme: è arrivata la forma dopo
    const ko = enemies.filter(e => e.ko && !e.dead);
    if (!ko.length) return grown;
    snd(ko.some(e => e.md && e.md.boss) ? 'kobig' : 'ko');
    ko.forEach(e => {
        e.dead = true;
        e.wrap.classList.add('is-dead');
        if (enemies[targetIdx] === e) targetIdx = -1;
    });
    placeTargetMark();
    if (MS.on) await msAfterDeaths(ko);
    else await wait(ENEMY_DEATH_TIME);
    if (!enemies.every(x => x.dead)) {
        // la striscia col drago cambia nemico solo se quello mostrato è stato sconfitto
        if (!enemies[infoIdx] || enemies[infoIdx].dead) {
            const k = enemies.findIndex(x => !x.dead);
            if (k >= 0) showEnemyInfo(k);
        }
        return grown;
    }
    sphWin();
    if (MS.on) return msAfterWave();
    const n = Math.max(1, enemies.length);
    setEnemies(Array.from({ length: n }, () => randomEnemyId()));
    await wait(ENTER_GAP * n + Math.max(ENTER_DASH, ENTER_TELEPORT));
    return true;
}

// i nemici entrano in campo: chi si muove fa lo scatto in avanti da sinistra, gli altri compaiono come con un teletrasporto
function enemyEnter(e, k) {
    if (!e.wrap.animate) return;
    // si aspetta che l'animazione del nemico sia caricata, così l'entrata si vede tutta
    e.wrap.style.opacity = '0';
    Promise.race([e.idle.ready, waitReal(1500)]).then(() => {
        if (e.removed) return;
        e.wrap.style.opacity = '';
        enemyEnterNow(e, k);
    });
}
function enemyEnterNow(e, k) {
    const W = $('teamScene').clientWidth;
    const delay = k * ENTER_GAP;
    if (unitMoveType(e.u) === 1) {
        const from = `translate(${(-(e.spot.x + 0.35) * W).toFixed(1)}px, 0px)`;
        e.wrap.animate([{ transform: from }, { transform: 'translate(0px, 0px)' }], { duration: ENTER_DASH / speed, delay: delay / speed, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'backwards' });
    } else {
        e.wrap.animate([
            { opacity: 0, filter: 'brightness(4) saturate(0)', transform: 'scale(1, 0.1)' },
            { opacity: 1, filter: 'brightness(2.5) saturate(0.4)', transform: 'scale(1, 1.15)', offset: 0.45 },
            { opacity: 1, filter: 'brightness(1) saturate(1)', transform: 'scale(1, 1)' }
        ], { duration: ENTER_TELEPORT / speed, delay: delay / speed, easing: 'ease-out', fill: 'backwards' });
    }
}

/* ---------- danni, Spark, combo e overdrive ---------- */
function elementMultiplier(atkEl, defEl) {
    if ((ELEMENT_STRONG[atkEl] || []).includes(defEl)) return { m: DMG.weak, tag: 'weak' };
    if ((ELEMENT_STRONG[defEl] || []).includes(atkEl)) return { m: DMG.resist, tag: 'resist' };
    return { m: 1, tag: '' };
}


// centro del corpo di un'unità della squadra
function unitBody(i) {
    const a = actors[i];
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const spot = TEAM_SLOTS[i];
    const up = a && a.idle.m ? (a.idle.icon ? H * 0.16 : a.idle.m.up * actorScale(a) * a.idle.scale) : H * 0.15;
    return { x: spot.x * W, y: spot.y * H - up * 0.5, up };
}






/* cure delle BB / SBB / UBB, lette dalla descrizione:
   "(greatly) recovers HP for all allies" = cura subito tutti
   "gradually recovers HP ... for 3 turns" = cura a ogni turno per 3 turni */



/* ---------- turno dei nemici: ognuno attacca un'unità della squadra ---------- */



// colpi e danni totali: restano sempre sullo schermo (anche dopo gli attacchi e durante il turno dei nemici),
// così si vede quanto ha fatto la squadra in tutto il turno; ripartono da zero col primo colpo del turno dopo
function addCombo(dmg, spark, crit) {
    if (combo.turn !== turn) {
        combo.hits = combo.dmg = combo.sparks = combo.crits = 0;
        combo.turn = turn;
    }
    combo.hits += 1;
    combo.dmg += dmg;
    if (spark) combo.sparks += 1;
    if (crit) combo.crits = (combo.crits || 0) + 1;
    soon('combo', drawCombo);
}
let comboBumpAt = 0;
function drawCombo() {
    const box = $('comboBox');
    if (!box) return;
    box.hidden = false;
    const hits = box.querySelector('.cb-hits b');
    hits.textContent = String(combo.hits);
    box.querySelector('.cb-dmg').textContent = String(combo.dmg);
    // SPARK e CRITICAL: scritte del gioco (immagini) e numeri del gioco
    const sp = box.querySelector('.cb-spark');
    sp.hidden = !combo.sparks;
    setDigits(sp.querySelector('.cb-count'), combo.sparks);
    const cr = box.querySelector('.cb-crit');
    if (cr) {
        cr.hidden = !combo.crits;
        setDigits(cr.querySelector('.cb-count'), combo.crits || 0);
    }
    const now = performance.now();
    if (hits.animate && now - comboBumpAt > 110) {
        comboBumpAt = now;
        hits.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 200 / speed, easing: 'ease-out' });
    }
}

/* ---------- cristalli: escono dal nemico colpito e cadono a terra; RESTANO sul campo finché tutte le unità
   hanno finito l'azione del turno, poi volano tutti insieme alle unità (come nel gioco) ----------
   cristallo di battaglia = 1 CB per la barra BB di chi ha colpito; cristallo di cura = cura un'unità */
const CRYSTAL_DROP = 700;      // millisecondi: escono dal nemico, cadono e rimbalzano
const CRYSTAL_FLY = 480;       // millisecondi: volano all'unità (a fine azioni)
const CRYSTAL_JITTER = 70;     // partono tutti INSIEME: al massimo pochi millisecondi di differenza, a caso
const CRYSTAL_PICS = {};
[['bc', 'Crystal Battle/drop_battle_crystal.png'], ['hc', 'Crystal Heart/drop_heart_crystal.png']].forEach(([k, f]) => { CRYSTAL_PICS[k] = new Image(); CRYSTAL_PICS[k].src = '../img/Battle img/Crystal/' + f; });
const groundCrystals = [];     // cristalli fermi a terra in attesa della fine delle azioni
// disegnati dal motore degli effetti (davanti alle unità, dietro alla striscia col drago)
function spawnCrystal(kind, e, toSlot, onArrive, at) {      // at = { from, land }: esce da uno scrigno e non da un nemico
    const stage = battleStage();
    const c = { toSlot, onArrive, fly: null };
    if (!at) groundCrystals.push(c);
    if (!stage) return c;
    snd('crystal');
    const W = stage.W, H = stage.H;
    const hc = kind === 'hc', sp = CRYSTAL_SPRITES[hc ? 'hc' : 'bc'], img = CRYSTAL_PICS[hc ? 'hc' : 'bc'];
    const g = H / 440, w = sp.w * sp.scale * g, h = sp.h * sp.scale * g;      // g = 1 pixel del gioco
    const from = at ? at.from : enemyBody(e);
    const land = at ? at.land : { x: from.x + (Math.random() - 0.5) * W * 0.22, y: groundY(e) * H + (Math.random() * 0.07 - 0.02) * H };
    const peakY = Math.min(from.y, land.y) - (0.06 + Math.random() * 0.08) * H, midX = (from.x + land.x) / 2;
    const t0 = gameNow(), dur = CRYSTAL_DROP * (0.9 + Math.random() * 0.25), shine = Math.random() * 2000;
    const ease = p => p * p * (3 - 2 * p), mix = (a, b, p) => a + (b - a) * p;
    c.land = land;
    c.draw = (L, now) => {
        let x = land.x, y = land.y, sc = 1, al = 1, still = false;
        if (c.fly) {
            const f = c.fly, p = (now - f.t0) / f.dur;
            if (p >= 1) { f.done(); return false; }
            const q = Math.max(0, p) ** 1.7;
            x = mix(land.x, f.x, q); y = mix(land.y, f.y, q); sc = 1 - 0.5 * q; al = 1 - 0.75 * q;
        } else {
            const p = (now - t0) / dur;
            if (p < 0.32) { const q = ease(Math.max(0, p) / 0.32); x = mix(from.x, midX, q); y = mix(from.y, peakY, q); sc = 0.4 + 0.6 * q; al = q; }
            else if (p < 0.68) { const q = ease((p - 0.32) / 0.36); x = mix(midX, land.x, q); y = mix(peakY, land.y, q); }
            else if (p < 1) { const q = Math.abs(1 - (p - 0.68) / 0.16); y = land.y - 0.025 * H * (1 - q * q); }
            else still = true;
        }
        if (img.naturalWidth) {
            // 3 disegni: fermo, poi brilla un attimo ogni 2 secondi
            const s = ((performance.now() + shine) % 2000) / 2000, fr = s < 0.8333 ? 0 : s < 0.9167 ? 1 : 2;
            const iw = img.naturalWidth / 3, ih = img.naturalHeight, ww = w * sc, hh = h * sc;
            L.quad(img, ww / iw, 0, 0, hh / ih, x - ww / 2, y - h * 0.85 + (h - hh) / 2, fr * iw, 0, iw, ih, 1, 1, 1, al, false);
        }
        return still ? 'still' : true;
    };
    if (at) at.put(c.draw);
    else { stage.add({ l: 'front', draw: c.draw }); if (msGround.length) msRaise(); }
    return c;
}

// fine delle azioni di tutte le unità: i cristalli a terra volano alle unità (la barra BB e le cure arrivano adesso)
// (nelle missioni anche zel e karma, che vanno ai contatori in alto)
function collectCrystals(some) {
    const list = some || groundCrystals.splice(0);
    const stage = battleStage();
    if (!list.length) return Promise.resolve();
    return Promise.all(list.map(c => new Promise(resolve => {
        let arrived = false;
        const done = () => { if (arrived) return; arrived = true; if (c.onArrive) c.onArrive(); resolve(); };
        if (c.flyNow) { c.flyNow(done); later(() => { c.give(); done(); }, MS_FLY * 1.25 + 700); return; }
        if (!c.draw || !stage) { done(); return; }
        const home = TEAM_SLOTS[c.toSlot] || { x: 0.7, y: 0.7 };
        const dur = CRYSTAL_FLY * (0.92 + Math.random() * 0.16), late = Math.random() * CRYSTAL_JITTER;
        c.fly = { t0: gameNow() + late, dur, x: home.x * stage.W, y: home.y * stage.H - 0.07 * stage.H, done };   // tutti insieme, anche se qualcuno sta ancora rimbalzando
        stage.wake();
        later(done, late + dur + 250);       // per sicurezza (pagina nascosta)
    })));
}

// cristallo di cura arrivato: la vita dell'unità brilla un attimo
function healFlash(i) {
    soon('heal' + i, () => {
        const card = cardOf(i);
        if (!card) return;
        card.classList.remove('is-healed');
        void card.offsetWidth;
        card.classList.add('is-healed');
    });
}


/* BB / SBB / UBB: quanti colpi e su chi, letti dalla descrizione (in inglese) della skill
   "15 combo ... attack on all enemies" = 15 colpi su TUTTI i nemici
   "... on single enemy" = un nemico solo, "... on 3 random enemies" = nemici a caso,
   nessun attacco (solo aumenti o cure) = nessun danno */
function burstInfo(u, kind) {
    const b = (battle[u.id] || {})[kind] || {};
    if (kind === 'atk') return { hits: Math.max(1, num(b.hits) || 1), dc: Math.max(1, num(b.dc) || 1), mode: 'single' };
    const desc = skillDesc(u, kind).en || '';
    const m = desc.match(/(\d+)\s*combo/i);
    const hits = Math.max(1, (m ? +m[1] : num(b.hits)) || 1);
    let mode = 'single';
    if (/\ball (foes|enemies)\b/i.test(desc)) mode = 'all';
    else if (/random (foes|enemies|targets)|\d+ random/i.test(desc)) mode = 'random';
    else if (/single (foe|enemy|target)/i.test(desc)) mode = 'single';
    else if (desc && !/attack|combo|damage/i.test(desc)) mode = 'none';
    return { hits, dc: Math.max(1, num(b.dc) || 1), mode };
}



/* ---------- barra BB (si riempie con i CB dei colpi, in due giri per la SBB) ---------- */
function burstCosts(u) {
    const b = battle[u.id] || {};
    return { bb: num(b.bb && b.bb.cost), sbb: num(b.sbb && b.sbb.cost), ubb: num(b.ubb && b.ubb.cost) };
}



/* ---------- l'attacco ---------- */
function showBanner(text) {
    const box = $('bbBanner');
    box.querySelector('.bb-text').textContent = text;
    box.hidden = false;
    box.classList.remove('is-on');
    void box.offsetWidth;
    box.classList.add('is-on');
    clearTimeout(showBanner.timer);
    showBanner.timer = setTimeout(() => { box.hidden = true; box.classList.remove('is-on'); }, 1700);
}

async function playMedia(media) {
    await battleGo();
    const el = media.el;
    if (media.video) {
        try { el.currentTime = 0; } catch (err) { /* niente */ }
        applySpeedTo(el);
        try { await el.play(); } catch (err) { /* niente */ }
        const d = isFinite(el.duration) && el.duration > 0 ? el.duration : media.dur;
        return (d || UNKNOWN_ATK_TIME) / speed;
    }
    // immagine animata: cambiando l'indirizzo (solo dopo il #) ricomincia dal primo fotogramma
    el.src = `${String(media.src).split('#')[0]}#a${++restartCount}`;
    media.playStart = battleReal();
    return media.dur || UNKNOWN_ATK_TIME;
}


async function attack(i, burst, again, via) {
    const a = actors[i];
    if (!a || a.busy || a.dead || phase !== 'player') return;
    if (!again && acted.has(i)) return;
    // Paralisi: l'unità salta il turno
    if (!again && a.ails && a.ails.paralysis) {
        acted.add(i);
        floatOnUnit(i, ailName('paralysis'), 'is-ail');
        setCardState(i);
        checkTurnEnd();
        return;
    }
    // burst: true = la BB più forte pronta; 'bb' / 'sbb' / 'ubb' = quella scelta col dito (come nella guida del gioco)
    const ready = readyKind(a);
    if (burst && !again && !ready && !via) return;          // BB non ancora pronta
    let wanted = typeof burst === 'string' ? burst : ready;
    if (via) { /* BB o SBB del compagno: quella scelta */ }
    else if (wanted === 'sbb' && ready !== 'sbb') wanted = ready;      // SBB solo con la barra dorata piena (con la UBB pronta: UBB)
    if (wanted === 'ubb' && ready !== 'ubb') wanted = ready;
    const target = pickTarget();
    if (!target) return;
    a.target = target;
    const u = a.u;
    const kind = again || (burst ? wanted : 'atk');
    const plan = attackPlan(i, a, kind, via);
    const hits = plan.hits;
    a.busy = true;
    acted.add(i);
    if (!again) snd('tap');
    a.wrap.classList.add('is-busy');
    setCardState(i);
    const atkLoad = ensureAtk(a);
    if (kind !== 'atk') {
        if (MS.on && !again) msNoteBurst(i, kind);
        if (!again && !via) {
            // BB, SBB e UBB consumano TUTTA la barra (come nel gioco)
            const spent = burstCostsCut(a)[kind] || 0;
            a.gauge = 0;
            if (kind !== 'ubb') sphRefund(i, a, spent);
            if (kind === 'ubb') dbbUbbUsed();
            if (kind === 'ubb') a.ubbMode = false;     // dopo la UBB l'unità torna normale (BB / SBB)
            updateOd();
        }
        updateCardGauge(i);
        fireTriggers(i, c => c.afterBurst);
        // scena della BB / SBB / UBB (come nel gioco), poi l'unità attacca.
        // Anche quando la BB parte una seconda volta ("activates BB/SBB/UBB twice"): stessa scena di quando la attivi tu
        await playCutin(i, kind, via);
    }
    const atk = await Promise.race([atkLoad, waitReal(4000).then(() => null)]);
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const home = TEAM_SLOTS[i];
    const move = hits ? unitMoveType(u) : 3;
    const spot = plan.segs.some(sg => sg.mode === 'all') ? aoeSpot(i) : attackSpot(a, i, target, 1);
    const away = `translate(${((spot.x - home.x) * W).toFixed(1)}px, ${((spot.y - home.y) * H).toFixed(1)}px)`;
    const still = 'translate(0px, 0px)';
    layoutScene();
    await goToSpot(a, move, still, away);
    let dur = UNKNOWN_ATK_TIME / speed;            // dur = secondi veri dell'animazione d'attacco
    if (atk && !a.removed) {
        a.wrap.classList.add('is-attacking');
        dur = await playMedia(atk);
    }
    // effetti del gioco (tagli, esplosioni, sfondo scuro, raggi...): partono con l'animazione d'attacco e vanno insieme
    const run = startFx(fxMove(via || u, kind), { who: a, foe: false, target: () => a.target, all: plan.segs.some(sg => sg.mode === 'all'), segs: plan.segs });
    // effetti della BB (aumenti, cure, barre, barriere...): a metà dell'animazione
    if (kind !== 'atk') {
        battleTimeout(() => {
            if (actors[i] !== a || a.dead) return;
            applyBurstEffects(i, a, kind, via);
            if (!hits) enemies.filter(e => !e.dead && !e.ko).forEach(e => plan.enemyFx.forEach(f => applyToEnemy(e, f)));
        }, dur * 500);
    }
    for (let k = 0; k < hits; k++) {
        const seg = segOf(plan, k);
        if (run && k < run.hitFrames.length) {
            // i colpi arrivano nei fotogrammi del gioco
            later(() => landHit(i, a, kind, seg, plan), run.left(run.hitFrames[k]));
            continue;
        }
        const f = hits === 1 ? HIT_START : HIT_START + (HIT_END - HIT_START) * k / (hits - 1);
        battleTimeout(() => landHit(i, a, kind, seg, plan), f * dur * 1000);
    }
    await waitReal(dur * 1000);
    // l'unità resta lì fino all'ultimo colpo; con la UBB finché tutti gli effetti non sono finiti.
    // L'animazione d'attacco si vede UNA volta sola: finita quella, l'unità sta ferma mentre gli effetti continuano
    // (le immagini animate .webp dell'iPhone altrimenti ripartono da capo a ripetizione)
    if (run) {
        const left = run.left(kind === 'ubb' ? run.end : hits && run.hitFrames.length ? Math.max(...run.hitFrames) + 8 : 0);
        if (left > 0) {
            a.wrap.classList.remove('is-attacking');
            endAtkHold(a);
            if (atk && atk.video) atk.el.pause();
            await (kind === 'ubb' ? fxWait(run) : wait(left));
        }
    }
    a.wrap.classList.remove('is-attacking');
    endAtkHold(a);
    if (atk && atk.video) atk.el.pause();
    if (move === 1) await animateTo(a.wrap, { transform: away }, { transform: still }, MOVE_BACK, 'ease-in-out');
    else if (move === 2) {
        await animateTo(a.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE);
        a.wrap.style.transform = still;
        await animateTo(a.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
    }
    a.busy = false;
    a.wrap.classList.remove('is-busy');
    layoutScene();
    // "activates BB twice": a volte la BB parte di nuovo
    if (kind !== 'atk' && !again && !a.dead && actors[i] === a) {
        const dbl = Math.min(100, fxSum(activeFx(i), 'double'));
        if (dbl && Math.random() * 100 < dbl) {
            await wait(250);
            await attack(i, true, kind, via);     // di nuovo con la sua scena (illustrazione), senza scritte
            return;
        }
    }
    takeExtra(i);                             // "extra action": può attaccare ancora una volta in questo turno
    setCardState(i);
    renderEffectsSoon();
    checkTurnEnd();
}

// tutti all'attacco (con AUTO usano anche la BB quando è pronta, come nel gioco)
function attackAll(useBurst) {
    if (phase !== 'player') return;
    let n = 0;
    actors.forEach((a, i) => {
        if (a && !a.dead && !a.busy && !acted.has(i)) later(() => attack(i, useBurst === true && !!readyKind(a)), (n++) * 140);
    });
}


// quando tutte le unità (vive) hanno attaccato: attacchi a fine turno, poi tocca ai nemici, poi un nuovo turno
function checkTurnEnd() {
    if (phase !== 'player') return;
    const present = actors.map((a, i) => (a && !a.dead ? i : -1)).filter(i => i >= 0);
    if (!present.length || present.some(i => !acted.has(i) || actors[i].busy)) return;
    clearTimeout(checkTurnEnd.timer);
    checkTurnEnd.timer = later(async () => {
        if (phase !== 'player' || actors.some(a => a && a.busy)) return;
        phase = 'end';
        await collectCrystals();          // tutte le unità hanno finito: i cristalli volano alle unità
        await endOfPlayerTurn();
        const newWave = await resolveDeaths();
        phase = 'player';
        if (!newWave && enemies.some(e => !e.dead && !e.ko)) {
            await enemyTurn();
            await resolveDeaths();
        }
        await wait(250);
        newTurn();
    }, TURN_PAUSE);
}

function setAuto(on) {
    autoOn = on;
    $('autoBtn').classList.toggle('is-on', on);
    $('autoBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) attackAll(true);
}

/* ---------- riquadri delle unità: come in battaglia nel gioco ---------- */
function renderCards() {
    const grid = $('teamCards');
    grid.innerHTML = team.slots.map((slot, i) => {
        const pos = `style="--c:${i % 2};--r:${Math.floor(i / 2)}"`;
        if (!slot) {
            return `<button type="button" class="bcard is-empty" data-slot="${i}" data-act="pick" ${pos}>
                <span class="bc-base spr"></span><span class="bc-frame spr"></span>
                <span class="bc-add notranslate">${esc(tx(TT.add))}</span></button>`;
        }
        const u = unitById.get(slot.id);
        if (!u) return `<span class="bcard is-empty" data-slot="${i}" ${pos}></span>`;
        const st = unitStats(u, slot.type, slot);
        const el = Math.max(0, ELEMENTS.indexOf(elementKey(u)));
        const lf = i === team.leader ? 'is-l' : (i === team.friend ? 'is-f' : '');
        return `<button type="button" class="bcard" data-slot="${i}" data-act="attack" ${pos} title="${esc(tx(TT.attackHint))}">
                <span class="bc-base spr"></span>
                <span class="bc-glow"></span>
                <canvas class="bc-bolt"></canvas>
                <span class="bc-clip"><img class="bc-face" src="${esc(battleImgSrc(u))}" data-alt="${esc(battleImgSrc(u) !== BATTLE_IMG(u.id) ? BATTLE_IMG(u.id) : '')}" data-thumb="${esc(u.image || '')}" alt="" draggable="false"></span>
                <span class="bc-frame spr"></span>
                <span class="bc-elem spr" style="--i:${el}"></span>
                ${lf ? `<span class="bc-lf ${lf}"></span>` : ''}
                <span class="bc-info">
                    <span class="bc-namebg spr"></span>
                    <span class="bc-name notranslate">${esc(unitName(u))}</span>
                    <span class="bc-hpnum notranslate">${st.hp}/${st.hp}</span>
                    <span class="bc-hp spr"><span class="bc-empty spr"></span><span class="bc-fill-wrap is-hpbar" style="--p:1"><span class="bc-fill spr is-hp"></span></span><span class="bc-fill-wrap is-shieldbar" style="--p:0"><span class="bc-fill spr is-shield"></span></span></span>
                    <span class="bc-bblabel spr"></span>
                    <span class="bc-bb spr"><span class="bc-empty spr"></span><span class="bc-fill-wrap is-bb" style="--p:0"><span class="bc-fill spr is-bb"></span></span><span class="bc-fill-wrap is-sbb" style="--p:0"><span class="bc-fill spr is-sbb"></span></span></span>
                </span>
            </button>`;
    }).join('');
    // immagine di battaglia che manca: si prova l'altra cartella (unità europee), poi l'icona quadrata
    grid.querySelectorAll('.bc-face').forEach(img => {
        const next = [img.dataset.alt, img.dataset.thumb].filter(Boolean);
        const onError = () => {
            const src = next.shift();
            if (!src) { img.removeEventListener('error', onError); return; }
            if (src === img.dataset.thumb) img.classList.add('is-thumb');
            img.src = src;
        };
        img.addEventListener('error', onError);
    });
    team.slots.forEach((s, i) => { if (s) { updateCardGauge(i); updateCardHp(i); setCardState(i); } });
}

// vita sul riquadro: numeri e barra (rossa quando è bassa)
function updateCardHp(i) { soon('hp' + i, () => drawCardHp(i)); }
function drawCardHp(i) {
    const a = actors[i];
    const card = cardOf(i);
    if (!a || !card || card.classList.contains('is-empty') || !a.maxHp) return;
    const p = Math.max(0, a.hp / a.maxHp);
    card.querySelector('.bc-hpnum').textContent = `${Math.round(a.hp)}/${a.maxHp}`;
    card.querySelector('.bc-fill-wrap.is-hpbar').style.setProperty('--p', p.toFixed(3));
    card.classList.toggle('is-mid', p > 0 && a.hp < a.maxHp);
    card.classList.toggle('is-low', p > 0 && p < 0.25);
    // scudo: seconda barra della vita, viola, sopra quella verde (si accorcia quando prende i colpi)
    const sh = !a.dead && a.shield && a.shield.hp > 0 ? a.shield : null;
    const bar = card.querySelector('.bc-fill-wrap.is-shieldbar');
    if (bar) bar.style.setProperty('--p', sh ? Math.min(1, sh.hp / Math.max(1, sh.max)).toFixed(3) : '0');
    card.classList.toggle('has-shield', !!sh);
}

function cardOf(i) {
    return document.querySelector(`#teamCards .bcard[data-slot="${i}"]`);
}


/* fulmini sul riquadro quando la BB è pronta (come nel gioco): luce blu-bianca per la BB,
   gialla chiara per la SBB. Sono leggeri e stanno dietro a tutto: immagine, cornice, nome e barre. */
const BOLT_COLORS = {
    bb: { glow: 'rgba(110, 160, 255, 0.35)', core: 'rgba(200, 225, 255, 0.4)' },
    sbb: { glow: 'rgba(255, 220, 90, 0.32)', core: 'rgba(255, 245, 190, 0.38)' },
    ubb: { glow: 'rgba(255, 60, 50, 0.36)', core: 'rgba(255, 190, 180, 0.4)' }
};
const BOLT_FPS = 9;
let boltRaf = 0, boltLast = 0;

function boltPoints(x1, y1, x2, y2, rough) {
    let pts = [[x1, y1], [x2, y2]];
    let d = rough;
    for (let it = 0; it < 5; it++) {
        const next = [pts[0]];
        for (let k = 1; k < pts.length; k++) {
            const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
            const len = Math.hypot(bx - ax, by - ay) || 1;
            const off = (Math.random() - 0.5) * d;
            next.push([(ax + bx) / 2 - (by - ay) / len * off, (ay + by) / 2 + (bx - ax) / len * off], pts[k]);
        }
        pts = next;
        d /= 2;
    }
    return pts;
}

function drawBolt(ctx, pts, color, w) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.shadowColor = color.glow;
    ctx.shadowBlur = w * 3;
    ctx.strokeStyle = color.glow;
    ctx.lineWidth = w * 2.2;
    ctx.stroke();
    ctx.shadowBlur = w;
    ctx.strokeStyle = color.core;
    ctx.lineWidth = w * 0.5;
    ctx.stroke();
}

function drawCardBolts(canvas, kind) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const color = BOLT_COLORS[kind] || BOLT_COLORS.bb;
    // a volte niente (resta il fondo scuro), a volte uno o due lampi sfumati
    const r = Math.random();
    const n = r < 0.3 ? 0 : (r < 0.75 ? 1 : 2);
    const lw = Math.max(1.5, h / 22);
    for (let k = 0; k < n; k++) {
        const pts = boltPoints(Math.random() * w * 0.3, Math.random() * h, w * (0.65 + Math.random() * 0.35), Math.random() * h, h * 0.7);
        drawBolt(ctx, pts, color, lw);
        // un ramo più piccolo
        const p = pts[Math.floor(pts.length * (0.3 + Math.random() * 0.4))];
        drawBolt(ctx, boltPoints(p[0], p[1], p[0] + (Math.random() - 0.3) * w * 0.3, p[1] + (Math.random() - 0.5) * h * 0.8, h * 0.3), color, lw * 0.6);
    }
}

function startBolts() {
    if (boltRaf) return;
    const tick = now => {
        const cards = document.querySelectorAll('#teamCards .bcard.is-ready');
        if (!cards.length) { boltRaf = 0; return; }
        boltRaf = requestAnimationFrame(tick);
        if (now - boltLast < (fxBusy() ? 2200 : 1000) / BOLT_FPS) return;
        boltLast = now;
        cards.forEach(card => {
            const c = card.querySelector('.bc-bolt');
            if (c) drawCardBolts(c, card.dataset.bolt);
        });
    };
    boltRaf = requestAnimationFrame(tick);
}

// riquadro: normale, premuto (mentre attacca) o grigio (ha già attaccato in questo turno)
function setCardState(i) {
    const a = actors[i];
    const card = cardOf(i);
    if (!card) return;
    card.classList.toggle('is-busy', !!(a && a.busy));
    card.classList.toggle('is-done', !!(a && !a.busy && !a.dead && acted.has(i)));
    card.classList.toggle('is-dead', !!(a && a.dead));
    // unità già usata: niente scritta d'aiuto passandoci sopra
    if (cardLocked(i)) card.removeAttribute('title');
    else card.title = tx(TT.attackHint);
    card.classList.toggle('is-bonded', !!(a && bondOf(i)));
    dbbDrawSoon();
}
// riquadro di un'unità che in questo turno non può più fare niente (ha già attaccato o difeso, sta attaccando,
// è KO, o tocca ai nemici): come nel gioco non si può più toccare, premendolo non si vede niente
function cardLocked(i) {
    const a = actors[i];
    return !!a && (a.dead || a.busy || acted.has(i) || phase !== 'player');
}

/* ---------- elenco della squadra (a destra): tipo, leader, amico, cambia, togli ---------- */
// bottone "SP" (solo unità con abilità SP): mostra quanti SP sono usati
function spBtn(slot, u) {
    const list = spList(u);
    if (!list) return '';
    const used = spUsed(slot, list);
    return `<button type="button" class="tbtn te-sp notranslate${used || slot.op ? ' is-set' : ''}" data-act="sp" title="${esc(tx(SP_T.button))}" aria-label="${esc(tx(SP_T.button))}">SP${used ? `<small>${used}</small>` : ''}</button>`;
}

/* ---------- GESTISCI SQUADRA: come la schermata "Manage Squad" del gioco ----------
   Le 5 unità tue stanno a X (2 in alto, 1 al centro, 2 in basso), ognuna sul suo piedistallo
   (img/Battle img/unit_table.png) con l'animazione idle: il centro della sua ombra al centro del cerchio in mezzo.
   Sotto ogni piedistallo il riquadro con Lv., HP, COSTO, ATK, DEF, REC, l'elemento e i comandi. Il posto 4 sta a parte (a destra su PC).
   I posti corrispondono alla formazione in battaglia:
     in alto a sinistra = posto 1 (fila dietro)     in alto a destra = posto 2 (fila dietro)
     al centro          = posto 3 (fila in mezzo)   a parte          = posto 4 (fila in mezzo, a destra)
     in basso a sinistra = posto 5 (fila davanti)   in basso a destra = posto 6 (fila davanti)
   L'amico (scritta AMICO) e il leader (scritta LEADER) possono stare in qualsiasi posto.
   "Cambia posizione": tocchi un'unità e poi il posto dove metterla: le due si scambiano anche nel campo e nei riquadri. */
// PC: posizioni nella schermata (frazioni di larghezza e altezza). Le 5 a X stanno nel 64% a sinistra, il posto 4 a destra.
// bx = riquadro spostato verso l'esterno (in --k), per lasciar vedere l'unità al centro.
// Telefono: la stessa X larga quanto la schermata (px, py = piedi in --k, pbx = riquadro), il posto 4 sotto la X al centro.
const SQUAD_SPOTS = [
    { i: 0, x: 0.16, y: 0.265, bx: -2.5, px: 25, py: 27, pbx: -3 }, { i: 1, x: 0.48, y: 0.265, bx: 2.5, px: 75, py: 27, pbx: 3 },
    { i: 2, x: 0.32, y: 0.52, bx: 0, px: 50, py: 53, pbx: 0 }, { i: 3, x: 0.82, y: 0.52, bx: 0, px: 50, py: 127, pbx: 0 },
    { i: 4, x: 0.16, y: 0.784, bx: -2.5, px: 25, py: 80, pbx: -3 }, { i: 5, x: 0.48, y: 0.784, bx: 2.5, px: 75, py: 80, pbx: 3 }
];
const TABLE_IMG = { w: 194, h: 104, cx: 96, cy: 37.5 };   // immagine del piedistallo e centro del cerchio in mezzo (px)
const TABLE_HEADROOM = 0.95;              // spazio sopra il piedistallo per l'unità (x la larghezza del piedistallo)
const OUTSIDE_SHADOW_UP = 0.015;          // file di un altro sito (pixel non leggibili): centro dell'ombra un po' sopra il punto a terra
const SQ_T = {
    leaderBtn: { it: 'Cambia leader', en: 'Change Leader', es: 'Cambiar líder', fr: 'Changer de chef', 'zh-CN': '更换队长', ja: 'リーダー変更' },
    swapBtn: { it: 'Cambia posizione', en: 'Change Position', es: 'Cambiar posición', fr: 'Changer de place', 'zh-CN': '更换位置', ja: '配置変更' },
    done: { it: 'Fatto', en: 'Done', es: 'Listo', fr: 'Terminé', 'zh-CN': '完成', ja: '完了' },
    cost: { it: 'COSTO', en: 'COST', es: 'COSTE', fr: 'COÛT', 'zh-CN': '消耗', ja: 'コスト' },
    leaderTag: { it: 'LEADER', en: 'LEADER', es: 'LÍDER', fr: 'CHEF', 'zh-CN': '队长', ja: 'リーダー' },
    friendTag: { it: 'AMICO', en: 'FRIEND', es: 'AMIGO', fr: 'AMI', 'zh-CN': '好友', ja: 'フレンド' },
    friendTitle: { it: 'Posto 4 (fila in mezzo, a destra)', en: 'Slot 4 (middle row, right)', es: 'Puesto 4 (fila central, derecha)', fr: 'Place 4 (rangée du milieu, à droite)', 'zh-CN': '4号位（中排右侧）', ja: '4番（中列・右）' },
    friendBtn: { it: 'Cambia amico', en: 'Change Friend', es: 'Cambiar amigo', fr: 'Changer d\'ami', 'zh-CN': '更换好友', ja: 'フレンド変更' },
    hintFriend: { it: 'Tocca l\'unità che vuoi come amico', en: 'Tap the unit you want as friend', es: 'Toca la unidad que quieres como amigo', fr: 'Touchez l\'unité à mettre en ami', 'zh-CN': '点击要设为好友的单位', ja: 'フレンドにするユニットをタップ' },
    notBoth: { it: 'L\'amico non può essere anche il leader', en: 'The friend can\'t also be the leader', es: 'El amigo no puede ser también el líder', fr: 'L\'ami ne peut pas être aussi le chef', 'zh-CN': '好友不能同时担任队长', ja: 'フレンドはリーダーにできません' },
    hintLeader: { it: 'Tocca l\'unità che vuoi come leader', en: 'Tap the unit you want as leader', es: 'Toca la unidad que quieres como líder', fr: 'Touchez l\'unité à mettre en chef', 'zh-CN': '点击要设为队长的单位', ja: 'リーダーにするユニットをタップ' },
    hintSwap: { it: 'Tocca un\'unità, poi il posto dove vuoi spostarla', en: 'Tap a unit, then the spot where you want to move it', es: 'Toca una unidad y luego el puesto adonde moverla', fr: 'Touchez une unité, puis la place où la mettre', 'zh-CN': '先点单位，再点要移动到的位置', ja: 'ユニットをタップし、移動先をタップ' },
    hintSwap2: { it: 'Ora tocca il posto dove metterla', en: 'Now tap the spot where to put it', es: 'Ahora toca el puesto donde ponerla', fr: 'Touchez maintenant la place voulue', 'zh-CN': '现在点击目标位置', ja: '移動先をタップしてください' },
    busy: { it: 'Aspetta che finiscano gli attacchi', en: 'Wait for the attacks to end', es: 'Espera a que terminen los ataques', fr: 'Attendez la fin des attaques', 'zh-CN': '请等待攻击结束', ja: '攻撃が終わるまでお待ちください' },
    ls: { it: 'Leader Skill', en: 'Leader Skill', es: 'Habilidad de líder', fr: 'Compétence de chef', 'zh-CN': '队长技能', ja: 'リーダースキル' },
    noLeader: { it: 'Nessun leader: tocca "Cambia leader"', en: 'No leader: tap "Change Leader"', es: 'Sin líder: toca "Cambiar líder"', fr: 'Pas de chef : touchez "Changer de chef"', 'zh-CN': '没有队长：点击“更换队长”', ja: 'リーダーなし：「リーダー変更」をタップ' },
    tapHint: { it: 'Tocca un\'unità (o ⇄) per cambiarla subito, un piedistallo vuoto per aggiungerne una. Sotto ogni unità: tipo, abilità SP e ✕ per toglierla.', en: 'Tap a unit (or ⇄) to change it right away, an empty pedestal to add one. Under each unit: type, SP enhancements and ✕ to remove it.', es: 'Toca una unidad (o ⇄) para cambiarla al momento, un pedestal vacío para añadir una. Debajo de cada unidad: tipo, mejoras SP y ✕ para quitarla.', fr: 'Touchez une unité (ou ⇄) pour la changer tout de suite, un piédestal vide pour en ajouter une. Sous chaque unité : type, améliorations SP et ✕ pour la retirer.', 'zh-CN': '点击单位（或⇄）立即更换，点击空台座添加单位。每个单位下方：类型、SP强化和✕移除。', ja: 'ユニット（または⇄）をタップですぐ変更、空の台座で追加。各ユニットの下：タイプ・SP強化・✕で外す。' }
};
let squadMode = '';         // '' | 'leader' | 'swap'
let squadPick = -1;         // "Cambia posizione": unità toccata per prima
let squadMsg = '';          // messaggio sopra la schermata (es. "aspetta che finiscano gli attacchi")
const tableIdle = new Map();              // animazioni idle già pronte: non ripartono a ogni modifica
let squadResize = null;

function tableIdleOf(u, n) {
    const key = u.id + '#' + (n || 0);
    let media = tableIdle.get(key);
    if (!media) {
        media = createMedia(idleSrc(u), { loop: true, cls: 'te-idle', fallback: u.image || '', sprite: u.realId, motion: 'idle', speed1: true });
        // sempre a velocità 1, anche se la battaglia è a x2 o x3 (anche dopo aver ricaricato la pagina)
        if (media.video) {
            media.el.dataset.speed1 = '1';
            applySpeedTo(media.el);
        }
        media.ready.then(() => { if (media.el.isConnected) sizeOnTable(media, media.tableW || 0); });
        tableIdle.set(key, media);
    }
    return media;
}

// l'unità in piedi sul piedistallo (largo W px): il centro della sua OMBRA al centro del cerchio in mezzo
function sizeOnTable(media, W) {
    const el = media.el;
    media.tableW = W;
    if (!media.m || !W) { el.style.visibility = 'hidden'; return; }
    const r = W / TABLE_IMG.w;
    let k;
    if (media.icon) k = (W * 0.62) / Math.max(media.m.w, media.m.h);
    else {
        k = media.scale * r;                                        // grandezza del gioco rispetto al piedistallo
        const tall = media.m.up * k, wide = media.m.side * 2 * k;
        const maxUp = W * TABLE_HEADROOM + TABLE_IMG.cy * r, maxSide = W * 1.25;
        if (tall > maxUp) k *= maxUp / tall;                          // unità molto grandi: un po' più piccole
        if (wide > maxSide) k *= maxSide / wide;
    }
    const w = media.m.w * k, h = media.m.h * k;
    // punto da mettere sul centro del cerchio: centro dell'ombra (misurato sul file), altrimenti il punto a terra
    const ax = media.icon ? 0.5 : media.m.sx != null ? media.m.sx : media.m.gx;
    const ay = media.icon ? 1 : media.m.sy != null ? media.m.sy : media.m.gy - OUTSIDE_SHADOW_UP;
    el.style.width = `${w.toFixed(1)}px`;
    el.style.height = `${h.toFixed(1)}px`;
    el.style.left = `${(-ax * w).toFixed(1)}px`;
    el.style.top = `${(-ay * h).toFixed(1)}px`;
    el.style.visibility = '';
}

// statistiche del riquadro: quelle finali (con leader skill, extra skill, BB...) se c'è la battaglia
function squadStats(i, slot, u) {
    return actors[i] ? unitFinal(i).final : unitStats(u, slot.type, slot);
}
function squadBox(i, slot, u) {
    const st = squadStats(i, slot, u);
    const cost = num((battle[u.id] || {}).cost);
    const el = Math.max(0, ELEMENTS.indexOf(elementKey(u)));
    const n = v => String(Math.round(v));
    const types = availableTypes(u).map(t => `<option value="${t}"${t === slot.type ? ' selected' : ''}>${TYPE_LABELS[t]}</option>`).join('');
    return `<span class="sq-box">
            <span class="spr sq-elem" style="--i:${el}"></span>
            ${bondBtn(i, u)}
            <span class="sq-r"><i>Lv.</i><b>MAX</b><i>HP</i><b data-k="hp">${n(st.hp)}</b><i class="sq-c">${esc(tx(SQ_T.cost))}</i><b>${cost}</b></span>
            <span class="sq-r"><i>ATK</i><b data-k="atk">${n(st.atk)}</b><i>DEF</i><b data-k="def">${n(st.def)}</b><i>REC</i><b data-k="rec">${n(st.rec)}</b></span>
            <span class="sq-tools">
                <button type="button" class="sq-tb notranslate" data-act="pick" title="${esc(tx(TT.change))}" aria-label="${esc(tx(TT.change))}">&#8644;</button>
                ${u.su ? suEditBtn() : `<select class="sq-type notranslate" data-act="type" aria-label="${esc(tx(TT.type))}">${types}</select>`}
                ${spBtn(slot, u).replace('class="tbtn te-sp', 'class="sq-tb te-sp')}
                ${sphBtn(slot, u)}
                <button type="button" class="sq-tb is-x notranslate" data-act="remove" title="${esc(tx(TT.remove))}" aria-label="${esc(tx(TT.remove))}">&#10005;</button>
            </span>
        </span>`;
}
// un posto: piedistallo, unità, riquadro (o "+" se è vuoto)
function squadSpot(sp) {
    const i = sp.i;
    const slot = team.slots[i];
    const u = slot && unitById.get(slot.id);
    const cls = ['sq-spot', u ? '' : 'is-empty', squadPick === i ? 'is-pick' : '',
        squadMode === 'swap' ? 'can-swap' : '',
        squadMode === 'leader' && u && i !== team.friend ? 'can-lead' : '',
        squadMode === 'friend' && u && i !== team.leader ? 'can-lead' : '', squadMode === 'su' ? 'can-swap' : ''].filter(Boolean).join(' ');
    const tag = !u ? '' : team.leader === i ? `<span class="sq-tag">${esc(tx(SQ_T.leaderTag))}</span>`
        : team.friend === i ? `<span class="sq-tag is-friend">${esc(tx(SQ_T.friendTag))}</span>` : '';
    return `<div class="${cls}" data-slot="${i}" style="--x:${sp.x};--y:${sp.y};--bx:${sp.bx};--px:${sp.px};--py:${sp.py};--pbx:${sp.pbx}" title="${esc(u ? unitName(u) : tx(TT.add))}">
            <span class="sq-anchor">
                <span class="sq-table"></span>
                ${u ? '<span class="sq-unit"></span>' : `<span class="sq-plus">+</span>`}
                ${tag}
                ${u ? squadBox(i, slot, u) : ''}
            </span>
            <span class="sq-num notranslate">${i + 1}</span>
        </div>`;
}

function battleBusyNow() {
    return phase !== 'player' || freeze.on || actors.some(a => a && a.busy);
}

// scambia due posti (le unità tengono vita, barra BB, effetti...): cambiano anche nel campo e nei riquadri della battaglia.
// Il leader e l'amico vanno con la loro unità.
function swapSlots(a, b) {
    if (a === b) return;
    [team.slots[a], team.slots[b]] = [team.slots[b], team.slots[a]];
    [actors[a], actors[b]] = [actors[b], actors[a]];
    const A = acted.has(a), B = acted.has(b);
    acted.delete(a); acted.delete(b);
    if (A) acted.add(b);
    if (B) acted.add(a);
    const fix = k => (k === a ? b : k === b ? a : k);
    team.leader = fix(team.leader);
    team.friend = fix(team.friend);
    if (team.friendSpot != null) team.friendSpot = fix(team.friendSpot);
    actors.forEach(x => { if (x && x.buffs) x.buffs.forEach(bf => { if (bf.from != null) bf.from = fix(bf.from); }); });
    if (spOpen === a || spOpen === b) closeSpDialog();
    if (bondOpen === a || bondOpen === b) closeBondDialog();
    if (sphOpen === a || sphOpen === b) closeSphDialog();
}

function squadTap(i) {
    squadMsg = '';
    const u = team.slots[i] && unitById.get(team.slots[i].id);
    if (squadMode === 'leader' || squadMode === 'friend') {
        if (!u) return;
        const other = squadMode === 'leader' ? team.friend : team.leader;
        if (i === other) { squadMsg = tx(SQ_T.notBoth); renderEditor(); return; }
        if (squadMode === 'leader') team.leader = i;
        else team.friend = i;
        squadMode = '';
        renderAll();
        return;
    }
    if (squadMode === 'su') { squadMode = ''; pickSlot = i; choose(SU_ID); return; }
    if (squadMode === 'swap') {
        if (squadPick < 0) { if (u) squadPick = i; renderEditor(); return; }
        if (squadPick === i) { squadPick = -1; renderEditor(); return; }
        if (battleBusyNow()) { squadMsg = tx(SQ_T.busy); renderEditor(); return; }
        swapSlots(squadPick, i);
        squadPick = -1;
        renderAll();
        return;
    }
    // tocco normale: si cambia subito l'unità (o si aggiunge, se il posto è vuoto)
    openPicker(i);
}

function squadButton(which) {
    squadMsg = '';
    squadPick = -1;
    squadMode = squadMode === which ? '' : which;
    renderEditor();
}

function renderEditor() {
    const box = $('teamEditor');
    const cost = team.slots.reduce((t, s) => t + (s ? num((battle[s.id] || {}).cost) : 0), 0);
    const hint = squadMsg || (squadMode === 'leader' ? tx(SQ_T.hintLeader) : squadMode === 'friend' ? tx(SQ_T.hintFriend)
        : squadMode === 'su' ? tx(SU_T.full) : squadMode === 'swap' ? tx(squadPick >= 0 ? SQ_T.hintSwap2 : SQ_T.hintSwap) : '');
    // leader skill in basso (come nel gioco)
    const lead = team.leader >= 0 && team.slots[team.leader] ? unitById.get(team.slots[team.leader].id) : null;
    const lsName = lead ? skillName(lead, 'ls') : '';
    const lsDesc = lead ? skillDesc(lead, 'ls') : null;
    const ls = `<div class="sq-ls">
            <span class="sq-lspill notranslate">${esc(tx(SQ_T.ls))}</span>
            <b class="sq-lsname notranslate">${esc(lead ? (lsName || '—') : tx(SQ_T.noLeader))}</b>
            ${lsDesc && lsDesc.text ? `<p class="sq-lsdesc${lsDesc.localized || lang() === 'en' ? ' notranslate' : ''}">${esc(lsDesc.text)}</p>` : ''}
        </div>`;
    box.innerHTML = `<div class="sq">
            <div class="sq-head">
                <span class="sq-cost notranslate"><i>${esc(tx(SQ_T.cost))}</i><b>${cost}</b></span>
                <span class="sq-btns">
                    <button type="button" class="sq-btn notranslate${squadMode === 'leader' ? ' is-on' : ''}" data-sq="leader">${esc(squadMode === 'leader' ? tx(SQ_T.done) : tx(SQ_T.leaderBtn))}</button>
                    <button type="button" class="sq-btn notranslate${squadMode === 'swap' ? ' is-on' : ''}" data-sq="swap">${esc(squadMode === 'swap' ? tx(SQ_T.done) : tx(SQ_T.swapBtn))}</button>
                </span>
            </div>
            ${hint ? `<div class="sq-hint notranslate${squadMsg ? ' is-warn' : ''}">${esc(hint)}</div>` : ''}
            <div class="sq-field${squadMode ? ' mode-' + squadMode : ''}">
                <span class="sq-ftitle notranslate">${esc(tx(SQ_T.friendTitle))}</span>
                ${SQUAD_SPOTS.map(squadSpot).join('')}
            </div>
            ${ls}
            <p class="sq-taphint ${txClass(SQ_T.tapHint)}">${esc(tx(SQ_T.tapHint))}</p>
        </div>`;
    // animazioni idle sui piedistalli (le stesse di prima: continuano senza ripartire)
    const seen = {};
    box.querySelectorAll('.sq-spot[data-slot]').forEach(spot => {
        const slot = team.slots[+spot.dataset.slot];
        const u = slot && unitById.get(slot.id);
        const holder = spot.querySelector('.sq-unit');
        if (!u || !holder) return;
        seen[u.id] = (seen[u.id] || 0) + 1;
        const media = tableIdleOf(u, seen[u.id] - 1);
        holder.appendChild(media.el);
        if (media.video) media.el.play().catch(() => { });
    });
    sizeSquadIdles();
    fitSquadBoxes();
    // le schermate cambiano grandezza (finestra, telefono girato, finestra "Cambio unità" aperta): si rimettono a posto
    if (window.ResizeObserver) {
        if (!squadResize) squadResize = new ResizeObserver(() => { sizeSquadIdles(); fitSquadBoxes(); });
        squadResize.disconnect();
        box.querySelectorAll('.sq-field').forEach(s => squadResize.observe(s));
    }
}

// grandezza delle unità: quella del loro piedistallo (uguale per la squadra e per l'amico)
function sizeSquadIdles() {
    document.querySelectorAll('#teamEditor .sq-spot').forEach(spot => {
        const table = spot.querySelector('.sq-table');
        const el = spot.querySelector('.sq-unit .te-idle');
        if (!table || !el) return;
        const media = [...tableIdle.values()].find(m => m.el === el);
        if (media) sizeOnTable(media, table.getBoundingClientRect().width);
    });
}

// numeri sempre dentro il riquadro: se una riga è troppo lunga (es. 5-6 cifre) le scritte diventano un po' più piccole
function fitSquadBoxes() {
    document.querySelectorAll('#teamEditor .sq-box').forEach(box => {
        box.style.fontSize = '';
        const rows = box.querySelectorAll('.sq-r');
        let worst = 1;
        rows.forEach(r => { if (r.clientWidth) worst = Math.max(worst, r.scrollWidth / r.clientWidth); });
        if (worst > 1.001) {
            const fs = parseFloat(getComputedStyle(box).fontSize) || 12;
            box.style.fontSize = `${(fs / worst * 0.97).toFixed(2)}px`;
        }
    });
}

// statistiche dal vivo nei riquadri (durante la battaglia)
function updateSquadStats() {
    document.querySelectorAll('#teamEditor .sq-spot[data-slot]').forEach(spot => {
        const j = +spot.dataset.slot;
        const slot = team.slots[j];
        const u = slot && unitById.get(slot.id);
        if (!u || !actors[j]) return;
        const st = squadStats(j, slot, u);
        spot.querySelectorAll('b[data-k]').forEach(b => { b.textContent = String(Math.round(st[b.dataset.k])); });
    });
    fitSquadBoxes();
}

function renderTotals() {
    const box = $('teamTotals');
    const list = team.slots.map(s => s && { s, u: unitById.get(s.id) }).filter(x => x && x.u);
    if (!list.length) { box.innerHTML = ''; return; }
    const tot = { hp: 0, atk: 0, def: 0, rec: 0 };
    let hits = 0, bc = 0, cost = 0;
    list.forEach(({ s, u }) => {
        const k = team.slots.indexOf(s);
        const st = actors[k] ? unitFinal(k).final : unitStats(u, s.type, s);
        Object.keys(tot).forEach(k => { tot[k] += st[k]; });
        const b = battle[u.id] || {};
        if (b.atk) { hits += num(b.atk.hits); bc += num(b.atk.hits) * num(b.atk.dc); }
        cost += num(b.cost);
    });
    box.innerHTML = `<h2 class="notranslate">${esc(tx(TT.totals))}</h2>
        <div class="ttotals notranslate">
            <div><span>HP</span><b>${fmt(tot.hp)}</b></div>
            <div><span>ATK</span><b>${fmt(tot.atk)}</b></div>
            <div><span>DEF</span><b>${fmt(tot.def)}</b></div>
            <div><span>REC</span><b>${fmt(tot.rec)}</b></div>
            <div><span>${esc(tx(TT.hits))}</span><b>${fmt(hits)}</b></div>
            <div><span>${esc(tx(TT.maxBc))}</span><b>${fmt(bc)}</b></div>
            <div><span>${esc(tx(TT.cost))}</span><b>${fmt(cost)}</b></div>
        </div>`;
}

/* ---------- consigli automatici ---------- */
function renderAdvice() {
    const box = $('teamAdvice');
    const list = team.slots.map((s, i) => s && { i, s, u: unitById.get(s.id) }).filter(x => x && x.u);
    if (!list.length) {
        box.innerHTML = `<h2 class="notranslate">${esc(tx(TT.advice))}</h2><p class="tip ${txClass(TT.empty)}">${esc(tx(TT.empty))}</p>`;
        return;
    }
    const tips = [];   // { kind: 'ok'|'warn'|'info', parts: [{ text, cls }] }
    const add = (kind, obj, vars) => tips.push({ kind, parts: [{ text: tx(obj, vars), cls: txClass(obj) }] });
    if (list.length < 6) add('warn', AT.count, { n: list.length });

    // abilità leader: la descrizione resta a parte, così se è solo in inglese la traduce Google
    const addLs = (idx, obj) => {
        const x = list.find(e => e.i === idx);
        if (!x) return;
        const d = skillDesc(x.u, 'ls');
        if (!d.text) return;
        tips.push({
            kind: 'info', parts: [
                { text: tx(obj, { name: unitName(x.u) }), cls: 'notranslate tip-label' },
                { text: d.text, cls: d.localized ? 'notranslate' : '' }
            ]
        });
    };
    if (team.leader < 0) add('warn', AT.noLeader);
    else addLs(team.leader, AT.leaderSkill);
    if (team.friend < 0) add('warn', AT.noFriend);
    else addLs(team.friend, AT.friendSkill);

    // elementi
    const els = {};
    list.forEach(({ u }) => { const e = elementKey(u); if (e) els[e] = (els[e] || 0) + 1; });
    const elKeys = Object.keys(els);
    if (elKeys.length) {
        add('info', AT.elements, { list: elKeys.map(e => `${siteT('element.' + e, e)} ×${els[e]}`).join(', ') });
        const strong = [...new Set(elKeys.flatMap(e => ELEMENT_STRONG[e] || []))];
        if (strong.length) add('info', AT.strong, { list: strong.map(e => siteT('element.' + e, e)).join(', ') });
        if (elKeys.length === 1 && list.length >= 3) add('info', AT.mono);
        if (elKeys.length >= 4) add('ok', AT.rainbow);
    }

    // ruoli dalle BB / SBB / UBB
    ROLES.forEach(role => {
        const who = list.filter(({ u }) => ['bb', 'sbb', 'ubb'].some(k => (u.su ? suRole(role.key, k) : role.rx.test(skillDesc(u, k).en))));
        const roleName = tx(ROLE_NAMES[role.key]);
        if (who.length) {
            add('ok', AT.roleOk, { role: roleName, names: who.map(({ u }) => unitName(u)).join(', ') });
            if (who.length >= 2 && role.need && role.key !== 'heal') add('info', AT.twice, { role: roleName, names: who.map(({ u }) => unitName(u)).join(', ') });
        } else if (role.need && list.length >= 2) {
            add('warn', AT[role.key]);
        }
    });

    // colpi dell'attacco normale
    const withHits = list.map(({ u }) => ({ u, hits: num((battle[u.id] || {}).atk && battle[u.id].atk.hits) })).filter(x => x.hits);
    if (withHits.length) {
        const total = withHits.reduce((a, x) => a + x.hits, 0);
        const best = withHits.slice().sort((a, b) => b.hits - a.hits).slice(0, 2).map(x => `${unitName(x.u)} (${x.hits})`).join(', ');
        add('info', AT.hitsInfo, { n: total, names: best });
    }

    const icon = { ok: '✔', warn: '!', info: 'i' };
    box.innerHTML = `<h2 class="notranslate">${esc(tx(TT.advice))}</h2><ul class="tips">${tips.map(t =>
        `<li class="tip is-${t.kind}"><span class="tip-icon notranslate" aria-hidden="true">${icon[t.kind]}</span><span class="tip-text">${t.parts.map(p => `<span class="${p.cls}">${esc(p.text)}</span>`).join(' ')}</span></li>`).join('')}</ul>`;
}

function renderGuide() {
    $('teamGuide').innerHTML = `<h2 class="notranslate">${esc(tx(TT.guide))}</h2>` + GUIDE.map((g, i) =>
        `<details class="gsec"${i === 0 ? ' open' : ''}><summary class="${txClass(g.title)}">${esc(tx(g.title))}</summary><p class="${txClass(g.text)}">${esc(tx(g.text))}</p></details>`).join('');
}

function renderTexts() {
    document.title = `Brave Frontier Library - ${tx(TT.title)}`;
    $('teamTitle').textContent = tx(TT.title);
    $('teamIntro').textContent = tx(TT.intro);
    $('teamIntro').className = 'team-intro ' + txClass(TT.intro);
    $('impLabel').textContent = tx(TT.imp);
    $('bgBtn').textContent = tx(TT.changeBg);
    $('linkBtn').textContent = tx(TT.copyLink);
    $('clearBtn').textContent = tx(TT.clear);
    $('pickTitle').textContent = tx(TT.pickTitle);
    $('pickSearch').placeholder = tx(TT.search);
    $('pickRarity').options[0].textContent = tx(TT.allRar);
    $('enemyTitle').textContent = tx(TT.enemies);
    $('enemyCountLabel').textContent = tx(TT.enemyCount);
    $('enemyRandom').textContent = tx(TT.randomEnemies);
    $('enemyLabel').textContent = tx(TT.enemyRows);
    $('teamListTitle').textContent = tx(TT.teamList);
    $('autoBtn').title = tx(TT.auto);
    // AUTO nella lingua del sito (giapponese e cinese hanno la loro immagine, vedi team.css)
    $('autoBtn').dataset.lang = lang();
    $('autoBtn').setAttribute('aria-label', tx(TT.autoLabel));
    $('teamBtn').textContent = tx(TT.changeUnits);
    $('teamDialogTitle').textContent = tx(TT.changeUnits);
    $('teamDialogHint').textContent = tx(TT.changeUnitsHint);
    $('teamDialogHint').className = 'team-dialog-hint ' + txClass(TT.changeUnitsHint);
    $('teamDialogDone').textContent = tx(TT.done);
    $('teamDialogClose').setAttribute('aria-label', tx(TT.closeWin));
    // "Indietro": immagine del gioco nella lingua del sito (talk_tab_stamp_back_off / _on, vedi team.css)
    $('blBack').dataset.lang = lang();
    $('blBack').setAttribute('aria-label', tx(TT.back));
    $('blBack').title = tx(TT.back);
    $('blPrev').setAttribute('aria-label', tx(TT.prev));
    $('blNext').setAttribute('aria-label', tx(TT.next));
    $('dungeonBtn').textContent = tx(TT.changeDungeon);
    $('enemyBtn').textContent = tx(TT.enemySettings);
    $('enemyDialogTitle').textContent = tx(TT.enemySettings);
    $('enemyDialogDone').textContent = tx(TT.done);
    $('enemyDialogClose').setAttribute('aria-label', tx(TT.closeWin));
    $('battleHint').textContent = tx(TT.battleHint);
    $('battleHint').className = 'battle-hint ' + txClass(TT.battleHint);
    $('dmgNote').textContent = tx(TT.dmgNote);
    $('dmgNote').className = 'battle-note ' + txClass(TT.dmgNote);
    renderGuide();
}

function renderAll() {
    fixFriend();
    renderSceneUnits();
    preloadCutins();
    preloadUbbFx();
    loadOdGuide();
    preloadHitTexts();
    drawComboLabels();
    syncTeamHp();
    renderCards();
    renderEditor();
    renderTotals();
    renderAdvice();
    renderEffects();
    updateOd();
    dbbLayout();
    saveUrl();
}

/* ---------- finestre "Cambio unità" (bottone accanto ad AUTO) e "Imposta nemici" (in alto a destra nel campo) ----------
   Su telefono queste parti della pagina stanno molto sotto la battaglia: i bottoni le portano in una finestra.
   Sono le stesse parti della pagina (elenco della squadra con cambia, togli, tipo e leader, "Imp al massimo";
   nemici: quanti, quali, a caso, attaccano tutti): finché la finestra è aperta stanno lì dentro,
   quando si chiude tornano al loro posto. */
const PAGE_DIALOGS = {
    team: { box: 'teamDialog', body: 'teamDialogBody', parts: ['impSwitch', 'teamEditor'] },
    enemy: { box: 'enemyDialog', body: 'enemyDialogBody', parts: ['enemyTools'] }
};
const partHomes = new Map();   // dove sta ogni parte nella pagina
let openDialog = '';
function openPageDialog(name) {
    const dlg = PAGE_DIALOGS[name];
    if (!dlg) return;
    if (openDialog) closePageDialog();
    dlg.parts.forEach(id => {
        const el = $(id);
        if (!partHomes.has(id)) partHomes.set(id, { parent: el.parentNode, next: el.nextSibling });
        $(dlg.body).appendChild(el);
    });
    $(dlg.box).classList.add('is-open');
    $(dlg.box).setAttribute('aria-hidden', 'false');
    document.body.classList.add('dialog-open');
    $(dlg.body).scrollTop = 0;
    openDialog = name;
}

function closePageDialog() {
    const dlg = PAGE_DIALOGS[openDialog];
    if (!dlg) return;
    if (pickSlot >= 0) closePicker();
    closeSpDialog();
    closeSphDialog();
    dlg.parts.forEach(id => {
        const home = partHomes.get(id);
        if (home) home.parent.insertBefore($(id), home.next);
    });
    $(dlg.box).classList.remove('is-open');
    $(dlg.box).setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dialog-open');
    openDialog = '';
}

/* ---------- ELENCO DEGLI EFFETTI (come nel gioco) ----------
   Tenendo premuto un nemico o un'unità sul campo si apre, sopra la striscia col drago e i riquadri,
   l'elenco dei suoi effetti con la grafica del gioco (img/Battle img/battle_buff_list_*):
   - nemico: Buff, Alterazioni di stato, Debuff, Altri effetti
   - unità: Buff, Parametri attuali, Alterazioni di stato, Debuff, Altri effetti, Leader Skills, Extra Skills
   Le frecce ai lati passano al nemico / all'unità prima o dopo; "Indietro" (o Esc) chiude.
   Il contenuto si aggiorna da solo mentre la battaglia va avanti. */
const BL_HEAD = { buffs: 0, ails: 1, debuffs: 2, other: 3, ls: 4, es: 5, params: 8 };
// titoli (immagini battle_buff_list_headline_N.png in inglese, _it / _es / _fr / _zh / _ja nelle altre lingue)
const BL_TITLES = {
    buffs: { it: 'Buff', en: 'Buffs', es: 'Mejoras', fr: 'Bonus', 'zh-CN': '增益效果', ja: '強化効果' },
    ails: { it: 'Alterazioni di stato', en: 'Status Ailments', es: 'Estados alterados', fr: "Altérations d'état", 'zh-CN': '异常状态', ja: '状態異常' },
    debuffs: { it: 'Debuff', en: 'Debuffs', es: 'Penalizaciones', fr: 'Malus', 'zh-CN': '减益效果', ja: '弱体効果' },
    other: { it: 'Altri effetti', en: 'Other Effects', es: 'Otros efectos', fr: 'Autres effets', 'zh-CN': '其他效果', ja: 'その他の効果' },
    ls: { it: 'Abilità Leader', en: 'Leader Skills', es: 'Habilidad de líder', fr: 'Compétence de chef', 'zh-CN': '队长技能', ja: 'リーダースキル' },
    es: { it: 'Abilità Extra', en: 'Extra Skills', es: 'Habilidad extra', fr: 'Compétence extra', 'zh-CN': '额外技能', ja: 'エクストラスキル' },
    params: { it: 'Parametri attuali', en: 'Current Parameters', es: 'Parámetros actuales', fr: 'Paramètres actuels', 'zh-CN': '当前属性', ja: '現在のパラメータ' }
};
// scritte fisse dell'elenco, in tutte le lingue del sito
const BLT = {
    none: { it: 'Nessuno', en: 'None', es: 'Ninguno', fr: 'Aucun', 'zh-CN': '无', ja: 'なし' },
    turn: { it: '{n} turno', en: '{n} turn', es: '{n} turno', fr: '{n} tour', 'zh-CN': '{n}回合', ja: '{n}ターン' },
    turns: { it: '{n} turni', en: '{n} turns', es: '{n} turnos', fr: '{n} tours', 'zh-CN': '{n}回合', ja: '{n}ターン' },
    guard: { it: 'In difesa (GUARD): metà danni', en: 'Guarding (GUARD): half damage', es: 'En guardia (GUARD): mitad de daño', fr: 'En garde (GUARD) : moitié des dégâts', 'zh-CN': '防御中（GUARD）：伤害减半', ja: 'ガード中（GUARD）：ダメージ半減' },
    barrier: { it: 'Scudo {v}', en: 'Barrier {v}', es: 'Escudo {v}', fr: 'Bouclier {v}', 'zh-CN': '护盾 {v}', ja: 'バリア {v}' },
    vspark: { it: 'Danni Spark subiti +{v}%', en: 'Spark damage taken +{v}%', es: 'Daño Spark recibido +{v}%', fr: 'Dégâts Spark subis +{v} %', 'zh-CN': '受到的Spark伤害 +{v}%', ja: '被スパークダメージ +{v}%' },
    vcrit: { it: 'Danni critici subiti +{v}%', en: 'Critical damage taken +{v}%', es: 'Daño crítico recibido +{v}%', fr: 'Dégâts critiques subis +{v} %', 'zh-CN': '受到的暴击伤害 +{v}%', ja: '被クリティカルダメージ +{v}%' },
    velem: { it: 'Danni elementali subiti +{v}%', en: 'Elemental damage taken +{v}%', es: 'Daño elemental recibido +{v}%', fr: 'Dégâts élémentaires subis +{v} %', 'zh-CN': '受到的属性伤害 +{v}%', ja: '被属性ダメージ +{v}%' },
    dot: { it: 'Danni a ogni turno', en: 'Damage over time', es: 'Daño por turno', fr: 'Dégâts à chaque tour', 'zh-CN': '每回合受到伤害', ja: '毎ターンダメージ' }
};
// stati alterati in tutte le lingue del sito (nell'elenco degli effetti)
const BL_AILS = {
    poison: { it: 'Veleno', en: 'Poison', es: 'Veneno', fr: 'Poison', 'zh-CN': '中毒', ja: '毒' },
    weak: { it: 'Indebolimento', en: 'Weak', es: 'Debilidad', fr: 'Faiblesse', 'zh-CN': '虚弱', ja: '衰弱' },
    sick: { it: 'Stordimento', en: 'Sick', es: 'Enfermedad', fr: 'Maladie', 'zh-CN': '疾病', ja: '病気' },
    injury: { it: 'Ferita', en: 'Injury', es: 'Herida', fr: 'Blessure', 'zh-CN': '受伤', ja: '負傷' },
    curse: { it: 'Maledizione', en: 'Curse', es: 'Maldición', fr: 'Malédiction', 'zh-CN': '诅咒', ja: '呪い' },
    paralysis: { it: 'Paralisi', en: 'Paralysis', es: 'Parálisis', fr: 'Paralysie', 'zh-CN': '麻痹', ja: '麻痺' }
};
const blAil = k => (BL_AILS[k] ? tx(BL_AILS[k]) : ailName(k));
// nome dei file nelle altre lingue (cinese = _zh)
const langFile = l => (l === 'zh-CN' ? 'zh' : l);
const BL_LANGS = ['it', 'es', 'fr', 'zh-CN', 'ja'];
let blCur = null;          // { kind: 'enemy' | 'unit', i }
let blTimer = 0;
let blHtml = '';
let blHold = null;         // pressione lunga in corso sul campo
let blSkipClick = false;   // dopo la pressione lunga non si sceglie il bersaglio

function blTurns(n) {
    if (!n || n >= 900) return '';
    return tx(n === 1 ? BLT.turn : BLT.turns, { n });
}
function blIcon(ic) {
    if (!ic || !ICON_SHEETS[ic[0]]) return '<span class="bl-ic is-none"></span>';
    const [sheet, c, r] = ic;
    const sh = ICON_SHEETS[sheet];
    return `<span class="bl-ic" style="background-image:url('${BATTLE_IMG_DIR}${sh.src}');background-size:calc(${sh.cols} * var(--ic)) calc(${sh.rows} * var(--ic));background-position:calc(${-c} * var(--ic)) calc(${-r} * var(--ic))"></span>`;
}
function blHead(key) {
    const l = lang();
    const label = tx(BL_TITLES[key]);
    const file = `battle_buff_list_headline_${BL_HEAD[key]}${BL_LANGS.includes(l) ? '_' + langFile(l) : ''}.png`;
    return `<img class="bl-h" src="${BATTLE_IMG_DIR}${file}" alt="${esc(label)}" title="${esc(label)}" draggable="false">`;
}
const blTr = () => (fxIt() ? 'notranslate' : '');   // testi in italiano: Google non li tocca
const blNone = () => `<p class="bl-none notranslate">${esc(tx(BLT.none))}</p>`;
function blList(items, cls) {
    const seen = new Set();
    const list = items.filter(it => it && it.text && !seen.has(it.text + '|' + (it.turns || '')) && seen.add(it.text + '|' + (it.turns || '')));
    if (!list.length) return blNone();
    return `<ul class="bl-list ${cls || ''} ${blTr()}">${list.map(it => `<li>${blIcon(it.ic)}<span class="bl-t"><span class="${it.fixed ? 'notranslate' : ''}">${esc(it.text)}</span>${it.turns ? ` <em class="notranslate">${esc(it.turns)}</em>` : ''}</span></li>`).join('')}</ul>`;
}
function blSkill(icon, u, key) {
    const name = skillName(u, key);
    const d = skillDesc(u, key);
    if (!name && !d.text) return '';
    return `<div class="bl-skill"><div class="bl-skill-h"><img src="${BATTLE_IMG_DIR}${icon}" alt="" draggable="false"><b class="notranslate">${esc(name || unitName(u))}</b></div>${d.text ? `<p class="${d.localized || lang() === 'en' ? 'notranslate' : ''}${u.su ? ' is-lines' : ''}">${esc(d.text)}</p>` : ''}</div>`;
}

// tutti quelli che si possono guardare con le frecce: prima i nemici, poi le unità della squadra
function blOrder() {
    const out = [];
    enemies.forEach((e, i) => { if (e && !e.dead) out.push({ kind: 'enemy', i }); });
    actors.forEach((a, i) => { if (a) out.push({ kind: 'unit', i }); });
    return out;
}
const blWho = c => (c && (c.kind === 'enemy' ? enemies[c.i] : actors[c.i])) || null;

function blEnemyHtml(e) {
    const ails = Object.keys(e.ails || {}).map(k => ({ ic: ailIcon(k), text: blAil(k), fixed: true, turns: blTurns(e.ails[k]) }));
    const debuffs = (e.debuffs || []).map(d => ({ ic: STAT_DOWN[d.stat], text: `${d.stat.toUpperCase()} −${d.v}%`, turns: blTurns(d.turns) }));
    const vl = e.vuln || {};
    if (vl.spark) debuffs.push({ ic: ['a', 13, 7], text: tx(BLT.vspark, { v: vl.spark.v }), fixed: true, turns: blTurns(vl.spark.turns) });
    if (vl.crit) debuffs.push({ ic: ['a', 5, 11], text: tx(BLT.vcrit, { v: vl.crit.v }), fixed: true, turns: blTurns(vl.crit.turns) });
    if (vl.elem) debuffs.push({ ic: ['a', 6, 11], text: tx(BLT.velem, { v: vl.elem.v }), fixed: true, turns: blTurns(vl.elem.turns) });
    if (e.dot) debuffs.push({ ic: ['a', 5, 6], text: tx(BLT.dot), fixed: true, turns: blTurns(e.dot.turns) });
    Object.keys(e.synFx || {}).forEach(k => debuffs.push({ ic: SYN_FOE_ICONS[k], text: DT.synBuffText(Object.assign({ s: k }, e.synFx[k])), fixed: true, turns: blTurns(e.synFx[k].turns) }));
    return `<div class="bl-cols">
        <div class="bl-col">${blHead('buffs')}${blList(msFoeList(e))}</div>
        <div class="bl-col">
            <div class="bl-sec">${blHead('ails')}${blList(ails)}</div>
            <div class="bl-sec">${blHead('debuffs')}${blList(debuffs)}</div>
        </div>
    </div>
    <div class="bl-wide">${blHead('other')}${blNone()}</div>`;
}

function blUnitHtml(j) {
    const a = actors[j];
    const buffs = [];
    if (a.dead) buffs.push({ ic: null, text: 'KO' });
    if (a.guarding) buffs.push({ ic: ['a', 8, 8], text: tx(BLT.guard), fixed: true });
    (a.buffs || []).forEach(b => { if (b.turns > 0) buffs.push({ ic: fxIcons(b.f, a)[0], text: fxLabel(b.f), turns: blTurns(b.turns) }); });
    if (a.shield && a.shield.hp > 0) buffs.push({ ic: a.shield.els && a.shield.els.length ? ['a', elIdx(a.shield.els[0]), 8] : ['a', 7, 11], text: tx(BLT.barrier, { v: `${fmt(a.shield.hp)}/${fmt(a.shield.max)}` }), fixed: true });
    const ails = Object.keys(a.ails || {}).map(k => ({ ic: ailIcon(k), text: blAil(k), fixed: true, turns: blTurns(a.ails[k]) }));
    const debuffs = (a.debuffs || []).map(d => ({ ic: STAT_DOWN[d.stat], text: `${d.stat.toUpperCase()} −${d.v}%`, turns: blTurns(d.turns) }));
    debuffs.push(...msUnitList(a, j));
    // altri effetti: quelli sempre attivi (abilità leader, amico, extra skill) che adesso valgono per questa unità
    const noLead = msLeaderOff(j);
    const other = a.dead ? [] : passiveSources(j).filter(x => !(noLead && (x.src === 'ls' || x.src === 'fls')) && !FX_SHOW_ONLY.includes(x.f.k) && condOk(x.f, j, x.src, false, x.from)).map(x => ({ ic: fxIcons(x.f, a)[0], text: fxLabel(x.f) }));
    const st = unitFinal(j).final;
    const params = `<table class="bl-params notranslate"><tr><th>HP</th><td>:</td><td>${fmt(Math.max(0, Math.round(a.hp)))}/${fmt(a.maxHp)}</td></tr>` +
        ['atk', 'def', 'rec'].map(k => `<tr><th>${k.toUpperCase()}</th><td>:</td><td>${fmt(st[k])}</td></tr>`).join('') + '</table>';
    const ls = [[team.leader, 'battle_leader_skill_icon.png'], [team.friend, 'battle_friend_skill_icon.png']]
        .map(([k, icon]) => { const s = k >= 0 && team.slots[k] && unitById.get(team.slots[k].id); return s ? blSkill(icon, s, 'ls') : ''; }).join('');
    const es = blSkill('battle_extra_skill_icon.png', a.u, 'extra');
    return `<div class="bl-cols">
        <div class="bl-col">${blHead('buffs')}${blList(buffs)}</div>
        <div class="bl-col">
            <div class="bl-sec">${blHead('params')}${params}</div>
            <div class="bl-sec">${blHead('ails')}${blList(ails)}</div>
            <div class="bl-sec">${blHead('debuffs')}${blList(debuffs)}</div>
        </div>
    </div>
    <div class="bl-wide">${blHead('other')}${blList(other, 'is-two')}</div>
    <div class="bl-wide">${blHead('ls')}${ls || blNone()}</div>
    <div class="bl-wide">${blHead('es')}${es || blNone()}</div>`;
}

function renderBuffList() {
    const box = $('buffList');
    const who = blWho(blCur);
    if (!who || (blCur.kind === 'enemy' && who.dead)) { closeBuffList(); return; }
    const isEnemy = blCur.kind === 'enemy';
    box.classList.toggle('is-enemy', isEnemy);
    box.classList.toggle('is-unit', !isEnemy);
    $('blName').textContent = unitName(who.u);
    $('blElem').style.setProperty('--i', Math.max(0, ELEMENTS.indexOf(isEnemy ? who.el : elementKey(who.u))));
    const thumb = $('blThumb');
    // icona di chi stiamo guardando nel riquadro a destra (anche per i nemici, così non resta un rettangolo vuoto)
    const src = who.u.image || '';
    if ((thumb.getAttribute('src') || '') !== src) {
        thumb.hidden = !src;
        if (src) thumb.src = src; else thumb.removeAttribute('src');
    }
    const html = isEnemy ? blEnemyHtml(who) : blUnitHtml(blCur.i);
    const body = $('blBody');
    if (html !== blHtml) {
        const top = body.scrollTop;
        body.innerHTML = html;
        body.scrollTop = top;
        blHtml = html;
    }
    const n = blOrder().length;
    $('blPrev').hidden = $('blNext').hidden = n < 2;
    placeBlMark();
}

// mirino su chi stiamo guardando (come nel gioco)
function placeBlMark() {
    const mark = $('blMark');
    const who = blWho(blCur);
    if (!who || who.dead && blCur.kind === 'enemy') { mark.hidden = true; return; }
    const b = blCur.kind === 'enemy' ? enemyBody(who) : unitBody(blCur.i);
    mark.hidden = false;
    mark.style.left = `${b.x.toFixed(1)}px`;
    mark.style.top = `${b.y.toFixed(1)}px`;
}

function openBuffList(kind, i) {
    blCur = { kind, i };
    blHtml = '';
    $('blBody').scrollTop = 0;
    $('buffList').hidden = false;
    $('bfScreen').classList.add('is-bl-open');
    renderBuffList();
    clearInterval(blTimer);
    blTimer = setInterval(() => { if (blCur) renderBuffList(); }, 500);
}

function closeBuffList() {
    blCur = null;
    clearInterval(blTimer);
    $('buffList').hidden = true;
    $('blMark').hidden = true;
    $('bfScreen').classList.remove('is-bl-open');
}

function stepBuffList(dir) {
    const list = blOrder();
    if (!list.length) { closeBuffList(); return; }
    let k = list.findIndex(x => blCur && x.kind === blCur.kind && x.i === blCur.i);
    k = ((k < 0 ? 0 : k + dir) % list.length + list.length) % list.length;
    blCur = list[k];
    blHtml = '';
    $('blBody').scrollTop = 0;
    renderBuffList();
}

// chi c'è sotto il dito (o il mouse): il nemico o l'unità più vicini, se abbastanza vicini
function actorAt(clientX, clientY) {
    const scene = $('teamScene');
    const r = scene.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    const W = r.width;
    let best = null, bestD = 1;
    const test = (kind, i, b) => {
        const d = Math.hypot((x - b.x) / (W * 0.09), (y - b.y) / Math.max(W * 0.08, b.up * 0.65));
        if (d < bestD) { bestD = d; best = { kind, i }; }
    };
    enemies.forEach((e, i) => { if (e && !e.dead) test('enemy', i, enemyBody(e)); });
    actors.forEach((a, i) => { if (a) test('unit', i, unitBody(i)); });
    return best;
}

/* ---------- scelta delle unità ---------- */
function openPicker(slot) {
    if (MS.on) return;
    pickSlot = slot;
    $('picker').classList.add('is-open');
    document.body.classList.add('picker-open');
    $('pickSearch').value = '';
    renderPicker();
    setTimeout(() => $('pickSearch').focus(), 50);
}

function closePicker() {
    pickSlot = -1;
    $('picker').classList.remove('is-open');
    document.body.classList.remove('picker-open');
}

let pickElement = '';
let pickLimit = PICK_PAGE;
function renderPicker(keepLimit) {
    if (keepLimit !== true) pickLimit = PICK_PAGE;
    const q = $('pickSearch').value.toLowerCase().trim();
    const words = q.split(/\s+/).filter(Boolean);
    const rar = $('pickRarity').value;
    const found = units.filter(u => {
        if (pickElement && elementKey(u) !== pickElement) return false;
        if (rar !== 'all' && String(u.rarity) !== rar && !(rar === 'Omni' && /omni|dream/i.test(String(u.rarity)))) return false;
        if (!words.length) return true;
        const hay = (unitName(u) + ' ' + ((u.names && u.names.en) || '') + ' ' + u.id).toLowerCase();
        return words.every(w => hay.includes(w));
    });
    const shown = found.slice(0, pickLimit);
    $('pickList').innerHTML = suCard(words, rar) + shown.map(u => `<button type="button" class="pitem" data-id="${esc(u.id)}" title="${esc(unitName(u))}">
            <img src="${esc(u.image || '')}" alt="" loading="lazy" draggable="false">
            <span class="notranslate">${esc(unitName(u))}</span></button>`).join('')
        + (found.length > shown.length
            ? `<button type="button" class="pmore notranslate" data-more="1">${esc(tx(TT.more, { n: fmt(shown.length), t: fmt(found.length) }))}</button>`
            : '');
}

function choose(id) {
    const u = unitById.get(id);
    if (!u || pickSlot < 0) return;
    const prev = team.slots[pickSlot];
    // l'evocatore è uno solo: se è già in un altro posto, le due unità si scambiano
    const other = u.su ? suSlot() : -1;
    if (other >= 0 && other !== pickSlot) team.slots[other] = prev;
    team.slots[pickSlot] = { id, type: prev && availableTypes(u).includes(prev.type) ? prev.type : defaultType(u) };
    const spot = team.friendSpot != null && team.friendSpot >= 0 ? team.friendSpot : FRIEND_SLOT;
    if (team.friend < 0 && pickSlot === spot && team.leader !== pickSlot) team.friend = pickSlot;
    closePicker();
    renderAll();
}

/* ==========================================================================
   DUAL BRAVE BURST IN BATTAGLIA (Squadra e missioni della Storia), come nel gioco:
   - ogni unità che ha un DBB è legata a un compagno (bottone "DBB" sotto l'unità in Gestisci squadra:
     compagno e livello di legame; all'inizio il compagno che è già in squadra, o il primo, e livello massimo).
     In squadra ne basta una delle due.
   - barra della sinergia in basso (10 Frammenti): si illumina quando c'è un DBB pronto; toccandola si apre
     "Attiva il DBB": le unità legate hanno la mano e la cornice azzurra, si trascina in su per lanciarlo
   - Frammenti: +1 ogni 5 turni con un'unità legata, +1 a fine turno con un'unità legata in Over Drive (massimo 4),
     +1 quando si usa una UBB (una volta per turno). Restano da una battaglia all'altra della stessa missione.
   - in Over Drive un'unità legata può usare la BB del compagno (a sinistra) e, dal livello 4, la sua SBB (su a destra)
   - scena: le due unità una accanto all'altra e il nome della sinergia (file .sam del gioco in img/DBB/sam),
     poi gli effetti delle due UBB insieme, coi fotogrammi del gioco (video/animazioniUBB/web/fx-timeline.json)
   Dati in data/unit-dbb.json, testi nelle 6 lingue e regole in dbb-text.js.
   ========================================================================== */
const DBB_IMG = '../img/DBB/';
const DBB_SAM = DBB_IMG + 'sam/';
const DBB_MAX = 10;                 // Frammenti al massimo
const DBB_START = 0;                // Frammenti all'inizio: 0 come nel gioco, in Squadra e nelle missioni
const DBB_TURNS = 5;                // 1 Frammento ogni 5 turni (turni 5, 10, 15... contati su tutta la missione) con un'unità legata in squadra
const DBB_FOOT = 84;                // altezza della barra in basso (pixel del gioco)
const DBB_POWER = 6 / 3000;         // potenza: 3000% nel gioco = la UBB di questa battaglia (DMG.ubb)
const DBB_OD_SHARDS = 4;            // Frammenti al massimo per ogni Over Drive
const dbbSt = { data: null, tl: null, shards: 0, turns: 0, ubbTurn: -1, cd: 0, invul: 0, mode: false, sel: -1, busy: false, gained: [], raf: 0, foot: false, press: null };
let DT = null;                      // window.BFDBB (dbb-text.js)

/* ---------- caricamento ---------- */
let dbbLoad = null;
function loadDbb() {
    if (!dbbLoad) {
        dbbLoad = new Promise(resolve => {
            if (window.BFDBB) { resolve(); return; }
            const s = document.createElement('script');
            s.src = '../dbb-text.js';
            s.onload = s.onerror = () => resolve();
            document.head.appendChild(s);
        }).then(() => {
            DT = window.BFDBB || null;
            return DT ? DT.load() : null;
        }).then(d => {
            dbbSt.data = d;
            dbbSt.shards = DBB_START;
            return d;
        });
    }
    return dbbLoad;
}
// fotogrammi dei DBB: in fx-timeline.json, insieme a quelli delle altre mosse
function loadDbbTimeline() {
    return loadUbbData().then(d => { dbbSt.tl = (d && d.fx.d) || null; return dbbSt.tl; });
}
const dbbMoves = new Map();
function dbbMoveOf(row) {
    const key = row.u.slice().sort().join('_');
    const d = dbbSt.tl && dbbSt.tl[key];
    if (!d) return null;
    if (!dbbMoves.has(key)) dbbMoves.set(key, Object.assign(fxBuild(d.e, d.h), { dbb: key }));      // dbb: per i suoni
    return dbbMoves.get(key);
}

/* ---------- legame di ogni posto: slot.bd = undefined (automatico) | { off } | { p: id del compagno, lv } ---------- */
function bondRows(u) {
    const d = dbbSt.data;
    return d && u ? (d.by[String(u.id)] || []).map(n => d.dbb[n]) : [];
}
const bondMate = (row, id) => (row.u[0] === String(id) ? row.u[1] : row.u[0]);
function bondOf(i) {
    const s = team.slots[i];
    const u = s && unitById.get(s.id);
    const rows = bondRows(u);
    if (!rows.length || (s.bd && s.bd.off)) return null;
    const want = s.bd && s.bd.p;
    const row = rows.find(r => bondMate(r, u.id) === want)
        || rows.find(r => team.slots.some((x, j) => x && j !== i && x.id === bondMate(r, u.id))) || rows[0];
    const partner = unitById.get(bondMate(row, u.id));
    if (!partner) return null;
    return { row, partner, syn: dbbSt.data.syn[row.s], lv: Math.max(1, Math.min(DT.MAX, (s.bd && s.bd.lv) || DT.MAX)) };
}
const teamBonded = () => team.slots.some((s, i) => s && bondOf(i));

function bdToUrl(slot) {
    if (!slot || !slot.bd) return '';
    if (slot.bd.off) return '0';
    return (slot.bd.p || '') + (slot.bd.lv ? '.' + slot.bd.lv : '');
}
function bdFromUrl(slot, text) {
    if (!slot || !text) return;
    if (text === '0') { slot.bd = { off: true }; return; }
    const [p, lv] = String(text).split('.');
    slot.bd = { p: /^\d+$/.test(p) ? p : '', lv: Math.max(0, Math.min(6, parseInt(lv, 10) || 0)) };
}

/* ---------- barra della sinergia ---------- */
// perché un DBB non si può usare: '' = pronto
function dbbBlocked(i) {
    const a = actors[i];
    const b = a && bondOf(i);
    if (!b) return 'none';
    if (a.dead || a.busy || acted.has(i) || phase !== 'player' || dbbSt.busy || (MS.on && MS.busy)) return 'busy';
    if (a.ails && a.ails.paralysis) return 'busy';
    if (dbbSt.invul > 0) return 'invul';
    if (dbbSt.shards < DT.cost(b.row, b.lv)) return 'shards';
    if (b.row.s === 'Steam' && dbbSt.cd > 0) return 'cd';
    if (!enemies.some(e => !e.dead && !e.ko)) return 'busy';
    if (b.syn.fx.h && (b.syn.fx.k === 'blast' || b.syn.fx.k === 'prism') && !dbbTarget(b)) return 'hp';
    return '';
}
// nemico su cui va la sinergia: quello scelto, altrimenti quello con meno vita (Blast e Prism solo sotto una certa vita)
function dbbTarget(b) {
    const f = b.syn.fx;
    let list = enemies.filter(e => !e.dead && !e.ko);
    if (f.k === 'blast' || f.k === 'prism') list = list.filter(e => e.hp / e.maxHp * 100 < f.h[b.lv - 1]);
    if (f.k === 'dot') { const same = list.filter(e => e.el === f.foe); if (same.length) list = same; }
    if (!list.length) return null;
    const t = enemies[targetIdx];
    if (t && list.includes(t)) return t;
    return list.slice().sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
}
const dbbAnyReady = () => actors.some((a, i) => a && !dbbBlocked(i));

function dbbGaugeEl() { return $('dbbGauge'); }
// la barra sta in basso: nelle missioni tra Oggetti e Menu, in Squadra in una striscia sotto la schermata
function dbbLayout() {
    const on = !!DT && !!dbbSt.data && teamBonded();
    const wrap = $('bfScreen').parentElement;
    let el = dbbGaugeEl();
    if (on && !el) {
        el = document.createElement('button');
        el.type = 'button';
        el.id = 'dbbGauge';
        el.className = 'dbb-gauge notranslate';
        el.innerHTML = '<canvas></canvas>';
        el.addEventListener('click', () => { if (dbbSt.mode) closeDbbMode(); else openDbbMode(); });
        document.addEventListener('visibilitychange', dbbDrawSoon);
        // la barra si accende e si spegne da sola appena cambia qualcosa (nemici in campo, vita dei nemici, turno...)
        setInterval(() => { if (!document.hidden && dbbSt.foot && dbbAnyReady() !== dbbSt.lit) dbbDrawSoon(); }, 250);
    }
    if (on && el) {
        let host = MS.on ? $('msFoot') : $('dbbFoot');
        if (!host && !MS.on) {
            host = document.createElement('div');
            host.id = 'dbbFoot';
            host.className = 'dbb-foot';
            wrap.appendChild(host);
        }
        if (host && el.parentElement !== host) host.insertBefore(el, MS.on ? host.lastElementChild : null);
    }
    wrap.classList.toggle('has-dbb', on);
    // spiegazione sotto a quella della battaglia (solo in Squadra e solo se c'è un'unità legata)
    const hint = $('battleHint');
    let help = $('dbbHelp');
    if (hint && on && !MS.on) {
        if (!help) {
            help = document.createElement('p');
            help.id = 'dbbHelp';
            help.className = 'dbb-help notranslate';
            hint.insertAdjacentElement('afterend', help);
        }
        help.innerHTML = `<b>Dual Brave Burst</b> — ${esc(DT.text('battleHelp'))}`;
    }
    if (help) help.hidden = !on;
    if (dbbSt.foot !== on) {
        dbbSt.foot = on;
        if (!on) closeDbbMode();
        sizeScreen();
    }
    if (on) {
        loadDbbTimeline().then(preloadDbb);
        dbbDrawSoon();
    }
}
const dbbFootH = () => (dbbSt.foot ? DBB_FOOT : 0);

// si preparano prima le animazioni e le immagini dei DBB della squadra
function preloadDbb() {
    ['DBB_GaugeBar', 'DBB_Crystal', 'dbbExecutionLine', 'DualBraveBurstSlideMotion'].forEach(n => loadSam(DBB_SAM + n));
    team.slots.forEach((s, i) => {
        const b = s && actors[i] && bondOf(i);
        if (!b) return;
        loadSam(`${DBB_SAM}DBB_EffectText_${b.row.s}`);
        [actors[i].u, b.partner].forEach(u => { fullartImage(u); findFace(u); dbbBg(elementKey(u)); });
        fxPreload(dbbMoveOf(b.row));
    });
}
const dbbBgCache = new Map();
function dbbBg(el) {
    if (!dbbBgCache.has(el)) {
        const img = new Image();
        img.src = `${DBB_IMG}dbbExecutionBG${Math.max(0, ELEMENTS.indexOf(el)) + 1}.png`;
        dbbBgCache.set(el, img);
    }
    return dbbBgCache.get(el);
}

function dbbDrawSoon() { if (!dbbSt.raf && dbbGaugeEl()) dbbSt.raf = requestAnimationFrame(dbbDraw); }
// un pezzo di un file .sam nel punto (x, y): stessa scena del gioco
// un'immagine di luci (il nero vale "niente"): il nero diventa trasparente, così sommandola non copre quello che c'è sotto
const lightPics = new Map();
function lightPic(pic) {
    if (!lightPics.has(pic)) {
        let out = pic;
        try {
            const cv = document.createElement('canvas');
            cv.width = pic.naturalWidth;
            cv.height = pic.naturalHeight;
            const c = cv.getContext('2d', { willReadFrequently: true });
            c.drawImage(pic, 0, 0);
            const d = c.getImageData(0, 0, cv.width, cv.height), q = d.data;
            for (let i = 0; i < q.length; i += 4) {
                const a = q[i + 3] / 255, m = Math.max(q[i], q[i + 1], q[i + 2]);
                if (m < 2) { q[i + 3] = 0; continue; }
                q[i + 3] = m * a;
                q[i] = q[i] * 255 / m; q[i + 1] = q[i + 1] * 255 / m; q[i + 2] = q[i + 2] * 255 / m;
            }
            c.putImageData(d, 0, 0);
            out = cv;
        } catch (err) { /* immagine non leggibile: com'è */ }
        lightPics.set(pic, out);
    }
    return lightPics.get(pic);
}
function drawSamAt(ctx, anim, f, x, y, k, light) {
    (anim.frames[Math.max(0, Math.min(anim.frames.length - 1, f))] || []).forEach(o => {
        const pic = anim.pics[o[1]], info = anim.images[o[1]];
        if (!pic || o[8] <= 0.004) return;
        ctx.save();
        ctx.globalAlpha *= Math.min(1, o[8]);
        ctx.translate(x, y);
        ctx.scale(k / DUNGEON_TWIPS, k / DUNGEON_TWIPS);
        ctx.transform(o[2], o[3], o[4], o[5], o[6], o[7]);
        ctx.transform(info.a, info.b, info.c, info.d, info.tx, info.ty);
        ctx.drawImage(light ? lightPic(pic) : pic, 0, 0);
        ctx.restore();
    });
}
// 380 x 90 pixel del gioco: cornice (azzurra quando un DBB è pronto) e 10 cristalli
function dbbDraw() {
    dbbSt.raf = 0;
    const el = dbbGaugeEl();
    if (!el || !DT) return;
    const cv = el.firstElementChild;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    const bar = samReady.get(DBB_SAM + 'DBB_GaugeBar'), cry = samReady.get(DBB_SAM + 'DBB_Crystal');
    if (!bar || !cry) {
        Promise.all([loadSam(DBB_SAM + 'DBB_GaugeBar'), loadSam(DBB_SAM + 'DBB_Crystal')]).then(l => { if (l[0] && l[1]) dbbDrawSoon(); });
        return;
    }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d');
    const k = w / 380;
    const now = performance.now();
    dbbSt.lit = dbbAnyReady();
    const ready = dbbSt.mode || dbbSt.lit;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const t = now / 1000 * bar.fps;
    const loop = Math.max(1, bar.frames.length - bar.loopFrame);
    drawSamAt(ctx, bar, ready ? bar.loopFrame + Math.floor(t) % loop : 0, 0, 0, k);
    let moving = ready;
    for (let n = 0; n < DBB_MAX; n++) {
        const lit = n < dbbSt.shards;
        const t0 = dbbSt.gained[n] || 0;
        let f = lit ? 12 : 0;
        if (lit && t0) {
            const q = Math.floor((now - t0) / 1000 * cry.fps);
            if (q < 12) { f = Math.max(0, q); moving = true; }
        }
        drawSamAt(ctx, cry, f, (50.6 + 30.8 * n - 21) * k, (45 - 27) * k, k);
    }
    el.classList.toggle('is-ready', ready);
    el.disabled = !ready;
    const label = `${DT.text('gauge', { n: dbbSt.shards })} — ${DT.text(ready ? 'gaugeUse' : 'gaugeWait')}`;
    if (el.title !== label) { el.title = label; el.setAttribute('aria-label', label); }
    if (moving && !document.hidden) {
        clearTimeout(dbbDraw.timer);
        dbbDraw.timer = setTimeout(dbbDrawSoon, 60);
    }
}
function addShards(n) {
    if (!dbbSt.data || !teamBonded()) return;
    const from = dbbSt.shards;
    dbbSt.shards = Math.max(0, Math.min(DBB_MAX, from + n));
    for (let k = from; k < dbbSt.shards; k++) dbbSt.gained[k] = performance.now() + (k - from) * 90;
    if (dbbSt.shards > from) snd('dbbfull');
    dbbDrawSoon();
}

/* ---------- Frammenti, come nel gioco ----------
   - fine dei turni 5, 10, 15...: +1 se c'è un'unità legata
   - fine di ogni turno in cui un'unità legata è in Over Drive: +1 (al massimo 4 per ogni Over Drive)
   - UBB di qualsiasi unità: +1, una volta sola per turno, anche se la UBB si ripete
   - al massimo 10; restano da una battaglia all'altra della missione, non da una missione all'altra */
function dbbTurnEnd() {
    if (!dbbSt.data) return;
    dbbSt.turns += 1;
    const bonded = actors.map((a, i) => (a && !a.dead && bondOf(i) ? a : null)).filter(Boolean);
    if (bonded.length && dbbSt.turns % DBB_TURNS === 0) addShards(1);
    const od2 = bonded.filter(a => a.ubbMode && (a.odShards || 0) < DBB_OD_SHARDS);
    if (od2.length) {
        od2.forEach(a => { a.odShards = (a.odShards || 0) + 1; });
        addShards(1);
    }
    if (dbbSt.cd > 0) dbbSt.cd -= 1;
}
function dbbUbbUsed() {
    if (dbbSt.ubbTurn === dbbSt.turns) return;
    dbbSt.ubbTurn = dbbSt.turns;
    addShards(1);
}
// ogni battaglia: Steam parte con la sua attesa, chi è caduto per Blast o Prism può tornare a essere rianimato
function dbbBattleStart() {
    if (!dbbSt.data) return;
    actors.forEach(a => { if (a) a.doom = false; });
    let cd = 0;
    team.slots.forEach((s, i) => {
        const b = s && bondOf(i);
        if (b && b.row.s === 'Steam') cd = Math.max(cd, b.syn.fx.i[b.lv - 1]);
    });
    dbbSt.cd = cd;
    dbbDrawSoon();
}
// nuovo turno: Blast finito = tutta la squadra sconfitta
function dbbNewTurn() {
    enemies.forEach(e => {
        if (!e.synFx) return;
        Object.keys(e.synFx).forEach(k => { e.synFx[k].turns -= 1; if (e.synFx[k].turns <= 0) delete e.synFx[k]; });
    });
    // Mist: per qualche turno le BB non consumano CB (la barra è sempre piena)
    actors.forEach((a, j) => { if (a && !a.dead && (a.buffs || []).some(b => b.f.free)) fillGauge(j, 2); });
    if (dbbSt.invul > 0) {
        dbbSt.invul -= 1;
        if (!dbbSt.invul) {
            actors.forEach((a, j) => {
                if (!a || a.dead) return;
                a.doom = true;
                hurtUnit(j, a.hp + 1, { noSave: true, noNum: true });
            });
        }
    }
    dbbDrawSoon();
}
function dbbResetTeam() {
    dbbSt.invul = 0;
    actors.forEach(a => { if (a) a.doom = false; });
}

/* ---------- "Attiva il DBB" ---------- */
function openDbbMode() {
    if (dbbSt.mode || !dbbAnyReady() || (MS.on && (MS.over || $('msOverlay')))) return;
    if (autoOn) setAuto(false);
    hideHold();
    if (blCur) closeBuffList();
    const screen = $('bfScreen');
    let box = $('dbbMode');
    if (!box) {
        box = document.createElement('div');
        box.id = 'dbbMode';
        box.className = 'dbb-mode notranslate';
        box.innerHTML = `<div class="dbb-shade"></div>
            <div class="dbb-head"><button type="button" class="bl-back"></button><span class="dbb-plate"></span></div>
            <p class="dbb-tip"></p>
            <div class="dbb-info" hidden></div>`;
        screen.appendChild(box);
        box.querySelector('.bl-back').addEventListener('click', closeDbbMode);
    }
    const back = box.querySelector('.bl-back');
    back.dataset.lang = lang();
    back.setAttribute('aria-label', DT.text('close'));
    box.querySelector('.dbb-plate').textContent = DT.text('attackMode');
    box.querySelector('.dbb-tip').textContent = DT.text('attackHint');
    box.hidden = false;
    dbbSt.mode = true;
    dbbSt.sel = -1;
    screen.classList.add('is-dbb');
    dbbMarkCards();
    dbbSelect(-1);
    dbbDrawSoon();
}
function closeDbbMode() {
    if (!dbbSt.mode) return;
    dbbSt.mode = false;
    dbbSt.sel = -1;
    dbbSt.press = null;
    hideHold();
    $('dbbMode').hidden = true;
    $('bfScreen').classList.remove('is-dbb');
    document.querySelectorAll('#teamCards .bcard').forEach(c => {
        c.classList.remove('is-dbb-on', 'is-dbb-off', 'is-dbb-sel');
        const h = c.querySelector('.dbb-hand');
        if (h) h.remove();
    });
    dbbDrawSoon();
}
function dbbMarkCards() {
    document.querySelectorAll('#teamCards .bcard').forEach(c => {
        const ok = !dbbBlocked(+c.dataset.slot);
        c.classList.toggle('is-dbb-on', ok);
        c.classList.toggle('is-dbb-off', !ok);
        if (ok && !c.querySelector('.dbb-hand')) {
            const h = document.createElement('span');
            h.className = 'dbb-hand';
            c.appendChild(h);
        }
    });
}
// unità scelta: in alto sinergia ed effetti, sul riquadro la guida DUAL BRAVE BURST
function dbbSelect(i) {
    dbbSt.sel = i;
    const box = $('dbbMode');
    const info = box.querySelector('.dbb-info');
    document.querySelectorAll('#teamCards .bcard').forEach(c => c.classList.toggle('is-dbb-sel', +c.dataset.slot === i));
    if (holdPlay) holdPlay.stop();
    holdPlay = null;
    const b = i >= 0 ? bondOf(i) : null;
    info.hidden = !b;
    box.querySelector('.dbb-tip').hidden = !!b;
    if (!b) return;
    const fx = b.row.fx.map(f => {
        const n = DT.turnsAt(f, b.lv);
        return DT.effectText(f) + (f.g ? ` (${DT.text('self')})` : '') + (n && n < 99 ? ` · ${DT.turnText(n)}` : '');
    });
    info.innerHTML = `<img class="dbb-info-label" src="${DBB_IMG}label.png" alt="DUAL BRAVE BURST" draggable="false">
        <h4>${esc(DT.text('synergy'))}: ${esc(b.row.s)}</h4>
        <p>${DT.synergyLines(b.syn, b.lv).map(esc).join(' ')}</p>
        <h4>Dual Brave Burst</h4>
        <p><b>${esc(b.row.n)}</b> · ${esc(DT.text('hits'))}: ${b.row.h} + ${b.row.h} · ${esc(DT.text('cost'))}: ${DT.cost(b.row, b.lv)}</p>
        <p>${fx.map(esc).join('; ')}</p>`;
    const r = $('bfScreen').getBoundingClientRect(), cr = cardOf(i).getBoundingClientRect();
    holdPlay = playSam([DBB_SAM + 'DualBraveBurstSlideMotion'], cr.left + cr.width / 2 - r.left, cr.top + cr.height / 2 - r.top, { loop: true, scale: 0.6, anchor: GUIDES.bb.anchor });
}
// tocchi sui riquadri mentre "Attiva il DBB" è aperto
function dbbPointerDown(e) {
    const card = e.target.closest('.bcard');
    const i = card ? +card.dataset.slot : -1;
    if (i < 0 || dbbBlocked(i)) { dbbSt.press = null; dbbSelect(-1); return; }
    dbbSt.press = { i, y: e.clientY, again: dbbSt.sel === i };
    if (dbbSt.sel !== i) dbbSelect(i);
}
function dbbPointerUp(e) {
    const p = dbbSt.press;
    dbbSt.press = null;
    if (!p) return;
    const h = cardOf(p.i).offsetHeight || 60;
    const dy = e.clientY - p.y;
    // trascinata in su, oppure toccata di nuovo quando è già scelta
    if (-dy > h * 0.3 || (p.again && Math.abs(dy) < 12)) castDbb(p.i);
}

/* ---------- la scena: le due unità una accanto all'altra e la sinergia (640 x 1136 pixel del gioco) ---------- */
const DBB_SCENE_MS = 2500;
const DBB_PANEL = { w: 270, h: 731, x: [54, 323], y: 137 };
const DBB_FACE = { x: 135, y: 292, size: 222 };          // dove va il viso dentro il pannello
function dbbCanvas() {
    const wrap = $('bfScreen').parentElement;
    let cv = $('dbbScene');
    if (!cv) {
        cv = document.createElement('canvas');
        cv.id = 'dbbScene';
        cv.className = 'dbb-scene';
        wrap.appendChild(cv);
    }
    // copre la schermata, la barra in alto e quella in basso
    const list = [$('msHead'), $('bfScreen'), $('msFoot'), $('dbbFoot')].filter(x => x && x.offsetHeight);
    const wr = wrap.getBoundingClientRect();
    const rs = list.map(x => x.getBoundingClientRect());
    const top = Math.min(...rs.map(r => r.top)), bottom = Math.max(...rs.map(r => r.bottom));
    const sr = $('bfScreen').getBoundingClientRect();
    cv.style.left = `${sr.left - wr.left + wrap.scrollLeft}px`;
    cv.style.top = `${top - wr.top + wrap.scrollTop}px`;
    cv.style.width = `${sr.width}px`;
    cv.style.height = `${bottom - top}px`;
    cv.hidden = false;
    return cv;
}
function playDbbScene(u1, u2, name) {
    const run = () => dbbSceneNow(u1, u2, name);
    const p = cutinChain.then(run, run);
    cutinChain = p.catch(() => {});
    return p;
}
async function dbbSceneNow(u1, u2, name) {
    const us = [u1, u2];
    const imgs = us.map(fullartImage), bgs = us.map(u => dbbBg(elementKey(u)));
    const lineP = loadSam(DBB_SAM + 'dbbExecutionLine'), textP = loadSam(`${DBB_SAM}DBB_EffectText_${name}`);
    await Promise.race([Promise.all([...imgs.map(imgReady), ...bgs.map(imgReady), lineP, textP]), waitUi(1500)]);
    const faces = await Promise.all(us.map(u => Promise.race([findFace(u), waitUi(500).then(() => null)])));
    const line = samReady.get(DBB_SAM + 'dbbExecutionLine'), text = samReady.get(`${DBB_SAM}DBB_EffectText_${name}`);
    const cv = dbbCanvas();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    const ctx = cv.getContext('2d');
    const k = cv.width / 640;
    const y0 = (cv.height / k - 1136) / 2;                 // la scena del gioco è alta 1136: si centra
    freezeBattle(true);
    snd('dbb');
    const t0 = uiNow();
    const out3 = q => 1 - Math.pow(1 - q, 3);
    const cl = q => Math.max(0, Math.min(1, q));
    const panel = (n, dy) => {
        const x = DBB_PANEL.x[n], y = DBB_PANEL.y + dy;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, DBB_PANEL.w, DBB_PANEL.h);
        ctx.clip();
        if (bgs[n].naturalWidth) ctx.drawImage(bgs[n], x, y, DBB_PANEL.w, DBB_PANEL.h);
        const im = imgs[n];
        if (im.naturalWidth) {
            const f = faces[n];
            if (f) {
                const s = Math.max(0.85, Math.min(2.4, DBB_FACE.size / f.size));
                ctx.drawImage(im, x + DBB_FACE.x - f.x * im.naturalWidth * s, y + DBB_FACE.y - f.y * im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s);
            } else if (cutRect(us[n], im)) {
                const q = cutRect(us[n], im), s = 0.96;          // punto del viso nell'inquadratura delle BB: (495, 160)
                ctx.drawImage(im, x + DBB_FACE.x - (495 - q[0]) * s, y + DBB_FACE.y - (160 - q[1]) * s, q[2] * s, q[3] * s);
            } else {
                const s = DBB_PANEL.h * 1.02 / im.naturalHeight;
                ctx.drawImage(im, x + DBB_PANEL.w / 2 - im.naturalWidth * s / 2, y, im.naturalWidth * s, im.naturalHeight * s);
            }
        }
        ctx.restore();
    };
    return new Promise(resolve => {
        const end = () => {
            cv.hidden = true;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, cv.width, cv.height);
            freezeBattle(false);
            resolve();
        };
        const draw = () => {
            const ms = uiNow() - t0;
            if (ms >= DBB_SCENE_MS) { end(); return; }
            requestAnimationFrame(draw);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.setTransform(k, 0, 0, k, 0, 0);
            const veil = Math.min(cl(ms / 120), cl((DBB_SCENE_MS - ms) / 220));
            ctx.fillStyle = `rgba(14, 16, 34, ${(CUTIN_VEIL * veil).toFixed(3)})`;       // scuro ma mai nero
            ctx.fillRect(0, 0, 640, cv.height / k);
            // righe verticali che scorrono (luce): stesso file del gioco, il giro centrale continua finché dura la scena
            if (line) {
                const n = line.frames.length, f0 = ms / 1000 * line.fps, left = (DBB_SCENE_MS - ms) / 1000 * line.fps;
                let f = f0 < 26 ? f0 : 8 + (f0 - 8) % 18;
                if (left < 10) f = n - left;
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                drawSamAt(ctx, line, Math.floor(f), 0, Math.min(0, y0), Math.max(1, cv.height / k / 1136), true);
                ctx.restore();
            }
            // i due pannelli: uno scende dall'alto, l'altro sale dal basso; poi escono dalla parte opposta
            const inn = out3(cl((ms - 90) / 330)), leave = Math.pow(cl((ms - (DBB_SCENE_MS - 430)) / 300), 2);
            const far = 1136, drift = (ms - 420) * 0.006;
            panel(0, y0 - far * (1 - inn) + far * leave + (inn >= 1 ? drift : 0));
            panel(1, y0 + far * (1 - inn) - far * leave - (inn >= 1 ? drift : 0));
            if (text) {
                const f = (ms - 330) / 1000 * text.fps;
                if (f >= 0 && f < text.frames.length) drawSamAt(ctx, text, Math.floor(f), 0, y0, 1);
            }
        };
        requestAnimationFrame(draw);
    });
}

/* ---------- effetti del DBB: gli stessi tipi di effetto delle BB ---------- */
function dbbToFx(f, lv) {
    const d = DT.turnsAt(f, lv) || 0;
    const o = (k, more) => Object.assign({ k, dur: d, who: f.g ? 'self' : 'all' }, more);
    const alive = Math.max(1, actors.filter(a => a && !a.dead).length);
    switch (f.k) {
        case 'up': return [o('stat', { stats: f.s, v: f.n })];
        case 'crit': return [o('crit', { v: f.n })];
        case 'critdmg': return [o('critdmg', { v: f.n })];
        case 'eldmg': return [o('elem', { v: f.n, els: f.e.length === 6 ? null : f.e })];
        case 'spark': return [o('spark', { v: f.n })];
        case 'sparkCrit': return [o('sparkcrit', { v: f.c, mult: 1 + f.n / 100 })];
        case 'bbatk': return [o('bbatk', { v: f.n })];
        case 'rel': return [o('relstat', { stats: f.s, from: f.f, v: f.n })];
        case 'maxhp': return [o('stat', { stats: ['hp'], v: f.n, dur: 999 })];
        case 'ailDmg': return [o('afflicted', { v: f.n })];
        case 'hits': return [o('hits', { v: f.h * 100 })];
        case 'aoe': return [o('hitall', { chance: 100 })];
        case 'extra': return [o('extraall')];
        case 'recast': return [o('double', { v: f.c })];
        case 'ail': return [o('inflict', { ails: f.a, chance: f.c, turns: AIL_TURNS, onAtk: true })];
        case 'atkDown': return [o('debuff', { stats: f.s, v: f.n, chance: f.c, turns: 1, onAtk: true })];
        case 'hitDown': return [o('counterdebuff', { stats: f.s, v: f.n, chance: f.c, turns: f.t || 1 })];
        case 'debuff': return [o('debuff', { stats: f.s, v: f.n, chance: f.c, turns: d || 1 })];
        case 'sparkVuln': return [o('vspark', { v: f.n, turns: d || 1 })];
        case 'dot': return [o('dot', { turns: d || 1 })];
        case 'mitig': return [o('dr', { v: f.n })];
        case 'elred': return [o('drel', { els: f.e, v: f.n })];
        case 'dotRed': return [o('dotred', { v: f.n })];
        case 'noCrit': return [o('nocrit')];
        case 'noElem': return [o('noelem')];
        case 'eva': return [o('evasion', { v: f.n })];
        case 'barrier': return [o('shield', { els: [f.e], v: f.h })];
        case 'shield': return [o('shield', { els: [], v: f.h })];
        case 'angel': case 'guts': return [o('ko', { v: f.c || 100, once: true, times: 1, dur: 999, full: f.r >= 100 })];
        case 'revive': return [o('revive', { v: f.c, hp: f.n })];
        case 'regen': return [o('regen', { full: true })];
        case 'absorb': return [o('hitheal', { v: f.n, chance: f.c })];
        case 'hpSpark': return [o('sparkheal', { v: f.b, flat: [f.a, f.b] })];
        case 'bbFull': return [o('bbmax')];
        case 'bbTurn': return [o('bbturn', { v: f.n })];
        case 'bbHit': return [o('bbhit', { v: f.n })];
        case 'bcSpark': return [o('bbspark', { v: [f.a, f.b] })];
        case 'odFill': return [o('od', { v: f.n })];
        // punti Over Drive: la barra intera sono 100.000 punti (ogni unità ne porta la sua parte)
        case 'odTurn': return [o('odturn', { v: Math.round(f.n / 1000 / (f.g ? 1 : alive) * 100) / 100 })];
        case 'odRate': return [o('odfill', { v: f.n })];
        case 'drops': return [f.b && o('bcdrop', { v: f.b }), f.h && o('hcdrop', { v: f.h }), f.i && o('itemdrop', { v: f.i })].filter(Boolean);
        case 'purge': return f.w.includes('dot') ? [o('cure')] : [];
        default: return [];
    }
}

/* ---------- sinergia elementale ---------- */
const giveSyn = (f, from) => actors.forEach((x, j) => { if (x && !x.dead) giveBuff(j, Object.assign({ k: 'syn', who: 'all' }, f), 'dbb', from); });
function applySynergy(i, a, b) {
    const f = b.syn.fx, n = b.lv - 1;
    const at = x => (Array.isArray(x) ? x[n] : x);
    const t = f.t ? at(f.t) : 0;
    const chance = p => Math.random() * 100 < p;
    const foes = enemies.filter(e => !e.dead && !e.ko);
    const e = dbbTarget(b) || foes[0];
    const mark = (x, key, val) => { x.synFx = x.synFx || {}; x.synFx[key] = val; };
    const hpHit = pct => {
        if (!e || e.dead || e.ko) return;
        const d = Math.max(1, Math.round(e.maxHp * pct / 100));
        e.hp = Math.max(0, e.hp - d);
        showDamage(e, d, '', false);
        enemyHitFlash(e);
        if (MS.on) msLootHit(e);
        if (e.hp <= 0) defeatEnemy(e);
        updateTargetInfo();
    };
    if (f.k === 'dot') {
        if (e && e.el === f.foe) { mark(e, 'dot', { a: at(f.a), b: at(f.b), turns: t }); floatOnEnemy(e, 'DOT', 'is-ail'); }
    } else if (f.k === 'noko') {
        if (e && chance(at(f.p))) { mark(e, 'noko', { v: at(f.p), turns: t }); floatOnEnemy(e, 'KO RES ✕', 'is-debuff'); }
    } else if (f.k === 'healcut') {
        if (e) { mark(e, 'heal', { v: at(f.n), turns: t }); floatOnEnemy(e, L2('CURE↓', 'HEAL↓'), 'is-debuff'); }
    } else if (f.k === 'neg') {
        giveSyn({ s: f.w, v: at(f.p), dur: t }, i);
        if (f.bc) actors.forEach((x, j) => { if (x && !x.dead) { giveBuff(j, { k: 'bbcost', v: 100, free: true, dur: at(f.bc), who: 'all' }, 'dbb', i); fillGauge(j, 2); } });
    } else if (f.k === 'twilight') {
        giveSyn({ s: 'hp', v: at(f.n), dur: t }, i);
    } else if (f.k === 'quag') {
        foes.forEach(x => {
            if (x.ms && x.ms.bar && chance(at(f.p))) { x.ms.bar = null; floatOnEnemy(x, L2('SCUDO ✕', 'BARRIER ✕'), 'is-debuff'); }
        });
        applyBurstEffects(i, a, 'dbb', [{ k: 'shield', who: 'all', els: [], v: at(f.h), dur: t }]);
    } else if (f.k === 'steam') {
        addShards(f.n);
        dbbSt.cd = at(f.c);
    } else if (f.k === 'blast') {
        hpHit(at(f.n));
        applyBurstEffects(i, a, 'dbb', [{ k: 'revive', who: 'all', v: 100, hp: 100 }]);
        dbbSt.invul = t;
        giveSyn({ s: 'invul', v: 0, dur: t }, i);
    } else if (f.k === 'prism') {
        hpHit(at(f.n));
        const q = at(f.q), sp = at(f.s);
        giveSyn({
            s: 'martyr', q, sp, v: 0, dur: t,
            sub: [{ k: 'relstat', stats: ['atk'], from: 'hp', v: q }, { k: 'spark', v: sp }, { k: 'double', v: 100 }, { k: 'defign', chance: 100 }]
        }, i);
        a.doom = true;                       // non si può rianimare fino alla fine della battaglia
        later(() => { if (actors[i] === a && !a.dead) hurtUnit(i, a.hp + 1, { noSave: true, noNum: true }); }, 500);
    }
    actors.forEach((x, j) => { if (x && !x.dead) refreshMaxHp(j); });
    renderEffectsSoon();
    dbbDrawSoon();
}
// probabilità di non subire qualcosa grazie alla sinergia (purge, drain, skip...)
function synGuard(j, what) {
    const a = actors[j];
    const bf = a && (a.buffs || []).find(x => x.turns > 0 && x.f.k === 'syn' && x.f.s === what);
    return !!bf && Math.random() * 100 < bf.f.v;
}
// cure dei nemici ridotte (Miasma)
const synHeal = (e, v) => (e.synFx && e.synFx.heal ? Math.round(v * (1 - e.synFx.heal.v / 100)) : v);
// danni a ogni turno della sinergia: percentuale della vita massima
function synDot(e) {
    const d = e.synFx && e.synFx.dot;
    return d ? e.maxHp * (d.a + Math.random() * (d.b - d.a)) / 100 : 0;
}

/* ---------- il lancio ---------- */
async function castDbb(i) {
    const a = actors[i], b = bondOf(i);
    if (!b || dbbBlocked(i)) return;
    closeDbbMode();
    const { row, partner, lv } = b;
    const target = dbbTarget(b) || pickTarget();
    if (!target) return;
    dbbSt.busy = true;
    dbbSt.shards -= DT.cost(row, lv);
    a.target = target;
    a.busy = true;
    acted.add(i);
    a.wrap.classList.add('is-busy');
    setCardState(i);
    dbbDrawSoon();
    // due attacchi, uno per unità: la potenza cresce con la vita rimasta, il bonus del legame va sul primo
    const hpR = a.maxHp ? a.hp / a.maxHp : 1;
    const mul = bonus => (2000 + 2000 * hpR + bonus) * DBB_POWER;
    const seg = (el, bonus) => ({ hits: row.h, mode: 'all', els: el ? [el] : [], mul: mul(bonus), selfCrit: 60, dc: 1 });
    const fx = row.fx.reduce((all, f) => all.concat(dbbToFx(f, lv)), []);
    const plan = { kind: 'dbb', segs: [seg('', DT.bonus(row, lv)), seg(elementKey(partner), 0)], enemyFx: fx.filter(f => ENEMY_KINDS.includes(f.k) && !f.onAtk), touched: new Set(), hits: row.h * 2 };
    const atkLoad = ensureAtk(a);
    // il compagno compare accanto (se è già in squadra, intanto il suo posto resta vuoto)
    const ghost = createActor(partner, false);
    ghost.wrap.classList.add('is-ghost');
    ghost.wrap.style.opacity = '0';
    $('sceneUnits').appendChild(ghost.wrap);
    const twin = actors.findIndex((x, j) => x && j !== i && x.id === partner.id && !x.dead && !x.busy);
    fireTriggers(i, c => c.afterBurst);
    await playDbbScene(a.u, partner, row.s);
    const [atk, gAtk] = await Promise.all([
        Promise.race([atkLoad, waitReal(3000).then(() => null)]),
        Promise.race([ghost.idle.ready.then(() => ensureAtk(ghost)), waitReal(1500).then(() => null)])
    ]);
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const home = TEAM_SLOTS[i];
    const spot = { x: AOE_SPOT.x + AOE_COL_STEP, y: AOE_SPOT.y + AOE_ROW_STEP * 0.6 };
    const gSpot = { x: AOE_SPOT.x + AOE_COL_STEP * 0.35, y: AOE_SPOT.y - AOE_ROW_STEP * 1.1 };
    const away = `translate(${((spot.x - home.x) * W).toFixed(1)}px, ${((spot.y - home.y) * H).toFixed(1)}px)`;
    const still = 'translate(0px, 0px)';
    const move = unitMoveType(a.u) === 2 ? 2 : 1;
    placeActor(ghost, gSpot);
    ghost.wrap.style.zIndex = '60';
    if (twin >= 0) actors[twin].wrap.classList.add('is-away');
    animateTo(ghost.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
    await goToSpot(a, move, still, away);
    let dur = UNKNOWN_ATK_TIME / speed;
    if (atk && !a.removed) { a.wrap.classList.add('is-attacking'); dur = await playMedia(atk); }
    if (gAtk && !ghost.removed) { ghost.wrap.classList.add('is-attacking'); placeActor(ghost, gSpot); ghost.wrap.style.zIndex = '60'; dur = Math.max(dur, await playMedia(gAtk)); }
    const run = startFx(dbbMoveOf(row), { who: a, foe: false, target: () => a.target, all: true, segs: plan.segs });
    battleTimeout(() => { if (actors[i] === a && !a.dead) applyBurstEffects(i, a, 'dbb', fx); }, dur * 500);
    for (let k = 0; k < plan.hits; k++) {
        const sg = segOf(plan, k);
        if (run && run.hitFrames.length) later(() => landHit(i, a, 'dbb', sg, plan), run.left(run.hitFrames[k]));
        else battleTimeout(() => landHit(i, a, 'dbb', sg, plan), (HIT_START + (HIT_END - HIT_START) * k / (plan.hits - 1)) * dur * 1000);
    }
    await waitReal(dur * 1000);
    const rest = (x, m) => { x.wrap.classList.remove('is-attacking'); endAtkHold(x); if (m && m.video) m.el.pause(); };
    rest(a, atk);
    rest(ghost, gAtk);
    // come per la UBB: si aspetta che tutti gli effetti siano finiti
    if (run) await fxWait(run);
    applySynergy(i, a, b);
    animateTo(ghost.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE).then(() => { removeActor(ghost); if (twin >= 0 && actors[twin]) actors[twin].wrap.classList.remove('is-away'); });
    if (move === 1) await animateTo(a.wrap, { transform: away }, { transform: still }, MOVE_BACK, 'ease-in-out');
    else {
        await animateTo(a.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE);
        a.wrap.style.transform = still;
        await animateTo(a.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
    }
    if (a.doom && !a.dead) await wait(600);
    a.busy = false;
    dbbSt.busy = false;
    a.wrap.classList.remove('is-busy');
    layoutScene();
    takeExtra(i);
    setCardState(i);
    renderEffectsSoon();
    dbbDrawSoon();
    checkTurnEnd();
}

/* ---------- in Over Drive: BB e SBB del compagno (non consumano la barra) ---------- */
const bondBurstOk = (i, kind) => {
    const a = actors[i], b = a && a.ubbMode && !(a.ails && a.ails.curse) && bondOf(i);
    return !!b && (kind !== 'sbb' || b.lv >= 4) && !!realDesc(skillDesc(b.partner, kind).en) ? b : null;
};
function bondedBurst(i, kind) {
    const b = bondBurstOk(i, kind);
    if (b) attack(i, kind, undefined, b.partner);
}
// guida del gioco sul riquadro: a sinistra BONDED BRAVE BURST, su a destra BONDED SUPER BRAVE BURST, su UBB, giù GUARD
function bondGuide(i) {
    const a = actors[i];
    if (!bondBurstOk(i, 'bb')) return null;
    return { path: `${DBB_SAM}Bonded${bondBurstOk(i, 'sbb') ? 'Super' : ''}BraveBurst${readyKind(a) === 'ubb' ? '' : 'NonUBB'}SlideMotion`, anchor: [329, 418] };
}
function bondSkillsHtml(i) {
    const b = bondBurstOk(i, 'bb');
    if (!b) return null;
    const own = actors[i].u;
    const list = [['bb', b.partner, 'bonded_bb'], bondBurstOk(i, 'sbb') ? ['sbb', b.partner, 'bonded_sbb'] : null, realDesc(skillDesc(own, 'ubb').en) ? ['ubb', own, ''] : null].filter(Boolean);
    return list.map(([k, u, img], n) => {
        const d = skillDesc(u, k);
        return `<div class="si-box is-${k}" style="--n:${n}">${img ? `<img class="si-bond" src="${DBB_IMG}${img}.png" alt="Bonded ${k.toUpperCase()}" draggable="false">` : '<span class="si-label spr"></span>'}
            <div class="si-head"><span class="si-name notranslate">${esc(skillName(u, k))}</span><span class="si-lv notranslate">Lv.10</span></div>
            <p class="si-desc ${d.localized ? 'notranslate' : ''}">${esc(d.text)}</p></div>`;
    }).join('');
}

/* ---------- finestra del legame (bottone "DBB" sotto l'unità in Gestisci squadra) ---------- */
let bondOpen = -1;
function bondBtn(i, u) {
    if (!DT || !bondRows(u).length) return '';
    const b = bondOf(i);
    const tip = esc(DT.text('bondTitle'));
    return `<button type="button" class="sq-tb te-bd notranslate${b ? '' : ' is-off'}" data-act="bond" title="${tip}" aria-label="${tip}">DBB${b ? `<small>${b.lv}</small>` : ''}</button>`;
}
function ensureBondDialog() {
    let box = $('bondDialog');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'bondDialog';
    box.className = 'picker team-dialog sp-dialog bond-dialog notranslate';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<div class="picker-box team-dialog-box sp-box" role="dialog" aria-modal="true" aria-labelledby="bondTitle">
            <div class="picker-head"><h3 id="bondTitle"></h3><button type="button" class="picker-close" data-bd="close">&times;</button></div>
            <div id="bondBody" class="team-dialog-body bond-body"></div>
            <div class="team-dialog-foot sp-foot"><button type="button" class="team-btn is-gold" data-bd="close"></button></div>
        </div>`;
    document.body.appendChild(box);
    box.addEventListener('click', e => {
        if (e.target === box) { closeBondDialog(); return; }
        const btn = e.target.closest('[data-bd], [data-bd-p], [data-bd-lv]');
        const s = team.slots[bondOpen];
        if (!btn || !s) return;
        if (btn.dataset.bd === 'close') { closeBondDialog(); return; }
        const cur = bondOf(bondOpen);
        const lv = cur ? cur.lv : (s.bd && s.bd.keep) || DT.MAX;
        if (btn.dataset.bd === 'off') s.bd = { off: true, keep: lv };
        else if (btn.dataset.bdP) s.bd = { p: btn.dataset.bdP, lv };
        else if (btn.dataset.bdLv && cur) s.bd = { p: cur.partner.id, lv: +btn.dataset.bdLv };
        renderAll();
        renderBondDialog();
    });
    return box;
}
function openBondDialog(i) {
    const s = team.slots[i];
    if (!DT || !s || !bondRows(unitById.get(s.id)).length) return;
    const box = ensureBondDialog();
    bondOpen = i;
    renderBondDialog();
    box.classList.add('is-open');
    box.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dialog-open');
}
function closeBondDialog() {
    const box = $('bondDialog');
    if (!box || bondOpen < 0) return;
    bondOpen = -1;
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    if (!openDialog) document.body.classList.remove('dialog-open');
}
function renderBondDialog() {
    const s = team.slots[bondOpen];
    const u = s && unitById.get(s.id);
    const rows = bondRows(u);
    if (!rows.length) { closeBondDialog(); return; }
    const box = $('bondDialog');
    const b = bondOf(bondOpen);
    const T = (k, v) => esc(DT.text(k, v));
    $('bondTitle').textContent = DT.text('bondTitle');
    box.querySelector('.picker-close').setAttribute('aria-label', DT.text('close'));
    box.querySelector('.team-btn[data-bd="close"]').textContent = DT.text('done');
    const mates = rows.map(r => {
        const m = unitById.get(bondMate(r, u.id));
        const on = !!b && b.row === r;
        return `<button type="button" class="bond-mate${on ? ' is-on' : ''}" data-bd-p="${esc(bondMate(r, u.id))}" aria-pressed="${on}">
                <img class="bond-thumb" src="${esc((m && m.image) || '')}" alt="" draggable="false">
                <span class="bond-main"><b>${esc(m ? unitName(m) : '')}</b><span>${esc(r.n)}</span></span>
                <img class="bond-syn" src="${DBB_IMG}syn_${r.s.toLowerCase()}.webp" alt="${esc(r.s)}" draggable="false">
            </button>`;
    }).join('');
    const levels = Array.from({ length: DT.MAX }, (_, n) => `<button type="button" class="bond-lv${b && b.lv === n + 1 ? ' is-on' : ''}" data-bd-lv="${n + 1}" aria-pressed="${!!b && b.lv === n + 1}"${b ? '' : ' disabled'}>${n + 1}</button>`).join('');
    const info = !b ? '' : `<p class="bond-nums"><span>${T('cost')}: <b>${DT.cost(b.row, b.lv)}</b></span><span>${T('bonus')}: <b>+${DT.bonus(b.row, b.lv)}%</b></span><span>${T('hits')}: <b>${b.row.h} + ${b.row.h}</b></span></p>
        <h4>${T('synergy')}: ${esc(b.row.s)}</h4><ul class="bond-list">${DT.synergyLines(b.syn, b.lv).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <h4>${T('effects')}</h4><ul class="bond-list">${b.row.fx.map(f => { const n = DT.turnsAt(f, b.lv); return `<li>${esc(DT.effectText(f))}${f.g ? ` (${T('self')})` : ''}${n ? ` · ${n >= 99 ? T('untilUsed') : esc(DT.turnText(n))}` : ''}</li>`; }).join('')}</ul>`;
    const body = $('bondBody');
    const top = body.scrollTop;
    body.innerHTML = `<p class="bond-hint">${T('bondHint')}</p>
        <div class="bond-mates">${mates}
            <button type="button" class="bond-mate is-none${b ? '' : ' is-on'}" data-bd="off" aria-pressed="${!b}"><span class="bond-main"><b>${T('bondNone')}</b></span></button>
        </div>
        <h4>${T('level')}</h4><div class="bond-lvs">${levels}</div>${info}`;
    body.scrollTop = top;
}

/* ---------- avvio ---------- */
/* ==========================================================================
   MODALITÀ MISSIONE: le battaglie delle missioni della Storia
   Si apre da Story/story.html (pulsante "Gioca") in una finestra sopra la Storia:
     Team/team.html?mission=<id regione>-<id missione>
   - la squadra è quella salvata in Crea il team (questa pagina non la cambia e non la salva)
   - battaglie una dopo l'altra come nel gioco (barra START → BOSS), "WARNING" prima del boss,
     zel, karma, oggetti e unità catturate dai nemici, schermata finale con le ricompense
   - nemici: data/story/battle/land-<id>.json (dati veri del gioco per le missioni registrate nel 2014:
     nemici di ogni battaglia, vita, ATK, DEF, comportamento, abilità, passive, resistenze, cose lasciate;
     per le altre missioni i nemici della regione con statistiche stimate e i boss dei nostri dati)
   - nomi nella lingua del sito: data/story/land-<id>.json ("tr")
   Le battaglie degli Eventi (Events/events.html) usano la stessa modalità:
     Team/team.html?event=<evento>&run=<battaglia>&t=<titolo>
   - nemici: data/events/battle/<evento>.json (stesso formato), nomi e premi: data/events/<evento>.json
   ========================================================================== */
const MISSION_REF = (() => {
    const q = new URLSearchParams(location.search);
    const ev = String(q.get('event') || ''), run = String(q.get('run') || '');
    if (/^[a-z0-9-]+$/i.test(ev) && /^[a-z]\d+$/.test(run)) return { event: ev, id: run, title: String(q.get('t') || '').slice(0, 120) };
    const m = String(q.get('mission') || '').match(/^(\d+)-(\d+)$/);
    return m ? { land: m[1], id: m[2] } : null;
})();
const MS = {
    on: !!MISSION_REF,
    story: null,       // data/story/land-<id>.json
    data: null,        // data/story/battle/land-<id>.json
    m: null, d: null,  // missione e dungeon
    plan: [], idx: -1, n: 0,
    bturn: 1,          // turno della battaglia di adesso (per "ogni 3 turni", "al turno 5"...)
    turns: 0,          // turni di tutta la missione
    zel: 0, karma: 0, items: {}, caps: {}, capsSeen: 0,
    over: false, busy: false, autoWas: false, fresh: false,
    now: { bb: 0, ubb: 0, who: new Set(), ubbWho: new Set(), died: 0 },      // cosa ha fatto la squadra in questo turno
    bbs: 0, ubbs: 0,   // BB e UBB usate in questa battaglia
    lsOff: 0,          // turni in cui le abilità leader sono annullate
    lines: null,       // data/story/battle/lines.json: le frasi dei boss nelle lingue del sito
    chests: [], chestsOpened: 0
};
const MS_IMG = '../img/Battle img/';
const MS_EVENT = !!(MISSION_REF && MISSION_REF.event);
const MS_STORY_IMG = { item: MS_EVENT ? '../img/Sphere/' : '../img/Item/', money: '../img/Money/', unit: id => `../img/Unit/Squere Img/unit_ills_thum_${id}.png`, bg: '../img/Arena Battle/' };
const MS_CLEARED_KEY = MS_EVENT ? 'bf_event_cleared' : 'bf_story_cleared';
/* musiche della missione: data/sound.json, le stesse del gioco (battaglia, boss, quando un boss cambia forma) */
let msSongList = null, msSongNow = null;
const msArena = () => MS_EVENT && /^arena/.test(MISSION_REF.event);
function msSongs() {
    if (!msSongList) msSongList = new Promise(ok => sound(s => s.battle(String(MS.mid || (MS_EVENT ? '' : MS.m.id)), MS_EVENT ? MISSION_REF.event : '').then(ok)));
    return msSongList;
}
function msMusic(name, o) { msSongNow = name; sound(s => s.music('battle', name, o)); }
if (MISSION_REF) sound(s => { s.preloadBattle(); s.jingle('battle', msArena() ? 'arenastart' : 'start', null); });
const msClearedId = () => (MS_EVENT ? MISSION_REF.event + ':' : '') + MS.m.id;
const MT = {
    loading: { it: 'Preparo la missione…', en: 'Getting the quest ready…', es: 'Preparando la misión…', fr: 'Préparation de la quête…', 'zh-CN': '正在准备任务…', ja: 'クエストを準備中…' },
    notFound: { it: 'Missione non trovata.', en: 'Quest not found.', es: 'Misión no encontrada.', fr: 'Quête introuvable.', 'zh-CN': '找不到任务。', ja: 'クエストが見つかりません。' },
    noTeam: { it: 'Nessuna squadra', en: 'No squad', es: 'Ningún equipo', fr: 'Aucune équipe', 'zh-CN': '没有队伍', ja: 'パーティがいません' },
    noTeamText: { it: 'Prepara la tua squadra nella pagina Crea il team: la missione userà quella.', en: 'Build your squad on the Team page: the quest will use it.', es: 'Prepara tu equipo en la página Crear equipo: la misión usará ese.', fr: 'Prépare ton équipe sur la page Équipe : la quête utilisera celle-ci.', 'zh-CN': '请先在“组建队伍”页面准备队伍，任务会使用它。', ja: '「パーティ編成」ページでパーティを作ってください。クエストではそのパーティを使います。' },
    openTeam: { it: 'Apri Crea il team', en: 'Open the Team page', es: 'Abrir Crear equipo', fr: 'Ouvrir la page Équipe', 'zh-CN': '打开组建队伍', ja: 'パーティ編成を開く' },
    trial: { it: 'Usa una squadra di prova', en: 'Use a trial squad', es: 'Usar un equipo de prueba', fr: 'Utiliser une équipe d’essai', 'zh-CN': '使用试用队伍', ja: 'お試しパーティで遊ぶ' },
    back: { it: 'Torna alla Storia', en: 'Back to the Story', es: 'Volver a la Historia', fr: 'Retour à l’Histoire', 'zh-CN': '返回剧情', ja: 'ストーリーに戻る' },
    backEvent: { it: 'Torna all’evento', en: 'Back to the event', es: 'Volver al evento', fr: 'Retour à l’événement', 'zh-CN': '返回活动', ja: 'イベントに戻る' },
    clear: { it: 'MISSIONE COMPIUTA!', en: 'QUEST CLEAR!', es: '¡MISIÓN COMPLETADA!', fr: 'QUÊTE ACCOMPLIE !', 'zh-CN': '任务完成！', ja: 'クエストクリア！' },
    defeat: { it: 'SQUADRA SCONFITTA', en: 'PARTY DEFEATED', es: 'EQUIPO DERROTADO', fr: 'ÉQUIPE VAINCUE', 'zh-CN': '队伍全灭', ja: 'パーティ全滅' },
    defeatText: { it: 'Tutte le unità sono state sconfitte.', en: 'All your units have fallen.', es: 'Todas tus unidades han caído.', fr: 'Toutes tes unités sont tombées.', 'zh-CN': '所有单位都倒下了。', ja: 'すべてのユニットが倒れました。' },
    cont: { it: 'Continua (squadra rianimata)', en: 'Continue (squad revived)', es: 'Continuar (equipo reanimado)', fr: 'Continuer (équipe ranimée)', 'zh-CN': '继续（队伍复活）', ja: 'コンティニュー（全員復活）' },
    retry: { it: 'Riprova la missione', en: 'Retry the quest', es: 'Reintentar la misión', fr: 'Recommencer la quête', 'zh-CN': '重新挑战任务', ja: 'クエストをやり直す' },
    again: { it: 'Gioca ancora', en: 'Play again', es: 'Jugar otra vez', fr: 'Rejouer', 'zh-CN': '再玩一次', ja: 'もう一度遊ぶ' },
    resume: { it: 'Riprendi', en: 'Resume', es: 'Reanudar', fr: 'Reprendre', 'zh-CN': '继续', ja: '再開' },
    giveup: { it: 'Abbandona la missione', en: 'Give up the quest', es: 'Abandonar la misión', fr: 'Abandonner la quête', 'zh-CN': '放弃任务', ja: 'クエストをあきらめる' },
    giveupAsk: { it: 'Abbandonare la missione? Le ricompense raccolte si perdono.', en: 'Give up the quest? Collected rewards will be lost.', es: '¿Abandonar la misión? Se perderán las recompensas obtenidas.', fr: 'Abandonner la quête ? Les récompenses obtenues seront perdues.', 'zh-CN': '要放弃任务吗？已获得的奖励会丢失。', ja: 'クエストをあきらめますか？手に入れた報酬は失われます。' },
    yes: { it: 'Sì, abbandona', en: 'Yes, give up', es: 'Sí, abandonar', fr: 'Oui, abandonner', 'zh-CN': '是，放弃', ja: 'はい、あきらめる' },
    no: { it: 'No, continua', en: 'No, keep playing', es: 'No, seguir', fr: 'Non, continuer', 'zh-CN': '不，继续', ja: 'いいえ、続ける' },
    rewards: { it: 'Ricompense', en: 'Rewards', es: 'Recompensas', fr: 'Récompenses', 'zh-CN': '奖励', ja: '報酬' },
    items: { it: 'Oggetti ottenuti', en: 'Items obtained', es: 'Objetos obtenidos', fr: 'Objets obtenus', 'zh-CN': '获得的道具', ja: '入手アイテム' },
    caps: { it: 'Unità catturate', en: 'Units captured', es: 'Unidades capturadas', fr: 'Unités capturées', 'zh-CN': '捕获的单位', ja: '捕獲したユニット' },
    none: { it: 'Nessuno', en: 'None', es: 'Ninguno', fr: 'Aucun', 'zh-CN': '无', ja: 'なし' },
    turns: { it: 'Turni', en: 'Turns', es: 'Turnos', fr: 'Tours', 'zh-CN': '回合', ja: 'ターン' },
    tap: { it: 'TOCCA', en: 'TAP', es: 'TOCA', fr: 'TOUCHE', 'zh-CN': '点击', ja: 'タッチ' },
    next: { it: 'Continua', en: 'Continue', es: 'Continuar', fr: 'Continuer', 'zh-CN': '继续', ja: '次へ' },
    itemsBtn: { it: 'Oggetti', en: 'Items', es: 'Objetos', fr: 'Objets', 'zh-CN': '道具', ja: 'アイテム' },
    battleN: { it: 'BATTAGLIA {n}/{t}', en: 'BATTLE {n}/{t}', es: 'BATALLA {n}/{t}', fr: 'COMBAT {n}/{t}', 'zh-CN': '战斗 {n}/{t}', ja: 'バトル {n}/{t}' },
    immune: { it: 'IMMUNE', en: 'IMMUNE', es: 'INMUNE', fr: 'IMMUNISÉ', 'zh-CN': '免疫', ja: '無効' },
    estimated: { it: 'Nemici della regione (dati stimati)', en: 'Regional foes (estimated data)', es: 'Enemigos de la región (datos estimados)', fr: 'Ennemis de la région (données estimées)', 'zh-CN': '地区敌人（估算数据）', ja: '地域の敵（推定データ）' },
    evReal: { it: 'Nemici e abilità di questo evento (la vita non scritta è stimata)', en: 'Foes and skills of this event (unknown HP is estimated)', es: 'Enemigos y habilidades de este evento (la vida desconocida es estimada)', fr: 'Ennemis et compétences de cet événement (PV inconnus estimés)', 'zh-CN': '本活动的敌人与技能（未知生命值为估算）', ja: 'このイベントの敵とスキル（不明なHPは推定）' },
    evEst: { it: 'Battaglia ricostruita: i nemici originali non sono noti', en: 'Rebuilt battle: the original foes are unknown', es: 'Batalla reconstruida: no se conocen los enemigos originales', fr: 'Combat reconstitué : les ennemis d’origine sont inconnus', 'zh-CN': '重建的战斗：原版敌人未知', ja: '再構成したバトル：元の敵は不明です' },
    real: { it: 'Nemici e comportamento del gioco originale', en: 'Foes and behaviour from the original game', es: 'Enemigos y comportamiento del juego original', fr: 'Ennemis et comportement du jeu original', 'zh-CN': '原版游戏的敌人与行为', ja: '原作ゲームの敵と行動' }
};

/* ---------- nomi nella lingua del sito ---------- */
function msTr() {
    const tr = (MS.story && MS.story.tr) || {};
    return tr[lang()] || {};
}
const msTrName = s => {
    const t = msTr(), x = MS.lines && MS.lines[s], k = ['it', 'es', 'fr', 'zh-CN', 'ja'].indexOf(lang());
    return (t.n && t.n[s]) || (x && k >= 0 && x[k]) || s;
};
const msMissionName = () => { const t = msTr(); return MS_EVENT ? MISSION_REF.title || MS.m.name : (t.m && t.m[MS.m.id]) || MS.m.name; };
const msBack = () => tx(MS_EVENT ? MT.backEvent : MT.back);
const msDungeonName = () => { const t = msTr(); return (t.d && t.d[MS.d.id]) || MS.d.name; };

/* ---------- nemici della missione ---------- */
// un nemico dei dati (con il suo comportamento in "t")
function msDef(k) {
    const e = MS.data.e[k];
    return Object.assign({}, MS.data.t[e.t] || {}, e);
}

// mostri della Storia (non sono unità): un'unità finta con lo sprite di data/story/monsters.json
function msMonsterUnit(def) {
    const id = 'mon' + def.mon;
    let u = unitById.get(id);
    if (!u) {
        const names = {};
        ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'].forEach(l => {
            const t = ((MS.story && MS.story.tr) || {})[l] || {};
            const x = MS.lines && MS.lines[def.n], k = ['it', 'es', 'fr', 'zh-CN', 'ja'].indexOf(l);
            names[l] = (t.n && t.n[def.n]) || (x && k >= 0 && x[k]) || def.n;
        });
        u = { id, realId: null, monster: def.mon, name: def.n, names, element: 'Element ' + def.el, image: '', animations: {}, stats: {}, skills: {} };
        unitById.set(id, u);
    }
    return u;
}

// due boss giganti insieme: uno davanti e uno dietro, che si vedano tutti e due (dx = spostato dal bordo sinistro)
const MS_BOSS_SPOTS = {
    '0030+0031': [{ x: 0.36, y: 0.84 }, { x: 0.18, y: 0.64 }],
    '0052+0051': [{ x: 0.2, y: 0.82 }, { x: 0.3, y: 0.6, dx: 0.14 }],
    '0079+0080': [{ x: 0.17, y: 0.72 }, { x: 0.37, y: 0.82 }]
};
function msMakeEnemy(def, i, n, defs) {
    const u = def.u ? unitById.get(String(def.u)) : (def.mon ? msMonsterUnit(def) : null);
    if (!u) return null;
    const e = createActor(u, true);
    e.el = def.el || elementKey(u);
    e.maxHp = Math.max(1, def.hp || 1000);
    e.hp = e.maxHp;
    e.def = def.def || 0;
    e.md = def;
    e.ms = {
        acts: 0, actTurn: 0, skTurn: false, last: {}, uses: {}, usedTurn: {}, at: {}, log: {}, done: {}, under: {}, forced: 0, n: 1, stop: false,
        bufs: [], mits: [], bar: 0, regen: null, refl: null, els: [], idol: def.idol || 0, life: 1, life2: null, ubb2: 0,
        got: 0, gotEl: {}, back: {}, hits: 0, hp0: 100, sealHit: new Set(), bbs: {}, ubb0: 0, t0: 0, mark: null, order: null, tier: 0
    };
    const st = def.start;
    if (st && st.mit) e.ms.mits.push({ key: '/', n: st.mit[0], t: st.mit[1], e: null, x: null });
    if (st && st.buf) e.ms.bufs.push(Object.assign({ name: 'start' }, st.buf));
    if (def.barrier) msBarrierUp(e);
    if (def.aim) e.aim = def.aim;
    if (def.aura) e.wrap.classList.add('is-aura-' + def.aura);
    e.dead = false;
    e.ko = false;
    e.spot = def.part ? Object.assign({}, ENEMY_SINGLE) : enemySpot(i, n);
    const pair = MS_BOSS_SPOTS[defs.map(d => d.mon || '-').join('+')];
    if (pair && pair[i]) e.spot = pair[i];
    if (def.boss) e.wrap.classList.add('is-boss');
    $('sceneUnits').appendChild(e.wrap);
    return e;
}

function msSetEnemies(defs) {
    enemies.forEach(removeActor);
    enemies = [];
    const list = defs.slice(0, 6);
    list.forEach((d, i) => {
        const e = msMakeEnemy(d, i, list.length, list);
        if (e) enemies.push(e);
    });
    enemies.forEach(enemyEnter);
    targetIdx = -1;
    infoIdx = 0;
    updateTargetInfo();
    layoutScene();
}

// scritte delle fasi, nelle lingue del sito
const MF = {
    endured: { it: 'RESISTE!', en: 'ENDURED!', es: '¡RESISTE!', fr: 'RÉSISTE !', 'zh-CN': '撑住了！', ja: '耐えた！' },
    kores: { it: 'RESISTENZA KO', en: 'KO RESIST', es: 'RESISTENCIA KO', fr: 'RÉSISTANCE KO', 'zh-CN': 'KO抗性', ja: 'KO耐性' },
    nobuff: { it: 'EFFETTI ✕', en: 'BUFFS ✕', es: 'EFECTOS ✕', fr: 'EFFETS ✕', 'zh-CN': '增益 ✕', ja: '強化 ✕' },
    invul: { it: 'INVULNERABILE', en: 'INVULNERABLE', es: 'INVULNERABLE', fr: 'INVULNÉRABLE', 'zh-CN': '无敌', ja: '無敵' },
    refl: { it: 'RIFLESSO', en: 'REFLECT', es: 'REFLEJO', fr: 'RENVOI', 'zh-CN': '反射', ja: '反射' },
    bar: { it: 'SCUDO', en: 'BARRIER', es: 'ESCUDO', fr: 'BOUCLIER', 'zh-CN': '护盾', ja: 'バリア' },
    nobar: { it: 'SCUDO ✕', en: 'BARRIER ✕', es: 'ESCUDO ✕', fr: 'BOUCLIER ✕', 'zh-CN': '护盾 ✕', ja: 'バリア ✕' },
    els: { it: 'ELEMENTI', en: 'ELEMENTS', es: 'ELEMENTOS', fr: 'ÉLÉMENTS', 'zh-CN': '属性', ja: '属性' },
    nolead: { it: 'LEADER ✕', en: 'LEADER ✕', es: 'LÍDER ✕', fr: 'CHEF ✕', 'zh-CN': '队长技能 ✕', ja: 'リーダー ✕' },
    mark: { it: 'MARCHIO', en: 'MARKED', es: 'MARCA', fr: 'MARQUE', 'zh-CN': '标记', ja: '刻印' },
    revived: { it: 'RIANIMATA!', en: 'REVIVED!', es: '¡REANIMADA!', fr: 'RANIMÉE !', 'zh-CN': '复活！', ja: '復活！' },
    // elenco degli effetti (tieni premuto sul nemico o sull'unità)
    lCut: { it: 'Danni subiti −{v}%', en: 'Damage taken −{v}%', es: 'Daño recibido −{v}%', fr: 'Dégâts subis −{v} %', 'zh-CN': '受到的伤害 −{v}%', ja: '被ダメージ −{v}%' },
    lCutEl: { it: 'Danni di questi elementi −{v}%: {e}', en: 'Damage from these elements −{v}%: {e}', es: 'Daño de estos elementos −{v}%: {e}', fr: 'Dégâts de ces éléments −{v} % : {e}', 'zh-CN': '来自这些属性的伤害 −{v}%：{e}', ja: 'この属性のダメージ −{v}%：{e}' },
    lCutNot: { it: 'Danni −{v}%, tranne da: {e}', en: 'Damage −{v}%, except from: {e}', es: 'Daño −{v}%, salvo de: {e}', fr: 'Dégâts −{v} %, sauf de : {e}', 'zh-CN': '伤害 −{v}%，以下属性除外：{e}', ja: 'ダメージ −{v}%（除く：{e}）' },
    lKo: { it: 'Resiste al KO con 1 PS', en: 'Survives a KO with 1 HP', es: 'Resiste el KO con 1 PS', fr: 'Résiste au KO avec 1 PV', 'zh-CN': '以1点HP撑过KO', ja: 'KOをHP1で耐える' },
    lRefl: { it: 'Riflette il {v}% dei danni a chi lo colpisce', en: 'Reflects {v}% of damage to attackers', es: 'Refleja el {v}% del daño a quien lo golpea', fr: 'Renvoie {v} % des dégâts à l’attaquant', 'zh-CN': '将{v}%的伤害反射给攻击者', ja: '受けたダメージの{v}%を反射' },
    lRegen: { it: 'Si cura a ogni turno', en: 'Heals every turn', es: 'Se cura cada turno', fr: 'Se soigne à chaque tour', 'zh-CN': '每回合恢复HP', ja: '毎ターンHP回復' },
    lHits: { it: 'Attacchi normali con più colpi', en: 'Normal attacks hit more times', es: 'Ataques normales con más golpes', fr: 'Attaques normales avec plus de coups', 'zh-CN': '普通攻击次数增加', ja: '通常攻撃のヒット数増加' },
    lIgn: { it: 'Ignora la DEF della squadra', en: 'Ignores the squad’s DEF', es: 'Ignora la DEF del equipo', fr: 'Ignore la DEF de l’équipe', 'zh-CN': '无视队伍的防御力', ja: 'パーティの防御力を無視' },
    lEls: { it: 'Elementi aggiunti all’attacco: {e}', en: 'Elements added to its attacks: {e}', es: 'Elementos añadidos al ataque: {e}', fr: 'Éléments ajoutés à l’attaque : {e}', 'zh-CN': '攻击附加属性：{e}', ja: '攻撃に追加された属性：{e}' },
    lSoft: { it: 'Corpo molle: ogni colpo fa al massimo {v} danni, usa il Veleno', en: 'Soft body: each hit deals {v} damage at most, use Poison', es: 'Cuerpo blando: cada golpe hace {v} de daño como máximo, usa Veneno', fr: 'Corps mou : chaque coup fait {v} dégâts au maximum, utilise le Poison', 'zh-CN': '软化身体：每次攻击最多造成{v}点伤害，请使用中毒', ja: '軟化した体：1ヒット最大{v}ダメージ。毒を使おう' },
    lTier: { it: 'Protetto da tutto: attacca con {n} unità e metti le altre in difesa', en: 'Fully protected: attack with {n} units and guard with the others', es: 'Protegido de todo: ataca con {n} unidades y pon las demás en guardia', fr: 'Protégé contre tout : attaque avec {n} unités et mets les autres en garde', 'zh-CN': '完全防护：用{n}名单位攻击，其余单位防御', ja: '完全防御：{n}体で攻撃し、残りはガード' },
    lNext: { it: 'Dopo questa ha un’altra forma', en: 'Has another form after this one', es: 'Después de esta tiene otra forma', fr: 'A une autre forme après celle-ci', 'zh-CN': '此形态之后还有另一形态', ja: 'この後に別の形態がある' },
    lLead: { it: 'Abilità leader annullate', en: 'Leader Skills disabled', es: 'Habilidades de líder anuladas', fr: 'Compétences de chef annulées', 'zh-CN': '队长技能无效', ja: 'リーダースキル無効' },
    lSlow: { it: 'La barra BB si riempie più piano (−{v}%)', en: 'BB gauge fills slower (−{v}%)', es: 'La barra BB se llena más lento (−{v}%)', fr: 'La jauge BB se remplit moins vite (−{v} %)', 'zh-CN': 'BB槽增长变慢（−{v}%）', ja: 'BBゲージ増加量 −{v}%' },
    lLeak: { it: 'La barra BB si svuota a ogni turno', en: 'BB gauge drains every turn', es: 'La barra BB se vacía cada turno', fr: 'La jauge BB se vide à chaque tour', 'zh-CN': 'BB槽每回合减少', ja: '毎ターンBBゲージ減少' }
};
// effetti di un boss e quelli che i boss lasciano sulla squadra, per l'elenco degli effetti
const MS_EL = {
    fire: { it: 'Fuoco', en: 'Fire', es: 'Fuego', fr: 'Feu', 'zh-CN': '火', ja: '炎' }, water: { it: 'Acqua', en: 'Water', es: 'Agua', fr: 'Eau', 'zh-CN': '水', ja: '水' },
    earth: { it: 'Terra', en: 'Earth', es: 'Tierra', fr: 'Terre', 'zh-CN': '土', ja: '樹' }, thunder: { it: 'Tuono', en: 'Thunder', es: 'Trueno', fr: 'Tonnerre', 'zh-CN': '雷', ja: '雷' },
    light: { it: 'Luce', en: 'Light', es: 'Luz', fr: 'Lumière', 'zh-CN': '光', ja: '光' }, dark: { it: 'Oscurità', en: 'Dark', es: 'Oscuridad', fr: 'Ténèbres', 'zh-CN': '暗', ja: '闇' }
};
const msEls = l => l.map(e => tx(MS_EL[e] || {})).join(', ');
function msFoeList(e) {
    const out = [], m = e.ms;
    if (!m) return out;
    const up = { atk: STAT_UP.atk, def: STAT_UP.def, crit: ['a', 6, 0] };
    ['atk', 'def', 'crit'].forEach(s => { const v = Math.round(msBuf(e, s)); if (v > 0) out.push({ ic: up[s], text: `${s === 'crit' ? 'CRT' : s.toUpperCase()} +${v}%`, fixed: true, turns: blTurns(Math.max(...m.bufs.filter(b => b[s]).map(b => b.t))) }); });
    m.mits.forEach(y => out.push(y.key === 'tier' ? { ic: ['a', 13, 4], text: m.tier ? tx(MF.lTier, { n: m.tier }) : tx(MF.lCut, { v: 100 }), fixed: true }
        : { ic: y.e ? ['a', 3 + elIdx(y.e[0]), 3] : ['a', 13, 4], text: y.e ? tx(MF.lCutEl, { v: y.n, e: msEls(y.e) }) : y.x ? tx(MF.lCutNot, { v: y.n, e: msEls(y.x) }) : tx(MF.lCut, { v: y.n }), fixed: true, turns: blTurns(y.t) }));
    if (m.soft) out.push({ ic: ['a', 13, 4], text: tx(MF.lSoft, { v: m.soft }), fixed: true });
    if (m.bar > 0) out.push({ ic: ['a', 7, 11], text: tx(BLT.barrier, { v: fmt(Math.round(m.bar)) }), fixed: true });
    if (m.idol > 0) out.push({ ic: ['a', 11, 0], text: tx(MF.lKo) + (m.idol > 1 ? ' ×' + m.idol : ''), fixed: true });
    if (m.refl) out.push({ ic: ['a', 7, 6], text: tx(MF.lRefl, { v: m.refl.n }), fixed: true, turns: blTurns(m.refl.t) });
    if (m.regen) out.push({ ic: ['a', 7, 0], text: tx(MF.lRegen), fixed: true, turns: blTurns(m.regen.t) });
    if (msBuf(e, 'xh') > 0) out.push({ ic: ['a', 6, 4], text: tx(MF.lHits), fixed: true });
    if (msBuf(e, 'ign') > 0) out.push({ ic: ['a', 4, 4], text: tx(MF.lIgn), fixed: true });
    if (m.els.length) out.push({ ic: ['a', 7 + elIdx(m.els[0]), 4], text: tx(MF.lEls, { e: msEls(m.els) }), fixed: true });
    if (msNextForms(e)) out.push({ ic: null, text: tx(MF.lNext), fixed: true });
    return out;
}
function msUnitList(a, j) {
    const out = [];
    if (!MS.on) return out;
    if (msLeaderOff(j)) out.push({ ic: null, text: tx(MF.lLead), fixed: true, turns: blTurns(Math.max(MS.lsOff, a.lsOff || 0)) });
    if (a.slow) out.push({ ic: null, text: tx(MF.lSlow, { v: a.slow.v }), fixed: true, turns: blTurns(a.slow.t) });
    if (a.leak) out.push({ ic: null, text: tx(MF.lLeak), fixed: true, turns: blTurns(a.leak.t) });
    if (a.sting) out.push({ ic: ['a', 5, 6], text: tx(BLT.dot), fixed: true, turns: blTurns(a.sting.t) });
    return out;
}

/* ---------- forme, resistenza al KO, aiutanti ----------
   Come nel gioco: quando la vita della prima forma arriva a 0 il boss si illumina, sparisce e al suo posto compare la forma dopo,
   con la vita piena. La squadra tiene vita, barre BB ed effetti; WIN!! arriva solo quando anche l'ultima forma è sconfitta.
   Chi ha la "resistenza al KO" resta in piedi con 1 PS e poi si cura o cambia comportamento */
// resta in campo anche con la vita a 0? (resistenza KO, un'altra forma dopo questa)
function msHolds(e) {
    if (!e.ms) return false;
    const cut = e.synFx && e.synFx.noko;               // sinergia che toglie la resistenza al KO
    return (e.ms.idol > 0 && !cut) || msNextForms(e);
}
const msNextForms = e => !!(e.md.next && e.md.next.length);

// luci del cambio di forma: la vecchia si scioglie in scintille che salgono, poi un lampo e i raggi da cui esce la nuova
const MS_FORM_OUT = 950, MS_FORM_IN = 900;
const MS_FORM_COL = { fire: [1, 0.55, 0.3], water: [0.45, 0.75, 1], earth: [0.6, 1, 0.5], thunder: [1, 0.92, 0.4], light: [1, 0.95, 0.72], dark: [0.82, 0.55, 1] };
function msFormLight(e, el, flash) {
    const stage = battleStage();
    if (!stage) return;
    const b = enemyBody(e), G = stage.W / 640, t0 = gameNow(), col = MS_FORM_COL[el] || MS_FORM_COL.light;
    const x = Math.max(stage.W * 0.12, b.x), y = Math.max(stage.H * 0.3, b.y), up = Math.min(stage.H * 0.5, b.up);
    const dot = msLight('dot'), ray = msLight('ray');
    const motes = Array.from({ length: flash ? 26 : 34 }, () => ({ x: msRand(-0.5, 0.5), y: msRand(-0.45, 0.5), d: msRand(0, 0.45), s: msRand(9, 24), v: msRand(0.5, 1.1) }));
    const life = flash ? MS_FORM_IN : MS_FORM_OUT + 150;
    stage.add({
        l: 'front', draw(L, now) {
            const p = (now - t0) / life;
            if (p >= 1) return false;
            if (flash) {
                const q = Math.min(1, p / 0.28), out = 1 - msSmooth((p - 0.3) / 0.7);
                const s = up * (0.7 + 1.7 * msSmooth(q));
                msQuad(L, dot, x, y, s, s, 0, 0, 0, 64, 64, col, 0.85 * out, true);
                msQuad(L, dot, x, y, s * 0.55, s * 0.55, 0, 0, 0, 64, 64, MS_WHITE, 0.9 * out, true);
                for (let k = 0; k < 9; k++) {
                    const a = k / 9 * Math.PI * 2 + p * 0.8, h = up * (0.75 + 0.35 * Math.sin(k * 2.3)) * msSmooth(q);
                    msQuad(L, ray, x + Math.sin(a) * h * 0.5, y - Math.cos(a) * h * 0.5, 34 * G, h, a, 0, 0, 64, 256, col, 0.5 * out, true);
                }
            }
            motes.forEach(m => {
                const q = (p - m.d) / (1 - m.d);
                if (q <= 0) return;
                const al = Math.sin(Math.min(1, q) * Math.PI), s = m.s * G * (1 - 0.4 * q);
                msQuad(L, dot, x + m.x * up * (flash ? 1.5 * q + 0.5 : 1.1), y + m.y * up - q * m.v * up * 0.7, s, s, 0, 0, 0, 64, 64, col, al, true);
            });
            return true;
        }
    });
}
const msFade = (e, keys, ms) => { if (e.wrap.animate) e.wrap.animate(keys, { duration: ms / speed, easing: 'ease-in-out', fill: 'backwards' }); };

// una forma lascia il posto a quella dopo (o a più nemici insieme)
async function msTransform(e) {
    const defs = e.md.next.map(msDef), k = enemies.indexOf(e);
    const news = defs.map((d, i) => msMakeEnemy(d, i, defs.length, defs)).filter(Boolean);
    news.forEach(x => { x.wrap.style.opacity = '0'; x.ms.t0 = MS.bturn; x.ms.wait = MS.bturn; x.ms.bbs = { a: MS.bbs, b: MS.bbs, c: MS.bbs }; x.ms.ubb0 = MS.ubbs; });
    if (targetIdx === k) targetIdx = -1;
    placeTargetMark();
    snd('form');
    msSongs().then(l => { if (l.forms[0]) msMusic(l.forms[0], { fade: 0.9 }); });
    msFormLight(e, e.el, false);
    msFade(e, [{ opacity: 1, filter: 'brightness(1) saturate(1)' }, { opacity: 1, filter: 'brightness(2.1) saturate(0.6)', offset: 0.5 }, { opacity: 0, filter: 'brightness(3) saturate(0.2)' }], MS_FORM_OUT);
    await wait(MS_FORM_OUT - 40);
    e.dead = true;
    e.wrap.classList.add('is-dead');
    e.wrap.style.opacity = '0';
    if (groundCrystals.length) await collectCrystals();
    await Promise.race([Promise.all(news.map(x => x.idle.ready)), waitReal(4000)]);
    removeActor(e);
    enemies.splice(k, 1, ...news);
    if (news.some(x => x.md.boss)) msBanner(news.map(x => msTrName(x.md.n)).join(' · '), true);
    layoutScene();
    news.forEach(x => {
        msFormLight(x, x.el, true);
        x.wrap.style.opacity = '';
        msFade(x, [{ opacity: 0, filter: 'brightness(3) saturate(0.2)' }, { opacity: 0.9, filter: 'brightness(2.4) saturate(0.6)', offset: 0.35 }, { opacity: 1, filter: 'brightness(1) saturate(1)' }], MS_FORM_IN);
    });
    infoIdx = k;
    updateTargetInfo();
    await wait(MS_FORM_IN + 350);
}

// aiutanti chiamati in battaglia: attaccano dal turno dopo
const MS_HELP_SPOTS = [{ x: 0.37, y: 0.63 }, { x: 0.33, y: 0.9 }, { x: 0.43, y: 0.78 }, { x: 0.21, y: 0.93 }, { x: 0.25, y: 0.6 }];
async function msSummon(e, list) {
    const used = enemies.filter(x => !x.dead && x !== e).map(x => x.spot);
    const free = MS_HELP_SPOTS.filter(s => !used.some(u => Math.hypot(u.x - s.x, u.y - s.y) < 0.09));
    const news = list.map(msDef).slice(0, 5).map((d, i) => {
        const x = msMakeEnemy(d, i, 6, [d]);
        if (!x) return null;
        x.spot = Object.assign({}, free[i % free.length] || MS_HELP_SPOTS[i]);
        x.ms.t0 = MS.bturn;
        x.ms.wait = MS.bturn;
        enemies.push(x);
        return x;
    }).filter(Boolean);
    layoutScene();
    snd('summon');
    news.forEach((x, k) => enemyEnter(x, k));
    updateTargetInfo();
    await wait(ENTER_GAP * news.length + Math.max(ENTER_DASH, ENTER_TELEPORT) + 200);
}

// fine del turno: chi resiste al KO torna a 1 PS, chi ha un'altra forma si trasforma. true = è arrivata una forma nuova
async function msPhases() {
    const held = enemies.filter(e => !e.dead && e.ms && e.ko && e.ms.idol > 0 && !(e.synFx && e.synFx.noko));
    held.forEach(e => {
        e.ms.idol -= 1;
        e.ms.life += 1;
        if (e.ms.life2 == null) { e.ms.life2 = MS.bturn - 1; e.ms.ubb2 = MS.ubbs; }
        e.ms.savedAt = MS.bturn;
        e.ko = false;
        e.hp = 1;
        e.wrap.classList.remove('is-ko');
        e.ms.hp0 = msHpPct(e);
        msFormLight(e, e.el, true);
        floatOnEnemy(e, tx(MF.endured), 'is-buff');
    });
    if (held.length) { updateTargetInfo(); await wait(750); }
    const go = enemies.filter(e => !e.dead && e.ms && msNextForms(e) && (e.ko || (e.md.nextAt && msHpPct(e) < e.md.nextAt)));
    for (const e of go) await msTransform(e);
    return go.length > 0;
}

/* ---------- comportamento dei nemici (IA) ---------- */
const msAlive = () => enemies.filter(x => !x.dead && !x.ko);
const msHpPct = e => (e.maxHp ? e.hp / e.maxHp * 100 : 100);

// condizioni dei dati veri del gioco
function msCond(e, c, k) {
    const n = c[1];
    switch (c[0]) {
        case 'skill_use': return e.ms.skTurn;
        case 'skill_unuse': return !e.ms.skTurn;
        case 'actbetween': return e.ms.acts - (e.ms.last[k] == null ? 0 : e.ms.last[k]) >= n;
        case 'act': return e.ms.actTurn + 1 === n;
        case 'limited_act': return (e.ms.uses[k] || 0) < n;
        case 'party_members': return msAlive().length <= n;
        case 'hp_pr_under': return msHpPct(e) < n;
        case 'hp_pr_over': return msHpPct(e) > n;
        default: return false;
    }
}
function msChooseReal(e) {
    const ai = e.md.ai || [];
    for (let k = 0; k < ai.length; k++) {
        const x = ai[k];
        if ((x.c || []).some(c => !msCond(e, c, k))) continue;
        if (Math.random() * 100 >= (x.p == null ? 100 : x.p)) continue;
        return { a: x.a, s: x.s, t: x.t, k };
    }
    return { a: 'atk' };
}

/* ---------- fasi dei boss ----------
   Copioni dei boss (data/story/battle/land-<id>.json, campo "t"):
   sk = abilità, ognuna con "w" (quando: basta un gruppo di condizioni tutte vere); senza "w" si usano a caso.
   Un nemico può avere: next = le forme che arrivano quando la sua vita finisce (o scende sotto nextAt %), idol = quante volte
   resiste al KO con 1 PS (poi si cura con le sue abilità e comincia la "vita" seguente: condizione "life") */
const MS_ONCE = ['hpUnder', 'hpOver', 'life', 'gone', 'anyGone', 'alone', 'first', 'used', 'unused', 'before', 'nuke', 'ubbs', 'no'];
const MS_FORCED_MAX = 3;            // abilità "obbligate" (soglie e turni) al massimo nello stesso turno: le altre al turno dopo
const msPhaseTurn = e => MS.bturn - (e.ms.t0 || 0);      // turno di questa forma (la prima è 1)
const msGone = (e, n) => { const x = enemies.filter(y => y !== e && y.md && y.md.n === n); return x.length > 0 && x.every(y => y.dead || y.ko); };
const msUnitsUp = () => actors.map((a, i) => (a && !a.dead ? i : -1)).filter(i => i >= 0);

function msTrue(e, c, i) {
    const t = msPhaseTurn(e), m = e.ms, n = c[1], now = MS.now;
    switch (c[0]) {
        case 'hpUnder': return msHpPct(e) <= n;
        case 'hpOver': return msHpPct(e) >= n;
        case 'every': return n > 0 && t % n === 0;
        case 'turn': return t === n;
        case 'turnEvery': return t === n || (t > n && c[2] > 0 && (t - n) % c[2] === 0);
        case 'before': return t < n;
        case 'from': return t >= n;
        case 'max': return (m.uses['s' + i] || 0) < n;
        case 'next': return m.at[i - 1] === MS.bturn - 1;
        case 'after': return m.log[n] === MS.bturn - (c[2] == null ? 1 : c[2]);
        case 'used': return m.log[n] != null;
        case 'unused': return m.log[n] == null;
        case 'even': return t % 2 === 0;
        case 'odd': return t % 2 === 1;
        case 'life': return m.life === n;
        case 'from2': return m.life >= 2;
        case 'lt': return m.life2 != null && MS.bturn - m.life2 === n;          // turni dalla prima volta che ha resistito al KO
        case 'ltf': return m.life2 != null && MS.bturn - m.life2 >= n;
        case 'lubb': return m.life2 != null && MS.ubbs - m.ubb2 >= n;           // UBB usate da allora
        case 'since': return m.under[n] != null && MS.bturn - m.under[n] === c[2];
        case 'sinceEvery': return m.under[n] != null && (MS.bturn - m.under[n]) % c[2] === 0;
        case 'gone': return msGone(e, n);
        case 'anyGone': return c.slice(1).some(x => msGone(e, x));
        case 'goneEvery': return msGone(e, n) && (m.goneAt == null ? (m.goneAt = MS.bturn, false) : (MS.bturn - m.goneAt) % c[2] === 0);
        case 'alone': return enemies.every(x => x === e || x.dead || x.ko);
        case 'bb': return now.bb >= n;
        case 'bb0': return now.bb > 0 && msUnitsUp().every(j => now.who.has(j));      // tutta la squadra ha usato una BB
        case 'bbsum': return MS.bbs - (m.bbs[c[2] || 'a'] || 0) >= n;                 // BB usate in tutto, da quando l'ha fatto l'ultima volta
        case 'ubb': return now.ubb >= (n || 1);
        case 'ubbs': return MS.ubbs - (m.ubb0 || 0) >= n;
        case 'guard': { const u = msUnitsUp(); return u.length > 0 && u.every(j => actors[j].guarding); }
        case 'guard0': return msUnitsUp().some(j => actors[j].guarding);
        case 'hit': case 'hit0': return m.got > 0;
        case 'dealt': return m.got >= e.maxHp * n / 100;
        case 'el': return (m.gotEl[n] || 0) >= e.maxHp * (c[2] || 3) / 100;
        case 'ail': return !!e.ails[n];
        case 'markAil': { const a = actors[m.mark]; return !a || a.dead || !!a.ails[n]; }      // l'unità presa di mira ha lo stato alterato
        case 'ifStatus': return actors.some(a => a && !a.dead && a.ails && a.ails[n]);
        case 'died': return now.died > 0;
        case 'first': return m.hits > 0;
        case 'els': return m.els.length >= n;
        case 'hasel': return m.els.includes(n);
        case 'noel': return !m.els.includes(n);
        case 'sealhit': return m.sealHit.size > 0;
        case 'unitDown': return actors.some(a => a && !a.dead && a.debuffs.some(d => d.stat === n));
        case 'nuke': return m.hp0 > n && msHpPct(e) < c[2];
        case 'order': return !!m.order && m.order.t < MS.bturn && !!actors[m.order.j] && !actors[m.order.j].dead && !now.who.has(m.order.j);      // l'unità marchiata non ha usato la BB
        case 'no': return !msTrue(e, n, i);
        case 'phase': return true;
        default: return false;
    }
}
const msAll = (e, g, i) => g.every(c => msTrue(e, c, i));
// quale gruppo di condizioni è vero adesso (-1 = nessuno). "Sotto il 50%" e simili valgono una volta sola
function msWhen(e, s, i) {
    return (s.w || []).findIndex((g, k) => {
        const once = g.every(c => MS_ONCE.includes(c[0]));
        return !(once && e.ms.done[i + ':' + k]) && msAll(e, g, i);
    });
}
function msChooseOurs(e) {
    const sks = e.md.sk || [], m = e.ms;
    if (m.forced < (e.md.maxf || MS_FORCED_MAX)) {
        for (let i = 0; i < sks.length; i++) {
            const s = sks[i];
            if (!s.w || m.usedTurn['s' + i] === MS.bturn) continue;
            const g = msWhen(e, s, i);
            if (g < 0) continue;
            m.done[i + ':' + g] = 1;
            s.w[g].forEach(c => { if (c[0] === 'bbsum') m.bbs[c[2] || 'a'] = MS.bbs; });
            m.forced += 1;
            return { a: 'sk', s: i, k: 's' + i, f: 1 };
        }
    }
    if (m.stop || (e.md.calm && !m.hits)) return { a: 'end' };       // calm = non attacca finché non viene colpito
    if (m.actTurn >= m.n) return { a: 'end' };
    // abilità senza condizioni: a caso tra quelle possibili adesso ("f" = quando si possono usare), mai la stessa due volte nel turno
    const free = sks.map((s, i) => i).filter(i => !sks[i].w && !(sks[i].f && !msAll(e, sks[i].f, i)) && m.usedTurn['s' + i] !== MS.bturn);
    if (free.length && Math.random() < (e.md.sp || (m.skTurn ? 0.3 : 0.5))) {
        const i = free[Math.floor(Math.random() * free.length)];
        return { a: 'sk', s: i, k: 's' + i };
    }
    return { a: 'atk' };
}

// bersaglio secondo il comportamento del nemico (Provocazione e Furtività contano sempre)
function msPickUnit(e, cond) {
    const alive = actors.map((a, i) => (a && !a.dead ? i : -1)).filter(i => i >= 0);
    if (!alive.length) return -1;
    const taunt = alive.filter(j => fxAny(activeFx(j), 'taunt'));
    if (taunt.length) return taunt[Math.floor(Math.random() * taunt.length)];
    const seen = alive.filter(j => !fxAny(activeFx(j), 'stealth'));
    const list = seen.length ? seen : alive;
    const rand = arr => arr[Math.floor(Math.random() * arr.length)];
    const by = (f, max) => list.slice().sort((x, y) => (max ? f(y) - f(x) : f(x) - f(y)))[0];
    const fin = j => unitFinal(j, activeFx(j)).final;
    switch (cond) {
        case 'hp_max': return by(j => actors[j].hp, true);
        case 'hp_min': return by(j => actors[j].hp, false);
        case 'atk_max': return by(j => fin(j).atk, true);
        case 'atk_min': return by(j => fin(j).atk, false);
        case 'def_min': return by(j => fin(j).def, false);
        case 'weakness': {
            const w = list.filter(j => (ELEMENT_STRONG[e.el] || []).includes(elementKey(actors[j].u)));
            return w.length ? rand(w) : rand(list);
        }
        case 'bb_100pr': {
            const w = list.filter(j => readyKind(actors[j]));
            return w.length ? rand(w) : rand(list);
        }
        case 'hp_50pr_under': {
            const w = list.filter(j => actors[j].hp < actors[j].maxHp / 2);
            return w.length ? rand(w) : rand(list);
        }
        case 'hp_50pr_over': {
            const w = list.filter(j => actors[j].hp >= actors[j].maxHp / 2);
            return w.length ? rand(w) : rand(list);
        }
        default: return sphTarget(list);
    }
}

/* ---------- forza dei nemici ---------- */
// aumenti dei nemici: ognuno con i suoi turni; la stessa abilità si rinnova, abilità diverse si sommano
const msBuf = (e, k) => ((e.ms && e.ms.bufs) || []).reduce((s, b) => s + (b[k] || 0), 0);
function msAddBuf(x, name, b) {
    x.ms.bufs = x.ms.bufs.filter(y => y.name !== name);
    x.ms.bufs.push(Object.assign({}, b, { name, t: (b.t || 3) + 1 }));
}
function msAtkMult(e) {
    let p = msBuf(e, 'atk');
    const pas = (e.md && e.md.pas) || {};
    if (pas.ab && msHpPct(e) < pas.ab[0]) p += pas.ab[1];
    if (pas.ft && MS.bturn <= pas.ft[0]) p += pas.ft[1] || 0;
    if (pas.abx && (pas.abx[0] === 'any' ? enemyHasAil(e) : e.ails[pas.abx[0]])) p += pas.abx[1];      // si arrabbia se ha uno stato alterato
    return Math.max(0.1, 1 + p / 100);
}
function msDefUp(e) {
    let p = msBuf(e, 'def');
    const pas = (e.md && e.md.pas) || {};
    if (pas.ft && MS.bturn <= pas.ft[0]) p += pas.ft[2] || 0;
    if (pas.ab && pas.ab[2] && msHpPct(e) < pas.ab[0]) p += pas.ab[2];
    return p;
}
// quanto danno passa ora (0-100): riduzioni di tutti gli elementi, solo di alcuni (e), di tutti tranne alcuni (x)
function msCut(e, el) {
    let keep = 1;
    (e.ms.mits || []).forEach(m => {
        if (m.e && !m.e.includes(el)) return;
        if (m.x && m.x.includes(el)) return;
        keep *= Math.max(0, 1 - Math.min(100, m.n) / 100);
    });
    return keep;
}
// danni che i nemici prendono: riduzioni, resistenze, scudo; i = posto dell'unità che colpisce (per il riflesso)
function msDmgToEnemy(e, dmg, el, i) {
    if (!e.ms) return dmg;
    const m = e.ms;
    dmg *= msCut(e, el);
    const pas = e.md.pas || {};
    if (pas.drc && Math.random() * 100 < pas.drc[0]) dmg *= Math.max(0, 1 - pas.drc[1] / 100);
    if (pas.er && el && pas.er[el]) dmg *= Math.max(0, 1 - pas.er[el] / 100);
    if (m.bar > 0) {
        const took = Math.min(m.bar, dmg);
        m.bar -= took;
        dmg -= took;
        snd(m.bar > 0 ? 'shieldhit' : 'shieldbreak');
    }
    dmg = Math.max(1, Math.round(dmg));
    if (m.soft) dmg = Math.min(dmg, 1 + Math.floor(Math.random() * m.soft));      // corpo molle: ogni colpo fa pochissimo, serve il veleno
    m.hits += 1;
    if (m.seal && m.seal === el && i != null) m.sealHit.add(i);
    m.got += dmg;
    if (el) m.gotEl[el] = (m.gotEl[el] || 0) + dmg;
    if (m.refl && m.refl.t > 0 && i != null && actors[i] && !actors[i].dead) {
        // riflesso: chi colpisce si fa male da solo (al massimo tre quarti della sua vita in un turno)
        const a = actors[i], left = a.maxHp * 0.75 - (m.back[i] || 0), d = Math.round(Math.min(left, dmg * m.refl.n / 100));
        if (d > 0) { m.back[i] = (m.back[i] || 0) + d; hurtUnit(i, d, { small: tx(MF.refl) }); }
    }
    return dmg;
}
// stati alterati che il nemico non prende
function msResists(e, ail) {
    const r = e && e.md && e.md.res;
    return !!(r && r[ail] && Math.random() * 100 < r[ail]);
}

/* ---------- la squadra vista dai boss: BB usate, abilità leader annullate, danni a ogni turno ---------- */
const msFreshTurn = () => ({ bb: 0, ubb: 0, who: new Set(), ubbWho: new Set(), died: 0 });
function msNoteBurst(i, kind) {
    MS.now.bb += 1;
    MS.now.who.add(i);
    MS.bbs += 1;
    if (kind === 'ubb') { MS.now.ubb += 1; MS.ubbs += 1; MS.now.ubbWho.add(i); }
}
// "annulla le abilità leader": per tutta la squadra o per una sola unità
const msLeaderOff = j => MS.on && (MS.lsOff > 0 || (actors[j] && actors[j].lsOff > 0));
// toglie i potenziamenti (non quelli fissi: abilità leader, extra, sfere)
function msStrip(j) {
    const a = actors[j];
    if (!a || a.dead) return;
    const had = a.buffs.length || a.shield;
    a.buffs = [];
    a.shield = null;
    a.trig = {};
    refreshMaxHp(j);
    updateCardHp(j);
    if (had) { floatOnUnit(j, tx(MF.nobuff), 'is-debuff'); snd('debuff'); }
}
// inizio di un nuovo turno: quello che i boss hanno lasciato sulla squadra
function msTeamTurn() {
    MS.now = msFreshTurn();
    if (MS.lsOff > 0) { MS.lsOff -= 1; if (!MS.lsOff) actors.forEach((a, j) => { if (a && !a.dead) refreshMaxHp(j); }); }
    actors.forEach((a, j) => {
        if (!a) return;
        if (a.lsOff > 0) { a.lsOff -= 1; if (!a.lsOff) refreshMaxHp(j); }
        if (a.slow) { a.slow.t -= 1; if (a.slow.t <= 0) a.slow = null; }
        if (a.leak) {
            if (!a.dead && a.gauge && !synGuard(j, 'drain')) { a.gauge *= 1 - a.leak.v / 100; updateCardGauge(j); floatOnUnit(j, 'BB↓', 'is-debuff'); }
            a.leak.t -= 1;
            if (a.leak.t <= 0) a.leak = null;
        }
        if (a.sting) {
            const s = a.sting;
            s.t -= 1;
            if (s.t <= 0) a.sting = null;
            if (!a.dead) hurtUnit(j, Math.max(1, Math.round(s.d * Math.max(0, 1 - fxSum(activeFx(j), 'dotred') / 100))), { poison: true, small: 'DOT' });
        }
    });
    enemies.forEach(e => { if (e.ms) { e.ms.got = 0; e.ms.gotEl = {}; e.ms.back = {}; e.ms.sealHit = new Set(); e.ms.hp0 = msHpPct(e); } });
}

// uno stato alterato su un'unità (se non è immune)
function msInflict(j, ail, chance) {
    const a = actors[j];
    if (!a || a.dead || Math.random() * 100 >= chance) return;
    if (ail === 'random') ail = FX_AILMENTS[Math.floor(Math.random() * FX_AILMENTS.length)];
    if (!FX_AILMENTS.includes(ail)) return;
    const act = activeFx(j);
    if (ailBlocked(act, ail)) {
        floatOnUnit(j, tx(MT.immune), 'is-buff', ailName(ail) + ' ✕');
        return;
    }
    a.ails[ail] = (ail === 'paralysis' ? 1 : AIL_TURNS) + 1;
    floatOnUnit(j, ailName(ail), 'is-ail');
    snd(ail);
    refreshMaxHp(j);
    updateCardGauge(j);
}

/* ---------- un'azione di un nemico ---------- */
// colpo su un'unità: si usa enemyHit (schivata, elementi, critici, riduzioni, scudo, contrattacco...)
function msHitUnit(e, j, k, hits, sk, touched) {
    if (e.dead || e.ko) return j;
    const a = actors[j];
    if (!a || a.dead) return j;
    if (sk && sk.wipe0 && !touched.has(j)) msStrip(j);
    e.cur = { sk, k, hits, base: touched.base || (touched.base = new Map()) };
    const before = a.hp;
    const nj = enemyHit(e, j, hits);
    e.cur = null;
    const b = actors[nj];
    if (!b || b.dead) return nj;
    const pas = e.md.pas || {};
    if (sk && sk.drain) {
        const got = synHeal(e, Math.round(Math.max(0, before - b.hp) * (sk.drain[0] + Math.random() * Math.max(0, sk.drain[1] - sk.drain[0])) / 100));
        if (got > 0) { e.hp = Math.min(e.maxHp, e.hp + got); floatOnEnemy(e, '+' + fmt(got), 'is-heal'); }
    }
    if (pas.dr && Math.random() * 100 < pas.dr[0]) {
        const took = Math.max(0, before - b.hp);
        const heal = synHeal(e, Math.round(took * (pas.dr[1] + Math.random() * Math.max(0, pas.dr[2] - pas.dr[1])) / 100));
        if (heal > 0) { e.hp = Math.min(e.maxHp, e.hp + heal); floatOnEnemy(e, '+' + fmt(heal), 'is-heal'); }
    }
    if (!touched.has(nj)) {
        touched.add(nj);
        if (sk) msTouch(e, nj, sk);
        else {
            Object.keys(pas.ail || {}).forEach(x => msInflict(nj, x, pas.ail[x]));
            if (pas.wp && Math.random() * 100 < pas.wp) msStrip(nj);
        }
    }
    renderEffectsSoon();
    return nj;
}

// attacco normale o abilità che fa danni
async function msStrike(e, sk, tcond) {
    if (e.dead || e.ko || e.busy) return;
    let ti = sk && !tcond ? msAim(e, sk) : msPickUnit(e, tcond);
    if (ti < 0) return;
    const down = sk && sk.flip ? actors.map((a, j) => (a && a.dead ? j : -1)).filter(j => j >= 0) : null;      // chi era già a terra (Great Life Conversion)
    e.busy = true;
    const mode = sk ? (sk.t || 'all') : 'one';
    const atk = await Promise.race([ensureAtk(e), waitReal(3000).then(() => null)]);
    const scene = $('teamScene');
    const W = scene.clientWidth, H = scene.clientHeight;
    const move = mode === 'one' ? unitMoveType(e.u) : 3;
    const spot = attackSpot(e, ti, actors[ti], -1);
    const away = `translate(${((spot.x - e.spot.x) * W).toFixed(1)}px, ${((spot.y - e.spot.y) * H).toFixed(1)}px)`;
    const still = 'translate(0px, 0px)';
    e.wrap.classList.add('is-busy');
    layoutScene();
    if (sk) {
        if (sk.n) { msBanner(msSkillName(sk)); snd('cast'); }
        e.wrap.classList.add('is-casting');
        await wait(350);
    }
    await goToSpot(e, move, still, away);
    let dur = UNKNOWN_ATK_TIME / speed;
    if (atk && !e.removed) {
        e.wrap.classList.add('is-attacking');
        dur = await playMedia(atk);
        // i boss hanno mosse corte (meno di un secondo): finita la mossa tornano alla posa ferma, che si muove
        if (e.u.monster) battleTimeout(() => e.wrap.classList.remove('is-attacking'), dur * 1000);
    }
    const hits = sk ? Math.max(1, sk.h || 1) : (e.u.monster ? 1 + Math.floor(Math.random() * 2) : burstInfo(e.u, 'atk').hits);
    const touched = new Set();
    const run = startFx((sk && fxMove(e.u, 'bb', e.el)) || fxMove(e.u, 'atk', e.el), { who: e, foe: true, target: () => actors[ti], all: mode !== 'one', segs: [{ hits }] });
    for (let k = 0; k < hits; k++) {
        const f = hits === 1 ? HIT_START : HIT_START + (HIT_END - HIT_START) * k / (hits - 1);
        const at = run && k < run.hitFrames.length ? fn => later(fn, run.left(run.hitFrames[k])) : fn => battleTimeout(fn, f * dur * 1000);
        at(() => {
            if (e.dead || e.ko) return;
            if (mode === 'all') {
                const only = sk && sk.byel ? [...e.ms.sealHit] : sk && sk.pos;
                actors.forEach((a, j) => { if (a && !a.dead && (!only || only.includes(j)) && !(down && fxAny(activeFx(j), 'stealth'))) msHitUnit(e, j, k, hits, sk, touched); });
            } else if (mode === 'rnd') {
                const j = msPickUnit(e, '');
                if (j >= 0) msHitUnit(e, j, k, hits, sk, touched);
            } else {
                ti = msHitUnit(e, ti, k, hits, sk, touched);
            }
        });
    }
    await waitReal(dur * 1000);
    if (run && run.hitFrames.length) await wait(run.left(Math.max(...run.hitFrames) + 8));
    e.wrap.classList.remove('is-attacking', 'is-casting');
    if (down) down.forEach(j => msReviveOne(j, sk.rev));
    endAtkHold(e);
    if (atk && atk.video) atk.el.pause();
    if (move === 1) await animateTo(e.wrap, { transform: away }, { transform: still }, MOVE_BACK, 'ease-in-out');
    else if (move === 2) {
        await animateTo(e.wrap, { opacity: 1 }, { opacity: 0 }, TELEPORT_FADE);
        e.wrap.style.transform = still;
        await animateTo(e.wrap, { opacity: 0 }, { opacity: 1 }, TELEPORT_FADE);
    }
    e.busy = false;
    e.wrap.classList.remove('is-busy');
    layoutScene();
}

// abilità: danni e/o effetti (cure, potenziamenti, scudo, riduzione dei danni...)
async function msSkill(e, sk, ch) {
    const deals = sk.h || sk.fix || sk.hpd || sk.kill || sk.hp1;
    const name = msSkillName(sk);
    if (!deals) {
        if (name) { msBanner(name, !!sk.idle && !sk.noidle); if (!sk.sum) snd('cast'); }
        if (name || sk.sum) e.wrap.classList.add('is-casting');
        await wait(!name && !sk.sum ? 60 : sk.idle ? 900 : 700);
        e.wrap.classList.remove('is-casting');
    } else await msStrike(e, sk, ch && ch.t);
    if (e.dead || (e.ko && !sk.self && !sk.end)) return;
    if (actors.every(x => !x || x.dead) && !sk.rev) return;          // squadra a terra: niente altro
    const allies = msAlive(), m = e.ms;
    const team = sk.all || e.md.ai ? allies : [e];
    const range = v => (Array.isArray(v) ? v[0] + Math.random() * Math.max(0, v[1] - v[0]) : v);
    const healBy = (x, v) => { const n = synHeal(x, Math.round(v)); x.hp = Math.min(x.maxHp, x.hp + n); floatOnEnemy(x, '+' + fmt(n), 'is-heal'); };
    if (sk.heal || sk.healp || sk.regen || sk.cure) snd('cure');
    if (sk.buf || sk.xh || sk.ignb || sk.mit || sk.refl || sk.idol || sk.els || sk.soft) snd('buff');
    if (sk.bar || sk.tier) snd('shield');
    if (sk.swipe) { m.bufs = []; m.mits = []; m.regen = null; m.refl = null; m.bar = 0; m.els = []; m.ign = 0; floatOnEnemy(e, tx(MF.nobuff), 'is-debuff'); }
    if (sk.noidol) m.idol = 0;
    if (sk.mhp) { e.maxHp = sk.mhp; healBy(e, sk.mhp); }
    if (sk.healp) healBy(e, Math.max(0, e.maxHp * sk.healp / 100 - (e.hp > 1 ? 0 : e.hp)));
    if (sk.heal) (sk.to ? allies.filter(x => x.md.n === sk.to) : team).forEach(x => healBy(x, range(sk.heal)));
    if (sk.regen) {
        const v = Math.round(range(sk.regen));
        team.forEach(x => { x.ms.regen = { v, t: sk.regen[2] || 3 }; floatOnEnemy(x, 'HP↑', 'is-buff'); });
    }
    if (sk.buf) team.forEach(x => {
        msAddBuf(x, sk.n, sk.buf);
        const up = ['atk', 'def', 'crit'].filter(s => sk.buf[s]).map(s => (s === 'crit' ? 'CRT' : s.toUpperCase()) + (sk.buf[s] > 0 ? '↑' : '↓')).join(' ');
        if (up) floatOnEnemy(x, up, 'is-buff');
    });
    if (sk.xh) team.forEach(x => { msAddBuf(x, sk.n + '+', { xh: sk.xh[0], t: sk.xh[1] }); floatOnEnemy(x, 'HIT↑', 'is-buff'); });
    if (sk.ignb) team.forEach(x => { msAddBuf(x, sk.n + '!', { ign: 1, t: sk.ignb }); floatOnEnemy(x, 'DEF ✕', 'is-buff'); });
    if (sk.mit) (Array.isArray(sk.mit[0]) ? sk.mit : [sk.mit]).forEach(([n, t, only, but]) => team.forEach(x => {
        const key = (only || []).join() + '/' + (but || []).join();
        x.ms.mits = x.ms.mits.filter(y => y.key !== key);
        x.ms.mits.push({ key, n, t: t + 1, e: only || null, x: but || null });
        floatOnEnemy(x, n >= 100 && !only && !but ? tx(MF.invul) : 'DMG↓', 'is-buff');
    }));
    if (sk.refl) { m.refl = { n: sk.refl[0], t: sk.refl[1] + 1 }; floatOnEnemy(e, tx(MF.refl), 'is-buff'); }
    if (sk.bar) { m.bar = sk.bar; floatOnEnemy(e, tx(MF.bar), 'is-buff'); }
    if (sk.idol) { m.idol = Math.max(m.idol, sk.idol); floatOnEnemy(e, tx(MF.kores), 'is-buff'); }
    if (sk.cure) team.forEach(x => { x.ails = {}; });
    if (sk.inj) e.ails[sk.inj] = 3;
    if (sk.els) { sk.els.forEach(x => { if (!m.els.includes(x)) m.els.push(x); }); floatOnEnemy(e, tx(MF.els) + ' +' + sk.els.length, 'is-buff'); }
    if (sk.sel && ELEMENTS.includes(sk.sel)) { e.el = sk.sel; updateTargetInfo(); }
    if (sk.ls && sk.t !== 'one') { MS.lsOff = sk.ls + 1; msUnitsUp().forEach(j => { refreshMaxHp(j); floatOnUnit(j, tx(MF.nolead), 'is-debuff'); }); }
    if (!deals) {
        // effetti sulla squadra senza danni: su tutti, su uno o sui posti scritti
        const list = sk.t === 'one' ? [msAim(e, sk)].filter(j => j >= 0) : msSpots(sk) || msUnitsUp();
        list.filter(j => !sk.used || MS.now.who.has(j) || actors[j].guarding).forEach(j => msTouch(e, j, sk));
    }
    if (sk.rev && !sk.flip) msReviveAll(sk.rev);
    if (sk.guts) msUnitsUp().forEach(j => { giveBuff(j, { k: 'ko', v: 100, once: true, times: 1, dur: sk.guts, who: 'all' }, 'ms', j); floatOnUnit(j, tx(MF.kores), 'is-buff'); });
    if (sk.fill && sk.t !== 'one') msUnitsUp().forEach(j => { fillGauge(j, 999); floatOnUnit(j, 'BB MAX', 'is-buff'); });
    if (sk.od) { addOd(num(sk.od)); updateOd(); }
    if (sk.seal) { m.seal = sk.seal; m.sealHit = new Set(); }
    if (sk.tier) { m.tier = sk.tier; msBarrierUp(e); }
    if (sk.low) e.hp = 1;
    if (sk.soft) { m.soft = sk.soft; floatOnEnemy(e, 'DMG↓', 'is-buff'); }
    if (sk.sum) await msSummon(e, sk.sum);
    if (sk.end) { e.ms.idol = 0; e.md = Object.assign({}, e.md, { next: null }); defeatEnemy(e); enemies.forEach(x => { if (!x.dead && !x.ko) { x.ms.idol = 0; defeatEnemy(x); } }); }
    if (sk.self) { e.ms.idol = 0; defeatEnemy(e); }
    updateTargetInfo();
    renderEffectsSoon();
}

// nome dell'abilità: le frasi che avvisano di quello che sta per succedere sono nella lingua del sito (battle/lines.json)
function msSkillName(sk) {
    if (!sk.n && sk.sum) return sk.sum.map(k => msTrName(MS.data.e[k].n)).join(' · ');
    const t = MS.lines && MS.lines[sk.n], k = ['it', 'es', 'fr', 'zh-CN', 'ja'].indexOf(lang());
    return (t && k >= 0 && t[k]) || msTrName(sk.n) || sk.n;
}
// a chi mira un'abilità su una sola unità
function msAim(e, sk) {
    const up = msUnitsUp(), one = list => (list.length ? list[Math.floor(Math.random() * list.length)] : -1), m = e.ms;
    if (sk.marked && m.mark != null && up.includes(m.mark)) return m.mark;
    if (sk.pos) return one(sk.pos.filter(j => up.includes(j)));
    if (sk.ubbt) { const j = one(up.filter(k => MS.now.ubbWho.has(k))); if (j >= 0) return j; }
    if (sk.tc === 'down') { const j = one(up.filter(k => actors[k].debuffs.length)); if (j >= 0) return j; }
    if (sk.tc === 'curse') { const j = one(up.filter(k => actors[k].ails.curse)); if (j >= 0) return j; }
    return msPickUnit(e, sk.tc || '');
}
// posti della squadra colpiti da un'abilità ("la fila in alto", "in basso a destra"...)
const msSpots = sk => (sk.pos ? sk.pos.filter(j => actors[j] && !actors[j].dead) : null);
// scudo che protegge da tutto e cade solo se attacca il numero giusto di unità (le altre in difesa)
function msBarrierUp(e) {
    e.ms.mits = e.ms.mits.filter(y => y.key !== 'tier');
    e.ms.mits.push({ key: 'tier', n: 100, t: 999, e: null, x: null });
}
function msBarrierTest(e) {
    if (!e.md.barrier || !e.ms.tier) return;
    const n = msUnitsUp().filter(j => acted.has(j) && !actors[j].guarding).length;
    if (n !== e.ms.tier) return;
    e.ms.mits = e.ms.mits.filter(y => y.key !== 'tier');
    floatOnEnemy(e, tx(MF.nobar), 'is-debuff');
    snd('shieldbreak');
}

// effetti che un'abilità lascia su un'unità (una volta sola per abilità)
function msTouch(e, j, sk) {
    const b = actors[j];
    if (!b || b.dead) return;
    if (sk.wipe && !sk.wipe0 && Math.random() * 100 < sk.wipe) msStrip(j);
    Object.keys(sk.ail || {}).forEach(x => msInflict(j, x, sk.ail[x]));
    (sk.down ? (Array.isArray(sk.down[0]) ? sk.down : [sk.down]) : []).forEach(([stat, v, turns, p]) => {
        if (p && Math.random() * 100 >= p) return;
        if (activeFx(j).some(({ f }) => f.k === 'nodebuff' && (!f.stats || !f.stats.length || f.stats.includes(stat)))) { floatOnUnit(j, tx(MT.immune), 'is-buff', stat.toUpperCase() + '↓ ✕'); return; }
        b.debuffs = b.debuffs.filter(d => d.stat !== stat);
        b.debuffs.push({ stat, v: Math.min(90, v), turns: turns + 1 });
        floatOnUnit(j, stat.toUpperCase() + '↓', 'is-debuff');
        snd('debuff');
    });
    if ((sk.bbd || sk.bcd) && b.gauge && !synGuard(j, 'drain') && !(sk.bbp && Math.random() * 100 >= sk.bbp)) {
        b.gauge = Math.max(0, sk.bcd ? b.gauge - sk.bcd : b.gauge * (1 - sk.bbd / 100));
        if (b.ubbMode && b.gauge < gaugeMax(b)) b.ubbMode = false;
        updateCardGauge(j);
        updateOd();
        floatOnUnit(j, 'BB↓', 'is-debuff');
    }
    if (sk.dot && Math.random() * 100 < (sk.dot[2] || 100)) { b.sting = { d: Math.max(1, e.md.atk * sk.dot[0] / 100), t: sk.dot[1] }; floatOnUnit(j, 'DOT', 'is-ail'); }
    if (sk.slow) { b.slow = { v: sk.slow[0], t: sk.slow[1] + 1 }; floatOnUnit(j, 'BC↓', 'is-debuff'); }
    if (sk.leak) { b.leak = { v: sk.leak[0], t: sk.leak[1] }; floatOnUnit(j, 'BB↓', 'is-debuff'); }
    if (sk.ls && sk.t === 'one') { b.lsOff = sk.ls + 1; refreshMaxHp(j); floatOnUnit(j, tx(MF.nolead), 'is-debuff'); }
    if (sk.fill && sk.t === 'one') { fillGauge(j, 999); floatOnUnit(j, 'BB MAX', 'is-buff'); }
    if (sk.flipbb && gaugeMax(b)) {                      // barra piena: la svuota; se no la riempie
        const full = b.gauge >= gaugeMax(b);
        if (!full) { fillGauge(j, 999); floatOnUnit(j, 'BB MAX', 'is-buff'); }
        else if (!synGuard(j, 'drain')) { b.gauge = 0; b.ubbMode = false; updateCardGauge(j); updateOd(); floatOnUnit(j, 'BB↓', 'is-debuff'); }
    }
    if (sk.mark) e.ms.mark = j;
    if (sk.order) e.ms.order = { j, t: MS.bturn };
    if (sk.mark || sk.order) floatOnUnit(j, tx(MF.mark), 'is-ail');
    updateBadges();
}

// tutta la squadra torna in piedi (abilità di alcuni boss: "rianima tutti i nemici")
function msReviveAll(pct) {
    if (MS.over) return;
    actors.forEach((x, j) => msReviveOne(j, pct));
}
function msReviveOne(j, pct) {
    const x = actors[j];
        if (!x || !x.dead || MS.over) return;
        fxInit(x);
        x.dead = false;
        x.maxHp = Math.max(1, unitFinal(j).final.hp);
        x.hp = Math.max(1, Math.round(x.maxHp * pct / 100));
        x.wrap.classList.remove('is-dead');
        updateCardHp(j);
        updateCardGauge(j);
        setCardState(j);
        floatOnUnit(j, tx(MF.revived), 'is-heal');
        snd('revive');
}

// nome dell'abilità del nemico (striscia rossa in alto, come le BB delle unità)
function msBanner(text, warn) {
    const box = $('bbBanner');
    box.classList.add('is-enemy');
    box.classList.toggle('is-warn', !!warn);
    showBanner(text);
    clearTimeout(msBanner.timer);
    msBanner.timer = setTimeout(() => box.classList.remove('is-enemy', 'is-warn'), 1800);
}

// il turno di un nemico: da 1 a più azioni (come nel gioco); le abilità legate a turni e soglie di vita si aggiungono
async function msEnemyActs(e) {
    if (e.dead || e.ko) return;
    const m = e.ms;
    if (m.wait === MS.bturn) return;                    // appena arrivato in campo: attacca dal turno dopo
    msBarrierTest(e);
    if (m.order && m.order.t < MS.bturn - 1) m.order = null;
    (e.md.sk || []).forEach(s => (s.w || []).forEach(g => g.forEach(c => { if (/^since/.test(c[0]) && m.under[c[1]] == null && msHpPct(e) <= c[1]) m.under[c[1]] = MS.bturn; })));
    if (e.ails.paralysis) { floatOnEnemy(e, ailName('paralysis'), 'is-ail'); return; }
    const act = e.md.act || [1, 1];
    const lo = act[0] || 1, hi = Math.max(lo, act[1] || lo);
    const n = lo + Math.floor(Math.random() * (hi - lo + 1));
    Object.assign(m, { skTurn: false, actTurn: 0, forced: 0, stop: false, n });
    for (let k = 0; e.md.w ? k < 12 : k < n; k++) {
        if (e.dead || e.ko || MS.over || actors.every(x => !x || x.dead)) break;
        await battleGo();
        const ch = e.md.w ? msChooseOurs(e) : msChooseReal(e);
        if (ch.a === 'end') break;
        const sk = ch.a === 'sk' ? (e.md.sk || [])[ch.s] : null;
        if (ch.a === 'wait') { /* aspetta */ }
        else if (sk) {
            m.skTurn = true;
            m.at[ch.s] = MS.bturn;
            m.log[sk.n] = MS.bturn;
            if (ch.k != null) m.usedTurn[ch.k] = MS.bturn;
            if (sk.idle && !sk.go) m.stop = true;       // "si prepara...": in questo turno non fa altro
            await msSkill(e, sk, ch);
        } else {
            await msStrike(e, null, ch.t);
        }
        if (!ch.f) m.actTurn += 1;
        m.acts += 1;
        if (ch.k != null) {
            m.last[ch.k] = m.acts;
            m.uses[ch.k] = (m.uses[ch.k] || 0) + 1;
        }
        await wait(120);
    }
}

// inizio del turno dei nemici: cure a ogni turno (passive e abilità)
function msEnemyTurnStart() {
    msAlive().forEach(e => {
        const pas = e.md.pas || {};
        let heal = 0;
        if (pas.th) heal += pas.th[0] + Math.random() * Math.max(0, pas.th[1] - pas.th[0]);
        if (e.ms.regen && e.ms.regen.t > 0) heal += e.ms.regen.v * (pas.sickHeal && e.ails.sick ? 0.01 : 1);
        heal = synHeal(e, Math.round(heal));
        if (heal > 0 && e.hp < e.maxHp) {
            e.hp = Math.min(e.maxHp, e.hp + heal);
            floatOnEnemy(e, '+' + fmt(heal), 'is-heal');
        }
    });
    updateTargetInfo();
}
// fine del turno: gli effetti dei nemici durano un turno in meno
function msEnemyTick() {
    enemies.forEach(e => {
        if (!e.ms) return;
        ['regen', 'refl'].forEach(k => {
            const x = e.ms[k];
            if (x) { x.t -= 1; if (x.t <= 0) e.ms[k] = null; }
        });
        ['bufs', 'mits'].forEach(k => { e.ms[k].forEach(x => { x.t -= 1; }); e.ms[k] = e.ms[k].filter(x => x.t > 0); });
    });
}

async function msEnemyTurn() {
    msEnemyTurnStart();
    const list = msAlive();
    const runs = list.map((e, k) => wait(k * ENEMY_TURN_GAP).then(() => msEnemyActs(e)));
    await Promise.all(runs);
    msEnemyTick();
}

/* ---------- cose che escono dai nemici e dagli scrigni ----------
   Come nel gioco: zel, karma e oggetti saltano fuori dai nemici MENTRE vengono colpiti (il resto quando sono sconfitti),
   restano a terra in mezzo ai cristalli e, finito il turno della squadra, zel e karma volano ai contatori in alto.
   Disegni e animazioni originali in img/Battle img/Drop (60 scatti al secondo, i tempi sono quelli dei file del gioco) */
const MS_DROP_DIR = MS_IMG + 'Drop/', MS_GET_DIR = MS_IMG + 'Unit Get/';
const msPics = new Map();
function msPic(src) {
    let img = msPics.get(src);
    if (!img) { img = new Image(); img.src = src; msPics.set(src, img); }
    return img;
}
// fr = [disegno, scatti] uno dopo l'altro; sc = grandezza sul campo
const MS_COINS = {
    z: { src: MS_DROP_DIR + 'drop_zel.png', fr: [[0, 10], [1, 10], [2, 10]], sc: 0.95 },
    k: { src: MS_DROP_DIR + 'drop_karma.png', fr: [[0, 50], [1, 10], [2, 10], [1, 10]], sc: 0.95 }
};
const MS_ITEM_SIZE = 58;                  // oggetti: grandezza in pixel del gioco
const MS_COINS_MAX = 4, MS_COINS_BOSS = 10;       // quante monete al massimo lascia un nemico (o un boss)
const MS_FLY = 620;                       // millisecondi: zel e karma volano ai contatori
const msRand = (a, b) => a + Math.random() * (b - a);
const msMix = (a, b, p) => a + (b - a) * p;
const msSmooth = p => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
function msCell(fr, ms) {
    let t = (Math.max(0, ms) * 60 / 1000) % fr.reduce((s, x) => s + x[1], 0);
    for (const [n, k] of fr) { if (t < k) return n; t -= k; }
    return fr[0][0];
}
// un disegno intero o un pezzo, centrato in (x, y), con grandezza e rotazione
function msQuad(L, img, x, y, w, h, rot, sx, sy, sw, sh, col, al, add) {
    const co = Math.cos(rot || 0), si = Math.sin(rot || 0), kx = w / sw, ky = h / sh;
    L.quad(img, co * kx, si * kx, -si * ky, co * ky, x - co * w / 2 + si * h / 2, y - si * w / 2 - co * h / 2, sx, sy, sw, sh, col[0], col[1], col[2], al, !!add);
}
const MS_WHITE = [1, 1, 1];
const msItemOf = idx => (MS.data && MS.data.it[idx]) || ['?', ''];
// nome dell'oggetto nella lingua del sito (data/story/battle/items.json: italiano, spagnolo, francese, cinese, giapponese)
const msItemName = idx => {
    const it = msItemOf(idx), n = it[0], t = MS.itemTr && MS.itemTr[n], k = ['it', 'es', 'fr', 'zh-CN', 'ja'].indexOf(lang());
    const ev = it[2] && msTr().i;                    // eventi: nome dell'oggetto dal suo numero
    return (ev && ev[it[2]]) || (t && k >= 0 && t[k]) || msTrName(n);
};

// scritta che sale dal campo (nome di un oggetto)
let msNames = [];
function msFloatAt(x, y, text, cls) {
    // nomi vicini nello stesso momento: uno sopra l'altro, non uno sull'altro
    const now = gameNow(), step = $('teamScene').clientWidth / 640 * 21;
    msNames = msNames.filter(n => now - n.t < 1200);
    while (msNames.some(n => Math.abs(n.x - x) < step * 6 && Math.abs(n.y - y) < step * 0.95)) y -= step;
    msNames.push({ x, y, t: now });
    const d = document.createElement('div');
    d.className = 'dmg notranslate ' + (cls || '');
    d.textContent = text;
    d.style.left = `${x.toFixed(1)}px`;
    d.style.top = `${y.toFixed(1)}px`;
    $('sceneFx').appendChild(d);
    d.addEventListener('animationend', () => d.remove(), { once: true });
    setTimeout(() => d.remove(), 2600);
}

// il contatore in alto che riceve zel, karma o unità: dove sta rispetto al campo
function msCounterSpot(cls) {
    const stage = battleStage(), ic = document.querySelector(`#msHead .ms-ic.${cls}`);
    if (!stage || !ic) return { x: stage ? stage.W * 0.1 : 0, y: -20 };
    const r = ic.getBoundingClientRect(), s = $('teamScene').getBoundingClientRect();
    return { x: r.left + r.width / 2 - s.left, y: Math.min(-r.height * 0.6, r.top + r.height / 2 - s.top) };
}
function msCounterPop(sel) {
    const el = document.querySelector(sel), now = performance.now();
    if (!el || !el.animate || now - (+el.dataset.pop || 0) < 110) return;
    el.dataset.pop = now;
    el.animate([{ transform: 'scale(1.16)', filter: 'brightness(1.7)' }, { transform: 'none', filter: 'none' }], { duration: 230 / speed, easing: 'ease-out' });
}

// scrigni, monete e oggetti si disegnano sempre SOPRA ai cristalli a terra, così si vedono
let msGround = [], msGroundId = 0;
function msRaise() {
    const stage = battleStage(), my = ++msGroundId;
    if (stage) stage.add({
        l: 'front', draw(L, now, dt) {
            if (my !== msGroundId) return false;         // ce n'è uno più nuovo, disegnato dopo
            let still = true;
            const list = msGround;
            msGround = [];
            const left = list.filter(d => { const r = d(L, now, dt); if (r !== 'still' && r !== false) still = false; return r !== false; });
            msGround = left.concat(msGround);
            return msGround.length ? (still ? 'still' : true) : false;
        }
    });
}
function msPut(draw) { msGround.push(draw); msRaise(); }

/* una moneta, una sfera di karma o un oggetto: salta da "from", cade in "land" e resta lì.
   kind: z = zel, k = karma, i = oggetto; v = quanto vale (o quale oggetto) */
function msPiece(kind, v, from, land, o) {
    o = o || {};
    const c = { kind, v, land, pos: { x: from.x, y: from.y }, fly: null, fade: 0 };
    let given = false;
    const give = () => {
        if (given) return;
        given = true;
        if (kind === 'i') { MS.items[v] = (MS.items[v] || 0) + 1; msCounterPop('#msFoot .ms-bag'); }
        else if (kind === 'k') { MS.karma += v; msCounterPop('#msHead .ms-count.is-k'); }
        else { MS.zel += v; msCounterPop('#msHead .ms-count.is-z'); }
        msHud();
    };
    const stage = battleStage();
    snd(kind === 'i' ? 'item' : kind === 'k' ? 'karma' : 'zel', { late: (o.late || 0) / speed });
    c.give = give;
    c.flyNow = done => { give(); done(); };
    if (!stage) return c;
    const G = stage.W / 640, H = stage.H, item = kind === 'i', spr = MS_COINS[kind];
    const img = msPic(item ? MS_STORY_IMG.item + msItemOf(v)[1] : spr.src);
    const size = (item ? MS_ITEM_SIZE : 32 * spr.sc) * G;
    const t0 = gameNow() + (o.late || 0), dur = 700 * msRand(0.92, 1.12), look = Math.random() * 1000;
    const peak = Math.min(from.y, land.y) - (o.up || msRand(0.06, 0.15) * H), mid = msMix(from.x, land.x, 0.5);
    const turn = item ? (land.x < from.x ? -1 : 1) * Math.PI * 2 : 0;
    // fine del turno: zel e karma volano ai contatori, gli oggetti finiscono nella borsa (Oggetti)
    c.flyNow = done => {
        const p0 = { x: c.pos.x, y: c.pos.y }, start = gameNow() + msRand(0, 260);
        if (item) {
            c.fly = { t0: start, dur: 520, p0, p1: { x: p0.x, y: p0.y - 0.05 * H }, p2: { x: p0.x, y: p0.y - 0.1 * H }, item: true, done: () => { give(); done(); } };
            msFloatAt(p0.x, p0.y - size * 0.5, msItemName(v), 'is-item');
        } else {
            const to = msCounterSpot(kind === 'k' ? 'is-karma' : 'is-zel');
            c.fly = { t0: start, dur: MS_FLY * msRand(0.9, 1.25), p0, p1: { x: p0.x + msRand(-0.12, 0.14) * stage.W, y: p0.y - msRand(0.2, 0.42) * H }, p2: to, done: () => { give(); done(); } };
        }
        stage.wake();
    };
    c.vanish = () => { c.fade = gameNow(); stage.wake(); };
    msPut((L, now) => {
        let x = land.x, y = land.y, sc = 1, al = 1, rot = 0, still = false;
        if (c.fly) {
            const f = c.fly, p = (now - f.t0) / f.dur;
            if (p >= 1) { f.done(); return false; }
            const q = p <= 0 ? 0 : f.item ? 1 - (1 - p) * (1 - p) : 0.35 * p + 0.65 * p * p, r = 1 - q;
            x = r * r * f.p0.x + 2 * r * q * f.p1.x + q * q * f.p2.x;
            y = r * r * f.p0.y + 2 * r * q * f.p1.y + q * q * f.p2.y;
            if (f.item) al = 1 - Math.max(0, q - 0.35) / 0.65;
        } else {
            const p = (now - t0) / dur;
            if (p < 0) return true;
            if (p < 0.32) { const q = msSmooth(p / 0.32); x = msMix(from.x, mid, q); y = msMix(from.y, peak, q); sc = 0.45 + 0.55 * q; al = Math.min(1, q * 2); }
            else if (p < 0.68) { const q = (p - 0.32) / 0.36; x = msMix(mid, land.x, q); y = msMix(peak, land.y, q * q); }
            else if (p < 1) { const q = Math.abs(1 - (p - 0.68) / 0.16); y = land.y - 0.022 * H * (1 - q * q); }
            else still = !c.fade;
            rot = turn * Math.min(1, p / 0.68);
            c.pos.x = x; c.pos.y = y;
            if (c.fade) { al *= 1 - (now - c.fade) / 300; if (al <= 0) return false; }
        }
        if (img.naturalWidth) {
            const cw = item ? img.naturalWidth : 32, ch = img.naturalHeight, s = size * sc;
            msQuad(L, img, x, y - size * 0.32, s, s * ch / cw, rot, item ? 0 : msCell(spr.fr, now + look) * 32, 0, cw, ch, MS_WHITE, al);
        }
        return still ? 'still' : true;
    });
    return c;
}

// cosa lascia un nemico, diviso in monete: ognuna esce quando ha perso una certa parte della vita ("at")
const msDr = () => (MS.m && MS.data.m[MS.m.id] && MS.data.m[MS.m.id].dr) || {};
function msSplit(v, n) {
    const out = [];
    for (let k = n; k > 0; k--) { const x = Math.round(v / k); out.push(x); v -= x; }
    return out.filter(x => x > 0);
}
function msLootPlan(e) {
    if (e.loot) return e.loot;
    const mdr = msDr(), dr = e.md.dr || {}, most = e.md.boss ? MS_COINS_BOSS : MS_COINS_MAX;
    const z = dr.z || mdr.z || Math.round(((mdr.tb || [])[2] || 0) * 0.25), k = dr.k || mdr.k || Math.round(z * 0.65);
    const L = [], at = () => msRand(0.12, 1);
    [['z', z], ['k', k]].forEach(([kind, v]) => {
        const tot = v ? Math.max(1, Math.round(v * msRand(0.5, 1))) : 0;
        if (tot) msSplit(tot, Math.min(most, Math.max(1, Math.round(tot / 3)))).forEach(x => L.push({ kind, v: x, at: at() }));
    });
    (dr.i || mdr.i || []).forEach(([idx, pct]) => { if (Math.random() * 100 < pct) L.push({ kind: 'i', v: idx, at: at() }); });
    e.loot = L.sort((a, b) => a.at - b.at);
    return e.loot;
}
function msLootOut(e, x, late) {
    const stage = battleStage();
    if (!stage) { msPiece(x.kind, x.v, { x: 0, y: 0 }, { x: 0, y: 0 }).give(); return; }
    const b = enemyBody(e), W = stage.W, H = stage.H;
    const land = { x: Math.max(W * 0.03, Math.min(W * 0.6, b.x + msRand(-0.14, 0.15) * W)), y: Math.min(H * 0.93, (groundY(e) + msRand(0, 0.075)) * H) };
    groundCrystals.push(msPiece(x.kind, x.v, { x: b.x, y: b.y }, land, { late }));
}
// a ogni colpo: escono le cose della parte di vita appena persa
function msLootHit(e) {
    if (!e.md || e.dropped) return;
    const L = msLootPlan(e), lost = 1 - e.hp / e.maxHp;
    for (let n = 0; L.length && L[0].at <= lost; n++) msLootOut(e, L.shift(), n * 45);
}

// nemico sconfitto: lascia tutto il resto, si vede se è catturato e se c'è lo scrigno
function msDrop(e) {
    if (!e.md || e.dropped) return;
    msLootPlan(e).splice(0).forEach((x, n) => msLootOut(e, x, n * 45));
    e.dropped = true;
    const mdr = msDr(), dr = e.md.dr || {}, uid = e.md.u;
    const capPct = typeof dr.c === 'number' ? dr.c : ((mdr.c || []).includes(String(uid)) ? 8 : 0);
    if (uid && capPct && !e.md.boss && Math.random() * 100 < capPct) {
        MS.caps[uid] = (MS.caps[uid] || 0) + 1;       // il contatore sale quando la luce ci arriva
        e.captured = uid;
    }
    const tb = dr.tb || mdr.tb;
    if (tb && Math.random() * 100 < tb[0]) msSpawnChest(e, tb, mdr);
}

/* ---------- unità catturata ----------
   dove c'era il nemico girano delle luci che si stringono, poi un lampo e la scritta del gioco (BattleUnitGetText):
   fino a 2 stelle grigia, 3 stelle oro, 4 stelle rossa, da 5 stelle in su arcobaleno; alla fine una luce va al cavaliere in alto */
const MS_GET = [
    null,
    { star: 1, n: 26, col: () => [0.72, 0.9, 1] },
    { star: 1, n: 32, col: () => [1, 0.84, 0.3] },
    { star: 2, n: 38, col: k => (k % 3 ? [1, 0.32, 0.18] : [1, 0.75, 0.3]) },
    { star: 2, n: 48, col: (k, t) => msHue(k / 48 + t * 0.35) }
];
const MS_SWIRL = 1050, MS_GET_TIME = 1417, MS_ORB = 520;      // millisecondi: luci che girano, scritta (34 scatti a 24 al secondo), volo al contatore
function msHue(h) {
    const f = n => { const k = (n + h * 6) % 6; return 0.14 + 0.86 * Math.max(0, Math.min(1, Math.min(k, 4 - k))); };
    return [f(5), f(3), f(1)];
}
function msTier(id) {
    const u = unitById.get(String(id)), r = u ? (isOmni(u) ? 8 : num(u.rarity)) : 1;
    return r >= 5 ? 4 : r === 4 ? 3 : r === 3 ? 2 : 1;
}
const msGetPic = tier => msPic(`${MS_GET_DIR}unit_get_${tier}_${{ 'zh-CN': 'zh' }[lang()] || lang()}.webp`);
// tela con una luce tonda e una con un raggio (si disegnano una volta sola)
const msLights = {};
function msLight(kind) {
    if (msLights[kind]) return msLights[kind];
    const cv = document.createElement('canvas'), ray = kind === 'ray';
    cv.width = 64; cv.height = ray ? 256 : 64;
    const c = cv.getContext('2d'), d = c.createImageData(cv.width, cv.height);
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < 64; x++) {
        let a;
        if (ray) {
            const t = 1 - y / 255, half = 5 + 25 * t, e = half - Math.abs(x - 31.5);      // stretto in basso, largo in alto
            a = Math.max(0, Math.min(1, e / (2 + 5 * t))) * Math.pow(1 - t, 1.15);
        } else {
            const r = Math.hypot(x - 31.5, y - 31.5) / 31.5;
            a = r >= 1 ? 0 : Math.pow(1 - r, 2.2) * 0.75 + (r < 0.3 ? Math.pow(1 - r / 0.3, 1.2) * 0.6 : 0);
        }
        const o = (y * cv.width + x) * 4;
        d.data[o] = d.data[o + 1] = d.data[o + 2] = 255;
        d.data[o + 3] = Math.min(255, a * 255);
    }
    c.putImageData(d, 0, 0);
    msLights[kind] = cv;
    return cv;
}
// grandezza della scritta a ogni scatto (dal file del gioco): arriva grande, rimbalza, si ferma e sparisce
const MS_GET_KEYS = [[0, 1.5], [2, 1.28], [4, 1.11], [6, 1.2], [8, 1.11], [10, 1]];
function msGetScale(f) {
    for (let k = 1; k < MS_GET_KEYS.length; k++) {
        const [f0, s0] = MS_GET_KEYS[k - 1], [f1, s1] = MS_GET_KEYS[k];
        if (f < f1) return msMix(s0, s1, (f - f0) / (f1 - f0));
    }
    return 1;
}
function msCapture(e, late, textY) {
    const stage = battleStage();
    if (!stage) { MS.capsSeen += 1; msHud(); return Promise.resolve(); }
    const tier = msTier(e.captured), T = MS_GET[tier], G = stage.W / 640, b = enemyBody(e), foot = e.spot.y * stage.H;
    const glow = msLight('glow'), star = msPic(`${MS_GET_DIR}unit_get_star_${T.star}.webp`), pic = msGetPic(tier);
    const t0 = gameNow() + late, up = Math.max(74 * G, Math.min(160 * G, b.up * 1.15)), R = Math.max(62, Math.min(110, up / G * 0.72)) * G;
    const cy = foot - up * 0.45;
    // luci: girano intorno al corpo salendo, poi si stringono al centro
    const dots = Array.from({ length: T.n }, (_, k) => ({ k, a: msRand(0, Math.PI * 2), w: msRand(6.2, 9.6), r: msRand(0.75, 1.25), h: msRand(0, 1), v: msRand(0.25, 0.7), s: msRand(15, 30), d: msRand(0, 260), st: k % 5 === 0 }));
    const swirl = back => (L, now) => {
        const t = now - t0;
        if (t < 0) return true;
        if (t >= MS_SWIRL) return false;
        for (const q of dots) {
            for (let g = 0; g < 6; g++) {            // la scia
                const u = t - q.d - g * 24;
                if (u <= 0) break;
                const life = u / (MS_SWIRL - q.d), a = q.a + q.w * u / 1000 * (1 + life * 0.8);
                if ((Math.sin(a) < 0) !== back) continue;
                const close = 1 - msSmooth((life - 0.62) / 0.38), rr = R * q.r * close * (1.12 - 0.12 * life);
                const lift = (q.h + q.v * life) % 1, y0 = foot - up * lift;
                const x = b.x + Math.cos(a) * rr, y = msMix(cy, y0 + Math.sin(a) * rr * 0.3, close);
                const al = Math.min(1, u / 160) * (1 - g * 0.165) * (back ? 0.65 : 1), s = q.s * G * (1 - g * 0.12) * (0.8 + 0.35 * Math.sin(u / 60 + q.k));
                const col = T.col(q.k, t / 1000);
                if (q.st && !g && star.naturalWidth) msQuad(L, star, x, y, s * 2.4, s * 2.4, 0, 0, 0, star.naturalWidth, star.naturalHeight, col, al, true);
                // sotto il colore pieno (sull'erba le sole luci diventano gialle), sopra la luce
                msQuad(L, glow, x, y, s * 1.7, s * 1.7, 0, 0, 0, 64, 64, col, al * 0.9, false);
                if (!g) msQuad(L, glow, x, y, s, s, 0, 0, 0, 64, 64, col, al, true);
            }
        }
        return true;
    };
    stage.add({ l: 'back', draw: swirl(true) });
    stage.add({ l: 'front', draw: swirl(false) });
    // il nemico diventa luce
    if (e.wrap.animate) e.wrap.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(3.2) saturate(0.3)' }], { duration: 420 / speed, delay: late / speed, fill: 'both', easing: 'ease-in' });

    // lampo, scritta e stelline
    const tt = t0 + MS_SWIRL - 60, stars = Array.from({ length: 13 }, (_, k) => ({ x: msRand(-0.48, 0.48), y: msRand(-0.4, 0.42), f: 9 + k * 0.85, s: msRand(26, 78) }));
    stage.add({
        l: 'top', draw(L, now) {
            const t = now - tt;
            if (t < 0) return true;
            const f = t * 24 / 1000;
            if (f >= 33) return false;
            if (t < 380) {
                const q = t / 380, col = T.col(3, q), s = (60 + 170 * q) * G;
                msQuad(L, glow, b.x, cy, s, s, 0, 0, 0, 64, 64, col, 1 - q, true);
                if (star.naturalWidth) msQuad(L, star, b.x, cy, s * 1.15, s * 1.15, q * 0.5, 0, 0, star.naturalWidth, star.naturalHeight, MS_WHITE, (1 - q) * 0.9, true);
            }
            const iw = pic.naturalWidth, ih = pic.naturalHeight;
            if (!iw) return true;
            // grandezze del gioco: la scritta normale è a misura piena, le altre sono disegnate grandi il doppio
            const own = ih < 70 && tier > 1 ? 1.15 : tier === 1 ? (ih < 60 ? 1.15 : 1) : 0.5;
            const w = Math.min(iw * own, tier === 1 ? 330 : 440) * G, h = w * ih / iw, sc = msGetScale(f), al = f < 28 ? 1 : Math.max(0, 1 - (f - 28) / 4);
            const x = Math.max(w * 0.56 + 6 * G, Math.min(stage.W - w * 0.56 - 6 * G, b.x)), y = Math.max(h * 0.7, textY);
            msQuad(L, pic, x, y, w * sc, h * sc, 0, 0, 0, iw, ih, MS_WHITE, al);
            if (star.naturalWidth) for (const q of stars) {
                const p = (f - q.f) / 9;
                if (p <= 0 || p >= 1) continue;
                const s = q.s * G * (p < 0.45 ? p / 0.45 : (1 - p) / 0.55);
                msQuad(L, star, x + q.x * w, y + q.y * h, s, s, 0, 0, 0, star.naturalWidth, star.naturalHeight, MS_WHITE, al, true);
            }
            return true;
        }
    });

    snd('get' + tier, { late: Math.max(1, (late + MS_SWIRL - 60) / speed) });
    // la luce vola al cavaliere in alto: solo adesso il contatore sale
    const ot = tt + 28 * 1000 / 24;
    let seen = false;
    const arrive = () => { if (seen) return; seen = true; MS.capsSeen += 1; snd('catch'); msHud(); };
    const to = msCounterSpot('is-cap'), from = { x: b.x, y: cy };
    stage.add({
        l: 'front', draw(L, now) {
            const t = now - tt;
            if (t < 0) return true;
            const p = (now - ot) / MS_ORB;
            if (p >= 1) { arrive(); return false; }
            const at = q => { const r = 1 - q, mx = msMix(from.x, to.x, 0.25), my = from.y - 0.3 * stage.H; return { x: r * r * from.x + 2 * r * q * mx + q * q * to.x, y: r * r * from.y + 2 * r * q * my + q * q * to.y }; };
            const beat = 1 + 0.12 * Math.sin(now / 70), grow = Math.min(1, t / 200);
            for (let g = 6; g >= 0; g--) {
                const q = Math.max(0, p - g * 0.045);
                if (g && p <= 0) continue;
                const o = at(q * q * 0.6 + q * 0.4), s = 34 * G * grow * beat * (1 - g * 0.11);
                msQuad(L, glow, o.x, o.y, s, s, 0, 0, 0, 64, 64, T.col(g * 6, now / 1000), g ? 0.5 - g * 0.06 : 1, true);
                if (!g) msQuad(L, glow, o.x, o.y, s * 0.55, s * 0.55, 0, 0, 0, 64, 64, MS_WHITE, 0.9, true);
            }
            return true;
        }
    });
    later(arrive, late + MS_SWIRL + MS_GET_TIME + MS_ORB + 300);       // per sicurezza (pagina nascosta)
    return wait(late + MS_SWIRL + 1120);
}
// fine del turno: i nemici sconfitti spariscono; catture e cose rimaste a terra
async function msAfterDeaths(ko) {
    const jobs = [wait(ENEMY_DEATH_TIME)], G = $('teamScene').clientWidth / 640, used = [];
    ko.filter(e => e.captured && !e.capShown).forEach((e, k) => {
        e.capShown = true;
        let y = enemyBody(e).y - 6 * G;                  // le scritte di più catture non si coprono
        for (let n = 0; n < 8 && used.some(v => Math.abs(v - y) < 50 * G); n++) y -= 52 * G;
        if (y < 40 * G) { y = 40 * G; while (used.some(v => Math.abs(v - y) < 50 * G)) y += 52 * G; }
        used.push(y);
        jobs.push(msCapture(e, k * 240, y));
    });
    if (groundCrystals.length) jobs.push(wait(720).then(() => collectCrystals()));
    await Promise.all(jobs);
}

/* ---------- scrigni ----------
   lo scrigno del gioco (treasure_box): cade dove c'era il nemico, dopo WIN!! si tocca; dentro c'è una cosa a caso
   tra zel, karma, cristalli (di battaglia e di cura) e oggetti */
const MS_CHEST = MS_DROP_DIR + 'treasure_box.png';
const MS_CHEST_SCALE = 0.92, MS_CHEST_SHAKE = [0, 1, 0, -1];      // trema: 100 scatti ferma, poi 5 scatti per posizione
const MS_BEAM = Array.from({ length: 9 }, (_, k) => ({ a: (k - 4) * 0.135, w: 0.8 + (k * 7 % 5) * 0.16, h: 0.78 + (k * 5 % 4) * 0.09, s: 0.7 + (k * 3 % 4) * 0.25 }));

function msChestContent(tb, mdr) {
    let pool = tb[1] >= 0 ? [tb[1]] : (mdr.i || []).map(x => x[0]);
    if (!pool.length) pool = MS.data.it.map((it, k) => (it[1] ? k : -1)).filter(k => k >= 0);
    const zel = tb[2] || 100, karma = tb[3] || Math.round(zel * 0.65), r = Math.random();
    if (pool.length && r < 0.34) return { t: 'i', v: pool[Math.floor(Math.random() * pool.length)] };
    if (r < 0.58) return { t: 'z', v: zel };
    if (r < 0.8) return { t: 'k', v: karma };
    return { t: 'c', v: 14 };
}
function msSpawnChest(e, tb, mdr) {
    const box = $('sceneDrops'), stage = battleStage();
    if (!box) return;
    let x = Math.max(0.08, Math.min(0.55, e.spot.x + msRand(-0.04, 0.04)));
    const y = Math.max(0.56, Math.min(0.9, groundY(e) + msRand(-0.01, 0.03)));
    if (MS.chests.some(c => !c.gone && Math.hypot(c.x - x, c.y - y) < 0.1)) x += x > 0.3 ? -0.12 : 0.12;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ms-chest notranslate';
    el.innerHTML = `<span class="ms-chest-tap"><b>${esc(tx(MT.tap))}</b><img src="${MS_DROP_DIR}touch_finger.png" alt="" draggable="false"></span>`;
    el.setAttribute('aria-label', tx(MT.tap));
    el.tabIndex = -1;
    el.style.left = `${(x * 100).toFixed(2)}%`;
    el.style.top = `${(y * 100).toFixed(2)}%`;
    box.appendChild(el);
    const c = { el, x, y, content: msChestContent(tb, mdr), t0: gameNow(), tap: 0, openAt: 0, fade: 0, opened: false, gone: false, done: null };
    el.addEventListener('click', ev => { ev.stopPropagation(); msOpenChest(c); });
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    MS.chests.push(c);
    if (!stage) return;
    const img = msPic(MS_CHEST), from = enemyBody(e).y;
    c.draw = (L, now) => {
        if (c.gone) return false;
        const G = stage.W / 640, k = MS_CHEST_SCALE * G, H = stage.H;
        let px = c.x * stage.W, py = c.y * H, al = 1, sc = 1, still = false;
        const part = cell => { if (img.naturalWidth) L.quad(img, k * sc, 0, 0, k * sc, px - 56 * k * sc, py - 60 * k * sc, cell * 102, 0, 102, 80, 1, 1, 1, al, false); };
        if (c.fade) { al = 1 - (now - c.fade) / 380; if (al <= 0) { c.gone = true; return false; } }
        const p = (now - c.t0) / 720;
        if (p < 0.32) { const q = msSmooth(p / 0.32); py = msMix(from, Math.min(from, py) - 0.1 * H, q); sc = 0.5 + 0.5 * q; al *= Math.min(1, q * 2); }
        else if (p < 0.68) { const q = (p - 0.32) / 0.36; py = msMix(Math.min(from, py) - 0.1 * H, py, q * q); }
        else if (p < 1) { const q = Math.abs(1 - (p - 0.68) / 0.16); py -= 0.025 * H * (1 - q * q); }
        else still = !c.openAt && !c.fade;
        const t = c.openAt ? now - c.openAt : -1;
        if (t < 167) {
            if (c.tap && !c.openAt) { const n = Math.floor((now - c.tap) * 60 / 1000) % 120; if (n >= 100) px += MS_CHEST_SHAKE[Math.floor((n - 100) / 5)] * G * 1.5; }
            part(0);
            return still ? 'still' : true;
        }
        part(2);
        // la luce che esce: verde, poi gialla, poi arancione, come nel gioco
        const u = t - 167, on = Math.min(1, u / 260) * (u < 850 ? 1 : Math.max(0, 1 - (u - 850) / 430));
        if (on > 0) {
            const q = Math.min(1, u / 1150), grow = 0.3 + 0.7 * msSmooth(u / 480), ox = px + 4 * k, oy = py - 27 * k, ray = msLight('ray');
            MS_BEAM.forEach((r, n) => {
                const m = Math.max(0, Math.min(1, q * 1.25 - 0.06 * (n % 4)));
                const col = m < 0.5 ? [msMix(0.42, 1, m * 2), 1, msMix(0.72, 0.4, m * 2)] : [1, msMix(1, 0.5, m * 2 - 1), msMix(0.4, 0.2, m * 2 - 1)];
                const a = r.a + 0.05 * Math.sin(now / 260 * r.s + n), w = 46 * r.w * G * (0.7 + 0.3 * grow), h = 165 * r.h * G * grow;
                msQuad(L, ray, ox + Math.sin(a) * h / 2, oy - Math.cos(a) * h / 2, w, h, a, 0, 0, 64, 256, col, on * 0.36, true);
            });
            msQuad(L, msLight('glow'), ox, oy, 78 * G, 34 * G, 0, 0, 0, 64, 64, [0.9, 1, 0.9], on * 0.95, true);
        }
        part(1);
        return true;
    };
    c.front = L => {               // il davanti dello scrigno copre quello che sta uscendo
        const k = MS_CHEST_SCALE * stage.W / 640;
        if (img.naturalWidth) L.quad(img, k, 0, 0, k, c.x * stage.W - 56 * k, c.y * stage.H - 60 * k, 102, 0, 102, 80, 1, 1, 1, 1, false);
    };
    msPut(c.draw);
}

// si apre: quello che c'è dentro salta fuori e si vede sul campo. Finisce quando è stato raccolto
function msOpenChest(c) {
    if (c.opened) return c.done;
    c.opened = true;
    c.openAt = gameNow();
    snd('chest');
    c.el.classList.remove('is-tap');
    MS.chestsOpened += 1;
    const stage = battleStage(), { t, v } = c.content;
    if (stage) stage.wake();
    c.done = (async () => {
        if (!stage) {
            if (t === 'c') actors.forEach((a, i) => { if (a && !a.dead) msCrystalGift(i, 'bc'); });
            else msPiece(t, v, { x: 0, y: 0 }, { x: 0, y: 0 }).give();
            return;
        }
        await wait(230);
        const W = stage.W, H = stage.H, G = W / 640, from = { x: c.x * W + 2 * G, y: c.y * H - 20 * G }, foot = c.y * H;
        const spread = (near, far, n) => { const s = n % 2 ? 1 : -1, x = from.x + s * msRand(near, far) * G; return { x: Math.max(20 * G, Math.min(W * 0.62, x)), y: Math.min(H * 0.94, foot + msRand(-14, 26) * G) }; };
        const list = [], flights = [];
        if (t === 'i') {
            const side = c.x > 0.22 ? -1 : 1;
            const land = { x: Math.max(26 * G, from.x + side * msRand(52, 66) * G), y: Math.min(H * 0.94, foot + msRand(2, 14) * G) };
            c.item = msPiece('i', v, from, land, { up: 62 * G });
            c.item.give();
            later(() => msFloatAt(land.x, land.y - 40 * G, msItemName(v), 'is-item'), 620);
        } else if (t === 'c') {
            const alive = actors.map((a, i) => (a && !a.dead ? i : -1)).filter(i => i >= 0);
            for (let n = 0; n < v && alive.length; n++) {
                const kind = n % 7 < 5 ? 'bc' : 'hc', to = alive[n % alive.length];
                list.push(spawnCrystal(kind, null, to, () => msCrystalGift(to, kind), { from, land: spread(40, 104, n), put: msPut }));
            }
        } else msSplit(v, Math.min(9, Math.max(5, Math.round(v / 60)))).forEach((x, n) => list.push(msPiece(t, x, from, spread(40, 108, n), { late: n * 40 })));
        const t1 = gameNow();
        msPut((L, now) => { if (now - t1 > 210) return false; c.front(L); return true; });
        await wait(1050);
        if (list.length) flights.push(collectCrystals(list));
        c.fade = gameNow() + 160;
        stage.wake();
        await Promise.all(flights);
        await wait(t === 'i' ? 650 : 60);
    })();
    if (MS.onChest) MS.onChest();         // era l'ultimo? la missione va avanti da sola
    return c.done;
}
// cristallo uscito da uno scrigno: di battaglia riempie la barra BB, di cura ridà vita
function msCrystalGift(i, kind) {
    const a = actors[i];
    if (!a || a.dead) return;
    if (kind === 'bc') { fillGauge(i, 1); return; }
    const act = activeFx(i);
    healUnit(i, unitFinal(i, act).final.rec * HC_HEAL * (1 + fxSum(act, 'hceff') / 100));
}

/* ---------- barra in alto (zel, karma, unità catturate) e in basso (Oggetti, Menu), come nel gioco ---------- */
function msEl(html, cls, host) {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    (host || $('bfScreen')).appendChild(d);
    return d;
}

const MS_PAD = n => 'x' + String(Math.max(0, Math.floor(n))).padStart(5, '0');
function msHud() {
    let head = $('msHead');
    if (!head) {
        const wrap = $('bfScreen').parentElement;
        head = document.createElement('div');
        head.id = 'msHead';
        head.className = 'ms-head notranslate';
        head.innerHTML = `<span class="ms-count is-z"><i class="ms-ic is-zel"></i><b class="ms-zel"></b></span>
            <span class="ms-count is-k"><i class="ms-ic is-karma"></i><b class="ms-karma"></b></span>
            <span class="ms-count is-caps"><i class="ms-ic is-cap"></i><b class="ms-caps"></b></span>`;
        wrap.insertBefore(head, $('bfScreen'));
        const foot = document.createElement('div');
        foot.id = 'msFoot';
        foot.className = 'ms-foot notranslate';
        foot.innerHTML = `<button type="button" class="ms-foot-btn" data-a="items"><i class="ms-bag" aria-hidden="true"></i><span>${esc(tx(MT.itemsBtn))}</span></button>
            <button type="button" class="ms-foot-btn" data-a="menu"><i class="ms-book" aria-hidden="true"></i><span>Menu</span></button>`;
        wrap.appendChild(foot);
        foot.querySelector('[data-a="items"]').addEventListener('click', msOpenItems);
        foot.querySelector('[data-a="menu"]').addEventListener('click', msOpenMenu);
    }
    head.querySelector('.ms-zel').textContent = MS_PAD(MS.zel);
    head.querySelector('.ms-karma').textContent = MS_PAD(MS.karma);
    // unità catturate: il cavaliere della grafica di battaglia (img/Battle img/battle_ui.png)
    const caps = MS.capsSeen;
    const capEl = head.querySelector('.ms-caps');
    const capTxt = 'x' + String(caps).padStart(2, '0');
    if (capEl.textContent && capEl.textContent !== capTxt) {
        const box = capEl.parentElement;
        box.classList.remove('is-new');
        void box.offsetWidth;
        box.classList.add('is-new');
    }
    capEl.textContent = capTxt;
}

/* ---------- WIN!! ---------- */
async function msWin() {
    const box = msEl(`<span class="ms-win-text">${'WIN!!'.split('').map((ch, k) => `<span style="--k:${k}">${ch}</span>`).join('')}</span>`, 'ms-win notranslate', $('teamScene'));
    await waitUi(1400);
    box.classList.add('is-out');
    await waitUi(300);
    box.remove();
}

// dopo la vittoria: scrigni da toccare (con AUTO si aprono tutti da soli). Aperto l'ultimo la missione va avanti da sola;
// "Continua" serve solo a chi non vuole toccarli: li apre tutti insieme. Senza scrigni si va avanti subito, come nel gioco.
function msCollect() {
    if (!MS.chests.length) return Promise.resolve();
    return new Promise(resolve => {
        const now = gameNow(), stage = battleStage();
        MS.chests.filter(c => !c.opened).forEach(c => { c.el.classList.add('is-tap'); c.el.tabIndex = 0; c.tap = now; });
        if (stage) stage.wake();
        $('bfScreen').classList.add('is-collect');
        const btn = msEl(`<button type="button" class="ms-continue notranslate">${esc(tx(MT.next))}</button>`, 'ms-continue-wrap');
        let done = false;
        const finish = async () => {
            if (done) return;
            done = true;
            MS.onChest = null;
            btn.remove();
            const list = MS.chests;
            await Promise.all(list.map((c, k) => (c.opened ? c.done : wait(k * 160).then(() => msOpenChest(c)))));
            list.forEach(c => { c.el.remove(); if (!c.fade) c.fade = gameNow(); if (c.item && c.item.vanish) c.item.vanish(); });
            if (stage) stage.wake();
            MS.chests = [];
            await wait(320);
            $('bfScreen').classList.remove('is-collect');
            resolve();
        };
        btn.querySelector('button').addEventListener('click', finish);
        MS.onChest = () => { if (MS.chests.every(c => c.opened)) finish(); };
        if (autoOn) setTimeout(finish, 450);
    });
}

/* ---------- da una battaglia all'altra (come nel gioco) ----------
   il nero scorre da destra verso sinistra con il bordo a strisce (img/Battle img/battle_wipe.png)
   e copre la barra in alto, il campo e la striscia col drago; nel nero compaiono la barra
   BOSS ← START e il nome della missione; poi il nero torna indietro verso destra e scopre il campo */
let msEdgeCanvas = null;
function msWipeEdge() {
    // il bordo del gioco è bianco → nero: qui il bianco diventa trasparente e il nero resta nero
    if (!msEdgeCanvas) {
        msEdgeCanvas = new Promise(resolve => {
            const img = new Image();
            img.onload = () => {
                try {
                    const c = document.createElement('canvas');
                    c.width = img.naturalWidth;
                    c.height = img.naturalHeight;
                    const ctx = c.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    const d = ctx.getImageData(0, 0, c.width, c.height);
                    const px = d.data;
                    for (let k = 0; k < px.length; k += 4) {
                        const lum = (px[k] + px[k + 1] + px[k + 2]) / 3;
                        px[k + 3] = Math.round((255 - lum) * px[k + 3] / 255);
                        px[k] = px[k + 1] = px[k + 2] = 0;
                    }
                    ctx.putImageData(d, 0, 0);
                    resolve(c.toDataURL('image/png'));
                } catch (err) { resolve(''); }
            };
            img.onerror = () => resolve('');
            img.src = MS_IMG + 'battle_wipe.png';
        });
    }
    return msEdgeCanvas;
}

async function msTransition(i) {
    const n = Math.max(1, MS.n);
    const pos = k => (n === 1 ? 1 : k / (n - 1));
    const screen = $('bfScreen');
    const wrap = screen.parentElement;
    const head = $('msHead');
    const g = screen.offsetWidth / SCREEN_W;
    const top = head ? head.offsetTop : screen.offsetTop;
    const headH = screen.offsetTop - top;
    const edge = await msWipeEdge();
    // zona coperta: barra in alto + campo + striscia col drago (i riquadri delle unità restano visibili)
    const clip = document.createElement('div');
    clip.className = 'ms-wipe-clip';
    clip.style.left = `${screen.offsetLeft}px`;
    clip.style.top = `${top}px`;
    clip.style.width = `${screen.offsetWidth}px`;
    clip.style.height = `${headH + 465 * g}px`;
    clip.innerHTML = `<div class="ms-wipe">${edge ? `<img class="ms-wipe-edge" src="${edge}" alt="">` : '<span class="ms-wipe-edge is-soft"></span>'}<div class="ms-wipe-black"></div></div>
        <div class="ms-info notranslate" style="top:${headH}px">
            <div class="ms-info-deco"><img src="${MS_IMG}battle_dungeon_name_deco.png" alt="">
                <span class="ms-info-dungeon">${esc(msDungeonName())}</span><span class="ms-info-name">“${esc(msMissionName())}”</span></div>
            <div class="ms-meter">
                <img class="ms-meter-base" src="${MS_IMG}battle_meter_base.png" alt="">
                <span class="ms-meter-gauge"><img src="${MS_IMG}battle_meter_gauge.png" alt=""></span>
                <img class="ms-meter-end" src="${MS_IMG}battle_meter_end.png" alt="BOSS">
                <img class="ms-meter-start" src="${MS_IMG}battle_meter_start.png" alt="START">
                <img class="ms-meter-sword" src="${MS_IMG}battle_meter_current.png" alt="">
                <span class="ms-meter-text">${esc(tx(MT.battleN, { n: i + 1, t: n }))}</span>
            </div>
        </div>`;
    wrap.appendChild(clip);
    const cover = clip.querySelector('.ms-wipe');
    const info = clip.querySelector('.ms-info');
    const sword = info.querySelector('.ms-meter-sword');
    const gauge = info.querySelector('.ms-meter-gauge');
    const from = pos(Math.max(0, i - 1));
    sword.style.setProperty('--p', from);
    gauge.style.setProperty('--p', from);
    // il nero entra da destra e scorre verso sinistra
    void cover.offsetWidth;
    cover.classList.add('is-moving');
    void cover.offsetWidth;
    cover.classList.add('is-cover');
    await waitUi(560);
    await waitUi(200);          // un attimo tutto nero
    cover.classList.remove('is-moving');
    info.classList.add('is-on');    // prima la barra, poi il nome (vedi CSS)
    await waitUi(500);
    sword.style.setProperty('--p', pos(i));
    gauge.style.setProperty('--p', pos(i));
    msHud();
    await waitUi(1400);
    info.classList.remove('is-on');
    info.classList.add('is-off');
    await waitUi(120);
    // il nero torna indietro verso destra e scopre il campo
    void cover.offsetWidth;
    cover.classList.add('is-moving');
    void cover.offsetWidth;
    cover.classList.remove('is-cover');
    await waitUi(560);
    clip.remove();
}

async function msWarning() {
    const box = msEl(`<div class="ms-warn-band"><span class="ms-warn-text">WARNING</span></div>
        <img class="ms-warn-boss" src="${MS_IMG}battle_meter_end.png" alt="BOSS">`, 'ms-warn notranslate');
    await waitUi(1500);
    box.classList.add('is-out');
    await waitUi(300);
    box.remove();
}

async function msStartBattle(i, first) {
    MS.busy = true;
    MS.idx = i;
    MS.bturn = 1;
    MS.bbs = MS.ubbs = MS.lsOff = 0;
    MS.now = msFreshTurn();
    const vs = MS.plan[i] || [[]];
    const comp = vs[Math.floor(Math.random() * vs.length)] || [];
    const defs = comp.map(msDef);
    dbbBattleStart();
    msHud();
    if (first) {
        // inizio della missione: subito il campo con la squadra (niente schermata nera con la barra BOSS ← START,
        // si sa che è la prima battaglia); quando le unità si vedono, entrano i nemici
        await Promise.race([Promise.all(actors.map(a => (a && a.idle ? a.idle.ready : null))), waitUi(3000)]);
        await waitUi(600);
    } else await msTransition(i);
    const songs = await Promise.race([msSongs(), waitUi(1500).then(() => null)]) || {};
    if (defs.some(d => d.boss)) {
        // boss: la musica tace durante WARNING, poi parte quella del boss
        if (songs.boss && songs.boss !== msSongNow) msMusic(null, { fade: 0.7 }); else sound(s => s.duck(1.8));
        snd('warn');
        await msWarning();
        if (songs.boss) msMusic(songs.boss);
    } else if (songs.battle) msMusic(songs.battle, { after: true });
    if (i + 1 < MS.n && songs.boss) setTimeout(() => sound(s => s.ahead(songs.boss)), 4000);
    msSetEnemies(defs);
    msPreloadForms(defs);
    await wait(ENTER_GAP * defs.length + Math.max(ENTER_DASH, ENTER_TELEPORT));
    MS.busy = false;
    dbbDrawSoon();
    if (autoOn && phase === 'player') later(() => attackAll(true), 300);
}

// battaglia finita: come nel gioco spariscono SUBITO (prima di WIN!!) tutti gli effetti presi in quella battaglia, buoni e cattivi:
// aumenti delle BB, stati alterati, riduzioni, scudi, furtività, effetti "quando..." e sinergie del Dual Brave Burst.
// Restano la vita, la barra BB, l'OVERDRIVE e le abilità fisse (leader, extra, sfere), che valgono in ogni battaglia
function msClearEffects() {
    dbbResetTeam();
    MS.lsOff = 0;
    actors.forEach((a, j) => {
        if (!a) return;
        a.buffs = [];
        a.debuffs = [];
        a.ails = {};
        a.trig = {};
        a.shield = null;
        a.slow = a.leak = a.sting = null;
        a.lsOff = 0;
        a.stack = -1;            // gli aumenti "a ogni turno" ricominciano dal primo turno della nuova battaglia
        if (!a.dead) refreshMaxHp(j);
        updateCardHp(j);
        updateCardGauge(j);
        setCardState(j);
    });
    showStealth();
    updateBadges();
    renderEffectsSoon();
}

// tutti i nemici sconfitti: WIN!!, scrigni e Continua, poi la battaglia dopo (o la fine)
async function msAfterWave() {
    msClearEffects();
    await wait(250);
    await msWin();
    await msCollect();
    if (MS.idx + 1 < MS.n) {
        turn = 0;             // ogni battaglia ricomincia dal turno 1
        await msStartBattle(MS.idx + 1);
        MS.fresh = true;      // il turno che comincia adesso è il primo di questa battaglia
        return true;
    }
    msVictory();
    return true;
}

// "Oggetti": quello che hai raccolto finora
function msOpenItems() {
    if (MS.over || $('msOverlay')) return;
    MS.autoWas = autoOn;
    if (autoOn) setAuto(false);
    const o = msOverlay(`<h2 class="ms-title notranslate">${esc(tx(MT.itemsBtn))}</h2>
        <p class="ms-sub notranslate">${esc(msMissionName())}</p>
        ${msRewardsHtml(true)}
        <div class="ms-buttons"><button type="button" class="ms-btn is-gold notranslate" data-a="resume">${esc(tx(MT.resume))}</button></div>`, 'is-menu');
    const resume = () => { msCloseOverlay(); if (MS.autoWas) setAuto(true); };
    o.addEventListener('click', ev => { if (ev.target === o) resume(); });
    o.querySelector('[data-a="resume"]').addEventListener('click', resume);
}

function msOverlay(html, cls) {
    const old = $('msOverlay');
    if (old) old.remove();
    const d = document.createElement('div');
    d.id = 'msOverlay';
    d.className = 'ms-overlay ' + (cls || '');
    d.innerHTML = `<div class="ms-panel">${html}</div>`;
    d.addEventListener('click', ev => { const b = ev.target.closest('.ms-btn'); if (b) snd(/^(back|giveup|no)$/.test(b.dataset.a) ? 'no' : 'ok'); }, true);
    document.body.appendChild(d);
    return d;
}
function msCloseOverlay() {
    const old = $('msOverlay');
    if (old) old.remove();
}

function msExit() {
    try {
        if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'bf-mission', action: 'close' }, location.origin);
            return;
        }
    } catch (err) { /* finestra principale non raggiungibile */ }
    location.href = MS_EVENT ? '../Events/events.html#' + MISSION_REF.event : '../Story/story.html';
}
function msRetry() {
    location.reload();
}

function msRewardsHtml(sofar) {
    const m = MS.m;
    const zel = (sofar ? 0 : (m.zel || 0)) + MS.zel, karma = (sofar ? 0 : (m.karma || 0)) + MS.karma;
    const items = Object.keys(MS.items).map(idx => {
        const it = MS.data.it[idx] || ['?', ''];
        const img = it[1] ? `<img src="${MS_STORY_IMG.item}${esc(it[1])}" alt="" onerror="this.remove()">` : '';
        return `<span class="ms-reward-icon">${img}<span class="notranslate">${esc(msItemName(idx))}</span><b>×${MS.items[idx]}</b></span>`;
    }).join('');
    const caps = Object.keys(MS.caps).map(id => {
        const u = unitById.get(String(id));
        return `<span class="ms-reward-icon is-unit"><img src="${MS_STORY_IMG.unit(id)}" alt="" onerror="this.remove()"><span class="notranslate">${esc(u ? unitName(u) : id)}</span><b>×${MS.caps[id]}</b></span>`;
    }).join('');
    return `<div class="ms-rewards">
        ${sofar || (MS_EVENT && !m.xp) ? '' : `<div class="ms-reward-row"><span>EXP</span><b>${fmt(m.xp || 0)}</b></div>`}
        <div class="ms-reward-row"><span><img src="${MS_STORY_IMG.money}Zell.png" alt=""> Zel</span><b>${fmt(zel)}</b></div>
        <div class="ms-reward-row"><span><img src="${MS_STORY_IMG.money}Karma.png" alt=""> Karma</span><b>${fmt(karma)}</b></div>
        <div class="ms-reward-row"><span class="notranslate">${esc(tx(MT.turns))}</span><b>${fmt(MS.turns)}</b></div>
        <h4 class="notranslate">${esc(tx(MT.items))}</h4><div class="ms-reward-icons">${items || `<em class="notranslate">${esc(tx(MT.none))}</em>`}</div>
        <h4 class="notranslate"><i class="ms-ic is-cap" aria-hidden="true"></i>${esc(tx(MT.caps))}</h4><div class="ms-reward-icons">${caps || `<em class="notranslate">${esc(tx(MT.none))}</em>`}</div>
    </div>`;
}

function msVictory() {
    if (MS.over) return;
    MS.over = true;
    setAuto(false);
    try {
        const list = JSON.parse(localStorage.getItem(MS_CLEARED_KEY) || '[]');
        if (!list.includes(msClearedId())) list.push(msClearedId());
        localStorage.setItem(MS_CLEARED_KEY, JSON.stringify(list));
    } catch (err) { /* memoria del browser non disponibile */ }
    later(() => {
        msSongNow = null;
        sound(s => (msArena() ? s.jingle('battle', 'arenawin', 'bf003_arina') : s.jingle('battle', 'clear', 'bf121_zin_quest_clear_loop')));
        const o = msOverlay(`<h2 class="ms-title is-clear notranslate">${esc(tx(MT.clear))}</h2>
            <p class="ms-sub notranslate">${esc(msMissionName())}</p>
            ${msRewardsHtml()}
            <div class="ms-buttons">
                <button type="button" class="ms-btn is-gold notranslate" data-a="back">${esc(msBack())}</button>
                <button type="button" class="ms-btn notranslate" data-a="retry">${esc(tx(MT.again))}</button>
            </div>`, 'is-clear');
        o.querySelector('[data-a="back"]').addEventListener('click', msExit);
        o.querySelector('[data-a="retry"]').addEventListener('click', msRetry);
    }, 700);
}

function msDefeat() {
    if (MS.over) return;
    MS.over = true;
    setAuto(false);
    const was = msSongNow;
    sound(s => s.jingle('battle', msArena() ? 'arenalose' : 'lose', null));
    const o = msOverlay(`<img class="ms-dead" src="${MS_IMG}battle_dead.png" alt="">
        <h2 class="ms-title is-lose notranslate">${esc(tx(MT.defeat))}</h2>
        <p class="ms-sub notranslate">${esc(tx(MT.defeatText))}</p>
        <div class="ms-buttons is-col">
            <button type="button" class="ms-btn is-gold notranslate" data-a="cont">${esc(tx(MT.cont))}</button>
            <button type="button" class="ms-btn notranslate" data-a="retry">${esc(tx(MT.retry))}</button>
            <button type="button" class="ms-btn notranslate" data-a="back">${esc(msBack())}</button>
        </div>`, 'is-lose');
    o.querySelector('[data-a="cont"]').addEventListener('click', () => {
        msCloseOverlay();
        MS.over = false;
        snd('revive');
        msMusic(was);
        reviveTeam();
        actors.forEach((a, i) => { if (a) { fillGauge(i, 9999); updateCardGauge(i); setCardState(i); } });
        checkTurnEnd();
    });
    o.querySelector('[data-a="retry"]').addEventListener('click', msRetry);
    o.querySelector('[data-a="back"]').addEventListener('click', msExit);
}

function msOpenMenu() {
    if (MS.over || $('msOverlay')) return;
    MS.autoWas = autoOn;
    if (autoOn) setAuto(false);
    const o = msOverlay(`<h2 class="ms-title notranslate">MENU</h2>
        <p class="ms-sub notranslate">${esc(msMissionName())}</p>
        <p class="ms-note notranslate">${esc(tx(MS_EVENT ? (MS.data.m[MS.m.id].est ? MT.evEst : MT.evReal) : MS.data.m[MS.m.id].real ? MT.real : MT.estimated))}</p>
        <div class="ms-sound"></div>
        <div class="ms-buttons is-col">
            <button type="button" class="ms-btn is-gold notranslate" data-a="resume">${esc(tx(MT.resume))}</button>
            <button type="button" class="ms-btn notranslate" data-a="retry">${esc(tx(MT.retry))}</button>
            <button type="button" class="ms-btn notranslate" data-a="giveup">${esc(tx(MT.giveup))}</button>
        </div>`, 'is-menu');
    snd('ok');
    sound(s => s.controls(o.querySelector('.ms-sound')));         // musica ed effetti: acceso / spento e volumi
    const resume = () => { msCloseOverlay(); if (MS.autoWas) setAuto(true); };
    o.addEventListener('click', ev => { if (ev.target === o) resume(); });
    o.querySelector('[data-a="resume"]').addEventListener('click', resume);
    o.querySelector('[data-a="retry"]').addEventListener('click', msRetry);
    o.querySelector('[data-a="giveup"]').addEventListener('click', () => {
        const q = msOverlay(`<p class="ms-sub notranslate">${esc(tx(MT.giveupAsk))}</p>
            <div class="ms-buttons is-col">
                <button type="button" class="ms-btn notranslate" data-a="yes">${esc(tx(MT.yes))}</button>
                <button type="button" class="ms-btn is-gold notranslate" data-a="no">${esc(tx(MT.no))}</button>
            </div>`, 'is-menu');
        q.querySelector('[data-a="yes"]').addEventListener('click', msExit);
        q.querySelector('[data-a="no"]').addEventListener('click', resume);
    });
}

/* ---------- squadra: quella salvata in Crea il team (o una di prova) ---------- */
const MS_TRIAL = ['10017', '20017', '30017', '40017', '50017', '60017'];
function msTrialTeam() {
    const list = MS_TRIAL.filter(id => unitById.has(id));
    const pool = list.length >= 5 ? list : units.filter(u => num(u.rarity) >= 6 && ENEMY_FOLDERS.test((u.animations || {}).idle || '') === false).slice(0, 6).map(u => u.id);
    for (let i = 0; i < 6; i++) {
        const id = pool[i];
        const u = id ? unitById.get(id) : null;
        team.slots[i] = u ? { id: u.id, type: defaultType(u) } : null;
    }
    team.leader = team.slots[0] ? 0 : -1;
    team.friend = team.slots[3] ? 3 : -1;
    fixFriend();
}

function msNoTeam() {
    return new Promise(resolve => {
        const o = msOverlay(`<h2 class="ms-title notranslate">${esc(tx(MT.noTeam))}</h2>
            <p class="ms-sub notranslate">${esc(tx(MT.noTeamText))}</p>
            <div class="ms-buttons is-col">
                <button type="button" class="ms-btn is-gold notranslate" data-a="team">${esc(tx(MT.openTeam))}</button>
                <button type="button" class="ms-btn notranslate" data-a="trial">${esc(tx(MT.trial))}</button>
                <button type="button" class="ms-btn notranslate" data-a="back">${esc(msBack())}</button>
            </div>`, 'is-menu');
        o.querySelector('[data-a="team"]').addEventListener('click', () => {
            try { (window.top || window).location.href = new URL('../Team/team.html', location.href).href; } catch (err) { location.href = '../Team/team.html'; }
        });
        o.querySelector('[data-a="trial"]').addEventListener('click', () => { msCloseOverlay(); msTrialTeam(); resolve(true); });
        o.querySelector('[data-a="back"]').addEventListener('click', msExit);
    });
}

/* ---------- inizio ---------- */
// i dati della regione si caricano insieme a quelli delle unità: lo sfondo e le barre compaiono subito
let msLoading = null;
// la missione numero k dentro i dati di un evento (dungeon o sezioni)
function msFindMission(ev, k) {
    let out = null;
    const look = l => (l || []).forEach(m => { if (m.k === k) out = m; });
    ((ev && ev.dun) || []).forEach(d => look(d.missions));
    ((ev && ev.sec) || []).forEach(s => (s.b || []).forEach(b => look(b.m)));
    return out;
}
function msLoad() {
    if (msLoading) return msLoading;
    const L = MISSION_REF.land, E = MISSION_REF.event;
    const json = url => fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const story = E ? json(`../data/events/${E}.json`).then(ev => {
        // eventi: i nomi e i premi della missione k<numero>; le ondate e le altre battaglie hanno solo il titolo
        const found = /^k/.test(MISSION_REF.id) ? msFindMission(ev, +MISSION_REF.id.slice(1)) : null;
        MS.story = ev || {};
        MS.mid = (found && found.id) || '';            // numero della missione nel gioco (per la musica)
        MS.m = Object.assign({}, found || {}, { id: MISSION_REF.id, name: MISSION_REF.title || (found && found.name) || '' });
    }) : json(`../data/story/land-${L}.json`).then(st => {
        MS.story = st;
        ((st && st.areas) || []).forEach(a => (a.dungeons || []).forEach(d => (d.missions || []).forEach(m => {
            if (String(m.id) === MISSION_REF.id) { MS.m = m; MS.d = d; }
        })));
        if (MS.m) MS.n = Math.max(1, +MS.m.battles || 1);
        if (MS.d && MS.d.bg) msField(MS_STORY_IMG.bg + MS.d.bg);
    });
    const data = json(E ? `../data/events/battle/${E}.json` : `../data/story/battle/land-${L}.json`).then(d => {
        MS.data = d;
        const p = E && d && d.m[MISSION_REF.id];
        if (!p) return;
        MS.d = { id: '', name: '', bg: p.bg || '' };
        MS.n = p.b.length;
        if (p.bg) msField(MS_STORY_IMG.bg + p.bg);
    });
    const names = json('../data/story/battle/items.json').then(d => { MS.itemTr = d; });
    const lines = json('../data/story/battle/lines.json').then(d => { MS.lines = d; });
    msLoading = Promise.all([story, data, names, lines]);
    return msLoading;
}
// il campo di battaglia della missione (sfondo del dungeon e barre)
function msField(bg) {
    team.bg = bg;
    if (MS.field === bg) return;
    MS.field = bg;
    $('teamScene').style.backgroundImage = `url("${bg}")`;
    startSceneFx(bg);
    msHud();
    sizeScreen();
}

// disegni che servono in battaglia: si scaricano prima
function msPreload() {
    [MS_CHEST, MS_COINS.z.src, MS_COINS.k.src, MS_DROP_DIR + 'touch_finger.png', MS_GET_DIR + 'unit_get_star_1.webp', MS_GET_DIR + 'unit_get_star_2.webp'].forEach(msPic);
    const tiers = new Set(), items = new Set(), dr = msDr();
    (MS.plan || []).flat(2).forEach(k => {
        const e = MS.data.e[k], d = (e && e.dr) || {};
        if (e && e.u && (d.c || (dr.c || []).includes(String(e.u)))) tiers.add(msTier(e.u));
        (d.i || []).forEach(x => items.add(x[0]));
    });
    (dr.i || []).forEach(x => items.add(x[0]));
    tiers.forEach(msGetPic);
    items.forEach(i => { const f = msItemOf(i)[1]; if (f) msPic(MS_STORY_IMG.item + f); });
}

// le forme e gli aiutanti che arriveranno in questa battaglia: i disegni si scaricano subito, così il cambio non aspetta
function msPreloadForms(defs) {
    defs.forEach(d => {
        const more = (d.next || []).concat(...(d.sk || []).map(s => s.sum || [])).map(msDef);
        more.forEach(x => { if (x.mon) GameSprite.loadMonster(x.mon); else if (x.u && /^\d+$/.test(x.u) && GameSprite.hasNow(String(x.u)) !== false) GameSprite.load(String(x.u)); });
        msPreloadForms(more);
    });
}

async function missionStart() {
    $('teamCards').innerHTML = `<p class="loading notranslate">${esc(tx(MT.loading))}</p>`;
    await msLoad();
    const plan = MS.m && MS.data && MS.data.m[String(MS.m.id)];
    if (!plan) {
        const o = msOverlay(`<p class="ms-sub notranslate">${esc(tx(MT.notFound))}</p>
            <div class="ms-buttons"><button type="button" class="ms-btn is-gold notranslate" data-a="back">${esc(msBack())}</button></div>`, 'is-menu');
        o.querySelector('[data-a="back"]').addEventListener('click', msExit);
        return;
    }
    MS.plan = plan.b;
    MS.n = plan.b.length;
    msPreload();
    document.title = `${msMissionName()} - Brave Frontier Library`;
    if (!team.slots.some(Boolean)) await msNoTeam();
    msField(MS.d.bg ? MS_STORY_IMG.bg + MS.d.bg : (team.bg || arenaBackgrounds[0]));
    renderTexts();
    renderAll();
    sizeScreen();
    msHud();
    await msStartBattle(0, true);
}

async function start() {
    $('teamCards').innerHTML = `<p class="loading notranslate">${esc(tx(MS.on ? MT.loading : TT.loading))}</p>`;
    if (MS.on) msLoad();
    const dbbReady = loadDbb().catch(() => null);
    const sphReady = loadSph().catch(() => null);
    const suReady = loadSu();
    const suHash = !MS.on && /^#evocatore(=|$)/.test(location.hash);
    const suIn = suHash || /(?:[?&]u=|,)su-/.test(location.search) || (!/[?&][ue]=/.test(location.search) && /(?:^|[=,])su-/.test(savedTeamQuery()));
    const [raw, b, eu, sp] = await Promise.all([
        fetch(UNITS_URL).then(r => r.json()).catch(() => []),
        fetch(BATTLE_URL).then(r => (r.ok ? r.json() : {})).catch(() => ({})),
        fetch(EUROPE_IMG_URL).then(r => (r.ok ? r.json() : {})).catch(() => ({})),
        fetch(SP_DATA_URL).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
    ]);
    spData = sp || {};
    loadSpLang();
    battle = b || {};
    europeImg = { battle: (eu && eu.battle) || {}, full: (eu && eu.full) || {} };
    units = (raw || []).map(u => {
        u.id = String(u.realId);
        if (u.name) u.name = u.name.replace(/,/g, '');
        // icona giusta anche quando units.json punta a quella di un'altra unità
        const m = String(u.image || '').match(/^(.*thum_)(\d+)(\.\w+)$/i);
        if (m && m[2] !== u.id && /^\d+$/.test(u.id)) u.image = m[1] + u.id + m[3];
        // skill vuote in units.json: si usano quelle dei dati del gioco (in inglese)
        const data = battle[u.id];
        if (data && data.fill) {
            u.skills = u.skills || {};
            Object.keys(data.fill).forEach(type => {
                const f = data.fill[type];
                if (!hasSkillContent(u.skills[type])) u.skills[type] = { name: { en: f.name || '' }, desc: { en: f.desc || '' } };
            });
        }
        return u;
    }).filter(u => u.realId !== undefined && u.realId !== null && u.id !== '');
    units.forEach(u => unitById.set(u.id, u));
    await Promise.race([Promise.all([dbbReady, sphReady]), waitUi(4000)]);
    // l'evocatore si aspetta solo se è in squadra
    if (suIn) await Promise.race([suReady, waitUi(15000)]);
    teamFromUrl();
    if (suHash) suJoin(location.hash.split('=')[1] || '');
    if (!SU) suReady.then(() => { suInit(''); if (pickSlot >= 0) renderPicker(true); });
    sphStarted = true;
    $('impToggle').checked = team.imp;
    if (MS.on) {
        team.enemies = [];
        buildEnemyList();
        await missionStart();
        return;
    }
    setBackground(team.bg);
    buildEnemyList();
    renderEnemyRows();
    sizeScreen();
    setEnemies(team.enemies);
    renderTexts();
    renderAll();
    sizeScreen();
    suAskPlace();
}

function initEvents() {
    // riquadri della battaglia: clic = attacco (sul posto vuoto: scegli un'unità)
    // riquadri: clic = attacco; trascinare verso l'alto = BB (come nel gioco)
    // trascinare verso l'alto = BB; verso il basso = difesa; tenere premuto = BB/SBB/UBB in alto e guida della difesa
    let swipe = null, holdTimer = 0;
    $('teamCards').addEventListener('pointerdown', e => {
        const card = e.target.closest('.bcard[data-act="attack"]');
        clearTimeout(holdTimer);
        if (dbbSt.mode) { swipe = null; dbbPointerDown(e); return; }       // "Attiva il DBB" aperto
        hideHold();
        // unità già usata in questo turno: il riquadro non risponde (niente BB in alto, niente guida)
        if (card && cardLocked(+card.dataset.slot)) { swipe = null; return; }
        swipe = card ? { i: +card.dataset.slot, y: e.clientY, x: e.clientX, used: false, held: false } : null;
        if (!swipe) return;
        const s = swipe;
        holdTimer = setTimeout(() => {
            if (swipe !== s || s.used || cardLocked(s.i)) return;
            s.held = true;
            showHold(s.i, s.x, s.y);
        }, LONG_PRESS);
    });
    window.addEventListener('pointermove', e => {
        if (!swipe || swipe.held) return;
        if (Math.abs(e.clientY - swipe.y) > 12 || Math.abs(e.clientX - swipe.x) > 12) clearTimeout(holdTimer);
    });
    window.addEventListener('pointerup', e => {
        clearTimeout(holdTimer);
        if (dbbSt.mode) { dbbPointerUp(e); return; }
        if (!swipe || swipe.used) { hideHold(); return; }
        const h = $('teamCards').querySelector('.bcard').offsetHeight || 60;
        const dy = e.clientY - swipe.y;
        if (swipe.held) hideHold();
        const dx = e.clientX - swipe.x;
        if (-dx > h * 0.3 && -dx > Math.abs(dy)) {
            // a sinistra = OVER DRIVE (solo con la barra OVERDRIVE piena e se l'unità ha la UBB)
            // (unità legata già in Over Drive: la BB del compagno)
            swipe.used = true;
            if (bondBurstOk(swipe.i, 'bb')) bondedBurst(swipe.i, 'bb');
            else overDrive(swipe.i);
        } else if (-dy > h * 0.3 || (dx > h * 0.3 && -dy > h * 0.15)) {
            swipe.used = true;
            // come nella guida del gioco: con la SBB pronta su = BB e su a destra = SBB; con la UBB pronta su = UBB
            const a = actors[swipe.i];
            const ready = a ? readyKind(a) : '';
            const diag = dx > Math.max(h * 0.25, -dy * 0.55);
            if (diag && bondBurstOk(swipe.i, 'sbb')) bondedBurst(swipe.i, 'sbb');      // SBB del compagno
            else attack(swipe.i, ready === 'sbb' ? (diag ? 'sbb' : 'bb') : true);
        } else if (dy > h * 0.3) {
            swipe.used = true;
            guardUnit(swipe.i);
        } else if (swipe.held) {
            swipe.used = true;      // tenuto premuto senza trascinare: non attacca
        }
    });
    window.addEventListener('pointercancel', () => { clearTimeout(holdTimer); dbbSt.press = null; if (!dbbSt.mode) hideHold(); });
    $('teamCards').addEventListener('contextmenu', e => e.preventDefault());
    $('teamCards').addEventListener('click', e => {
        const card = e.target.closest('[data-slot]');
        if (!card || dbbSt.mode) return;
        if (swipe && swipe.used) { swipe = null; return; }
        swipe = null;
        const i = +card.dataset.slot;
        if (card.dataset.act === 'attack') attack(i, false);
        else if (card.dataset.act === 'pick') openPicker(i);
    });
    // elenco della squadra: cambia, togli, leader, amico
    $('teamEditor').addEventListener('click', e => {
        // Gestisci squadra: bottoni "Cambia leader" / "Cambia posizione" e tocchi sulle unità
        const sq = e.target.closest('[data-sq]');
        if (sq) { squadButton(sq.dataset.sq); return; }
        const spot = e.target.closest('.sq-spot[data-slot]');
        if (spot && !e.target.closest('[data-act], select, .sq-tools')) { squadTap(+spot.dataset.slot); return; }
        const btn = e.target.closest('[data-act]');
        const row = e.target.closest('[data-slot]');
        if (!btn || !row || btn.dataset.act === 'type') return;
        const i = +row.dataset.slot;
        const act = btn.dataset.act;
        if (act === 'pick') { openPicker(i); return; }
        if (act === 'sp') { openSpDialog(i); return; }
        if (act === 'sph') { openSphDialog(i); return; }
        if (act === 'bond') { openBondDialog(i); return; }
        if (act === 'remove') {
            team.slots[i] = null;
            if (team.leader === i) team.leader = -1;
            if (team.friend === i) { team.friend = -1; team.friendSpot = i; }     // il posto dell'amico si ricorda
        } else if (act === 'leader') {
            if (i === team.friend) return;          // l'amico non può essere anche il leader
            team.leader = team.leader === i ? -1 : i;
        } else if (act === 'friend') {
            if (i === team.leader) return;
            team.friend = team.friend === i ? -1 : i;
        }
        renderAll();
    });
    $('teamEditor').addEventListener('change', e => {
        const sel = e.target.closest('select[data-act="type"]');
        const row = e.target.closest('[data-slot]');
        if (!sel || !row || !team.slots[+row.dataset.slot]) return;
        team.slots[+row.dataset.slot].type = sel.value;
        renderAll();
    });
    // campo: numeri dei posti vuoti; clic a sinistra = scegli il nemico più vicino
    // tenendo premuto un nemico o un'unità: l'elenco dei suoi effetti (come nel gioco)
    $('teamScene').addEventListener('pointerdown', e => {
        blSkipClick = false;
        if (e.button > 0 || e.target.closest('button')) return;
        const x0 = e.clientX, y0 = e.clientY;
        clearTimeout(blHold && blHold.timer);
        blHold = {
            x0, y0,
            timer: setTimeout(() => {
                blHold = null;
                const who = actorAt(x0, y0);
                if (!who) return;
                blSkipClick = true;
                openBuffList(who.kind, who.i);
            }, LONG_PRESS)
        };
    });
    const cancelHold = () => { if (blHold) { clearTimeout(blHold.timer); blHold = null; } };
    $('teamScene').addEventListener('pointermove', e => { if (blHold && Math.hypot(e.clientX - blHold.x0, e.clientY - blHold.y0) > 12) cancelHold(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => $('teamScene').addEventListener(ev, cancelHold));
    $('teamScene').addEventListener('contextmenu', e => e.preventDefault());
    $('blBack').addEventListener('click', closeBuffList);
    $('blThumb').addEventListener('error', () => { $('blThumb').hidden = true; });
    $('blPrev').addEventListener('click', () => stepBuffList(-1));
    $('blNext').addEventListener('click', () => stepBuffList(1));
    // niente "trascinamento" delle immagini delle unità (col mouse tenendo premuto)
    $('teamScene').addEventListener('dragstart', e => e.preventDefault());
    $('teamScene').addEventListener('click', e => {
        if (blSkipClick) { blSkipClick = false; return; }
        // elenco degli effetti aperto: toccando un nemico o un'unità si guarda quello (il bersaglio non cambia)
        if (blCur) {
            const who = e.target.closest('button') ? null : actorAt(e.clientX, e.clientY);
            if (who && (who.kind !== blCur.kind || who.i !== blCur.i)) {
                blCur = who;
                blHtml = '';
                $('blBody').scrollTop = 0;
                renderBuffList();
            }
            return;
        }
        const b = e.target.closest('.scene-slot');
        if (b) { openPicker(+b.dataset.slot); return; }
        const r = $('teamScene').getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        if (enemies.some(en => en.aim)) {
            const who = actorAt(e.clientX, e.clientY);
            setTarget(who && who.kind === 'enemy' ? who.i : -1);
            return;
        }
        let best = -1, dist = 0.2;
        enemies.forEach((en, i) => {
            if (en.dead) return;
            const d = Math.hypot(x - en.spot.x, (y - (groundY(en) - 0.08)) * 0.7);
            if (d < dist) { dist = d; best = i; }
        });
        setTarget(best);   // nessun nemico vicino al clic: il mirino si toglie
    });
    // nemici
    // cambia solo il nemico di quella riga (se c'era il mirino resta dov'era; la striscia mostra il nuovo nemico)
    $('enemyRows').addEventListener('change', e => {
        const sel = e.target.closest('.er-select');
        if (!sel) return;
        const i = +sel.dataset.i;
        const ids = enemies.map(x => x.id);
        const tgt = targetIdx;
        ids[i] = sel.value;
        setEnemies(ids);
        if (tgt >= 0 && tgt < enemies.length) setTarget(tgt);
        showEnemyInfo(Math.min(i, enemies.length - 1));
        const again = $('enemyRows').querySelector(`.er-select[data-i="${i}"]`);
        if (again && !matchMedia('(hover: none)').matches) again.focus();
    });
    // icona che non si carica: resta il riquadro scuro
    $('enemyRows').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
    $('enemyCount').addEventListener('change', e => {
        const n = +e.target.value;
        const ids = enemies.map(x => x.id).slice(0, n);
        while (ids.length < n) ids.push(randomEnemyId());
        setEnemies(ids);
    });
    $('enemyRandom').addEventListener('click', () => {
        const n = Math.max(1, enemies.length);
        const ids = [];
        for (let k = 0; k < n; k++) ids.push(randomEnemyId());
        setEnemies(ids);
    });
    $('autoBtn').addEventListener('click', () => setAuto(!autoOn));
    // velocità della battaglia: x1 -> x2 -> x3 -> x1 (resta salvata su questo dispositivo)
    $('speedBtn').addEventListener('click', () => setSpeed(speed % SPEEDS.length + 1));
    setSpeed(speed);
    $('impToggle').addEventListener('change', e => { team.imp = e.target.checked; renderAll(); });
    $('bgBtn').addEventListener('click', () => setBackground(otherBackground()));
    $('dungeonBtn').addEventListener('click', () => setBackground(otherBackground()));
    $('clearBtn').addEventListener('click', () => {
        team.slots = [null, null, null, null, null, null];
        team.leader = team.friend = -1;
        team.friendSpot = -1;
        renderAll();
    });
    $('linkBtn').addEventListener('click', async () => {
        const url = location.origin + teamToUrl(true);
        try { await navigator.clipboard.writeText(url); }
        catch (err) {
            const ta = document.createElement('textarea');
            ta.value = url;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (e2) { /* niente */ }
            ta.remove();
        }
        const btn = $('linkBtn');
        btn.textContent = tx(TT.copied);
        btn.classList.add('is-done');
        setTimeout(() => { btn.textContent = tx(TT.copyLink); btn.classList.remove('is-done'); }, 1800);
    });
    // finestra di scelta delle unità
    $('pickSearch').addEventListener('input', () => renderPicker());
    $('pickRarity').addEventListener('change', () => renderPicker());
    $('pickElements').addEventListener('click', e => {
        const b = e.target.closest('[data-el]');
        if (!b) return;
        pickElement = pickElement === b.dataset.el ? '' : b.dataset.el;
        $('pickElements').querySelectorAll('[data-el]').forEach(x => x.classList.toggle('active', x.dataset.el === pickElement));
        renderPicker();
    });
    $('pickList').addEventListener('click', e => {
        if (e.target.closest('[data-more]')) {
            pickLimit += PICK_PAGE;
            renderPicker(true);
            return;
        }
        const b = e.target.closest('[data-id]');
        if (b) choose(b.dataset.id);
    });
    $('pickClose').addEventListener('click', closePicker);
    $('picker').addEventListener('click', e => { if (e.target === $('picker')) closePicker(); });
    // finestre "Cambio unità" e "Imposta nemici"
    $('teamBtn').addEventListener('click', () => openPageDialog('team'));
    $('enemyBtn').addEventListener('click', () => openPageDialog('enemy'));
    ['teamDialogClose', 'teamDialogDone', 'enemyDialogClose', 'enemyDialogDone'].forEach(id => $(id).addEventListener('click', closePageDialog));
    ['teamDialog', 'enemyDialog'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) closePageDialog(); }));
    // Esc: prima si chiude la scelta dell'unità, poi la finestra
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (sphOpen >= 0) closeSphDialog();
        else if (bondOpen >= 0) closeBondDialog();
        else if (dbbSt.mode) closeDbbMode();
        else if (spOpen >= 0) closeSpDialog();
        else if (pickSlot >= 0) closePicker();
        else if (openDialog) closePageDialog();
        else if (blCur) closeBuffList();
    });
    // la schermata si adatta alla finestra
    window.addEventListener('resize', sizeScreen);
    if ('ResizeObserver' in window) new ResizeObserver(sizeScreen).observe($('teamContent'));
    window.addEventListener('sitelanguagechange', () => {
        renderTexts();
        loadSpLang();
        if (blCur) { blHtml = ''; renderBuffList(); }
        closeDbbMode();
        dbbLayout();
        if (bondOpen >= 0) renderBondDialog();
        renderCards();
        renderEditor();
        renderTotals();
        renderAdvice();
        renderEnemyRows();
        updateTargetInfo();
        if (pickSlot >= 0) renderPicker(true);
        $('pickElements').querySelectorAll('[data-el]').forEach(b => { b.textContent = siteT('element.' + b.dataset.el, b.dataset.el); });
    });
    // bottoni degli elementi nella scelta delle unità
    $('pickElements').innerHTML = ELEMENTS.map(e => `<button type="button" class="pel notranslate" data-el="${e}" style="--el:${ELEMENT_COLORS[e]}">${esc(siteT('element.' + e, e))}</button>`).join('');
    // posti vuoti sul campo: si clicca per aggiungere un'unità
    $('sceneSlots').innerHTML = TEAM_SLOTS.map((s, i) => `<button type="button" class="scene-slot" data-slot="${i}" aria-label="${i + 1}">${i + 1}</button>`).join('');
}

initEvents();
start();
})();
