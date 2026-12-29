/* ==========================================================================
   EVOCATORE: si crea il proprio personaggio del 3° capitolo e se ne vede la scheda.
   Dati, salvataggio e numeri: summoner-core.js (window.BFSUM). Testi degli effetti: sphere-text.js.
   Il personaggio si salva da solo in questo browser; con "Copia il link" si porta su un altro telefono o PC.
   Indirizzi: #<codice> apre un personaggio ricevuto con il link.
   ========================================================================== */
(function () {
    'use strict';
    const M = window.BFSUM, S = window.BFSPH;
    const { pick, li } = M, { num, fxGroups } = S;
    const page = document.getElementById('sumPage');
    const main = document.getElementById('sumMain');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : ''));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------- testi: it, en, es, fr, zh-CN, ja ---------- */
    const T = {
        intro: ['Crea il tuo personaggio del terzo capitolo: scegli aspetto, elemento e arma, poi portalo in squadra.', 'Create your own chapter 3 character: pick a look, an element and a weapon, then bring it into your squad.', 'Crea tu personaje del tercer capítulo: elige aspecto, elemento y arma, y llévalo a tu equipo.', 'Crée ton personnage du troisième chapitre : choisis l’apparence, l’élément et l’arme, puis emmène-le dans ton équipe.', '创建你的第三章角色：选择外观、属性和武器，然后带进队伍。', '第3章の自分だけのキャラクターを作ろう。見た目・属性・武器を選んで、パーティへ。'],
        tLook: ['Aspetto', 'Look', 'Aspecto', 'Apparence', '外观', '見た目'],
        tWeapon: ['Arma', 'Weapon', 'Arma', 'Arme', '武器', '武器'],
        tEx: ['Abilità EX', 'EX Skills', 'Habilidades EX', 'Compétences EX', 'EX技能', 'EXスキル'],
        tParam: ['Parametri', 'Parameters', 'Parámetros', 'Paramètres', '能力强化', 'パラメータ'],
        tLeader: ['Leader Skill', 'Leader Skill', 'Leader Skill', 'Leader Skill', '队长技能', 'リーダースキル'],
        tGuide: ['Guida', 'Guide', 'Guía', 'Guide', '指南', 'ガイド'],
        name: ['Nome', 'Name', 'Nombre', 'Nom', '名字', '名前'],
        namePh: ['Scrivi il tuo nome', 'Type your name', 'Escribe tu nombre', 'Écris ton nom', '输入名字', '名前を入力'],
        sex: ['Sesso', 'Gender', 'Sexo', 'Sexe', '性别', '性別'],
        male: ['Maschio', 'Male', 'Hombre', 'Homme', '男', '男'],
        female: ['Femmina', 'Female', 'Mujer', 'Femme', '女', '女'],
        hair: ['Pettinatura', 'Hairstyle', 'Peinado', 'Coiffure', '发型', '髪型'],
        element: ['Elemento', 'Element', 'Elemento', 'Élément', '属性', '属性'],
        els: { fire: ['Fuoco', 'Fire', 'Fuego', 'Feu', '火', '火'], water: ['Acqua', 'Water', 'Agua', 'Eau', '水', '水'], earth: ['Terra', 'Earth', 'Tierra', 'Terre', '木', '木'], thunder: ['Tuono', 'Thunder', 'Trueno', 'Foudre', '雷', '雷'], light: ['Luce', 'Light', 'Luz', 'Lumière', '光', '光'], dark: ['Tenebre', 'Dark', 'Oscuridad', 'Ténèbres', '暗', '闇'] },
        weaponIs: ['Il costume cambia con l’arma.', 'The outfit changes with the weapon.', 'El traje cambia con el arma.', 'La tenue change avec l’arme.', '服装会随武器改变。', '衣装は武器によって変わります。'],
        change: ['Cambia arma', 'Change weapon', 'Cambiar arma', 'Changer d’arme', '更换武器', '武器を変更'],
        use: ['Usa in Squadra', 'Use in Squad', 'Usar en el equipo', 'Utiliser dans l’équipe', '加入队伍', 'パーティで使う'],
        link: ['Copia il link', 'Copy link', 'Copiar enlace', 'Copier le lien', '复制链接', 'リンクをコピー'],
        linked: ['Link copiato', 'Link copied', 'Enlace copiado', 'Lien copié', '链接已复制', 'リンクをコピーしました'],
        random: ['A caso', 'Random', 'Al azar', 'Au hasard', '随机', 'ランダム'],
        saved: ['Si salva da solo in questo browser.', 'Saved automatically in this browser.', 'Se guarda solo en este navegador.', 'Enregistré automatiquement dans ce navigateur.', '自动保存在此浏览器中。', 'このブラウザに自動保存されます。'],
        hp: ['PS', 'HP', 'PV', 'PV', 'HP', 'HP'], atk: ['ATT', 'ATK', 'ATQ', 'ATT', '攻击', '攻撃'], def: ['DIF', 'DEF', 'DEF', 'DÉF', '防御', '防御'], rec: ['REC', 'REC', 'REC', 'REC', '回复', '回復'],
        asLeader: ['con la sua Leader Skill', 'with its Leader Skill', 'con su Leader Skill', 'avec sa Leader Skill', '含队长技能', 'リーダースキル込み'],
        tier: [['Bronzo', 'Bronze', 'Bronce', 'Bronze', '铜', 'ブロンズ'], ['Argento', 'Silver', 'Plata', 'Argent', '银', 'シルバー'], ['Oro', 'Gold', 'Oro', 'Or', '金', 'ゴールド'], ['Arcobaleno', 'Rainbow', 'Arcoíris', 'Arc-en-ciel', '彩虹', 'レインボー']],
        lv: ['Livello', 'Level', 'Nivel', 'Niveau', '等级', 'レベル'],
        sumLv: ['Livello dell’evocatore', 'Summoner level', 'Nivel del invocador', 'Niveau de l’invocateur', '召唤师等级', '召喚師レベル'],
        wLv: ['Livello dell’arma', 'Weapon level', 'Nivel del arma', 'Niveau de l’arme', '武器等级', '武器レベル'],
        lvS: ['Lv.{n}', 'Lv.{n}', 'Nv.{n}', 'Niv.{n}', 'Lv.{n}', 'Lv.{n}'],
        gives: ['L’arma aggiunge', 'The weapon adds', 'El arma añade', 'L’arme ajoute', '武器加成', '武器の補正'],
        normal: ['Attacco normale', 'Normal attack', 'Ataque normal', 'Attaque normale', '普通攻击', '通常攻撃'],
        hits: ['{n} colpi', '{n} hits', '{n} golpes', '{n} coups', '{n}段', '{n}HIT'],
        dc: ['{n} CB per colpo', '{n} BC per hit', '{n} BC por golpe', '{n} BC par coup', '每段 {n} BC', '1HITごとに{n}BC'],
        cost: ['Costo {n} CB', 'Cost {n} BC', 'Coste {n} BC', 'Coût {n} BC', '消耗 {n} BC', '必要BC {n}'],
        locked: ['Si sblocca al livello {n} dell’arma', 'Unlocks at weapon level {n}', 'Se desbloquea en el nivel {n} del arma', 'Débloqué au niveau {n} de l’arme', '武器{n}级解锁', '武器Lv.{n}で解放'],
        noUbb: ['Quest’arma non ha una UBB.', 'This weapon has no UBB.', 'Esta arma no tiene UBB.', 'Cette arme n’a pas d’UBB.', '该武器没有UBB。', 'この武器にUBBはありません。'],
        wSkills: ['Abilità dell’arma', 'Weapon skills', 'Habilidades del arma', 'Compétences de l’arme', '武器技能', '武器スキル'],
        nextAt: ['Al livello {n} diventano:', 'At level {n} they become:', 'En el nivel {n} pasan a ser:', 'Au niveau {n}, elles deviennent :', '{n}级时变为：', 'Lv.{n}で次に変化：'],
        teaches: ['Insegna le abilità EX', 'EX Skills it teaches', 'Habilidades EX que enseña', 'Compétences EX enseignées', '可学会的EX技能', '習得できるEXスキル'],
        where: ['Come si ottiene', 'How to get it', 'Cómo se consigue', 'Comment l’obtenir', '获取方式', '入手方法'],
        srcStart: ['È l’arma con cui si comincia.', 'It is the weapon you start with.', 'Es el arma inicial.', 'C’est l’arme de départ.', '初始武器。', '最初から持っている武器です。'],
        srcMission: ['Missione “{m}” · {d}', 'Mission “{m}” · {d}', 'Misión “{m}” · {d}', 'Mission « {m} » · {d}', '任务“{m}”·{d}', 'ミッション「{m}」・{d}'],
        srcHall: ['Sala di Battaglia, sfida {n}', 'Battle Hall, challenge {n}', 'Sala de Batalla, desafío {n}', 'Salle de bataille, défi {n}', '战斗大厅 第{n}关', 'バトルホール 第{n}戦'],
        srcLevel: ['Porta l’evocatore al livello {n}.', 'Raise the summoner to level {n}.', 'Sube al invocador al nivel {n}.', 'Monte l’invocateur au niveau {n}.', '召唤师达到{n}级。', '召喚師Lv.{n}で入手。'],
        srcEvent: ['Evento a tempo “{x}”.', 'Limited event “{x}”.', 'Evento limitado “{x}”.', 'Événement limité « {x} ».', '限时活动“{x}”。', '期間限定イベント「{x}」。'],
        srcJp: ['Solo nella versione giapponese.', 'Japanese version only.', 'Solo en la versión japonesa.', 'Version japonaise uniquement.', '仅日版。', '日本版のみ。'],
        srcNo: ['È nei file del gioco, ma non si è mai potuta ottenere.', 'It is in the game files, but it was never obtainable.', 'Está en los archivos del juego, pero nunca se pudo conseguir.', 'Présente dans les fichiers du jeu, mais jamais disponible.', '存在于游戏文件中，但从未开放获取。', 'ゲーム内データにあるが、入手する方法はなかった。'],
        toStory: ['Vai alla mappa', 'Open the map', 'Ver el mapa', 'Voir la carte', '查看地图', 'マップを見る'],
        play: ['Tocca una mossa per vederla', 'Tap a move to watch it', 'Toca un movimiento para verlo', 'Touche une attaque pour la voir', '点按招式观看', '技をタップして見る'],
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
        noImg: ['Illustrazione non caricata: ricarica la pagina.', 'Illustration not loaded: reload the page.', 'Ilustración no cargada: recarga la página.', 'Illustration non chargée : recharge la page.', '立绘未能加载，请刷新页面。', 'イラストを読み込めませんでした。ページを再読み込みしてください。'],
        shared: ['Hai aperto un personaggio condiviso. Il tuo resta salvato finché non cambi qualcosa.', 'You opened a shared character. Yours stays saved until you change something.', 'Has abierto un personaje compartido. El tuyo sigue guardado hasta que cambies algo.', 'Tu as ouvert un personnage partagé. Le tien reste enregistré tant que tu ne changes rien.', '你打开了分享的角色。在你修改之前，自己的角色仍会保留。', '共有されたキャラクターを表示中。何か変更するまで、自分のキャラクターは残ります。'],
        guide: [
            [['Quando si sblocca', 'When it unlocks', 'Cuándo se desbloquea', 'Quand il se débloque', '何时解锁', '解放条件'], ['L’evocatore arriva con il terzo capitolo, dopo aver sconfitto Karna Masta. All’inizio combatte solo lì; finita la terra di St. Creek si può portare anche nelle altre missioni.', 'The summoner arrives with chapter 3, after Karna Masta is defeated. At first it only fights there; once St. Creek is cleared you can take it to other quests too.', 'El invocador llega con el tercer capítulo, tras derrotar a Karna Masta. Al principio solo lucha allí; al completar St. Creek puedes llevarlo también a otras misiones.', 'L’invocateur arrive avec le troisième chapitre, après la défaite de Karna Masta. Au début, il ne combat que là ; une fois St. Creek terminé, tu peux l’emmener dans les autres missions.', '击败卡尔纳·马斯塔后开启第三章并获得召唤师。起初只能在第三章使用，通关圣克里克后可带到其他任务。', 'カルナ・マスタを倒して第3章に入ると登場。最初は第3章専用だが、セントクリークをクリアすると他のクエストにも連れて行ける。']],
            [['In squadra', 'In the squad', 'En el equipo', 'Dans l’équipe', '在队伍中', 'パーティでは'], ['Se ne può mettere uno solo per squadra. Non ha tipo, Potenziamento SP, legami o sfere normali: al loro posto ha armi, parametri e abilità EX.', 'Only one per squad. It has no type, SP Enhancement, bonds or normal spheres: weapons, parameters and EX Skills take their place.', 'Solo uno por equipo. No tiene tipo, mejora SP, vínculos ni esferas normales: en su lugar tiene armas, parámetros y habilidades EX.', 'Un seul par équipe. Il n’a ni type, ni amélioration SP, ni liens, ni sphères normales : à la place, il a des armes, des paramètres et des compétences EX.', '每队只能编入一名。没有类型、SP强化、羁绊和普通球体，取而代之的是武器、能力强化和EX技能。', '1パーティに1人だけ。タイプ・SP強化・絆・通常スフィアはなく、代わりに武器・パラメータ・EXスキルを持つ。']],
            [['I numeri', 'The numbers', 'Los números', 'Les chiffres', '数值计算', 'ステータス'], ['Le statistiche dell’evocatore e dell’arma si sommano, poi si aggiungono tutte le percentuali di parametri, abilità dell’arma e abilità EX.', 'Summoner and weapon stats are added together, then every percentage from parameters, weapon skills and EX Skills is applied.', 'Se suman las estadísticas del invocador y del arma, y luego se aplican todos los porcentajes de parámetros, habilidades del arma y habilidades EX.', 'On additionne les statistiques de l’invocateur et de l’arme, puis on applique tous les pourcentages des paramètres, des compétences de l’arme et des compétences EX.', '召唤师与武器的数值相加后，再计算能力强化、武器技能和EX技能的全部百分比。', '召喚師と武器の数値を合計し、パラメータ・武器スキル・EXスキルの％をすべて加えます。']],
            [['Far crescere l’arma', 'Leveling the weapon', 'Subir el arma', 'Faire progresser l’arme', '培养武器', '武器の育成'], ['L’arma sale di livello combattendo. Livello dopo livello migliorano BB e SBB e cambiano le abilità; le armi migliori arrivano al livello 100 e hanno anche una UBB.', 'The weapon levels up by fighting. Level after level its BB and SBB improve and its skills change; the best weapons reach level 100 and also have a UBB.', 'El arma sube de nivel combatiendo. Nivel a nivel mejoran la BB y la SBB y cambian las habilidades; las mejores armas llegan al nivel 100 y además tienen UBB.', 'L’arme monte de niveau en combattant. Au fil des niveaux, la BB et la SBB s’améliorent et les compétences changent ; les meilleures armes atteignent le niveau 100 et ont aussi une UBB.', '武器通过战斗升级。随着等级提升，BB和SBB会增强，技能也会变化；顶级武器可达100级并拥有UBB。', '武器は戦闘で成長します。レベルが上がるとBB・SBBが強化され、スキルも変化。最高級の武器はLv.100まで上がり、UBBも使えます。']]
        ]
    };
    const t = (k, o) => fill(pick(T[k]), o);
    const lvT = n => t('lvS', { n });
    const TABS = [['look', 'tLook'], ['weapon', 'tWeapon'], ['ex', 'tEx'], ['param', 'tParam'], ['leader', 'tLeader'], ['guide', 'tGuide']];
    const STATS = ['hp', 'atk', 'def', 'rec'];

    /* ---------- stato ---------- */
    let c = null, tab = 'look', spheres = null, shared = false, query = '', note = '';
    const D = () => M.data;
    const lsFx = () => (c.s && spheres && spheres[c.s] ? spheres[c.s].fx : []);
    // solo gli aumenti di statistiche senza condizioni: quelli che si vedono nella scheda
    const element = () => M.ELEMENTS[c.e];

    function set(patch, what) {
        const clean = M.clean(Object.assign({}, c, patch));
        const look = M.look(clean) !== M.look(c);
        c = clean;
        M.save(c);
        if (shared) { shared = false; note = ''; history.replaceState(null, '', location.pathname + location.search); drawNote(); }
        drawSide(look);
        if (what !== 'quiet') drawTab();
        if (look) { scene.reset(); if (tab === 'weapon') scene.start(); }
    }

    /* ---------- pezzi ---------- */
    // elenco di effetti: chi ha una condizione comune sta nello stesso gruppo
    function fxHtml(list) {
        return '<ul class="sum-fx">' + fxGroups(list).map(g => {
            const l = g.items.map(esc);
            return g.cond ? `<li><b>${esc(g.cond)}</b> ${l.join(' · ')}</li>` : l.map(x => `<li>${x}</li>`).join('');
        }).join('') + '</ul>';
    }
    const skill = (n, f, extra) => `<div class="sum-skill"><h4>${esc(pick(n))}${extra ? `<small>${extra}</small>` : ''}</h4>${f.length ? fxHtml(f) : ''}</div>`;
    const tierName = r => pick(T.tier[r - 1]);
    const weaponIcon = w => `<img src="${esc(M.src.weapon(w))}" alt="" width="98" height="98" loading="lazy" decoding="async">`;
    const slider = (id, label, v, max) => `<div class="sum-range"><label for="${id}">${esc(label)}</label><output id="${id}V">${v}<i> / ${max}</i></output><input type="range" id="${id}" min="1" max="${max}" value="${v}" style="--v:${(v - 1) / Math.max(1, max - 1) * 100}%"></div>`;

    /* ---------- colonna del personaggio ---------- */
    function frame() {
        page.innerHTML = `
        <p class="sum-intro">${esc(t('intro'))}</p>
        <p class="sum-note" id="sumNote" role="status" hidden></p>
        <section class="sum-side" aria-label="${esc(pick(M.TITLE))}">
            <div class="sum-stage" id="sumStage">
                <div class="sum-art" id="sumArt"></div>
                <canvas class="sum-mini" id="sumMini" aria-hidden="true"></canvas>
                <img class="sum-ped" id="sumPed" alt="">
                <div class="sum-plate"><strong id="sumName"></strong><span id="sumSub"></span></div>
            </div>
            <dl class="sum-stats" id="sumStats"></dl>
            <div class="sum-acts">
                <a class="sum-btn is-main" id="sumUse" href="../Team/team.html#evocatore">${esc(t('use'))}</a>
                <button type="button" class="sum-btn" data-act="random">${esc(t('random'))}</button>
                <button type="button" class="sum-btn" data-act="link"><span id="sumLink">${esc(t('link'))}</span></button>
            </div>
            <p class="sum-small">${esc(t('saved'))}</p>
        </section>
        <section class="sum-main">
            <div class="sum-tabs" role="tablist">${TABS.map(([k, x]) => `<button type="button" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="sumPanel">${esc(t(x))}</button>`).join('')}</div>
            <div class="sum-panel" id="sumPanel" role="tabpanel" tabindex="-1"></div>
        </section>`;
        drawNote();
    }
    const $ = id => document.getElementById(id);
    function drawNote() { const n = $('sumNote'); const m = note || (shared ? t('shared') : ''); n.hidden = !m; n.textContent = m; }

    let artJob = 0;
    function drawSide(look) {
        page.dataset.el = element();
        const st = M.stats(c, lsFx());
        $('sumName').textContent = M.title(c);
        $('sumSub').textContent = `${pick(T.els[element()])} · ${pick(D().w[c.w].n)}`;
        $('sumUse').href = '../Team/team.html#evocatore' + (shared ? '=' + M.encode(c) : '');
        $('sumPed').src = `../img/piatform/weapon_table_${D().w[c.w].r - 1}.png`;
        $('sumStats').innerHTML = STATS.map(k => `<div class="is-${k}"><dt>${esc(t(k))}</dt><dd>${num(st.final[k])}</dd><small>${num(st.base[k])}${st.pct[k] ? ` +${num(st.pct[k])}%` : ''}</small></div>`).join('')
            + (lsFx().length ? `<p>${esc(t('asLeader'))}</p>` : '');
        if (!look) return;
        const job = ++artJob, box = $('sumArt');
        box.classList.add('is-wait');
        M.art(c).then(cv => {
            if (job !== artJob) return;
            box.classList.remove('is-wait');
            box.innerHTML = '';
            if (!cv) { box.innerHTML = `<p class="sum-miss">${esc(t('noImg'))}</p>`; return; }
            cv.setAttribute('role', 'img');
            cv.setAttribute('aria-label', `${M.title(c)}, ${$('sumSub').textContent}`);
            box.appendChild(cv);
        });
        mini.show(c);
    }

    /* ---------- schede ---------- */
    function drawTab() {
        page.dataset.tab = tab;
        document.querySelectorAll('.sum-tabs button').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
        const p = $('sumPanel');
        p.setAttribute('aria-labelledby', 'tab-' + tab);
        if (tab !== 'weapon') scene.stop();
        PANELS[tab](p);
    }
    const radio = (name, v, on, html, cls) => `<label class="sum-opt ${cls || ''}${on ? ' is-on' : ''}"><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}>${html}</label>`;
    const PANELS = {
        look(p) {
            const keep = p.querySelector('#sumNameIn') && document.activeElement === p.querySelector('#sumNameIn');
            if (keep) return;
            p.innerHTML = `
            <div class="sum-field"><label for="sumNameIn">${esc(t('name'))}</label><input id="sumNameIn" type="text" maxlength="${M.NAME_MAX}" autocomplete="off" spellcheck="false" placeholder="${esc(t('namePh'))}" value="${esc(c.n)}"></div>
            <fieldset class="sum-field"><legend>${esc(t('sex'))}</legend><div class="sum-opts">${[1, 2].map(g => radio('g', g, c.g === g, `<span aria-hidden="true">${g === 1 ? '♂' : '♀'}</span>${esc(t(g === 1 ? 'male' : 'female'))}`, 'is-text')).join('')}</div></fieldset>
            <fieldset class="sum-field"><legend>${esc(t('hair'))}</legend><div class="sum-opts">${[1, 2, 3].map(h => radio('h', h, c.h === h, `<img src="${esc(M.src.thum(c, h))}" alt="" width="102" height="102" decoding="async" onerror="this.style.visibility='hidden'"><b>${'ABC'[h - 1]}</b>`, 'is-hair')).join('')}</div></fieldset>
            <fieldset class="sum-field"><legend>${esc(t('element'))}</legend><div class="sum-opts is-els">${[1, 2, 3, 4, 5, 6].map(e => radio('e', e, c.e === e, `<i class="sum-el" data-el="${M.ELEMENTS[e]}" aria-hidden="true"></i>${esc(pick(T.els[M.ELEMENTS[e]]))}`, 'is-text')).join('')}</div></fieldset>
            <div class="sum-field"><span class="sum-lab">${esc(t('tWeapon'))}</span>
                <button type="button" class="sum-wnow" data-go="weapon">${weaponIcon(c.w)}<span><b>${esc(pick(D().w[c.w].n))}</b><small>${esc(t('weaponIs'))}</small></span><em>${esc(t('change'))}</em></button>
            </div>`;
        },
        weapon(p) {
            const w = D().w[c.w], max = M.maxWl(c.w), row = w.lv[c.wl - 1], h = M.hits(c);
            const stage = p.querySelector('.sum-scene');            // la scena resta la stessa: non si interrompe
            p.innerHTML = `
            <div class="sum-weapons" role="radiogroup" aria-label="${esc(t('tWeapon'))}">${M.WEAPONS.map(k => `<label class="sum-w r${D().w[k].r}${k === c.w ? ' is-on' : ''}" title="${esc(pick(D().w[k].n))}"><input type="radio" name="w" value="${k}" aria-label="${esc(pick(D().w[k].n))}"${k === c.w ? ' checked' : ''}>${weaponIcon(k)}</label>`).join('')}</div>
            <div class="sum-whead"><h3>${esc(pick(w.n))}</h3><span class="sum-tier r${w.r}">${esc(tierName(w.r))}</span><p>${esc(pick(w.d))}</p></div>
            <div id="sumSceneBox"></div>
            ${slider('sumWl', t('wLv'), c.wl, max)}
            <p class="sum-line"><b>${esc(t('gives'))}</b> ${STATS.map((k, i) => `${esc(t(k))} +${num(row[i])}`).join(' · ')}</p>
            <p class="sum-line"><b>${esc(t('normal'))}</b> ${esc(t('hits', { n: h[0] }))} · ${esc(t('dc', { n: h[1] }))}</p>
            <div class="sum-bursts">${['bb', 'sbb', 'ubb'].map(k => burstHtml(k)).join('')}</div>
            <h3>${esc(t('wSkills'))}</h3>${weaponSkills(w)}
            <h3>${esc(t('teaches'))}</h3><div class="sum-list">${w.ex.map(([l, i]) => exCard(i, l)).join('')}</div>
            <h3>${esc(t('where'))}</h3><p class="sum-line">${source(w.src)}</p>`;
            $('sumSceneBox').replaceWith(stage || scene.box());
            scene.start();
        },
        ex(p) {
            p.innerHTML = `<p class="sum-hint">${esc(t('exHint'))}</p>
            <div class="sum-slots">${[0, 1].map(n => { const i = c.x[n]; return i ? `<div class="sum-slot">${skill(D().x[i].n, D().x[i].f)}<button type="button" class="sum-btn is-mini" data-ex="${i}">${esc(t('remove'))}</button></div>` : `<div class="sum-slot is-free">${esc(t('exFree'))}</div>`; }).join('')}</div>
            <div class="sum-find"><input type="search" id="sumFind" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" value="${esc(query)}"></div>
            <div class="sum-list" id="sumExList"></div>`;
            exList();
        },
        param(p) {
            p.innerHTML = `${slider('sumLv', t('sumLv'), c.l, M.LV_MAX)}
            <div class="sum-spbar"><p><b>${esc(t('sp', { a: num(M.spNeed(c)) }))}</b><small>${esc(t('spHint'))}</small></p><button type="button" class="sum-btn is-mini" data-act="pmax">${esc(t('allMax'))}</button><button type="button" class="sum-btn is-mini" data-act="pzero">${esc(t('allZero'))}</button></div>
            <div class="sum-params">${D().p.map((x, i) => paramRow(x, i)).join('')}</div>`;
        },
        leader(p) {
            const head = `<p class="sum-hint">${esc(t('lsHint'))} ${esc(t('lsOnly'))}</p>`;
            if (!spheres) { p.innerHTML = head + '<p class="sum-wait" aria-busy="true"></p>'; loadSpheres().then(() => { if (tab === 'leader') drawTab(); }).catch(() => { if (tab === 'leader') p.innerHTML = head + `<p class="sum-line">${esc(t('fail'))}</p>`; }); return; }
            const ids = Object.keys(spheres).filter(i => spheres[i].t === 99).sort((a, b) => spheres[a].r - spheres[b].r || a - b);
            p.innerHTML = head + `<div class="sum-list" role="radiogroup" aria-label="${esc(t('tLeader'))}">
                <label class="sum-card sum-ls${c.s ? '' : ' is-on'}"><input type="radio" name="s" value=""${c.s ? '' : ' checked'}><h4>${esc(t('lsNone'))}</h4></label>
                ${ids.map(i => { const o = spheres[i]; return `<label class="sum-card sum-ls${c.s === i ? ' is-on' : ''}"><input type="radio" name="s" value="${i}"${c.s === i ? ' checked' : ''}><img src="../img/Sphere/${esc(o.i)}.png" alt="" width="52" height="52" loading="lazy" decoding="async"><div><h4>${esc(S.nameOf(o.n))} <small class="sum-stars">${'★'.repeat(o.r)}</small></h4>${fxHtml(o.fx)}<a href="../Sphere/sphere.html#${i}">${esc(t('openSph'))}</a></div></label>`; }).join('')}</div>`;
        },
        guide(p) { p.innerHTML = '<div class="sum-guide">' + T.guide.map(([h, x]) => `<h3>${esc(pick(h))}</h3><p>${esc(pick(x))}</p>`).join('') + '</div>'; }
    };

    function burstHtml(k) {
        const b = M.burst(c, k);
        if (!b) return k === 'ubb' ? `<p class="sum-hint">${esc(t('noUbb'))}</p>` : '';
        const at = D().w[c.w].lv.findIndex(r => r[k === 'bb' ? 5 : k === 'sbb' ? 6 : 7] > 0) + 1;
        const info = b.have ? (k !== 'ubb' ? lvT(b.lv) + ' · ' : '') + t('cost', { n: num(b.c) }) : t('locked', { n: at });
        return `<div class="sum-burst is-${k}${b.have ? '' : ' is-locked'}"><header><i>${k.toUpperCase()}</i><h4>${esc(pick(b.n))}</h4><small>${esc(info)}</small></header>${fxHtml(b.f)}</div>`;
    }
    function weaponSkills(w) {
        let now = -1;
        w.sk.forEach(([l], n) => { if (c.wl >= l) now = n; });
        const list = ids => `<div class="sum-list">${ids.map(i => `<div class="sum-card">${skill(D().s[i].n, D().s[i].f)}</div>`).join('')}</div>`;
        const next = w.sk[now + 1];
        return (now >= 0 ? list(w.sk[now][1]) : '') + (next ? `<p class="sum-line is-next">${esc(t('nextAt', { n: next[0] }))}</p><div class="is-later">${list(next[1])}</div>` : '');
    }
    function exCard(i, at) {
        const x = D().x[i], on = c.x.includes(i);
        const from = at ? lvT(at) : t('learn', { w: pick(D().w[x.w].n), n: x.l });
        return `<button type="button" class="sum-card sum-ex${on ? ' is-on' : ''}" data-ex="${i}" aria-pressed="${on}">${skill(x.n, x.f, esc(from))}</button>`;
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
    function source(s) {
        const one = a => (typeof a === 'string' ? a : pick(a) || a[1] || a[0]);
        if (s.t === 'start') return esc(t('srcStart'));
        if (s.t === 'm') return `${esc(t('srcMission', { m: one(s.m), d: one(s.d) }))} <a href="../Story/story.html#casa-evocatore/${s.l}">${esc(t('toStory'))}</a>`;
        if (s.t === 'h') return esc(t('srcHall', { n: s.n }));
        if (s.t === 'lv') return esc(t('srcLevel', { n: s.n }));
        if (s.t === 'ev') return esc(t('srcEvent', { x: s.x }));
        return esc(t(s.t === 'jp' ? 'srcJp' : 'srcNo'));
    }
    let sphP = null;
    const loadSpheres = () => (sphP = sphP || fetch('../data/spheres.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { spheres = j; }).catch(e => { sphP = null; throw e; }));

    /* ==========================================================================
       ANIMAZIONI: i pezzi del gioco disegnati su una tela (stesse regole della Squadra)
       ========================================================================== */
    // i pezzi "luce" si sommano: il nero diventa trasparente
    function lights(sheet, frames) {
        const rects = new Map();
        frames.forEach(f => f.forEach(p => { if (p[3] === 1) rects.set(p.slice(6, 10).join(), p); }));
        if (!rects.size) return null;
        const out = document.createElement('canvas');
        out.width = sheet.naturalWidth;
        out.height = sheet.naturalHeight;
        const x = out.getContext('2d', { willReadFrequently: true }), tmp = document.createElement('canvas'), y = tmp.getContext('2d', { willReadFrequently: true });
        rects.forEach(p => {
            const [sx, sy, w, h] = p.slice(6, 10);
            if (w < 1 || h < 1) return;
            tmp.width = w;
            tmp.height = h;
            y.drawImage(sheet, sx, sy, w, h, 0, 0, w, h);
            const d = y.getImageData(0, 0, w, h), q = d.data;
            for (let i = 0; i < q.length; i += 4) {
                const a = q[i + 3] / 255, r = q[i] * a, g = q[i + 1] * a, b = q[i + 2] * a, m = Math.max(r, g, b);
                if (m <= 0) { q[i + 3] = 0; continue; }
                q[i] = r * 255 / m; q[i + 1] = g * 255 / m; q[i + 2] = b * 255 / m; q[i + 3] = m;
            }
            x.putImageData(d, sx, sy);
        });
        return out;
    }
    function sprite(data, sheet) {
        const seq = l => { let a = 0; const s = l.map(([f, dx, dy, n]) => { const o = { f, dx, dy, a, b: a + Math.max(1, n) }; a = o.b; return o; }); return { s, n: a }; };
        return { data, sheet, add: lights(sheet, data.frames), idle: seq(data.idle), atk: seq(data.atk && data.atk.length ? data.atk : data.idle), move: data.move && data.move.length ? seq(data.move) : null };
    }
    // (x, y) = piedi sulla tela, k = pixel della tela per ogni pixel dei file; tick in sessantesimi di secondo
    function draw(ctx, sp, motion, tick, x, y, k) {
        const q = sp[motion] || sp.idle, n = motion === 'atk' ? Math.min(tick, q.n - 1) : tick % q.n;
        const st = q.s.find(s => n < s.b) || q.s[0], parts = sp.data.frames[st.f] || [];
        ctx.imageSmoothingEnabled = false;
        for (let i = parts.length - 1; i >= 0; i--) {
            const [px, py, mir, blend, op, rot, sx, sy, w, h] = parts[i], src = blend === 1 ? sp.add : sp.sheet;
            const x0 = Math.max(0, sx), y0 = Math.max(0, sy), cw = Math.min(src.width || src.naturalWidth, sx + w) - x0, ch = Math.min(src.height || src.naturalHeight, sy + h) - y0;
            if (cw <= 0 || ch <= 0) continue;
            ctx.globalAlpha = Math.max(0, Math.min(1, op / 100));
            ctx.globalCompositeOperation = blend === 1 ? 'lighter' : 'source-over';
            ctx.setTransform(k, 0, 0, k, x + (px + st.dx + w / 2) * k, y + (py + st.dy + h / 2) * k);
            if (mir) ctx.scale(mir & 1 ? -1 : 1, mir & 2 ? -1 : 1);
            if (rot) ctx.rotate(-rot * Math.PI / 180);
            ctx.drawImage(src, x0, y0, cw, ch, -w / 2 + x0 - sx, -h / 2 + y0 - sy, cw, ch);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }
    // una tela grande come lo spazio che occupa nella pagina
    function fit(cv) {
        const r = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
        if (!w || !h) return 0;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        return r;
    }

    /* ---------- il personaggio piccolo sul piedistallo ---------- */
    let current = null, currentKey = '';                  // animazione dell'aspetto scelto
    function spriteNow() {
        const key = M.look(c);
        if (currentKey !== key) { currentKey = key; current = M.anim(c).then(a => (a ? sprite(a.data, a.sheet) : null)).catch(() => null); }
        return current;
    }
    const mini = (() => {
        let sp = null, t0 = 0, atk = 0, raf = 0, job = 0;
        const tick = now => {
            raf = 0;
            const cv = $('sumMini');
            if (!cv || !sp) return;
            const r = fit(cv);
            if (r) {
                const ctx = cv.getContext('2d'), k = cv.height / 118;
                ctx.clearRect(0, 0, cv.width, cv.height);
                let m = 'idle', n = calm.matches ? 0 : Math.floor((now - t0) * 0.06);
                if (atk) { n = Math.floor((now - atk) * 0.06); if (n >= sp.atk.n) { atk = 0; t0 = now; n = 0; } else m = 'atk'; }
                draw(ctx, sp, m, n, cv.width * 0.56, cv.height * 0.86, k);
            }
            if (!document.hidden && !(calm.matches && !atk)) raf = requestAnimationFrame(tick);
        };
        const wake = () => { if (!raf && sp) raf = requestAnimationFrame(tick); };
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('resize', wake);
        return {
            show() { const j = ++job; spriteNow().then(s => { if (j !== job) return; sp = s; atk = 0; t0 = performance.now(); if (!s) { const cv = $('sumMini'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); } wake(); }); },
            attack() { if (sp && !atk) { atk = performance.now(); wake(); } }
        };
    })();

    /* ==========================================================================
       SCENA DELL'ARMA: attacco, BB, SBB e UBB con gli effetti del gioco (../fx-engine.js)
       ========================================================================== */
    const scene = (() => {
        const FOE = '0018', BG = '../img/Arena%20Battle/dungeon_battle_8340060.jpg';
        const KINDS = [['atk', 'fx_atk'], ['bb', 'fx_bbatk'], ['sbb', 'fx_sbbatk'], ['ubb', 'fx_ubbatk']];
        let el = null, cv, fx = null, stage = null, foe = null, sp = null, raf = 0, t0 = 0, job = 0, act = null, on = false;
        const engine = () => {
            if (!fx) {
                fx = new Promise(ok => { if (window.BFFX) { ok(); return; } const s = document.createElement('script'); s.src = '../fx-engine.js'; s.onload = s.onerror = () => ok(); document.head.appendChild(s); })
                    .then(() => (window.BFFX ? Promise.all([window.BFFX.load(), window.BFFX.addPack('fx-summoner.json')]) : null)).then(d => !!(d && d[1])).catch(() => false);
            }
            return fx;
        };
        const loadFoe = () => (foe ? Promise.resolve() : Promise.all([fetch('../data/story/monsters.json').then(r => r.json()), M.pic(`../img/Monster/monster_anime_${FOE}.png`)]).then(([all, img]) => { if (img) { foe = sprite({ frames: all[FOE].layers[0].frames, idle: all[FOE].layers[0].idle }, img); foe.k = Math.min(1, 78 / (all[FOE].box[3] - all[FOE].box[1])); } }).catch(() => { }));
        function box() {
            if (el) return el;
            el = document.createElement('div');
            el.className = 'sum-scene';
            el.innerHTML = `<div class="sum-field-v" style="background-image:url('${BG}')"><canvas class="sum-fx-c" data-l="back"></canvas><canvas class="sum-actors"></canvas><canvas class="sum-fx-c" data-l="front"></canvas><p class="sum-shout" aria-hidden="true"></p></div><div class="sum-moves"></div>`;
            cv = el.querySelector('.sum-actors');
            return el;
        }
        const move = k => (window.BFFX && window.BFFX.data ? window.BFFX.move(`su${c.w}e${c.e}`, k, element()) : null);
        function buttons() {
            el.querySelector('.sum-moves').innerHTML = KINDS.filter(([k]) => k === 'atk' || D().w[c.w].b[k]).map(([k, i]) => { const n = k === 'atk' ? t('normal') : k.toUpperCase(); return `<button type="button" data-move="${k}" title="${esc(n)}" aria-label="${esc(n)}"><img src="../img/Button For Change/${i}.webp" alt="" draggable="false"></button>`; }).join('') + `<span>${esc(t('play'))}</span>`;
        }
        const HOME = 0.76, FOE_X = 0.25, REACH = 0.2, GROUND = 0.8;
        const ease = x => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
        function play(k) {
            if (!sp || act) return;
            const mv = D().w[c.w].mv, go = mv === 3 ? 0 : mv === 2 ? 160 : 300;
            act = { k, start: performance.now(), go, mv, fired: false, run: null };
            el.querySelectorAll('[data-move]').forEach(b => { b.disabled = true; b.classList.toggle('is-on', b.dataset.move === k); });
            if (k !== 'atk') { const p = el.querySelector('.sum-shout'), b = M.burst(c, k); p.textContent = pick(b.n); p.className = `sum-shout is-${k}`; void p.offsetWidth; p.classList.add('is-on'); }
            wake();
        }
        function done() {
            act = null;
            t0 = performance.now();
            el.querySelectorAll('[data-move]').forEach(b => { b.disabled = false; b.classList.remove('is-on'); });
        }
        function tick(now) {
            raf = 0;
            if (!on || !el.isConnected) return;
            const r = fit(cv);
            if (r) {
                const W = cv.width, H = cv.height, g = W / 640, k = 2 * g * (W / r < 520 ? 1.5 : 1.25), y = H * GROUND, ctx = cv.getContext('2d');
                ctx.clearRect(0, 0, W, H);
                let x = HOME, m = 'idle', n = Math.floor((now - t0) * 0.06), hide = false;
                const stay = act && act.mv === 3, there = stay ? HOME : FOE_X + REACH;
                if (act) {
                    const a = now - act.start, ga = act.go;
                    if (a < ga) { m = sp.move ? 'move' : 'idle'; n = Math.floor(a * 0.06); if (act.mv === 2) hide = a > ga * 0.4; else x = HOME + (there - HOME) * ease(a / ga); }
                    else {
                        x = there;
                        if (!act.fired) { act.fired = true; act.atk = now; fire(act, there); }
                        n = Math.floor((now - act.atk) * 0.06);
                        const run = act.run, busy = run && run.left(run.end) > 0 && !run.done();
                        if (n < sp.atk.n || busy) { if (n < sp.atk.n) m = 'atk'; }
                        else {
                            if (!act.back) act.back = now;
                            const b = now - act.back;
                            if (b >= ga || stay) { x = HOME; done(); }
                            else if (act.mv === 2) hide = b < ga; else x = there + (HOME - there) * ease(b / ga);
                        }
                    }
                }
                if (foe) {
                    const hit = act && act.run && act.run.hitFrames.some(f => { const d = now - act.atk - f * 1000 / 60; return d >= 0 && d < 70; });
                    if (hit) ctx.filter = 'brightness(1.9)';
                    draw(ctx, foe, 'idle', Math.floor(now * 0.06), W * FOE_X + (hit ? Math.random() * 4 - 2 : 0) * r, y, k * foe.k);
                    if (hit) ctx.filter = 'none';
                }
                if (sp && !hide) draw(ctx, sp, m, n, W * x, y, k);
            }
            if (!document.hidden) raf = requestAnimationFrame(tick);
        }
        function fire(a, there) {
            const m = move(a.k);
            if (!stage || !m) return;
            stage.measure();
            const w = stage.W, h = stage.H, g = w / 640, k = w < 520 ? 1.35 : 1.15, foot = h * GROUND, up = 105 * g * k;
            const at = x => [{ x: x * w, y: foot - up / 2, up, foot }];
            a.run = stage.play(m, { g, k, fieldH: h, foe: false, segs: m.hits.map(q => ({ hits: q.length })), group: side => at(side ? there : FOE_X), alive: () => on });
        }
        const wake = () => { if (!raf && on) raf = requestAnimationFrame(tick); };
        document.addEventListener('visibilitychange', wake);
        function start() {
            on = true;
            box();
            buttons();
            const j = ++job;
            loadFoe();
            Promise.all([spriteNow(), engine()]).then(([s, ok]) => {
                if (j !== job || !on) return;
                sp = s;
                t0 = performance.now();
                if (ok && !stage) stage = window.BFFX.stage({ back: el.querySelector('[data-l="back"]'), front: el.querySelector('[data-l="front"]'), clock: () => performance.now() });
                if (stage) KINDS.forEach(([k], n) => setTimeout(() => { if (on && j === job) stage.preload(move(k)); }, n * 500));
                wake();
            });
        }
        return {
            box, start, play,
            stop() { on = false; job++; if (stage) stage.stop(); if (act) done(); },
            reset() { if (stage) stage.stop(); if (act) done(); sp = null; }
        };
    })();

    /* ---------- tocchi ---------- */
    let linkTimer = 0;
    function copyLink() {
        const url = location.href.split('#')[0] + '#' + M.encode(c), out = $('sumLink');
        const ok = () => { out.textContent = t('linked'); clearTimeout(linkTimer); linkTimer = setTimeout(() => { out.textContent = t('link'); }, 2200); };
        const old = () => { const a = document.createElement('textarea'); a.value = url; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { if (document.execCommand('copy')) ok(); } catch (err) { /* il browser non lo permette */ } a.remove(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, old); else old();
    }
    const rand = n => 1 + Math.floor(Math.random() * n);
    function go(k) {
        tab = k;
        drawTab();
        // sul telefono la scheda comincia sotto il personaggio: si porta in vista
        const bar = document.querySelector('.sum-tabs');
        if (bar.getBoundingClientRect().top < main.getBoundingClientRect().top + 1 || window.matchMedia('(max-width: 900px)').matches) main.scrollTo({ top: main.scrollTop + bar.getBoundingClientRect().top - main.getBoundingClientRect().top - (getComputedStyle($('sumStage')).position === 'sticky' ? $('sumStage').offsetHeight : 0), behavior: 'auto' });
        const b = $('tab-' + k);
        bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2;
    }
    page.addEventListener('click', e => {
        const b = e.target.closest('button, .sum-mini, .sum-art');
        if (!b) return;
        if (b.matches('.sum-mini, .sum-art')) { mini.attack(); return; }
        const d = b.dataset;
        if (d.tab) go(d.tab);
        else if (d.go) go(d.go);
        else if (d.move) scene.play(d.move);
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
        note = '';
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
        const n = e.target.name, v = e.target.value;
        if (n === 'g' || n === 'h' || n === 'e') { set({ [n]: Number(v) }); refocus(n, v); }
        else if (n === 'w') { const old = M.maxWl(c.w); set({ w: v, wl: c.wl >= old ? M.maxWl(v) : Math.min(c.wl, M.maxWl(v)) }); refocus(n, v); }
        else if (n === 's') { const y = main.scrollTop; set({ s: v }); main.scrollTop = y; refocus(n, v); }
    });
    const refocus = (n, v) => { const i = page.querySelector(`input[name="${n}"][value="${v}"]`); if (i) i.focus({ preventScroll: true }); };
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
    // solo le parti che cambiano con il livello dell'arma
    function drawWeaponLevel() {
        const w = D().w[c.w], p = $('sumPanel'), row = w.lv[c.wl - 1];
        p.querySelector('.sum-line').innerHTML = `<b>${esc(t('gives'))}</b> ${STATS.map((k, i) => `${esc(t(k))} +${num(row[i])}`).join(' · ')}`;
        p.querySelector('.sum-bursts').innerHTML = ['bb', 'sbb', 'ubb'].map(k => burstHtml(k)).join('');
        const h = [...p.querySelectorAll('h3')].find(x => x.textContent === t('wSkills'));
        while (h.nextElementSibling && h.nextElementSibling.tagName !== 'H3') h.nextElementSibling.remove();
        h.insertAdjacentHTML('afterend', weaponSkills(w));
    }
    page.addEventListener('keydown', e => {
        const b = e.target.closest('[role="tab"]');
        if (!b || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const l = TABS.map(x => x[0]), n = l.indexOf(tab);
        go(l[e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : (n + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length]);
        $('tab-' + tab).focus();
    });

    /* ---------- via ---------- */
    function drawAll() { frame(); drawSide(true); drawTab(); if (c.s && !spheres) loadSpheres().then(() => drawSide(false)).catch(() => { }); }
    function fromHash() {
        const got = M.decode(location.hash.slice(1));
        if (!got) return false;
        c = got;
        shared = M.exists() && M.encode(got) !== M.encode(M.get());
        if (!shared) M.save(c);
        return true;
    }
    M.load().then(() => {
        if (!fromHash()) c = M.get();
        drawAll();
        window.addEventListener('sitelanguagechange', () => { scene.stop(); drawAll(); });
        window.addEventListener('hashchange', () => { if (fromHash()) drawAll(); });
    }).catch(err => {
        console.error('Evocatore:', err);
        page.innerHTML = `<p class="sum-line">${esc(t('fail'))}</p>`;
    });
})();
