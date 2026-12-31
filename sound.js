/* ==========================================================================
   MUSICHE E SUONI: solo dentro alla partita, da quando si preme Gioca (missioni della Storia e degli Eventi) a quando si esce.
   Nelle pagine del sito non suona niente.
   I file .mp3 stanno nella cartella Sound del sito. Questo file si carica da solo: lo chiama script.js.
   - Storia ed Eventi chiamano BFSound.begin() quando si preme Gioca e BFSound.end() quando la partita si chiude
   - ogni missione ha la sua musica, quella del gioco (data/sound.json): battaglia, boss, boss che cambia forma
   - i suoni degli attacchi li fa partire fx-engine.js (data/sound-fx.json), tutti gli altri si chiamano con BFSound.se('nome')
   - acceso / spento, volume della musica e degli effetti: nel MENU della battaglia
   Per cambiare un suono basta scrivere un altro nome di file (senza .mp3) qui sotto.
   ========================================================================== */
(function () {
    'use strict';
    const script = document.currentScript;
    const ROOT = new URL('.', (script && script.src) || location.href).href;
    const DIR = ROOT + 'Sound/';

    // suoni: nome usato nel sito -> [file, volume (1 = com'è), millisecondi minimi tra uno e l'altro]
    const SE = {
        tap: ['bf311_se_battle_attack', 1, 60],            // tocco un'unità e attacca
        cutin: ['bf233_se_skill_action', 0.9, 200],        // scena della BB / SBB / UBB
        full: ['bf232_se_skill_max', 0.7, 500],            // barra BB piena
        od1: ['bf307_se_od_invocation_1', 0.9, 200],       // Over Drive
        od2: ['bf307_se_od_invocation_2', 0.75, 200],
        dbbfull: ['DBB_gauge_filled', 0.7, 800],           // cristallo sincro pronto
        dbb: ['DBB_activate', 0.75, 800],                  // Dual Brave Burst
        guard: ['bf249_se_btldecide', 0.8, 60],
        crit: ['bf205_se_critical', 0.45, 90],
        xspark: ['bf313_se_xspark', 0.4, 160],
        cure: ['bf224_se_cure', 0.6, 400],
        buff: ['bf225_se_buff', 0.8, 400],
        debuff: ['bf226_se_debuff', 0.8, 300],
        poison: ['bf235_se_poison', 0.9, 300],
        weak: ['bf236_se_debility', 0.8, 300],
        sick: ['bf237_se_sickness', 0.8, 300],
        injury: ['bf238_se_tired', 0.8, 300],
        curse: ['bf239_se_curse', 0.8, 300],
        paralysis: ['bf240_se_paralysis', 0.8, 300],
        crystal: ['bf227_se_crystal_drop', 0.4, 130],
        zel: ['bf229_se_zell_drop', 0.45, 80],
        karma: ['bf231_se_karma_drop', 0.45, 80],
        item: ['bf230_se_item_drop', 0.8, 200],
        ko: ['bf234_se_death', 0.8, 120],
        kobig: ['bf245_se_death_boss', 1, 300],
        shield: ['bf308_se_barrier_move', 0.7, 300],
        shieldhit: ['bf309_se_barrier_defense', 0.5, 140],
        shieldbreak: ['bf310_se_barrier_break', 0.8, 200],
        cast: ['bf303_se_magic', 0.8, 250],                // un boss usa un'abilità
        summon: ['bf303_se_magic', 1, 400],
        form: ['bf251_se_whiteout', 0.9, 600],             // un boss cambia forma
        revive: ['bf507_se_revival', 0.9, 400],
        chest: ['bf244_se_treasure_open', 1, 60],
        catch: ['bf246_se_unit_get', 1, 200],              // la luce della cattura arriva al cavaliere
        get1: ['bf114_zin_unit_get1', 1, 200],             // catture: fino a 2 stelle, 3, 4, da 5 in su
        get2: ['bf114_zin_unit_get1', 1, 200],
        get3: ['bf116_zin_unit_get3', 1, 200],
        get4: ['bf118_zin_unit_get5_2', 0.8, 200],
        warn: ['bf124_zin_Warning_boss', 1.2, 300],
        start: ['bf103_zin_quest_start', 0.9, 300],
        clear: ['bf104_zin_quest_clear_ff', 0.95, 300],
        lose: ['bf105_zin_game_over', 1, 300],
        arenastart: ['bf107_zin_arena_start', 0.8, 300],
        arenawin: ['bf108_zin_arena_win', 0.85, 300],
        arenalose: ['bf109_zin_arena_lose', 0.9, 300],
        ok: ['bf300_se_action', 0.6, 60],                  // pulsanti della battaglia
        no: ['bf301_se_cancel', 0.8, 60]
    };
    const SE_ALL = 0.6;           // tutti gli effetti insieme, rispetto alla musica
    const FX_VOL = 0.5;           // suoni degli attacchi (sono tanti insieme)
    const MAX_VOICES = 20;        // suoni al massimo nello stesso momento
    const PREF = 'bf_sound_game';

    /* ---------- la battaglia è in un riquadro: suona la pagina che la contiene, già sbloccata dal tocco su Gioca ---------- */
    const mainPage = () => { try { return window.parent !== window && window.parent.document ? window.parent : null; } catch (err) { return null; } };
    const Q = Array.isArray(window.BFSoundQ) ? window.BFSoundQ : [];
    const open = api => {
        window.BFSound = api;
        window.BFSoundQ = { push: fn => { try { fn(api); } catch (err) { console.warn('suoni:', err); } } };
        Q.splice(0).forEach(window.BFSoundQ.push);
    };
    const top = mainPage();
    if (top) {
        let n = 0;
        const wait = () => {
            let api = null;
            try { api = top.BFSound; } catch (err) { /* pagina principale non raggiungibile */ }
            if (api && api.child) { api.child(window); open(api); return; }
            if (++n < 60) setTimeout(wait, 50); else engine();
        };
        wait();
        return;
    }
    engine();

    function engine() {
        /* ---------- preferenze ---------- */
        const prefs = { on: true, m: 0.6, s: 0.7 };
        try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF) || '{}')); } catch (err) { /* memoria del browser non disponibile */ }
        const savePrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (err) { /* idem */ } };
        const curve = v => v * v;           // il volume si sente crescere in modo regolare

        /* ---------- motore ---------- */
        const AC = window.AudioContext || window.webkitAudioContext;
        let ctx = null, busM = null, busS = null, primed = false, sleeping = 0;
        let inGame = false;                 // vero solo durante una partita
        const ready = () => !!ctx && ctx.state === 'running';
        function make() {
            if (ctx || !AC) return ctx;
            try { ctx = new AC({ latencyHint: 'interactive' }); } catch (err) { try { ctx = new AC(); } catch (err2) { return null; } }
            const limit = ctx.createDynamicsCompressor();       // tanti colpi insieme non gracchiano
            limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.18;
            limit.connect(ctx.destination);
            busM = ctx.createGain(); busS = ctx.createGain();
            busM.connect(limit); busS.connect(limit);
            volumes(true);
            ctx.onstatechange = () => { if (ready()) apply(); };
            return ctx;
        }
        function volumes(now) {
            if (!ctx) return;
            [[busM, prefs.on ? curve(prefs.m) : 0], [busS, prefs.on ? curve(prefs.s) * SE_ALL : 0]].forEach(([b, v]) => {
                const t = ctx.currentTime;
                b.gain.cancelScheduledValues(t);
                if (now) b.gain.value = v; else { b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(v, t + 0.12); }
            });
        }
        // chiamata dentro un tocco o un clic: da qui in poi il browser lascia suonare. Fuori dalla partita non fa niente
        function wake() {
            if (!inGame || !prefs.on || !make()) return;
            if (!primed) {
                primed = true;
                try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (err) { /* niente */ }
            }
            if (!ready() && !document.hidden) { const p = ctx.resume(); if (p && p.then) p.then(() => { if (ready()) apply(); }).catch(() => {}); }
        }
        const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
        const listen = w => GESTURES.forEach(e => w.addEventListener(e, wake, { capture: true, passive: true }));
        listen(window);
        // pagina nascosta (altra scheda, telefono bloccato): silenzio, poi riprende da dov'era
        const eyes = () => {
            if (!ctx) return;
            if (document.hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); }
            else if (inGame && prefs.on) ctx.resume().catch(() => {});
        };
        document.addEventListener('visibilitychange', eyes);
        window.addEventListener('pageshow', e => { if (e.persisted) eyes(); });
        // comincia una partita (dentro al clic su Gioca) / la partita si chiude: silenzio e motore fermo
        function begin() {
            clearTimeout(sleeping);
            inGame = true;
            sounding.forEach(stopVoice);
            volumes(true);
            wake();
        }
        function end() {
            inGame = false;
            release('battle');
            if (!ctx) return;
            const t = ctx.currentTime;
            busS.gain.cancelScheduledValues(t);
            busS.gain.setValueAtTime(busS.gain.value, t);
            busS.gain.linearRampToValueAtTime(0, t + 0.3);
            clearTimeout(sleeping);
            sleeping = setTimeout(() => { if (inGame) return; sounding.forEach(stopVoice); songs.clear(); ctx.suspend().catch(() => {}); }, 800);
        }

        /* ---------- file ---------- */
        const path = n => DIR + n.split('/').map(encodeURIComponent).join('/') + '.mp3';
        const decode = data => new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
        const fetchBuf = n => fetch(path(n)).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.arrayBuffer(); }).then(decode);
        const small = new Map(), smallNow = new Map();           // suoni: restano in memoria
        const load = n => {
            if (!small.has(n)) small.set(n, fetchBuf(n).then(b => { smallNow.set(n, b); return b; }).catch(() => null));
            return small.get(n);
        };
        const songs = new Map(), SONGS = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) ? 2 : 3;      // musiche: solo le ultime
        const loadSong = n => {
            let p = songs.get(n);
            if (p) songs.delete(n); else p = fetchBuf(n).catch(() => { songs.delete(n); return null; });
            songs.set(n, p);
            for (const k of songs.keys()) { if (songs.size <= SONGS) break; if (!cur || k !== cur.name) songs.delete(k); }
            return p;
        };
        // dove ricomincia il giro: si tolgono i silenzi all'inizio e alla fine del file, così il giro non ha buchi
        const loops = new WeakMap();
        function loopOf(b) {
            let l = loops.get(b);
            if (l) return l;
            const c = b.getChannelData(0), d = b.numberOfChannels > 1 ? b.getChannelData(1) : c, r = b.sampleRate, n = c.length;
            const loud = i => Math.abs(c[i]) > 0.002 || Math.abs(d[i]) > 0.002;
            let a = 0, z = n - 1;
            while (a < n / 3 && !loud(a)) a++;
            while (z > n / 2 && !loud(z)) z--;
            const tail = (n - z) / r;
            l = [a / r > 0.3 ? a / r - 0.05 : a / r, Math.min(b.duration, (z + 1) / r + (tail > 0.4 ? 0.35 : 0))];      // finale sfumato: un respiro prima di ricominciare
            loops.set(b, l);
            return l;
        }

        /* ---------- dati ---------- */
        let info = null, infoP = null;
        const json = f => fetch(ROOT + 'data/' + f).then(r => (r.ok ? r.json() : null)).catch(() => null);
        const data = () => infoP || (infoP = json('sound.json').then(d => { info = d || { n: [], g: [], m: {}, x: {}, e: {} }; info.at = new Map(info.n.map((n, i) => [n, i])); return info; }));

        /* ---------- musica ---------- */
        const owners = {};                 // chi -> { name, fade }
        let cur = null, asked = 0, waiting = null;
        function stopCur(fade) {
            if (!cur) return;
            const c = cur, t = ctx.currentTime, f = Math.max(0.03, fade);
            cur = null;
            try {
                c.g.gain.cancelScheduledValues(t);
                c.g.gain.setValueAtTime(c.g.gain.value, t);
                c.g.gain.linearRampToValueAtTime(0, t + f);
                c.src.stop(t + f + 0.05);
            } catch (err) { /* già ferma */ }
        }
        function playSong(b, w) {
            const loop = loopOf(b), i = info.at.get(w.name), v = i === undefined ? 0.7 : (info.g[i] || 1);
            const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
            src.buffer = b;
            src.loop = true;
            src.loopStart = loop[0];
            src.loopEnd = loop[1];
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(v, t + 0.05);
            src.connect(g).connect(busM);
            src.start(t, loop[0]);
            cur = { name: w.name, src, g };
        }
        function apply() {
            const w = prefs.on && inGame ? owners.battle : null, name = (w && w.name) || null;
            if (!ready()) return;
            if (cur && cur.name === name) { asked++; waiting = null; return; }
            if (!name) { asked++; waiting = null; stopCur((w && w.fade) || 0.5); return; }
            if (waiting === name) return;
            const my = ++asked;
            waiting = name;
            Promise.all([loadSong(name), data()]).then(([b]) => {
                if (my !== asked) return;
                waiting = null;
                if (!b) { stopCur(0.4); return; }
                if (!ready() || !inGame) return;
                stopCur(w.fade || 0.6);
                playSong(b, w);
            });
        }
        /* musica di "who" (sempre 'battle'). name = null: silenzio.
           o = { fade: secondi, after: aspetta la fine del brano corto che sta suonando } */
        const bells = {};                   // brani corti (inizio, vittoria...) in corso
        let soonT = 0;
        const soon = () => { clearTimeout(soonT); soonT = setTimeout(apply, 0); };
        function music(who, name, o) {
            o = o || {};
            clearTimeout(gone[who]);
            const b = bells[who];
            if (b) {
                if (o.after && b.end > performance.now()) { b.next = name; return; }
                clearTimeout(b.timer);
                hush(b);
                delete bells[who];
            }
            const old = owners[who];
            if (old && old.name === name) return;
            owners[who] = { name: name || null, fade: o.fade };
            soon();
        }
        const gone = {};
        function release(who, late) {
            clearTimeout(gone[who]);
            const go = () => {
                if (bells[who]) { clearTimeout(bells[who].timer); hush(bells[who]); delete bells[who]; }
                if (!owners[who]) return;
                delete owners[who];
                soon();
            };
            if (late) gone[who] = setTimeout(go, late); else go();
        }
        const hush = b => { if (b && b.voice) { try { const t = ctx.currentTime; b.voice.g.gain.cancelScheduledValues(t); b.voice.g.gain.setValueAtTime(b.voice.g.gain.value, t); b.voice.g.gain.linearRampToValueAtTime(0, t + 0.3); b.voice.src.stop(t + 0.35); } catch (err) { /* già finito */ } } };
        // brano corto (inizio missione, vittoria...): la musica tace, poi parte "next" (se c'è)
        function jingle(who, key, next, o) {
            music(who, null, { fade: (o && o.fade) || 0.25 });
            clearTimeout(gone[who]);
            const def = SE[key] || [key, 1, 0], b = bells[who] = { next, end: performance.now() + 6000, timer: 0, voice: null };
            const then = () => { if (bells[who] !== b) return; delete bells[who]; if (b.next !== undefined && b.next !== null) music(who, b.next); };
            if (!prefs.on || !make()) { b.end = 0; b.timer = setTimeout(then, 0); return; }
            b.timer = setTimeout(then, 6000);
            load(def[0]).then(buf => {
                if (bells[who] !== b) return;
                clearTimeout(b.timer);
                if (!buf || !ready()) { b.end = 0; then(); return; }
                b.voice = fire(buf, def[1]);
                b.end = performance.now() + buf.duration * 1000 - 250;
                b.timer = setTimeout(then, Math.max(0, buf.duration * 1000 - 250));
            });
        }

        // musica più bassa per qualche secondo (WARNING di un boss con la stessa musica)
        let ducked = 0;
        function duck(sec) {
            if (!ctx || !prefs.on) return;
            const t = ctx.currentTime, v = curve(prefs.m);
            clearTimeout(ducked);
            busM.gain.cancelScheduledValues(t);
            busM.gain.setValueAtTime(busM.gain.value, t);
            busM.gain.linearRampToValueAtTime(v * 0.4, t + 0.15);
            ducked = setTimeout(volumes, sec * 1000);
        }
        // scarica prima una musica che servirà tra poco (il boss)
        const ahead = n => { if (n && prefs.on && ready()) loadSong(n); };

        /* ---------- effetti sonori ---------- */
        const lastAt = new Map();
        const sounding = new Set();         // suoni in corso
        function stopVoice(v) { sounding.delete(v); try { v.src.stop(); } catch (err) { /* già finito */ } }
        function fire(b, v) {
            const src = ctx.createBufferSource(), g = ctx.createGain();
            src.buffer = b;
            g.gain.value = v;
            src.connect(g).connect(busS);
            const x = { src, g };
            sounding.add(x);
            src.onended = () => { sounding.delete(x); g.disconnect(); };
            src.start();
            return x;
        }
        // o = { v: volume, gap: millisecondi minimi dall'ultimo uguale, late: dopo quanti ms } ; ritorna true se il suono parte
        function se(key, o) {
            if (!inGame || !prefs.on || prefs.s <= 0 || !ready() || document.hidden) return false;
            o = o || {};
            if (o.late) { setTimeout(() => se(key, Object.assign({}, o, { late: 0 })), o.late); return true; }
            const def = SE[key] || [key, FX_VOL, 42], name = def[0], now = performance.now();
            if (now - (lastAt.get(name) || -1e9) < (o.gap === undefined ? def[2] : o.gap)) return false;
            if (sounding.size >= MAX_VOICES) return false;
            lastAt.set(name, now);
            const v = def[1] * (o.v === undefined ? 1 : o.v), b = smallNow.get(name);
            if (log) log.push([Math.round(now), key]);
            if (b) fire(b, v);
            else load(name).then(x => { if (x && inGame && ready() && performance.now() - now < 300) fire(x, v); });
            return true;
        }
        let log = null;
        // scarica prima i suoni che servono tra poco
        function preload(list) {
            if (!inGame || !prefs.on || !make()) return;
            const l = list.map(k => (SE[k] ? SE[k][0] : k)).filter((n, i, a) => a.indexOf(n) === i && !small.has(n));
            const step = () => { l.splice(0, 4).forEach(load); if (l.length) setTimeout(step, 180); };
            step();
        }
        const BATTLE_SE = Object.keys(SE).filter(k => !/^arena/.test(k));

        /* ---------- quale musica va dove (data/sound.json) ---------- */
        const pick = (d, i) => (i === undefined || i === null ? null : d.n[i]);
        // battaglia di una missione della Storia (id) o di un evento (event + id della missione, se c'è): [battaglia, boss, altre forme]
        const battle = (id, event) => data().then(d => {
            const l = d.m[id] || (event && d.e[event] && d.e[event].slice(1)) || [d.at.get('bf010_map_grass'), d.at.get('bf006_btl_boss')];
            return { battle: pick(d, l[0]), boss: pick(d, l[1]), forms: (d.x[id] || []).map(i => pick(d, i)) };
        });

        /* ---------- testi ---------- */
        const LANGS = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
        const lang = () => { const k = LANGS.indexOf(window.SiteLang ? window.SiteLang.get() : 'it'); return k < 0 ? 1 : k; };
        const T = {
            on: ['Audio acceso', 'Sound on', 'Sonido activado', 'Son activé', '声音已开启', 'サウンド オン'],
            off: ['Audio spento', 'Sound off', 'Sonido desactivado', 'Son désactivé', '声音已关闭', 'サウンド オフ'],
            music: ['Musica', 'Music', 'Música', 'Musique', '音乐', '音楽'],
            se: ['Effetti', 'Effects', 'Efectos', 'Effets', '音效', '効果音']
        };
        const t = k => T[k][lang()];

        /* ---------- comandi: accendi / spegni e volumi (nel MENU della battaglia) ---------- */
        const boxes = [];
        const views = () => { for (let i = boxes.length - 1; i >= 0; i--) if (boxes[i].el.isConnected) boxes[i].sync(); else if (boxes[i].seen) boxes.splice(i, 1); };
        const watch = (el, sync) => { boxes.push({ el, sync: () => { sync(); }, seen: false }); setTimeout(() => boxes.forEach(b => { if (b.el === el) b.seen = true; }), 1000); sync(); };
        function setPref(k, v) {
            prefs[k] = v;
            savePrefs();
            if (k === 'on') {
                clearTimeout(sleeping);
                if (v) { wake(); volumes(); if (ready()) apply(); }
                else if (ctx) { volumes(); if (cur) stopCur(0.15); asked++; waiting = null; sleeping = setTimeout(() => { if (!prefs.on && ctx) ctx.suspend().catch(() => {}); }, 400); }
            } else {
                if (!prefs.on && v > 0) { setPref('on', true); return; }
                volumes();
            }
            views();
        }
        function controls(box) {
            style(box.ownerDocument);
            box.classList.add('bf-snd', 'notranslate');
            box.innerHTML = `<button type="button" class="bf-snd-on" role="switch"><span class="bf-snd-dot"></span><b></b></button>
                <label class="bf-snd-row"><span data-k="music"></span><input type="range" min="0" max="100" step="1" data-v="m"></label>
                <label class="bf-snd-row"><span data-k="se"></span><input type="range" min="0" max="100" step="1" data-v="s"></label>`;
            const on = box.querySelector('.bf-snd-on'), ins = [...box.querySelectorAll('input')];
            on.addEventListener('click', () => setPref('on', !prefs.on));
            ins.forEach(i => {
                i.addEventListener('input', () => setPref(i.dataset.v, i.value / 100));
                i.addEventListener('change', () => { if (i.dataset.v === 's') se('tap', { gap: 0 }); });
            });
            watch(box, () => {
                on.setAttribute('aria-checked', prefs.on);
                on.querySelector('b').textContent = t(prefs.on ? 'on' : 'off');
                box.classList.toggle('is-off', !prefs.on);
                box.querySelectorAll('[data-k]').forEach(s => { s.textContent = t(s.dataset.k); });
                ins.forEach(i => { const v = Math.round(prefs[i.dataset.v] * 100); if (+i.value !== v) i.value = v; i.style.setProperty('--v', v + '%'); i.setAttribute('aria-label', t(i.dataset.v === 'm' ? 'music' : 'se')); });
            });
            return box;
        }

        /* ---------- stile ---------- */
        function style(doc) {
            if (doc.getElementById('bf-snd-style')) return;
            const s = doc.createElement('style');
            s.id = 'bf-snd-style';
            s.textContent = `
            .bf-snd { display: grid; gap: 12px; }
            .bf-snd-on { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; text-align: left; }
            .bf-snd-on b { font-weight: 600; }
            .bf-snd-dot { position: relative; flex: 0 0 auto; width: 44px; height: 24px; border-radius: 12px; background: #d4af37; transition: background 0.18s; }
            .bf-snd-dot::after { content: ''; position: absolute; top: 3px; left: 23px; width: 18px; height: 18px; border-radius: 50%; background: #111; transition: left 0.18s; }
            .bf-snd.is-off .bf-snd-dot { background: #555; } .bf-snd.is-off .bf-snd-dot::after { left: 3px; background: #ddd; }
            .bf-snd-row { display: grid; grid-template-columns: 74px 1fr; align-items: center; gap: 10px; }
            .bf-snd.is-off .bf-snd-row { opacity: 0.5; }
            .bf-snd input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; min-width: 0; height: 28px; margin: 0; background: none; cursor: pointer; }
            .bf-snd input::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, #d4af37 var(--v, 50%), #3a3a3a var(--v, 50%)); }
            .bf-snd input::-moz-range-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, #d4af37 var(--v, 50%), #3a3a3a var(--v, 50%)); }
            .bf-snd input::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%; background: #fff3c4; border: 2px solid #d4af37; }
            .bf-snd input::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: #fff3c4; border: 2px solid #d4af37; }
            .ms-panel .bf-snd { width: min(100%, 320px); margin: 4px auto 16px; padding: 12px 14px; box-sizing: border-box; background: rgba(0,0,0,0.35); border: 1px solid rgba(212,175,55,0.35); border-radius: 10px; color: #eee; font-size: 0.92rem; text-align: left; }`;
            doc.head.appendChild(s);
        }

        /* ---------- il riquadro della battaglia ---------- */
        function child(w) {
            listen(w);
            // "Riprova": la pagina della battaglia ricomincia. Se entro un attimo non riparte, silenzio
            w.addEventListener('pagehide', () => release('battle', 1500));
        }

        const api = {
            begin, end, music, release, jingle, duck, ahead, se, preload, battle, controls, child, preloadBattle: () => preload(BATTLE_SE),
            // per le prove
            state: () => ({ ctx: ctx && ctx.state, inGame, name: cur && cur.name, waiting, owners: JSON.parse(JSON.stringify(owners)), voices: sounding.size, prefs: Object.assign({}, prefs) }),
            log: on => { log = on ? [] : null; return log; }, get heard() { return log; }
        };
        // la pagina della battaglia aperta da sola, senza la Storia o gli Eventi intorno: è già una partita (parte al primo tocco)
        if (document.documentElement.classList.contains('is-mission')) begin();
        open(api);
    }
})();
