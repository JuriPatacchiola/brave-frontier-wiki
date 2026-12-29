/* ==========================================================================
   L'EVOCATORE NELLA SEZIONE UNITÀ (dopo main.js; lo usa anche la pagina Evocatore)
   Ogni arma con ogni elemento è un'unità dell'elenco: 23 armi x 6 elementi. Nella scheda si scelgono
   maschio o femmina, la pettinatura e l'elemento; animazioni, "Guarda in grande", effetti delle mosse e
   Full Art sono quelli di tutte le altre unità (main.js).
   Il numero (ID) è quello del gioco: sesso, capelli, arma, elemento (es. 10100101).
   Dati e immagini: summoner-core.js (window.BFSUM). Testi degli effetti: sphere-text.js (window.BFSPH).
   ========================================================================== */
window.SuUnit = (() => {
    'use strict';
    const M = window.BFSUM, S = window.BFSPH;
    if (!M || !S) return null;
    const { pick, LANGS } = M;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : ''));
    const cap = s => s[0].toUpperCase() + s.slice(1);

    /* ---------- testi: it, en, es, fr, zh-CN, ja ---------- */
    const T = {
        male: ['Maschio', 'Male', 'Hombre', 'Homme', '男', '男'],
        female: ['Femmina', 'Female', 'Mujer', 'Femme', '女', '女'],
        sex: ['Sesso', 'Gender', 'Sexo', 'Sexe', '性别', '性別'],
        hair: ['Pettinatura', 'Hairstyle', 'Peinado', 'Coiffure', '发型', '髪型'],
        element: ['Elemento', 'Element', 'Elemento', 'Élément', '属性', '属性'],
        weapon: ['Arma', 'Weapon', 'Arma', 'Arme', '武器', '武器'],
        tier: [['Bronzo', 'Bronze', 'Bronce', 'Bronze', '铜', 'ブロンズ'], ['Argento', 'Silver', 'Plata', 'Argent', '银', 'シルバー'], ['Oro', 'Gold', 'Oro', 'Or', '金', 'ゴールド'], ['Arcobaleno', 'Rainbow', 'Arcoíris', 'Arc-en-ciel', '彩虹', 'レインボー']],
        max: ['Statistiche al massimo: evocatore al livello {l}, arma al livello {n}, senza parametri e abilità EX.', 'Stats at maximum: summoner level {l}, weapon level {n}, without parameters or EX Skills.', 'Estadísticas al máximo: invocador de nivel {l}, arma de nivel {n}, sin parámetros ni habilidades EX.', 'Stats au maximum : invocateur niveau {l}, arme niveau {n}, sans paramètres ni compétences EX.', '满级数值：召唤师{l}级、武器{n}级，不含能力强化与EX技能。', '最大時のステータス：召喚師Lv.{l}、武器Lv.{n}（パラメータとEXスキルなし）。'],
        make: ['Crea il tuo evocatore con quest’arma', 'Create your summoner with this weapon', 'Crea tu invocador con esta arma', 'Crée ton invocateur avec cette arme', '用这把武器创建你的召唤师', 'この武器で召喚師を作る'],
        skills: ['Abilità dell’arma', 'Weapon skills', 'Habilidades del arma', 'Compétences de l’arme', '武器技能', '武器スキル'],
        teaches: ['Abilità EX che insegna', 'EX Skills it teaches', 'Habilidades EX que enseña', 'Compétences EX enseignées', '可学会的EX技能', '習得できるEXスキル'],
        lv: ['livello {n}', 'level {n}', 'nivel {n}', 'niveau {n}', '{n}级', 'Lv.{n}'],
        // come si ottiene l'arma: [tipo, testo]
        start: [['Inizio', 'Start', 'Inicio', 'Départ', '初始', '初期装備'], ['È l’arma con cui si comincia.', 'It is the weapon you start with.', 'Es el arma inicial.', 'C’est l’arme de départ.', '初始武器。', '最初から持っている武器です。']],
        m: [['Missione', 'Mission', 'Misión', 'Mission', '任务', 'ミッション'], ['{m} · {d}', '{m} · {d}', '{m} · {d}', '{m} · {d}', '{m}·{d}', '{m}・{d}']],
        h: [['Sala di Battaglia', 'Battle Hall', 'Sala de Batalla', 'Salle de bataille', '战斗大厅', 'バトルホール'], ['Sfida {n}', 'Challenge {n}', 'Desafío {n}', 'Défi {n}', '第{n}关', '第{n}戦']],
        lvl: [['Livello', 'Level', 'Nivel', 'Niveau', '等级', 'レベル'], ['Porta l’evocatore al livello {n}.', 'Raise the summoner to level {n}.', 'Sube al invocador al nivel {n}.', 'Monte l’invocateur au niveau {n}.', '召唤师达到{n}级。', '召喚師Lv.{n}で入手。']],
        ev: [['Evento', 'Event', 'Evento', 'Événement', '活动', 'イベント'], ['Evento a tempo “{x}”.', 'Limited event “{x}”.', 'Evento limitado “{x}”.', 'Événement limité « {x} ».', '限时活动“{x}”。', '期間限定イベント「{x}」。']],
        jp: [['Versione giapponese', 'Japanese version', 'Versión japonesa', 'Version japonaise', '日版', '日本版'], ['Solo nella versione giapponese.', 'Japanese version only.', 'Solo en la versión japonesa.', 'Version japonaise uniquement.', '仅日版。', '日本版のみ。']],
        no: [['Non disponibile', 'Unavailable', 'No disponible', 'Indisponible', '无法获得', '入手不可'], ['È nei file del gioco, ma non si è mai potuta ottenere.', 'It is in the game files, but it was never obtainable.', 'Está en los archivos del juego, pero nunca se pudo conseguir.', 'Présente dans les fichiers du jeu, mais jamais disponible.', '存在于游戏文件中，但从未开放获取。', 'ゲームのファイルにありますが、入手できたことはありません。']]
    };
    const t = (k, o) => fill(pick(T[k]), o);
    const byLang = f => { const o = {}; LANGS.forEach((l, i) => { o[l] = f(i); }); return o; };
    const tierName = r => pick(T.tier[r - 1]);
    // da dove arriva l'arma: { type, event } in tutte le lingue (la tabella "Come ottenerla" della scheda)
    function source(w) {
        const s = M.data.w[w].src, x = T[s.t === 'lv' ? 'lvl' : s.t], one = (a, i) => (Array.isArray(a) ? a[i] || a[1] || a[0] : a);
        return { type: byLang(i => x[0][i]), event: byLang(i => fill(x[1][i], { n: s.n, x: s.x, m: s.m && one(s.m, i), d: s.d && one(s.d, i) })), map: s.t === 'm' ? s.l : 0 };
    }

    /* ---------- le unità ---------- */
    const ID = /^([12])0([1-3])(\d{4})([1-6])$/;
    const isId = id => { const m = ID.exec(String(id)); return !!(m && M.data && M.data.w[String(Number(m[3]))]); };
    // il personaggio di un numero, tutto al massimo e senza potenziamenti
    const view = id => { const m = ID.exec(String(id)), w = String(Number(m[3])); return { n: '', g: +m[1], h: +m[2], e: +m[4], w, l: M.LV_MAX, wl: M.maxWl(w), p: M.data.p.map(() => 0), x: [], s: '' }; };
    const cache = new Map();
    const lines = f => S.fxGroups(f).map(g => S.fxLine(g.fx)).join('\n');      // un gruppo (stessa condizione) per riga

    function make(c) {
        const id = M.look(c), w = M.data.w[c.w], el = M.ELEMENTS[c.e], hit = M.hits(c);
        const u = {
            id, realId: id, su: c, tier: w.r, fxId: `su${c.w}e${c.e}`, moveType: w.mv,
            name: `${M.TITLE[1]} ${w.n[1]}`, names: byLang(i => `${M.TITLE[i]} ${w.n[i]}`),
            element: 'Element ' + cap(el), rarity: '', circle: ['3', '4', '5', 'omni'][w.r - 1], image: M.src.thum(c), animations: { su: id },
            skills: {}, textData: {}, howToObtain: [source(c.w)]
        };
        const b = u.battle = { atk: { hits: hit[0], dc: hit[1] } };
        ['bb', 'sbb', 'ubb'].forEach(k => {
            const x = M.burst(c, k);
            if (!x || !x.have) return;
            b[k] = { cost: x.c, dc: x.dc, hits: x.f.reduce((n, f) => n + (f.k === 'combo' ? f.h : 0), 0) };
            u.skills[k] = { name: byLang(i => x.n[i]) };
            // la descrizione si scrive nella lingua del momento
            Object.defineProperty(u.skills[k], 'desc', { enumerable: true, get: () => ({ [LANGS[M.li()]]: lines(x.f) }) });
        });
        const st = M.base(c);
        u.stats = { base: {} };
        Object.keys(st).forEach(k => { u.stats.base[k] = st[k].toLocaleString('en-US'); });
        sprite(id, c);
        return u;
    }
    // l'unità di un numero (sempre la stessa)
    function byId(id) {
        id = String(id);
        if (!isId(id)) return null;
        if (!cache.has(id)) cache.set(id, make(view(id)));
        return cache.get(id);
    }
    const list = () => [].concat(...M.WEAPONS.filter(w => M.data.w[w]).map(w => [1, 2, 3, 4, 5, 6].map(e => byId(M.look({ g: 1, h: 1, w, e })))));

    /* il disegno: i due fogli del gioco (sopra e sotto) montati da summoner-core.js. In memoria restano solo gli ultimi */
    const KEEP = 12;
    let used = [];
    function sprite(id, c) {
        if (GameSprite.custom.has(id)) return;
        GameSprite.custom.set(id, () => {
            used = used.filter(x => x !== id).concat(id);
            while (used.length > KEEP) GameSprite.forget(used.shift());
            return M.anim(c).then(a => (a ? GameSprite.prepare(a.data, a.sheet) : null));
        });
    }
    const art = id => (isId(id) ? M.artUrl(view(id)) : Promise.resolve(''));
    // le Full Art di tutte le varianti (stessa arma e stesso elemento), quella aperta per prima
    function artVariants(id) {
        const c = view(id), all = [String(id)];
        [c.g, 3 - c.g].forEach(g => [1, 2, 3].forEach(h => { const x = M.look({ g, h, w: c.w, e: c.e }); if (!all.includes(x)) all.push(x); }));
        return Promise.all(all.map(art)).then(l => l.filter(Boolean));
    }

    /* ---------- elenco: distintivo con l'arma, al posto delle stelle c'è "Evocatore" ---------- */
    const weaponBadge = u => `<span class="su-badge"><img src="${esc(M.src.weapon(u.su.w))}" alt="" loading="lazy" decoding="async"></span>`;
    const weaponName = u => pick(M.data.w[u.su.w].n);
    const tierHtml = u => `<span class="su-tier r${u.tier}">${esc(tierName(u.tier))}</span>`;

    /* ---------- scheda ---------- */
    const el = (id, make2) => document.getElementById(id) || make2();
    const elName = k => window.SiteLang.t('element.' + k);
    // al posto dei tipi (Lord, Anima...): maschio o femmina, pettinatura ed elemento
    function drawPick(u) {
        const box = el('suPick', () => {
            const d = document.createElement('div');
            d.id = 'suPick';
            d.className = 'su-pick notranslate';
            const types = document.querySelector('#unitModal .type-mini-selector');
            types.parentNode.insertBefore(d, types.nextSibling);
            d.addEventListener('click', e => { const b = e.target.closest('[data-su]'); if (b) go(b.dataset.su); });
            return d;
        });
        box.hidden = !u.su;
        if (!u.su) return;
        const c = u.su, focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : '';
        const btn = (k, v, cls, html, title) => {
            const id = M.look(Object.assign({}, c, { [k]: v })), on = c[k] === v;
            return `<button type="button" class="btn-type ${cls}${on ? ' is-on' : ''}" data-su="${id}" data-k="${k}${v}" aria-pressed="${on}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
        };
        box.innerHTML = `<div class="su-row">
                <div class="su-sex" role="group" aria-label="${esc(t('sex'))}">${btn('g', 1, 'su-m', `<i>♂</i>${esc(t('male'))}`)}${btn('g', 2, 'su-f', `<i>♀</i>${esc(t('female'))}`)}</div>
                <div class="su-hair" role="group" aria-label="${esc(t('hair'))}">${[1, 2, 3].map(h => btn('h', h, 'su-h', `<img src="${esc(M.src.thum(c, h))}" alt="" width="40" height="40">`, `${t('hair')} ${'ABC'[h - 1]}`)).join('')}</div>
            </div>
            <div class="su-row su-els" role="group" aria-label="${esc(t('element'))}">${M.ELEMENTS.slice(1).map((k, n) => btn('e', n + 1, 'su-' + k, esc(elName(k)))).join('')}</div>`;
        if (focus) { const b = box.querySelector(`[data-k="${focus}"]`); if (b) b.focus({ preventScroll: true }); }
    }
    // cambia variante: prima si prepara il disegno, così nel riquadro non resta mai il vuoto
    let job = 0;
    function go(id) {
        const u = byId(id), n = ++job;
        if (!u || u === currentUnitOpen) return;
        Promise.race([GameSprite.load(id), new Promise(r => setTimeout(r, 900))]).then(() => {
            if (n === job && currentUnitOpen && currentUnitOpen.su) openModal(u, { swap: true });
        });
    }

    const block = (name, small, f) => `<div class="skill_block"><strong>${esc(name)}</strong>${small ? `<span>${esc(small)}</span><br>` : ''}<small>${lines(f).split('\n').map(esc).join('<br>')}</small></div>`;
    const weaponSkills = (w, wl) => M.skillsAt(w, wl).map(i => block(pick(M.data.s[i].n), '', M.data.s[i].f)).join('');
    function drawText(u) {
        const area = document.querySelector('#unitModal .unit_details_scroll_area'), sk = area.querySelector('.skills_container');
        const intro = el('suIntro', () => { const d = document.createElement('div'); d.id = 'suIntro'; d.className = 'info_section notranslate'; area.insertBefore(d, sk); return d; });
        const more = el('suMore', () => { const d = document.createElement('div'); d.id = 'suMore'; d.className = 'notranslate'; const b = document.getElementById('battleArea') || sk; b.parentNode.insertBefore(d, b.nextSibling); return d; });
        intro.hidden = more.hidden = !u.su;
        ['summonQuote', 'fusionQuote', 'evolveQuote', 'unitLore'].forEach(k => { const p = document.getElementById(k), s = p && p.closest('.info_section'); if (s) s.hidden = !!u.su; });
        if (!u.su) return;
        const c = u.su, w = M.data.w[c.w];
        // si parte dal personaggio salvato, con questo aspetto e quest'arma
        const mine = M.clean(Object.assign(M.get(), { g: c.g, h: c.h, e: c.e, w: c.w, wl: c.wl }));
        intro.innerHTML = `<h3 class="su-h3"><img src="${esc(M.src.weapon(c.w))}" alt="" width="40" height="40">${esc(pick(w.n))}</h3>
            <p>${esc(pick(w.d))}</p><p class="su-note">${esc(t('max', { l: M.LV_MAX, n: c.wl }))}</p>
            <a class="su-link" href="../Summoner/summoner.html#prova=${esc(M.encode(mine))}">${esc(t('make'))}</a>`;
        more.innerHTML = `<div class="info_section"><h3>${esc(t('skills'))}</h3>${weaponSkills(c.w, c.wl)}</div>
            <div class="info_section"><h3>${esc(t('teaches'))}</h3>${w.ex.map(([l, i]) => block(pick(M.data.x[i].n), t('lv', { n: l }), M.data.x[i].f)).join('')}</div>`;
    }
    // chiamata da openModal per tutte le unità: per quelle normali toglie i pezzi dell'evocatore
    function sheet(u) {
        document.getElementById('unitModal').classList.toggle('is-su', !!u.su);
        drawPick(u);
        drawText(u);
    }

    return { T, t, make, byId, isId, list, load: M.load, view, art, artVariants, weaponBadge, weaponName, tierName, tierHtml, title: () => pick(M.TITLE), source, lines, sheet };
})();
