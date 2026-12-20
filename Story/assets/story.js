/* ==========================================================================
   STORIA: i tre capitoli (Grand Gaia, Ishgria, Casa dell'evocatore)
   - in alto i capitoli; in ogni capitolo le regioni (Mistral, Cordelica...);
   - cliccando una regione si vedono le sue aree, i dungeon e tutte le missioni
     (energia, battaglie, EXP, Zel, Karma, ricompensa, boss, catture, oggetti)
     e si possono leggere le scene della storia (i dialoghi del gioco);
   - l'indirizzo ricorda dove sei: story.html#ishgria oppure story.html#ishgria/11
     (capitolo/regione), così il link porta lì e "indietro" funziona;
   - frecce sinistra/destra sui capitoli per passare da uno all'altro.
   Dati: data/story/index.json (capitoli e regioni) e data/story/land-<id>.json
   (una regione: aree, dungeon, missioni e scene), creati dai file del gioco;
   boss, catture e oggetti dal Brave Frontier Wiki (Fandom).
   I testi del gioco sono in inglese (come nel gioco): con un'altra lingua li
   traduce Google, come il resto del sito.
   ========================================================================== */
(function () {
    const DATA = '../data/story/';
    const IMG_BG = '../img/Arena Battle/';
    const IMG_ITEM = '../img/Item/';
    const IMG_MONEY = '../img/Money/';

    const tabs = Array.from(document.querySelectorAll('.story-tab'));
    if (!tabs.length) return;
    const ids = tabs.map(t => t.dataset.chapter);

    let index = null;                 // data/story/index.json
    const lands = new Map();          // id regione -> Promise(dati)
    let current = { chapter: ids[0], land: null };

    const T = (key, vars) => (window.SiteLang && window.SiteLang.t ? window.SiteLang.t(key, vars) : key);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fmt = n => Number(n || 0).toLocaleString((window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it');

    function loadIndex() {
        if (!index) index = fetch(DATA + 'index.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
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
        box.innerHTML = '<p class="story-loading">' + esc(T('story.loading')) + '</p>';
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
            if (state === current) box.innerHTML = '<p class="story-error">' + esc(T('story.error')) + '</p>';
        });
    }

    /* ---------- elenco delle regioni di un capitolo ---------- */
    function renderLands(box, chap) {
        let html = '<div class="story-lands">';
        chap.lands.forEach((l, i) => {
            const bg = l.bg ? ' style="background-image:linear-gradient(180deg, rgba(0,0,0,0.25), rgba(0,0,0,0.85)), url(&quot;' + esc(IMG_BG + l.bg) + '&quot;)"' : '';
            html += '<button type="button" class="story-land" data-land="' + l.id + '"' + bg + '>' +
                '<span class="story-land-num notranslate">' + (i + 1) + '</span>' +
                '<span class="story-land-name notranslate">' + esc(l.name) + '</span>' +
                (l.desc ? '<span class="story-land-desc">' + esc(l.desc) + '</span>' : '') +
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
        return '<span class="story-stat"><b class="notranslate">' + fmt(n) + '</b> ' + esc(label) + '</span>';
    }

    /* ---------- una regione: aree, dungeon, missioni, scene ---------- */
    function renderLand(box, chap, land) {
        const sceneBtn = (file, fallback) => {
            const sc = land.scenes[file];
            if (!sc) return '';
            const title = sc.title || fallback || '';
            return '<button type="button" class="story-scene-btn" data-scene="' + esc(file) + '" data-fallback="' + esc(fallback || '') + '">' +
                '<span class="story-scene-icon" aria-hidden="true">&#10070;</span>' +
                '<span class="story-scene-text"><span class="story-scene-label">' + esc(T('story.read')) + '</span>' +
                (title ? '<span class="story-scene-title">' + esc(title) + '</span>' : '') + '</span></button>';
        };
        const bg = land.bg ? ' style="background-image:linear-gradient(180deg, rgba(0,0,0,0.2), rgba(0,0,0,0.9)), url(&quot;' + esc(IMG_BG + land.bg) + '&quot;)"' : '';
        let html = '<button type="button" class="story-back">&larr; ' + esc(T('story.back')) + '</button>';
        html += '<header class="story-land-head"' + bg + '>' +
            '<h3 class="notranslate">' + esc(land.name) + '</h3>' +
            (land.desc ? '<p>' + esc(land.desc) + '</p>' : '') + '</header>';
        if (land.open && land.open.length) {
            html += '<div class="story-scenes story-intro"><h4>' + esc(T('story.intro')) + '</h4>' + land.open.map(f => sceneBtn(f, land.name)).join('') + '</div>';
        }
        land.areas.forEach(area => {
            html += '<section class="story-area">';
            if (land.areas.length > 1 || area.name !== land.name) html += '<h4 class="story-area-name notranslate">' + esc(area.name) + '</h4>';
            if (area.desc) html += '<p class="story-area-desc">' + esc(area.desc) + '</p>';
            if (area.open && area.open.length) html += '<div class="story-scenes">' + area.open.map(f => sceneBtn(f, area.name)).join('') + '</div>';
            (area.dungeons || []).forEach(d => { html += dungeonHtml(d, sceneBtn); });
            html += '</section>';
        });
        html += '<p class="story-source">' + esc(T('story.source')) + '</p>';
        box.innerHTML = html;
        box.querySelector('.story-back').addEventListener('click', () => show({ chapter: current.chapter, land: null }, true));
        box.querySelectorAll('.story-scene-btn').forEach(b => b.addEventListener('click', () => openScene(land, b.dataset.scene, b.dataset.fallback)));
    }

    function dungeonHtml(d, sceneBtn) {
        const energies = d.missions.map(m => m.energy).filter(n => n != null);
        const eMin = energies.length ? Math.min(...energies) : null, eMax = energies.length ? Math.max(...energies) : null;
        let h = '<details class="story-dungeon">';
        h += '<summary>' +
            (d.bg ? '<span class="story-dungeon-thumb" style="background-image:url(&quot;' + esc(IMG_BG + d.bg) + '&quot;)" aria-hidden="true"></span>' : '') +
            '<span class="story-dungeon-title"><span class="story-dungeon-name notranslate">' + esc(d.name) + '</span>' +
            '<span class="story-dungeon-sub">' + esc(T('story.missionsN', { n: d.missions.length })) +
            (eMin != null ? ' · ' + esc(T('story.energy')) + ' <span class="notranslate">' + (eMin === eMax ? eMin : eMin + '–' + eMax) + '</span>' : '') +
            '</span></span><span class="story-dungeon-arrow" aria-hidden="true"></span></summary>';
        h += '<div class="story-dungeon-body">';
        if (d.desc) h += '<p class="story-dungeon-desc">' + esc(d.desc) + '</p>';
        if (d.start && d.start.length) h += '<div class="story-scenes">' + d.start.map(f => sceneBtn(f, d.name)).join('') + '</div>';
        d.missions.forEach(m => { h += missionHtml(m, sceneBtn); });
        if (d.end && d.end.length) h += '<div class="story-scenes">' + d.end.map(f => sceneBtn(f, d.name)).join('') + '</div>';
        if ((d.drops && d.drops.length) || (d.dropsRare && d.dropsRare.length)) {
            h += '<div class="story-dungeon-drops">';
            if (d.drops && d.drops.length) h += '<div class="story-block"><span class="story-label">' + esc(T('story.drops')) + '</span><div class="story-icons">' + d.drops.map(itemHtml).join('') + '</div></div>';
            if (d.dropsRare && d.dropsRare.length) h += '<div class="story-block"><span class="story-label">' + esc(T('story.dropsRare')) + '</span><div class="story-icons">' + d.dropsRare.map(itemHtml).join('') + '</div></div>';
            h += '</div>';
        }
        h += '</div></details>';
        return h;
    }

    function missionHtml(m, sceneBtn) {
        let h = '<article class="story-mission">';
        h += '<h5 class="notranslate">' + esc(m.name) + '</h5>';
        if (m.desc) h += '<p class="story-mission-desc">' + esc(m.desc) + '</p>';
        h += '<div class="story-mission-stats">';
        if (m.energy != null) h += chip(T('story.energy'), m.energy);
        if (m.battles != null) h += chip(T('story.battles'), m.battles);
        if (m.xp) h += chip('EXP', m.xp);
        if (m.zel) h += chip('<img src="' + IMG_MONEY + 'Zell.png" alt="Zel">', m.zel, true);
        if (m.karma) h += chip('<img src="' + IMG_MONEY + 'Karma.png" alt="Karma">', m.karma, true);
        h += '</div>';
        if (m.bonus && m.bonus.length) {
            h += '<div class="story-block"><span class="story-label">' + esc(T('story.reward')) + '</span><div class="story-icons">' + m.bonus.map(bonusHtml).join('') + '</div></div>';
        }
        if (m.boss && m.boss.length) {
            h += '<div class="story-block"><span class="story-label">' + esc(T('story.boss')) + '</span><div class="story-icons">' + m.boss.map(b => unitHtml(b, b.hp ? 'HP ' + fmt(b.hp) : '')).join('') + '</div></div>';
        }
        if (m.capture && m.capture.length) {
            h += '<div class="story-block"><span class="story-label">' + esc(T('story.capture')) + '</span><div class="story-icons">' + m.capture.map(c => unitHtml(c, c.rate ? c.rate + '%' : '')).join('') + '</div></div>';
        }
        if (m.drops && m.drops.length) {
            h += '<div class="story-block"><span class="story-label">' + esc(T('story.drops')) + '</span><div class="story-icons">' + m.drops.map(itemHtml).join('') + '</div></div>';
        }
        if (m.scenes && m.scenes.length) h += '<div class="story-scenes">' + m.scenes.map(f => sceneBtn(f, m.name)).join('') + '</div>';
        h += '</article>';
        return h;
    }

    function chip(label, n, isHtml) {
        return '<span class="story-chip"><span class="story-chip-label">' + (isHtml ? label : esc(label)) + '</span><b class="notranslate">' + fmt(n) + '</b></span>';
    }

    // un'unità (boss, cattura, ricompensa): icona + nome, cliccabile se è nel sito
    function unitHtml(u, extra) {
        const img = u.img ? '<img src="' + esc(u.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
        const inner = img + '<span class="story-icon-name notranslate">' + esc(u.name || '?') + '</span>' + (extra ? '<span class="story-icon-extra notranslate">' + esc(extra) + '</span>' : '');
        return u.id && u.img
            ? '<a class="story-icon story-unit" href="../Units/library-unit.html?id=' + encodeURIComponent(u.id) + '">' + inner + '</a>'
            : '<span class="story-icon story-unit">' + inner + '</span>';
    }

    function itemHtml(it) {
        const img = it.img ? '<img src="' + IMG_ITEM + esc(it.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
        const extra = [it.n ? '×' + it.n : '', it.from ? T('story.from') + ' ' + it.from : ''].filter(Boolean).join(' · ');
        return '<span class="story-icon story-item">' + img + '<span class="story-icon-name notranslate">' + esc(it.name) + '</span>' +
            (extra ? '<span class="story-icon-extra">' + esc(extra) + '</span>' : '') + '</span>';
    }

    function bonusHtml(b) {
        if (b.t === 'gem') return '<span class="story-icon story-item story-gem"><span class="story-gem-icon" aria-hidden="true"></span><span class="story-icon-name">' + esc(T('story.gems')) + '</span><span class="story-icon-extra notranslate">×' + fmt(b.n) + '</span></span>';
        if (b.t === 'zel') return '<span class="story-icon story-item"><img src="' + IMG_MONEY + 'Zell.png" alt=""><span class="story-icon-name">Zel</span><span class="story-icon-extra notranslate">' + fmt(b.n) + '</span></span>';
        if (b.t === 'karma') return '<span class="story-icon story-item"><img src="' + IMG_MONEY + 'Karma.png" alt=""><span class="story-icon-name">Karma</span><span class="story-icon-extra notranslate">' + fmt(b.n) + '</span></span>';
        if (b.t === 'unit') return unitHtml(b, b.n > 1 ? '×' + b.n : '');
        return itemHtml({ name: b.name, img: b.img, n: b.n > 1 ? b.n : 0 });
    }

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

    /* ---------- avvio ---------- */
    const fromUrl = () => readHash();
    window.addEventListener('hashchange', () => { closeScene(); show(fromUrl(), false); });
    window.addEventListener('popstate', () => { closeScene(); show(fromUrl(), false); });
    // cambiando lingua si riscrivono le etichette (i dati restano in memoria)
    window.addEventListener('sitelanguagechange', () => render());
    show(fromUrl(), false);
})();
