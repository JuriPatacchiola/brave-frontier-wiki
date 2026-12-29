/* ==========================================================================
   EVOCATORE: si crea il proprio personaggio del 3° capitolo e se ne vede la scheda.
   Dati, salvataggio e numeri: summoner-core.js (window.BFSUM). Testi degli effetti: sphere-text.js.
   Riquadro dell'animazione, "Guarda in grande" e Full Art: Units/assets/main.js, gli stessi delle unità;
   l'evocatore come unità: Units/assets/summoner-unit.js (window.SuUnit).
   Il personaggio si salva da solo in questo browser; con "Copia il link" si porta su un altro telefono o PC.
   Indirizzi: #<codice> apre un personaggio ricevuto con il link, #prova=<codice> un'arma vista nella sezione Unità.
   ========================================================================== */
(function () {
    'use strict';
    const M = window.BFSUM, S = window.BFSPH, U = window.SuUnit;
    const { pick } = M, { num } = S;
    const $ = id => document.getElementById(id);
    const page = $('sumPage'), main = $('sumMain');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : ''));
    // telefono (dritto o girato): aspetto, nome e bottoni stanno nella prima scheda
    const small = window.matchMedia('(max-width: 760px), (max-height: 560px)');

    /* ---------- testi: it, en, es, fr, zh-CN, ja ---------- */
    const T = {
        intro: ['Crea il tuo personaggio del terzo capitolo: scegli aspetto, elemento e arma, poi portalo in squadra.', 'Create your own chapter 3 character: pick a look, an element and a weapon, then bring it into your squad.', 'Crea tu personaje del tercer capítulo: elige aspecto, elemento y arma, y llévalo a tu equipo.', 'Crée ton personnage du troisième chapitre : choisis l’apparence, l’élément et l’arme, puis emmène-le dans ton équipe.', '创建你的第三章角色：选择外观、属性和武器，然后带进队伍。', '第3章の自分だけのキャラクターを作ろう。見た目・属性・武器を選んで、パーティへ。'],
        tMe: ['Personaggio', 'Character', 'Personaje', 'Personnage', '角色', 'キャラ'],
        tWeapon: ['Arma', 'Weapon', 'Arma', 'Arme', '武器', '武器'],
        tEx: ['Abilità EX', 'EX Skills', 'Habilidades EX', 'Compétences EX', 'EX技能', 'EXスキル'],
        tParam: ['Parametri', 'Parameters', 'Parámetros', 'Paramètres', '能力强化', 'パラメータ'],
        tLeader: ['Leader Skill', 'Leader Skill', 'Leader Skill', 'Leader Skill', '队长技能', 'リーダースキル'],
        tGuide: ['Guida', 'Guide', 'Guía', 'Guide', '指南', 'ガイド'],
        name: ['Nome', 'Name', 'Nombre', 'Nom', '名字', '名前'],
        namePh: ['Scrivi il tuo nome', 'Type your name', 'Escribe tu nombre', 'Écris ton nom', '输入名字', '名前を入力'],
        use: ['Usa in Squadra', 'Use in Squad', 'Usar en el equipo', 'Utiliser dans l’équipe', '加入队伍', 'パーティで使う'],
        link: ['Copia il link', 'Copy link', 'Copiar enlace', 'Copier le lien', '复制链接', 'リンクをコピー'],
        linked: ['Link copiato', 'Link copied', 'Enlace copiado', 'Lien copié', '链接已复制', 'リンクをコピーしました'],
        random: ['A caso', 'Random', 'Al azar', 'Au hasard', '随机', 'ランダム'],
        saved: ['Si salva da solo in questo browser.', 'Saved automatically in this browser.', 'Se guarda solo en este navegador.', 'Enregistré automatiquement dans ce navigateur.', '自动保存在此浏览器中。', 'このブラウザに自動保存されます。'],
        hp: ['PS', 'HP', 'PV', 'PV', 'HP', 'HP'], atk: ['ATT', 'ATK', 'ATQ', 'ATT', '攻击', '攻撃'], def: ['DIF', 'DEF', 'DEF', 'DÉF', '防御', '防御'], rec: ['REC', 'REC', 'REC', 'REC', '回复', '回復'],
        asLeader: ['con la sua Leader Skill', 'with its Leader Skill', 'con su Leader Skill', 'avec sa Leader Skill', '含队长技能', 'リーダースキル込み'],
        sumLv: ['Livello dell’evocatore', 'Summoner level', 'Nivel del invocador', 'Niveau de l’invocateur', '召唤师等级', '召喚師レベル'],
        wLv: ['Livello dell’arma', 'Weapon level', 'Nivel del arma', 'Niveau de l’arme', '武器等级', '武器レベル'],
        lvS: ['Lv.{n}', 'Lv.{n}', 'Nv.{n}', 'Niv.{n}', 'Lv.{n}', 'Lv.{n}'],
        gives: ['L’arma aggiunge', 'The weapon adds', 'El arma añade', 'L’arme ajoute', '武器加成', '武器の補正'],
        locked: ['Si sblocca al livello {n} dell’arma', 'Unlocks at weapon level {n}', 'Se desbloquea en el nivel {n} del arma', 'Débloqué au niveau {n} de l’arme', '武器{n}级解锁', '武器Lv.{n}で解放'],
        noUbb: ['Quest’arma non ha una UBB.', 'This weapon has no UBB.', 'Esta arma no tiene UBB.', 'Cette arme n’a pas d’UBB.', '该武器没有UBB。', 'この武器にUBBはありません。'],
        nextAt: ['Al livello {n} diventano:', 'At level {n} they become:', 'En el nivel {n} pasan a ser:', 'Au niveau {n}, elles deviennent :', '{n}级时变为：', 'Lv.{n}で次に変化：'],
        where: ['Come si ottiene', 'How to get it', 'Cómo se consigue', 'Comment l’obtenir', '获取方式', '入手方法'],
        toStory: ['Vai alla mappa', 'Open the map', 'Ver el mapa', 'Voir la carte', '查看地图', 'マップを見る'],
        exHint: ['Se ne possono usare 2 insieme, anche con un’altra arma. Si imparano salendo di livello con le armi.', 'You can use 2 at once, even with another weapon. They are learned by leveling weapons.', 'Puedes usar 2 a la vez, incluso con otra arma. Se aprenden subiendo de nivel las armas.', 'Tu peux en utiliser 2 à la fois, même avec une autre arme. On les apprend en montant le niveau des armes.', '可同时装备2个，更换武器也有效。提升武器等级即可学会。', '同時に2つまで。武器を変えても使えます。武器のレベルを上げると習得。'],
        exFree: ['Posto libero', 'Empty slot', 'Espacio libre', 'Emplacement libre', '空位', '空き'],
        exFull: ['Hai già 2 abilità EX: togline una.', 'You already have 2 EX Skills: remove one.', 'Ya tienes 2 habilidades EX: quita una.', 'Tu as déjà 2 compétences EX : retires-en une.', '已装备2个EX技能，请先移除一个。', 'EXスキルは2つまで。1つ外してください。'],
        learn: ['{w}, livello {n}', '{w}, level {n}', '{w}, nivel {n}', '{w}, niveau {n}', '{w} {n}级', '{w} Lv.{n}'],
        remove: ['Togli', 'Remove', 'Quitar', 'Retirer', '移除', '外す'],
        search: ['Cerca un nome o un effetto', 'Search a name or an effect', 'Busca un nombre o un efecto', 'Cherche un nom ou un effet', '搜索名称或效果', '名前・効果で検索'],
        none: ['Nessun risultato.', 'No results.', 'Sin resultados.', 'Aucun résultat.', '没有结果。', '見つかりません。'],
        sp: ['Punti SP usati: {a}', 'SP used: {a}', 'Puntos SP usados: {a}', 'Points SP utilisés : {a}', '已用SP：{a}', '使用SP：{a}'],
        spHint: ['Nel gioco i punti SP si guadagnano salendo di livello e giocando il terzo capitolo.', 'In the game you earn SP by leveling up and playing chapter 3.', 'En el juego los SP se ganan subiendo de nivel y jugando el tercer capítulo.', 'Dans le jeu, on gagne des SP en montant de niveau et en jouant le troisième chapitre.', '游戏中升级和游玩第三章可获得SP。', 'ゲームではレベルアップや第3章のプレイでSPを獲得します。'],
        allMax: ['Tutti al massimo', 'Max all', 'Todos al máximo', 'Tout au maximum', '全部最大', 'すべて最大'],
        allZero: ['Azzera', 'Reset', 'Poner a cero', 'Remettre à zéro', '清零', 'リセット'],
        needs: ['Prima porta al massimo “{x}”', 'Max out “{x}” first', 'Primero sube al máximo “{x}”', 'Monte d’abord « {x} » au maximum', '先将“{x}”升满', '先に「{x}」を最大にする'],
        off: ['Non attivo', 'Not active', 'Inactivo', 'Inactif', '未激活', '未習得'],
        less: ['Diminuisci {x}', 'Lower {x}', 'Bajar {x}', 'Diminuer {x}', '降低{x}', '{x}を下げる'],
        more: ['Aumenta {x}', 'Raise {x}', 'Subir {x}', 'Augmenter {x}', '提高{x}', '{x}を上げる'],
        lsHint: ['L’evocatore non usa sfere normali: ne porta una speciale che diventa la sua Leader Skill.', 'The summoner can’t use normal spheres: it carries a special one that becomes its Leader Skill.', 'El invocador no usa esferas normales: lleva una especial que se convierte en su Leader Skill.', 'L’invocateur n’utilise pas de sphères normales : il en porte une spéciale qui devient sa Leader Skill.', '召唤师不能装备普通球体，而是装备一个特殊球体作为队长技能。', '召喚師は通常のスフィアを装備できず、専用スフィアがリーダースキルになります。'],
        lsNone: ['Nessuna sfera', 'No sphere', 'Sin esfera', 'Aucune sphère', '无球体', 'スフィアなし'],
        lsOnly: ['Vale per tutta la squadra quando l’evocatore è il leader.', 'Works for the whole squad when the summoner is the leader.', 'Vale para todo el equipo cuando el invocador es el líder.', 'S’applique à toute l’équipe quand l’invocateur est leader.', '召唤师担任队长时对全队生效。', '召喚師がリーダーのとき、パーティ全体に効果。'],
        openSph: ['Scheda della sfera', 'Sphere details', 'Ficha de la esfera', 'Fiche de la sphère', '球体详情', 'スフィアの詳細'],
        fail: ['Dati non caricati. Controlla la connessione e ricarica la pagina.', 'Data not loaded. Check your connection and reload the page.', 'Datos no cargados. Revisa la conexión y recarga la página.', 'Données non chargées. Vérifie la connexion et recharge la page.', '数据加载失败，请检查网络并刷新页面。', 'データを読み込めませんでした。接続を確認して再読み込みしてください。'],
        shared: ['Hai aperto un personaggio condiviso. Il tuo resta salvato finché non cambi qualcosa.', 'You opened a shared character. Yours stays saved until you change something.', 'Has abierto un personaje compartido. El tuyo sigue guardado hasta que cambies algo.', 'Tu as ouvert un personnage partagé. Le tien reste enregistré tant que tu ne changes rien.', '你打开了分享的角色。在你修改之前，自己的角色仍会保留。', '共有されたキャラクターを表示中。何か変更するまで、自分のキャラクターは残ります。'],
        prova: ['Stai provando quest’arma. Il tuo personaggio resta com’è finché non cambi qualcosa.', 'You are trying this weapon. Your character stays as it is until you change something.', 'Estás probando esta arma. Tu personaje sigue igual hasta que cambies algo.', 'Tu essaies cette arme. Ton personnage reste tel quel tant que tu ne changes rien.', '你正在试用这把武器。在你修改之前，自己的角色不会改变。', 'この武器を試しています。何か変更するまで、自分のキャラクターはそのままです。'],
        inUnits: ['Apri la scheda in Unità', 'Open its page in Units', 'Abrir la ficha en Unidades', 'Ouvrir la fiche dans Unités', '在单位页面中查看', 'ユニットのページで見る'],
        guide: [
            [['Quando si sblocca', 'When it unlocks', 'Cuándo se desbloquea', 'Quand il se débloque', '何时解锁', '解放条件'], ['L’evocatore arriva con il terzo capitolo, dopo aver sconfitto Karna Masta. All’inizio combatte solo lì; finita la terra di St. Creek si può portare anche nelle altre missioni.', 'The summoner arrives with chapter 3, after Karna Masta is defeated. At first it only fights there; once St. Creek is cleared you can take it to other quests too.', 'El invocador llega con el tercer capítulo, tras derrotar a Karna Masta. Al principio solo lucha allí; al completar St. Creek puedes llevarlo también a otras misiones.', 'L’invocateur arrive avec le troisième chapitre, après la défaite de Karna Masta. Au début, il ne combat que là ; une fois St. Creek terminé, tu peux l’emmener dans les autres missions.', '击败卡尔纳·马斯塔后开启第三章并获得召唤师。起初只能在第三章使用，通关圣克里克后可带到其他任务。', 'カルナ・マスタを倒して第3章に入ると登場。最初は第3章専用だが、セントクリークをクリアすると他のクエストにも連れて行ける。']],
            [['In squadra', 'In the squad', 'En el equipo', 'Dans l’équipe', '在队伍中', 'パーティでは'], ['Se ne può mettere uno solo per squadra. Non ha tipo, Potenziamento SP, legami o sfere normali: al loro posto ha armi, parametri e abilità EX.', 'Only one per squad. It has no type, SP Enhancement, bonds or normal spheres: weapons, parameters and EX Skills take their place.', 'Solo uno por equipo. No tiene tipo, mejora SP, vínculos ni esferas normales: en su lugar tiene armas, parámetros y habilidades EX.', 'Un seul par équipe. Il n’a ni type, ni amélioration SP, ni liens, ni sphères normales : à la place, il a des armes, des paramètres et des compétences EX.', '每队只能编入一名。没有类型、SP强化、羁绊和普通球体，取而代之的是武器、能力强化和EX技能。', '1パーティに1人だけ。タイプ・SP強化・絆・通常スフィアはなく、代わりに武器・パラメータ・EXスキルを持つ。']],
            [['I numeri', 'The numbers', 'Los números', 'Les chiffres', '数值计算', 'ステータス'], ['Le statistiche dell’evocatore e dell’arma si sommano, poi si aggiungono tutte le percentuali di parametri, abilità dell’arma e abilità EX.', 'Summoner and weapon stats are added together, then every percentage from parameters, weapon skills and EX Skills is applied.', 'Se suman las estadísticas del invocador y del arma, y luego se aplican todos los porcentajes de parámetros, habilidades del arma y habilidades EX.', 'On additionne les statistiques de l’invocateur et de l’arme, puis on applique tous les pourcentages des paramètres, des compétences de l’arme et des compétences EX.', '召唤师与武器的数值相加后，再计算能力强化、武器技能和EX技能的全部百分比。', '召喚師と武器の数値を合計し、パラメータ・武器スキル・EXスキルの％をすべて加えます。']],
            [['Far crescere l’arma', 'Leveling the weapon', 'Subir el arma', 'Faire progresser l’arme', '培养武器', '武器の育成'], ['L’arma sale di livello combattendo. Livello dopo livello migliorano BB e SBB e cambiano le abilità; le armi migliori arrivano al livello 100 e hanno anche una UBB.', 'The weapon levels up by fighting. Level after level its BB and SBB improve and its skills change; the best weapons reach level 100 and also have a UBB.', 'El arma sube de nivel combatiendo. Nivel a nivel mejoran la BB y la SBB y cambian las habilidades; las mejores armas llegan al nivel 100 y además tienen UBB.', 'L’arme monte de niveau en combattant. Au fil des niveaux, la BB et la SBB s’améliorent et les compétences changent ; les meilleures armes atteignent le niveau 100 et ont aussi une UBB.', '武器通过战斗升级。随着等级提升，BB和SBB会增强，技能也会变化；顶级武器可达100级并拥有UBB。', '武器は戦闘で成長します。レベルが上がるとBB・SBBが強化され、スキルも変化。最高級の武器はLv.100まで上がり、UBBも使えます。']]
        ]
    };
    const t = (k, o) => fill(pick(T[k]), o);
    const lvT = n => t('lvS', { n });
    const elName = k => window.SiteLang.t('element.' + k);        // stessi nomi della lista unità
    const TABS = [['me', 'tMe'], ['weapon', 'tWeapon'], ['ex', 'tEx'], ['param', 'tParam'], ['leader', 'tLeader'], ['guide', 'tGuide']];
    const STATS = ['hp', 'atk', 'def', 'rec'];

    /* ---------- stato ---------- */
    let c = null, tab = small.matches ? 'me' : 'weapon', spheres = null, shared = false, query = '', note = '';
    const D = () => M.data;
    const lsFx = () => (c.s && spheres && spheres[c.s] ? spheres[c.s].fx : []);
    const element = () => M.ELEMENTS[c.e];

    function set(patch, what) {
        const clean = M.clean(Object.assign({}, c, patch));
        const look = M.look(clean) !== M.look(c);
        c = clean;
        M.save(c);
        if (shared) { shared = false; note = ''; history.replaceState(null, '', location.pathname + location.search); }
        drawLook();
        drawTop();
        if (look) drawArena();
        if (what !== 'quiet') drawTab();
    }

    /* ---------- pezzi ---------- */
    const fxText = f => U.lines(f).split('\n').map(esc).join('<br>');
    const slider = (id, label, v, max) => `<div class="sum-range"><label for="${id}">${esc(label)}</label><output id="${id}V">${v}<i> / ${max}</i></output><input type="range" id="${id}" min="1" max="${max}" value="${v}" style="--v:${(v - 1) / Math.max(1, max - 1) * 100}%"></div>`;
    const box = (title, html, id) => `<section class="info_section"${id ? ` id="${id}"` : ''}><h3>${title}</h3>${html}</section>`;

    /* ---------- fascia in alto: nome, sesso, pettinatura, elemento e arma. Si scrive una volta, poi si accendono i bottoni ---------- */
    function drawLook(fresh) {
        const el = $('sumLook');
        if (fresh) {
            const btn = (k, v, html, cls, title) => `<button type="button" class="fix-btn${cls}" data-set="${k}" data-v="${v}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
            el.innerHTML = `<div class="fix-in">
                <div class="fix-row sum-row">
                    <input class="fix-input" id="sumNameIn" type="text" maxlength="${M.NAME_MAX}" autocomplete="off" spellcheck="false" placeholder="${esc(t('namePh'))}" aria-label="${esc(t('name'))}">
                    <div class="sum-sex" role="group" aria-label="${esc(U.t('sex'))}">${[1, 2].map(g => { const n = U.t(g === 1 ? 'male' : 'female'); return btn('g', g, `<i aria-hidden="true">${g === 1 ? '♂' : '♀'}</i><span>${esc(n)}</span>`, '', n); }).join('')}</div>
                    <div class="sum-hair" role="group" aria-label="${esc(U.t('hair'))}">${[1, 2, 3].map(h => btn('h', h, '<img alt="" width="102" height="102" decoding="async" onerror="this.style.visibility=\'hidden\'" onload="this.style.visibility=\'\'">', ' sum-hb', `${U.t('hair')} ${'ABC'[h - 1]}`)).join('')}</div>
                    <div class="sum-els" role="group" aria-label="${esc(U.t('element'))}">${M.ELEMENTS.slice(1).map((k, n) => `<button type="button" class="fix-btn" data-set="e" data-v="${n + 1}" data-elem="${k}">${esc(elName(k))}</button>`).join('')}</div>
                </div>
                <div class="sum-weapons" role="radiogroup" aria-label="${esc(t('tWeapon'))}">${M.WEAPONS.map(k => `<label class="sum-w r${D().w[k].r}" title="${esc(pick(D().w[k].n))}"><input type="radio" name="w" value="${k}" aria-label="${esc(pick(D().w[k].n))}"><img src="${esc(M.src.weapon(k))}" alt="" width="98" height="98" decoding="async"></label>`).join('')}</div>
            </div>`;
        }
        const name = $('sumNameIn');
        if (name.value !== c.n && document.activeElement !== name) name.value = c.n;
        el.querySelectorAll('[data-set]').forEach(b => {
            const k = b.dataset.set, v = Number(b.dataset.v), on = c[k] === v;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on);
            if (k !== 'h') return;
            const img = b.firstElementChild, src = M.src.thum(c, v);
            if (img.getAttribute('src') !== src) img.src = src;
        });
        el.querySelectorAll('.sum-w').forEach(l => { const on = l.firstElementChild.value === c.w; l.classList.toggle('is-on', on); l.firstElementChild.checked = on; });
    }

    /* ---------- nome, elemento, arma e statistiche ---------- */
    function drawTop() {
        const st = M.stats(c, lsFx()), w = D().w[c.w], m = note || (shared ? t('shared') : '');
        page.dataset.el = element();
        $('sumTop').innerHTML = `<h2>${esc(M.title(c))}</h2>
            <p class="sum-sub"><b>${esc(elName(element()))}</b> ${esc(pick(w.n))} ${U.tierHtml({ tier: w.r })}</p>
            ${m ? `<p class="sum-note" role="status">${esc(m)}</p>` : ''}
            <div class="stats_grid">${STATS.map(k => `<div class="stat-item"><span>${esc(t(k))}</span><b>${num(st.final[k])}${st.pct[k] ? `<small>+${num(st.pct[k])}%</small>` : ''}</b></div>`).join('')}</div>
            ${lsFx().length ? `<p class="sum-lead">${esc(t('asLeader'))}</p>` : ''}`;
        const use = $('sumUse');
        if (use) use.href = '../Team/team.html#evocatore' + (shared ? '=' + M.encode(c) : '');
    }

    /* ---------- riquadro: l'animazione (come in Unità) e, accanto, l'illustrazione ---------- */
    let stageJob = 0;
    function drawArena() {
        const u = U.byId(M.look(c)), n = ++stageJob;
        const show = () => {
            if (n !== stageJob) return;
            const first = !currentUnitOpen;
            currentUnitOpen = u;                    // l'unità del riquadro (main.js)
            if (first) changeArenaBackground();
            showMotion(first ? 'default' : currentMotion());
        };
        // prima si prepara il disegno: nel riquadro non resta mai il vuoto
        if (currentUnitOpen) Promise.race([GameSprite.load(u.realId), new Promise(r => setTimeout(r, 900))]).then(show);
        else show();
        M.art(c).then(cv => {
            if (n !== stageJob) return;
            const fig = $('sumFig');
            fig.textContent = '';
            if (cv) fig.appendChild(trim(cv));
        });
    }
    // l'illustrazione senza i bordi vuoti
    function trim(cv) {
        const k = 160 / Math.max(cv.width, cv.height), w = Math.max(1, Math.round(cv.width * k)), h = Math.max(1, Math.round(cv.height * k));
        const s = document.createElement('canvas');
        s.width = w;
        s.height = h;
        const x = s.getContext('2d', { willReadFrequently: true });
        x.drawImage(cv, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data;
        let l = w, r = -1, a = h, b = -1;
        for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 24) { const px = n % w, py = (n - px) / w; if (px < l) l = px; if (px > r) r = px; if (py < a) a = py; b = py; }
        if (r < 0) return cv;
        const X = Math.max(0, Math.floor((l - 1) / k)), Y = Math.max(0, Math.floor((a - 1) / k)), W = Math.min(cv.width, Math.ceil((r + 2) / k)) - X, H = Math.min(cv.height, Math.ceil((b + 2) / k)) - Y;
        const out = document.createElement('canvas');
        out.width = W;
        out.height = H;
        out.getContext('2d').drawImage(cv, X, Y, W, H, 0, 0, W, H);
        return out;
    }
    // il personaggio cresce con il riquadro (nella scheda delle unità il riquadro è alto 430 px)
    const arena = $('sumArena');
    let arenaH = 0;
    function sizeArena() {
        const h = arena.clientHeight;
        if (!h || arena.classList.contains('is-viewer') || h === arenaH) return;
        arenaH = h;
        arena.style.setProperty('--arena-scale', Math.min(1.3, Math.max(0.5, 0.92 * h / 430)).toFixed(3));
        fitVisibleGifs();
    }
    if (window.ResizeObserver) new ResizeObserver(sizeArena).observe(arena);
    else window.addEventListener('resize', sizeArena);

    /* ---------- schede ---------- */
    function frame() {
        $('sumTabs').innerHTML = TABS.map(([k, x]) => `<button type="button" class="fix-btn" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="${k === 'me' ? 'sumMe' : 'sumPanel'}">${esc(t(x))}</button>`).join('');
        $('sumActs').innerHTML = `<a class="sum-btn is-main" id="sumUse" href="../Team/team.html#evocatore">${esc(t('use'))}</a>
            <button type="button" class="sum-btn" data-act="random">${esc(t('random'))}</button>
            <button type="button" class="sum-btn" data-act="link"><span id="sumLink">${esc(t('link'))}</span></button>`;
        $('sumMe').setAttribute('aria-labelledby', 'tab-me');
    }
    // telefono: la fascia, il nome e i bottoni diventano il contenuto della scheda "Personaggio"
    function place() {
        const look = $('sumLook'), top = $('sumTop'), tools = $('sumTools'), sheet = $('sumSheet');
        if (small.matches) $('sumMe').append(look, top, tools);
        else {
            page.insertBefore(look, sheet);
            sheet.insertBefore(tools, $('sumTabs'));
            sheet.insertBefore(top, $('sumTabs'));
        }
    }
    function drawTab() {
        if (tab === 'me' && !small.matches) tab = 'weapon';
        page.dataset.tab = tab;
        document.querySelectorAll('.sum-tabs button').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
        const p = $('sumPanel'), h = $('sumHead');
        p.setAttribute('aria-labelledby', 'tab-' + tab);
        $('sumMe').hidden = tab !== 'me';
        p.hidden = tab === 'me';
        if (tab !== 'me') PANELS[tab](p, h);
        h.hidden = tab === 'me' || !h.firstElementChild;
    }
    const PANELS = {
        weapon(p, top) {
            const w = D().w[c.w], src = U.source(c.w), L = M.LANGS[M.li()];
            top.innerHTML = '';
            p.innerHTML = box(`${esc(pick(w.n))} ${U.tierHtml({ tier: w.r })}`, `<p>${esc(pick(w.d))}</p>${slider('sumWl', t('wLv'), c.wl, M.maxWl(c.w))}<p class="sum-line" id="sumGives"></p><a class="su-link" href="../Units/library-unit.html?id=${M.look(c)}">${esc(t('inUnits'))}</a>`)
                + '<section class="skills_container" id="sumBursts"></section><section class="info_section battle_area" id="sumBattle"></section>'
                + box(esc(U.t('skills')), '<div id="sumWs"></div>')
                + box(esc(U.t('teaches')), `<div class="sum-list">${w.ex.map(([l, i]) => exCard(i, l)).join('')}</div>`)
                + box(esc(t('where')), `<p class="sum-line"><b>${esc(src.type[L])}</b> ${esc(src.event[L])}${src.map ? ` <a href="../Story/story.html#casa-evocatore/${src.map}">${esc(t('toStory'))}</a>` : ''}</p>`);
            drawWeaponLevel();
        },
        ex(p, top) {
            const old = top.querySelector('#sumFind');              // mentre si scrive il campo non si tocca
            const slots = [0, 1].map(n => { const i = c.x[n]; return i ? `<div class="sum-chip"><button type="button" class="sum-chip-n" data-find="${i}">${esc(pick(D().x[i].n))}</button><button type="button" class="sum-chip-x" data-ex="${i}" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}: ${esc(pick(D().x[i].n))}">✕</button></div>` : `<div class="sum-chip is-free">${esc(t('exFree'))}</div>`; }).join('');
            if (old) top.querySelector('.sum-chips').innerHTML = slots;
            else top.innerHTML = `<div class="sum-exh"><input type="search" class="fix-input" id="sumFind" autocomplete="off" spellcheck="false" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" value="${esc(query)}"><div class="sum-chips">${slots}</div></div>`;
            p.innerHTML = `<p class="sum-hint">${esc(t('exHint'))}</p><div class="sum-list" id="sumExList"></div>`;
            exList();
        },
        param(p, top) {
            const n = num(M.spNeed(c)), bar = top.querySelector('#sumLv');      // la barra del livello resta la stessa mentre si trascina
            if (bar) top.querySelector('#sumSp').textContent = t('sp', { a: n });
            else top.innerHTML = `<div class="sum-ph">${slider('sumLv', t('sumLv'), c.l, M.LV_MAX)}<div class="sum-spbar"><b id="sumSp">${esc(t('sp', { a: n }))}</b><button type="button" class="fix-btn" data-act="pmax">${esc(t('allMax'))}</button><button type="button" class="fix-btn" data-act="pzero">${esc(t('allZero'))}</button></div></div>`;
            p.innerHTML = `<p class="sum-hint">${esc(t('spHint'))}</p><div class="sum-params">${D().p.map((x, i) => paramRow(x, i)).join('')}</div>`;
        },
        leader(p, top) {
            top.innerHTML = '';
            const head = `<p class="sum-hint">${esc(t('lsHint'))} ${esc(t('lsOnly'))}</p>`;
            if (!spheres) { p.innerHTML = head + '<p class="sum-wait" aria-busy="true"></p>'; loadSpheres().then(() => { if (tab === 'leader') drawTab(); }).catch(() => { if (tab === 'leader') p.innerHTML = head + `<p class="sum-line">${esc(t('fail'))}</p>`; }); return; }
            const ids = Object.keys(spheres).filter(i => spheres[i].t === 99).sort((a, b) => spheres[a].r - spheres[b].r || a - b);
            p.innerHTML = head + `<div class="sum-list" role="radiogroup" aria-label="${esc(t('tLeader'))}">
                <label class="sum-card sum-ls${c.s ? '' : ' is-on'}"><input type="radio" name="s" value=""${c.s ? '' : ' checked'}><h4>${esc(t('lsNone'))}</h4></label>
                ${ids.map(i => { const o = spheres[i]; return `<label class="sum-card sum-ls${c.s === i ? ' is-on' : ''}"><input type="radio" name="s" value="${i}"${c.s === i ? ' checked' : ''}><img src="../img/Sphere/${esc(o.i)}.png" alt="" width="52" height="52" loading="lazy" decoding="async"><div><h4>${esc(S.nameOf(o.n))} <i class="sum-stars">${'★'.repeat(o.r)}</i></h4><small>${fxText(o.fx)}</small><a href="../Sphere/sphere.html#${i}">${esc(t('openSph'))}</a></div></label>`; }).join('')}</div>`;
        },
        guide(p, top) { top.innerHTML = ''; p.innerHTML = `<p class="sum-hint">${esc(t('intro'))} ${esc(t('saved'))}</p>` + T.guide.map(([h, x]) => box(esc(pick(h)), `<p>${esc(pick(x))}</p>`)).join(''); }
    };

    // le parti che cambiano con il livello dell'arma (mentre si trascina la barra si riscrivono solo queste)
    function drawWeaponLevel() {
        const w = D().w[c.w], row = w.lv[c.wl - 1];
        $('sumGives').innerHTML = `<b>${esc(t('gives'))}</b> ${STATS.map((k, i) => `${esc(t(k))} +${num(row[i])}`).join(' · ')}`;
        $('sumBursts').innerHTML = ['bb', 'sbb', 'ubb'].map(burstHtml).join('');
        $('sumBattle').innerHTML = battleDataHtml(U.make(c));       // la stessa tabella delle unità (main.js)
        let now = -1;
        w.sk.forEach(([l], n) => { if (c.wl >= l) now = n; });
        const list = ids => ids.map(i => `<div class="skill_block"><strong>${esc(pick(D().s[i].n))}</strong><small>${fxText(D().s[i].f)}</small></div>`).join('');
        const next = w.sk[now + 1];
        $('sumWs').innerHTML = (now >= 0 ? list(w.sk[now][1]) : '') + (next ? `<p class="sum-line is-next">${esc(t('nextAt', { n: next[0] }))}</p><div class="is-later">${list(next[1])}</div>` : '');
    }
    function burstHtml(k) {
        const b = M.burst(c, k), K = k.toUpperCase();
        if (!b) return k === 'ubb' ? `<div class="skill_block is-later"><strong>${K}</strong><small>${esc(t('noUbb'))}</small></div>` : '';
        const at = D().w[c.w].lv.findIndex(r => r[k === 'bb' ? 5 : k === 'sbb' ? 6 : 7] > 0) + 1;
        const info = b.have ? (k !== 'ubb' ? lvT(b.lv) : '') : t('locked', { n: at });
        return `<div class="skill_block${b.have ? '' : ' is-later'}"><strong>${K}</strong><span>${esc(pick(b.n))}</span>${info ? ` <i class="sum-info">${esc(info)}</i>` : ''}<br><small>${fxText(b.f)}</small></div>`;
    }
    function exCard(i, at) {
        const x = D().x[i], on = c.x.includes(i);
        const from = at ? lvT(at) : t('learn', { w: pick(D().w[x.w].n), n: x.l });
        return `<button type="button" class="sum-card sum-ex${on ? ' is-on' : ''}" data-ex="${i}" aria-pressed="${on}"><h4>${esc(pick(x.n))}</h4><i class="sum-info">${esc(from)}</i><small>${fxText(x.f)}</small></button>`;
    }
    const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
    function exList() {
        const words = fold(query).split(/\s+/).filter(Boolean);
        const ids = Object.keys(D().x).filter(i => { const x = D().x[i]; const h = fold([x.n.join(' '), pick(D().w[x.w].n), S.fxLine(x.f)].join(' ')); return words.every(q => h.includes(q)); })
            .sort((a, b) => M.WEAPONS.indexOf(D().x[a].w) - M.WEAPONS.indexOf(D().x[b].w) || D().x[a].l - D().x[b].l);
        $('sumExList').innerHTML = ids.length ? ids.map(i => exCard(i)).join('') : `<p class="sum-line">${esc(t('none'))}</p>`;
    }
    function paramRow(x, i) {
        const v = c.p[i], max = x.l.length, open = M.pOpen(c.p, i), name = pick(x.n);
        const f = v ? x.l[v - 1][1] : [];
        const txt = !open ? t('needs', { x: pick(D().p[M.pIndex(x.q)].n) }) : f.length ? S.fxLine(f) : t('off');
        return `<div class="sum-param${v ? '' : ' is-off'}${open ? '' : ' is-locked'}" data-p="${i}"><img src="${esc(M.src.param(x))}" alt="" width="102" height="102" loading="lazy" decoding="async">
            <div><b>${esc(name)}</b><small>${esc(txt)}</small></div>
            <div class="sum-step"><button type="button" data-d="-1" aria-label="${esc(t('less', { x: name }))}"${v ? '' : ' disabled'}>−</button><output>${v}<i>/${max}</i></output><button type="button" data-d="1" aria-label="${esc(t('more', { x: name }))}"${open && v < max ? '' : ' disabled'}>+</button></div></div>`;
    }
    let sphP = null;
    const loadSpheres = () => (sphP = sphP || fetch('../data/spheres.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { spheres = j; }).catch(e => { sphP = null; throw e; }));

    /* ---------- tocchi ---------- */
    let linkTimer = 0;
    function copyLink() {
        const url = location.href.split('#')[0] + '#' + M.encode(c), out = $('sumLink');
        const ok = () => { out.textContent = t('linked'); clearTimeout(linkTimer); linkTimer = setTimeout(() => { out.textContent = t('link'); }, 2200); };
        const old = () => { const a = document.createElement('textarea'); a.value = url; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { if (document.execCommand('copy')) ok(); } catch (err) { /* non permesso */ } a.remove(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, old); else old();
    }
    const rand = n => 1 + Math.floor(Math.random() * n);
    function go(k) {
        tab = k;
        $('sumHead').innerHTML = '';
        drawTab();
        main.scrollTop = 0;
        const row = $('sumTabs'), b = $('tab-' + tab);              // telefono: la riga delle schede scorre di lato
        row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    }
    page.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.tab) go(d.tab);
        else if (d.set) set({ [d.set]: Number(d.v) });
        else if (d.find) { const x = page.querySelector(`.sum-ex[data-ex="${d.find}"]`); if (x) x.scrollIntoView({ block: 'nearest' }); }
        else if (d.ex) toggleEx(d.ex);
        else if (d.d) { const i = Number(b.closest('[data-p]').dataset.p), p = c.p.slice(); p[i] += Number(d.d); setParams(p, i, d.d); }
        else if (d.act === 'pmax') set({ p: M.maxP() });
        else if (d.act === 'pzero') set({ p: M.maxP().map(() => 0) });
        else if (d.act === 'link') copyLink();
        else if (d.act === 'random') { const w = M.WEAPONS[rand(M.WEAPONS.length) - 1]; set({ g: rand(2), h: rand(3), e: rand(6), w, wl: M.maxWl(w) }); }
    });
    function setParams(p, i, dir) {
        const y = main.scrollTop;
        set({ p });
        main.scrollTop = y;
        const b = page.querySelector(`[data-p="${i}"] [data-d="${dir}"]`);
        if (b) (b.disabled ? b.parentNode.querySelector('button:not(:disabled)') || b : b).focus({ preventScroll: true });
    }
    // tenendo premuto + o − si va veloci
    let hold = 0;
    const unhold = () => { clearTimeout(hold); hold = 0; };
    page.addEventListener('pointerdown', e => {
        const b = e.target.closest('.sum-step button');
        if (!b || b.disabled) return;
        const i = Number(b.closest('[data-p]').dataset.p), d = Number(b.dataset.d);
        const step = () => { const p = c.p.slice(), m = D().p[i].l.length; const v = Math.min(m, Math.max(0, p[i] + d * (m > 20 ? 5 : 1))); if (v === p[i]) { unhold(); return; } p[i] = v; setParams(p, i, d); hold = setTimeout(step, 90); };
        unhold();
        hold = setTimeout(step, 450);
    });
    ['pointerup', 'pointercancel', 'blur'].forEach(n => window.addEventListener(n, unhold));
    page.addEventListener('contextmenu', e => { if (e.target.closest('.sum-step')) e.preventDefault(); });
    function toggleEx(i) {
        const y = main.scrollTop, on = c.x.includes(i);
        if (!on && c.x.length >= M.EX_MAX) { toast(t('exFull')); return; }
        set({ x: on ? c.x.filter(k => k !== i) : c.x.concat(i) });
        main.scrollTop = y;
        const b = page.querySelector(`.sum-ex[data-ex="${i}"]`);
        if (b) b.focus({ preventScroll: true });
    }
    let toastTimer = 0;
    function toast(m) {
        let x = $('sumToast');
        if (!x) { x = document.createElement('div'); x.id = 'sumToast'; x.className = 'sum-toast notranslate'; x.setAttribute('role', 'status'); document.body.appendChild(x); }
        x.textContent = m;
        x.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => x.classList.remove('is-on'), 2600);
    }
    page.addEventListener('change', e => {
        const n = e.target.name, v = e.target.value, y = main.scrollTop;
        if (n === 'w') {
            const old = M.maxWl(c.w);
            set({ w: v, wl: c.wl >= old ? M.maxWl(v) : Math.min(c.wl, M.maxWl(v)) });
            if (tab === 'weapon') main.scrollTop = 0;
        } else if (n === 's') {
            set({ s: v });
            main.scrollTop = y;
            const i = page.querySelector(`input[name="s"][value="${v}"]`);
            if (i) i.focus({ preventScroll: true });
        }
    });
    page.addEventListener('input', e => {
        const i = e.target;
        if (i.id === 'sumNameIn') set({ n: i.value }, 'quiet');
        else if (i.id === 'sumFind') { query = i.value; exList(); }
        else if (i.id === 'sumWl' || i.id === 'sumLv') {
            // mentre si trascina la barra si riscrive tutto tranne la barra
            const k = i.id === 'sumWl' ? 'wl' : 'l', y = main.scrollTop;
            set({ [k]: Number(i.value) }, 'quiet');
            i.style.setProperty('--v', (i.value - 1) / Math.max(1, i.max - 1) * 100 + '%');
            $(i.id + 'V').firstChild.nodeValue = i.value;
            if (k === 'wl') drawWeaponLevel();
            main.scrollTop = y;
        }
    });
    page.addEventListener('keydown', e => {
        const b = e.target.closest('[role="tab"]');
        if (!b || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const l = TABS.map(x => x[0]).filter(k => small.matches || k !== 'me'), n = l.indexOf(tab);
        go(l[e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (n + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length]);
        $('tab-' + tab).focus();
    });

    /* ---------- via ---------- */
    function drawAll() {
        frame();
        place();
        drawLook(true);
        drawTop();
        $('sumHead').innerHTML = '';
        drawTab();
        updateAnimViewerTexts();                    // i bottoni di "Guarda in grande" (main.js)
        if (c.s && !spheres) loadSpheres().then(drawTop).catch(() => { });
    }
    function fromHash() {
        const h = location.hash.slice(1), prova = h.startsWith('prova='), got = M.decode(prova ? h.slice(6) : h);
        if (!got) return false;
        c = got;
        shared = M.exists() && M.encode(got) !== M.encode(M.get());
        note = shared && prova ? t('prova') : '';
        if (!shared) M.save(c);
        return true;
    }
    M.load().then(() => {
        if (!fromHash()) c = M.get();
        drawAll();
        drawArena();
        small.addEventListener('change', () => { place(); if (small.matches || tab === 'me') go(small.matches ? 'me' : 'weapon'); });
        window.addEventListener('sitelanguagechange', () => { if (note) note = t('prova'); drawAll(); });
        window.addEventListener('hashchange', () => { if (fromHash()) { drawAll(); drawArena(); } });
    }).catch(err => {
        console.error('Evocatore:', err);
        $('sumPanel').innerHTML = `<p class="sum-line">${esc(t('fail'))}</p>`;
    });
})();
