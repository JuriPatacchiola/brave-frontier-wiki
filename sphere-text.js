/* ==========================================================================
   SFERE: testi (6 lingue), effetti e provenienze
   Usato dalla sezione Sfere (Sphere/) e dalle battaglie (Team/assets/team.js).
   I dati stanno in data/spheres.json (nomi, tipi, effetti) e data/sphere-craft.json
   (ricette, materiali, dove si trovano). Testi nell'ordine: it, en, es, fr, zh-CN, ja.
   ========================================================================== */
window.BFSPH = window.BFSPH || (() => {
const LANGS = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
const lang = () => (window.SiteLang && window.SiteLang.get()) || 'it';
const li = () => { const i = LANGS.indexOf(lang()); return i < 0 ? 1 : i; };
const pick = a => (Array.isArray(a) ? (a[li()] || a[1] || a[0]) : a == null ? '' : a);
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : ''));
const num = n => (typeof n === 'number' ? n.toLocaleString(['it-IT', 'en-US', 'es-ES', 'fr-FR', 'zh-CN', 'ja-JP'][li()], { useGrouping: n >= 1000 ? 'always' : false }) : String(n));
const sign = n => (n < 0 ? '−' : n > 0 ? '+' : '') + num(Math.abs(n));
const range = v => (Array.isArray(v) ? `${num(v[0])}${li() === 5 ? '～' : '–'}${num(v[1])}` : num(v));

/* ---------- parole ---------- */
const STATS = {
    hp: ['PS', 'HP', 'PV', 'PV', 'HP', 'HP'],
    atk: ['ATT', 'ATK', 'ATQ', 'ATQ', '攻击', '攻撃'],
    def: ['DIF', 'DEF', 'DEF', 'DÉF', '防御', '防御'],
    rec: ['REC', 'REC', 'REC', 'REC', '回复', '回復'],
    all: ['Tutti i parametri', 'All stats', 'Todos los parámetros', 'Tous les paramètres', '全能力', '全能力'],
    maxhp: ['PS massimi', 'Max HP', 'PV máximos', 'PV max', '最大HP', '最大HP']
};
const ELS = {
    fire: ['fuoco', 'Fire', 'fuego', 'feu', '火', '火'],
    water: ['acqua', 'Water', 'agua', 'eau', '水', '水'],
    earth: ['terra', 'Earth', 'tierra', 'terre', '木', '木'],
    thunder: ['tuono', 'Thunder', 'trueno', 'foudre', '雷', '雷'],
    light: ['luce', 'Light', 'luz', 'lumière', '光', '光'],
    dark: ['tenebre', 'Dark', 'oscuridad', 'ténèbres', '暗', '闇']
};
const AILS = {
    poison: ['Veleno', 'Poison', 'Veneno', 'Poison', '中毒', '毒'],
    weak: ['Debolezza', 'Weaken', 'Debilidad', 'Faiblesse', '衰弱', '弱体'],
    sick: ['Malattia', 'Sick', 'Enfermedad', 'Maladie', '疾病', '病気'],
    injury: ['Ferita', 'Injury', 'Herida', 'Blessure', '受伤', '負傷'],
    curse: ['Maledizione', 'Curse', 'Maldición', 'Malédiction', '诅咒', '呪い'],
    paralysis: ['Paralisi', 'Paralysis', 'Parálisis', 'Paralysie', '麻痹', '麻痺']
};
const UTYPES = {
    lord: ['Lord', 'Lord', 'Lord', 'Lord', 'Lord', 'ロード'], anima: ['Anima', 'Anima', 'Anima', 'Anima', 'Anima', 'アニマ'],
    breaker: ['Breaker', 'Breaker', 'Breaker', 'Breaker', 'Breaker', 'ブレイカー'], guardian: ['Guardian', 'Guardian', 'Guardian', 'Guardian', 'Guardian', 'ガーディアン'],
    oracle: ['Oracle', 'Oracle', 'Oracle', 'Oracle', 'Oracle', 'オラクル'], rex: ['Rex', 'Rex', 'Rex', 'Rex', 'Rex', 'レックス']
};
const GENDERS = {
    male: ['unità maschili', 'male units', 'unidades masculinas', 'unités masculines', '男性单位', '男性ユニット'],
    female: ['unità femminili', 'female units', 'unidades femeninas', 'unités féminines', '女性单位', '女性ユニット'],
    genderless: ['unità senza sesso', 'genderless units', 'unidades sin género', 'unités sans genre', '无性别单位', '性別不明のユニット'],
    other: ['unità senza sesso', 'genderless units', 'unidades sin género', 'unités sans genre', '无性别单位', '性別不明のユニット']
};
const CHANCE = [' ({c}% di probabilità)', ' ({c}% chance)', ' ({c}% de probabilidad)', ' ({c}% de chances)', '（概率{c}%）', '（確率{c}%）'];
const DUR = [[' per {n} turno', ' per {n} turni'], [' for {n} turn', ' for {n} turns'], [' durante {n} turno', ' durante {n} turnos'], [' pendant {n} tour', ' pendant {n} tours'], ['，持续{n}回合', '，持续{n}回合'], ['（{n}ターン）', '（{n}ターン）']];

/* ---------- effetti ---------- */
const FX = {
    stat: ['{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%'],
    selfdown: ['{s} −{n}%', '{s} −{n}%', '{s} −{n}%', '{s} −{n}%', '{s} −{n}%', '{s} −{n}%'],
    crit: ['Probabilità di critico +{n}%', 'Critical rate +{n}%', 'Probabilidad de crítico +{n}%', 'Taux de critique +{n}%', '暴击率 +{n}%', 'クリティカル率 +{n}%'],
    critdmg: ['Danni critici +{n}%', 'Critical damage +{n}%', 'Daño crítico +{n}%', 'Dégâts critiques +{n}%', '暴击伤害 +{n}%', 'クリティカルダメージ +{n}%'],
    spark: ['Danni Scintilla +{n}%', 'Spark damage +{n}%', 'Daño de Chispa +{n}%', 'Dégâts d’Étincelle +{n}%', '火花伤害 +{n}%', 'スパークダメージ +{n}%'],
    sparkcrit: ['Scintilla critica ({n}% di probabilità): danni +{d}%', 'Spark critical ({n}% chance): damage +{d}%', 'Chispa crítica ({n}% de probabilidad): daño +{d}%', 'Étincelle critique ({n}% de chances) : dégâts +{d}%', '火花暴击（概率{n}%）：伤害 +{d}%', 'スパーククリティカル（確率{n}%）：ダメージ +{d}%'],
    sparkbc: ['Cristalli BB durante le Scintille +{n}%', 'BC drops during Spark +{n}%', 'BC durante las Chispas +{n}%', 'BC pendant les Étincelles +{n}%', '火花时BC掉落率 +{n}%', 'スパーク時のBC出現率 +{n}%'],
    sparkhc: ['Cristalli cura durante le Scintille +{n}%', 'HC drops during Spark +{n}%', 'HC durante las Chispas +{n}%', 'HC pendant les Étincelles +{n}%', '火花时HC掉落率 +{n}%', 'スパーク時のHC出現率 +{n}%'],
    sparkheal: ['Ogni Scintilla cura {n} PS', 'Each Spark heals {n} HP', 'Cada Chispa cura {n} PV', 'Chaque Étincelle soigne {n} PV', '每次火花回复{n} HP', 'スパークごとにHPを{n}回復'],
    sparkvuln: ['Le Scintille rendono i nemici più deboli alle Scintille: +{n}% di danni{t}', 'Sparks make foes take +{n}% Spark damage{t}', 'Las Chispas hacen que los enemigos reciban +{n}% de daño de Chispa{t}', 'Les Étincelles font subir +{n}% de dégâts d’Étincelle aux ennemis{t}', '火花使敌人受到的火花伤害 +{n}%{t}', 'スパークで敵の受けるスパークダメージ +{n}%{t}'],
    vspark: ['I nemici subiscono +{n}% di danni Scintilla{t}', 'Foes take +{n}% Spark damage{t}', 'Los enemigos reciben +{n}% de daño de Chispa{t}', 'Les ennemis subissent +{n}% de dégâts d’Étincelle{t}', '敌人受到的火花伤害 +{n}%{t}', '敵の受けるスパークダメージ +{n}%{t}'],
    sparkred: ['Danni Scintilla subiti −{n}%', 'Spark damage taken −{n}%', 'Daño de Chispa recibido −{n}%', 'Dégâts d’Étincelle subis −{n}%', '受到的火花伤害 −{n}%', '受けるスパークダメージ −{n}%'],
    sparknull: ['Annulla i danni Scintilla subiti', 'Negates Spark damage taken', 'Anula el daño de Chispa recibido', 'Annule les dégâts d’Étincelle subis', '受到的火花伤害无效', '受けるスパークダメージを無効化'],
    bbatk: ['Danni delle {b} +{n}%', '{b} damage +{n}%', 'Daño de {b} +{n}%', 'Dégâts des {b} +{n}%', '{b}伤害 +{n}%', '{b}ダメージ +{n}%'],
    elem: ['Danni elementali +{n}%', 'Elemental damage +{n}%', 'Daño elemental +{n}%', 'Dégâts élémentaires +{n}%', '属性伤害 +{n}%', '属性ダメージ +{n}%'],
    elemOf: ['Danni elementali ({e}) +{n}%', 'Elemental damage ({e}) +{n}%', 'Daño elemental ({e}) +{n}%', 'Dégâts élémentaires ({e}) +{n}%', '属性伤害（{e}）+{n}%', '属性ダメージ（{e}）+{n}%'],
    afflicted: ['Danni ai nemici con anomalie +{n}%', 'Damage to foes with ailments +{n}%', 'Daño a enemigos con estados alterados +{n}%', 'Dégâts aux ennemis avec une altération +{n}%', '对异常状态敌人的伤害 +{n}%', '状態異常の敵へのダメージ +{n}%'],
    atkcap: ['Limite massimo dell’ATT alzato a {n}', 'Max ATK limit raised to {n}', 'Límite máximo de ATQ aumentado a {n}', 'Limite maximale d’ATQ portée à {n}', '攻击上限提升至{n}', '攻撃の上限値を{n}に引き上げ'],
    hprelstat: ['{s} da {a}% a {b}% in base ai PS rimasti (più PS, più potenza)', '{s} from {a}% to {b}% based on remaining HP (more HP, more power)', '{s} de {a}% a {b}% según los PV restantes (más PV, más potencia)', '{s} de {a}% à {b}% selon les PV restants (plus de PV, plus de puissance)', '根据剩余HP，{s} {a}%～{b}%（HP越多越强）', '残りHPに応じて{s} {a}%～{b}%（HPが多いほど上昇）'],
    hprellow: ['{s} da {a}% a {b}% in base ai PS persi (meno PS, più potenza)', '{s} from {a}% to {b}% based on lost HP (less HP, more power)', '{s} de {a}% a {b}% según los PV perdidos (menos PV, más potencia)', '{s} de {a}% à {b}% selon les PV perdus (moins de PV, plus de puissance)', '根据已损失HP，{s} {a}%～{b}%（HP越少越强）', '減ったHPに応じて{s} {a}%～{b}%（HPが少ないほど上昇）'],
    relstat: ['{s}: si aggiunge il {n}% di {f}', '{s}: adds {n}% of {f}', '{s}: se suma el {n}% de {f}', '{s} : ajoute {n}% de {f}', '{s}追加{f}的{n}%', '{s}に{f}の{n}%を加算'],
    stack: ['{s} cresce a ogni turno, fino a +{n}% in {x} turni', '{s} grows every turn, up to +{n}% in {x} turns', '{s} crece cada turno, hasta +{n}% en {x} turnos', '{s} augmente à chaque tour, jusqu’à +{n}% en {x} tours', '{s}每回合提升，{x}回合后最高 +{n}%', '毎ターン{s}上昇、{x}ターンで最大 +{n}%'],
    stackdec: ['{s} +{n}% all’inizio, cala fino a zero in {x} turni', '{s} +{n}% at the start, fading over {x} turns', '{s} +{n}% al inicio, baja hasta cero en {x} turnos', '{s} +{n}% au début, puis baisse sur {x} tours', '开始时{s} +{n}%，{x}回合内递减', '開始時{s} +{n}%、{x}ターンかけて減少'],
    bcdrop: ['Cristalli BB trovati +{n}%', 'BC drop rate +{n}%', 'Obtención de BC +{n}%', 'Taux d’apparition des BC +{n}%', 'BC掉落率 +{n}%', 'BC出現率 +{n}%'],
    hcdrop: ['Cristalli cura trovati +{n}%', 'HC drop rate +{n}%', 'Obtención de HC +{n}%', 'Taux d’apparition des HC +{n}%', 'HC掉落率 +{n}%', 'HC出現率 +{n}%'],
    itemdrop: ['Oggetti trovati +{n}%', 'Item drop rate +{n}%', 'Obtención de objetos +{n}%', 'Taux d’objets +{n}%', '道具掉落率 +{n}%', 'アイテムドロップ率 +{n}%'],
    zel: ['Zel trovati +{n}%', 'Zel drop rate +{n}%', 'Obtención de Zel +{n}%', 'Taux de Zel +{n}%', 'Zel掉落率 +{n}%', 'ゼル出現率 +{n}%'],
    karma: ['Karma trovato +{n}%', 'Karma drop rate +{n}%', 'Obtención de Karma +{n}%', 'Taux de Karma +{n}%', 'Karma掉落率 +{n}%', 'カルマ出現率 +{n}%'],
    hceff: ['Efficacia dei cristalli cura +{n}%', 'HC effectiveness +{n}%', 'Eficacia de los HC +{n}%', 'Efficacité des HC +{n}%', 'HC效果 +{n}%', 'HCの効果 +{n}%'],
    bbfill: ['Efficacia dei cristalli BB +{n}%', 'BC effectiveness +{n}%', 'Eficacia de los BC +{n}%', 'Efficacité des BC +{n}%', 'BC效果 +{n}%', 'BCの効果 +{n}%'],
    odfill: ['La barra Overdrive si riempie il {n}% più in fretta', 'Overdrive gauge fills {n}% faster', 'La barra de Overdrive se llena un {n}% más rápido', 'La jauge Overdrive se remplit {n}% plus vite', 'Overdrive槽充能速度 +{n}%', 'オーバードライブゲージの溜まる速さ +{n}%'],
    od: ['Barra Overdrive +{n}%', 'Overdrive gauge +{n}%', 'Barra de Overdrive +{n}%', 'Jauge Overdrive +{n}%', 'Overdrive槽 +{n}%', 'オーバードライブゲージ +{n}%'],
    bbcost: ['Costo della BB −{n}%', 'BB cost −{n}%', 'Coste de la BB −{n}%', 'Coût de la BB −{n}%', 'BB消耗 −{n}%', 'BB消費 −{n}%'],
    bbcostup: ['Costo della BB +{n}%', 'BB cost +{n}%', 'Coste de la BB +{n}%', 'Coût de la BB +{n}%', 'BB消耗 +{n}%', 'BB消費 +{n}%'],
    bbrefund: ['Usando la BB si risparmia il {n}% della barra', 'Using BB saves {n}% of the gauge', 'Al usar la BB se ahorra el {n}% de la barra', 'Utiliser la BB économise {n}% de la jauge', '使用BB时减少{n}%的槽消耗', 'BB使用時、ゲージ消費を{n}%軽減'],
    bbturn: ['+{n} CB a ogni turno', '+{n} BC every turn', '+{n} BC cada turno', '+{n} BC à chaque tour', '每回合 +{n} BC', '毎ターン +{n} BC'],
    bbhit: ['+{n} CB quando viene colpita', '+{n} BC when hit', '+{n} BC al recibir un golpe', '+{n} BC quand elle est touchée', '受攻击时 +{n} BC', '攻撃を受けると +{n} BC'],
    bbonhit: ['+{n} CB con gli attacchi normali', '+{n} BC with normal attacks', '+{n} BC con los ataques normales', '+{n} BC avec les attaques normales', '普通攻击时 +{n} BC', '通常攻撃で +{n} BC'],
    bbspark: ['Ogni Scintilla dà {n} CB', 'Each Spark gives {n} BC', 'Cada Chispa da {n} BC', 'Chaque Étincelle donne {n} BC', '每次火花获得{n} BC', 'スパークごとに{n} BC'],
    bbcrit: ['Ogni colpo critico dà {n} CB', 'Each critical hit gives {n} BC', 'Cada golpe crítico da {n} BC', 'Chaque coup critique donne {n} BC', '每次暴击获得{n} BC', 'クリティカルごとに{n} BC'],
    bbguard: ['+{n} CB quando si difende', '+{n} BC when guarding', '+{n} BC al defenderse', '+{n} BC en se défendant', '防御时 +{n} BC', 'ガード時 +{n} BC'],
    bbguardhit: ['+{n} CB se viene colpita mentre si difende', '+{n} BC when hit while guarding', '+{n} BC al recibir un golpe mientras se defiende', '+{n} BC si elle est touchée en se défendant', '防御中受攻击时 +{n} BC', 'ガード中に攻撃を受けると +{n} BC'],
    bbkill: ['+{n} CB quando sconfigge un nemico', '+{n} BC when defeating a foe', '+{n} BC al derrotar a un enemigo', '+{n} BC en battant un ennemi', '击败敌人时 +{n} BC', '敵を倒すと +{n} BC'],
    bbwin: ['+{n} CB a ogni battaglia vinta', '+{n} BC after each battle won', '+{n} BC al ganar una batalla', '+{n} BC à chaque combat gagné', '战斗胜利后 +{n} BC', 'バトル勝利ごとに +{n} BC'],
    bbtaken: ['+{v} CB dopo {x} danni subiti in un turno', '+{v} BC after taking {x} damage in a turn', '+{v} BC tras recibir {x} de daño en un turno', '+{v} BC après {x} dégâts subis en un tour', '一回合内受到{x}伤害后 +{v} BC', '1ターンに{x}ダメージを受けると +{v} BC'],
    bbdealt: ['+{v} CB dopo {x} danni inflitti in un turno', '+{v} BC after dealing {x} damage in a turn', '+{v} BC tras infligir {x} de daño en un turno', '+{v} BC après {x} dégâts infligés en un tour', '一回合内造成{x}伤害后 +{v} BC', '1ターンに{x}ダメージを与えると +{v} BC'],
    bbdealtfull: ['Barra BB piena dopo {x} danni inflitti in un turno', 'BB gauge full after dealing {x} damage in a turn', 'Barra BB llena tras infligir {x} de daño en un turno', 'Jauge BB pleine après {x} dégâts infligés en un tour', '一回合内造成{x}伤害后BB槽充满', '1ターンに{x}ダメージを与えるとBBゲージ満タン'],
    bbhc: ['+{v} CB una volta per turno se raccoglie {x} o più cristalli cura', '+{v} BC once per turn after collecting {x} HC', '+{v} BC una vez por turno al recoger {x} HC', '+{v} BC une fois par tour en ramassant {x} HC', '每回合收集{x}个HC后 +{v} BC（一次）', '1ターンに1回、HCを{x}個取ると +{v} BC'],
    hpturn: ['Recupera {n} PS a ogni turno{r}', 'Recovers {n} HP every turn{r}', 'Recupera {n} PV cada turno{r}', 'Récupère {n} PV à chaque tour{r}', '每回合回复{n} HP{r}', '毎ターンHPを{n}回復{r}'],
    hpfull: ['Recupera tutti i PS a ogni turno', 'Fully recovers HP every turn', 'Recupera todos los PV cada turno', 'Récupère tous les PV à chaque tour', '每回合完全回复HP', '毎ターンHPを全回復'],
    heal: ['Cura {n} PS{r}', 'Heals {n} HP{r}', 'Cura {n} PV{r}', 'Soigne {n} PV{r}', '回复{n} HP{r}', 'HPを{n}回復{r}'],
    hitheal: ['I danni subiti possono curare: recupera il {n}%{c}', 'Damage taken may heal: recovers {n}%{c}', 'El daño recibido puede curar: recupera el {n}%{c}', 'Les dégâts subis peuvent soigner : récupère {n}%{c}', '受到伤害时回复其{n}%{c}', '受けたダメージの{n}%を回復{c}'],
    drain: ['Assorbe il {n}% dei danni inflitti', 'Absorbs {n}% of damage dealt', 'Absorbe el {n}% del daño infligido', 'Absorbe {n}% des dégâts infligés', '吸收造成伤害的{n}%', '与えたダメージの{n}%を吸収'],
    hpkill: ['Recupera il {n}% dei PS quando sconfigge un nemico', 'Recovers {n}% HP when defeating a foe', 'Recupera el {n}% de los PV al derrotar a un enemigo', 'Récupère {n}% des PV en battant un ennemi', '击败敌人时回复{n}% HP', '敵を倒すとHPを{n}%回復'],
    hpwin: ['Recupera il {n}% dei PS a ogni battaglia vinta', 'Recovers {n}% HP after each battle won', 'Recupera el {n}% de los PV al ganar una batalla', 'Récupère {n}% des PV à chaque combat gagné', '战斗胜利后回复{n}% HP', 'バトル勝利ごとにHPを{n}%回復'],
    dr: ['Danni subiti −{n}%', 'Damage taken −{n}%', 'Daño recibido −{n}%', 'Dégâts subis −{n}%', '受到的伤害 −{n}%', '受けるダメージ −{n}%'],
    drchance: ['{c}% di probabilità di ridurre i danni subiti del {n}%', '{c}% chance to reduce damage taken by {n}%', '{c}% de probabilidad de reducir el daño recibido un {n}%', '{c}% de chances de réduire les dégâts subis de {n}%', '{c}%概率使受到的伤害 −{n}%', '{c}%の確率で受けるダメージ −{n}%'],
    dr1: ['{n}% di probabilità di subire solo 1 danno', '{n}% chance to take only 1 damage', '{n}% de probabilidad de recibir solo 1 de daño', '{n}% de chances de ne subir qu’1 dégât', '{n}%概率仅受到1点伤害', '{n}%の確率で受けるダメージが1になる'],
    drnormal: ['Danni degli attacchi normali subiti −{n}%', 'Damage taken from normal attacks −{n}%', 'Daño recibido de ataques normales −{n}%', 'Dégâts des attaques normales subis −{n}%', '受到的普通攻击伤害 −{n}%', '通常攻撃から受けるダメージ −{n}%'],
    drel: ['Danni da {e} −{n}%', 'Damage from {e} −{n}%', 'Daño de {e} −{n}%', 'Dégâts de {e} −{n}%', '受到的{e}属性伤害 −{n}%', '{e}属性から受けるダメージ −{n}%'],
    drelall: ['Danni da tutti gli elementi −{n}%', 'Damage from all elements −{n}%', 'Daño de todos los elementos −{n}%', 'Dégâts de tous les éléments −{n}%', '受到的全属性伤害 −{n}%', '全属性から受けるダメージ −{n}%'],
    elred: ['Danni da debolezza elementale −{n}%', 'Elemental weakness damage −{n}%', 'Daño por debilidad elemental −{n}%', 'Dégâts de faiblesse élémentaire −{n}%', '属性弱点伤害 −{n}%', '弱点属性のダメージ −{n}%'],
    critred: ['Danni critici subiti −{n}%', 'Critical damage taken −{n}%', 'Daño crítico recibido −{n}%', 'Dégâts critiques subis −{n}%', '受到的暴击伤害 −{n}%', '受けるクリティカルダメージ −{n}%'],
    nocrit: ['Annulla i colpi critici subiti', 'Negates critical damage taken', 'Anula el daño crítico recibido', 'Annule les dégâts critiques subis', '受到的暴击伤害无效', '受けるクリティカルダメージを無効化'],
    noelem: ['Annulla i danni da debolezza elementale', 'Negates elemental weakness damage', 'Anula el daño por debilidad elemental', 'Annule les dégâts de faiblesse élémentaire', '属性弱点伤害无效', '弱点属性のダメージを無効化'],
    dotred: ['Danni aggiuntivi a ogni turno subiti −{n}%', 'Damage over time taken −{n}%', 'Daño por turno recibido −{n}%', 'Dégâts sur la durée subis −{n}%', '受到的持续伤害 −{n}%', '受ける継続ダメージ −{n}%'],
    dmgtaken: ['Danni subiti +{n}%', 'Damage taken +{n}%', 'Daño recibido +{n}%', 'Dégâts subis +{n}%', '受到的伤害 +{n}%', '受けるダメージ +{n}%'],
    guard: ['Quando si difende, danni subiti ancora −{n}%', 'When guarding, damage taken a further −{n}%', 'Al defenderse, daño recibido −{n}% más', 'En se défendant, dégâts subis −{n}% de plus', '防御时受到的伤害额外 −{n}%', 'ガード時の受けるダメージさらに −{n}%'],
    immune: ['Immune a tutte le anomalie di stato', 'Immune to all status ailments', 'Inmune a todos los estados alterados', 'Immunisée contre toutes les altérations', '免疫所有异常状态', '全ての状態異常を無効化'],
    immuneTo: ['Immune a {a}', 'Immune to {a}', 'Inmune a {a}', 'Immunisée contre {a}', '免疫{a}', '{a}を無効化'],
    ailres: ['Resistenza alle anomalie di stato +{n}%', 'Status ailment resistance +{n}%', 'Resistencia a los estados alterados +{n}%', 'Résistance aux altérations +{n}%', '异常状态抗性 +{n}%', '状態異常耐性 +{n}%'],
    ailresTo: ['Resistenza a {a} +{n}%', 'Resistance to {a} +{n}%', 'Resistencia a {a} +{n}%', 'Résistance à {a} +{n}%', '{a}抗性 +{n}%', '{a}耐性 +{n}%'],
    nodebuff: ['Immune alla riduzione di {s}', 'Immune to {s} reduction', 'Inmune a la reducción de {s}', 'Immunisée contre la réduction de {s}', '免疫{s}降低', '{s}低下を無効化'],
    nodefign: ['Annulla gli attacchi che ignorano la DIF', 'Negates DEF-ignoring attacks', 'Anula los ataques que ignoran la DEF', 'Annule les attaques qui ignorent la DÉF', '无视防御效果无效', '防御無視を無効化'],
    ko: ['Resiste a un KO', 'Survives one KO', 'Resiste un KO', 'Résiste à un KO', '抵挡1次KO', 'KOを1回耐える'],
    kon: ['Resiste a {x} KO', 'Survives {x} KOs', 'Resiste {x} KO', 'Résiste à {x} KO', '抵挡{x}次KO', 'KOを{x}回耐える'],
    counter: ['Restituisce il {n}% dei danni subiti', 'Returns {n}% of damage taken', 'Devuelve el {n}% del daño recibido', 'Renvoie {n}% des dégâts subis', '反弹所受伤害的{n}%', '受けたダメージの{n}%を反射'],
    counterail: ['Chi la colpisce può subire {a}{c}', 'Attackers may suffer {a}{c}', 'Quien la golpee puede sufrir {a}{c}', 'Les attaquants peuvent subir {a}{c}', '使攻击者陷入{a}{c}', '攻撃してきた敵に{a}を付与{c}'],
    counterdebuff: ['Chi la colpisce può perdere il {n}% di {s}{t}{c}', 'Attackers may lose {n}% {s}{t}{c}', 'Quien la golpee puede perder un {n}% de {s}{t}{c}', 'Les attaquants peuvent perdre {n}% de {s}{t}{c}', '使攻击者{s} −{n}%{t}{c}', '攻撃してきた敵の{s} −{n}%{t}{c}'],
    atkdebuff: ['Gli attacchi possono ridurre {s} dei nemici del {n}%{t}{c}', 'Attacks may lower foes’ {s} by {n}%{t}{c}', 'Los ataques pueden reducir {s} de los enemigos un {n}%{t}{c}', 'Les attaques peuvent réduire {s} des ennemis de {n}%{t}{c}', '攻击使敌人{s} −{n}%{t}{c}', '攻撃で敵の{s} −{n}%{t}{c}'],
    defign: ['Gli attacchi ignorano la DIF dei nemici', 'Attacks ignore foes’ DEF', 'Los ataques ignoran la DEF de los enemigos', 'Les attaques ignorent la DÉF des ennemis', '攻击无视敌人防御', '敵の防御を無視して攻撃'],
    addel: ['Aggiunge agli attacchi: {e}', 'Adds to attacks: {e}', 'Añade a los ataques: {e}', 'Ajoute aux attaques : {e}', '攻击附加属性：{e}', '攻撃に属性を追加：{e}'],
    addelall: ['Aggiunge tutti gli elementi agli attacchi', 'Adds all elements to attacks', 'Añade todos los elementos a los ataques', 'Ajoute tous les éléments aux attaques', '攻击附加全部属性', '攻撃に全属性を追加'],
    hits: ['Attacchi normali: +{x} colpi per ogni colpo', 'Normal attacks: +{x} hits for each hit', 'Ataques normales: +{x} golpes por cada golpe', 'Attaques normales : +{x} coups par coup', '普通攻击每段 +{x}段', '通常攻撃1ヒットごとに +{x}ヒット'],
    hits1: ['Attacchi normali: +1 colpo per ogni colpo', 'Normal attacks: +1 hit for each hit', 'Ataques normales: +1 golpe por cada golpe', 'Attaques normales : +1 coup par coup', '普通攻击每段 +1段', '通常攻撃1ヒットごとに +1ヒット'],
    hitsd: [' (danni dei colpi in più: {d}%)', ' (extra hit damage: {d}%)', ' (daño de los golpes extra: {d}%)', ' (dégâts des coups en plus : {d}%)', '（追加段伤害：{d}%）', '（追加ヒットのダメージ：{d}%）'],
    hitall: ['Gli attacchi normali colpiscono tutti i nemici', 'Normal attacks hit all foes', 'Los ataques normales golpean a todos los enemigos', 'Les attaques normales touchent tous les ennemis', '普通攻击命中全体敌人', '通常攻撃が敵全体に命中'],
    extraact: ['{n} azioni in più per turno', '{n} extra actions per turn', '{n} acciones extra por turno', '{n} actions de plus par tour', '每回合追加{n}次行动', '1ターンに{n}回追加行動'],
    inflict: ['Gli attacchi possono infliggere {a}{c}', 'Attacks may inflict {a}{c}', 'Los ataques pueden infligir {a}{c}', 'Les attaques peuvent infliger {a}{c}', '攻击附加{a}{c}', '攻撃に{a}を付与{c}'],
    inflictcrit: ['I colpi critici possono infliggere {a}{c}', 'Critical hits may inflict {a}{c}', 'Los golpes críticos pueden infligir {a}{c}', 'Les coups critiques peuvent infliger {a}{c}', '暴击附加{a}{c}', 'クリティカルで{a}を付与{c}'],
    inflictnow: ['Infligge {a}{c}', 'Inflicts {a}{c}', 'Inflige {a}{c}', 'Inflige {a}{c}', '使敌人陷入{a}{c}', '敵に{a}を付与{c}'],
    target: ['Probabilità di essere scelta dai nemici {n}%', 'Chance of being targeted {n}%', 'Probabilidad de ser objetivo {n}%', 'Chances d’être ciblée {n}%', '被敌人选为目标的概率 {n}%', '敵に狙われる確率 {n}%'],
    target0: ['I nemici non la attaccano', 'Foes will not target it', 'Los enemigos no la atacan', 'Les ennemis ne la ciblent pas', '不会被敌人选为目标', '敵に狙われなくなる'],
    startturn: ['Gli effetti di fine turno su {w} partono già a inizio turno', 'End-of-turn effects on {w} activate at the start of the turn', 'Los efectos de fin de turno sobre {w} se activan al inicio del turno', 'Les effets de fin de tour sur {w} s’activent en début de tour', '{w}的回合结束效果改为回合开始时发动', '{w}のターン終了時効果がターン開始時に発動'],
    shield: ['Crea uno scudo da {n} PS', 'Creates a {n} HP shield', 'Crea un escudo de {n} PV', 'Crée un bouclier de {n} PV', '生成{n} HP的护盾', '{n} HPのシールドを展開'],
    shieldel: ['Crea uno scudo di {e} da {n} PS', 'Creates a {n} HP {e} barrier', 'Crea una barrera de {e} de {n} PV', 'Crée une barrière de {e} de {n} PV', '生成{n} HP的{e}属性护盾', '{n} HPの{e}属性バリアを展開'],
    dur: ['{w}: durata {n} turni', '{w}: duration {n} turns', '{w}: duración {n} turnos', '{w} : durée {n} tours', '{w}：持续{n}回合', '{w}：継続{n}ターン'],
    bbrate: ['In Arena, probabilità di usare BB e SBB +{n}%', 'In Arena, BB and SBB activation rate +{n}%', 'En la Arena, probabilidad de usar BB y SBB +{n}%', 'En Arène, chances d’utiliser BB et SBB +{n}%', '竞技场中BB与SBB发动率 +{n}%', 'アリーナでのBB・SBB発動率 +{n}%'],
    stealth: ['Si nasconde: i nemici non la attaccano', 'Stealth: foes cannot target it', 'Sigilo: los enemigos no pueden atacarla', 'Furtivité : les ennemis ne peuvent pas la cibler', '隐身：不会被敌人选为目标', 'ステルス：敵に狙われない'],
    dot: ['Danni a fine turno ai nemici (potenza {p}%){t}', 'Damage to foes at the end of the turn (power {p}%){t}', 'Daño a los enemigos al final del turno (potencia {p}%){t}', 'Dégâts aux ennemis en fin de tour (puissance {p}%){t}', '回合结束时对敌人造成伤害（威力{p}%）{t}', 'ターン終了時に敵へダメージ（威力{p}%）{t}'],
    attack: ['Un attacco in più su un nemico (potenza {p}%)', 'An extra attack on one foe (power {p}%)', 'Un ataque extra a un enemigo (potencia {p}%)', 'Une attaque en plus sur un ennemi (puissance {p}%)', '对单体敌人追加攻击（威力{p}%）', '敵単体に追加攻撃（威力{p}%）'],
    cure: ['Cura le anomalie di stato', 'Cures status ailments', 'Cura los estados alterados', 'Soigne les altérations', '解除异常状态', '状態異常を回復'],
    curedeb: ['Cura le anomalie di stato e le riduzioni di ATT, DIF e REC', 'Cures status ailments and ATK, DEF, REC reductions', 'Cura los estados alterados y las reducciones de ATQ, DEF y REC', 'Soigne les altérations et les réductions d’ATQ, DÉF et REC', '解除异常状态与攻击、防御、回复降低', '状態異常と攻撃・防御・回復低下を解除'],
    evasion: ['Schiva gli attacchi ({n}%)', 'Dodges attacks ({n}%)', 'Esquiva los ataques ({n}%)', 'Esquive les attaques ({n}%)', '闪避攻击（{n}%）', '攻撃を回避（{n}%）'],
    purge: ['Può togliere {to} {w}{c}, solo contro altri giocatori', 'May remove {w} {to}{c}, PvP only', 'Puede quitar {to} {w}{c}, solo contra jugadores', 'Peut retirer {to} {w}{c}, contre des joueurs seulement', '可解除{to}的{w}{c}（仅限PvP）', '{to}の{w}を解除{c}（対人戦のみ）'],
    bcnow: ['+{n} CB subito', '+{n} BC at once', '+{n} BC al instante', '+{n} BC tout de suite', '立即 +{n} BC', '即座に +{n} BC'],
    dr2: ['Danni subiti ancora −{n}%', 'Damage taken a further −{n}%', 'Daño recibido −{n}% más', 'Dégâts subis encore −{n}%', '受到的伤害额外 −{n}%', '受けるダメージさらに −{n}%'],
    velem: ['I nemici subiscono +{n}% di danni elementali{t}', 'Foes take +{n}% elemental damage{t}', 'Los enemigos reciben +{n}% de daño elemental{t}', 'Les ennemis subissent +{n}% de dégâts élémentaires{t}', '敌人受到的属性伤害 +{n}%{t}', '敵が受ける属性ダメージ +{n}%{t}'],
    debuff: ['Riduce {s} dei nemici del {n}%{t}', 'Lowers foes’ {s} by {n}%{t}', 'Reduce {s} de los enemigos un {n}%{t}', 'Réduit {s} des ennemis de {n}%{t}', '敌人{s} −{n}%{t}', '敵の{s} −{n}%{t}'],
    comboall: ['Colpisce tutti i nemici: {h}, potenza {n}%', 'Hits all foes: {h}, power {n}%', 'Golpea a todos los enemigos: {h}, potencia {n}%', 'Frappe tous les ennemis : {h}, puissance {n}%', '攻击全体敌人：{h}，威力{n}%', '敵全体に{h}攻撃（威力{n}%）'],
    combosingle: ['Colpisce un nemico: {h}, potenza {n}%', 'Hits one foe: {h}, power {n}%', 'Golpea a un enemigo: {h}, potencia {n}%', 'Frappe un ennemi : {h}, puissance {n}%', '攻击单体敌人：{h}，威力{n}%', '敵単体に{h}攻撃（威力{n}%）'],
    comborandom: ['Colpisce nemici a caso: {h}, potenza {n}%', 'Hits random foes: {h}, power {n}%', 'Golpea a enemigos al azar: {h}, potencia {n}%', 'Frappe des ennemis au hasard : {h}, puissance {n}%', '随机攻击敌人：{h}，威力{n}%', '敵ランダムに{h}攻撃（威力{n}%）'],
    hits_: ['{n} colpi', '{n} hits', '{n} golpes', '{n} coups', '{n}段', '{n}連'], hit1_: ['1 colpo', '1 hit', '1 golpe', '1 coup', '1段', '1回'],
    morehp_: [' (di più con molti PS)', ' (more with high HP)', ' (más con muchos PV)', ' (plus avec beaucoup de PV)', '（HP越多威力越高）', '（HPが多いほど威力アップ）'],
    onburst: ['Effetto in più di {b}: {w}', 'Extra effect of {b}: {w}', 'Efecto extra de {b}: {w}', 'Effet en plus de {b} : {w}', '{b}附加效果：{w}', '{b}に追加：{w}'],
    ls: ['Si aggiunge all’abilità leader: {w}', 'Added to the Leader Skill: {w}', 'Se añade a la Leader Skill: {w}', 'S’ajoute à la Leader Skill : {w}', '追加至队长技能：{w}', 'リーダースキルに追加：{w}'],
    raid: ['Nel Guild Raid', 'In Guild Raid', 'En Guild Raid', 'En Guild Raid', '公会Raid中', 'ギルドレイドで']
};
const W = {
    recp: [' + {r}% della REC', ' + {r}% REC', ' + {r}% de la REC', ' + {r}% de la REC', ' + 回复的{r}%', ' + 回復の{r}%'],
    kohp: [' e recupera il {h}% dei PS', ' and recovers {h}% HP', ' y recupera el {h}% de los PV', ' et récupère {h}% des PV', '并回复{h}% HP', '、HPを{h}%回復'],
    party: [' (tutta la squadra)', ' (whole squad)', ' (todo el equipo)', ' (toute l’équipe)', '（全队）', '（味方全体）'],
    self: [' (solo su di sé)', ' (self only)', ' (solo a sí misma)', ' (sur elle-même)', '（仅自身）', '（自身のみ）'],
    foes: ['a tutti i nemici', 'from all foes', 'a todos los enemigos', 'à tous les ennemis', '全体敌人', '敵全体'],
    foe: ['a un nemico', 'from one foe', 'a un enemigo', 'à un ennemi', '单体敌人', '敵単体'],
    hp: ['PS', 'HP', 'los PV', 'les PV', 'HP', 'HP'],
    bb: ['barra BB', 'BB gauge', 'la barra BB', 'la jauge BB', 'BB槽', 'BBゲージ'],
    allbb: ['BB', 'BB', 'BB', 'BB', 'BB', 'BB'],
    d_stat: ['Aumenti di ATT, DIF e REC', 'ATK, DEF, REC boosts', 'Mejoras de ATQ, DEF y REC', 'Bonus d’ATQ, DÉF et REC', '攻击、防御、回复提升效果', '攻撃・防御・回復アップ効果'],
    d_dr: ['Riduzioni dei danni', 'Damage reductions', 'Reducciones de daño', 'Réductions de dégâts', '减伤效果', 'ダメージ軽減効果'],
    d_sparkcrit: ['Aumenti dei danni Scintilla e critici', 'Spark and critical damage boosts', 'Mejoras de daño de Chispa y crítico', 'Bonus de dégâts d’Étincelle et critiques', '火花与暴击伤害提升效果', 'スパーク・クリティカルダメージアップ効果'],
    d_dot: ['Danni aggiuntivi a ogni turno subiti', 'Damage over time received', 'Daño por turno recibido', 'Dégâts sur la durée subis', '受到的持续伤害', '受ける継続ダメージ'],
    d_skip: ['Salto del turno subito', 'Turn skip received', 'Salto de turno recibido', 'Saut de tour subi', '受到的跳过回合', '受けるターンスキップ']
};
const PURGE = {
    atkup: ['l’aumento di ATT', 'the ATK boost', 'la mejora de ATQ', 'le bonus d’ATQ', '攻击提升', '攻撃アップ'],
    neg: ['l’immunità a {x}', 'immunity to {x}', 'la inmunidad a {x}', 'l’immunité contre {x}', '{x}免疫', '{x}無効'],
    down: ['riduzione di {x}', '{x} reduction', 'reducción de {x}', 'réduction de {x}', '{x}降低', '{x}低下'],
    sparkred: ['la riduzione dei danni Scintilla', 'Spark damage reduction', 'la reducción de daño de Chispa', 'la réduction des dégâts d’Étincelle', '火花伤害减免', 'スパークダメージ軽減'],
    red: ['la riduzione dei danni da {x}', '{x} damage reduction', 'la reducción de daño de {x}', 'la réduction des dégâts de {x}', '{x}属性减伤', '{x}属性ダメージ軽減'],
    shield: ['lo scudo', 'the shield', 'el escudo', 'le bouclier', '护盾', 'シールド']
};
/* ---------- condizioni (vengono prima dell'effetto) ---------- */
const CO = {
    els: ['Unità di {e}', '{e} units', 'Unidades de {e}', 'Unités de {e}', '{e}属性单位', '{e}属性ユニット'],
    utype: ['Unità di tipo {x}', '{x} type units', 'Unidades de tipo {x}', 'Unités de type {x}', '{x}类型单位', '{x}タイプのユニット'],
    hpFull: ['Con i PS al massimo', 'At full HP', 'Con los PV al máximo', 'Avec les PV au maximum', 'HP全满时', 'HP満タン時'],
    hpAbove: ['Con i PS sopra il {n}%', 'When HP is above {n}%', 'Con los PV por encima del {n}%', 'Avec les PV au-dessus de {n}%', 'HP高于{n}%时', 'HP{n}%以上の時'],
    hpBelow: ['Con i PS sotto il {n}%', 'When HP is below {n}%', 'Con los PV por debajo del {n}%', 'Avec les PV en dessous de {n}%', 'HP低于{n}%时', 'HP{n}%以下の時'],
    bbFull: ['Con la barra BB piena', 'When the BB gauge is full', 'Con la barra BB llena', 'Avec la jauge BB pleine', 'BB槽全满时', 'BBゲージ満タン時'],
    bbOver: ['Con la barra BB sopra il {n}%', 'When the BB gauge is above {n}%', 'Con la barra BB por encima del {n}%', 'Avec la jauge BB au-dessus de {n}%', 'BB槽高于{n}%时', 'BBゲージ{n}%以上の時'],
    bbBelow: ['Con la barra BB sotto il {n}%', 'When the BB gauge is below {n}%', 'Con la barra BB por debajo del {n}%', 'Avec la jauge BB en dessous de {n}%', 'BB槽低于{n}%时', 'BBゲージ{n}%以下の時'],
    firstTurns: ['Nei primi {n} turni', 'For the first {n} turns', 'En los primeros {n} turnos', 'Pendant les {n} premiers tours', '前{n}回合', '最初の{n}ターン'],
    elsCount: ['Con almeno {n} elementi diversi in squadra', 'With {n} or more elements in the squad', 'Con {n} o más elementos en el equipo', 'Avec au moins {n} éléments dans l’équipe', '队伍中有{n}种以上属性时', '{n}属性以上の編成時'],
    dmgTaken: ['Dopo {n} danni subiti in un turno', 'After taking {n} damage in a turn', 'Tras recibir {n} de daño en un turno', 'Après {n} dégâts subis en un tour', '一回合内受到{n}伤害后', '1ターンに{n}ダメージを受けた後'],
    dmgDealt: ['Dopo {n} danni inflitti in un turno', 'After dealing {n} damage in a turn', 'Tras infligir {n} de daño en un turno', 'Après {n} dégâts infligés en un tour', '一回合内造成{n}伤害后', '1ターンに{n}ダメージを与えた後'],
    bcOver: ['Dopo {n} cristalli BB raccolti', 'After collecting {n} BC', 'Tras recoger {n} BC', 'Après {n} BC ramassés', '收集{n}个BC后', 'BCを{n}個取った後'],
    hcOver: ['Dopo {n} cristalli cura raccolti', 'After collecting {n} HC', 'Tras recoger {n} HC', 'Après {n} HC ramassés', '收集{n}个HC后', 'HCを{n}個取った後'],
    sparks: ['Dopo {n} Scintille in un turno', 'After {n} Sparks in a turn', 'Tras {n} Chispas en un turno', 'Après {n} Étincelles en un tour', '一回合内触发{n}次火花后', '1ターンに{n}回スパークした後'],
    guard: ['Quando si difende', 'When guarding', 'Al defenderse', 'En se défendant', '防御时', 'ガード時'],
    crit: ['Con un colpo critico', 'On a critical hit', 'Con un golpe crítico', 'Sur un coup critique', '暴击时', 'クリティカル時'],
    afterOd: ['Dopo aver attivato l’Overdrive', 'After activating Overdrive', 'Tras activar el Overdrive', 'Après l’activation de l’Overdrive', '发动Overdrive后', 'オーバードライブ発動後']
};
const SEP = [', ', ', ', ', ', ', ', '、', '・'];
const COLON = [': ', ': ', ': ', ' : ', '：', '：'];

const elName = e => pick(ELS[e]);
const elList = l => l.map(elName).join(SEP[li()]);
const statList = l => (l.length === 4 ? pick(STATS.all) : l.map(s => (s === 'hp' ? pick(STATS.maxhp) : pick(STATS[s]))).join(SEP[li()]));
const chanceT = c => (c == null || c >= 100 ? '' : fill(pick(CHANCE), { c: num(c) }));
const durT = n => (n ? fill(DUR[li()][n === 1 ? 0 : 1], { n }) : '');
const burstT = b => b.map(x => x.toUpperCase()).join('/');

function condText(f) {
    const c = f.c || {}, out = [], add = (k, o) => out.push(fill(pick(CO[k]), o));
    if (c.gender) out.push(pick(GENDERS[c.gender]).replace(/^./, m => m.toUpperCase()));
    if (c.utype) add('utype', { x: pick(UTYPES[c.utype]) });
    if (c.hpAbove != null) c.hpAbove >= 100 ? add('hpFull') : add('hpAbove', { n: c.hpAbove });
    if (c.hpBelow != null) add('hpBelow', { n: c.hpBelow });
    if (c.bbOver != null) c.bbOver >= 100 ? add('bbFull') : add('bbOver', { n: c.bbOver });
    if (c.bbBelow != null) add('bbBelow', { n: c.bbBelow });
    ['firstTurns', 'elsCount', 'dmgTaken', 'dmgDealt', 'bcOver', 'hcOver', 'sparks'].forEach(k => { if (c[k] != null) add(k, { n: num(c[k]) }); });
    if (c.guard != null) out.push(pick(CO.guard) + chanceT(c.guard));
    if (c.crit != null) out.push(pick(CO.crit) + chanceT(c.crit));
    if (c.afterOd) add('afterOd');
    if (f.els && f.k !== 'addel') add('els', { e: elList(f.els) });
    return out.join(SEP[li()]);
}
function core(f) {
    const n = f.v == null ? '' : range(f.v), c = chanceT(f.chance), T = (k, o) => fill(pick(FX[k]), Object.assign({ n }, o));
    const t = durT(f.turns), s = f.stats ? statList(f.stats) : '', ail = f.ails ? (f.ails.map(a => pick(AILS[a]))).join(SEP[li()]) : '';
    switch (f.k) {
        case 'stat': case 'selfdown': return T(f.k, { s });
        case 'sparkcrit': return T('sparkcrit', { d: num(f.d) });
        case 'sparkvuln': case 'vspark': return T(f.k, { t }) + c;
        case 'velem': case 'debuff': return T(f.k, { t, s }) + c;
        case 'combo': return T('combo' + f.mode, { n: range(f.p), h: f.h === 1 ? pick(FX.hit1_) : fill(pick(FX.hits_), { n: f.h }) }) + (Array.isArray(f.p) ? pick(FX.morehp_) : '');
        case 'sparkred': return f.v >= 100 ? T('sparknull') : T('sparkred');
        case 'bbatk': return T('bbatk', { b: f.b ? burstT(f.b) : pick(W.allbb) });
        case 'elem': return f.de ? T('elemOf', { e: elList(f.de) }) : T('elem');
        case 'hprelstat': return T(f.low ? 'hprellow' : 'hprelstat', { s, a: sign(f.v[0]), b: sign(f.v[1]) });
        case 'relstat': return T('relstat', { s, f: pick(STATS[f.from]) });
        case 'stack': return T(f.dec ? 'stackdec' : 'stack', { s, x: f.n });
        case 'bbtaken': case 'bbhc': return T(f.k, { v: num(f.v), x: num(f.n) });
        case 'bbdealt': return !f.v || f.v >= 40 ? T('bbdealtfull', { x: num(f.n) }) : T('bbdealt', { v: num(f.v), x: num(f.n) });
        case 'hpturn': return f.full ? T('hpfull') : T('hpturn', { r: f.rec ? fill(pick(W.recp), { r: f.rec }) : '' });
        case 'heal': return T('heal', { r: f.rec ? fill(pick(W.recp), { r: f.rec }) : '' });
        case 'hitheal': return T('hitheal', { c });
        case 'drchance': return T('drchance', { c: num(f.chance == null ? 100 : f.chance) });
        case 'drel': return f.de ? T('drel', { e: elList(f.de) }) : T('drelall');
        case 'immune': return f.ails ? T('immuneTo', { a: ail }) : T('immune');
        case 'ailres': return f.ails ? T('ailresTo', { a: ail }) : T('ailres');
        case 'nodebuff': return T('nodebuff', { s }) + (f.v ? ` (${num(f.v)}%)` : '');
        case 'nodefign': return T('nodefign') + (f.v ? ` (${num(f.v)}%)` : '');
        case 'ko': return T(f.n > 1 ? 'kon' : 'ko', { x: f.n }) + (f.hp ? fill(pick(W.kohp), { h: f.hp }) : '') + chanceT(f.v);
        case 'counterail': return T('counterail', { a: ail, c });
        case 'counterdebuff': case 'atkdebuff': return T(f.k, { s, t, c });
        case 'addel': return f.els.length === 6 ? T('addelall') : T('addel', { e: elList(f.els) });
        case 'hits': return T(f.n === 1 ? 'hits1' : 'hits', { x: f.n }) + (f.d ? fill(pick(FX.hitsd), { d: (f.d > 0 ? '+' : '−') + Math.abs(f.d) }) : '');
        case 'inflict': return T(f.on === 'atk' ? 'inflict' : f.on === 'crit' ? 'inflictcrit' : 'inflictnow', { a: ail, c });
        case 'target': return f.v <= -100 ? T('target0') : T('target', { n: f.v < 0 ? '−' + -f.v : '+' + f.v });
        case 'startturn': return T('startturn', { w: f.w.map(x => pick(W[x])).join(SEP[li()]) });
        case 'shield': return f.el ? T('shieldel', { e: elName(f.el) }) : T('shield');
        case 'dur': return T('dur', { w: pick(W['d_' + f.w]), n: (f.v > 0 ? '+' : '−') + Math.abs(f.v) });
        case 'dot': return T('dot', { p: num(f.p), t });
        case 'attack': return T('attack', { p: num(f.p) });
        case 'cure': return T(f.debuffs ? 'curedeb' : 'cure');
        case 'purge': {
            const w = [], neg = f.w.filter(x => /^n_(?!atk|def|rec)/.test(x)).map(x => pick(AILS[x.slice(2)])), down = f.w.filter(x => /^n_(atk|def|rec)down/.test(x)).map(x => pick(STATS[x.slice(2, 5)])), red = f.w.filter(x => /^r_/.test(x)).map(x => elName(x.slice(2)));
            if (neg.length) w.push(fill(pick(PURGE.neg), { x: neg.join(SEP[li()]) }));
            if (down.length) w.push(fill(pick(PURGE.neg), { x: fill(pick(PURGE.down), { x: down.join(SEP[li()]) }) }));
            if (red.length) w.push(fill(pick(PURGE.red), { x: red.join(SEP[li()]) }));
            f.w.forEach(x => { if (PURGE[x] && x !== 'neg' && x !== 'down' && x !== 'red') w.push(pick(PURGE[x])); });
            return T('purge', { to: pick(f.one ? W.foe : W.foes), w: w.join(SEP[li()]), c });
        }
        case 'onburst': return T('onburst', { b: burstT(f.bursts), w: f.fx.map(x => { const z = fxText(x); return li() > 3 ? z : z.replace(/^(\p{Lu})(?=\p{Ll}| (?!%))/u, m => m.toLowerCase()); }).join(li() > 3 ? SEP[li()] : '; ') });
        case 'note': return pick(f.s);
        default: return FX[f.k] ? T(f.k) + c : f.k;
    }
}
function fxText(f) {
    if (!f) return '';
    const cond = condText(f);
    let s = core(f) + (f.dur ? durT(f.dur) : '') + (f.who === 'all' ? pick(W.party) : f.who === 'self' ? pick(W.self) : '');
    if (cond) s = cond + COLON[li()] + s;
    if (f.ls) s = fill(pick(FX.ls), { w: s });
    return s;
}
/* ---------- tipi di sfera (il numero è quello del gioco, e la casella dell'icona) ---------- */
const TYPES = {
    1: ['Statistiche', 'Status Boost', 'Mejora de estadísticas', 'Amélioration des paramètres', '能力提升', 'ステータスアップ'],
    2: ['Critico', 'Critical', 'Críticos', 'Critique', '暴击', 'クリティカル'],
    3: ['Rilascio', 'Drop', 'Obtención', 'Butin', '掉落', 'ドロップ'],
    4: ['Infligge anomalie', 'Status Ailment', 'Estados alterados', 'Inflige des altérations', '附加异常', '状態異常付与'],
    5: ['Protezione dalle anomalie', 'Ailment Resistance', 'Resistencia a estados', 'Résistance aux altérations', '异常抗性', '状態異常耐性'],
    6: ['Barra BB', 'BB Gauge', 'Barra BB', 'Jauge BB', 'BB槽', 'BBゲージ'],
    7: ['Salute', 'HP Recovery', 'Recuperación de PV', 'Récupération de PV', 'HP回复', 'HP回復'],
    8: ['Bersaglio', 'Expose Target', 'Fijación de objetivo', 'Ciblage', '目标', 'ターゲット'],
    9: ['Danno riflesso', 'Damage Reflecting', 'Reflejo de daño', 'Renvoi de dégâts', '伤害反弹', 'ダメージ反射'],
    10: ['Riduzione dei danni', 'Damage Reducing', 'Reducción de daño', 'Réduction de dégâts', '伤害减免', 'ダメージ軽減'],
    11: ['Scintilla', 'Spark', 'Chispas', 'Étincelle', '火花', 'スパーク'],
    12: ['Ignora la difesa', 'Defense Penetrating', 'Ignora defensa', 'Ignore la défense', '无视防御', '防御無視'],
    13: ['Aumento attacco', 'Atk Boosting', 'Aumento de ataque', 'Augmentation d’attaque', '攻击提升', '攻撃アップ'],
    14: ['Speciale', 'Special', 'Especial', 'Spéciale', '特殊', '特殊'],
    99: ['Abilità leader', 'Leader Skill', 'Leader Skill', 'Leader Skill', '队长技能', 'リーダースキル']
};

/* ---------- testi della pagina ---------- */
const UI = {
    title: ['Sfere', 'Spheres', 'Esferas', 'Sphères', '球体', 'スフィア'],
    intro: ['Tutte le sfere delle versioni globale ed europea: effetti, ricette e dove si trovano.', 'Every sphere from the global and European versions: effects, recipes and where to find them.', 'Todas las esferas de las versiones global y europea: efectos, recetas y dónde conseguirlas.', 'Toutes les sphères des versions globale et européenne : effets, recettes et où les trouver.', '国际服与欧洲服的全部球体：效果、配方与获取途径。', 'グローバル版とヨーロッパ版の全スフィア：効果・調合・入手方法。'],
    search: ['Cerca una sfera, un effetto o un materiale', 'Search a sphere, effect or material', 'Busca una esfera, un efecto o un material', 'Cherche une sphère, un effet ou un matériau', '搜索球体、效果或材料', 'スフィア・効果・素材を検索'],
    filters: ['Filtri', 'Filters', 'Filtros', 'Filtres', '筛选', '絞り込み'],
    type: ['Tipo', 'Type', 'Tipo', 'Type', '类型', 'タイプ'],
    rarity: ['Rarità', 'Rarity', 'Rareza', 'Rareté', '稀有度', 'レアリティ'],
    version: ['Versione', 'Version', 'Versión', 'Version', '版本', 'バージョン'],
    all: ['Tutte', 'All', 'Todas', 'Toutes', '全部', 'すべて'],
    vGlobal: ['Globale', 'Global', 'Global', 'Globale', '国际服', 'グローバル'],
    vEurope: ['Europa', 'Europe', 'Europa', 'Europe', '欧洲服', 'ヨーロッパ'],
    vOnlyEu: ['Solo Europa', 'Europe only', 'Solo Europa', 'Europe seulement', '仅欧洲服', 'ヨーロッパ限定'],
    vOnlyGl: ['Solo globale', 'Global only', 'Solo global', 'Globale seulement', '仅国际服', 'グローバル限定'],
    origin: ['Come si ottiene', 'How to get it', 'Cómo se consigue', 'Comment l’obtenir', '获取方式', '入手方法'],
    oCraft: ['Si crea', 'Craftable', 'Se crea', 'Se fabrique', '可合成', '調合できる'],
    oOther: ['Non si crea', 'Not craftable', 'No se crea', 'Ne se fabrique pas', '不可合成', '調合できない'],
    oUnit: ['Usata da un’abilità', 'Used by a skill', 'Usada por una habilidad', 'Utilisée par une compétence', '技能关联', 'スキルで使用'],
    sort: ['Ordina per', 'Sort by', 'Ordenar por', 'Trier par', '排序', '並び替え'],
    sGame: ['Ordine del gioco', 'Game order', 'Orden del juego', 'Ordre du jeu', '游戏顺序', 'ゲーム順'],
    sName: ['Nome', 'Name', 'Nombre', 'Nom', '名称', '名前'],
    sRarity: ['Rarità', 'Rarity', 'Rareza', 'Rareté', '稀有度', 'レアリティ'],
    count: ['{n} sfere', '{n} spheres', '{n} esferas', '{n} sphères', '{n}个球体', '{n}個のスフィア'],
    count1: ['1 sfera', '1 sphere', '1 esfera', '1 sphère', '1个球体', '1個のスフィア'],
    none: ['Nessuna sfera con questi filtri.', 'No spheres match these filters.', 'Ninguna esfera con estos filtros.', 'Aucune sphère avec ces filtres.', '没有符合条件的球体。', '条件に合うスフィアがありません。'],
    reset: ['Togli i filtri', 'Clear filters', 'Quitar filtros', 'Effacer les filtres', '清除筛选', '絞り込みを解除'],
    more: ['Mostra altre sfere', 'Show more spheres', 'Mostrar más esferas', 'Afficher plus de sphères', '显示更多', 'もっと見る'],
    close: ['Chiudi', 'Close', 'Cerrar', 'Fermer', '关闭', '閉じる'],
    back: ['Indietro', 'Back', 'Atrás', 'Retour', '返回', '戻る'],
    prev: ['Sfera precedente', 'Previous sphere', 'Esfera anterior', 'Sphère précédente', '上一个', '前のスフィア'],
    next: ['Sfera successiva', 'Next sphere', 'Esfera siguiente', 'Sphère suivante', '下一个', '次のスフィア'],
    effects: ['Effetti', 'Effects', 'Efectos', 'Effets', '效果', '効果'],
    fxEu: ['Effetti nella versione europea', 'Effects in the European version', 'Efectos en la versión europea', 'Effets dans la version européenne', '欧洲服效果', 'ヨーロッパ版の効果'],
    raidFx: ['In più nel Guild Raid', 'Extra effects in Guild Raid', 'Además en Guild Raid', 'En plus en Guild Raid', '公会Raid额外效果', 'ギルドレイドの追加効果'],
    recipe: ['Come si crea', 'How to craft it', 'Cómo se crea', 'Comment la fabriquer', '合成方法', '調合方法'],
    recipeEu: ['Ricetta nella versione europea', 'Recipe in the European version', 'Receta en la versión europea', 'Recette dans la version européenne', '欧洲服配方', 'ヨーロッパ版のレシピ'],
    karma: ['{n} Karma', '{n} Karma', '{n} Karma', '{n} Karma', '{n} Karma', '{n} カルマ'],
    houseLv: ['Casa delle sfere, livello {n}', 'Sphere House, level {n}', 'Casa de esferas, nivel {n}', 'Maison des sphères, niveau {n}', '球体之家{n}级', 'スフィア屋 レベル{n}'],
    house: ['Casa delle sfere della Città', 'Sphere House in Town', 'Casa de esferas de la Aldea', 'Maison des sphères du Village', '城镇的球体之家', '街のスフィア屋'],
    randall: ['Casa delle sfere di Randall', 'Randall Sphere House', 'Casa de esferas de Randall', 'Maison des sphères de Randall', '兰德尔的球体之家', 'ランドールのスフィア屋'],
    total: ['Tutto quello che serve, dall’inizio', 'Everything you need from scratch', 'Todo lo necesario desde cero', 'Tout ce qu’il faut depuis le début', '从零开始所需全部材料', '一から作る場合に必要なもの'],
    totalKarma: ['{n} Karma in tutto', '{n} Karma in total', '{n} Karma en total', '{n} Karma au total', '共{n} Karma', '合計{n}カルマ'],
    whereMat: ['Tocca un materiale per vedere dove si trova.', 'Tap a material to see where to find it.', 'Toca un material para ver dónde se consigue.', 'Touche un matériau pour voir où le trouver.', '点击材料查看获取途径。', '素材をタップすると入手方法が見られます。'],
    where: ['Dove si trova', 'Where to find it', 'Dónde se consigue', 'Où la trouver', '获取途径', '入手場所'],
    noSrc: ['Non si sa più dove si otteneva.', 'Its origin is no longer known.', 'Ya no se sabe dónde se conseguía.', 'On ne sait plus où elle s’obtenait.', '获取途径不明。', '入手方法は不明です。'],
    unreleased: ['Mai distribuita: è rimasta solo nei dati del gioco.', 'Never released: it only exists in the game data.', 'Nunca publicada: solo existe en los datos del juego.', 'Jamais distribuée : elle n’existe que dans les données du jeu.', '从未推出：仅存在于游戏数据中。', '未実装：ゲームデータにのみ存在します。'],
    unrelTag: ['Mai uscita', 'Unreleased', 'No publicada', 'Jamais sortie', '未推出', '未実装'],
    usedIn: ['Serve per creare', 'Used to craft', 'Sirve para crear', 'Sert à fabriquer', '可用于合成', 'これで作れるもの'],
    units: ['Unità che la usano nella loro abilità', 'Units whose skill uses it', 'Unidades que la usan en su habilidad', 'Unités dont la compétence l’utilise', '技能需要此球体的单位', 'スキルでこのスフィアを使うユニット'],
    lsNote: ['Si può dare solo all’Avatar dell’evocatore, come abilità leader.', 'Only the Summoner Avatar can equip it, as a Leader Skill.', 'Solo puede llevarla el Avatar del invocador, como Leader Skill.', 'Seul l’Avatar de l’invocateur peut l’équiper, comme Leader Skill.', '仅召唤师化身可装备，作为队长技能。', '召喚師アバター専用。リーダースキルとして装備します。'],
    sell: ['Si vende a {n} Zel', 'Sells for {n} Zel', 'Se vende por {n} Zel', 'Se vend {n} Zel', '售价{n} Zel', '売却額 {n}ゼル'],
    two: ['Ogni unità può portare due sfere, di due tipi diversi.', 'Each unit can carry two spheres of different types.', 'Cada unidad puede llevar dos esferas de tipos distintos.', 'Chaque unité peut porter deux sphères de types différents.', '每个单位可装备两个不同类型的球体。', '各ユニットは違うタイプのスフィアを2つ装備できます。'],
    allMissions: ['tutte le missioni', 'all quests', 'todas las misiones', 'toutes les missions', '所有关卡', '全クエスト'],
    manyPlaces: ['in tutta la zona', 'across the whole area', 'en toda la zona', 'dans toute la zone', '整个区域', 'エリア全体'],
    openStory: ['Apri la zona nella Storia', 'Open the area in Story', 'Abrir la zona en Historia', 'Ouvrir la zone dans l’Histoire', '在剧情中打开', 'ストーリーで開く'],
    material: ['Materiale', 'Material', 'Material', 'Matériau', '材料', '素材'],
    evomat: ['Materiale per evolvere', 'Evolution material', 'Material de evolución', 'Matériau d’évolution', '进化材料', '進化素材'],
    // finestra delle sfere nella squadra
    tEmpty: ['Posto vuoto', 'Empty slot', 'Hueco vacío', 'Emplacement vide', '空栏位', '空きスロット'],
    tPick: ['Scegli una sfera dall’elenco', 'Choose a sphere from the list', 'Elige una esfera de la lista', 'Choisis une sphère dans la liste', '从列表中选择球体', 'リストからスフィアを選択'],
    tRemove: ['Togli', 'Remove', 'Quitar', 'Retirer', '取下', '外す'],
    tAuto: ['Automatico', 'Automatic', 'Automático', 'Automatique', '自动', '自動'],
    tNone: ['Togli tutte', 'Remove all', 'Quitar todas', 'Tout retirer', '全部取下', 'すべて外す'],
    tAutoNote: ['Per ora ci sono quelle che servono alle sue abilità.', 'For now it carries the ones its skills need.', 'Por ahora lleva las que necesitan sus habilidades.', 'Pour l’instant, elle porte celles que demandent ses compétences.', '目前已装备其技能所需的球体。', '現在はスキルに必要なスフィアを装備しています。'],
    tNeeds: ['Le sue abilità chiedono', 'Its skills need', 'Sus habilidades piden', 'Ses compétences demandent', '技能所需球体', 'スキルに必要なスフィア'],
    tOfType: ['una sfera di tipo «{x}»', 'any {x} sphere', 'una esfera de tipo «{x}»', 'une sphère de type « {x} »', '任意“{x}”类型球体', '「{x}」タイプのスフィア'],
    tSearch: ['Nome o effetto', 'Name or effect', 'Nombre o efecto', 'Nom ou effet', '名称或效果', '名前・効果'],
    tOn: ['Equipaggiata', 'Equipped', 'Equipada', 'Équipée', '已装备', '装備中'],
    tSame: ['Stesso tipo: prende il posto di {x}', 'Same type: replaces {x}', 'Mismo tipo: sustituye a {x}', 'Même type : remplace {x}', '同类型：将替换{x}', '同じタイプ：{x}と入れ替え'],
    loading: ['Carico le sfere…', 'Loading spheres…', 'Cargando esferas…', 'Chargement des sphères…', '正在加载…', '読み込み中…'],
    error: ['Le sfere non si sono caricate. Controlla la connessione e riprova.', 'The spheres could not be loaded. Check your connection and try again.', 'No se han podido cargar las esferas. Revisa la conexión e inténtalo de nuevo.', 'Les sphères n’ont pas pu être chargées. Vérifie ta connexion et réessaie.', '加载失败，请检查网络后重试。', '読み込めませんでした。通信環境を確認してもう一度お試しください。'],
    retry: ['Riprova', 'Try again', 'Reintentar', 'Réessayer', '重试', '再試行']
};

/* ---------- dove si trovano ---------- */
const SRC = {
    hall: ['Sala degli scambi: {n} punti merito', 'Exchange Hall: {n} Merit Points', 'Sala de intercambios: {n} puntos de mérito', 'Hall des échanges : {n} points de mérite', '兑换所：{n}功绩点', '交換所：{n}メリットポイント'],
    hall0: ['Sala degli scambi (punti merito)', 'Exchange Hall (Merit Points)', 'Sala de intercambios (puntos de mérito)', 'Hall des échanges (points de mérite)', '兑换所（功绩点）', '交換所（メリットポイント）'],
    ach: ['Traguardi: {n} punti merito accumulati', 'Achievements: {n} Merit Points accumulated', 'Logros: {n} puntos de mérito acumulados', 'Succès : {n} points de mérite cumulés', '成就：累计{n}功绩点', '実績：累計{n}メリットポイント'],
    tp: ['Traguardi: {n} punti allenamento raccolti', 'Achievements: {n} Training Points collected', 'Logros: {n} puntos de entrenamiento', 'Succès : {n} points d’entraînement', '成就：累计{n}训练点', '実績：累計{n}トレーニングポイント'],
    plv: ['Traguardi: livello giocatore {n}', 'Achievements: player level {n}', 'Logros: nivel de jugador {n}', 'Succès : niveau de joueur {n}', '成就：玩家等级{n}', '実績：プレイヤーレベル{n}'],
    ghall: ['Sala degli scambi della gilda: {n} gettoni gilda', 'Guild Exchange Hall: {n} Guild Tokens', 'Sala de intercambios del gremio: {n} fichas de gremio', 'Hall des échanges de guilde : {n} jetons de guilde', '公会兑换所：{n}公会代币', 'ギルド交換所：{n}ギルドトークン'],
    ghall0: ['Sala degli scambi della gilda', 'Guild Exchange Hall', 'Sala de intercambios del gremio', 'Hall des échanges de guilde', '公会兑换所', 'ギルド交換所'],
    baz: ['Bazar degli eventi, {x}: {n} {u}', 'Event Bazaar, {x}: {n} {u}', 'Bazar de eventos, {x}: {n} {u}', 'Bazar des événements, {x} : {n} {u}', '活动集市“{x}”：{n} {u}', 'イベントバザー「{x}」：{n} {u}'],
    baz1: ['Bazar degli eventi, {x}', 'Event Bazaar, {x}', 'Bazar de eventos, {x}', 'Bazar des événements, {x}', '活动集市“{x}”', 'イベントバザー「{x}」'],
    baz2: ['Bazar degli eventi: {n} {u}', 'Event Bazaar: {n} {u}', 'Bazar de eventos: {n} {u}', 'Bazar des événements : {n} {u}', '活动集市：{n} {u}', 'イベントバザー：{n} {u}'],
    baz0: ['Bazar degli eventi', 'Event Bazaar', 'Bazar de eventos', 'Bazar des événements', '活动集市', 'イベントバザー'],
    tokens: ['gettoni', 'tokens', 'fichas', 'jetons', '代币', 'トークン'],
    colo: ['Colosseo: livello {s}, forziere {c}, {n} punti', 'Colosseum: stage {s}, {c} chest, {n} CBP', 'Coliseo: fase {s}, cofre {c}, {n} puntos', 'Colisée : étape {s}, coffre {c}, {n} points', '斗技场：第{s}关，{c}宝箱，{n}点', '闘技場：ステージ{s}、{c}の宝箱、{n}ポイント'],
    colo0: ['Colosseo', 'Colosseum', 'Coliseo', 'Colisée', '斗技场', '闘技場'],
    arena: ['Arena: raggiungi il grado {x}', 'Arena: reach the {x} rank', 'Arena: alcanza el rango {x}', 'Arène : atteins le rang {x}', '竞技场：达到{x}段位', 'アリーナ：ランク「{x}」に到達'],
    arena0: ['Premi dell’Arena', 'Arena rewards', 'Premios de la Arena', 'Récompenses de l’Arène', '竞技场奖励', 'アリーナ報酬'],
    chal: ['Arena delle sfide{s}: premio di classifica{x}{r}', 'Challenge Arena{s}: ranking reward{x}{r}', 'Arena de desafíos{s}: premio de clasificación{x}{r}', 'Arène des défis{s} : récompense de classement{x}{r}', '挑战竞技场{s}：排名奖励{x}{r}', 'チャレンジアリーナ{s}：ランキング報酬{x}{r}'],
    fh: ['Frontier Hunter: grado cacciatore {n}', 'Frontier Hunter: Hunter Rank {n}', 'Frontier Hunter: rango de cazador {n}', 'Frontier Hunter : rang de chasseur {n}', 'Frontier Hunter：猎人等级{n}', 'フロンティアハンター：ハンターランク{n}'],
    fhr: ['Frontier Hunter: premi della stagione', 'Frontier Hunter: season rewards', 'Frontier Hunter: premios de temporada', 'Frontier Hunter : récompenses de saison', 'Frontier Hunter：赛季奖励', 'フロンティアハンター：シーズン報酬'],
    gate: ['Frontier Gate, {x}{d}', 'Frontier Gate, {x}{d}', 'Frontier Gate, {x}{d}', 'Frontier Gate, {x}{d}', 'Frontier Gate“{x}”{d}', 'フロンティアゲート「{x}」{d}'],
    gn: [': {n} punti', ': {n} points', ': {n} puntos', ' : {n} points', '：{n}分', '：{n}ポイント'],
    gfl: [': piano {n}', ': floor {n}', ': piso {n}', ' : étage {n}', '：第{n}层', '：{n}階'],
    gst: [': livello {n}', ': stage {n}', ': fase {n}', ' : étape {n}', '：第{n}关', '：ステージ{n}'],
    spire: ['Frontier Spire: supera il settore {n}', 'Frontier Spire: clear sector {n}', 'Frontier Spire: supera el sector {n}', 'Frontier Spire : termine le secteur {n}', 'Frontier Spire：通过第{n}区', 'フロンティアスパイア：セクター{n}クリア'],
    spire0: ['Frontier Spire', 'Frontier Spire', 'Frontier Spire', 'Frontier Spire', 'Frontier Spire', 'フロンティアスパイア'],
    rift: ['Frontier Rift, {x}', 'Frontier Rift, {x}', 'Frontier Rift, {x}', 'Frontier Rift, {x}', 'Frontier Rift“{x}”', 'フロンティアリフト「{x}」'],
    rift0: ['Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'Frontier Rift', 'フロンティアリフト'],
    graid: ['Guild Raid{s}: forziere di classifica{r}', 'Guild Raid{s}: ranking chest{r}', 'Guild Raid{s}: cofre de clasificación{r}', 'Guild Raid{s} : coffre de classement{r}', '公会Raid{s}：排名宝箱{r}', 'ギルドレイド{s}：ランキング宝箱{r}'],
    season: [', stagione {n}', ', season {n}', ', temporada {n}', ', saison {n}', '第{n}赛季', ' シーズン{n}'],
    rank: [' (posizioni {r})', ' (ranks {r})', ' (puestos {r})', ' (places {r})', '（第{r}名）', '（{r}位）'],
    top: [' (primi {r})', ' (top {r})', ' (mejores {r})', ' (premiers {r})', '（前{r}）', '（上位{r}）'],
    show: ['Torneo {x}{s}{r}', '{x}{s}{r}', 'Torneo {x}{s}{r}', 'Tournoi {x}{s}{r}', '{x}{s}{r}', '{x}{s}{r}'],
    showk: [': grado {k}', ': {k} rank', ': rango {k}', ' : rang {k}', '：{k}段位', '：ランク「{k}」'],
    showdown: ['a premi', 'Tournament', 'con premios', 'à récompenses', '锦标赛', 'トーナメント'],
    slots: ['Slot machine e giri giornalieri', 'Slots and daily spins', 'Tragaperras y giros diarios', 'Machines à sous et tirages quotidiens', '老虎机与每日抽奖', 'スロット・デイリースピン'],
    lvl: ['Campagna per salire di livello: livello {n}', 'Level Up Campaign: level {n}', 'Campaña de subida de nivel: nivel {n}', 'Campagne de montée de niveau : niveau {n}', '升级活动：{n}级', 'レベルアップキャンペーン：レベル{n}'],
    bp: ['Punti Brave: {n} punti', 'Brave Points: {n} points', 'Puntos Brave: {n} puntos', 'Points Brave : {n} points', 'Brave点数：{n}点', 'ブレイブポイント：{n}ポイント'],
    bp0: ['Punti Brave (compiti giornalieri)', 'Brave Points (daily tasks)', 'Puntos Brave (tareas diarias)', 'Points Brave (tâches quotidiennes)', 'Brave点数（每日任务）', 'ブレイブポイント（デイリータスク）'],
    town: ['Città: raccolta {w}', 'Town: harvesting {w}', 'Aldea: recolecta {w}', 'Village : récolte {w}', '城镇：在{w}采集', '街：{w}で採取'],
    raid: ['Raid{r}: {x}', 'Raid{r}: {x}', 'Raid{r}: {x}', 'Raid{r} : {x}', 'Raid{r}：{x}', 'レイド{r}：{x}'],
    raid0: ['Missioni dei Raid', 'Raid missions', 'Misiones de Raid', 'Missions de Raid', 'Raid关卡', 'レイドミッション'],
    relics: ['Vortice: Reliquie ostili{l}', 'Vortex: Hostile Relics{l}', 'Vórtice: Reliquias hostiles{l}', 'Vortex : Reliques hostiles{l}', '漩涡：敌意遗物{l}', 'ボルテックス：敵意の遺物{l}'],
    vortex: ['Vortice: {x}', 'Vortex: {x}', 'Vórtice: {x}', 'Vortex : {x}', '漩涡：{x}', 'ボルテックス：{x}'],
    lv: [', livello {n}', ', level {n}', ', nivel {n}', ', niveau {n}', '{n}级', ' レベル{n}'],
    first: ['Premio al primo completamento: {x}', 'First clear reward: {x}', 'Premio al completar por primera vez: {x}', 'Récompense de première réussite : {x}', '首次通关奖励：{x}', '初回クリア報酬：{x}'],
    pct: ['Premio per aver completato al {n}%: {x}', '{n}% completion reward: {x}', 'Premio por completar al {n}%: {x}', 'Récompense pour {n}% d’avancement : {x}', '完成度{n}%奖励：{x}', '達成率{n}%の報酬：{x}'],
    gq: ['Grande missione: {x}', 'Grand Quest: {x}', 'Gran misión: {x}', 'Grande Quête : {x}', '大型任务：{x}', 'グランドクエスト：{x}'],
    ev: ['Evento: {x}', 'Event: {x}', 'Evento: {x}', 'Événement : {x}', '活动：{x}', 'イベント：{x}'],
    login: ['Regalo: {x}', 'Gift: {x}', 'Regalo: {x}', 'Cadeau : {x}', '赠送：{x}', 'プレゼント：{x}'],
    promo: ['Regali, promozioni e pacchetti', 'Giveaways, promotions and bundles', 'Regalos, promociones y paquetes', 'Cadeaux, promotions et offres', '赠送、促销与礼包', 'プレゼント・キャンペーン・パック'],
    gift: ['Regali degli amici', 'Gifts from friends', 'Regalos de amigos', 'Cadeaux des amis', '好友赠礼', 'フレンドからのギフト'],
    arc: ['Negozio dell’Arco dell’evocatore: {n} gemme', 'Summoner Arc shop: {n} gems', 'Tienda del Arco del invocador: {n} gemas', 'Boutique de l’Arc de l’invocateur : {n} gemmes', '召唤师之弧商店：{n}宝石', '召喚師アークのショップ：ジェム{n}個'],
    multi: ['Multi Battle: {n} medaglie', 'Multi Battle: {n} medals', 'Multi Battle: {n} medallas', 'Multi Battle : {n} médailles', 'Multi Battle：{n}奖章', 'マルチバトル：メダル{n}枚'],
    map: ['{x}', '{x}', '{x}', '{x}', '{x}', '{x}'],
    all: ['In tutte le zone di {x}', 'All areas of {x}', 'En todas las zonas de {x}', 'Dans toutes les zones de {x}', '{x}全区域', '{x}の全エリア'],
    coll: ['Premio per aver raccolto: {x}', 'Reward for collecting: {x}', 'Premio por reunir: {x}', 'Récompense pour avoir réuni : {x}', '集齐奖励：{x}', '収集報酬：{x}'],
    no: ['Non si può ottenere', 'Cannot be obtained', 'No se puede conseguir', 'Impossible à obtenir', '无法获取', '入手不可']
};
const FLAG = {
    rec: [' (una volta sola, per riaverla se l’hai venduta)', ' (once only, to get it back if you sold it)', ' (una sola vez, para recuperarla si la vendiste)', ' (une seule fois, pour la récupérer si tu l’as vendue)', '（仅限一次，用于误售后找回）', '（1回限り、売却してしまった時の再入手用）'],
    once: [' (una volta sola)', ' (once only)', ' (una sola vez)', ' (une seule fois)', '（仅限一次）', '（1回限り）'],
    month: [' (ogni mese)', ' (every month)', ' (cada mes)', ' (chaque mois)', '（每月）', '（毎月）'],
    week: [' (ogni 7 giorni)', ' (every 7 days)', ' (cada 7 días)', ' (tous les 7 jours)', '（每7天）', '（7日ごと）'],
    lim: [' (solo durante gli eventi)', ' (during events only)', ' (solo durante los eventos)', ' (pendant les événements seulement)', '（仅限活动期间）', '（イベント期間限定）']
};
const CHEST = { r: ['rosso', 'red', 'rojo', 'rouge', '红色', '赤'], b: ['blu', 'blue', 'azul', 'bleu', '蓝色', '青'], g: ['verde', 'green', 'verde', 'vert', '绿色', '緑'], y: ['giallo', 'yellow', 'amarillo', 'jaune', '黄色', '黄'], p: ['viola', 'purple', 'morado', 'violet', '紫色', '紫'], w: ['bianco', 'white', 'blanco', 'blanc', '白色', '白'], k: ['nero', 'black', 'negro', 'noir', '黑色', '黒'], o: ['oro', 'gold', 'dorado', 'doré', '金色', '金'], s: ['argento', 'silver', 'plateado', 'argenté', '银色', '銀'], n: ['arcobaleno', 'rainbow', 'arcoíris', 'arc-en-ciel', '彩虹', '虹'] };
const TOWN = { mountain: ['sulla montagna', 'on the mountain', 'en la montaña', 'à la montagne', '山地', '山'], river: ['al fiume', 'at the river', 'en el río', 'à la rivière', '河流', '川'], farm: ['nella fattoria', 'at the farm', 'en la granja', 'à la ferme', '农场', '畑'], forest: ['nella foresta', 'in the forest', 'en el bosque', 'dans la forêt', '森林', '森'] };

// nome in una lingua: elenco [it, en, es, fr, ja]; se manca resta quello inglese
const NAME_AT = [0, 1, 2, 3, -1, 4];
const nameOf = n => { const i = NAME_AT[li()]; return (i >= 0 && n[i]) || n[1]; };
const xOf = x => (Array.isArray(x) ? (x[li()] || x[1]) : x);

function srcText(s) {
    const n = s.n == null ? '' : Array.isArray(s.n) ? s.n.map(num).join(SEP[li()]) : num(s.n), x = s.x ? xOf(s.x) : '';
    const T = (k, o) => fill(pick(SRC[k]), Object.assign({ n, x }, o)), F = s.f && FLAG[s.f] ? pick(FLAG[s.f]) : '';
    const season = s.s ? fill(pick(SRC.season), { n: s.s }) : '';
    const rank = r => (!r ? '' : /top/i.test(r) ? fill(pick(SRC.top), { r: r.replace(/top\s*/i, '') }) : /^[\d~\s.,%-]+$/.test(r) ? fill(pick(SRC.rank), { r: r.replace('~', '–') }) : ` (${r})`);
    switch (s.t) {
        case 'hall': return (n ? T('hall') : T('hall0')) + F;
        case 'ghall': return (n ? T('ghall') : T('ghall0')) + F;
        case 'baz': { const u = s.u || pick(SRC.tokens); return (x && n ? T('baz', { u }) : x ? T('baz1') : n ? T('baz2', { u }) : T('baz0')) + F; }
        case 'colo': return s.s ? T('colo', { s: s.s, c: pick(CHEST[s.c] || [s.c]) }) + (s.q ? ` ×${s.q}` : '') : T('colo0');
        case 'arena': return x ? T('arena') : T('arena0');
        case 'chal': return T('chal', { s: season, x: x ? ', ' + x : '', r: rank(s.r) });
        case 'gate': return T('gate', { d: s.n ? fill(pick(SRC.gn), { n }) : s.fl ? fill(pick(SRC.gfl), { n: s.fl }) : s.st ? fill(pick(SRC.gst), { n: s.st }) : '' });
        case 'spire': return n ? T('spire') : T('spire0');
        case 'rift': return x ? T('rift') : T('rift0');
        case 'graid': return T('graid', { s: season, r: rank(s.r) });
        case 'show': return T('show', { x: x || pick(SRC.showdown), s: season, r: s.k ? fill(pick(SRC.showk), { k: s.k }) : rank(s.r) });
        case 'bp': return n ? T('bp') : T('bp0');
        case 'town': return T('town', { w: pick(TOWN[s.w] || [s.w]) });
        case 'raid': return x ? T('raid', { r: s.rc ? ' RC' + s.rc : '', x: x + (s.b && s.b !== x ? ` (${s.b})` : '') }) : T('raid0');
        case 'relics': return T('relics', { l: n ? fill(pick(SRC.lv), { n }) : '' });
        case 'gq': return x ? T('gq') : T('gq').replace(/\s*[:：]\s*$/, '');
        case 'fhr': return T('fhr');
        default: return SRC[s.t] ? T(s.t) + F : x;
    }
}

/* ---------- quale sfera chiede un'abilità ("when X is equipped") ----------
   text = la parte di frase prima di "equipped"; db = i dati delle sfere.
   Torna { ids: [sfere], types: [tipi] }: basta averne una. */
const REQ_ALIAS = { 'unyielding sprit': 'unyielding spirit', 'noble s wedding ring': 'noblesse s wedding ring', 'grail': 'the grail', 'salvation': 'vellum of salvation', 'brilliance': 'vellum of brilliance', 'mk 2': 'excelsior chip mk 2', 'mk 3': 'excelsior chip mk 3', 'dark agl 45': 'dark agl 45 colt', 'grader 2043 45': 'grader 2043 45' };
const REQ_TYPE = [[/^(?:atk|attack) boost/, 13], [/^damage reducing/, 10], [/^bb gauge/, 6], [/^status boost/, 1], [/^status ailments? resist/, 5], [/^spark/, 11], [/^hp recovery/, 7], [/^crit/, 2], [/^drop/, 3]];
const plain = s => String(s).normalize('NFKD').replace(/[’']/g, ' ').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let reqIndex = null, reqDb = null;
const reqCache = new Map();
function condReq(text, db) {
    if (reqDb !== db) { reqDb = db; reqIndex = new Map(); reqCache.clear(); Object.keys(db).forEach(id => { const k = plain(db[id].n[1]); if (!reqIndex.has(k)) reqIndex.set(k, id); }); }
    const key = String(text);
    if (reqCache.has(key)) return reqCache.get(key);
    const ids = [], types = [];
    const find = t => {
        let k = plain(t);
        const tries = [k, k.replace(/^(?:a|an|or|either|one of the|the|when|if) /, ''), k.replace(/^(?:a|an|the) /, '').replace(/ (?:sphere|spheres)$/, '')];
        for (const q of tries) { const id = reqIndex.get(q) || (REQ_ALIAS[q] && reqIndex.get(REQ_ALIAS[q])); if (id) { if (!ids.includes(id)) ids.push(id); return true; } }
        k = tries[1];
        const fam = k.match(/^(siegfried|sergio|julia|apex)(?: spheres?)?$/);
        if (fam) { Object.keys(db).forEach(id => { if (plain(db[id].n[1]).split(' ')[0] === fam[1] && db[id].e) ids.push(id); }); return true; }
        const ty = (/sphere|type/.test(k) || /^(?:atk boosting|damage reducing|status boosting)$/.test(k)) && REQ_TYPE.find(r => r[0].test(k));
        if (ty) { if (!types.includes(ty[1])) types.push(ty[1]); return true; }
        return false;
    };
    if (!find(key)) key.split(/\s+(?:or|and)\s+|,\s*|\//).forEach(p => p.trim() && find(p));
    const out = { ids, types };
    reqCache.set(key, out);
    return out;
}
const reqMet = (req, equipped, db) => equipped.some(id => id && (req.ids.includes(id) || (db[id] && req.types.includes(db[id].t))));

/* effetti raggruppati: quelli con la stessa condizione stanno sotto la stessa riga */
const DROP_KINDS = { bcdrop: ['cristalli BB', 'BC', 'BC', 'BC', 'BC', 'BC'], hcdrop: ['cristalli cura', 'HC', 'HC', 'HC', 'HC', 'HC'], itemdrop: ['oggetti', 'items', 'objetos', 'objets', '道具', 'アイテム'], zel: ['Zel', 'Zel', 'Zel', 'Zel', 'Zel', 'ゼル'], karma: ['Karma', 'Karma', 'Karma', 'Karma', 'Karma', 'カルマ'] };
const DROPS = ['Rilascio di {w} +{n}%', '{w} drop rate +{n}%', 'Obtención de {w} +{n}%', 'Taux d’apparition ({w}) +{n}%', '{w}掉落率 +{n}%', '{w}出現率 +{n}%'];
function fxGroups(list) {
    const out = [];
    (list || []).forEach(f => {
        const cond = condText(f) + (f.ls ? '|ls' : '');
        let g = out.find(x => x.key === cond);
        if (!g) { g = { key: cond, cond: condText(f), ls: !!f.ls, items: [], fx: [] }; out.push(g); }
        g.fx.push(f);
    });
    out.forEach(g => {
        const drops = {};
        g.fx.forEach(f => {
            if (DROP_KINDS[f.k] && !f.dur) { const k = f.v; if (!drops[k]) { drops[k] = { at: g.items.length, w: [] }; g.items.push(null); } drops[k].w.push(pick(DROP_KINDS[f.k])); return; }
            g.items.push(core(f) + (f.dur ? durT(f.dur) : '') + (f.who === 'all' ? pick(W.party) : f.who === 'self' ? pick(W.self) : ''));
        });
        Object.keys(drops).forEach(k => { const d = drops[k]; g.items[d.at] = fill(pick(DROPS), { w: d.w.join(SEP[li()]), n: num(+k) }); });
    });
    return out;
}
const lsWord = () => pick(['Si aggiunge all’abilità leader', 'Added to the Leader Skill', 'Se añade a la Leader Skill', 'S’ajoute à la Leader Skill', '追加至队长技能', 'リーダースキルに追加']);
// tutto in una riga sola (per le schede dell'elenco e la finestra della squadra)
const fxLine = list => fxGroups(list).map(g => (g.ls ? lsWord() + COLON[li()] : '') + (g.cond ? g.cond + COLON[li()] : '') + g.items.join(' · ')).join(' · ');
const ui = (k, o) => fill(pick(UI[k]), o);
const typeName = t => pick(TYPES[t] || ['?']);

return { LANGS, lang, li, pick, fill, num, range, fxText, STATS, ELS, AILS, UTYPES , TYPES, UI, ui, typeName, srcText, nameOf, xOf, fxGroups, fxLine, condText, lsWord, condReq, reqMet, SEP };
})();
