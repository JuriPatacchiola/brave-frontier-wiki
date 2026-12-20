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
     finestra (library-unit.html?embed=1); chiudendola si torna dov'eri.
   Dati: data/story/index.json (capitoli e regioni) e data/story/land-<id>.json
   (una regione: aree, dungeon, missioni e scene), creati dai file del gioco;
   boss, catture e oggetti dal Brave Frontier Wiki (Fandom).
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
                '<span class="story-land-name notranslate">' + esc(l.name) + '</span>' +
                (l.desc ? '<span class="story-land-desc">' + esc(l.desc) + '</span>' : '') +
                (l.finalBoss && l.finalBoss.length ? '<span class="story-land-boss"><span class="story-land-boss-label notranslate">' + esc(T('story.finalBoss')) + '</span> <b class="notranslate">' + esc(l.finalBoss.join(' · ')) + '</b></span>' : '') +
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
            '<h3 class="notranslate">' + esc(land.name) + '</h3>' +
            (land.desc ? '<p>' + esc(land.desc) + '</p>' : '') + '</header>';
        if (land.open && land.open.length) {
            html += '<div class="story-scenes story-intro"><h4 class="notranslate">' + esc(T('story.intro')) + '</h4>' + land.open.map(f => sceneBtn(f, land.name)).join('') + '</div>';
        }
        if (land.bosses && land.bosses.length) {
            const fin = land.bosses.filter(b => b.final), other = land.bosses.filter(b => !b.final);
            html += '<section class="story-bosses"><h4 class="notranslate">' + esc(T('story.bosses')) + '</h4>';
            html += '<div class="story-boss-list is-final">' + fin.map(bossCard).join('') + '</div>';
            if (other.length) html += '<h5 class="story-bosses-sub notranslate">' + esc(T('story.otherBosses')) + '</h5><div class="story-boss-list">' + other.map(bossCard).join('') + '</div>';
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
        html += '<p class="story-source notranslate">' + esc(T('story.source')) + '</p>';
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
            '<span class="story-dungeon-title"><span class="story-dungeon-name notranslate">' + esc(d.name) + '</span>' +
            '<span class="story-dungeon-sub notranslate">' + esc(T('story.missionsN', { n: d.missions.length })) +
            (eMin != null ? ' · ' + esc(T('story.energy')) + ' <span class="notranslate">' + (eMin === eMax ? eMin : eMin + '–' + eMax) + '</span>' : '') +
            '</span></span><span class="story-dungeon-arrow" aria-hidden="true"></span></summary>';
        h += '<div class="story-dungeon-body">';
        if (d.desc) h += '<p class="story-dungeon-desc">' + esc(d.desc) + '</p>';
        if (d.start && d.start.length) h += '<div class="story-scenes">' + d.start.map(f => sceneBtn(f, d.name)).join('') + '</div>';
        d.missions.forEach(m => { h += missionHtml(m, sceneBtn); });
        if (d.end && d.end.length) h += '<div class="story-scenes">' + d.end.map(f => sceneBtn(f, d.name)).join('') + '</div>';
        if ((d.drops && d.drops.length) || (d.dropsRare && d.dropsRare.length)) {
            h += '<div class="story-dungeon-drops">';
            if (d.drops && d.drops.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.drops')) + '</span><div class="story-icons">' + d.drops.map(itemHtml).join('') + '</div></div>';
            if (d.dropsRare && d.dropsRare.length) h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.dropsRare')) + '</span><div class="story-icons">' + d.dropsRare.map(itemHtml).join('') + '</div></div>';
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
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.reward')) + '</span><div class="story-icons">' + m.bonus.map(bonusHtml).join('') + '</div></div>';
        }
        const mons = (m.monsters || []).map(x => '<span class="story-icon story-unit story-mon-icon">' +
            (x.ids && x.ids.length ? '<canvas class="story-mon" data-mon="' + esc(x.ids[0]) + '" data-max="40" data-maxw="56" role="img" aria-label="' + esc(x.name) + '"></canvas>' : '') +
            '<span class="story-icon-name notranslate">' + esc(x.name) + '</span></span>').join('');
        if ((m.boss && m.boss.length) || mons) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.boss')) + '</span><div class="story-icons">' + mons + (m.boss || []).map(b => unitHtml(b, b.hp ? 'HP ' + fmt(b.hp) : '')).join('') + '</div></div>';
        }
        if (m.capture && m.capture.length) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.capture')) + '</span><div class="story-icons">' + m.capture.map(c => unitHtml(c, c.rate ? c.rate + '%' : '')).join('') + '</div></div>';
        }
        if (m.drops && m.drops.length) {
            h += '<div class="story-block"><span class="story-label notranslate">' + esc(T('story.drops')) + '</span><div class="story-icons">' + m.drops.map(itemHtml).join('') + '</div></div>';
        }
        if (m.scenes && m.scenes.length) h += '<div class="story-scenes">' + m.scenes.map(f => sceneBtn(f, m.name)).join('') + '</div>';
        h += '</article>';
        return h;
    }

    function chip(label, n, isHtml) {
        return '<span class="story-chip"><span class="story-chip-label notranslate">' + (isHtml ? label : esc(label)) + '</span><b class="notranslate">' + fmt(n) + '</b></span>';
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
        // "da Boss" (oggetto lasciato dal boss): la parola Boss la scriviamo noi, nella lingua del sito
        const from = it.from === 'Boss' ? T('story.boss') : it.from;
        const extra = [it.n ? '×' + it.n : '', from ? T('story.from') + ' ' + from : ''].filter(Boolean).join(' · ');
        return '<span class="story-icon story-item">' + img + '<span class="story-icon-name notranslate">' + esc(it.name) + '</span>' +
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
    function bossCard(b) {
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
        h += '<div class="story-boss-info"><h5 class="notranslate">' + esc(b.name) + '</h5>';
        const els = (b.el || []).map(e => '<span class="story-el notranslate story-el-' + esc(String(e).toLowerCase()) + '">' + esc(T('element.' + String(e).toLowerCase())) + '</span>').join('');
        if (els || b.hp) h += '<div class="story-boss-tags">' + els + (b.hp ? '<span class="story-chip"><span class="story-chip-label notranslate">HP</span><b class="notranslate">' + fmt(b.hp) + '</b></span>' : '') + '</div>';
        h += '<p class="story-boss-where"><span class="story-boss-where-label notranslate">' + esc(T('story.where')) + '</span> ' +
            '<button type="button" class="story-boss-go notranslate" data-dungeon="' + esc(b.dungeon) + '">' + esc(b.dungeonName) + '</button>' +
            ' <span class="story-boss-mission notranslate">' + esc(b.mission) + '</span></p>';
        if (b.unit) h += '<a class="story-boss-unit notranslate" href="../Units/library-unit.html?id=' + encodeURIComponent(b.unit) + '">' + esc(T('story.asUnit')) + ' &rarr;</a>';
        h += '</div></article>';
        return h;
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
    const unitLink = t => (t && t.closest ? t.closest('.story-content a[href*="library-unit.html?id="]') : null);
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
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && unitOpen) closeUnit(true); });

    /* ---------- avvio ---------- */
    const fromUrl = () => readHash();
    window.addEventListener('hashchange', () => { if (unitOpen) return; closeScene(); show(fromUrl(), false); });
    window.addEventListener('popstate', () => {
        if (skipPop) { skipPop = false; return; }                  // la scheda si è chiusa da sola
        if (unitOpen) { closeUnit(false); return; }                // "indietro" con la scheda aperta
        if (history.state && history.state.storyUnit) return;      // "avanti" su una scheda già chiusa
        closeScene();
        show(fromUrl(), false);
    });
    // cambiando lingua si riscrivono le etichette (i dati restano in memoria);
    // la scheda delle unità si ricarica nella nuova lingua la prossima volta
    window.addEventListener('sitelanguagechange', () => {
        tabImages();
        render();
        if (unitBox && !unitOpen) {
            unitBox.remove();
            unitBox = unitFrame = null;
            unitLoaded = false;
        }
    });
    show(fromUrl(), false);
})();
