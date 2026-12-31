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
        'nav.summoner': ['Evocatore', 'Summoner', 'Invocador', 'Invocateur', '召唤师', '召喚師'],
        'nav.story': ['Storia', 'Story', 'Historia', 'Histoire', '故事', 'ストーリー'],
        'nav.events': ['Eventi', 'Events', 'Eventos', 'Événements', '活动', 'イベント'],
        'nav.items': ['Oggetti', 'Items', 'Objetos', 'Objets', '道具', 'アイテム'],
        'nav.sphere': ['Sfere', 'Spheres', 'Esferas', 'Sphères', '球体', 'スフィア'],
        'nav.music': ['Musiche', 'Music', 'Músicas', 'Musiques', '音乐', '音楽'],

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
        'story.bosses': ['Boss della regione', 'Region bosses', 'Jefes de la región', 'Boss de la région', '区域首领', '地方のボス'],
        'story.finalBoss': ['Boss finale', 'Final boss', 'Jefe final', 'Boss final', '最终首领', '最終ボス'],
        'story.otherBosses': ['Altri boss', 'Other bosses', 'Otros jefes', 'Autres boss', '其他首领', 'その他のボス'],
        'story.extra': ['Sfida extra', 'Extra challenge', 'Desafío extra', 'Défi bonus', '额外挑战', 'エクストラ'],
        'story.where': ['Dove', 'Where', 'Dónde', 'Où', '地点', '場所'],
        'story.form': ['Forma {n}', 'Form {n}', 'Forma {n}', 'Forme {n}', '形态 {n}', '形態{n}'],
        'story.noSprite': ['Immagine non disponibile', 'Image not available', 'Imagen no disponible', 'Image indisponible', '暂无图像', '画像なし'],
        'story.asUnit': ["Vedi l'unità", 'See the unit', 'Ver la unidad', "Voir l'unité", '查看单位', 'ユニットを見る'],
        'story.abilities': ['Vita e abilità', 'HP and abilities', 'HP y habilidades', 'HP et capacités', 'HP与技能', 'HPとスキル'],
        'story.play': ['Gioca la missione', 'Play the quest', 'Jugar la misión', 'Jouer la quête', '挑战任务', 'クエストを遊ぶ'],
        'story.cleared': ['Completata', 'Cleared', 'Completada', 'Terminée', '已完成', 'クリア済み'],
        'story.actions': ['Azioni per turno', 'Actions per turn', 'Acciones por turno', 'Actions par tour', '每回合行动', '1ターンの行動数'],
        'story.skills': ['Abilità', 'Skills', 'Habilidades', 'Compétences', '技能', 'スキル'],
        'story.passives': ['Abilità passive', 'Passive abilities', 'Habilidades pasivas', 'Capacités passives', '被动技能', 'パッシブ'],
        'story.resists': ['Resistenze', 'Resistances', 'Resistencias', 'Résistances', '抗性', '耐性'],
        'story.hits': ['{n} colpi', '{n} hits', '{n} golpes', '{n} coups', '{n}连击', '{n}ヒット'],
        'story.power': ['potenza {n}%', '{n}% power', 'potencia {n}%', 'puissance {n}%', '威力{n}%', '威力{n}%'],
        'story.dmgMod': ['danno {n}%', 'damage {n}%', 'daño {n}%', 'dégâts {n}%', '伤害{n}%', 'ダメージ{n}%'],
        'story.random': ['bersagli casuali', 'random targets', 'objetivos aleatorios', 'cibles aléatoires', '随机目标', 'ランダム対象'],
        'story.heal': ['cura {a}–{b} HP', 'heals {a}–{b} HP', 'cura {a}–{b} HP', 'soigne {a}–{b} HP', '回复{a}–{b} HP', 'HP {a}～{b} 回復'],
        'story.regen': ['rigenera {a}–{b} HP per {t} turni', 'regenerates {a}–{b} HP for {t} turns', 'regenera {a}–{b} HP durante {t} turnos', 'régénère {a}–{b} HP pendant {t} tours', '{t}回合内持续回复{a}–{b} HP', '{t}ターン HP {a}～{b} 継続回復'],
        'story.turns': ['per {n} turni', 'for {n} turns', 'durante {n} turnos', 'pendant {n} tours', '持续{n}回合', '{n}ターン'],
        'story.turn1': ['per 1 turno', 'for 1 turn', 'durante 1 turno', 'pendant 1 tour', '持续1回合', '1ターン'],
        'story.cure': ['toglie le alterazioni di stato', 'removes status ailments', 'elimina los estados alterados', 'supprime les altérations', '解除异常状态', '状態異常を回復'],
        'story.st.poison': ['Veleno', 'Poison', 'Veneno', 'Poison', '中毒', '毒'],
        'story.st.weaken': ['Debolezza', 'Weaken', 'Debilidad', 'Faiblesse', '衰弱', '弱体'],
        'story.st.sick': ['Malattia', 'Sick', 'Enfermedad', 'Maladie', '疾病', '病気'],
        'story.st.injury': ['Ferita', 'Injury', 'Herida', 'Blessure', '受伤', '負傷'],
        'story.st.curse': ['Maledizione', 'Curse', 'Maldición', 'Malédiction', '诅咒', '呪い'],
        'story.st.paralysis': ['Paralisi', 'Paralysis', 'Parálisis', 'Paralysie', '麻痹', '麻痺'],
        'story.ai.hpUnder': ['HP sotto il {n}%', 'HP below {n}%', 'HP bajo el {n}%', 'HP sous {n}%', 'HP低于{n}%', 'HP{n}%以下'],
        'story.ai.hpOver': ['HP sopra il {n}%', 'HP above {n}%', 'HP sobre el {n}%', 'HP au-dessus de {n}%', 'HP高于{n}%', 'HP{n}%以上'],
        'story.ai.every': ['ogni {n} turni', 'every {n} turns', 'cada {n} turnos', 'tous les {n} tours', '每{n}回合', '{n}ターンごと'],
        'story.ai.turn': ['al turno {n}', 'on turn {n}', 'en el turno {n}', 'au tour {n}', '第{n}回合', '{n}ターン目'],
        'story.ai.limited': ['al massimo {n} volte', 'up to {n} times', 'hasta {n} veces', "jusqu'à {n} fois", '最多{n}次', '最大{n}回'],
        'story.ai.once': ['una volta sola', 'only once', 'solo una vez', 'une seule fois', '仅一次', '1回のみ'],
        'story.ai.party': ['quando i nemici sono {n}', 'when there are {n} enemies', 'cuando hay {n} enemigos', "quand il y a {n} ennemis", '敌人为{n}个时', '敵が{n}体のとき'],
        'story.ai.chance': ['{n}% di probabilità', '{n}% chance', '{n}% de probabilidad', '{n}% de chance', '{n}%几率', '確率{n}%'],
        'story.ai.always': ['a ogni occasione', 'whenever possible', 'siempre que puede', 'dès que possible', '随时', '常時'],
        'fx.idle': ['non fa nulla', 'does nothing', 'no hace nada', 'ne fait rien', '不行动', '何もしない'],
        'fx.normal': ['attacco normale', 'normal attack', 'ataque normal', 'attaque normale', '普通攻击', '通常攻撃'],
        'fx.times': ['attacca {n} volte nello stesso turno', 'attacks {n} times in the same turn', 'ataca {n} veces en el mismo turno', 'attaque {n} fois dans le même tour', '同一回合攻击{n}次', '同じターンに{n}回攻撃'],
        'fx.str.massive': ['molto potente', 'very strong', 'muy potente', 'très puissant', '极强', '超強力'],
        'fx.str.powerful': ['potente', 'strong', 'potente', 'puissant', '强力', '強力'],
        'fx.str.weak': ['debole', 'weak', 'débil', 'faible', '较弱', '弱め'],
        'fx.str.enormous': ['enorme', 'enormous', 'enorme', 'énorme', '巨大', '絶大'],
        'fx.str.monumental': ['colossale', 'colossal', 'colosal', 'colossal', '超巨大', '極大'],
        'fx.str.apocalyptic': ['apocalittico', 'apocalyptic', 'apocalíptico', 'apocalyptique', '毁灭级', '壊滅的'],
        'fx.el': ['elemento {list}', 'element: {list}', 'elemento {list}', 'élément {list}', '属性：{list}', '属性：{list}'],
        'fx.curEl': ['+ il suo elemento del momento', '+ its current element', '+ su elemento actual', '+ son élément actuel', '+ 当前属性', '+ 現在の属性'],
        'fx.aoe': ['su tutta la squadra', 'hits the whole squad', 'a todo el equipo', "sur toute l'équipe", '全体攻击', '全体攻撃'],
        'fx.st': ['su una sola unità', 'single target', 'a una sola unidad', 'sur une seule unité', '单体攻击', '単体攻撃'],
        'fx.pos': ['su posizioni precise', 'hits set positions', 'a posiciones concretas', 'sur des positions précises', '攻击特定位置', '特定の位置を攻撃'],
        'fx.hpDmg': ['danni pari al {n}% degli HP', 'damage equal to {n}% of HP', 'daño igual al {n}% de los HP', 'dégâts égaux à {n}% des HP', '造成HP {n}%的伤害', 'HPの{n}%のダメージ'],
        'fx.fixed': ['{n} danni fissi', '{n} fixed damage', '{n} de daño fijo', '{n} dégâts fixes', '{n}固定伤害', '{n}の固定ダメージ'],
        'fx.base': ['{n} danni base', '{n} base damage', '{n} de daño base', '{n} dégâts de base', '基础伤害{n}', '基礎ダメージ{n}'],
        'fx.hpLost': ['più forte quanti più HP ha perso', 'stronger the more HP it has lost', 'más fuerte cuantos más HP ha perdido', 'plus fort quand il a perdu des HP', '失去的HP越多越强', '減ったHPが多いほど強力'],
        'fx.hpTo1': ['porta gli HP della tua squadra a 1', "drops your squad's HP to 1", 'deja los HP de tu equipo en 1', 'réduit les HP de ton équipe à 1', '我方HP降为1', '味方のHPを1にする'],
        'fx.lethal': ['può sconfiggere', 'can be lethal', 'puede ser letal', 'peut être mortel', '可致命', '致死あり'],
        'fx.nonLethal': ['non sconfigge', 'not lethal', 'no es letal', 'non mortel', '不致命', '致死なし'],
        'fx.crit': ['critico {n}%', '{n}% critical', 'crítico {n}%', 'critique {n}%', '暴击{n}%', 'クリティカル{n}%'],
        'fx.bbAmp': ['danni BB +{n}%', 'BB damage +{n}%', 'daño BB +{n}%', 'dégâts BB +{n}%', 'BB伤害+{n}%', 'BBダメージ+{n}%'],
        'fx.statusRandom': ['stati alterati a caso', 'random status ailments', 'estados alterados aleatorios', 'altérations aléatoires', '随机异常状态', 'ランダムな状態異常'],
        'fx.resDown': ['resistenza a {st} ridotta', '{st} resistance down', 'resistencia a {st} reducida', 'résistance à {st} réduite', '{st}抗性降低', '{st}耐性ダウン'],
        'fx.dot': ['danni a ogni turno ({n}%)', 'damage over time ({n}%)', 'daño por turno ({n}%)', 'dégâts sur la durée ({n}%)', '持续伤害（{n}%）', '継続ダメージ（{n}%）'],
        'fx.down': ['tua squadra: {s} −{n}%', 'your squad: {s} −{n}%', 'tu equipo: {s} −{n}%', 'ton équipe : {s} −{n}%', '我方{s} −{n}%', '味方の{s} −{n}%'],
        'fx.downAny': ['tua squadra: {s} giù', 'your squad: {s} down', 'tu equipo: {s} baja', 'ton équipe : {s} en baisse', '我方{s}降低', '味方の{s}ダウン'],
        'fx.stat.crit': ['critico', 'critical', 'crítico', 'critique', '暴击', 'クリティカル'],
        'fx.stat.bbatk': ['danni BB', 'BB damage', 'daño BB', 'dégâts BB', 'BB伤害', 'BBダメージ'],
        'fx.stat.elDmg': ['danni {e}', '{e} damage', 'daño {e}', 'dégâts {e}', '{e}伤害', '{e}ダメージ'],
        'fx.wipe': ['toglie i potenziamenti della tua squadra', "removes your squad's buffs", 'quita las mejoras de tu equipo', 'retire les bonus de ton équipe', '清除我方增益', '味方の強化を解除'],
        'fx.selfWipe': ['toglie i propri potenziamenti', 'removes its own buffs', 'quita sus propias mejoras', 'retire ses propres bonus', '清除自身增益', '自身の強化を解除'],
        'fx.bbDown': ['barra BB −{n}%', 'BB gauge −{n}%', 'barra BB −{n}%', 'jauge BB −{n}%', 'BB槽 −{n}%', 'BBゲージ −{n}%'],
        'fx.bbEmpty': ['svuota la barra BB', 'empties the BB gauge', 'vacía la barra BB', 'vide la jauge BB', '清空BB槽', 'BBゲージを空にする'],
        'fx.bcDrain': ['toglie {a}–{b} BC', 'drains {a}–{b} BC', 'quita {a}–{b} BC', 'retire {a}–{b} BC', '减少{a}–{b} BC', 'BCを{a}～{b}減らす'],
        'fx.bbRateDown': ['riempimento BB −{n}%', 'BB fill rate −{n}%', 'llenado BB −{n}%', 'remplissage BB −{n}%', 'BB充能 −{n}%', 'BB溜まり −{n}%'],
        'fx.bcDown': ['efficacia BC −{n}%', 'BC efficacy −{n}%', 'eficacia BC −{n}%', 'efficacité BC −{n}%', 'BC效率 −{n}%', 'BC効率 −{n}%'],
        'fx.bcDropDown': ['caduta BC −{n}%', 'BC drop rate −{n}%', 'caída de BC −{n}%', 'chute de BC −{n}%', 'BC掉落 −{n}%', 'BCドロップ率 −{n}%'],
        'fx.lsNull': ['annulla le abilità leader', 'disables Leader Skills', 'anula las habilidades de líder', 'annule les compétences de chef', '使队长技能无效', 'リーダースキル無効'],
        'fx.instaKO': ['sconfitta istantanea', 'instant KO', 'derrota instantánea', 'KO instantané', '即死', '即死'],
        'fx.mark': ['segna una tua unità', 'marks one of your units', 'marca una de tus unidades', 'marque une de tes unités', '标记我方一名单位', '味方1体にマーク'],
        'fx.big': ['attacco devastante', 'devastating attack', 'ataque devastador', 'attaque dévastatrice', '毁灭性攻击', '壊滅的な攻撃'],
        'fx.drain': ['assorbe il {n}% dei danni come HP', 'drains {n}% of damage as HP', 'absorbe el {n}% del daño como HP', 'absorbe {n}% des dégâts en HP', '吸收伤害的{n}%为HP', '与ダメージの{n}%をHP吸収'],
        'fx.buffAny': ['{s} su', '{s} up', '{s} sube', '{s} en hausse', '{s}提升', '{s}アップ'],
        'fx.toAllies': ['ai suoi alleati', 'to its allies', 'a sus aliados', 'à ses alliés', '敌方全体', '敵全体'],
        'fx.toFoes': ['alla tua squadra', 'to your squad', 'a tu equipo', 'à ton équipe', '给我方', '味方に'],
        'fx.convert': ['{s} aumentata del {n}% della {f}', '{s} boosted by {n}% of {f}', '{s} aumentada en un {n}% de {f}', '{s} augmentée de {n}% de {f}', '{s}提升（{f}的{n}%）', '{f}の{n}%分{s}アップ'],
        'fx.ignoreDef': ['ignora la DEF', 'ignores DEF', 'ignora la DEF', 'ignore la DEF', '无视DEF', 'DEF無視'],
        'fx.extraHits': ['colpi extra negli attacchi normali', 'extra hits on normal attacks', 'golpes extra en ataques normales', 'coups supplémentaires aux attaques normales', '普通攻击追加段数', '通常攻撃のヒット数追加'],
        'fx.extraAttack': ['attacco extra a fine turno', 'extra attack at end of turn', 'ataque extra al final del turno', 'attaque supplémentaire en fin de tour', '回合结束时追加攻击', 'ターン終了時に追加攻撃'],
        'fx.allEl': ['attacchi di tutti gli elementi', 'attacks with all elements', 'ataques de todos los elementos', 'attaques de tous les éléments', '攻击附加全属性', '攻撃に全属性付与'],
        'fx.addEl': ["aggiunge l'elemento {e} agli attacchi", 'adds {e} to attacks', 'añade {e} a los ataques', 'ajoute {e} aux attaques', '攻击附加{e}属性', '攻撃に{e}属性付与'],
        'fx.setEl': ['diventa di elemento {e}', 'becomes {e} element', 'pasa a elemento {e}', "devient d'élément {e}", '变为{e}属性', '{e}属性に変化'],
        'fx.mitig': ['riduzione danni {n}%', 'damage reduction {n}%', 'reducción de daño {n}%', 'réduction des dégâts {n}%', '减伤{n}%', 'ダメージ軽減{n}%'],
        'fx.mitigEl': ['riduzione danni {e} {n}%', '{e} damage reduction {n}%', 'reducción de daño {e} {n}%', 'réduction des dégâts {e} {n}%', '{e}属性减伤{n}%', '{e}属性ダメージ軽減{n}%'],
        'fx.mitigEx': ['riduzione danni {n}% (tranne {e})', 'damage reduction {n}% (except {e})', 'reducción de daño {n}% (salvo {e})', 'réduction des dégâts {n}% (sauf {e})', '减伤{n}%（{e}除外）', 'ダメージ軽減{n}%（{e}以外）'],
        'fx.dotMitig': ['danni a ogni turno −{n}%', 'damage over time −{n}%', 'daño por turno −{n}%', 'dégâts sur la durée −{n}%', '持续伤害 −{n}%', '継続ダメージ −{n}%'],
        'fx.dmgTo1': ['danni subiti ridotti a 1', 'damage taken reduced to 1', 'daño recibido reducido a 1', 'dégâts subis réduits à 1', '受到伤害降为1', '被ダメージを1に軽減'],
        'fx.dmgTo1El': ['danni {e} subiti ridotti a 1', '{e} damage taken reduced to 1', 'daño {e} recibido reducido a 1', 'dégâts {e} subis réduits à 1', '受到的{e}属性伤害降为1', '{e}属性の被ダメージを1に軽減'],
        'fx.barrier': ['Scudo da {n} HP', 'barrier of {n} HP', 'barrera de {n} HP', 'barrière de {n} HP', '{n} HP护盾', '{n} HPのバリア'],
        'fx.reflect': ['riflette il {n}% dei danni', 'reflects {n}% of damage', 'refleja el {n}% del daño', 'renvoie {n}% des dégâts', '反弹{n}%伤害', 'ダメージの{n}%を反射'],
        'fx.bcRes': ['resistenza al calo BC {n}%', 'BC drop resistance {n}%', 'resistencia a caída de BC {n}%', 'résistance à la chute de BC {n}%', 'BC掉落抗性{n}%', 'BCドロップ耐性{n}%'],
        'fx.healFull': ['cura tutti gli HP', 'fully heals HP', 'cura todos los HP', 'soigne tous les HP', '完全回复HP', 'HPを全回復'],
        'fx.regen': ['rigenera {a}–{b} HP a turno', 'regenerates {a}–{b} HP per turn', 'regenera {a}–{b} HP por turno', 'régénère {a}–{b} HP par tour', '每回合回复{a}–{b} HP', '毎ターンHP {a}～{b} 回復'],
        'fx.maxHp': ['HP massimi +{n}%', 'max HP +{n}%', 'HP máx. +{n}%', 'HP max +{n}%', '最大HP +{n}%', '最大HP +{n}%'],
        'fx.cureSt': ['toglie {st}', 'removes {st}', 'quita {st}', 'retire {st}', '解除{st}', '{st}を回復'],
        'fx.statusNull': ['immune agli stati alterati', 'immune to status ailments', 'inmune a estados alterados', 'immunisé aux altérations', '免疫异常状态', '状態異常無効'],
        'fx.statusNullSt': ['immune a {st}', 'immune to {st}', 'inmune a {st}', 'immunisé contre {st}', '免疫{st}', '{st}無効'],
        'fx.angelIdol': ['resiste a un colpo mortale', 'survives one lethal hit', 'resiste un golpe mortal', 'survit à un coup mortel', '可抵挡一次致命伤害', '致死ダメージを1回耐える'],
        'fx.revive': ['rianima gli alleati', 'revives its allies', 'revive a sus aliados', 'ranime ses alliés', '复活友军', '仲間を復活'],
        'fx.bbFill': ['riempie la sua barra BB', 'fills its BB gauge', 'llena su barra BB', 'remplit sa jauge BB', '充满自身BB槽', '自身のBBゲージを満タンにする'],
        'fx.bbFillFoe': ['riempie la barra BB di una tua unità', "fills one of your units' BB gauge", 'llena la barra BB de una de tus unidades', "remplit la jauge BB d'une de tes unités", '充满我方一名单位的BB槽', '味方1体のBBゲージを満タンにする'],
        'fx.odFill': ['barra OD +{n}%', 'OD gauge +{n}%', 'barra OD +{n}%', 'jauge OD +{n}%', 'OD槽 +{n}%', 'ODゲージ +{n}%'],
        'fx.selfKO': ['si sconfigge da solo', 'defeats itself', 'se derrota a sí mismo', 'se met KO lui-même', '自我毁灭', '自滅する'],
        'fx.noGems': ['niente gemme per continuare', "gems can't be used to continue", 'no se pueden usar gemas para continuar', 'impossible de continuer avec des gemmes', '无法用宝石复活', '魔法石でコンティニュー不可'],
        'fx.endsFight': ['la battaglia finisce dopo questa abilità', 'the fight ends after this skill', 'la batalla termina tras esta habilidad', 'le combat se termine après cette compétence', '使用后战斗结束', 'このスキルの後に戦闘終了'],
        'fx.again': ['la riusa il turno dopo', 'uses it again next turn', 'la repite el turno siguiente', 'la réutilise le tour suivant', '下回合再次使用', '次のターンも使用'],
        'fx.thenNext': ['il turno dopo usa {s}', 'next turn it uses {s}', 'el turno siguiente usa {s}', 'le tour suivant, utilise {s}', '下回合使用{s}', '次のターンに{s}を使用'],
        'fx.replaces': ['prende il posto di {s}', 'replaces {s}', 'sustituye a {s}', 'remplace {s}', '取代{s}', '{s}の代わりに使用'],
        'fx.attackN': ['consiglio: attacca con {n} unità, le altre in guardia', 'tip: attack with {n} units, guard with the rest', 'consejo: ataca con {n} unidades y protege al resto', 'conseil : attaque avec {n} unités, garde avec les autres', '建议：{n}名单位攻击，其余防御', 'ヒント：{n}体で攻撃し残りは防御'],
        'fx.guardTip': ['consiglio: usa Guardia', 'tip: guard', 'consejo: usa Guardia', 'conseil : utilise Garde', '建议：防御', 'ヒント：防御する'],
        'fx.mitigTip': ['consiglio: usa la riduzione danni', 'tip: use damage reduction', 'consejo: usa reducción de daño', 'conseil : utilise la réduction des dégâts', '建议：使用减伤', 'ヒント：ダメージ軽減を使おう'],
        'fx.ubbTurn': ['in questo turno puoi usare la UBB', 'UBB allowed this turn', 'en este turno puedes usar la UBB', 'UBB autorisée ce tour', '本回合可使用UBB', 'このターンはUBB使用可'],
        'fx.always': ['per tutta la battaglia', 'for the whole battle', 'durante toda la batalla', 'pendant tout le combat', '整场战斗', '戦闘中ずっと'],
        'story.tg.def_max': ["sull'unità con più DEF", 'targets the unit with the most DEF', 'contra la unidad con más DEF', "vise l'unité avec le plus de DEF", '目标：DEF最高的单位', 'DEF最大の相手'],
        'story.trig.odd': ['turni dispari', 'odd turns', 'turnos impares', 'tours impairs', '奇数回合', '奇数ターン'],
        'story.trig.even': ['turni pari', 'even turns', 'turnos pares', 'tours pairs', '偶数回合', '偶数ターン'],
        'story.trig.attacked': ['quando viene attaccato', 'when attacked', 'al ser atacado', 'quand il est attaqué', '受到攻击时', '攻撃されたとき'],
        'story.trig.ifStatus': ['se ha {st}', 'if it has {st}', 'si tiene {st}', "s'il a {st}", '处于{st}时', '{st}状態のとき'],
        'story.trig.lowDmg': ['se i danni sono pochi', 'if too little damage is dealt', 'si el daño es bajo', 'si les dégâts sont trop faibles', '伤害不足时', '与ダメージが少ないとき'],
        'story.trig.special': ['condizione speciale', 'special condition', 'condición especial', 'condition spéciale', '特殊条件', '特殊条件'],
        'story.trig.after': ['dopo {s}', 'after {s}', 'después de {s}', 'après {s}', '{s}之后', '{s}の後'],
        'story.trig.onUbb': ['quando usi una UBB', 'when you use a UBB', 'cuando usas una UBB', 'quand tu utilises une UBB', '我方使用UBB时', 'UBB使用時'],
        'story.trig.onDeath': ['quando cade una tua unità', 'when one of your units falls', 'cuando cae una de tus unidades', 'quand une de tes unités tombe', '我方单位倒下时', '味方が倒れたとき'],
        'story.trig.nth': ['{n}ª volta', 'time #{n}', '{n}.ª vez', '{n}e fois', '第{n}次', '{n}回目'],
        'story.trig.before': ['prima del turno {n}', 'before turn {n}', 'antes del turno {n}', 'avant le tour {n}', '第{n}回合前', '{n}ターン目より前'],
        'site.copyright': ['© 2026 JuriPatacchiola · Sito di fan non ufficiale', '© 2026 JuriPatacchiola · Unofficial fan site', '© 2026 JuriPatacchiola · Sitio de fans no oficial', '© 2026 JuriPatacchiola · Site de fans non officiel', '© 2026 JuriPatacchiola · 非官方粉丝网站', '© 2026 JuriPatacchiola · 非公式ファンサイト'],
        'story.elGood': ['Più efficaci contro di lui', 'Strong against it', 'Más eficaces contra él', 'Efficaces contre lui', '克制它的属性', '有利な属性'],
        'story.elBad': ['Più a rischio', 'Weak against it', 'Más en riesgo', 'Plus vulnérables', '被它克制的属性', '不利な属性'],
        'story.elMutual': ['fanno e subiscono più danni', 'deal and take more damage', 'hacen y reciben más daño', 'infligent et subissent plus de dégâts', '造成和承受的伤害都更高', '与ダメージも被ダメージも増える'],
        'story.addElRow': ['Elementi aggiunti agli attacchi', 'Elements added to attacks', 'Elementos añadidos a los ataques', 'Éléments ajoutés aux attaques', '攻击附加属性', '攻撃の付与属性'],
        'story.bbRow': ['Brave Burst', 'Brave Burst', 'Brave Burst', 'Brave Burst', 'Brave Burst', 'ブレイブバースト'],
        'story.notes': ['Note', 'Notes', 'Notas', 'Notes', '说明', 'メモ'],
        'story.tipsOwn': ['Consigli', 'Tips', 'Consejos', 'Conseils', '建议', 'ヒント'],
        'story.mission': ['La missione', 'The mission', 'La misión', 'La mission', '任务', 'クエスト'],
        'story.enemies': ['Nemici', 'Enemies', 'Enemigos', 'Ennemis', '敌人', '敵'],
        'story.rooms': ['Stanze', 'Rooms', 'Salas', 'Salles', '房间', 'ルーム'],
        'story.or': ['oppure', 'or', 'o', 'ou', '或', 'または'],
        'story.room': ['Stanza {n}', 'Room {n}', 'Sala {n}', 'Salle {n}', '第{n}房间', 'ルーム{n}'],
        'story.bring': ['Da portare', 'Bring', 'Para llevar', 'À emporter', '建议携带', '持ち物'],
        'story.team': ['Squadra consigliata', 'Suggested squad', 'Equipo recomendado', 'Équipe conseillée', '推荐队伍', 'おすすめパーティ'],
        'story.focus': ['Elimina prima', 'Defeat first', 'Derrota primero', 'À vaincre en premier', '优先击败', '先に倒す'],
        'story.captures': ['Catture', 'Captures', 'Capturas', 'Captures', '捕获', '捕獲'],
        'story.capAs': ['{n} (si cattura come {f})', '{n} (captured as {f})', '{n} (se captura como {f})', '{n} (capturé comme {f})', '{n}（以{f}形态捕获）', '{n}（{f}として捕獲）'],
        'story.noCap': ['Non si può catturare', "Can't be captured", 'No se puede capturar', 'Impossible à capturer', '无法捕获', '捕獲不可'],
        'story.equip': ['Sfere equipaggiate', 'Equipped spheres', 'Esferas equipadas', 'Sphères équipées', '装备的球体', '装備スフィア'],
        'story.guest': ['Unità amica fissa', 'Fixed friend unit', 'Unidad amiga fija', 'Unité amie imposée', '固定好友单位', '固定フレンド'],
        'story.allInf': ['Tutti i nemici possono infliggere', 'All enemies may inflict', 'Todos los enemigos pueden infligir', 'Tous les ennemis peuvent infliger', '所有敌人都可能施加', '全ての敵が付与'],
        'story.otherSkills': ['Altre abilità', 'Other skills', 'Otras habilidades', 'Autres compétences', '其他技能', 'その他のスキル'],
        'tip.cure': ['Porta cure per: {list}', 'Bring cures for: {list}', 'Lleva curas para: {list}', 'Emporte des soins contre : {list}', '携带解除道具：{list}', '{list}の回復アイテムを持っていこう'],
        'tip.anyAil': ['Infligge stati alterati di ogni tipo: porta cure per tutti o un leader che li blocca', 'It inflicts all kinds of ailments: bring cures for all of them or a leader that blocks them', 'Inflige todo tipo de estados: lleva curas para todos o un líder que los bloquee', "Il inflige toutes sortes d'altérations : emporte des soins pour toutes ou un chef qui les bloque", '会施加各种异常：携带全部解除道具或使用免疫异常的队长', 'あらゆる状態異常を付与：全回復アイテムか状態異常無効リーダーを'],
        'tip.guard': ['Colpi molto forti: tieni pronta la Guardia o la riduzione danni', 'Very strong hits: be ready to guard or reduce damage', 'Golpes muy fuertes: prepara la Guardia o la reducción de daño', 'Coups très puissants : prépare la Garde ou la réduction des dégâts', '伤害极高：准备防御或减伤', '非常に強力：防御かダメージ軽減を用意しよう'],
        'tip.wipe': ['Ti toglie i potenziamenti: riattivali subito dopo', 'It removes your buffs: reapply them right after', 'Quita tus mejoras: vuelve a aplicarlas justo después', 'Il retire tes bonus : réapplique-les juste après', '会清除你的增益：之后立即重新施加', '強化を解除してくる：すぐにかけ直そう'],
        'tip.bb': ['Ti svuota la barra BB: usa le BB prima che lo faccia', 'It drains your BB gauge: use your BBs before it does', 'Vacía tu barra BB: usa tus BB antes', 'Il vide ta jauge BB : utilise tes BB avant', '会清空BB槽：提前使用BB', 'BBゲージを減らしてくる：先にBBを使おう'],
        'tip.ls': ['Annulla le abilità leader: non contare solo sul leader', "It disables leader skills: don't rely only on your leader", 'Anula las habilidades de líder: no dependas solo de tu líder', 'Il annule les compétences de chef : ne compte pas que sur ton chef', '会使队长技能无效：不要只依赖队长', 'リーダースキルを無効化：リーダー頼みは危険'],
        'tip.heal': ['Si cura: servono molti danni in pochi turni', 'It heals itself: deal a lot of damage in few turns', 'Se cura: haz mucho daño en pocos turnos', 'Il se soigne : inflige beaucoup de dégâts en peu de tours', '会自我回复：需在短回合内造成大量伤害', '回復してくる：短いターンで大ダメージを'],
        'tip.idol': ['Resiste a un colpo mortale: preparati a colpirlo ancora', 'It survives a lethal hit: be ready to hit it again', 'Resiste un golpe mortal: prepárate para golpearlo otra vez', 'Il survit à un coup mortel : prépare-toi à frapper encore', '可抵挡一次致命伤害：准备再次攻击', '致死ダメージを耐える：もう一度攻撃しよう'],
        'tip.spam': ['Usa la BB più volte per turno: tieni alti gli HP della squadra', 'It uses its BB several times per turn: keep your HP high', 'Usa su BB varias veces por turno: mantén altos los HP', 'Il utilise sa BB plusieurs fois par tour : garde tes HP hauts', '一回合多次使用BB：保持队伍HP充足', '1ターンに何度もBB：HPを高く保とう'],
        'fx.spamBB': ['usa la BB più volte nello stesso turno', 'uses its BB several times per turn', 'usa su BB varias veces por turno', 'utilise sa BB plusieurs fois par tour', '一回合内多次使用BB', '1ターンに何度もBBを使う'],
        'fx.bbEvery': ['BB ogni {n} turni', 'BB every {n} turns', 'BB cada {n} turnos', 'BB tous les {n} tours', '每{n}回合使用BB', '{n}ターンごとにBB'],
        'story.trig.everyTurn': ['ogni turno', 'every turn', 'cada turno', 'à chaque tour', '每回合', '毎ターン'],
        'story.trig.turnEvery': ['al turno {n}, poi ogni {m} turni', 'turn {n}, then every {m} turns', 'turno {n} y luego cada {m} turnos', 'tour {n}, puis tous les {m} tours', '第{n}回合，之后每{m}回合', '{n}ターン目、以後{m}ターンごと'],
        'story.trig.next': ['il turno dopo', 'the next turn', 'el turno siguiente', 'le tour suivant', '下一回合', '次のターン'],
        'story.trig.firstHit': ['al primo colpo subito', 'when hit for the first time', 'al recibir el primer golpe', 'au premier coup reçu', '首次受到攻击时', '初めて攻撃を受けたとき'],
        'story.trig.phase': ['fase {n}', 'phase {n}', 'fase {n}', 'phase {n}', '第{n}阶段', 'フェーズ{n}'],
        'story.inflicts': ['Infligge', 'Inflicts', 'Inflige', 'Inflige', '可造成', '付与する状態異常'],
        'story.vulnerable': ['Può subire', 'Can be inflicted with', 'Puede sufrir', 'Peut subir', '可被施加', 'かかる状態異常'],
        'story.vulAll': ['tutti gli stati alterati', 'all status ailments', 'todos los estados alterados', 'toutes les altérations', '所有异常状态', 'すべての状態異常'],
        'story.vulNone': ['nessuno stato alterato', 'no status ailments', 'ningún estado alterado', 'aucune altération', '不受异常状态影响', '状態異常にかからない'],
        'story.noHp': ['HP non conosciuti: i dati di questo boss non sono mai stati registrati.', 'HP unknown: this boss was never recorded.', 'HP desconocidos: este boss nunca se registró.', "HP inconnus : ce boss n'a jamais été enregistré.", 'HP未知：此 Boss 的数据从未被记录。', 'HP不明：このボスのデータは記録されていません。'],
        'story.tg.hp_max': ["sull'unità con più HP", 'targets the unit with the most HP', 'contra la unidad con más HP', "vise l'unité avec le plus de HP", '目标：HP最高的单位', 'HP最大の相手'],
        'story.tg.hp_min': ["sull'unità con meno HP", 'targets the unit with the least HP', 'contra la unidad con menos HP', "vise l'unité avec le moins de HP", '目标：HP最低的单位', 'HP最小の相手'],
        'story.tg.weakness': ["sull'elemento debole", 'targets its elemental weakness', 'contra su debilidad elemental', 'vise sa faiblesse élémentaire', '目标：属性克制的单位', '弱点属性の相手'],
        'story.tg.bb_100pr': ['su chi ha la barra BB piena', 'targets a full BB gauge', 'contra quien tiene la barra BB llena', 'vise une jauge BB pleine', '目标：BB槽已满的单位', 'BBゲージ満タンの相手'],
        'story.tg.atk_max': ["sull'unità con più ATK", 'targets the unit with the most ATK', 'contra la unidad con más ATK', "vise l'unité avec le plus d'ATK", '目标：ATK最高的单位', 'ATK最大の相手'],
        'story.tg.atk_min': ["sull'unità con meno ATK", 'targets the unit with the least ATK', 'contra la unidad con menos ATK', "vise l'unité avec le moins d'ATK", '目标：ATK最低的单位', 'ATK最小の相手'],
        'story.tg.def_min': ["sull'unità con meno DEF", 'targets the unit with the least DEF', 'contra la unidad con menos DEF', "vise l'unité avec le moins de DEF", '目标：DEF最低的单位', 'DEF最小の相手'],
        'story.tg.hp_50pr_over': ['su chi ha più del 50% di HP', 'targets units above 50% HP', 'contra quien tiene más del 50% de HP', 'vise les unités au-dessus de 50% HP', '目标：HP高于50%的单位', 'HP50%以上の相手'],
        'story.tg.hp_50pr_under': ['su chi ha meno del 50% di HP', 'targets units below 50% HP', 'contra quien tiene menos del 50% de HP', 'vise les unités sous 50% HP', '目标：HP低于50%的单位', 'HP50%以下の相手'],
        'story.pas.inflict': ['Gli attacchi possono infliggere: {list}', 'Attacks may inflict: {list}', 'Los ataques pueden causar: {list}', 'Les attaques peuvent infliger : {list}', '攻击可能造成：{list}', '攻撃で付与：{list}'],
        'story.pas.reduce': ['{c}% di probabilità di ridurre il danno del {n}%', '{c}% chance to reduce damage by {n}%', '{c}% de probabilidad de reducir el daño un {n}%', '{c}% de chance de réduire les dégâts de {n}%', '{c}%几率减少{n}%伤害', '{c}%の確率で被ダメージ{n}%軽減'],
        'story.pas.lowHp': ['ATK +{n}% con HP sotto il {h}%', 'ATK +{n}% when HP is below {h}%', 'ATK +{n}% con HP por debajo del {h}%', 'ATK +{n}% quand HP sous {h}%', 'HP低于{h}%时 ATK+{n}%', 'HP{h}%以下でATK+{n}%'],
        'story.pas.ignoreDef': ['{n}% di probabilità di ignorare la DEF', '{n}% chance to ignore DEF', '{n}% de probabilidad de ignorar la DEF', "{n}% de chance d'ignorer la DEF", '{n}%几率无视防御', '{n}%の確率で防御無視'],
        'story.pas.turnHeal': ['recupera {a}–{b} HP a ogni turno', 'recovers {a}–{b} HP each turn', 'recupera {a}–{b} HP cada turno', 'récupère {a}–{b} HP chaque tour', '每回合回复{a}–{b} HP', '毎ターン HP {a}～{b} 回復'],
        'story.pas.drain': ['{c}% di probabilità di assorbire il {a}–{b}% del danno fatto', '{c}% chance to absorb {a}–{b}% of damage dealt', '{c}% de probabilidad de absorber el {a}–{b}% del daño', "{c}% de chance d'absorber {a}–{b}% des dégâts infligés", '{c}%几率吸收所造成伤害的{a}–{b}%', '{c}%の確率で与ダメージの{a}～{b}%吸収'],
        'story.pas.firstTurns': ['primi {t} turni: {what}', 'first {t} turns: {what}', 'primeros {t} turnos: {what}', 'premiers {t} tours : {what}', '前{t}回合：{what}', '最初の{t}ターン：{what}'],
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
            .site-copyright {
                flex-shrink: 0; width: 100%; margin: 28px 0 0; padding: 14px 16px 4px;
                border-top: 1px solid rgba(212, 175, 55, 0.25);
                color: #8a8a8a; font-size: 0.75rem; text-align: center; letter-spacing: 0.3px;
                grid-column: 1 / -1; align-self: end;
            }
            .home-content > .site-copyright { margin-top: auto; padding-top: 28px; border-top: none; }
            html.bf-embed .site-copyright { display: none; }
            .site-lang-wrap { display: flex; align-items: center; gap: 12px; }
            .site-lang-select {
                -webkit-appearance: none; -moz-appearance: none; appearance: none;
                background: #1a1a1a url('data:image/svg+xml;utf8,<svg fill="%23d4af37" height="20" viewBox="0 0 24 24" width="20" xmlns="http://www.w3.org/2000/svg"><path d="M7 10l5 5 5-5z"/></svg>') no-repeat right 8px center;
                color: #fff; border: 1px solid #d4af37; border-radius: 6px;
                padding: 7px 32px 7px 10px; font-size: 0.9rem; font-weight: bold;
                cursor: pointer; outline: none; color-scheme: dark; font-family: inherit;
            }
            .site-lang-select:hover, .site-lang-select:focus-visible { box-shadow: 0 0 10px rgba(212,175,55,0.4); }

            /* Tablet: menu (8 voci) e lingua restano sempre dentro l'header, anche con parole lunghe (va a capo) */
            @media (min-width: 601px) and (max-width: 1000px) {
                .site-lang-wrap { min-width: 0; gap: 10px; }
                .site-lang-wrap .main-nav { flex-wrap: wrap; justify-content: flex-end; row-gap: 6px; min-width: 0; }
                .site-lang-wrap .main-nav .nav-link { margin-left: 14px; font-size: 0.88rem; }
            }
            @media (min-width: 601px) and (max-width: 880px) {
                .site-lang-wrap .main-nav .nav-link { margin-left: 9px; font-size: 0.82rem; }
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
       COPYRIGHT in fondo a ogni pagina (dentro la parte che scorre, sempre
       come ultima cosa: anche se la pagina aggiunge altre schede dopo)
       --------------------------------------------------------------------- */
    function addCopyright() {
        if (document.documentElement.classList.contains('bf-embed')) return;
        const host = document.querySelector('main') || document.body;
        if (!host || host.querySelector(':scope > .site-copyright')) return;
        const foot = document.createElement('footer');
        foot.className = 'site-copyright notranslate';
        foot.setAttribute('data-i18n', 'site.copyright');
        foot.textContent = translate('site.copyright');
        host.appendChild(foot);
        new MutationObserver(() => {
            if (host.lastElementChild !== foot) host.appendChild(foot);
        }).observe(host, { childList: true });
    }

    /* ---------------------------------------------------------------------
       AVVIO
       --------------------------------------------------------------------- */
    function init() {
        injectStyles();
        injectHeaderSelector();
        syncSelectors();
        addCopyright();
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

/* ==========================================================================
   MUSICHE E SUONI: solo dentro alla partita (missioni della Storia e degli Eventi), da Gioca all'uscita.
   La Storia e gli Eventi caricano sound.js perché è il tocco su Gioca a sbloccare l'audio, ma le pagine restano mute;
   nelle altre pagine non si carica. Si può chiamare anche prima che sia arrivato: BFSoundQ.push(s => s.begin())
   ========================================================================== */
(function () {
    'use strict';
    const here = /\/(story|events)\//i.test(location.pathname) || (/\/team\//i.test(location.pathname) && /[?&](mission|event)=/.test(location.search));
    if (!here) return;
    window.BFSoundQ = window.BFSoundQ || [];
    const script = document.currentScript;
    if (!script || !script.src || window.BFSound) return;
    const s = document.createElement('script');
    s.src = new URL('sound.js', script.src).href;
    document.head.appendChild(s);
})();
