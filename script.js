/* ==========================================================================
   SCRIPT CONDIVISO DA TUTTE LE PAGINE DEL SITO
   - Menu hamburger
   - Lingua del sito: scelta una volta, ricordata su tutte le pagine
   Per usarlo in una nuova pagina basta: <script src="(percorso)/script.js"></script>
   ========================================================================== */

(function () {
    'use strict';

    /* ---------------------------------------------------------------------
       1. CONFIGURAZIONE LINGUE
       --------------------------------------------------------------------- */
    const LANGUAGES = [
        { code: 'it', flag: '🇮🇹', label: 'Italiano' },
        { code: 'en', flag: '🇬🇧', label: 'English' },
        { code: 'es', flag: '🇪🇸', label: 'Español' },
        { code: 'fr', flag: '🇫🇷', label: 'Français' },
        { code: 'zh-CN', flag: '🇨🇳', label: '中文' },
        { code: 'ja', flag: '🇯🇵', label: '日本語' }
    ];
    const STORAGE_KEY = 'bf_site_lang';
    const PAGE_SOURCE_LANG = 'en';   // lingua di partenza dichiarata a Google Translate
    const DEFAULT_LANG = 'it';

    /* ---------------------------------------------------------------------
       DIZIONARIO DEI TESTI DEL SITO
       Ordine delle lingue: [it, en, es, fr, zh-CN, ja]
       Per aggiungere un testo: nuova chiave qui + data-i18n="chiave" nell'HTML
       (oppure SiteLang.t('chiave') nel JavaScript).
       {r} {n} ecc. sono segnaposto sostituiti dal codice.
       --------------------------------------------------------------------- */
    const I18N_ORDER = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
    const I18N = {
        // Menu
        'nav.units': ['Unità', 'Units', 'Unidades', 'Unités', '单位', 'ユニット'],
        'nav.team': ['Squadra', 'Team', 'Equipo', 'Équipe', '队伍', 'パーティ'],
        'nav.story': ['Storia', 'Story', 'Historia', 'Histoire', '故事', 'ストーリー'],
        'nav.events': ['Eventi', 'Events', 'Eventos', 'Événements', '活动', 'イベント'],
        'nav.items': ['Oggetti', 'Items', 'Objetos', 'Objets', '道具', 'アイテム'],
        'nav.sphere': ['Sfere', 'Spheres', 'Esferas', 'Sphères', '球体', 'スフィア'],

        // Home
        'home.title': ["Benvenuto nell'Archivio di Grand Gaia", 'Welcome to the Grand Gaia Archive', 'Bienvenido al Archivo de Grand Gaia', 'Bienvenue dans les Archives de Grand Gaia', '欢迎来到格兰盖亚档案馆', 'グランガイア・アーカイブへようこそ'],
        'home.units': ['Lista Unità', 'Units List', 'Lista de Unidades', 'Liste des Unités', '单位列表', 'ユニット一覧'],
        'home.team': ['Crea la Squadra', 'Team Builder', 'Crea tu Equipo', 'Créer une Équipe', '组建队伍', 'パーティ編成'],

        // Filtri lista unità
        'filter.search': ['Cerca Unità (Nome o ID)...', 'Search Units (Name or ID)...', 'Buscar unidades (nombre o ID)...', 'Rechercher une unité (nom ou ID)...', '搜索单位（名称或ID）...', 'ユニット検索（名前またはID）...'],
        'filter.allRarities': ['Tutte le Rarità', 'All Rarities', 'Todas las rarezas', 'Toutes les raretés', '全部稀有度', '全レアリティ'],
        'filter.allElements': ['Tutti gli elementi', 'All Elements', 'Todos los elementos', 'Tous les éléments', '全部属性', '全属性'],
        'element.fire': ['Fuoco', 'Fire', 'Fuego', 'Feu', '火', '火'],
        'element.water': ['Acqua', 'Water', 'Agua', 'Eau', '水', '水'],
        'element.earth': ['Terra', 'Earth', 'Tierra', 'Terre', '木', '木'],
        'element.thunder': ['Tuono', 'Thunder', 'Trueno', 'Foudre', '雷', '雷'],
        'element.light': ['Luce', 'Light', 'Luz', 'Lumière', '光', '光'],
        'element.dark': ['Oscurità', 'Dark', 'Oscuridad', 'Ténèbres', '暗', '闇'],

        // Modale unità
        'unit.summonQuote': ['Frase di Evocazione', 'Summon Quote', 'Frase de invocación', "Réplique d'invocation", '召唤台词', '召喚時のセリフ'],
        'unit.fusionQuote': ['Frase di Fusione', 'Fusion Quote', 'Frase de fusión', 'Réplique de fusion', '合成台词', '合成時のセリフ'],
        'unit.evolveQuote': ['Frase di Evoluzione', 'Evolution Quote', 'Frase de evolución', "Réplique d'évolution", '进化台词', '進化時のセリフ'],
        'unit.lore': ['Storia', 'Lore', 'Historia', 'Histoire', '背景故事', 'ユニット設定'],
        'unit.loreMissing': ['Storia non disponibile.', 'Story not available.', 'Historia no disponible.', 'Histoire non disponible.', '暂无背景故事。', '設定はまだありません。'],
        'unit.leaderSkill': ['Abilità Leader', 'Leader Skill', 'Habilidad de líder', 'Compétence de chef', '队长技能', 'リーダースキル'],
        'unit.evolution': ['Evoluzione', 'Evolution', 'Evolución', 'Évolution', '进化', '進化'],
        'evo.select': ["Seleziona un'unità per visualizzare i materiali e i costi di evoluzione.", 'Select a unit to see evolution materials and costs.', 'Selecciona una unidad para ver los materiales y costes de evolución.', "Sélectionnez une unité pour voir les matériaux et coûts d'évolution.", '选择一个单位以查看进化材料和费用。', 'ユニットを選ぶと進化素材と費用が表示されます。'],
        'evo.to': ['Evoluzione a {r}', 'Evolution to {r}', 'Evolución a {r}', 'Évolution en {r}', '进化至 {r}', '{r}へ進化'],
        'evo.none': ['Nessuna evoluzione successiva disponibile.', 'No further evolution available.', 'No hay más evoluciones disponibles.', 'Aucune évolution supplémentaire disponible.', '没有后续进化。', 'これ以上の進化はありません。'],
        'evo.noMaterials': ['Materiali non specificati', 'Materials not specified', 'Materiales no especificados', 'Matériaux non précisés', '未指定材料', '素材未設定'],
        'evo.result': ['Unità evoluta', 'Evolved unit', 'Unidad evolucionada', 'Unité évoluée', '进化后单位', '進化後ユニット'],
        'evo.material': ['Materiale {n}', 'Material {n}', 'Material {n}', 'Matériau {n}', '材料 {n}', '素材 {n}'],
        'evo.openAll': ['Vedi tutte le fasi', 'See all stages', 'Ver todas las fases', 'Voir toutes les étapes', '查看全部阶段', 'すべての段階を見る'],
        'evo.closeAll': ['Una alla volta', 'One at a time', 'Una a la vez', 'Une à la fois', '逐个查看', '1つずつ表示'],

        // Pagina Storia: i tre capitoli
        'story.ch1': ['Capitolo 1', 'Chapter 1', 'Capítulo 1', 'Chapitre 1', '第一章', '第1章'],
        'story.ch2': ['Capitolo 2', 'Chapter 2', 'Capítulo 2', 'Chapitre 2', '第二章', '第2章'],
        'story.ch3': ['Capitolo 3', 'Chapter 3', 'Capítulo 3', 'Chapitre 3', '第三章', '第3章'],
        'story.grandGaia': ['Grand Gaia', 'Grand Gaia', 'Grand Gaia', 'Grand Gaia', '格兰盖亚', 'グランガイア'],
        'story.ishgria': ['Ishgria', 'Ishgria', 'Ishgria', 'Ishgria', '伊修格利亚', 'イシュグリア'],
        'story.summonerHome': ["Casa dell'evocatore", "Summoner's Home", 'Hogar del invocador', "Maison de l'invocateur", '召唤师之家', '召喚師の家'],
        'story.soon': ['Contenuto in arrivo...', 'Content coming soon...', 'Contenido próximamente...', 'Contenu à venir...', '内容即将推出……', '近日公開予定…'],
        'story.loading': ['Caricamento...', 'Loading...', 'Cargando...', 'Chargement...', '加载中……', '読み込み中…'],
        'story.error': ['Impossibile caricare i dati della storia.', 'Could not load the story data.', 'No se pudieron cargar los datos de la historia.', "Impossible de charger les données de l'histoire.", '无法加载故事数据。', 'ストーリーのデータを読み込めませんでした。'],
        'story.back': ['Torna alle regioni', 'Back to the regions', 'Volver a las regiones', 'Retour aux régions', '返回区域列表', '地域一覧に戻る'],
        'story.dungeons': ['dungeon', 'dungeons', 'mazmorras', 'donjons', '地下城', 'ダンジョン'],
        'story.missions': ['missioni', 'missions', 'misiones', 'missions', '任务', 'クエスト'],
        'story.missionsN': ['{n} missioni', '{n} missions', '{n} misiones', '{n} missions', '{n} 个任务', 'クエスト {n}'],
        'story.scenes': ['scene', 'scenes', 'escenas', 'scènes', '剧情', 'シーン'],
        'story.intro': ['Introduzione', 'Introduction', 'Introducción', 'Introduction', '序章', '導入'],
        'story.read': ['Leggi la scena', 'Read the scene', 'Leer la escena', 'Lire la scène', '阅读剧情', 'シーンを読む'],
        'story.energy': ['Energia', 'Energy', 'Energía', 'Énergie', '体力', 'スタミナ'],
        'story.battles': ['Battaglie', 'Battles', 'Batallas', 'Combats', '战斗', 'バトル'],
        'story.reward': ['Ricompensa (primo completamento)', 'Reward (first clear)', 'Recompensa (primera vez)', 'Récompense (première victoire)', '首次通关奖励', '初回クリア報酬'],
        'story.boss': ['Boss', 'Boss', 'Jefe', 'Boss', '首领', 'ボス'],
        'story.capture': ['Unità che si possono catturare', 'Units you can capture', 'Unidades que se pueden capturar', 'Unités à capturer', '可捕获的单位', '仲間にできるユニット'],
        'story.drops': ['Oggetti', 'Items', 'Objetos', 'Objets', '道具', 'アイテム'],
        'story.dropsRare': ['Oggetti rari', 'Rare items', 'Objetos raros', 'Objets rares', '稀有道具', 'レアアイテム'],
        'story.from': ['da', 'from', 'de', 'de', '来自', '入手:'],
        'story.gems': ['Gemme', 'Gems', 'Gemas', 'Gemmes', '宝石', 'ジェム'],
        'story.close': ['Chiudi', 'Close', 'Cerrar', 'Fermer', '关闭', '閉じる'],
        'story.source': ['Missioni, scene, ricompense e animazioni dei boss dai file del gioco. Boss, catture e oggetti dal Brave Frontier Wiki (Fandom).', 'Missions, scenes, rewards and boss animations from the game files. Bosses, captures and items from the Brave Frontier Wiki (Fandom).', 'Misiones, escenas, recompensas y animaciones de los jefes de los archivos del juego. Jefes, capturas y objetos de la Brave Frontier Wiki (Fandom).', "Missions, scènes, récompenses et animations des boss issues des fichiers du jeu. Boss, captures et objets du Brave Frontier Wiki (Fandom).", '任务、剧情、奖励和首领动画来自游戏文件。首领、捕获和道具来自 Brave Frontier Wiki (Fandom)。', 'クエスト・シーン・報酬・ボスのアニメーションはゲームのファイルから。ボス・仲間・アイテムは Brave Frontier Wiki (Fandom) から。'],
        'story.bosses': ['Boss della regione', 'Region bosses', 'Jefes de la región', 'Boss de la région', '区域首领', '地方のボス'],
        'story.finalBoss': ['Boss finale', 'Final boss', 'Jefe final', 'Boss final', '最终首领', '最終ボス'],
        'story.otherBosses': ['Altri boss', 'Other bosses', 'Otros jefes', 'Autres boss', '其他首领', 'その他のボス'],
        'story.extra': ['Sfida extra', 'Extra challenge', 'Desafío extra', 'Défi bonus', '额外挑战', 'エクストラ'],
        'story.where': ['Dove', 'Where', 'Dónde', 'Où', '地点', '場所'],
        'story.form': ['Forma {n}', 'Form {n}', 'Forma {n}', 'Forme {n}', '形态 {n}', '形態{n}'],
        'story.noSprite': ['Immagine non disponibile', 'Image not available', 'Imagen no disponible', 'Image indisponible', '暂无图像', '画像なし'],
        'story.asUnit': ["Vedi l'unità", 'See the unit', 'Ver la unidad', "Voir l'unité", '查看单位', 'ユニットを見る'],
    };

    const isSupported = (code) => LANGUAGES.some(l => l.code === code);

    function readSaved() {
        try {
            const v = localStorage.getItem(STORAGE_KEY);
            if (isSupported(v)) return v;
        } catch (e) { /* storage non disponibile */ }
        // Fallback: cookie (utile se localStorage è bloccato)
        const m = document.cookie.match(new RegExp('(?:^|; )' + STORAGE_KEY + '=([^;]*)'));
        if (m && isSupported(decodeURIComponent(m[1]))) return decodeURIComponent(m[1]);
        return null;
    }

    function guessFromBrowser() {
        const nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
        const lower = nav.toLowerCase();
        if (lower.startsWith('zh')) return 'zh-CN';
        const short = lower.split('-')[0];
        return isSupported(short) ? short : DEFAULT_LANG;
    }

    function saveLang(code) {
        try { localStorage.setItem(STORAGE_KEY, code); } catch (e) { /* ignora */ }
        document.cookie = STORAGE_KEY + '=' + encodeURIComponent(code) + '; path=/; max-age=31536000; SameSite=Lax';
    }

    // Cookie letto da Google Translate per tradurre automaticamente ogni pagina
    function setGoogTransCookie(code) {
        const host = window.location.hostname;
        const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT';
        // pulizia di eventuali cookie vecchi (con e senza dominio)
        document.cookie = 'googtrans=; path=/; ' + expired;
        if (host) {
            document.cookie = 'googtrans=; path=/; domain=' + host + '; ' + expired;
            document.cookie = 'googtrans=; path=/; domain=.' + host + '; ' + expired;
        }
        if (code === PAGE_SOURCE_LANG) return; // lingua originale: nessuna traduzione
        const value = '/' + PAGE_SOURCE_LANG + '/' + code;
        document.cookie = 'googtrans=' + value + '; path=/';
        if (host && host.includes('.')) document.cookie = 'googtrans=' + value + '; path=/; domain=' + host;
    }

    let currentLang = readSaved() || guessFromBrowser();
    const hasSavedChoice = !!readSaved();
    setGoogTransCookie(currentLang);
    document.documentElement.lang = currentLang;

    // Restituisce il testo tradotto per una chiave (fallback: inglese, poi italiano, poi la chiave stessa)
    function translate(key, vars) {
        const row = I18N[key];
        let text = key;
        if (row) {
            const idx = I18N_ORDER.indexOf(currentLang);
            text = (idx >= 0 && row[idx]) || row[I18N_ORDER.indexOf('en')] || row[0] || key;
        }
        if (vars) Object.keys(vars).forEach(k => { text = text.split('{' + k + '}').join(vars[k]); });
        return text;
    }

    // Applica le traduzioni a tutti gli elementi con data-i18n / data-i18n-placeholder / data-i18n-title
    function applyTranslations(root) {
        const scope = root || document;
        scope.querySelectorAll('[data-i18n]').forEach(el => {
            el.textContent = translate(el.getAttribute('data-i18n'));
            el.classList.add('notranslate'); // Google non deve ritradurre testi già tradotti da noi
        });
        scope.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            el.setAttribute('placeholder', translate(el.getAttribute('data-i18n-placeholder')));
            el.classList.add('notranslate');
        });
        scope.querySelectorAll('[data-i18n-title]').forEach(el => {
            el.setAttribute('title', translate(el.getAttribute('data-i18n-title')));
        });
    }

    /* ---------------------------------------------------------------------
       2. API PUBBLICA: window.SiteLang
       - SiteLang.get()          -> codice lingua attuale ('it', 'en', ...)
       - SiteLang.set('en')      -> cambia lingua su tutto il sito
       - evento 'sitelanguagechange' su window (event.detail.lang)
       --------------------------------------------------------------------- */
    function setLanguage(code) {
        if (!isSupported(code)) return;
        const changed = code !== currentLang;
        currentLang = code;
        saveLang(code);
        setGoogTransCookie(code);
        document.documentElement.lang = code;
        syncSelectors();
        applyTranslations();

        if (!changed) return;
        window.dispatchEvent(new CustomEvent('sitelanguagechange', { detail: { lang: code } }));

        // Applica subito la traduzione Google senza ricaricare, se possibile
        const combo = document.querySelector('.goog-te-combo');
        if (code === PAGE_SOURCE_LANG) {
            // tornare alla lingua originale richiede un ricaricamento pulito
            window.location.reload();
        } else if (combo) {
            combo.value = code;
            combo.dispatchEvent(new Event('change'));
        } else {
            window.location.reload();
        }
    }

    window.SiteLang = {
        languages: LANGUAGES.slice(),
        get: () => currentLang,
        set: setLanguage,
        t: translate,
        apply: applyTranslations
    };
    // Compatibilità con il vecchio codice (onchange="changeLanguage(this.value)")
    window.changeLanguage = setLanguage;

    /* ---------------------------------------------------------------------
       3. SELETTORE LINGUA NELL'HEADER (creato in automatico su ogni pagina)
       --------------------------------------------------------------------- */
    function buildSelect(id) {
        const select = document.createElement('select');
        select.id = id;
        select.className = 'site-lang-select notranslate';
        select.setAttribute('aria-label', 'Lingua / Language');
        LANGUAGES.forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.code;
            opt.textContent = l.flag + ' ' + l.label;
            select.appendChild(opt);
        });
        select.value = currentLang;
        select.addEventListener('change', () => setLanguage(select.value));
        return select;
    }

    function syncSelectors() {
        document.querySelectorAll('.site-lang-select').forEach(s => { s.value = currentLang; });
    }

    function injectStyles() {
        if (document.getElementById('site-lang-styles')) return;
        const style = document.createElement('style');
        style.id = 'site-lang-styles';
        style.textContent = `
            .site-lang-wrap { display: flex; align-items: center; gap: 12px; }
            .site-lang-select {
                -webkit-appearance: none; -moz-appearance: none; appearance: none;
                background: #1a1a1a url('data:image/svg+xml;utf8,<svg fill="%23d4af37" height="20" viewBox="0 0 24 24" width="20" xmlns="http://www.w3.org/2000/svg"><path d="M7 10l5 5 5-5z"/></svg>') no-repeat right 8px center;
                color: #fff; border: 1px solid #d4af37; border-radius: 6px;
                padding: 7px 32px 7px 10px; font-size: 0.9rem; font-weight: bold;
                cursor: pointer; outline: none; color-scheme: dark; font-family: inherit;
            }
            .site-lang-select:hover, .site-lang-select:focus-visible { box-shadow: 0 0 10px rgba(212,175,55,0.4); }

            /* Tablet: menu (6 voci) e lingua restano sempre dentro l'header, anche con parole lunghe (va a capo) */
            @media (min-width: 601px) and (max-width: 1000px) {
                .site-lang-wrap { min-width: 0; gap: 10px; }
                .site-lang-wrap .main-nav { flex-wrap: wrap; justify-content: flex-end; row-gap: 6px; min-width: 0; }
                .site-lang-wrap .main-nav .nav-link { margin-left: 14px; font-size: 0.88rem; }
            }

            /* Nasconde barra e popup di Google Translate su tutte le pagine */
            .goog-te-banner-frame, iframe.skiptranslate, .VIpgJd-yA0ebn-i42vf-fir42d,
            #goog-gt-tt, .goog-te-balloon-frame { display: none !important; visibility: hidden !important; }
            body { top: 0 !important; }
            font { background: transparent !important; box-shadow: none !important; }
            #google_translate_element { position: absolute; left: -9999px; top: -9999px; width: 1px; height: 1px; overflow: hidden; }

            /* Scelta lingua al primo accesso */
            .lang-welcome {
                position: fixed; inset: 0; z-index: 100000;
                display: flex; align-items: center; justify-content: center; padding: 16px;
                background: rgba(0,0,0,0.88); backdrop-filter: blur(6px);
            }
            .lang-welcome-box {
                width: 100%; max-width: 520px; text-align: center;
                background: #111; border: 2px solid #d4af37; border-radius: 14px;
                padding: 28px 22px; box-shadow: 0 0 40px rgba(212,175,55,0.25);
            }
            .lang-welcome-box h2 { color: #d4af37; margin: 0 0 6px; font-size: 1.5rem; letter-spacing: 1px; }
            .lang-welcome-box p { color: #bbb; margin: 0 0 22px; font-size: 0.95rem; }
            .lang-welcome-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
            .lang-welcome-btn {
                background: #1a1a1a; color: #fff; border: 1px solid #444; border-radius: 10px;
                padding: 14px 8px; cursor: pointer; font: inherit; font-weight: bold;
                display: flex; flex-direction: column; align-items: center; gap: 6px;
                transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
            }
            .lang-welcome-btn .flag { font-size: 1.8rem; line-height: 1; }
            .lang-welcome-btn:hover, .lang-welcome-btn:focus-visible { border-color: #d4af37; background: #222; transform: translateY(-2px); outline: none; }
            .lang-welcome-btn.is-suggested { border-color: #d4af37; }

            @media (max-width: 600px) {
                .site-lang-select { padding: 6px 28px 6px 8px; font-size: 0.8rem; }
                .lang-welcome-grid { grid-template-columns: repeat(2, 1fr); }
            }
        `;
        document.head.appendChild(style);
    }

    function injectHeaderSelector() {
        if (document.querySelector('.site-lang-select')) return;
        const container = document.querySelector('.header-container');
        if (!container) return;
        const hamburger = container.querySelector('.hamburger');
        const wrap = document.createElement('div');
        wrap.className = 'site-lang-wrap';
        wrap.appendChild(buildSelect('siteLangSelector'));
        // Mette selettore + (eventuale) hamburger insieme a destra del logo
        const nav = container.querySelector('.main-nav');
        if (nav) wrap.insertBefore(nav, wrap.firstChild);
        if (hamburger) wrap.appendChild(hamburger);
        container.appendChild(wrap);
    }

    /* ---------------------------------------------------------------------
       4. POPUP DI SCELTA LINGUA AL PRIMO ACCESSO
          Compare solo nelle pagine con <body data-ask-language>
          e solo se l'utente non ha ancora scelto una lingua.
       --------------------------------------------------------------------- */
    function showWelcomePicker() {
        const suggested = guessFromBrowser();
        const overlay = document.createElement('div');
        overlay.className = 'lang-welcome notranslate';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.innerHTML = `
            <div class="lang-welcome-box">
                <h2>Scegli la lingua</h2>
                <p>Choose your language · Elige tu idioma · Choisissez votre langue</p>
                <div class="lang-welcome-grid"></div>
            </div>`;
        const grid = overlay.querySelector('.lang-welcome-grid');
        LANGUAGES.forEach(l => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lang-welcome-btn' + (l.code === suggested ? ' is-suggested' : '');
            btn.innerHTML = `<span class="flag">${l.flag}</span><span>${l.label}</span>`;
            btn.addEventListener('click', () => {
                overlay.remove();
                if (l.code === currentLang) {
                    saveLang(l.code);   // conferma la lingua già attiva
                } else {
                    setLanguage(l.code);
                }
            });
            grid.appendChild(btn);
        });
        document.body.appendChild(overlay);
        const first = grid.querySelector('.is-suggested') || grid.querySelector('button');
        if (first) first.focus();
    }

    /* ---------------------------------------------------------------------
       5. GOOGLE TRANSLATE (caricato in automatico, non serve metterlo nelle pagine)
       --------------------------------------------------------------------- */
    /* GOOGLE TRANSLATE SENZA ERRORI NELLA CONSOLE
       Google Translate mette nella pagina (e nei suoi riquadri nascosti) delle immagini
       "vuote" da 1 pixel prese da www.google.com/images/cleardot.gif. Google a volte
       risponde con un errore (499) e la console si riempie di righe rosse, anche se il
       sito funziona. Qui l'indirizzo viene sostituito con la stessa immagine vuota già
       pronta dentro il sito: il browser non chiede niente a Google e l'errore sparisce.
       Funziona in qualunque modo Google crei l'immagine (src, setAttribute, innerHTML,
       document.write) e anche dentro i riquadri (iframe) che Google crea. */
    const GOOGLE_CLEARDOT = 'https://www.google.com/images/cleardot.gif';
    const EMPTY_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    // sostituisce l'indirizzo dell'immagine di Google con quella vuota già pronta
    function noCleardot(value) {
        if (value === null || value === undefined) return value;
        const text = typeof value === 'string' ? value : String(value);
        return text.indexOf(GOOGLE_CLEARDOT) >= 0 ? text.split(GOOGLE_CLEARDOT).join(EMPTY_GIF) : value;
    }

    // si applica alla pagina e a ogni riquadro (iframe) che crea Google
    function blockGoogleCleardot(win) {
        try {
            if (!win || win.__bfNoCleardot) return;
            win.__bfNoCleardot = true;
            const wrapSetter = (proto, name) => {
                const d = proto && Object.getOwnPropertyDescriptor(proto, name);
                if (!d || !d.set || !d.configurable) return;
                Object.defineProperty(proto, name, {
                    configurable: true, enumerable: d.enumerable, get: d.get,
                    set(v) { d.set.call(this, noCleardot(v)); }
                });
            };
            const wrapGetter = (proto, name, toWindow) => {
                const d = proto && Object.getOwnPropertyDescriptor(proto, name);
                if (!d || !d.get || !d.configurable) return;
                Object.defineProperty(proto, name, {
                    configurable: true, enumerable: d.enumerable,
                    get() {
                        const result = d.get.call(this);
                        try { if (result) blockGoogleCleardot(toWindow(result)); } catch (err) { /* riquadro di un altro sito */ }
                        return result;
                    }
                });
            };
            const imgProto = win.HTMLImageElement && win.HTMLImageElement.prototype;
            const elProto = win.Element && win.Element.prototype;
            const docProto = win.Document && win.Document.prototype;
            const frameProto = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
            wrapSetter(imgProto, 'src');
            wrapSetter(elProto, 'innerHTML');
            wrapSetter(elProto, 'outerHTML');
            if (elProto) {
                const setAttribute = elProto.setAttribute;
                elProto.setAttribute = function (name, value) {
                    return setAttribute.call(this, name, String(name).toLowerCase() === 'src' ? noCleardot(value) : value);
                };
                const insertAdjacentHTML = elProto.insertAdjacentHTML;
                if (insertAdjacentHTML) {
                    elProto.insertAdjacentHTML = function (position, html) {
                        return insertAdjacentHTML.call(this, position, noCleardot(html));
                    };
                }
            }
            if (docProto) {
                ['write', 'writeln'].forEach(name => {
                    const original = docProto[name];
                    if (original) docProto[name] = function () { return original.apply(this, Array.from(arguments, noCleardot)); };
                });
            }
            wrapGetter(frameProto, 'contentDocument', doc => doc.defaultView);
            wrapGetter(frameProto, 'contentWindow', w => w);
        } catch (err) { /* browser molto vecchio: si lascia tutto com'è */ }
    }

    function loadGoogleTranslate() {
        blockGoogleCleardot(window);   // prima che arrivi il codice di Google
        if (!document.getElementById('google_translate_element')) {
            const el = document.createElement('div');
            el.id = 'google_translate_element';
            document.body.appendChild(el);
        }
        if (window.google && window.google.translate) return;
        if (document.querySelector('script[src*="translate_a/element.js"]')) return;

        window.googleTranslateElementInit = function () {
            new google.translate.TranslateElement({
                pageLanguage: PAGE_SOURCE_LANG,
                includedLanguages: LANGUAGES.map(l => l.code).join(','),
                autoDisplay: false
            }, 'google_translate_element');
        };
        const s = document.createElement('script');
        s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        s.async = true;
        document.body.appendChild(s);
    }

    /* ---------------------------------------------------------------------
       6. MENU HAMBURGER
       --------------------------------------------------------------------- */
    function initHamburger() {
        const hamburger = document.getElementById('hamburger');
        const mainNav = document.getElementById('mainNav');
        if (!hamburger || !mainNav) return;

        hamburger.addEventListener('click', () => {
            hamburger.classList.toggle('active');
            mainNav.classList.toggle('active');
            // Blocca lo scroll della pagina quando il menu è aperto
            document.body.style.overflow = mainNav.classList.contains('active') ? 'hidden' : '';
        });

        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                hamburger.classList.remove('active');
                mainNav.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }

    /* ---------------------------------------------------------------------
       AVVIO
       --------------------------------------------------------------------- */
    function init() {
        injectStyles();
        injectHeaderSelector();
        syncSelectors();
        applyTranslations();
        loadGoogleTranslate();
        initHamburger();
        if (!hasSavedChoice && document.body.hasAttribute('data-ask-language')) {
            showWelcomePicker();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

/* ==========================================================================
   CURSORI PERSONALIZZATI (tutto il sito)
   - cursore : freccia normale (la lancia), su tutta la pagina
   - manina  : su tutto ciò che si può cliccare (link, bottoni, card, icone...)
               trovato da solo: ogni elemento che nel CSS ha "cursor: pointer"
   - pointer : per una parte futura del sito: basta aggiungere class="cursore-pointer"
               a un elemento (vale anche per tutto ciò che contiene)
   Le immagini stanno nella cartella img/cursor/ del sito
   (nome.png = 32x32, nome@2x.png = 64x64 e nome@3x.png = 96x96 per gli schermi ad alta risoluzione).
   32x32 è la misura massima che Chrome mostra sempre. Le versioni nitide (@2x, @3x) invece
   Chrome le sostituisce con il cursore normale se uscirebbero dalla finestra: per questo,
   quando il mouse è vicino a un bordo (es. sopra la barra di scorrimento), si usa la versione
   semplice da 32x32, che resta sempre visibile.
   Per cambiare il nome di un file basta cambiarlo in CURSORS qui sotto.
   Su telefoni e tablet senza mouse non serve e non viene caricato nulla.
   ========================================================================== */
(function () {
    'use strict';
    const script = document.currentScript;
    if (!script || !window.matchMedia || window.matchMedia('(hover: none)').matches) return;

    const BASE = new URL('img/cursor/', script.src).href;   // = ../img/cursor/ dalle pagine nelle sottocartelle
    // file: nome dell'immagine (senza .png) | x, y: punto del clic dentro l'immagine 32x32
    // riserva: cursore normale del computer se l'immagine non si trova
    const CURSORS = {
        cursore: { file: 'cursore', x: 0, y: 0, riserva: 'auto' },
        manina: { file: 'manina', x: 1, y: 1, riserva: 'pointer' },
        pointer: { file: 'pointer', x: 15, y: 27, riserva: 'pointer' }
    };

    const EDGE = 33;   // distanza dal bordo (in pixel) in cui si usa la versione semplice

    // versione semplice (solo 32x32): Chrome la mostra anche quando esce dalla finestra
    function edgeCursorCss(name, important) {
        const { file, x, y, riserva: fallback } = CURSORS[name];
        return `cursor: url("${BASE}${file}.png") ${x} ${y}, ${fallback}${important ? ' !important' : ''};`;
    }

    function cursorCss(name, important) {
        const { file, x, y, riserva: fallback } = CURSORS[name];
        const one = `url("${BASE}${file}.png")`;
        const two = `url("${BASE}${file}@2x.png")`;
        const three = `url("${BASE}${file}@3x.png")`;
        const imp = important ? ' !important' : '';
        return `cursor: ${one} ${x} ${y}, ${fallback}${imp}; ` +
            `cursor: -webkit-image-set(${one} 1x, ${two} 2x, ${three} 3x) ${x} ${y}, ${fallback}${imp}; ` +
            `cursor: image-set(${one} 1x, ${two} 2x, ${three} 3x) ${x} ${y}, ${fallback}${imp};`;
    }

    // tutte le regole del CSS del sito che mostrano la manina ("cursor: pointer")
    function clickableSelectors() {
        const found = new Set();
        const walk = rules => {
            for (const rule of rules) {
                if (rule.selectorText && rule.style && rule.style.cursor === 'pointer') found.add(rule.selectorText);
                if (rule.cssRules && rule.cssRules.length) walk(rule.cssRules);   // anche dentro @media
            }
        };
        for (const sheet of document.styleSheets) {
            if (sheet.ownerNode && sheet.ownerNode.id === 'cursori-sito') continue;
            try { walk(sheet.cssRules); } catch (e) { /* fogli di altri siti (es. Google): non si possono leggere */ }
        }
        return [...found];
    }

    const style = document.createElement('style');
    style.id = 'cursori-sito';
    document.head.appendChild(style);

    function install() {
        const sheet = style.sheet;
        while (sheet.cssRules.length) sheet.deleteRule(0);
        const add = (selector, name, important) => {
            try { sheet.insertRule(`${selector} { ${cursorCss(name, important)} }`, sheet.cssRules.length); } catch (e) { }
            // stessa regola vicino ai bordi della finestra, con la versione semplice
            const edgeSelector = selector === 'html' ? 'html.cs-edge' : `html.cs-edge :is(${selector})`;
            try { sheet.insertRule(`${edgeSelector} { ${edgeCursorCss(name, important)} }`, sheet.cssRules.length); } catch (e) { }
        };
        add('html', 'cursore', false);
        const clickable = ['a[href]', 'button:not(:disabled)', 'select', 'label[for]', 'summary', '[onclick]',
            '[role="button"]', 'input[type="checkbox"]', 'input[type="radio"]', 'input[type="submit"]',
            'input[type="button"]', '[style*="cursor: pointer"]', '[style*="cursor:pointer"]'];
        clickable.concat(clickableSelectors()).forEach(sel => add(sel, 'manina', true));
        add('.cursore-pointer, .cursore-pointer *', 'pointer', true);
    }

    // si rifà se il sito aggiunge altri stili dopo (es. il menu delle lingue)
    let timer = null;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(install, 100); };
    new MutationObserver(list => {
        if (list.some(m => [...m.addedNodes].some(n => n.nodeName === 'STYLE' || n.nodeName === 'LINK'))) refresh();
    }).observe(document.head, { childList: true });

    install();
    if (document.readyState !== 'complete') window.addEventListener('load', install);

    // il mouse è vicino a un bordo della finestra?
    let nearEdge = false;
    document.addEventListener('mousemove', e => {
        const edge = e.clientX < EDGE || e.clientY < EDGE ||
            e.clientX > window.innerWidth - EDGE || e.clientY > window.innerHeight - EDGE;
        if (edge !== nearEdge) {
            nearEdge = edge;
            document.documentElement.classList.toggle('cs-edge', edge);
        }
    }, { passive: true });
})();

/* ==========================================================================
   BARRE DI SCORRIMENTO DEL SITO (solo computer con il mouse)
   Sopra la barra del browser il cursore torna sempre quello normale e non si
   può cambiare: per questo la barra del browser viene nascosta e al suo posto
   ne compare una disegnata dal sito, uguale (dorata), che si trascina e si clicca.
   La rotellina e il touchpad funzionano come prima.
   Vale da sola per ogni parte del sito che scorre in verticale.
   Colori e misure: in BAR qui sotto.
   ========================================================================== */
(function () {
    'use strict';
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    // come la barra del gioco: binario scuro incavato e parte che scorre d'oro, sottile
    const BAR = {
        width: 7,                // larghezza in pixel
        minThumb: 30,            // altezza minima della parte che scorre
        track: 'linear-gradient(90deg, #373733 0%, #2b2a23 28%, #201f17 52%, #27261d 74%, #323128 100%)',      // binario (più chiaro ai bordi: sembra incavato)
        thumb: 'linear-gradient(90deg, #cfae4c 0%, #e2c86e 16%, #d3af46 36%, #c49f33 54%, #b8922a 70%, #9d7b1e 85%, #6f5311 100%)',      // parte che scorre: oro (luce a sinistra, ombra a destra)
        thumbHover: 'linear-gradient(90deg, #e9c95e 0%, #fbe38f 16%, #efcc5a 36%, #e0b73f 54%, #d4a932 70%, #b98f22 85%, #8a6614 100%)', // quando ci passi sopra: un po' più chiara
        minArea: 150             // le zone che scorrono più basse di così tengono la barra del browser
    };

    const style = document.createElement('style');
    style.id = 'barre-sito';
    style.textContent = `
        .cs-hide { scrollbar-width: none !important; }
        .cs-hide::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
        .cs-track { position: fixed; width: ${BAR.width}px; background: ${BAR.track}; z-index: 999; border-radius: 2px;
                    box-sizing: border-box; display: none; user-select: none; -webkit-user-select: none; touch-action: none; }
        .cs-thumb { position: absolute; left: 0; right: 0; top: 0; border-radius: 2px; background: ${BAR.thumb}; cursor: pointer;
                    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), inset 0 -1px 0 rgba(0, 0, 0, 0.35); }
        .cs-thumb:hover, .cs-dragging .cs-thumb { background: ${BAR.thumbHover}; }
        .cs-dragging, .cs-dragging * { user-select: none !important; -webkit-user-select: none !important; }
    `;
    document.head.appendChild(style);

    const bars = new Map();   // zona che scorre -> { track, thumb, last }

    function isRoot(el) { return el === document.scrollingElement; }

    function metrics(el) {
        if (isRoot(el)) {
            return {
                left: window.innerWidth - BAR.width, top: 0, height: window.innerHeight,
                scrollTop: el.scrollTop, scrollHeight: el.scrollHeight, clientHeight: window.innerHeight
            };
        }
        const r = el.getBoundingClientRect();
        return {
            left: r.left + el.clientLeft + el.clientWidth - BAR.width, top: r.top + el.clientTop,
            height: el.clientHeight, scrollTop: el.scrollTop, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
            visible: r.width > 0 && r.height > 0
        };
    }

    function attach(el) {
        if (bars.has(el)) return;
        const host = isRoot(el) ? document.body : (el.closest('.modal, .fullart-modal, [role="dialog"]') || document.body);
        const track = document.createElement('div');
        track.className = 'cs-track';
        if (host !== document.body) track.style.zIndex = '2100';   // dentro le finestre (modali) sta sopra il contenuto
        const thumb = document.createElement('div');
        thumb.className = 'cs-thumb';
        track.appendChild(thumb);
        host.appendChild(track);
        (isRoot(el) ? document.documentElement : el).classList.add('cs-hide');
        const bar = { track, thumb, last: '' };
        bars.set(el, bar);

        // trascinare la parte dorata
        thumb.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            e.preventDefault(); e.stopPropagation();
            const m = metrics(el);
            const thumbH = thumb.offsetHeight;
            const startY = e.clientY, startTop = el.scrollTop;
            const ratio = (m.scrollHeight - m.clientHeight) / Math.max(1, m.height - thumbH);
            thumb.setPointerCapture(e.pointerId);
            document.documentElement.classList.add('cs-dragging');
            const move = ev => { el.scrollTop = startTop + (ev.clientY - startY) * ratio; };
            const up = () => {
                thumb.removeEventListener('pointermove', move);
                thumb.removeEventListener('pointerup', up);
                thumb.removeEventListener('pointercancel', up);
                document.documentElement.classList.remove('cs-dragging');
            };
            thumb.addEventListener('pointermove', move);
            thumb.addEventListener('pointerup', up);
            thumb.addEventListener('pointercancel', up);
        });
        // clic sul binario: una pagina su o giù, come la barra del browser
        track.addEventListener('pointerdown', e => {
            if (e.target !== track || e.button !== 0) return;
            e.preventDefault();
            const thumbRect = thumb.getBoundingClientRect();
            const page = metrics(el).clientHeight * 0.9;
            el.scrollBy({ top: e.clientY < thumbRect.top ? -page : page, behavior: 'smooth' });
        });
    }

    function update() {
        bars.forEach((bar, el) => {
            if (!el.isConnected) { bar.track.remove(); bars.delete(el); return; }
            const m = metrics(el);
            const scrollable = m.scrollHeight - m.clientHeight > 1 && m.visible !== false && m.height >= BAR.minArea;
            if (!scrollable) {
                if (bar.last !== 'off') { bar.track.style.display = 'none'; bar.last = 'off'; }
                return;
            }
            const thumbH = Math.max(BAR.minThumb, m.height * m.clientHeight / m.scrollHeight);
            const thumbTop = (m.height - thumbH) * m.scrollTop / (m.scrollHeight - m.clientHeight);
            const key = [m.left, m.top, m.height, thumbH, thumbTop].map(v => Math.round(v * 10)).join(',');
            if (key === bar.last) return;
            bar.last = key;
            bar.track.style.display = 'block';
            bar.track.style.left = m.left + 'px';
            bar.track.style.top = m.top + 'px';
            bar.track.style.height = m.height + 'px';
            bar.thumb.style.height = thumbH + 'px';
            bar.thumb.style.transform = `translateY(${thumbTop}px)`;
        });
        requestAnimationFrame(update);
    }

    // cerca le zone che scorrono in verticale (anche quelle che compaiono dopo)
    function scan() {
        const root = document.scrollingElement;
        const rootStyle = getComputedStyle(document.documentElement).overflowY;
        const bodyStyle = getComputedStyle(document.body).overflowY;
        if (root && rootStyle !== 'hidden' && bodyStyle !== 'hidden') attach(root);
        document.querySelectorAll('body *').forEach(el => {
            if (el.classList.contains('cs-track') || el.classList.contains('cs-thumb')) return;
            const oy = getComputedStyle(el).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && el.clientHeight >= BAR.minArea) attach(el);
        });
    }

    let timer = null;
    const rescan = () => { clearTimeout(timer); timer = setTimeout(scan, 400); };

    function start() {
        scan();
        requestAnimationFrame(update);
        new MutationObserver(rescan).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('resize', rescan);
        window.addEventListener('load', rescan);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();