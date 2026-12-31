/* ==========================================================================
   STORIA: i tre capitoli (Grand Gaia, Ishgria, Casa dell'evocatore)
   - in alto i capitoli; in ogni capitolo le regioni (Mistral, Cordelica...);
   - cliccando una regione si vedono le sue aree, i dungeon e tutte le missioni
     (energia, battaglie, EXP, Zel, Karma, ricompensa, boss, catture, oggetti)
     e si possono leggere le scene della storia (i dialoghi del gioco);
   - l'indirizzo ricorda dove sei: story.html#ishgria oppure story.html#ishgria/11
     (capitolo/regione), così il link porta lì e "indietro" funziona;
   - frecce sinistra/destra sui capitoli per passare da uno all'altro;
   - le immagini dei capitoli cambiano con la lingua (img/Map/..._<lingua>.png);
   - in ogni regione i boss (dei, demoni...) con la loro animazione presa dai
     file del gioco (cgg + cgs, come le unità): data/story/monsters.json e
     img/Monster/monster_anime_<id>.png;
   - cliccando un'unità (boss, catture, ricompense) la sua scheda si apre qui
     sopra, senza lasciare la Storia: è la pagina delle unità dentro una
     finestra (library-unit.html?embed=1); chiudendola si torna dov'eri;
   - "Vita e abilità" (nelle missioni e nelle schede dei boss) apre la scheda
     del boss in una finestra: statistiche, stati, abilità con quando le usa.
     Dati veri del gioco dove ci sono (missioni registrate nel 2014); le
     abilità sono dati nostri ("fx": colpi, elemento, stati, potenziamenti...)
     che il sito scrive nelle 6 lingue.
   Dati: data/story/index.json (capitoli e regioni) e data/story/land-<id>.json
   (una regione: aree, dungeon, missioni, scene, boss, catture e oggetti).
   I testi del gioco sono in inglese (come nel gioco): con un'altra lingua li
   traduce Google, come il resto del sito. Le nostre scritte (etichette, "Boss",
   "Boss finale"...) sono già tradotte da noi e hanno "notranslate", così Google
   non le cambia (es. non scrive "Capo" al posto di "Boss").
   ========================================================================== */
(function () {
    const DATA = '../data/story/';
    const IMG_BG = '../img/Arena Battle/';
    const IMG_ITEM = '../img/Item/';
    const IMG_MONEY = '../img/Money/';
    const IMG_MON = '../img/Monster/';
    const IMG_GEM = '../img/gem/gem.png';

    const tabs = Array.from(document.querySelectorAll('.story-tab'));
    if (!tabs.length) return;
    const ids = tabs.map(t => t.dataset.chapter);

    let index = null;                 // data/story/index.json
    const lands = new Map();          // id regione -> Promise(dati)
    let current = { chapter: ids[0], land: null };

    const T = (key, vars) => (window.SiteLang && window.SiteLang.t ? window.SiteLang.t(key, vars) : key);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fmt = n => Number(n || 0).toLocaleString((window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it');

    /* ---------- immagini dei capitoli nella lingua del sito ----------
       In img/Map c'è l'immagine normale (es. areaselect_ishgria_btn.png) e, per
       le lingue che hanno il nome scritto diverso, una copia tradotta che finisce
       con _<lingua>.png (es. areaselect_ishgria_btn_ja.png).
       Qui sotto le lingue che hanno la copia: per le altre resta quella normale. */
    const TAB_IMG_LANGS = {
        'areaselect_grandgaia_btn': ['ja', 'zh-CN'],
        'areaselect_ishgria_btn': ['ja', 'zh-CN'],
        'areaselect_house_evocator_btn': ['en', 'es', 'fr', 'zh-CN', 'ja']
    };
    function tabImages() {
        const lang = (window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it';
        document.querySelectorAll('.story-tab-img').forEach(img => {
            if (!img.dataset.base) img.dataset.base = img.getAttribute('src').replace(/\.png$/, '');
            const base = img.dataset.base;
            const langs = TAB_IMG_LANGS[base.split('/').pop()] || [];
            const want = base + (langs.includes(lang) ? '_' + lang : '') + '.png';
            if (img.getAttribute('src') === want) return;
            // se la copia tradotta manca, si torna a quella normale
            img.onerror = () => { img.onerror = null; img.setAttribute('src', base + '.png'); };
            img.setAttribute('src', want);
        });
    }
    tabImages();

    /* ---------- nomi nella lingua del sito ----------
       I file della Storia hanno "tr": per ogni lingua i nomi di unità (u, per id),
       dungeon (d), missioni (m), oggetti (i) e un elenco "nome inglese -> nome" (n).
       Se manca la traduzione resta il nome ufficiale inglese del gioco. */
    let idxTr = {}, curTr = {}, nameRe = null, curLandId = null;
    const siteLang = () => (window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it';
    function setTr(land) {
        curTr = (land && land.tr && land.tr[siteLang()]) || {};
        const keys = Object.keys(curTr.n || {}).filter(k => k.length > 3).sort((a, b) => b.length - a.length);
        nameRe = keys.length ? new RegExp('(^|[^\\w])(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w])', 'g') : null;
    }
    const trName = s => (s && curTr.n && curTr.n[s]) || s;
    const trU = u => (u && u.id && curTr.u && curTr.u[u.id]) || trName(u && u.name);
    const trI = it => (it && it.id && curTr.i && curTr.i[it.id]) || trName(it && it.name);
    const trM = m => (m && curTr.m && curTr.m[m.id]) || (m && m.name);
    const trD = d => (d && curTr.d && curTr.d[d.id]) || (d && d.name);
    const trIdx = s => { const t = idxTr[siteLang()]; return (t && t.n && t.n[s]) || s; };

    function loadIndex() {
        if (!index) index = fetch(DATA + 'index.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { idxTr = j.tr || {}; return j; });
        return index;
    }
    function loadLand(id) {
        if (!lands.has(id)) {
            const p = fetch(DATA + 'land-' + id + '.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
            p.catch(() => lands.delete(id));
            lands.set(id, p);
        }
        return lands.get(id);
    }

    /* ---------- indirizzo ---------- */
    function readHash() {
        const h = decodeURIComponent(location.hash.slice(1)).split('/');
        const chapter = ids.includes(h[0]) ? h[0] : ids[0];
        const land = h[1] && /^\d+$/.test(h[1]) ? Number(h[1]) : null;
        return { chapter, land };
    }
    function writeHash(state) {
        const h = '#' + state.chapter + (state.land ? '/' + state.land : '');
        if (location.hash !== h) {
            try { history.pushState(null, '', h); } catch (err) { location.hash = h; }
        }
    }

    /* ---------- capitoli ---------- */
    function show(state, writeUrl) {
        current = state;
        tabs.forEach(t => {
            const on = t.dataset.chapter === state.chapter;
            t.classList.toggle('active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
        });
        document.querySelectorAll('.story-chapter').forEach(c => { c.hidden = c.id !== 'chapter-' + state.chapter; });
        if (writeUrl) writeHash(state);
        const box = document.querySelector('.story-content');
        if (writeUrl && box) box.scrollTop = 0;
        render();
    }

    tabs.forEach((t, i) => {
        t.addEventListener('click', () => show({ chapter: t.dataset.chapter, land: null }, true));
        t.addEventListener('keydown', e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
            next.focus();
            show({ chapter: next.dataset.chapter, land: null }, true);
        });
    });

    function view() {
        return document.querySelector('#chapter-' + current.chapter + ' .story-view');
    }

    function render() {
        const box = view();
        if (!box) return;
        box.innerHTML = '<p class="story-loading notranslate">' + esc(T('story.loading')) + '</p>';
        const state = current;
        loadIndex().then(idx => {
            if (state !== current) return;
            const chap = idx.chapters.find(c => c.id === state.chapter);
            if (!chap) { box.innerHTML = ''; return; }
            if (state.land && chap.lands.some(l => l.id === state.land)) {
                return loadLand(state.land).then(land => {
                    if (state !== current) return;
                    renderLand(box, chap, land);
                });
            }
            renderLands(box, chap);
        }).catch(() => {
            if (state === current) box.innerHTML = '<p class="story-error notranslate">' + esc(T('story.error')) + '</p>';
        });
    }

    /* ---------- elenco delle regioni di un capitolo ---------- */
    function renderLands(box, chap) {
        let html = '<div class="story-lands">';
        chap.lands.forEach((l, i) => {
            const bg = l.bg ? ' style="background-image:linear-gradient(180deg, rgba(0,0,0,0.25), rgba(0,0,0,0.85)), url(&quot;' + esc(IMG_BG + l.bg) + '&quot;)"' : '';
            html += '<button type="button" class="story-land" data-land="' + l.id + '"' + bg + '>' +
                '<span class="story-land-num notranslate">' + (i + 1) + '</span>' +
                '<span class="story-land-name notranslate">' + esc(trIdx(l.name)) + '</span>' +
                (l.desc ? '<span class="story-land-desc">' + esc(l.desc) + '</span>' : '') +
                (l.finalBoss && l.finalBoss.length ? '<span class="story-land-boss"><span class="story-land-boss-label notranslate">' + esc(T('story.finalBoss')) + '</span> <b class="notranslate">' + esc(l.finalBoss.map(trIdx).join(' · ')) + '</b></span>' : '') +
                '<span class="story-land-stats">' +
                stat(T('story.dungeons'), l.dungeons) + stat(T('story.missions'), l.missions) + stat(T('story.scenes'), l.scenes) +
                '</span></button>';
        });
        html += '</div>';
        box.innerHTML = html;
        box.querySelectorAll('.story-land').forEach(b => b.addEventListener('click', () => {
            show({ chapter: current.chapter, land: Number(b.dataset.land) }, true);
        }));
    }
    function stat(label, n) {
        return '<span class="story-stat notranslate"><b>' + fmt(n) + '</b> ' + esc(label) + '</span>';
    }

    /* ---------- una regione: aree, dungeon, missioni, scene ---------- */
    function renderLand(box, chap, land) {
        setTr(land);
        curLandId = land.id;
        const sceneBtn = (file, fallback) => {
            const sc = land.scenes[file];
            if (!sc) return '';
            const title = sc.title || fallback || '';
            return '<button type="button" class="story-scene-btn" data-scene="' + esc(file) + '" data-fallback="' + esc(fallback || '') + '">' +
                '<span class="story-scene-icon" aria-hidden="true">&#10070;</span>' +
                '<span class="story-scene-text"><span class="story-scene-label notranslate">' + esc(T('story.read')) + '</span>' +
                (title ? '<span class="story-scene-title">' + esc(title) + '</span>' : '') + '</span></button>';
        };
        const bg = land.bg ? ' style="background-image:linear-gradient(180deg, rgba(0,0,0,0.2), rgba(0,0,0,0.9)), url(&quot;' + esc(IMG_BG + land.bg) + '&quot;)"' : '';
        let html = '<button type="button" class="story-back notranslate">&larr; ' + esc(T('story.back')) + '</button>';
        html += '<header class="story-land-head"' + bg + '>' +
            '<h3 class="notranslate">' + esc(trName(land.name)) + '</h3>' +
            (land.desc ? '<p>' + esc(land.desc) + '</p>' : '') + '</header>';
        if (land.open && land.open.length) {
            html += '<div class="story-scenes story-intro"><h4 class="notranslate">' + esc(T('story.intro')) + '</h4>' + land.open.map(f => sceneBtn(f, trName(land.name))).join('') + '</div>';
        }
        if (land.bosses && land.bosses.length) {
            const fin = land.bosses.filter(b => b.final), other = land.bosses.filter(b => !b.final);
            html += '<section class="story-bosses"><h4 class="notranslate">' + esc(T('story.bosses')) + '</h4>';
            html += '<div class="story-boss-list is-final">' + fin.map(b => bossCard(b, land)).join('') + '</div>';
            if (other.length) html += '<h5 class="story-bosses-sub notranslate">' + esc(T('story.otherBosses')) + '</h5><div class="story-boss-list">' + other.map(b => bossCard(b, land)).join('') + '</div>';
            html += '</section>';
        }
        land.areas.forEach(area => {
            html += '<section class="story-area">';
            if (land.areas.length > 1 || area.name !== land.name) html += '<h4 class="story-area-name notranslate">' + esc(area.name) + '</h4>';
            if (area.desc) html += '<p class="story-area-desc">' + esc(area.desc) + '</p>';
            if (area.open && area.open.length) html += '<div class="story-scenes">' + area.open.map(f => sceneBtn(f, area.name)).join('') + '</div>';
            (area.dungeons || []).forEach(d => { html += dungeonHtml(d, sceneBtn); });
            html += '</section>';
        });
        box.innerHTML = html;
        box.querySelector('.story-back').addEventListener('click', () => show({ chapter: current.chapter, land: null }, true));
        box.querySelectorAll('.story-scene-btn').forEach(b => b.addEventListener('click', () => openScene(land, b.dataset.scene, b.dataset.fallback)));
        // i boss: si disegnano subito quelli in alto, quelli nelle missioni quando si apre il dungeon
        box.querySelectorAll('.story-bosses canvas.story-mon').forEach(mountMonster);
        box.querySelectorAll('.story-dungeon').forEach(det => det.addEventListener('toggle', () => {
            if (det.open) det.querySelectorAll('canvas.story-mon').forEach(mountMonster);
        }));
        // forme dello stesso boss (es. Karna Masta)
        box.querySelectorAll('.story-boss-form').forEach(b => b.addEventListener('click', () => {
            const card = b.closest('.story-boss');
            card.querySelectorAll('.story-boss-form').forEach(x => {
                const on = x === b;
                x.classList.toggle('active', on);
                x.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const old = card.querySelector('canvas.story-mon');
            if (!old || old.dataset.mon === b.dataset.mon) return;
            const c = old.cloneNode(false);
            c.dataset.mon = b.dataset.mon;
            delete c.dataset.ready;
            old.replaceWith(c);
            mountMonster(c);
        }));
        // "Gioca": la battaglia della missione (con la squadra di Crea il team), sopra la Storia
        box.querySelectorAll('.story-play-btn').forEach(b => b.addEventListener('click', () => openBattle(b.dataset.play, b)));
        // "Vita e abilità": la scheda del boss in una finestra
        box.querySelectorAll('.story-fight-btn').forEach(b => b.addEventListener('click', () => {
            const m = missionOf(land, b.dataset.dungeon, b.dataset.mission);
            if (!m || !m.fight) return;
            let dName = '';
            land.areas.forEach(a => (a.dungeons || []).forEach(d => { if (String(d.id) === String(b.dataset.dungeon)) dName = trD(d); }));
            openFight(m, dName, b.dataset.boss || '');
        }));
        // "Dove": apre il dungeon dove si combatte il boss
        box.querySelectorAll('.story-boss-go').forEach(b => b.addEventListener('click', () => {
            const det = box.querySelector('#story-dg-' + b.dataset.dungeon);
            if (!det) return;
            det.open = true;
            det.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
            const sum = det.querySelector('summary');
            if (sum) sum.focus({ preventScroll: true });
        }));
    }

    function dungeonHtml(d, sceneBtn) {
        const energies = d.missions.map(m => m.energy).filter(n => n != null);
        const eMin = energies.length ? Math.min(...energies) : null, eMax = energies.length ? Math.max(...energies) : null;
        let h = '<details class="story-dungeon"' + (d.id != null ? ' id="story-dg-' + esc(d.id) + '"' : '') + '>';
        h += '<summary>' +
            (d.bg ? '<span class="story-dungeon-thumb" style="background-image:url(&quot;' + esc(IMG_BG + d.bg) + '&quot;)" aria-hidden="true"></span>' : '') +
            '<span class="story-dungeon-title"><span class="story-dungeon-name notranslate">' + esc(trD(d)) + '</span>' +
            '<span class="story-dungeon-sub notranslate">' + esc(T('story.missionsN', { n: d.missions.length })) +
            (eMin != null ? ' · ' + esc(T('story.energy')) + ' <span class="notranslate">' + (eMin === eMax ? eMin : eMin + '–' + eMax) + '</span>' : '') +
            '</span></span><span class="story-dungeon-arrow" aria-hidden="true"></span></summary>';
        h += '<div class="story-dungeon-body">';
        if (d.desc) h += '<p class="story-dungeon-desc">' + esc(d.desc) + '</p>';
        if (d.start && d.start.length) h += '<div class="story-scenes">' + d.start.map(f => sceneBtn(f, trD(d))).join('') + '</div>';
        d.missions.forEach(m => { h += missionHtml(m, sceneBtn, d.id); });
        if (d.end && d.end.length) h += '<div class="story-scenes">' + d.end.map(f => sceneBtn(f, trD(d))).join('') + '</div>';
        if ((d.drops && d.drops.length) || (d.dropsRare && d.dropsRare.length)) {
            h += '<div class="story-dungeon-drops">';
            if (d.drops && d.drops.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.drops')) + '</span><div class="story-icons">' + d.drops.map(itemHtml).join('') + '</div></div>';
            if (d.dropsRare && d.dropsRare.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.dropsRare')) + '</span><div class="story-icons">' + d.dropsRare.map(itemHtml).join('') + '</div></div>';
            h += '</div>';
        }
        h += '</div></details>';
        return h;
    }

    function missionHtml(m, sceneBtn, dungeonId) {
        let h = '<article class="story-mission">';
        h += '<h5 class="notranslate">' + esc(trM(m)) + '</h5>';
        if (m.desc) h += '<p class="story-mission-desc">' + esc(m.desc) + '</p>';
        h += '<div class="story-mission-stats">';
        if (m.energy != null) h += chip(T('story.energy'), m.energy);
        if (m.battles != null) h += chip(T('story.battles'), m.battles);
        if (m.xp) h += chip('EXP', m.xp);
        if (m.zel) h += chip('<img src="' + IMG_MONEY + 'Zell.png" alt="Zel">', m.zel, true);
        if (m.karma) h += chip('<img src="' + IMG_MONEY + 'Karma.png" alt="Karma">', m.karma, true);
        h += '</div>';
        if (curLandId != null) {
            const done = clearedSet().has(String(m.id));
            h += '<div class="story-play-row"><button type="button" class="story-play-btn notranslate" data-play="' + esc(curLandId + '-' + m.id) + '">' +
                '<span class="story-play-btn-icon" aria-hidden="true">&#9654;</span>' + esc(T('story.play')) + '</button>' +
                '<span class="story-cleared notranslate"' + (done ? '' : ' hidden') + ' data-cleared="' + esc(m.id) + '">&#10003; ' + esc(T('story.cleared')) + '</span></div>';
        }
        if (m.bonus && m.bonus.length) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.reward')) + '</span><div class="story-icons">' + m.bonus.map(bonusHtml).join('') + '</div></div>';
        }
        const mons = (m.monsters || []).map(x => '<span class="story-icon story-unit story-mon-icon">' +
            (x.ids && x.ids.length ? '<canvas class="story-mon" data-mon="' + esc(x.ids[0]) + '" data-max="40" data-maxw="56" role="img" aria-label="' + esc(x.name) + '"></canvas>' : '') +
            '<span class="story-icon-name notranslate">' + esc(trName(x.name)) + '</span>' + (x.hp ? '<span class="story-icon-extra notranslate">HP ' + fmt(x.hp) + '</span>' : '') + '</span>').join('');
        const fightBtn = m.fight ? '<button type="button" class="story-fight-btn notranslate" data-dungeon="' + esc(dungeonId) + '" data-mission="' + esc(m.name) + '">' +
            '<span class="story-fight-btn-icon" aria-hidden="true">&#9876;</span>' + esc(T('story.abilities')) + '</button>' : '';
        if ((m.boss && m.boss.length) || mons) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.boss')) + '</span><div class="story-icons">' + mons + (m.boss || []).map(b => unitHtml(b, b.hp ? 'HP ' + fmt(b.hp) : '')).join('') + fightBtn + '</div></div>';
        } else if (fightBtn) {
            h += '<div class="story-block">' + fightBtn + '</div>';
        }
        if (m.capture && m.capture.length) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.capture')) + '</span><div class="story-icons">' + m.capture.map(c => unitHtml(c, c.rate ? c.rate + '%' : '')).join('') + '</div></div>';
        }
        if (m.drops && m.drops.length) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.drops')) + '</span><div class="story-icons">' + m.drops.map(itemHtml).join('') + '</div></div>';
        }
        if (m.scenes && m.scenes.length) h += '<div class="story-scenes">' + m.scenes.map(f => sceneBtn(f, trM(m))).join('') + '</div>';
        h += '</article>';
        return h;
    }

    function chip(label, n, isHtml) {
        return '<span class="story-chip"><span class="story-chip-label notranslate">' + (isHtml ? label : esc(label)) + '</span><b class="notranslate">' + fmt(n) + '</b></span>';
    }

    // un'unità (boss, cattura, ricompensa): icona + nome, cliccabile se è nel sito
    function unitHtml(u, extra) {
        const img = u.img ? '<img src="' + esc(u.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
        const inner = img + '<span class="story-icon-name notranslate">' + esc(trU(u) || '?') + '</span>' + (extra ? '<span class="story-icon-extra notranslate">' + esc(extra) + '</span>' : '');
        return u.id && u.img
            ? '<a class="story-icon story-unit" href="../Units/library-unit.html?id=' + encodeURIComponent(u.id) + '">' + inner + '</a>'
            : '<span class="story-icon story-unit">' + inner + '</span>';
    }

    function itemHtml(it) {
        const img = it.img ? '<img src="' + IMG_ITEM + esc(it.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
        // "da Boss" (oggetto lasciato dal boss): la parola Boss la scriviamo noi, nella lingua del sito
        const from = it.from === 'Boss' ? T('story.boss') : it.from;
        const extra = [it.n ? '×' + it.n : '', from ? T('story.from') + ' ' + from : ''].filter(Boolean).join(' · ');
        return '<span class="story-icon story-item">' + img + '<span class="story-icon-name notranslate">' + esc(trI(it)) + '</span>' +
            (extra ? '<span class="story-icon-extra notranslate">' + esc(extra) + '</span>' : '') + '</span>';
    }

    function bonusHtml(b) {
        if (b.t === 'gem') return '<span class="story-icon story-item story-gem"><span class="story-gem-pic" aria-hidden="true"><img src="' + IMG_GEM + '" alt="" loading="lazy"></span><span class="story-icon-name notranslate">' + esc(T('story.gems')) + '</span><span class="story-icon-extra notranslate">×' + fmt(b.n) + '</span></span>';
        if (b.t === 'zel') return '<span class="story-icon story-item"><img src="' + IMG_MONEY + 'Zell.png" alt=""><span class="story-icon-name">Zel</span><span class="story-icon-extra notranslate">' + fmt(b.n) + '</span></span>';
        if (b.t === 'karma') return '<span class="story-icon story-item"><img src="' + IMG_MONEY + 'Karma.png" alt=""><span class="story-icon-name">Karma</span><span class="story-icon-extra notranslate">' + fmt(b.n) + '</span></span>';
        if (b.t === 'unit') return unitHtml(b, b.n > 1 ? '×' + b.n : '');
        return itemHtml({ name: b.name, img: b.img, n: b.n > 1 ? b.n : 0 });
    }

    /* ---------- boss: la scheda ---------- */
    function bossCard(b, land) {
        const cls = 'story-boss' + (b.final ? ' is-final' : '') + (b.extra ? ' is-extra' : '');
        let h = '<article class="' + cls + '">';
        if (b.final) h += '<span class="story-boss-badge notranslate">' + esc(T('story.finalBoss')) + '</span>';
        else if (b.extra) h += '<span class="story-boss-badge notranslate">' + esc(T('story.extra')) + '</span>';
        h += '<div class="story-mon-wrap">' + (b.ids && b.ids.length
            ? '<canvas class="story-mon" data-mon="' + esc(b.ids[0]) + '" data-max="' + (b.final ? 230 : 140) + '" data-maxw="' + (b.final ? 300 : 210) + '" role="img" aria-label="' + esc(b.name) + '"></canvas>'
            : '<span class="story-mon-missing notranslate">' + esc(T('story.noSprite')) + '</span>') + '</div>';
        if (b.ids && b.ids.length > 1) {
            h += '<div class="story-boss-forms">' + b.ids.map((id, i) =>
                '<button type="button" class="story-boss-form notranslate' + (i ? '' : ' active') + '" data-mon="' + esc(id) + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + esc(T('story.form', { n: i + 1 })) + '</button>').join('') + '</div>';
        }
        h += '<div class="story-boss-info"><h5 class="notranslate">' + esc(b.unit ? trU({ id: b.unit, name: b.name }) : trName(b.name)) + '</h5>';
        const els = (b.el || []).map(e => '<span class="story-el notranslate story-el-' + esc(String(e).toLowerCase()) + '">' + esc(T('element.' + String(e).toLowerCase())) + '</span>').join('');
        if (els || b.hp) h += '<div class="story-boss-tags">' + els + (b.hp ? '<span class="story-chip"><span class="story-chip-label notranslate">HP</span><b class="notranslate">' + fmt(b.hp) + '</b></span>' : '') + '</div>';
        h += '<p class="story-boss-where"><span class="story-boss-where-label notranslate">' + esc(T('story.where')) + '</span> ' +
            '<button type="button" class="story-boss-go notranslate" data-dungeon="' + esc(b.dungeon) + '">' + esc(b.dungeonName) + '</button>' +
            ' <span class="story-boss-mission notranslate">' + esc(b.mission) + '</span></p>';
        h += '</div>';
        // in fondo alla scheda (allineati tra le schede vicine): "Vita e abilità" e "Vedi l'unità"
        const m = land ? missionOf(land, b.dungeon, b.mission) : null;
        let act = '';
        if (m && m.fight) act += '<button type="button" class="story-fight-btn notranslate" data-dungeon="' + esc(b.dungeon) + '" data-mission="' + esc(m.name) + '" data-boss="' + esc(b.name) + '">' +
            '<span class="story-fight-btn-icon" aria-hidden="true">&#9876;</span>' + esc(T('story.abilities')) + '</button>';
        if (b.unit) act += '<a class="story-boss-unit notranslate" href="../Units/library-unit.html?id=' + encodeURIComponent(b.unit) + '">' + esc(T('story.asUnit')) + ' &rarr;</a>';
        if (act) h += '<div class="story-boss-actions">' + act + '</div>';
        h += '</article>';
        return h;
    }

    /* ---------- vita e abilità dei boss ---------- */
    const keyOf = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    function missionOf(land, dungeonId, missionName) {
        const k = keyOf(missionName);
        for (const area of land.areas || []) for (const d of area.dungeons || []) {
            if (String(d.id) !== String(dungeonId)) continue;
            const m = (d.missions || []).find(x => keyOf(x.name) === k);
            if (m) return m;
        }
        return null;
    }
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
    function openFight(m, dungeonName, bossName) {
        fightLayer();
        const bosses = (m.fight && m.fight.b) || [];
        const k = keyOf(bossName);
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
        attackN: 'tip', guardTip: 'tip', mitigTip: 'tip', ubbTurn: 'tip', spamBB: 'atk', bbEvery: 'atk'
    };
    const elName = e => T('element.' + String(e).toLowerCase());
    const statName = (s, e) => s === 'atk' || s === 'def' || s === 'rec' ? s.toUpperCase() : s === 'elDmg' ? T('fx.stat.elDmg', { e: elName(e) }) : T('fx.stat.' + s);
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
            default: return T('fx.' + k);
        }
    }
    const TRIG_FX = { every: 1, turn: 1, hpUnder: 1, hpOver: 1, after: 1 };
    function fxChip(f) {
        if (TRIG_FX[f.k]) return trigBadge(Object.assign({ t: f.k }, f));
        let txt = fxText(f);
        if (f.to) txt += ' · ' + T(f.to === 'allies' ? 'fx.toAllies' : 'fx.toFoes');
        if (f.c) txt += ' (' + f.c + '%)';
        if (f.t) txt += ' · ' + (f.t >= 99 ? T('fx.always') : f.t == 1 ? T('story.turn1') : T('story.turns', { n: f.t }));
        return '<span class="sbm-fx is-' + (FX_GROUP[f.k] || 'info') + '">' + esc(txt) + '</span>';
    }
    function skillCard(sk) {
        let h = '<article class="sbm-skill"><h5 class="notranslate">' + esc(sk.n) + '</h5>';
        const when = (sk.w || []).map(list => list.map(trigBadge).join('<span class="sbm-and" aria-hidden="true">+</span>'));
        (sk.ai || []).forEach(r => when.push(ruleBadge(r)));
        if (when.length) h += '<div class="sbm-whens">' + when.map(w => '<span class="sbm-when-set">' + w + '</span>').join('') + '</div>';
        const parts = skillParts(sk);
        if (parts.length) h += '<div class="sbm-chips notranslate">' + parts.map(p => '<span class="sbm-chip">' + esc(p) + '</span>').join('') + '</div>';
        if (sk.fx && sk.fx.length) h += '<div class="sbm-fxs notranslate">' + sk.fx.map(fxChip).join('') + '</div>';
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
        h += '<p class="sbm-where notranslate"><span>' + esc(T('story.where')) + '</span> ' + esc(st.dungeonName) + ' · ' + esc(trM(st.m)) + '</p>';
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

    /* ---------- battaglia di una missione ----------
       Team/team.html?mission=<regione>-<missione> in una finestra a tutto schermo sopra la Storia:
       la pagina della battaglia chiede di chiudersi (postMessage) con "Torna alla Storia" o "Abbandona".
       Le missioni completate si ricordano su questo dispositivo (localStorage "bf_story_cleared"). */
    const CLEARED_KEY = 'bf_story_cleared';
    function clearedSet() {
        try { return new Set(JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]').map(String)); } catch (err) { return new Set(); }
    }
    let battleBox = null, battleFrom = null;
    // musica e suoni (sound.js) solo durante la partita: begin() quando si preme Gioca, end() quando si chiude
    const sound = fn => { (window.BFSoundQ = window.BFSoundQ || []).push(fn); };
    function openBattle(ref, from) {
        if (!/^\d+-\d+$/.test(String(ref || ''))) return;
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
        frame.src = '../Team/team.html?mission=' + ref;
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
        // segno "Completata" sulle missioni vinte
        const done = clearedSet();
        document.querySelectorAll('.story-cleared[data-cleared]').forEach(el => { el.hidden = !done.has(String(el.dataset.cleared)); });
        if (battleFrom && battleFrom.focus) { try { battleFrom.focus({ preventScroll: true }); } catch (err) { /* niente */ } }
    }
    window.addEventListener('message', ev => {
        if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'bf-mission') return;
        if (ev.data.action === 'close') closeBattle();
    });

    /* ---------- scena (dialoghi) ---------- */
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

    /* ---------- scheda di un'unità sopra la Storia ----------
       Si usa la stessa scheda della pagina delle unità (stesse animazioni e
       informazioni): la pagina si carica una volta sola dentro un <iframe>
       nascosto e poi si apre/chiude con dei messaggi. Il tasto "indietro"
       del browser (o del telefono) chiude la scheda e resti nella Storia. */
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
    // le unità nella Storia (boss, catture, ricompense, "Vedi l'unità"): la scheda si apre qui
    const unitLink = t => (t && t.closest ? t.closest('.story-content a[href*="library-unit.html?id="], .sbm a[href*="library-unit.html?id="]') : null);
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

    /* ---------- avvio ---------- */
    const fromUrl = () => readHash();
    window.addEventListener('hashchange', () => { if (unitOpen) return; closeScene(); closeFight(); show(fromUrl(), false); });
    window.addEventListener('popstate', () => {
        if (skipPop) { skipPop = false; return; }                  // la scheda si è chiusa da sola
        if (unitOpen) { closeUnit(false); return; }                // "indietro" con la scheda aperta
        if (history.state && history.state.storyUnit) return;      // "avanti" su una scheda già chiusa
        closeScene();
        closeFight();
        show(fromUrl(), false);
    });
    // cambiando lingua si riscrivono le etichette (i dati restano in memoria);
    // la scheda delle unità si ricarica nella nuova lingua la prossima volta
    window.addEventListener('sitelanguagechange', () => {
        tabImages();
        render();
        if (fightBox && !fightBox.hidden) drawFight();
        if (unitBox && !unitOpen) {
            unitBox.remove();
            unitBox = unitFrame = null;
            unitLoaded = false;
        }
    });
    show(fromUrl(), false);
})();
