/* ==========================================================================
   Testi della sezione Eventi in 6 lingue: [it, en, es, fr, zh-CN, ja]
   Li usa Events/assets/events.js. {n}, {m}, {s}, {t}, {e} si riempiono da soli.
   ========================================================================== */
window.BFEV = (function () {
    'use strict';
    const L = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
    const lang = () => (window.SiteLang && window.SiteLang.get && window.SiteLang.get()) || 'it';
    const pick = a => (a ? a[Math.max(0, L.indexOf(lang()))] || a[1] || a[0] : '');

    /* ---------- pagina ---------- */
    const UI = {
        search: ['Cerca un evento, un boss o un premio', 'Search an event, a boss or a reward', 'Busca un evento, un jefe o un premio', 'Cherche un événement, un boss ou une récompense', '搜索活动、首领或奖励', 'イベント・ボス・報酬を検索'],
        all: ['Tutti', 'All', 'Todos', 'Tous', '全部', 'すべて'],
        category: ['Tipo di evento', 'Event type', 'Tipo de evento', "Type d'événement", '活动类型', 'イベントの種類'],
        server: ['Versione', 'Version', 'Versión', 'Version', '版本', 'バージョン'],
        srvAny: ['Tutte le versioni', 'All versions', 'Todas las versiones', 'Toutes les versions', '所有版本', 'すべてのバージョン'],
        gl: ['Globale', 'Global', 'Global', 'Mondiale', '国际服', 'グローバル'],
        eu: ['Europea', 'Europe', 'Europea', 'Européenne', '欧服', 'ヨーロッパ'],
        jp: ['Giapponese', 'Japan', 'Japonesa', 'Japonaise', '日服', '日本'],
        sort: ['Ordine', 'Order', 'Orden', 'Ordre', '排序', '並び順'],
        sGame: ['Ordine del gioco', 'Game order', 'Orden del juego', 'Ordre du jeu', '游戏顺序', 'ゲーム順'],
        sName: ['Ordina per nome', 'Sort by name', 'Ordenar por nombre', 'Trier par nom', '按名称排序', '名前順'],
        sDate: ['Dal più recente', 'Newest first', 'Más recientes primero', 'Du plus récent', '最新优先', '新しい順'],
        count: ['{n} eventi', '{n} events', '{n} eventos', '{n} événements', '{n}个活动', '{n}件のイベント'],
        count1: ['1 evento', '1 event', '1 evento', '1 événement', '1个活动', '1件のイベント'],
        reset: ['Togli i filtri', 'Clear filters', 'Quitar los filtros', 'Effacer les filtres', '清除筛选', 'フィルターを解除'],
        none: ['Nessun evento con questi filtri.', 'No event matches these filters.', 'Ningún evento con estos filtros.', 'Aucun événement avec ces filtres.', '没有符合条件的活动。', '条件に合うイベントはありません。'],
        more: ['Mostra altri', 'Show more', 'Mostrar más', 'Afficher plus', '显示更多', 'もっと見る'],
        back: ['Tutti gli eventi', 'All events', 'Todos los eventos', 'Tous les événements', '所有活动', 'イベント一覧'],
        prev: ['Evento prima', 'Previous event', 'Evento anterior', 'Événement précédent', '上一个活动', '前のイベント'],
        next: ['Evento dopo', 'Next event', 'Evento siguiente', 'Événement suivant', '下一个活动', '次のイベント'],
        missions: ['{n} missioni', '{n} missions', '{n} misiones', '{n} missions', '{n}个任务', '{n}件のクエスト'],
        mission1: ['1 missione', '1 mission', '1 misión', '1 mission', '1个任务', '1件のクエスト'],
        waves: ['{n} scontri', '{n} battles', '{n} combates', '{n} combats', '{n}场战斗', '{n}回のバトル'],
        wave1: ['1 scontro', '1 battle', '1 combate', '1 combat', '1场战斗', '1回のバトル'],
        scenes: ['{n} dialoghi', '{n} story scenes', '{n} diálogos', '{n} dialogues', '{n}段剧情', '{n}件の会話'],
        scene1: ['1 dialogo', '1 story scene', '1 diálogo', '1 dialogue', '1段剧情', '1件の会話'],
        when: ['Quando', 'When', 'Cuándo', 'Quand', '时间', '期間'],
        days: ['Giorno', 'Day', 'Día', 'Jour', '星期', '曜日'],
        few: ['Di questo evento si conosce solo il nome: gli altri dati non sono stati conservati.', 'Only the name of this event is known: the other data was not preserved.', 'De este evento solo se conoce el nombre: los demás datos no se conservaron.', "On ne connaît que le nom de cet événement : les autres données n'ont pas été conservées.", '此活动仅存名称，其他数据未能保存。', 'このイベントは名前だけが分かっており、ほかのデータは残っていません。'],
        rules: ['Regole', 'Rules', 'Reglas', 'Règles', '规则', 'ルール'],
        rewards1: ['Premi', 'Rewards', 'Premios', 'Récompenses', '奖励', '報酬'],
        assist: ['Aiuti che puoi scegliere', 'Assists you can choose', 'Ayudas que puedes elegir', 'Aides au choix', '可选支援', '選べる支援'],
        items: ['Oggetti', 'Items', 'Objetos', 'Objets', '物品', 'アイテム'],
        units: ['Unità', 'Units', 'Unidades', 'Unités', '单位', 'ユニット'],
        everyDay: ['Ogni giorno', 'Every day', 'Todos los días', 'Tous les jours', '每天', '毎日'],
        otherDaily: ['Altri', 'Others', 'Otros', 'Autres', '其他', 'その他'],
        needs: ['Serve: {s}', 'You need: {s}', 'Necesitas: {s}', 'Il faut : {s}', '需要：{s}', '必要：{s}'],
        oth: ['+ altri effetti', '+ other effects', '+ otros efectos', "+ d'autres effets", '+ 其他效果', '+ その他の効果'],
        openErr: ['Non riesco ad aprire questo evento. Riprova tra poco.', "This event can't be opened right now. Try again soon.", 'No se puede abrir este evento. Inténtalo más tarde.', "Impossible d'ouvrir cet événement. Réessaie plus tard.", '暂时无法打开此活动，请稍后再试。', 'このイベントを開けません。しばらくしてからお試しください。'],
        showAll: ['Mostra tutti ({n})', 'Show all ({n})', 'Mostrar todos ({n})', 'Tout afficher ({n})', '显示全部（{n}）', 'すべて表示（{n}）'],
        option: ['possibilità {n}', 'option {n}', 'opción {n}', 'option {n}', '可能{n}', 'パターン{n}'],
        w_wave: ['Ondata {n}', 'Wave {n}', 'Oleada {n}', 'Vague {n}', '第{n}波', 'ウェーブ{n}'],
        w_floor: ['Piano {n}', 'Floor {n}', 'Piso {n}', 'Étage {n}', '第{n}层', '{n}階'],
        w_stage: ['Livello {n}', 'Stage {n}', 'Nivel {n}', 'Niveau {n}', '第{n}关', 'ステージ{n}'],
        w_battle: ['Battaglia {n}', 'Battle {n}', 'Batalla {n}', 'Combat {n}', '战斗{n}', 'バトル{n}'],
        w_room: ['Stanza {n}', 'Room {n}', 'Sala {n}', 'Salle {n}', '房间{n}', '部屋{n}']
    };
    const CAT = {
        collab: ['Collaborazioni', 'Collaborations', 'Colaboraciones', 'Collaborations', '联动', 'コラボ'],
        vortex: ['Eventi normali', 'Regular events', 'Eventos normales', 'Événements normaux', '常规活动', '通常イベント'],
        season: ['Stagionali', 'Seasonal', 'De temporada', 'Saisonniers', '季节活动', '季節イベント'],
        daily: ['Giornalieri', 'Daily', 'Diarios', 'Quotidiens', '每日活动', 'デイリー'],
        gaia: ['Grand Gaia', 'Grand Gaia', 'Grand Gaia', 'Grand Gaia', '大盖亚', 'グランガイア'],
        grand: ['Gran Missioni', 'Grand Quests', 'Grandes Misiones', 'Grandes Quêtes', '宏伟任务', 'グランドクエスト'],
        europe: ['Eventi europei', 'European events', 'Eventos europeos', 'Événements européens', '欧服活动', 'ヨーロッパ限定'],
        hunter: ['Frontier Hunter', 'Frontier Hunter', 'Frontier Hunter', 'Frontier Hunter', '边境猎人', 'フロンティアハンター'],
        frontier: ['Gate, Rift e Spire', 'Gate, Rift and Spire', 'Gate, Rift y Spire', 'Gate, Rift et Spire', '边境之门·裂隙·尖塔', 'ゲート・リフト・スパイア'],
        raid: ['Raid', 'Raids', 'Raid', 'Raids', '讨伐战', 'レイド'],
        trial: ['Prove', 'Trials', 'Pruebas', 'Épreuves', '试炼', 'トライアル'],
        arena: ['Arena', 'Arena', 'Arena', 'Arène', '竞技场', 'アリーナ'],
        bazaar: ['Bazar', 'Bazaar', 'Bazar', 'Bazar', '集市', 'バザー'],
        gifts: ['Regali', 'Gifts', 'Regalos', 'Cadeaux', '礼物', 'プレゼント']
    };
    /* ---------- regole di una missione ---------- */
    const RUL = {
        rew: ['Primo completamento', 'First clear', 'Primera victoria', 'Première victoire', '首次通关', '初回クリア'],
        tok: ['Con {b} unità bonus: {n} {s}', 'With {b} bonus units: {n} {s}', 'Con {b} unidades con bono: {n} {s}', 'Avec {b} unités bonus : {n} {s}', '{b}个加成单位：{n} {s}', 'ボーナスユニット{b}体：{n} {s}'],
        tokE: ['Gettoni per energia (con {b} unità bonus): {n}', 'Tokens per energy (with {b} bonus units): {n}', 'Fichas por energía (con {b} unidades con bono): {n}', 'Jetons par énergie (avec {b} unités bonus) : {n}', '每点体力的代币（{b}个加成单位）：{n}', 'エネルギーあたりのトークン（ボーナス{b}体）：{n}'],
        costX: ['Costo: {n}× quello della tua squadra', "Cost: {n}× your squad's", 'Coste: {n}× el de tu equipo', 'Coût : {n}× celui de ton équipe', '费用上限：队伍的{n}倍', 'コスト：通常の{n}倍'],
        cost: ['Costo massimo: {n}', 'Maximum cost: {n}', 'Coste máximo: {n}', 'Coût maximum : {n}', '费用上限：{n}', 'コスト上限：{n}'],
        teams: ['Squadre: {n}', 'Squads: {n}', 'Equipos: {n}', 'Équipes : {n}', '队伍：{n}', 'パーティ：{n}'],
        members: ['Unità in squadra: {n}', 'Units in the squad: {n}', 'Unidades en el equipo: {n}', "Unités dans l'équipe : {n}", '队伍单位：{n}', 'メンバー：{n}体'],
        squad: ['Squadra {n}', 'Squad {n}', 'Equipo {n}', 'Équipe {n}', '队伍{n}', 'パーティ{n}'],
        summoner: ["squadra con l'Evocatore", 'squad with the Summoner', 'equipo con el Invocador', "équipe avec l'Invocateur", '含召唤师的队伍', '召喚師パーティ'],
        fixed: ['Squadra già decisa', 'Fixed squad', 'Equipo fijo', 'Équipe imposée', '固定队伍', '固定パーティ'],
        friend: ['Amico già deciso', 'Fixed friend', 'Amigo fijo', 'Ami imposé', '固定好友', '固定フレンド'],
        guest: ['Ospiti', 'Guests', 'Invitados', 'Invités', '客串', 'ゲスト'],
        reset: ['I progressi si azzerano ogni giorno', 'Progress resets every day', 'El progreso se reinicia cada día', 'La progression est remise à zéro chaque jour', '进度每日重置', '進行状況は毎日リセット'],
        onceDay: ['Una volta al giorno', 'Once a day', 'Una vez al día', 'Une fois par jour', '每日一次', '1日1回'],
        once: ['Una volta sola', 'Only once', 'Solo una vez', 'Une seule fois', '仅限一次', '1回のみ'],
        first: ['I nemici attaccano per primi', 'Enemies move first', 'Los enemigos atacan primero', 'Les ennemis attaquent en premier', '敌人先手', '敵が先制'],
        ehp: ['Vita di {s}: {n}', '{s} HP: {n}', 'Vida de {s}: {n}', 'PV de {s} : {n}', '{s}的HP：{n}', '{s}のHP：{n}'],
        noGems: ['Non si continua con le gemme', 'No gem continues', 'Sin continuar con gemas', 'Pas de continuation avec des gemmes', '不能用宝石复活', 'ジェムでのコンティニュー不可'],
        noItems: ['Oggetti vietati', 'No items', 'Sin objetos', "Pas d'objets", '禁用道具', 'アイテム使用不可'],
        noFriend: ['Senza amico', 'No friend unit', 'Sin amigo', 'Sans ami', '无好友', 'フレンドなし'],
        noRefill: ['Gli oggetti non si ricaricano', 'Items are not refilled', 'Los objetos no se reponen', 'Les objets ne sont pas rechargés', '道具不会补充', 'アイテムは補充されない'],
        itemSet: ['{n} set di oggetti', '{n} item set', '{n} set de objetos', "{n} set d'objets", '{n}套道具', 'アイテムセット{n}つ'],
        uniq: ["La stessa unità non può stare in due squadre", "The same unit can't be in two squads", 'La misma unidad no puede estar en dos equipos', 'La même unité ne peut pas être dans deux équipes', '同一单位不能在两支队伍中', '同じユニットは複数パーティに入れない'],
        level: ['Livello giocatore: {n}', 'Player level: {n}', 'Nivel de jugador: {n}', 'Niveau du joueur : {n}', '玩家等级：{n}', 'プレイヤーレベル：{n}'],
        energy: ['Energia: {n}', 'Energy: {n}', 'Energía: {n}', 'Énergie : {n}', '体力：{n}', 'エネルギー：{n}'],
        bcRes: ['Pochi cristalli BB dai nemici', 'Few battle crystals from enemies', 'Pocos cristales BB de los enemigos', 'Peu de cristaux BB des ennemis', '敌人掉落BC很少', 'BCドロップが少ない'],
        failTurns: ['Perdi dopo {n} turni', 'You lose after {n} turns', 'Pierdes después de {n} turnos', 'Défaite après {n} tours', '{n}回合后失败', '{n}ターンで敗北'],
        survive: ['Resisti {n} turni', 'Survive {n} turns', 'Resiste {n} turnos', 'Survis {n} tours', '坚持{n}回合', '{n}ターン耐える'],
        onlyEl: ['Solo unità {e}', 'Only {e} units', 'Solo unidades {e}', 'Unités {e} seulement', '仅限{e}单位', '{e}ユニットのみ']
    };
    /* ---------- effetti nuovi delle abilità ---------- */
    const ACT = {
        up: ['Aumenta: {s}', 'Raises: {s}', 'Aumenta: {s}', 'Augmente : {s}', '提升：{s}', 'アップ：{s}'],
        down: ['Riduce: {s}', 'Lowers: {s}', 'Reduce: {s}', 'Réduit : {s}', '降低：{s}', 'ダウン：{s}'],
        fill: ['Ricarica: {s}', 'Fills: {s}', 'Recarga: {s}', 'Recharge : {s}', '恢复：{s}', '回復：{s}'],
        drain: ['Svuota: {s}', 'Drains: {s}', 'Vacía: {s}', 'Vide : {s}', '吸取：{s}', '減少：{s}'],
        purge: ['Toglie: {s}', 'Removes: {s}', 'Quita: {s}', 'Retire : {s}', '解除：{s}', '解除：{s}'],
        negate: ['Annulla: {s}', 'Negates: {s}', 'Anula: {s}', 'Annule : {s}', '无效化：{s}', '無効：{s}'],
        inflict: ['Infligge: {s}', 'Inflicts: {s}', 'Inflige: {s}', 'Inflige : {s}', '施加：{s}', '付与：{s}']
    };
    const OBJ = {
        atk: ['ATK', 'ATK', 'ATK', 'ATK', '攻击', '攻撃'], def: ['DEF', 'DEF', 'DEF', 'DEF', '防御', '防御'], rec: ['REC', 'REC', 'REC', 'REC', '回复', '回復力'], hp: ['HP', 'HP', 'HP', 'HP', 'HP', 'HP'],
        mitig: ['riduzione dei danni', 'damage reduction', 'reducción de daño', 'réduction des dégâts', '减伤', 'ダメージ軽減'],
        elMitig: ['riduzione dei danni elementali', 'elemental damage reduction', 'reducción de daño elemental', 'réduction des dégâts élémentaires', '属性减伤', '属性ダメージ軽減'],
        ail: ['stati alterati', 'status ailments', 'estados alterados', "altérations d'état", '异常状态', '状態異常'],
        buffs: ['potenziamenti', 'buffs', 'mejoras', 'bonus', '增益', '強化効果'],
        bbg: ['barra BB', 'BB gauge', 'barra BB', 'jauge BB', 'BB槽', 'BBゲージ'],
        sparkDmg: ['danni da Scintilla', 'Spark damage', 'daño de Chispa', "dégâts d'Étincelle", '火花伤害', 'スパークダメージ'],
        actHeal: ['cure attive', 'active healing', 'curación activa', 'soins actifs', '主动治疗', '能動回復'],
        pasHeal: ['cure passive', 'passive healing', 'curación pasiva', 'soins passifs', '被动治疗', '自動回復'],
        evasion: ['schivata', 'evasion', 'evasión', 'esquive', '闪避', '回避'],
        hcEff: ['efficacia dei cristalli cura', 'HC efficacy', 'eficacia de los cristales de cura', 'efficacité des cristaux de soin', 'HC效果', 'HC効果'],
        maxHp: ['HP massimi', 'max HP', 'HP máximos', 'HP max', '最大HP', '最大HP'],
        turnSkip: ['salta il turno', 'turn skip', 'salto de turno', 'tour passé', '跳过回合', '行動不能'],
        redmark: ['marchio rosso', 'red mark', 'marca roja', 'marque rouge', '红色标记', '赤い印'],
        idol: ['idolo (sopravvive al KO)', 'Angel Idol (survives a KO)', 'ídolo (sobrevive al KO)', 'idole (survit au KO)', '天使神像（免死）', '天使の像（KO耐性）'],
        doom: ['condanna', 'doom', 'condena', 'condamnation', '死亡宣告', '死の宣告'],
        dot: ['danni a ogni turno', 'damage over time', 'daño por turno', 'dégâts par tour', '持续伤害', '継続ダメージ'],
        ls: ['abilità Leader', 'Leader Skill', 'habilidad de Líder', 'compétence de Leader', '队长技能', 'リーダースキル'],
        es: ['Extra Skill', 'Extra Skill', 'Extra Skill', 'Extra Skill', '额外技能', 'エクストラスキル'],
        sphere: ['effetti delle sfere', 'sphere effects', 'efectos de las esferas', 'effets des sphères', '宝珠效果', 'スフィア効果'],
        shield: ['protezione', 'shield', 'protección', 'protection', '护盾', 'シールド'],
        barrier: ['scudo', 'barrier', 'barrera', 'barrière', '屏障', 'バリア'],
        ewdDmg: ['danni da vantaggio elementale', 'elemental weakness damage', 'daño por ventaja elemental', "dégâts d'avantage élémentaire", '属性克制伤害', '弱点属性ダメージ'],
        drainDmg: ['danni assorbiti come HP', 'damage absorbed as HP', 'daño absorbido como HP', 'dégâts absorbés en HP', '伤害吸血', 'HP吸収'],
        critDmg: ['danni critici', 'critical damage', 'daño crítico', 'dégâts critiques', '暴击伤害', 'クリティカルダメージ'],
        crit: ['colpi critici', 'critical rate', 'golpes críticos', 'taux critique', '暴击率', 'クリティカル率'],
        od: ['barra Overdrive', 'OD gauge', 'barra Overdrive', 'jauge Overdrive', 'OD槽', 'ODゲージ'],
        odRate: ['velocità della barra Overdrive', 'OD fill rate', 'velocidad de la barra Overdrive', 'vitesse de la jauge Overdrive', 'OD累积速度', 'OD増加量'],
        stealth: ['furtività', 'stealth', 'sigilo', 'furtivité', '隐身', 'ステルス'],
        bcDrop: ['cristalli BB lasciati', 'BC drop rate', 'cristales BB soltados', 'cristaux BB lâchés', 'BC掉落率', 'BCドロップ率'],
        bcEff: ['efficacia dei cristalli BB', 'BC efficacy', 'eficacia de los cristales BB', 'efficacité des cristaux BB', 'BC效果', 'BC効果'],
        koRes: ['resistenza al KO', 'KO resistance', 'resistencia al KO', 'résistance au KO', '免死抵抗', 'KO耐性'],
        defIg: ['ignora la DEF', 'ignores DEF', 'ignora la DEF', 'ignore la DEF', '无视防御', '防御無視'],
        healHit: ['cura quando subisce danni', 'heals when hit', 'cura al recibir daño', 'soin en subissant des dégâts', '受击回血', '被ダメージ時回復'],
        bbAtk: ['ATK BB', 'BB ATK', 'ATK BB', 'ATK BB', 'BB攻击', 'BB攻撃'],
        hits: ['numero di colpi', 'hit count', 'número de golpes', 'nombre de coups', '连击数', 'ヒット数'],
        stRes: ['resistenza ai colpi singoli', 'single-target resistance', 'resistencia a golpes individuales', 'résistance aux coups ciblés', '单体抗性', '単体耐性'],
        aoeRes: ['resistenza ai colpi ad area', 'area resistance', 'resistencia a golpes en área', 'résistance aux coups de zone', '群体抗性', '全体耐性'],
        dotRes: ['resistenza ai danni a turno', 'damage-over-time resistance', 'resistencia al daño por turno', 'résistance aux dégâts par tour', '持续伤害抗性', '継続ダメージ耐性'],
        bbRes: ['resistenza a {l}', '{l} resistance', 'resistencia a {l}', 'résistance au {l}', '{l}抗性', '{l}耐性'],
        maxHpRes: ['resistenza alla riduzione degli HP massimi', 'max HP reduction resistance', 'resistencia a la reducción de HP máximos', 'résistance à la baisse des HP max', '最大HP降低抗性', '最大HP減少耐性'],
        normRes: ['resistenza agli attacchi normali', 'normal attack resistance', 'resistencia a ataques normales', 'résistance aux attaques normales', '普攻抗性', '通常攻撃耐性'],
        ewdRes: ['resistenza al vantaggio elementale', 'elemental weakness resistance', 'resistencia a la ventaja elemental', "résistance à l'avantage élémentaire", '属性克制抗性', '弱点属性耐性'],
        sparkRes: ['resistenza alle Scintille', 'Spark resistance', 'resistencia a las Chispas', 'résistance aux Étincelles', '火花抗性', 'スパーク耐性'],
        critRes: ['resistenza ai critici', 'critical resistance', 'resistencia a los críticos', 'résistance aux critiques', '暴击抗性', 'クリティカル耐性'],
        atkAil: ['ATK contro chi ha stati alterati', 'ATK against afflicted targets', 'ATK contra objetivos con estados alterados', 'ATK contre les cibles altérées', '对异常状态目标的攻击', '状態異常の相手への攻撃'],
        atkGuard: ['ATK in guardia', 'ATK while guarding', 'ATK en guardia', 'ATK en garde', '防御时攻击', '防御時の攻撃'],
        sparkVul: ['vulnerabilità alle Scintille', 'Spark vulnerability', 'vulnerabilidad a las Chispas', 'vulnérabilité aux Étincelles', '火花易伤', 'スパーク弱体'],
        critVul: ['vulnerabilità ai critici', 'critical vulnerability', 'vulnerabilidad a los críticos', 'vulnérabilité aux critiques', '暴击易伤', 'クリティカル弱体'],
        ewdVul: ['vulnerabilità elementale', 'elemental vulnerability', 'vulnerabilidad elemental', 'vulnérabilité élémentaire', '属性易伤', '属性弱体'],
        vul: ['vulnerabilità ai danni', 'damage vulnerability', 'vulnerabilidad al daño', 'vulnérabilité aux dégâts', '易伤', 'ダメージ弱体'],
        amnesia: ['amnesia (niente BB)', 'amnesia (no BB)', 'amnesia (sin BB)', 'amnésie (pas de BB)', '失忆（无法用BB）', '記憶喪失（BB不可）'],
        ennui: ['noia (BB bloccato per caso)', 'ennui (BB may fail)', 'hastío (BB puede fallar)', 'ennui (BB peut échouer)', '倦怠（BB可能失败）', '倦怠（BB失敗）'],
        atkDown: ['riduzione ATK', 'ATK reduction', 'reducción de ATK', "réduction d'ATK", '攻击降低', '攻撃ダウン'],
        defDown: ['riduzione DEF', 'DEF reduction', 'reducción de DEF', 'réduction de DEF', '防御降低', '防御ダウン'],
        recDown: ['riduzione REC', 'REC reduction', 'reducción de REC', 'réduction de REC', '回复降低', '回復力ダウン'],
        taunt: ['provocazione', 'taunt', 'provocación', 'provocation', '嘲讽', '挑発'],
        bb: ['BB', 'BB', 'BB', 'BB', 'BB', 'BB'], sbb: ['SBB', 'SBB', 'SBB', 'SBB', 'SBB', 'SBB'], ubb: ['UBB', 'UBB', 'UBB', 'UBB', 'UBB', 'UBB'],
        reflAil: ['riflette gli stati alterati', 'reflects status ailments', 'refleja los estados alterados', "renvoie les altérations d'état", '反弹异常状态', '状態異常反射'],
        ailAtk: ['{l} agli attacchi', '{l} on attacks', '{l} en los ataques', '{l} aux attaques', '攻击附加{l}', '攻撃に{l}付与'],
        params: ['tutti i parametri', 'all parameters', 'todos los parámetros', 'tous les paramètres', '全能力', '全パラメータ'],
        extraAct: ['azione in più', 'extra action', 'acción extra', 'action supplémentaire', '额外行动', '追加行動'],
        dmgAil: ['danni a chi ha stati alterati', 'damage to afflicted targets', 'daño a objetivos con estados alterados', 'dégâts aux cibles altérées', '对异常状态目标的伤害', '状態異常の相手へのダメージ']
    };
    const FX = {
        pierce: ['Supera la riduzione dei danni', 'Pierces damage reduction', 'Atraviesa la reducción de daño', 'Perce la réduction des dégâts', '穿透减伤', 'ダメージ軽減貫通'],
        pierceN: ['Supera il {n}% della riduzione dei danni', 'Pierces {n}% of damage reduction', 'Atraviesa el {n}% de la reducción de daño', 'Perce {n}% de la réduction des dégâts', '穿透{n}%减伤', 'ダメージ軽減を{n}%貫通'],
        spark: ['Fa Scintille da solo', 'Sparks by itself', 'Hace Chispas solo', 'Fait des Étincelles seul', '自身产生火花', '単独でスパーク'],
        summon: ['Chiama altri nemici', 'Summons other enemies', 'Llama a otros enemigos', "Appelle d'autres ennemis", '召唤其他敌人', '仲間を呼ぶ'],
        summonS: ['Chiama: {s}', 'Summons: {s}', 'Llama a: {s}', 'Appelle : {s}', '召唤：{s}', '召喚：{s}'],
        koAll: ['KO di tutta la squadra', 'KOs the whole squad', 'KO de todo el equipo', "KO de toute l'équipe", '全队KO', '全員KO'],
        koAlly: ['Mette KO un alleato', 'KOs an ally', 'Deja KO a un aliado', 'Met un allié KO', '击倒一名同伴', '味方をKO'],
        koOf: ['Mette KO: {s}', 'KOs: {s}', 'Deja KO a: {s}', 'Met KO : {s}', '击倒：{s}', 'KO：{s}'],
        leave: ['Se ne va dalla battaglia', 'Leaves the battle', 'Se va de la batalla', 'Quitte le combat', '离开战斗', '戦闘から離脱'],
        selfDmg: ['Si fa danni da solo', 'Damages itself', 'Se hace daño a sí mismo', 'Se blesse lui-même', '自损', '自分にダメージ'],
        useBB: ['Cosa fare: usa {n} {s}', 'What to do: use {n} {s}', 'Qué hacer: usa {n} {s}', 'À faire : utilise {n} {s}', '应对：使用{n}个{s}', '対策：{s}を{n}回使う'],
        bbToWin: ['Per vincere: usa il {s} su questo nemico', 'To win: use {s} on this enemy', 'Para ganar: usa el {s} en este enemigo', 'Pour gagner : utilise le {s} sur cet ennemi', '取胜：对该敌人使用{s}', '勝利条件：この敵に{s}'],
        guardN: ['Cosa fare: {n} unità in guardia', 'What to do: guard with {n} units', 'Qué hacer: {n} unidades en guardia', 'À faire : {n} unités en garde', '应对：{n}个单位防御', '対策：{n}体で防御'],
        guardRest: ['Le altre in guardia', 'Guard with the others', 'Las demás en guardia', 'Les autres en garde', '其余单位防御', '残りは防御'],
        normalRest: ['Le altre con attacchi normali', 'The others use normal attacks', 'Las demás con ataques normales', 'Les autres en attaque normale', '其余单位普攻', '残りは通常攻撃']
    };
    /* ---------- quando usa un'abilità ---------- */
    const TRIG = {
        turns: ['Turni {n}–{m}', 'Turns {n}–{m}', 'Turnos {n}–{m}', 'Tours {n}–{m}', '第{n}–{m}回合', '{n}～{m}ターン目'],
        turnList: ['Turni {s}', 'Turns {s}', 'Turnos {s}', 'Tours {s}', '第{s}回合', '{s}ターン目'],
        random: ['A caso', 'At random', 'Al azar', 'Au hasard', '随机', 'ランダム'],
        often: ['Spesso', 'Often', 'A menudo', 'Souvent', '经常', '頻繁'],
        total: ['Dopo {n} {s} usati', 'After {n} {s} used', 'Tras usar {n} {s}', 'Après {n} {s} utilisés', '使用{n}次{s}后', '{s}を{n}回使用後'],
        onUse: ['Quando usi un {s}', 'When you use a {s}', 'Cuando usas un {s}', 'Quand tu utilises un {s}', '使用{s}时', '{s}使用時'],
        ifRevived: ["Se rianimi un'unità", 'If you revive a unit', 'Si revives una unidad', 'Si tu réanimes une unité', '复活单位时', 'ユニット復活時'],
        notMono: ['Se la squadra non è tutta {e}', 'If the squad is not all {e}', 'Si el equipo no es todo {e}', "Si l'équipe n'est pas entièrement {e}", '队伍并非全{e}时', '全員{e}でない時'],
        alone: ['Quando resta solo', 'When it is alone', 'Cuando se queda solo', 'Quand il est seul', '仅剩自身时', '単独になった時'],
        afterKO: ['Quando {s} è KO', 'When {s} is KO', 'Cuando {s} está KO', 'Quand {s} est KO', '{s}被击倒时', '{s}がKOされた時'],
        otherKO: ['Quando un altro nemico è KO', 'When another enemy is KO', 'Cuando otro enemigo está KO', 'Quand un autre ennemi est KO', '其他敌人被击倒时', '他の敵がKOされた時'],
        dying: ['Quando sta per essere sconfitto', 'When it is about to fall', 'Cuando va a ser derrotado', "Quand il va être vaincu", '濒死时', '倒される時'],
        endTurn: ['A fine turno', "At the turn's end", 'Al final del turno', 'En fin de tour', '回合结束时', 'ターン終了時'],
        later: ['{n} turni dopo', '{n} turns later', '{n} turnos después', '{n} tours après', '{n}回合后', '{n}ターン後'],
        waves: ['Con {n} ondate rimaste', 'With {n} waves left', 'Con {n} oleadas restantes', 'Avec {n} vagues restantes', '剩余{n}波时', '残り{n}ウェーブ']
    };
    /* ---------- titoli e intestazioni delle tabelle ----------
       Chiave: il titolo inglese o italiano dei dati, senza maiuscole; # = un numero. */
    const REW = ['Premi', 'Rewards', 'Premios', 'Récompenses', '奖励', '報酬'], ENC = ['Nemici', 'Enemies', 'Enemigos', 'Ennemis', '敌人', '敵'];
    const QTY = ['Quantità', 'Quantity', 'Cantidad', 'Quantité', '数量', '数量'], NAME = ['Nome', 'Name', 'Nombre', 'Nom', '名称', '名前'], PTS = ['Punti', 'Points', 'Puntos', 'Points', '积分', 'ポイント'];
    const COST = ['Costo in gettoni', 'Token cost', 'Coste en fichas', 'Coût en jetons', '代币费用', '必要トークン'], RANK = ['Posto in classifica', 'Rank', 'Puesto', 'Rang', '排名', '順位'];
    const TT = {
        'rewards': REW, 'ricompense': REW, 'premi evento': REW, 'reward': REW, 'regali': REW, 'encounters': ENC, 'enemies': ENC, 'incontri': ENC, 'nemici': ENC,
        'harvest drops': ['Materiali che si raccolgono', 'Materials you can gather', 'Materiales que se recogen', 'Matériaux à récolter', '可采集素材', '採取できる素材'],
        'raid boss': ['Boss del Raid', 'Raid boss', 'Jefe de Raid', 'Boss de Raid', '讨伐首领', 'レイドボス'],
        'uncharted frontier - entrance #': ['Entrata', 'Entrance', 'Entrada', 'Entrée', '入口', '入口'], 'uncharted frontier entrance #': ['Entrata', 'Entrance', 'Entrada', 'Entrée', '入口', '入口'], 'entrata': ['Entrata', 'Entrance', 'Entrada', 'Entrée', '入口', '入口'],
        'uncharted frontier - middle #': ['Metà', 'Middle', 'Mitad', 'Milieu', '中段', '中間'], 'uncharted frontier middle #': ['Metà', 'Middle', 'Mitad', 'Milieu', '中段', '中間'], 'metà': ['Metà', 'Middle', 'Mitad', 'Milieu', '中段', '中間'],
        'uncharted frontier - end #': ['Fine', 'End', 'Final', 'Fin', '末段', '終点'], 'uncharted frontier end #': ['Fine', 'End', 'Final', 'Fin', '末段', '終点'], 'fine': ['Fine', 'End', 'Final', 'Fin', '末段', '終点'],
        'uncharted frontier - terminus #': ['Capolinea', 'Terminus', 'Término', 'Terminus', '终点', '終着点'], 'frontiera inesplorata - capolinea #': ['Capolinea', 'Terminus', 'Término', 'Terminus', '终点', '終着点'], 'capolinea': ['Capolinea', 'Terminus', 'Término', 'Terminus', '终点', '終着点'],
        'sfide': ['Sfide', 'Challenges', 'Desafíos', 'Défis', '挑战', 'チャレンジ'], 'schedule': ['Calendario', 'Schedule', 'Calendario', 'Calendrier', '日程', 'スケジュール'],
        'units': ['Unità', 'Units', 'Unidades', 'Unités', '单位', 'ユニット'], 'other': ['Altro', 'Other', 'Otros', 'Autres', '其他', 'その他'], 'altro': ['Altro', 'Other', 'Otros', 'Autres', '其他', 'その他'], 'spheres': ['Sfere', 'Spheres', 'Esferas', 'Sphères', '宝珠', 'スフィア'], 'sfere': ['Sfere', 'Spheres', 'Esferas', 'Sphères', '宝珠', 'スフィア'],
        'daily ranking rewards': ['Premi della classifica del giorno', 'Daily ranking rewards', 'Premios de la clasificación diaria', 'Récompenses du classement quotidien', '每日排名奖励', 'デイリーランキング報酬'],
        'overall ranking rewards': ['Premi della classifica finale', 'Overall ranking rewards', 'Premios de la clasificación final', 'Récompenses du classement final', '总排名奖励', '総合ランキング報酬'],
        'rank rewards': ['Premi della classifica', 'Rank rewards', 'Premios de la clasificación', 'Récompenses du classement', '排名奖励', 'ランキング報酬'], 'rank title rewards': ['Premi del titolo', 'Rank title rewards', 'Premios del título', 'Récompenses du titre', '称号奖励', '称号報酬'],
        'round #': ['Round {n}', 'Round {n}', 'Ronda {n}', 'Round {n}', '第{n}回合', 'ラウンド{n}'], 'scontro #': ['Scontro {n}', 'Battle {n}', 'Combate {n}', 'Combat {n}', '战斗{n}', 'バトル{n}'], 'battle #': ['Battaglia {n}', 'Battle {n}', 'Batalla {n}', 'Combat {n}', '战斗{n}', 'バトル{n}'], 'battaglia #': ['Battaglia {n}', 'Battle {n}', 'Batalla {n}', 'Combat {n}', '战斗{n}', 'バトル{n}'],
        'battle': ['Battaglia', 'Battle', 'Batalla', 'Combat', '战斗', 'バトル'], 'battaglia': ['Battaglia', 'Battle', 'Batalla', 'Combat', '战斗', 'バトル'], 'scontro': ['Battaglia', 'Battle', 'Batalla', 'Combat', '战斗', 'バトル'],
        'phase #': ['Fase {n}', 'Phase {n}', 'Fase {n}', 'Phase {n}', '阶段{n}', 'フェーズ{n}'], 'fase #': ['Fase {n}', 'Phase {n}', 'Fase {n}', 'Phase {n}', '阶段{n}', 'フェーズ{n}'], 'floor #': ['Piano {n}', 'Floor {n}', 'Piso {n}', 'Étage {n}', '第{n}层', '{n}階'], 'piano #': ['Piano {n}', 'Floor {n}', 'Piso {n}', 'Étage {n}', '第{n}层', '{n}階'], 'stage #': ['Livello {n}', 'Stage {n}', 'Nivel {n}', 'Niveau {n}', '第{n}关', 'ステージ{n}'], 'sector #': ['Settore {n}', 'Sector {n}', 'Sector {n}', 'Secteur {n}', '第{n}区', '第{n}セクター'],
        'first form': ['Prima forma', 'First form', 'Primera forma', 'Première forme', '第一形态', '第一形態'], 'second form': ['Seconda forma', 'Second form', 'Segunda forma', 'Deuxième forme', '第二形态', '第二形態'], 'third form': ['Terza forma', 'Third form', 'Tercera forma', 'Troisième forme', '第三形态', '第三形態'],
        'floor completion rewards': ['Premi per piano completato', 'Floor completion rewards', 'Premios por piso completado', 'Récompenses par étage terminé', '楼层通关奖励', '階クリア報酬'], 'floor completion': ['Premi per piano completato', 'Floor completion rewards', 'Premios por piso completado', 'Récompenses par étage terminé', '楼层通关奖励', '階クリア報酬'], 'first clear rewards': ['Premi del primo completamento', 'First clear rewards', 'Premios de la primera victoria', 'Récompenses de première victoire', '首次通关奖励', '初回クリア報酬'],
        'event bazaar item list': ['Scambi nel bazar', 'Bazaar exchanges', 'Intercambios en el bazar', 'Échanges au bazar', '集市兑换', 'バザー交換'], 'event bazaar': ['Scambi nel bazar', 'Bazaar exchanges', 'Intercambios en el bazar', 'Échanges au bazar', '集市兑换', 'バザー交換'], 'prize exchange': ['Scambi', 'Exchanges', 'Intercambios', 'Échanges', '兑换', '交換'], 'bazaar exchange': ['Scambi nel bazar', 'Bazaar exchanges', 'Intercambios en el bazar', 'Échanges au bazar', '集市兑换', 'バザー交換'],
        'bonus units': ['Unità bonus', 'Bonus units', 'Unidades con bono', 'Unités bonus', '加成单位', 'ボーナスユニット'], 'bonus unit': ['Unità bonus', 'Bonus units', 'Unidades con bono', 'Unités bonus', '加成单位', 'ボーナスユニット'], 'token bonus units': ['Unità bonus', 'Bonus units', 'Unidades con bono', 'Unités bonus', '加成单位', 'ボーナスユニット'],
        'achievements': ['Obiettivi', 'Achievements', 'Objetivos', 'Objectifs', '成就', '実績'], 'changes': ['Cambiamenti', 'Changes', 'Cambios', 'Changements', '变更', '変更点'], 'tokens': ['Gettoni', 'Tokens', 'Fichas', 'Jetons', '代币', 'トークン'], 'mission': ['Missione', 'Mission', 'Misión', 'Mission', '任务', 'クエスト'], 'dungeons': ['Dungeon', 'Dungeons', 'Mazmorras', 'Donjons', '地下城', 'ダンジョン'], 'dungeon': ['Dungeon', 'Dungeon', 'Mazmorra', 'Donjon', '地下城', 'ダンジョン'],
        'selector summon': ['Evocazione con biglietto', 'Selector summon', 'Invocación con billete', 'Invocation avec billet', '自选召唤', '選択召喚'], 'hero selector pool': ['Unità tra cui scegliere', 'Units to choose from', 'Unidades para elegir', 'Unités au choix', '可选单位', '選べるユニット'], 'unit of choice pool': ['Unità tra cui scegliere', 'Units to choose from', 'Unidades para elegir', 'Unités au choix', '可选单位', '選べるユニット'],
        'regali quotidiani': ['Regali giorno per giorno', 'Day-by-day gifts', 'Regalos día a día', 'Cadeaux jour par jour', '每日礼物', '日替わりプレゼント'], 'regali completi': ['Tutti i regali', 'All the gifts', 'Todos los regalos', 'Tous les cadeaux', '全部礼物', '全プレゼント'], 'repeatable dungeons': ['Dungeon ripetibili', 'Repeatable dungeons', 'Mazmorras repetibles', 'Donjons répétables', '可重复地下城', '周回ダンジョン'], 'efficiency table': ['Gettoni per energia', 'Tokens per energy', 'Fichas por energía', 'Jetons par énergie', '体力效率', '効率表'], 'token efficiency': ['Gettoni per energia', 'Tokens per energy', 'Fichas por energía', 'Jetons par énergie', '体力效率', '効率表'],
        'quantity': QTY, 'quantità massima': QTY, 'name': NAME, 'nome': NAME, 'points': PTS, 'required tp': PTS, 'required pts': PTS, 'score': PTS, 'token cost': COST, 'costo': COST, 'rank': RANK,
        'item': ['Oggetto', 'Item', 'Objeto', 'Objet', '物品', 'アイテム'], 'location': ['Luogo', 'Place', 'Lugar', 'Lieu', '地点', '場所'], 'harvest rate': ['Probabilità', 'Chance', 'Probabilidad', 'Probabilité', '概率', '確率'], 'date': ['Data', 'Date', 'Fecha', 'Date', '日期', '日付'], 'date (pst)': ['Data (ora PST)', 'Date (PST)', 'Fecha (PST)', 'Date (PST)', '日期（PST）', '日付（PST）'], 'rank title': ['Titolo', 'Title', 'Título', 'Titre', '称号', '称号'], 'element': ['Elemento', 'Element', 'Elemento', 'Élément', '属性', '属性'], 'elemento': ['Elemento', 'Element', 'Elemento', 'Élément', '属性', '属性'],
        'mission #': ['Missione {n}', 'Mission {n}', 'Misión {n}', 'Mission {n}', '任务{n}', 'ミッション{n}'], 'missione #': ['Missione {n}', 'Mission {n}', 'Misión {n}', 'Mission {n}', '任务{n}', 'ミッション{n}'],
        'raid class #': ['Raid · Classe {n}', 'Raid · Class {n}', 'Raid · Clase {n}', 'Raid · Classe {n}', '讨伐 · 等级{n}', 'レイド · クラス{n}'],
        'skills and notes': ['Abilità', 'Skills', 'Habilidades', 'Compétences', '技能', 'スキル'],
        'mechanics': ['Come funziona', 'How it works', 'Cómo funciona', 'Comment ça marche', '机制', '仕組み'],
        'other milestone rewards': ['Altri premi a traguardi', 'Other milestone rewards', 'Otros premios por metas', 'Autres récompenses de palier', '其他里程碑奖励', 'その他の到達報酬'],
        'individual score': ['Punteggio personale', 'Individual score', 'Puntuación individual', 'Score individuel', '个人得分', '個人スコア'],
        'individual high score': ['Miglior punteggio personale', 'Individual high score', 'Mejor puntuación individual', 'Meilleur score individuel', '个人最高分', '個人ハイスコア'],
        'tournament rewards': ['Premi del torneo', 'Tournament rewards', 'Premios del torneo', 'Récompenses du tournoi', '锦标赛奖励', 'トーナメント報酬'],
        'grade and tokens': ['Grado e gettoni', 'Grade and tokens', 'Grado y fichas', 'Grade et jetons', '等级与代币', 'グレードとトークン'],
        'season reward': ['Premi della stagione', 'Season rewards', 'Premios de la temporada', 'Récompenses de saison', '赛季奖励', 'シーズン報酬'],
        'overall rewards': ['Premi totali', 'Overall rewards', 'Premios totales', 'Récompenses totales', '总奖励', '総合報酬'],
        'floor rewards': ['Premi per piano', 'Floor rewards', 'Premios por piso', 'Récompenses par étage', '楼层奖励', '階報酬'],
        'collaboration units': ['Unità della collaborazione', 'Collaboration units', 'Unidades de la colaboración', 'Unités de la collaboration', '联动单位', 'コラボユニット'],
        'collaboration quests': ['Missioni della collaborazione', 'Collaboration quests', 'Misiones de la colaboración', 'Quêtes de la collaboration', '联动任务', 'コラボクエスト'],
        'token quests': ['Missioni dei gettoni', 'Token quests', 'Misiones de fichas', 'Quêtes des jetons', '代币任务', 'トークンクエスト'],
        'solo quests': ['Missioni da soli', 'Solo quests', 'Misiones en solitario', 'Quêtes en solo', '单人任务', 'ソロクエスト'],
        'team quests': ['Missioni di squadra', 'Team quests', 'Misiones en equipo', "Quêtes d'équipe", '团队任务', 'チームクエスト'],
        'stagione #': ['Stagione {n}', 'Season {n}', 'Temporada {n}', 'Saison {n}', '第{n}季', 'シーズン{n}'],
        'season #': ['Stagione {n}', 'Season {n}', 'Temporada {n}', 'Saison {n}', '第{n}季', 'シーズン{n}'],
        'season': ['Stagione', 'Season', 'Temporada', 'Saison', '赛季', 'シーズン'],
        'premi acquistabili': ['Premi da comprare', 'Prizes you can buy', 'Premios que se compran', 'Lots à acheter', '可购买奖品', '購入できる報酬'],
        'ricompense di rango nuove': ['Nuovi premi di rango', 'New rank rewards', 'Nuevos premios de rango', 'Nouvelles récompenses de rang', '新等级奖励', '新ランク報酬'],
        'ricompense di rango vecchie': ['Vecchi premi di rango', 'Old rank rewards', 'Antiguos premios de rango', 'Anciennes récompenses de rang', '旧等级奖励', '旧ランク報酬'],
        'lista dei doni ricevuti': ['Tutti i regali', 'All the gifts', 'Todos los regalos', 'Tous les cadeaux', '全部礼物', '全プレゼント'],
        'regali completi settembre': ['Regali di settembre', 'September gifts', 'Regalos de septiembre', 'Cadeaux de septembre', '九月礼物', '9月のプレゼント'],
        'regali completi ottobre': ['Regali di ottobre', 'October gifts', 'Regalos de octubre', "Cadeaux d'octobre", '十月礼物', '10月のプレゼント'],
        'regali completi novembre': ['Regali di novembre', 'November gifts', 'Regalos de noviembre', 'Cadeaux de novembre', '十一月礼物', '11月のプレゼント'],
        'premi slot': ['Premi della slot', 'Slot prizes', 'Premios de la slot', 'Lots de la machine à sous', '老虎机奖品', 'スロット報酬'],
        'abilità leader': ['Abilità leader', 'Leader skill', 'Habilidad de líder', 'Compétence de leader', '队长技能', 'リーダースキル'],
        'n°nemici incontrati': ['Nemici incontrati', 'Enemies met', 'Enemigos encontrados', 'Ennemis rencontrés', '遭遇敌人数', '遭遇した敵の数'],
        'scontri': ['Scontri', 'Battles', 'Combates', 'Combats', '战斗', 'バトル'],
        'battle count': ['Scontri', 'Battles', 'Combates', 'Combats', '战斗数', 'バトル数'],
        'rango': ['Rango', 'Rank', 'Rango', 'Rang', '等级', 'ランク'],
        'ricompensa': REW,
        'reward(s)': REW,
        'previous rate': ['Prima', 'Before', 'Antes', 'Avant', '之前', '以前'],
        'prima': ['Prima', 'Before', 'Antes', 'Avant', '之前', '以前'],
        'new rate': ['Dopo', 'After', 'Después', 'Après', '之后', '以後'],
        'dopo': ['Dopo', 'After', 'Después', 'Après', '之后', '以後'],
        'icona': ['Icona', 'Icon', 'Icono', 'Icône', '图标', 'アイコン'],
        'icon': ['Icona', 'Icon', 'Icono', 'Icône', '图标', 'アイコン'],
        'sfera': ['Sfera', 'Sphere', 'Esfera', 'Sphère', '宝珠', 'スフィア'],
        'sphere': ['Sfera', 'Sphere', 'Esfera', 'Sphère', '宝珠', 'スフィア'],
        'frontiera': ['Frontiera', 'Frontier', 'Frontera', 'Frontière', '边境', 'フロンティア'],
        'mvp richiesto': ['MVP richiesto', 'MVP needed', 'MVP necesario', 'MVP requis', '所需MVP', '必要MVP'],
        'mvp requirement': ['MVP richiesto', 'MVP needed', 'MVP necesario', 'MVP requis', '所需MVP', '必要MVP'],
        'first clear completion reward': ['Premio della prima vittoria', 'First clear reward', 'Premio de la primera victoria', 'Récompense de première victoire', '首通奖励', '初回クリア報酬'],
        'repeated clear reward': ['Premio delle volte dopo', 'Repeat clear reward', 'Premio al repetir', 'Récompense en rejouant', '重复通关奖励', '2回目以降の報酬'],
        'required unit': ['Unità richiesta', 'Required unit', 'Unidad necesaria', 'Unité requise', '所需单位', '必要ユニット'],
        'quest': ['Missione', 'Quest', 'Misión', 'Quête', '任务', 'クエスト'],
        'stage': ['Livello', 'Stage', 'Fase', 'Niveau', '关卡', 'ステージ'],
        'requirement': ['Cosa serve', 'Requirement', 'Requisito', 'Condition', '要求', '条件'],
        'requirement(s)': ['Cosa serve', 'Requirements', 'Requisitos', 'Conditions', '要求', '条件'],
        'game mode': ['Modalità', 'Mode', 'Modo', 'Mode', '模式', 'モード'],
        'memento cost': COST,
        'heart cost': COST,
        'cost': ['Costo', 'Cost', 'Coste', 'Coût', '费用', 'コスト'],
        'energy cost': ['Energia', 'Energy', 'Energía', 'Énergie', '体力', 'エネルギー'],
        'boss element': ['Elemento del boss', 'Boss element', 'Elemento del jefe', 'Élément du boss', '首领属性', 'ボスの属性'],
        'challenge': ['Sfida', 'Challenge', 'Desafío', 'Défi', '挑战', 'チャレンジ'],
        'round': ['Round', 'Round', 'Ronda', 'Round', '回合', 'ラウンド'],
        'foe': ['Nemico', 'Foe', 'Enemigo', 'Ennemi', '敌人', '敵'],
        'monsters': ENC,
        'episode': ['Episodio', 'Episode', 'Episodio', 'Épisode', '章节', 'エピソード'],
        'unit': ['Unità', 'Unit', 'Unidad', 'Unité', '单位', 'ユニット'],
        'unit name': ['Unità', 'Unit', 'Unidad', 'Unité', '单位', 'ユニット'],
        'hunter rank': ['Rango Hunter', 'Hunter Rank', 'Rango Hunter', 'Rang Hunter', '猎人等级', 'ハンターランク'],
        'total tokens': ['Gettoni in tutto', 'Total tokens', 'Fichas en total', 'Jetons au total', '代币总数', '合計トークン'],
        'guild tokens needed': COST,
        'tokens received': ['Gettoni ricevuti', 'Tokens received', 'Fichas recibidas', 'Jetons reçus', '获得代币', '獲得トークン'],
        'cooldown period': ['Attesa', 'Cooldown', 'Espera', 'Attente', '冷却时间', '待ち時間'],
        'duration': ['Durata', 'Duration', 'Duración', 'Durée', '持续时间', '期間'],
        'monster': ENC,
        'old rewards': ['Vecchi premi', 'Old rewards', 'Premios antiguos', 'Anciennes récompenses', '旧奖励', '旧報酬'],
        'new rewards': ['Nuovi premi', 'New rewards', 'Premios nuevos', 'Nouvelles récompenses', '新奖励', '新報酬'],
        'reward period': ['Ritiro dei premi', 'Reward period', 'Recogida de premios', 'Retrait des récompenses', '领奖期', '報酬受取期間'],
        'results consolidation': ['Calcolo dei risultati', 'Results consolidation', 'Cálculo de resultados', 'Calcul des résultats', '结果统计', '集計期間'],
        'season end phase': ['Fine della stagione', 'Season end', 'Fin de la temporada', 'Fin de saison', '赛季结束', 'シーズン終了'],
        'first clear': ['Prima vittoria', 'First clear', 'Primera victoria', 'Première victoire', '首次通关', '初回クリア'],
        'repeatable rewards': ['Premi ripetibili', 'Repeatable rewards', 'Premios repetibles', 'Récompenses répétables', '可重复奖励', '繰り返し報酬'],
        'purchase': ['Acquisto', 'Purchase', 'Compra', 'Achat', '购买', '購入'],
        'unknown': ['Non si sa', 'Unknown', 'Desconocido', 'Inconnu', '未知', '不明'],
        'n/a': ['—', '—', '—', '—', '—', '—'],
        'punti onore': ['Punti Onore', 'Honor Points', 'Puntos de Honor', "Points d'Honneur", '荣誉点', '友情ポイント'],
        'honor points': ['Punti Onore', 'Honor Points', 'Puntos de Honor', "Points d'Honneur", '荣誉点', '友情ポイント'],
        'merit points': ['Punti merito', 'Merit Points', 'Puntos de mérito', 'Points de mérite', '功绩点', 'メリットポイント'],
        'summon ticket': ['Biglietto evocazione', 'Summon Ticket', 'Billete de invocación', "Billet d'invocation", '召唤券', '召喚チケット'],
        'biglietto evocazione': ['Biglietto evocazione', 'Summon Ticket', 'Billete de invocación', "Billet d'invocation", '召唤券', '召喚チケット'],
        'senza ignora difese subiranno # di danno': ['Senza «ignora difesa» subisce {n} danno', 'Takes {n} damage without Def-ignore', 'Sin «ignorar defensa» recibe {n} de daño', "Sans « ignorer la défense », subit {n} dégât", '无视防御以外仅受{n}点伤害', '防御無視以外は{n}ダメージ'],
        'frontier rift': ['Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'Frontier Rift'],
        'brave burst': ['Brave Burst', 'Brave Burst', 'Brave Burst', 'Brave Burst', 'Brave Burst', 'Brave Burst'],
        'event': ['Evento', 'Event', 'Evento', 'Événement', '活动', 'イベント'], 'sectors cleared': ['Settori completati', 'Sectors cleared', 'Sectores completados', 'Secteurs terminés', '通关区数', 'クリアしたセクター'], 'floors cleared': ['Piani completati', 'Floors cleared', 'Pisos completados', 'Étages terminés', '通关层数', 'クリアした階'], 'start time (pst)': ['Inizio (ora PST)', 'Start (PST)', 'Inicio (PST)', 'Début (PST)', '开始（PST）', '開始（PST）'], 'end time (pst)': ['Fine (ora PST)', 'End (PST)', 'Fin (PST)', 'Fin (PST)', '结束（PST）', '終了（PST）'],
        'token reward': ['Gettoni vinti', 'Tokens earned', 'Fichas ganadas', 'Jetons gagnés', '获得代币', '獲得トークン'], 'mission name': ['Missione', 'Mission', 'Misión', 'Mission', '任务', 'クエスト'], 'dungeon cost': ['Energia', 'Energy', 'Energía', 'Énergie', '体力', 'エネルギー'], 'objective': ['Obiettivo', 'Objective', 'Objetivo', 'Objectif', '目标', '目標'], 'opening date': ['Apertura', 'Opening', 'Apertura', 'Ouverture', '开放日期', '開催日'], 'bonus tokens': ['Gettoni bonus', 'Bonus tokens', 'Fichas extra', 'Jetons bonus', '额外代币', 'ボーナストークン'], 'token bonus': ['Gettoni bonus', 'Bonus tokens', 'Fichas extra', 'Jetons bonus', '额外代币', 'ボーナストークン'], 'tokenbonus': ['Gettoni bonus', 'Bonus tokens', 'Fichas extra', 'Jetons bonus', '额外代币', 'ボーナストークン'], 'rift tokens': ['Gettoni Rift', 'Rift Tokens', 'Fichas Rift', 'Jetons Rift', '裂隙代币', 'リフトトークン'],
        'floor': ['Piano', 'Floor', 'Piso', 'Étage', '楼层', '階'], 'wave': ['Ondata', 'Wave', 'Oleada', 'Vague', '波次', 'ウェーブ'], 'boss': ['Boss', 'Boss', 'Jefe', 'Boss', '首领', 'ボス'], 'possibili scontri #': ['Possibilità {n}', 'Option {n}', 'Opción {n}', 'Option {n}', '可能{n}', 'パターン{n}'], 'day': ['Giorno', 'Day', 'Día', 'Jour', '日', '日'], 'grade': ['Grado', 'Grade', 'Grado', 'Grade', '等级', 'グレード'], 'category': ['Categoria', 'Category', 'Categoría', 'Catégorie', '类别', 'カテゴリー'],
        'fire': ['Fuoco', 'Fire', 'Fuego', 'Feu', '火', '火'], 'water': ['Acqua', 'Water', 'Agua', 'Eau', '水', '水'], 'earth': ['Terra', 'Earth', 'Tierra', 'Terre', '地', '樹'], 'thunder': ['Tuono', 'Thunder', 'Trueno', 'Foudre', '雷', '雷'], 'light': ['Luce', 'Light', 'Luz', 'Lumière', '光', '光'], 'dark': ['Oscurità', 'Dark', 'Oscuridad', 'Ténèbres', '暗', '闇']
    };
    const DROP = { gold: ['Oro', 'Gold', 'Oro', 'Or', '金', '金'], silver: ['Argento', 'Silver', 'Plata', 'Argent', '银', '銀'], bronze: ['Bronzo', 'Bronze', 'Bronce', 'Bronze', '铜', '銅'] };

    const fill = (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (x, k) => (v[k] == null ? '' : v[k])) : s);
    // scritte che si ripetono con numeri e date diverse
    const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
    const MESI = 'gen feb mar apr mag giu lug ago set ott nov dic'.split(' ');
    const N6 = {
        hrs: ['{n} ore', '{n} hours', '{n} horas', '{n} heures', '{n}小时', '{n}時間'], epi: ['Episodio {n}: prima vittoria', 'Episode {n}: first clear', 'Episodio {n}: primera victoria', 'Épisode {n} : première victoire', '第{n}章：首次通关', 'エピソード{n}：初回クリア'],
        tokens: ['{n} gettoni', '{n} tokens', '{n} fichas', '{n} jetons', '{n}代币', 'トークン{n}'], energy: ['{n} energia', '{n} energy', '{n} de energía', '{n} énergie', '{n}体力', 'エネルギー{n}'], pts: ['{n} punti', '{n} points', '{n} puntos', '{n} points', '{n}分', '{n}ポイント'], days: ['{n} giorni', '{n} days', '{n} días', '{n} jours', '{n}天', '{n}日'],
        completion: ['{n} completato', '{n} completed', '{n} completado', '{n} terminé', '完成{n}', '達成率{n}'], hr: ['Rango Hunter {n}', 'Hunter Rank {n}', 'Rango Hunter {n}', 'Rang Hunter {n}', '猎人等级{n}', 'ハンターランク{n}'], floor: ['Piano {n} completato', 'Floor {n} cleared', 'Piso {n} completado', 'Étage {n} terminé', '通关第{n}层', '{n}階クリア'],
        prep: ['Sfida {n}: preparazione', 'Match {n}: preparation', 'Partida {n}: preparación', 'Match {n} : préparation', '第{n}场：准备', '第{n}試合：準備'], batt: ['Sfida {n}: battaglia', 'Match {n}: battle', 'Partida {n}: batalla', 'Match {n} : combat', '第{n}场：战斗', '第{n}試合：バトル'], rest: ['Round {n}: riposo', 'Round {n}: rest day', 'Ronda {n}: descanso', 'Round {n} : repos', '第{n}轮：休息日', '第{n}ラウンド：休み'],
        place: ['{n}º', '{n}', '{n}º', '{n}e', '第{n}名', '{n}位'], gett: ['Gettoni: {n}', '{n} tokens', 'Fichas: {n}', 'Jetons : {n}', '代币：{n}', 'トークン：{n}'], bazaar: ['Bazar · {n}', 'Bazaar · {n}', 'Bazar · {n}', 'Bazar · {n}', '集市 · {n}', 'バザー · {n}']
    };
    const day = (mon, d, y) => new Intl.DateTimeFormat(lang(), Object.assign({ day: 'numeric', month: 'short', timeZone: 'UTC' }, y ? { year: 'numeric' } : {})).format(new Date(Date.UTC(Number(y || 2020), MON.indexOf(mon.slice(0, 3).toLowerCase()), Number(d))));
    const DATE = /\b(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? ?(?:\d{1,2}:\d\d(?: ?PS?D?T)?|post maintenance)(?: ?PS?D?T)?(?: ?\((\d{4})\))?/gi;
    function pattern(s) {
        const n6 = (k, n) => fill(pick(N6[k]), { n });
        let m = /^(\d[\d,]*)(?:st|nd|rd|th)(?:\s*[-–]\s*(\d[\d,]*)(?:st|nd|rd|th))?$/.exec(s);
        if (m) return n6('place', m[2] ? m[1] + '–' + m[2] : m[1]);
        if ((m = /^(\+?\d[\d,.]*)\s*(tokens?|energy|pts\.?|points?|punti|days?)$/i.exec(s))) return n6(/^t/i.test(m[2]) ? 'tokens' : /^e/i.test(m[2]) ? 'energy' : /^d/i.test(m[2]) ? 'days' : 'pts', m[1]);
        if ((m = /^(\d+%) completion$/i.exec(s))) return n6('completion', m[1]);
        if ((m = /^(?:hunter rank|hr) (\+?\d[\d+-]*)$/i.exec(s))) return n6('hr', m[1]);
        if ((m = /^floor (\d+) clear$/i.exec(s))) return n6('floor', m[1]);
        if ((m = /^match (\d+(?:-\d+)?) (preparation|battle)$/i.exec(s))) return n6(/^p/i.test(m[2]) ? 'prep' : 'batt', m[1]);
        if ((m = /^round (\d+) rest day$/i.exec(s))) return n6('rest', m[1]);
        if ((m = /^([a-z.\d][^:]*?[a-z]) tokens$/i.exec(s)) && !/^no$/i.test(m[1])) return n6('gett', m[1]);
        if ((m = /^event[o]? bazaar ?: ?(.+)$/i.exec(s))) return n6('bazaar', m[1]);
        if ((m = /^(january|february|march|april|may|june|july|august|september|october|november|december) (20\d\d)$/i.exec(s))) return new Intl.DateTimeFormat(lang(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(m[2]), MON.indexOf(m[1].slice(0, 3).toLowerCase()), 1)));
        if ((m = /^score ([\d,]+) pts$/i.exec(s)) || (m = /^([\d,]+) pts achieved$/i.exec(s))) return n6('pts', m[1]);
        if ((m = /^(\d+) hrs$/i.exec(s))) return n6('hrs', m[1]);
        if ((m = /^first clear of episode (\d+)$/i.exec(s))) return n6('epi', m[1]);
        if ((m = /^([a-z]{3,9}) (\d{1,2}), (20\d\d)$/i.exec(s)) && MON.includes(m[1].slice(0, 3).toLowerCase())) return day(m[1], m[2], m[3]);
        if ((m = /^([a-z]+)(?:[-\/][a-z\d ]+)? (20\d\d)(?: - (.+))?$/i.exec(s)) && MESI.includes(m[1].slice(0, 3).toLowerCase()) && /^[A-Z]+$/.test(m[1])) {
            const x = new Intl.DateTimeFormat(lang(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(m[2]), MESI.indexOf(m[1].slice(0, 3).toLowerCase()), 1)));
            return x.charAt(0).toUpperCase() + x.slice(1) + (m[3] ? ' · ' + m[3] : '');
        }
        const d = s.replace(DATE, (x, a, b, c) => day(a, b, c));
        if (d !== s && !/[a-z]{4}/i.test(s.replace(DATE, ''))) return d.replace(/ [-~] /g, ' – ');
        return '';
    }
    // titolo di una sezione o di una colonna: se c'è la traduzione [testo, true], se no il testo com'è (lo traduce il sito)
    function title(t) {
        const s = String(t || '').trim(), k = s.toLowerCase().replace(/[’]/g, "'");
        if (TT[k]) return [pick(TT[k]), true];
        const m = /(\d+)/.exec(k), k2 = k.replace(/\d+/g, '#');
        if (m && TT[k2]) return [fill(pick(TT[k2]), { n: m[1] }), true];
        const pt = pattern(s);
        if (pt) return [pt, true];
        if (s.includes(' · ')) { const l = s.split(' · ').map(title); if (l.every(x => x[1])) return [l.map(x => x[0]).join(' · '), true]; }
        // "Missione 1 - Hot on the Trail": si traduce la prima parte, la seconda è un nome
        const p = /^([^-–:]{3,40}?)\s*(?:[-–]|:)\s+(.+)$/.exec(s);
        if (p) { const a = title(p[1]); if (a[1] && /\D/.test(p[1])) return [a[0] + ' · ' + title(p[2])[0], true]; }
        return [s, /^[\d\s.,★%~x×+-]*$/.test(s)];
    }
    return {
        L, lang, pick, fill, title,
        ui: (k, v) => fill(pick(UI[k]) || k, v),
        cat: k => pick(CAT[k]) || k, cats: Object.keys(CAT),
        rule: (k, v) => fill(pick(RUL[k]) || k, v),
        act: (k, v) => fill(pick(ACT[k]) || '{s}', v),
        obj: (k, v) => fill(pick(OBJ[k]) || k, v),
        fx: (k, v) => (FX[k] ? fill(pick(FX[k]), v) : ''),
        trig: (k, v) => (TRIG[k] ? fill(pick(TRIG[k]), v) : ''),
        medal: k => pick(DROP[k]) || k
    };
})();
