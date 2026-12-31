/* ==========================================================================
   MUSICHE: tutte le musiche del gioco, una per una, con il loro play.
   Dati: data/music.json (titoli in 6 lingue, durata, copertina, dove si sentono).
   I file .mp3 sono quelli della cartella Sound, le copertine piccole stanno in img/Music.
   Indirizzi: #nome_del_file apre il lettore già pronto su quella musica.
   Suona solo in questa pagina: cambiando pagina si ferma.
   ========================================================================== */
(function () {
    'use strict';

    const LANGS = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
    const lang = () => (window.SiteLang ? window.SiteLang.get() : 'it');
    const pick = a => (Array.isArray(a) ? a[Math.max(0, LANGS.indexOf(lang()))] || a[1] : a);
    const T = {
        search: ['Cerca per nome, regione, dungeon o evento', 'Search by name, region, dungeon or event', 'Busca por nombre, región, mazmorra o evento', 'Cherche par nom, région, donjon ou événement', '按名称、地区、迷宫或活动搜索', '名前・地域・ダンジョン・イベントで検索'],
        all: ['Tutte', 'All', 'Todas', 'Toutes', '全部', 'すべて'],
        favs: ['Preferite', 'Favorites', 'Favoritas', 'Favorites', '收藏', 'お気に入り'],
        sort: ['Ordine', 'Order', 'Orden', 'Ordre', '排序', '並び順'],
        sGame: ['Ordine del gioco', 'Game order', 'Orden del juego', 'Ordre du jeu', '按游戏顺序', 'ゲーム順'],
        sName: ['Ordina per nome', 'Sort by name', 'Ordenar por nombre', 'Trier par nom', '按名称排序', '名前順'],
        sLong: ['Prima le più lunghe', 'Longest first', 'Primero las más largas', 'Les plus longues d’abord', '最长的在前', '長い順'],
        one: ['1 musica', '1 track', '1 pista', '1 morceau', '1 首音乐', '1曲'],
        many: ['{n} musiche', '{n} tracks', '{n} pistas', '{n} morceaux', '{n} 首音乐', '{n}曲'],
        none: ['Nessuna musica trovata.', 'No tracks found.', 'No se ha encontrado ninguna música.', 'Aucun morceau trouvé.', '没有找到音乐。', '曲が見つかりません。'],
        noFav: ['Non hai ancora musiche preferite: tocca il cuore su quelle che ti piacciono.', 'No favorites yet: tap the heart on the tracks you like.', 'Aún no tienes favoritas: toca el corazón en las que te gusten.', 'Pas encore de favorites : touche le cœur sur celles que tu aimes.', '还没有收藏：点击喜欢的音乐上的爱心。', 'お気に入りはまだありません。好きな曲のハートをタップしてください。'],
        play: ['Ascolta', 'Play', 'Escuchar', 'Écouter', '播放', '再生'],
        pause: ['Pausa', 'Pause', 'Pausa', 'Pause', '暂停', '一時停止'],
        prev: ['Musica precedente', 'Previous track', 'Pista anterior', 'Morceau précédent', '上一首', '前の曲'],
        next: ['Musica successiva', 'Next track', 'Pista siguiente', 'Morceau suivant', '下一首', '次の曲'],
        shuffle: ['Ordine casuale', 'Shuffle', 'Orden aleatorio', 'Lecture aléatoire', '随机播放', 'シャッフル'],
        repeat: ['Ripeti questa musica', 'Repeat this track', 'Repetir esta pista', 'Répéter ce morceau', '单曲循环', 'この曲をリピート'],
        time: ['Punto della musica', 'Track position', 'Punto de la pista', 'Position dans le morceau', '播放进度', '再生位置'],
        vol: ['Volume', 'Volume', 'Volumen', 'Volume', '音量', '音量'],
        big: ['Apri il lettore in grande', 'Open the full player', 'Abrir el reproductor grande', 'Ouvrir le grand lecteur', '打开大播放器', '大きいプレーヤーを開く'],
        close: ['Chiudi', 'Close', 'Cerrar', 'Fermer', '关闭', '閉じる'],
        addFav: ['Aggiungi alle preferite', 'Add to favorites', 'Añadir a favoritas', 'Ajouter aux favorites', '加入收藏', 'お気に入りに追加'],
        delFav: ['Togli dalle preferite', 'Remove from favorites', 'Quitar de favoritas', 'Retirer des favorites', '取消收藏', 'お気に入りから外す'],
        where: ['Dove si sente', 'Where it plays', 'Dónde suena', 'Où on l’entend', '出现的地方', '流れる場所'],
        story: ['Storia', 'Story', 'Historia', 'Histoire', '剧情', 'ストーリー'],
        events: ['Eventi', 'Events', 'Eventos', 'Événements', '活动', 'イベント'],
        dial1: ['Si sente in un dialogo della Storia.', 'Plays in one Story dialogue.', 'Suena en un diálogo de la Historia.', 'Se joue dans un dialogue de l’Histoire.', '在 1 段剧情对话中播放。', 'ストーリーの会話1つで流れます。'],
        dialN: ['Si sente in {n} dialoghi della Storia e degli Eventi.', 'Plays in {n} Story and Event dialogues.', 'Suena en {n} diálogos de la Historia y los Eventos.', 'Se joue dans {n} dialogues de l’Histoire et des Événements.', '在 {n} 段剧情与活动对话中播放。', 'ストーリーとイベントの会話{n}つで流れます。'],
        showAll: ['Mostra tutti ({n})', 'Show all ({n})', 'Mostrar todos ({n})', 'Tout afficher ({n})', '显示全部（{n}）', 'すべて表示（{n}）'],
        missing: ['Questa musica non si apre: controlla che il file {f}.mp3 sia nella cartella Sound.', 'This track cannot be opened: check that {f}.mp3 is in the Sound folder.', 'Esta pista no se abre: comprueba que {f}.mp3 esté en la carpeta Sound.', 'Ce morceau ne s’ouvre pas : vérifie que {f}.mp3 est dans le dossier Sound.', '无法打开此音乐：请检查 Sound 文件夹中是否有 {f}.mp3。', 'この曲を開けません。Soundフォルダに{f}.mp3があるか確認してください。'],
        noData: ['Non riesco a caricare l’elenco delle musiche. Ricarica la pagina.', 'The music list could not be loaded. Reload the page.', 'No se ha podido cargar la lista de músicas. Recarga la página.', 'Impossible de charger la liste des musiques. Recharge la page.', '无法加载音乐列表，请刷新页面。', '曲の一覧を読み込めません。ページを再読み込みしてください。']
    };
    const t = (k, o) => pick(T[k]).replace(/\{(\w)\}/g, (m, x) => (o && o[x] !== undefined ? o[x] : m));
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
    const mmss = s => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
    const ICON = {
        play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15L19.5 12z"/></svg>',
        pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>',
        prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.4v14H6zM19 5v14L9.4 12z"/></svg>',
        next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5H18v14h-2.4zM5 5l9.6 7L5 19z"/></svg>',
        shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l4 4-4 4V8h-1.6c-1 0-1.6.4-2.3 1.4l-4 5.8C8 16.800 6.900 17.500 5 17.500H3v-2.300h2c1 0 1.600-.4 2.300-1.400l4-5.800C12.400 6.400 13.500 5.700 15.400 5.700H17zM3 5.700h2c1.700 0 2.800.6 3.800 1.900L7.400 9.600C6.700 8.500 6 8 5 8H3zM12.900 14.400l1.300-1.900c.6.900 1 1.700 2 2l.8.1V12l4 4.300-4 4.200v-3.200h-1c-1.500-.1-2.300-1.100-3.100-2.300z"/></svg>',
        one: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2zM12.900 15V9h-1l-2 1v1.200l1.500-.4V15z"/></svg>',
        heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3.500 15.400 3.500 9.300C3.500 6.500 5.600 4.500 8 4.500c1.700 0 3.200.9 4 2.400.8-1.500 2.300-2.400 4-2.400 2.400 0 4.500 2 4.500 4.800 0 6.100-8.500 11.200-8.500 11.200z"/></svg>',
        vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.200v5.600h3.600L12.400 19V5L7.600 9.200zM15 8.400v7.200a4 4 0 0 0 0-7.200zM15 4.200v2.200a6 6 0 0 1 0 11.200v2.200a8.100 8.100 0 0 0 0-15.600z"/></svg>',
        eq: '<span class="mus-eq" aria-hidden="true"><i></i><i></i><i></i></span>',
        wait: '<span class="mus-wait" aria-hidden="true"></span>'
    };

    let DB = null, by = new Map(), shown = [];
    const F = { q: '', cat: '', sort: 'game' };

    /* ---------- preferite, volume, casuale, ripeti: ricordati dal browser ---------- */
    const P = { fav: [], vol: 0.8, mix: false, one: false };
    try { Object.assign(P, JSON.parse(localStorage.getItem('bf_music') || '{}')); } catch (err) { /* memoria del browser non disponibile */ }
    if (!Array.isArray(P.fav)) P.fav = [];
    const save = () => { try { localStorage.setItem('bf_music', JSON.stringify(P)); } catch (err) { /* idem */ } };
    const isFav = f => P.fav.includes(f);

    /* ---------- pezzi ---------- */
    const thumb = x => `../img/Music/${x.i.startsWith('E:') ? 'e-' + x.i.slice(2).replace(/\.\w+$/, '') : 'a-' + x.i}.webp`;
    const big = x => (x.i.startsWith('E:') ? '../img/Event/' + x.i.slice(2) : `../img/Arena%20Battle/dungeon_battle_${x.i}.jpg`);
    const file = x => '../Sound/' + x.f.split('/').map(encodeURIComponent).join('/') + '.mp3';
    const catName = k => pick((DB.c.find(c => c[0] === k) || [])[1] || '');
    const favBtn = x => `<button type="button" class="mus-fav" data-fav="${esc(x.f)}" aria-pressed="${isFav(x.f)}" aria-label="${esc(t(isFav(x.f) ? 'delFav' : 'addFav'))}: ${esc(pick(x.n))}">${ICON.heart}</button>`;
    // riga corta con i primi posti in cui si sente
    function whereLine(x) {
        const names = x.u ? x.u.map(([l]) => pick(DB.l[l][1])) : x.e ? x.e.map(e => pick(DB.en[e])) : [];
        if (names.length) return names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '');
        return x.d ? (x.d === 1 ? t('dial1') : t('dialN', { n: x.d })) : '';
    }

    /* ---------- filtri ---------- */
    function drawTools() {
        const opt = (v, k) => `<option value="${v}"${F.sort === v ? ' selected' : ''}>${esc(t(k))}</option>`;
        const btn = (v, name, ic) => `<button type="button" class="fix-btn${F.cat === v ? ' active' : ''}" data-cat="${v}" aria-pressed="${F.cat === v}">${ic || ''}${esc(name)}</button>`;
        $('musTools').innerHTML =
            `<div class="fix-row mus-row"><input type="search" class="fix-input" id="musQ" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" value="${esc(F.q)}">` +
            `<select class="fix-select" id="musSort" aria-label="${esc(t('sort'))}">${opt('game', 'sGame')}${opt('name', 'sName')}${opt('long', 'sLong')}</select></div>` +
            `<div class="fix-btns mus-cats">${btn('', t('all'))}${DB.c.map(([k, n]) => btn(k, pick(n))).join('')}${btn('fav', t('favs'), ICON.heart)}</div>`;
        $('musQ').addEventListener('input', e => { F.q = e.target.value; drawList(); });
        $('musSort').addEventListener('change', e => { F.sort = e.target.value; drawList(); });
    }
    $('musTools').addEventListener('click', e => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        F.cat = b.dataset.cat;
        $('musTools').querySelectorAll('[data-cat]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
        drawList();
    });

    const hay = x => x.h || (x.h = fold([x.f, [].concat(x.n).join(' '), [].concat((DB.c.find(c => c[0] === x.c) || [])[1]).join(' '),
        (x.u || []).map(([l, d]) => [].concat(DB.l[l][1]).join(' ') + ' ' + d.map(i => [].concat(DB.dn[i]).join(' ')).join(' ')).join(' '),
        (x.e || []).map(i => [].concat(DB.en[i]).join(' ')).join(' ')].join(' ')));

    /* ---------- elenco ---------- */
    function card(x) {
        const w = whereLine(x);
        return `<div class="mus-card" data-f="${esc(x.f)}"><button type="button" class="mus-cover"><img src="${esc(thumb(x))}" alt="" loading="lazy" decoding="async" width="106" height="72"><span class="mus-pl"></span></button>` +
            `<div class="mus-tx"><span class="mus-n">${esc(pick(x.n))}</span><span class="mus-m">${esc(catName(x.c))} · ${mmss(x.s)}</span>${w ? `<span class="mus-w">${esc(w)}</span>` : ''}</div>${favBtn(x)}</div>`;
    }
    function drawList(stay) {
        const words = fold(F.q).split(/\s+/).filter(Boolean);
        shown = DB.t.filter(x => (!F.cat || (F.cat === 'fav' ? isFav(x.f) : x.c === F.cat)) && words.every(w => hay(x).includes(w)));
        if (words.length && F.sort === 'game') {              // prima quelle che hanno le parole nel titolo
            const r = new Map(shown.map(x => { const n = fold([].concat(x.n).join(' ')); return [x, words.every(w => n.includes(w)) ? 0 : 1]; }));
            shown.sort((a, b) => r.get(a) - r.get(b));
        }
        if (F.sort === 'name') { const co = new Intl.Collator(lang(), { numeric: true }); shown.sort((a, b) => co.compare(pick(a.n), pick(b.n))); }
        if (F.sort === 'long') shown.sort((a, b) => b.s - a.s);
        $('musCount').textContent = shown.length ? (shown.length === 1 ? t('one') : t('many', { n: shown.length })) : '';
        const grid = l => `<div class="mus-grid">${l.map(card).join('')}</div>`;
        const groups = !F.cat && !words.length && F.sort === 'game';
        $('musList').innerHTML = !shown.length ? `<p class="mus-none">${esc(t(F.cat === 'fav' && !words.length ? 'noFav' : 'none'))}</p>`
            : groups ? DB.c.map(([k, n]) => `<h2 class="mus-h">${esc(pick(n))}</h2>` + grid(shown.filter(x => x.c === k))).join('') : grid(shown);
        if (!stay) $('musMain').scrollTop = 0;
        mark();
    }
    // accende la scheda della musica che sta suonando
    function mark() {
        document.querySelectorAll('.mus-card').forEach(c => {
            const on = !!cur && c.dataset.f === cur.f, b = c.querySelector('.mus-cover'), want = !on ? 'play' : waiting ? 'wait' : au.paused || failed ? 'play' : 'eq';
            c.classList.toggle('is-on', on);
            if (b.dataset.s !== want + lang()) {
                b.dataset.s = want + lang();
                b.querySelector('.mus-pl').innerHTML = ICON[want];
                b.setAttribute('aria-label', t(want === 'play' ? 'play' : 'pause') + ': ' + pick(by.get(c.dataset.f).n));
            }
        });
    }
    $('musList').addEventListener('click', e => {
        const f = e.target.closest('[data-fav]');
        if (f) { toggleFav(f.dataset.fav); return; }
        const c = e.target.closest('.mus-card');
        if (!c) return;
        if (cur && cur.f === c.dataset.f) toggle(); else { setQueue(shown.map(x => x.f), c.dataset.f); play(c.dataset.f); }
    });
    function toggleFav(f) {
        if (isFav(f)) P.fav = P.fav.filter(x => x !== f); else P.fav.push(f);
        save();
        document.querySelectorAll('[data-fav]').forEach(b => { if (b.dataset.fav === f) { b.setAttribute('aria-pressed', isFav(f)); b.setAttribute('aria-label', t(isFav(f) ? 'delFav' : 'addFav') + ': ' + pick(by.get(f).n)); } });
        if (F.cat === 'fav') drawList(true);
    }

    /* ---------- lettore ---------- */
    const au = new Audio();
    au.preload = 'auto';
    let cur = null, queue = [], waiting = false, held = false, failed = '';
    // sull'iPhone il volume si regola solo con i tasti del telefono: lì il cursore non serve
    au.volume = 0.5;
    const canVol = Math.abs(au.volume - 0.5) < 0.01;
    // x.g porta tutte le musiche più o meno allo stesso volume
    const setVol = () => { if (canVol) au.volume = Math.max(0, Math.min(1, P.vol * P.vol * (cur ? cur.g : 1))); };

    const mixed = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let plain = [];
    function setQueue(list, first) {
        plain = list.slice();
        queue = P.mix ? [first].concat(mixed(plain.filter(f => f !== first))) : plain.slice();
    }
    function cue(f) {
        const x = by.get(f);
        if (!x) return false;
        cur = x;
        failed = '';
        au.src = file(x);
        au.loop = P.one;
        setVol();
        $('musBar').hidden = false;
        drawBar();
        if (!$('musFull').hidden) drawFull();
        try { history.replaceState(null, '', '#' + encodeURIComponent(f)); } catch (err) { /* niente */ }
        if ('mediaSession' in navigator && window.MediaMetadata) {
            navigator.mediaSession.metadata = new MediaMetadata({ title: pick(x.n), artist: 'Brave Frontier', album: catName(x.c), artwork: [{ src: new URL(thumb(x), location.href).href, sizes: '360x248', type: 'image/webp' }] });
        }
        return true;
    }
    function play(f) {
        if (f && (!cur || cur.f !== f) && !cue(f)) return;
        waiting = au.readyState < 3;
        const p = au.play();
        if (p && p.catch) p.catch(err => { waiting = false; if (err && err.name === 'NotAllowedError') state(); });
        state();
    }
    const toggle = () => { if (!cur) return; if (au.paused || failed) { if (failed) { const f = cur.f; cur = null; play(f); } else play(); } else au.pause(); };
    function step(d) {
        if (!queue.length) setQueue(DB.t.map(x => x.f), cur ? cur.f : DB.t[0].f);
        let k = queue.indexOf(cur && cur.f) + d;
        if (k >= queue.length) { if (P.mix) { const last = cur && cur.f; queue = mixed(plain); if (queue[0] === last && queue.length > 1) queue.push(queue.shift()); } k = 0; }
        if (k < 0) k = queue.length - 1;
        if (queue[k] === (cur && cur.f)) { au.currentTime = 0; play(); } else play(queue[k]);
    }
    const prev = () => { if (au.currentTime > 4) au.currentTime = 0; else step(-1); };

    au.addEventListener('playing', () => { waiting = false; failed = ''; state(); });
    au.addEventListener('waiting', () => { waiting = true; state(); });
    au.addEventListener('pause', () => { waiting = false; state(); });
    au.addEventListener('ended', () => step(1));
    au.addEventListener('timeupdate', () => tick());
    au.addEventListener('durationchange', () => tick());
    au.addEventListener('error', () => { if (!cur || !au.src) return; waiting = false; failed = t('missing', { f: cur.f }); state(); });
    if ('mediaSession' in navigator) {
        const h = { play: () => play(), pause: () => au.pause(), previoustrack: prev, nexttrack: () => step(1), seekto: d => { if (d && isFinite(d.seekTime)) au.currentTime = d.seekTime; } };
        Object.keys(h).forEach(k => { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (err) { /* il browser non ha questo comando */ } });
    }

    const b = (a, ic, cls, on) => `<button type="button" class="mus-b${cls ? ' ' + cls : ''}" data-a="${a}" aria-label="${esc(t(a === 'toggle' ? 'play' : a === 'mix' ? 'shuffle' : a === 'one' ? 'repeat' : a))}"${on === undefined ? '' : ` aria-pressed="${on}" title="${esc(t(a === 'mix' ? 'shuffle' : 'repeat'))}"`}>${ic}</button>`;
    const controls = opt => `<div class="mus-ctl">${b('mix', ICON.shuffle, 'is-tog' + opt, P.mix)}${b('prev', ICON.prev, opt.trim())}${b('toggle', ICON.play, 'is-main')}${b('next', ICON.next)}${b('one', ICON.one, 'is-tog' + opt, P.one)}</div>`;
    const seek = () => `<div class="mus-seek"><span class="mus-t" data-now>0:00</span><input type="range" class="mus-r" data-seek min="0" max="1000" step="1" value="0" aria-label="${esc(t('time'))}"><span class="mus-t" data-len>${mmss(cur.s)}</span></div>`;
    const volume = () => `${ICON.vol}<input type="range" class="mus-r" data-vol min="0" max="100" step="1" value="${Math.round(P.vol * 100)}" aria-label="${esc(t('vol'))}">`;

    function drawBar() {
        $('musBar').innerHTML = `<button type="button" class="mus-open" data-a="big" aria-label="${esc(t('big'))}: ${esc(pick(cur.n))}"><img src="${esc(thumb(cur))}" alt=""><span><b>${esc(pick(cur.n))}</b><small>${esc(catName(cur.c))}</small></span></button>` +
            `<div class="mus-mid">${controls(' is-opt')}${seek()}</div><div class="mus-side">${favBtn(cur)}${canVol ? volume() : ''}</div><p class="mus-err" role="alert"></p>`;
        state();
    }
    let lastFocus = null, evAll = false;
    function drawFull() {
        const x = cur, ban = x.i.startsWith('E:'), src = esc(big(x));
        const st = (x.u || []).map(([l, ds]) => `<li><a href="../Story/story.html#${esc(DB.l[l][0])}">${esc(pick(DB.l[l][1]))}</a>: ${ds.map(i => esc(pick(DB.dn[i]))).join(' · ')}</li>`).join('');
        const max = 12, ev = (x.e || []).slice(0, evAll ? undefined : max).map(e => `<a href="../Events/events.html#${esc(e)}">${esc(pick(DB.en[e]))}</a>`).join('');
        const where = (st ? `<h4>${esc(t('story'))}</h4><ul>${st}</ul>` : '') + (ev ? `<h4>${esc(t('events'))}</h4><div class="mus-evs">${ev}</div>${!evAll && x.e.length > max ? `<button type="button" class="mus-all" data-a="all">${esc(t('showAll', { n: x.e.length }))}</button>` : ''}` : '') +
            (x.d ? `<h4></h4><p>${esc(x.d === 1 ? t('dial1') : t('dialN', { n: x.d }))}</p>` : '');
        const old = $('musFull').querySelector('.mus-box'), top = old && old.dataset.f === x.f ? old.scrollTop : 0;
        $('musFull').innerHTML = `<div class="mus-box" role="dialog" aria-modal="true" aria-label="${esc(pick(x.n))}" tabindex="-1" data-f="${esc(x.f)}"><button type="button" class="mus-x" data-a="close" aria-label="${esc(t('close'))}">✕</button>` +
            `<div class="mus-art${ban ? ' is-banner' : ''}">${ban ? `<img src="${src}" alt="">` : ''}<img src="${src}" alt="" onerror="this.onerror=null;this.src='${esc(thumb(x))}'"></div>` +
            `<div class="mus-in"><div class="mus-tt"><div><h2>${esc(pick(x.n))}</h2><p>${esc(catName(x.c))} · ${mmss(x.s)}</p></div>${favBtn(x)}</div>${seek()}${controls('')}${canVol ? `<div class="mus-vol">${volume()}</div>` : ''}<p class="mus-err" role="alert"></p>` +
            `${where ? `<div class="mus-where"><h3>${esc(t('where'))}</h3>${where}</div>` : ''}</div></div>`;
        $('musFull').querySelector('.mus-box').scrollTop = top;
        state();
    }
    function openFull() {
        lastFocus = document.activeElement;
        evAll = false;
        $('musFull').hidden = false;
        drawFull();
        $('musFull').querySelector('.mus-box').focus({ preventScroll: true });
    }
    function closeFull() {
        $('musFull').hidden = true;
        $('musFull').innerHTML = '';
        const o = $('musBar').querySelector('.mus-open');
        if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); else if (o) o.focus({ preventScroll: true });
    }

    // stato dei pulsanti, del tempo e delle schede
    function state() {
        const on = !!cur && !au.paused && !failed, ic = waiting && on ? 'wait' : on ? 'pause' : 'play';
        document.querySelectorAll('[data-a="toggle"]').forEach(x => { if (x.dataset.s !== ic) { x.dataset.s = ic; x.innerHTML = ICON[ic]; } x.setAttribute('aria-label', t(on ? 'pause' : 'play')); });
        document.querySelectorAll('[data-a="mix"]').forEach(x => x.setAttribute('aria-pressed', P.mix));
        document.querySelectorAll('[data-a="one"]').forEach(x => x.setAttribute('aria-pressed', P.one));
        document.querySelectorAll('.mus-err').forEach(x => { if (x.textContent !== failed) x.textContent = failed; });
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = !cur ? 'none' : on ? 'playing' : 'paused';
        document.title = (on ? '▶ ' + pick(cur.n) + ' · ' : '') + 'Brave Frontier - Music';
        mark();
        tick();
    }
    const len = () => (isFinite(au.duration) && au.duration > 0 ? au.duration : cur ? cur.s : 0);
    function tick(at) {
        if (!cur || (held && at === undefined)) return;
        const d = len(), n = at === undefined ? au.currentTime : at, v = d ? Math.min(1000, Math.round((n / d) * 1000)) : 0;
        document.querySelectorAll('[data-seek]').forEach(x => { if (+x.value !== v) x.value = v; x.style.setProperty('--v', v / 10 + '%'); x.setAttribute('aria-valuetext', mmss(n) + ' / ' + mmss(d)); });
        document.querySelectorAll('[data-now]').forEach(x => { x.textContent = mmss(n); });
        document.querySelectorAll('[data-len]').forEach(x => { x.textContent = mmss(d); });
        document.querySelectorAll('[data-vol]').forEach(x => { x.style.setProperty('--v', Math.round(P.vol * 100) + '%'); });
    }
    const act = {
        toggle, prev, next: () => step(1), big: openFull, close: closeFull, all: () => { evAll = true; drawFull(); },
        mix: () => { P.mix = !P.mix; save(); if (cur) setQueue(plain.length ? plain : DB.t.map(x => x.f), cur.f); state(); },
        one: () => { P.one = !P.one; au.loop = P.one; save(); state(); }
    };
    ['musBar', 'musFull'].forEach(id => {
        const box = $(id);
        box.addEventListener('click', e => {
            if (e.target === box && id === 'musFull') { closeFull(); return; }
            const f = e.target.closest('[data-fav]'), a = e.target.closest('[data-a]');
            if (f) toggleFav(f.dataset.fav); else if (a && act[a.dataset.a]) act[a.dataset.a]();
        });
        box.addEventListener('input', e => {
            if (e.target.matches('[data-seek]')) { held = true; tick((e.target.value / 1000) * len()); }
            if (e.target.matches('[data-vol]')) { P.vol = e.target.value / 100; setVol(); save(); document.querySelectorAll('[data-vol]').forEach(x => { x.value = e.target.value; x.style.setProperty('--v', e.target.value + '%'); }); }
        });
        box.addEventListener('change', e => { if (e.target.matches('[data-seek]')) { held = false; const s = (e.target.value / 1000) * len(); try { au.currentTime = s; } catch (err) { /* non ancora pronta */ } tick(s); } });
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !$('musFull').hidden) { closeFull(); return; }
        if (e.key === 'Tab' && !$('musFull').hidden) {        // il fuoco resta dentro al lettore in grande
            const l = [...$('musFull').querySelectorAll('button, a, input')].filter(x => x.offsetParent), a = l[0], z = l[l.length - 1];
            if (e.shiftKey && (document.activeElement === a || !l.includes(document.activeElement))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
            return;
        }
        if (e.key === ' ' && cur && !e.target.closest('input, select, button, a')) { e.preventDefault(); toggle(); }
    });

    /* ---------- avvio ---------- */
    function fromHash() {
        let f = '';
        try { f = decodeURIComponent(location.hash.slice(1)); } catch (err) { /* indirizzo rovinato */ }
        if (!f || !by.has(f) || (cur && cur.f === f)) return;
        setQueue(DB.t.map(x => x.f), f);
        au.pause();
        cue(f);
        const c = [...document.querySelectorAll('.mus-card')].find(x => x.dataset.f === f);
        if (c) c.scrollIntoView({ block: 'center' });
    }
    fetch('../data/music.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
        DB = j;
        by = new Map(j.t.map(x => [x.f, x]));
        P.fav = P.fav.filter(f => by.has(f));
        drawTools();
        drawList();
        fromHash();
        window.addEventListener('hashchange', fromHash);
        window.addEventListener('sitelanguagechange', () => { drawTools(); drawList(true); if (cur) { if (failed) failed = t('missing', { f: cur.f }); drawBar(); } if (!$('musFull').hidden) drawFull(); });
    }).catch(err => { console.warn('musiche:', err); $('musList').innerHTML = `<p class="mus-none">${esc(t('noData'))}</p>`; });
})();
