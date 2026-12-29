/* ==========================================================================
   DUAL BRAVE BURST: testi (6 lingue), regole e icone
   Usato dalla scheda delle unità (Units/assets/main.js) e dalle battaglie (Team/assets/team.js):
   lo caricano loro quando serve, non va messo nelle pagine.
   I dati (coppie, colpi, effetti) stanno in data/unit-dbb.json.
   Testi nell'ordine: it, en, es, fr, zh-CN, ja.
   ========================================================================== */
window.BFDBB = window.BFDBB || (() => {
const DBB_LANGS = ['it', 'en', 'es', 'fr', 'zh-CN', 'ja'];
const dbbLang = () => (window.SiteLang && window.SiteLang.get()) || 'it';
const DBB_COST = [7, 7, 7, 6, 6, 5];                    // Frammenti di sinergia per livello di legame
const DBB_COST_STEAM = [2, 2, 2, 1, 1, 0];              // la sinergia Steam costa meno...
const DBB_BONUS = [250, 300, 350, 400, 450, 500];       // bonus di danno per livello di legame
const DBB_BONUS_STEAM = [0, 25, 50, 75, 100, 125];      // ...e fa meno danni
const DBB_ELEMENT_ORDER = ['fire', 'water', 'earth', 'thunder', 'light', 'dark'];
const DBB_AILMENT_ORDER = ['poison', 'weak', 'sick', 'injury', 'curse', 'paralysis'];

const DBB_TEXTS = {
    partners: ['Scegli il compagno di legame', 'Choose the bond partner', 'Elige el compañero de vínculo', 'Choisis le partenaire de lien', '选择羁绊伙伴', '絆の相手を選択'],
    level: ['Livello di legame', 'Bond level', 'Nivel de vínculo', 'Niveau de lien', '羁绊等级', '絆レベル'],
    max: ['max', 'max', 'máx.', 'max', '最高', '最大'],
    ty_o: ['Attacco', 'Attack', 'Ataque', 'Attaque', '攻击', '攻撃'],
    ty_ho: ['Cura e attacco', 'Healing and attack', 'Curación y ataque', 'Soin et attaque', '治疗与攻击', '回復・攻撃'],
    ty_so: ['Supporto e attacco', 'Support and attack', 'Apoyo y ataque', 'Soutien et attaque', '辅助与攻击', '補助・攻撃'],
    cost: ['Frammenti di sinergia', 'Synergy Shards', 'Fragmentos de sinergia', 'Fragments de synergie', '协力碎片', 'シナジーシャード'],
    hits: ['Colpi', 'Hits', 'Golpes', 'Coups', '连击数', 'ヒット数'],
    damage: ['Danno', 'Damage', 'Daño', 'Dégâts', '伤害', 'ダメージ'],
    bonus: ['Bonus di legame', 'Bond bonus', 'Bonus de vínculo', 'Bonus de lien', '羁绊加成', '絆ボーナス'],
    crit: ['Critico', 'Critical', 'Crítico', 'Critique', '暴击', 'クリティカル'],
    effects: ['Effetti', 'Effects', 'Efectos', 'Effets', '效果', '効果'],
    synergy: ['Sinergia elementale', 'Elemental Synergy', 'Sinergia elemental', 'Synergie élémentaire', '元素协力', '属性シナジー'],
    bonded: ['In Overdrive può usare anche', 'In Overdrive it can also use', 'En Overdrive también puede usar', 'En Overdrive, elle peut aussi utiliser', 'Overdrive中还可使用', 'オーバードライブ中に使える技'],
    fromLv: ['dal livello {n}', 'from level {n}', 'desde el nivel {n}', 'dès le niveau {n}', '{n}级解锁', 'レベル{n}で解放'],
    reqTo: ['Per arrivare al livello {n}', 'To reach level {n}', 'Para llegar al nivel {n}', 'Pour atteindre le niveau {n}', '升至{n}级所需', 'レベル{n}に必要なもの'],
    reqUnlock: ['Per sbloccare il legame', 'To unlock the bond', 'Para desbloquear el vínculo', 'Pour débloquer le lien', '解锁羁绊所需', '絆の解放に必要なもの'],
    reqUnlockNote: [
        'Un golem dello stesso elemento va fuso in ognuna delle due unità, che devono essere al livello massimo e con gli SP sbloccati.',
        'Fuse a golem of the same element into each of the two units, which must be at max level with SP unlocked.',
        'Fusiona un gólem del mismo elemento en cada una de las dos unidades, que deben estar al nivel máximo y con los SP desbloqueados.',
        'Fusionne un golem du même élément dans chacune des deux unités, qui doivent être au niveau maximum avec les SP débloqués.',
        '两个单位各需融合一个同属性魔像，且必须满级并已解锁SP。',
        '2体それぞれに同じ属性のゴーレムを合成します。最大レベルでSPが解放済みであることが条件です。'
    ],
    turn1: ['1 turno', '1 turn', '1 turno', '1 tour', '1回合', '1ターン'],
    turns: ['{n} turni', '{n} turns', '{n} turnos', '{n} tours', '{n}回合', '{n}ターン'],
    untilUsed: ['finché non serve', 'until triggered', 'hasta activarse', "jusqu'au déclenchement", '直到触发', '発動するまで'],
    self: ['solo su di sé', 'self only', 'solo a sí misma', 'sur elle-même', '仅自身', '自身のみ'],
    open: ['Apri la scheda di {n}', 'Open {n}', 'Abrir la ficha de {n}', 'Ouvrir la fiche de {n}', '打开{n}', '{n}を開く'],
    attackMode: ['Attiva il DBB', 'Activate DBB', 'Activar DBB', 'Activer le DBB', '发动DBB', 'DBB発動'],
    attackHint: ['Tocca un’unità con la mano, poi trascinala in su', 'Tap a unit with the hand, then drag it up', 'Toca una unidad con la mano y arrástrala hacia arriba', 'Touche une unité avec la main, puis fais-la glisser vers le haut', '点击带手势的单位，然后向上拖动', '手のマークのユニットをタップして上にスライド'],
    gauge: ['Frammenti di sinergia: {n} su 10', 'Synergy Shards: {n} of 10', 'Fragmentos de sinergia: {n} de 10', 'Fragments de synergie : {n} sur 10', '协力碎片：{n}/10', 'シナジーシャード：{n}/10'],
    gaugeUse: ['tocca per usare il Dual Brave Burst', 'tap to use the Dual Brave Burst', 'toca para usar el Dual Brave Burst', 'touche pour utiliser le Dual Brave Burst', '点击使用Dual Brave Burst', 'タップでデュアルブレイブバースト発動'],
    gaugeWait: ['non ancora pronto', 'not ready yet', 'todavía no está listo', 'pas encore prêt', '尚未就绪', 'まだ使えません'],
    battleHelp: [
        'Le unità con la cornice azzurra sono legate a un compagno. Quando la barra dei Frammenti in basso si illumina, toccala e poi trascina in su l’unità con la mano: parte il DBB. In Overdrive un’unità legata può usare anche la BB del compagno (trascina a sinistra) e la sua SBB (in su a destra, dal livello di legame 4). Il compagno e il livello si scelgono col bottone DBB sopra le statistiche dell’unità, in “La tua squadra”. Si parte da 0 Frammenti: se ne guadagna 1 ogni 5 turni, 1 quando si usa una UBB (una volta per turno, anche se la UBB si ripete) e 1 alla fine di ogni turno in cui un’unità legata è in Overdrive (massimo 4).',
        'Units with a light blue frame are bonded to a partner. When the Shard gauge at the bottom lights up, tap it and then drag up the unit with the hand to launch the DBB. In Overdrive a bonded unit can also use its partner’s BB (drag left) and SBB (up and right, from bond level 4). Choose the partner and level with the DBB button above the unit’s stats, in “Your team”. You start with 0 Shards: you gain 1 every 5 turns, 1 when a UBB is used (once per turn, even if the UBB repeats) and 1 at the end of each turn a bonded unit is in Overdrive (up to 4).',
        'Las unidades con marco celeste están vinculadas a un compañero. Cuando la barra de Fragmentos de abajo se ilumine, tócala y luego arrastra hacia arriba la unidad con la mano para lanzar el DBB. En Overdrive, una unidad vinculada también puede usar la BB de su compañero (arrastra a la izquierda) y su SBB (arriba a la derecha, desde el nivel de vínculo 4). El compañero y el nivel se eligen con el botón DBB encima de las estadísticas de la unidad, en tu equipo. Se empieza con 0 Fragmentos: se gana 1 cada 5 turnos, 1 al usar una UBB (una vez por turno, aunque la UBB se repita) y 1 al final de cada turno en que una unidad vinculada está en Overdrive (máximo 4).',
        'Les unités au cadre bleu clair sont liées à un partenaire. Quand la jauge de Fragments en bas s’illumine, touche-la puis fais glisser vers le haut l’unité avec la main pour lancer le DBB. En Overdrive, une unité liée peut aussi utiliser la BB de son partenaire (glisse à gauche) et sa SBB (en haut à droite, dès le niveau de lien 4). Le partenaire et le niveau se choisissent avec le bouton DBB au-dessus des statistiques de l’unité, dans ton équipe. On commence avec 0 Fragment : on en gagne 1 tous les 5 tours, 1 quand une UBB est utilisée (une fois par tour, même si l’UBB se répète) et 1 à la fin de chaque tour où une unité liée est en Overdrive (4 au maximum).',
        '蓝色边框的单位已与搭档建立羁绊。当下方的碎片槽亮起时，点击它，然后将带手势的单位向上拖动即可发动DBB。Overdrive状态下，羁绊单位还能使用搭档的BB（向左拖动）和SBB（向右上拖动，羁绊4级起）。搭档和等级可通过队伍中单位数值上方的“DBB”按钮选择。碎片从0个开始：每5回合获得1个，使用UBB时获得1个（每回合一次，即使UBB重复发动），羁绊单位处于Overdrive时每回合结束获得1个（最多4个）。',
        '水色の枠のユニットはパートナーと絆を結んでいます。下のシャードゲージが光ったらタップし、手のマークのユニットを上にスライドするとDBBが発動します。オーバードライブ中は、パートナーのBB（左にスライド）とSBB（右上にスライド、絆レベル4から）も使えます。パートナーとレベルは、部隊のユニットのステータス上にある「DBB」ボタンで選べます。シャードは0個から始まります。5ターンごとに1個、UBB使用時に1個（UBBが連続発動しても1ターンに1回）、絆ユニットがオーバードライブ中は毎ターン終了時に1個（最大4個）もらえます。'
    ],
    bondTitle: ['Legame (Dual Brave Burst)', 'Bond (Dual Brave Burst)', 'Vínculo (Dual Brave Burst)', 'Lien (Dual Brave Burst)', '羁绊（Dual Brave Burst）', '絆（デュアルブレイブバースト）'],
    bondHint: ['Il compagno non deve per forza stare in squadra: ne basta uno dei due.', 'The partner does not have to be in the squad: one of the two is enough.', 'El compañero no tiene que estar en el equipo: basta con uno de los dos.', 'Le partenaire n’a pas besoin d’être dans l’équipe : une des deux suffit.', '伙伴不必在队伍中，两者有其一即可。', '相手はパーティにいなくても大丈夫です。どちらか1体で使えます。'],
    bondNone: ['Nessun legame', 'No bond', 'Sin vínculo', 'Aucun lien', '无羁绊', '絆なし'],
    done: ['Fatto', 'Done', 'Hecho', 'Terminé', '完成', '完了'],
    close: ['Chiudi', 'Close', 'Cerrar', 'Fermer', '关闭', '閉じる'],
    help: ['Come funziona il Dual Brave Burst', 'How the Dual Brave Burst works', 'Cómo funciona el Dual Brave Burst', 'Comment fonctionne le Dual Brave Burst', 'Dual Brave Burst 说明', 'デュアルブレイブバーストの仕組み']
};
const DBB_HELP = [
    [
        'Serve una coppia di unità legate tra loro. In squadra ne basta una delle due.',
        'Si lancia spendendo i Frammenti di sinergia. Si parte da 0, se ne possono tenere al massimo 10 e restano da una battaglia all’altra della stessa missione.',
        'Si guadagna 1 Frammento ogni 5 turni con un’unità legata in squadra, alla fine di ogni turno in cui un’unità legata è in Overdrive (massimo 4) e quando si usa una UBB (una volta per turno, anche se la UBB si ripete).',
        'Il danno cresce con i PS rimasti: 2000% quando sono quasi finiti, 4000% quando sono pieni.',
        'Gli effetti di DBB e UBB non si sommano: conta l’ultimo usato.',
        'In Overdrive un’unità legata può usare anche la BB del compagno, e dal livello 4 anche la sua SBB, senza spendere CB.'
    ],
    [
        'You need a pair of bonded units. Only one of the two has to be in the squad.',
        'It is cast by spending Synergy Shards. You start with 0, can hold up to 10 and they carry over between the battles of a quest.',
        'You gain 1 Shard every 5 turns with a bonded unit in the squad, at the end of each turn a bonded unit is in Overdrive (up to 4) and when a UBB is used (once per turn, even if the UBB repeats).',
        'Damage grows with remaining HP: 2000% when almost empty, 4000% at full HP.',
        'DBB and UBB effects do not stack: the last one used counts.',
        'In Overdrive a bonded unit can also use its partner’s BB, and from level 4 its SBB too, without spending BC.'
    ],
    [
        'Hace falta una pareja de unidades vinculadas. En el equipo basta con una de las dos.',
        'Se lanza gastando Fragmentos de sinergia. Se empieza con 0, se pueden guardar hasta 10 y se conservan entre las batallas de una misma misión.',
        'Se gana 1 Fragmento cada 5 turnos con una unidad vinculada en el equipo, al final de cada turno en que una unidad vinculada está en Overdrive (máximo 4) y al usar una UBB (una vez por turno, aunque la UBB se repita).',
        'El daño crece con los PV restantes: 2000% cuando casi no quedan, 4000% con los PV llenos.',
        'Los efectos de DBB y UBB no se acumulan: cuenta el último usado.',
        'En Overdrive una unidad vinculada también puede usar la BB de su compañero, y desde el nivel 4 su SBB, sin gastar BC.'
    ],
    [
        'Il faut une paire d’unités liées. Une seule des deux suffit dans l’équipe.',
        'Il se lance en dépensant des Fragments de synergie. On commence avec 0, on peut en garder 10 au maximum et ils restent d’un combat à l’autre d’une même quête.',
        'On gagne 1 Fragment tous les 5 tours avec une unité liée dans l’équipe, à la fin de chaque tour où une unité liée est en Overdrive (4 au maximum) et quand une UBB est utilisée (une fois par tour, même si l’UBB se répète).',
        'Les dégâts augmentent avec les PV restants : 2000% presque à zéro, 4000% avec tous les PV.',
        'Les effets du DBB et de l’UBB ne se cumulent pas : le dernier utilisé compte.',
        'En Overdrive, une unité liée peut aussi utiliser la BB de sa partenaire, et dès le niveau 4 sa SBB, sans dépenser de BC.'
    ],
    [
        '需要一对已结成羁绊的单位，队伍中只需有其中一个。',
        '发动时消耗协力碎片。从0个开始，最多可持有10个，在同一任务的各场战斗之间保留。',
        '队伍中有羁绊单位时每5回合获得1个碎片；羁绊单位处于Overdrive时每回合结束获得1个（最多4个）；使用UBB时也会获得1个（每回合一次，即使UBB重复发动）。',
        '剩余HP越多伤害越高：HP将尽时为2000%，满HP时为4000%。',
        'DBB与UBB的效果不会叠加，以最后使用的为准。',
        '羁绊单位在Overdrive中还可以使用伙伴的BB，4级起也可使用其SBB，且不消耗BC。'
    ],
    [
        '絆を結んだ2体のユニットが必要です。パーティにはどちらか1体がいれば使えます。',
        'シナジーシャードを消費して発動します。0個から始まり、最大10個まで持て、同じクエスト内のバトル間で引き継がれます。',
        '絆のあるユニットがいると5ターンごとに1個、オーバードライブ中は毎ターン終了時に1個（最大4個）、UBB使用時にも1個（UBBが連続発動しても1ターンに1回）もらえます。',
        '残りHPが多いほど威力が上がります。HPがわずかなら2000%、満タンなら4000%です。',
        'DBBとUBBの効果は重複しません。最後に使った方が有効です。',
        'オーバードライブ中は相手のBBも使えます。レベル4からはSBBも使え、BCは消費しません。'
    ]
];

// un effetto = un codice; {n}, {c}, {s}... vengono sostituiti con i valori del file
const DBB_FX = {
    up: ['{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%', '{s} +{n}%'],
    crit: ['Probabilità di critico +{n}%', 'Critical rate +{n}%', 'Probabilidad de crítico +{n}%', 'Taux de critique +{n}%', '暴击率 +{n}%', 'クリティカル率 +{n}%'],
    critdmg: ['Danni critici +{n}%', 'Critical damage +{n}%', 'Daño crítico +{n}%', 'Dégâts critiques +{n}%', '暴击伤害 +{n}%', 'クリティカルダメージ +{n}%'],
    eldmg: ['Danni elementali {e} +{n}%', 'Elemental damage ({e}) +{n}%', 'Daño elemental {e} +{n}%', 'Dégâts élémentaires {e} +{n}%', '属性伤害（{e}）+{n}%', '属性ダメージ（{e}）+{n}%'],
    eldmgAll: ['Danni elementali +{n}%', 'Elemental damage +{n}%', 'Daño elemental +{n}%', 'Dégâts élémentaires +{n}%', '属性伤害 +{n}%', '属性ダメージ +{n}%'],
    spark: ['Danni Scintilla +{n}%', 'Spark damage +{n}%', 'Daño de Chispa +{n}%', "Dégâts d'Étincelle +{n}%", '火花伤害 +{n}%', 'スパークダメージ +{n}%'],
    sparkCrit: ['Scintilla critica al {c}%: danni +{n}%', '{c}% Spark critical: damage +{n}%', 'Chispa crítica al {c}%: daño +{n}%', 'Étincelle critique à {c}% : dégâts +{n}%', '火花暴击{c}%：伤害 +{n}%', 'スパーククリティカル{c}%：ダメージ +{n}%'],
    sparkVuln: ['I nemici subiscono +{n}% di danni Scintilla', 'Foes take +{n}% Spark damage', 'Los enemigos reciben +{n}% de daño de Chispa', "Les ennemis subissent +{n}% de dégâts d'Étincelle", '敌人受到的火花伤害 +{n}%', '敵が受けるスパークダメージ +{n}%'],
    bbatk: ['Danni delle BB +{n}%', 'BB damage +{n}%', 'Daño de BB +{n}%', 'Dégâts des BB +{n}%', 'BB伤害 +{n}%', 'BBダメージ +{n}%'],
    rel: ['{s} +{n}% {f}', '{s} +{n}% {f}', '{s} +{n}% {f}', '{s} +{n}% {f}', '{s} +{f}的{n}%', '{s} +{f}の{n}%'],
    maxhp: ['PS massimi +{n}%', 'Max HP +{n}%', 'PV máximos +{n}%', 'PV max +{n}%', '最大HP +{n}%', '最大HP +{n}%'],
    ailDmg: ['Danni ai nemici con anomalie +{n}%', 'Damage to foes with ailments +{n}%', 'Daño a enemigos con estados alterados +{n}%', 'Dégâts aux ennemis avec une altération +{n}%', '对异常状态敌人的伤害 +{n}%', '状態異常の敵へのダメージ +{n}%'],
    hits: ['Attacchi normali con {h} colpi in più per ogni colpo', 'Normal attacks: {h} extra hits for each hit', 'Ataques normales: {h} golpes extra por cada golpe', 'Attaques normales : {h} coups en plus par coup', '普通攻击每段追加{h}段', '通常攻撃1ヒットごとに{h}ヒット追加'],
    aoe: ['Gli attacchi normali colpiscono tutti i nemici', 'Normal attacks hit all foes', 'Los ataques normales golpean a todos los enemigos', 'Les attaques normales touchent tous les ennemis', '普通攻击命中全体敌人', '通常攻撃が敵全体に命中'],
    extra: ['Un’azione in più nello stesso turno ({c}%)', 'One extra action in the same turn ({c}%)', 'Una acción extra en el mismo turno ({c}%)', 'Une action de plus dans le même tour ({c}%)', '同一回合追加1次行动（{c}%）', '同じターンにもう1回行動（{c}%）'],
    recast: ['BB, SBB e UBB partono due volte ({c}%)', 'BB, SBB and UBB are cast twice ({c}%)', 'BB, SBB y UBB se lanzan dos veces ({c}%)', 'BB, SBB et UBB lancées deux fois ({c}%)', 'BB、SBB、UBB连续发动2次（{c}%）', 'BB・SBB・UBBを2回発動（{c}%）'],
    ail: ['Gli attacchi infliggono {a} ({c}%)', 'Attacks inflict {a} ({c}%)', 'Los ataques infligen {a} ({c}%)', 'Les attaques infligent {a} ({c}%)', '攻击附加{a}（{c}%）', '攻撃に{a}を付与（{c}%）'],
    ailAll: ['Gli attacchi infliggono tutte le anomalie ({c}%)', 'Attacks inflict every ailment ({c}%)', 'Los ataques infligen todos los estados alterados ({c}%)', 'Les attaques infligent toutes les altérations ({c}%)', '攻击附加全部异常状态（{c}%）', '攻撃に全ての状態異常を付与（{c}%）'],
    atkDown: ['Gli attacchi riducono {s} dei nemici del {n}% ({c}% di probabilità)', 'Attacks lower foes’ {s} by {n}% ({c}% chance)', 'Los ataques reducen {s} de los enemigos un {n}% ({c}% de probabilidad)', 'Les attaques réduisent {s} des ennemis de {n}% ({c}% de chances)', '攻击有{c}%概率使敌人{s} −{n}%', '攻撃時{c}%の確率で敵の{s} −{n}%'],
    hitDown: ['Chi la colpisce può perdere il {n}% di {s} per {t} turni ({c}% di probabilità)', 'Attackers may lose {n}% {s} for {t} turns ({c}% chance)', 'Quien la golpee puede perder un {n}% de {s} durante {t} turnos ({c}% de probabilidad)', 'Les attaquants peuvent perdre {n}% de {s} pendant {t} tours ({c}% de chances)', '受攻击时{c}%概率使对方{s} −{n}%，持续{t}回合', '攻撃を受けると{c}%の確率で相手の{s} −{n}%（{t}ターン）'],
    debuff: ['{s} dei nemici −{n}% ({c}%)', 'Foes’ {s} −{n}% ({c}%)', '{s} de los enemigos −{n}% ({c}%)', '{s} des ennemis −{n}% ({c}%)', '敌人{s} −{n}%（{c}%）', '敵の{s} −{n}%（{c}%）'],
    dot: ['Danni a ogni turno ai nemici (potenza {n}%)', 'Damage to foes every turn (power {n}%)', 'Daño a los enemigos cada turno (potencia {n}%)', 'Dégâts aux ennemis à chaque tour (puissance {n}%)', '每回合对敌人造成伤害（威力{n}%）', '毎ターン敵にダメージ（威力{n}%）'],
    purgeFoe: ['Toglie ai nemici la protezione da {a} ({c}%)', 'Removes foes’ protection against {a} ({c}%)', 'Quita a los enemigos la protección contra {a} ({c}%)', 'Retire aux ennemis la protection contre {a} ({c}%)', '解除敌人对{a}的防护（{c}%）', '敵の{a}耐性を解除（{c}%）'],
    mitig: ['Danni subiti −{n}%', 'Damage taken −{n}%', 'Daño recibido −{n}%', 'Dégâts subis −{n}%', '受到的伤害 −{n}%', '受けるダメージ −{n}%'],
    elred: ['Danni {e} subiti −{n}%', '{e} damage taken −{n}%', 'Daño {e} recibido −{n}%', 'Dégâts {e} subis −{n}%', '受到的{e}属性伤害 −{n}%', '受ける{e}属性ダメージ −{n}%'],
    dotRed: ['Danni a ogni turno subiti −{n}%', 'Damage over time taken −{n}%', 'Daño por turno recibido −{n}%', 'Dégâts sur la durée subis −{n}%', '受到的持续伤害 −{n}%', '受ける継続ダメージ −{n}%'],
    noCrit: ['Annulla i colpi critici subiti', 'Negates critical damage taken', 'Anula el daño crítico recibido', 'Annule les dégâts critiques subis', '受到的暴击伤害无效', '受けるクリティカルダメージを無効化'],
    noElem: ['Annulla la debolezza elementale', 'Negates elemental weakness', 'Anula la debilidad elemental', 'Annule la faiblesse élémentaire', '属性弱点无效', '属性の弱点を無効化'],
    eva: ['Schiva gli attacchi ({n}%)', 'Dodges attacks ({n}%)', 'Esquiva los ataques ({n}%)', 'Esquive les attaques ({n}%)', '闪避攻击（{n}%）', '攻撃を回避（{n}%）'],
    barrier: ['Scudo {e} da {h} PS', '{e} barrier of {h} HP', 'Barrera {e} de {h} PV', 'Barrière {e} de {h} PV', '{e}属性护盾：{h} HP', '{e}属性バリア：{h} HP'],
    shield: ['Scudo neutro da {h} PS (DIF {f})', 'Neutral shield of {h} HP (DEF {f})', 'Escudo neutro de {h} PV (DEF {f})', 'Bouclier neutre de {h} PV (DÉF {f})', '无属性护盾：{h} HP（防御{f}）', '無属性シールド：{h} HP（防御{f}）'],
    angel: ['Resiste a un KO ({c}%) e recupera il {r}% dei PS', 'Survives one KO ({c}%) and recovers {r}% HP', 'Resiste un KO ({c}%) y recupera el {r}% de los PV', 'Résiste à un KO ({c}%) et récupère {r}% des PV', '抵挡1次KO（{c}%）并回复{r}% HP', 'KOを1回耐え（{c}%）、HPを{r}%回復'],
    angel0: ['Resiste a un KO ({c}%)', 'Survives one KO ({c}%)', 'Resiste un KO ({c}%)', 'Résiste à un KO ({c}%)', '抵挡1次KO（{c}%）', 'KOを1回耐える（{c}%）'],
    guts: ['Resiste di sicuro a un KO', 'Always survives one KO', 'Resiste siempre un KO', 'Résiste à coup sûr à un KO', '必定抵挡1次KO', 'KOを必ず1回耐える'],
    revive: ['Rianima le unità sconfitte con il {n}% dei PS ({c}%)', 'Revives defeated units with {n}% HP ({c}%)', 'Revive a las unidades derrotadas con el {n}% de los PV ({c}%)', 'Ranime les unités KO avec {n}% des PV ({c}%)', '复活阵亡单位并回复{n}% HP（{c}%）', '倒れた味方をHP {n}%で復活（{c}%）'],
    regen: ['Recupera circa {b} PS a ogni turno', 'Recovers about {b} HP every turn', 'Recupera unos {b} PV cada turno', 'Récupère environ {b} PV à chaque tour', '每回合回复约{b} HP', '毎ターンHPを約{b}回復'],
    absorb: ['Recupera il {n}% dei danni subiti', 'Recovers {n}% of the damage taken', 'Recupera el {n}% del daño recibido', 'Récupère {n}% des dégâts subis', '回复所受伤害的{n}%', '受けたダメージの{n}%を回復'],
    hpSpark: ['Ogni Scintilla cura {a}–{b} PS', 'Each Spark heals {a}–{b} HP', 'Cada Chispa cura {a}–{b} PV', 'Chaque Étincelle soigne {a}–{b} PV', '每次火花回复{a}–{b} HP', 'スパークごとにHPを{a}～{b}回復'],
    purge: ['Toglie alla squadra: {w}', 'Removes from the squad: {w}', 'Quita al equipo: {w}', 'Retire à l’équipe : {w}', '解除我方：{w}', '味方の{w}を解除'],
    bbFull: ['Riempie la barra BB', 'Fills the BB gauge', 'Llena la barra BB', 'Remplit la jauge BB', '充满BB槽', 'BBゲージを満タンにする'],
    bbTurn: ['+{n} CB a ogni turno', '+{n} BC every turn', '+{n} BC cada turno', '+{n} BC à chaque tour', '每回合 +{n} BC', '毎ターン +{n} BC'],
    bbTurnFull: ['Riempie la barra BB a ogni turno', 'Fills the BB gauge every turn', 'Llena la barra BB cada turno', 'Remplit la jauge BB à chaque tour', '每回合充满BB槽', '毎ターンBBゲージを満タンにする'],
    bbHit: ['+{n} CB quando viene colpita', '+{n} BC when hit', '+{n} BC al recibir daño', '+{n} BC quand elle est touchée', '受攻击时 +{n} BC', '攻撃を受けると +{n} BC'],
    bcSpark: ['Ogni Scintilla dà {a}–{b} CB', 'Each Spark gives {a}–{b} BC', 'Cada Chispa da {a}–{b} BC', 'Chaque Étincelle donne {a}–{b} BC', '每次火花获得{a}–{b} BC', 'スパークごとに{a}～{b} BC'],
    odFill: ['Barra Overdrive +{n}%', 'Overdrive gauge +{n}%', 'Barra de Overdrive +{n}%', 'Jauge Overdrive +{n}%', 'Overdrive槽 +{n}%', 'オーバードライブゲージ +{n}%'],
    odTurn: ['+{n} punti Overdrive a ogni turno', '+{n} Overdrive points every turn', '+{n} puntos de Overdrive cada turno', '+{n} points d’Overdrive à chaque tour', '每回合 +{n} Overdrive点', '毎ターン +{n} オーバードライブポイント'],
    odRate: ['La barra Overdrive si riempie il {n}% più in fretta', 'Overdrive gauge fills {n}% faster', 'La barra de Overdrive se llena un {n}% más rápido', 'La jauge Overdrive se remplit {n}% plus vite', 'Overdrive槽充能速度 +{n}%', 'オーバードライブゲージの溜まる速さ +{n}%'],
    drops: ['Ricompense: {w}', 'Drops: {w}', 'Botín: {w}', 'Butin : {w}', '掉落率：{w}', 'ドロップ率：{w}']
};
// di quale elemento: "di Fuoco", "de Fuego", "de Feu"...
const DBB_EL = {
    fire: ['di fuoco', 'Fire', 'de fuego', 'de feu', '火', '火'],
    water: ["d'acqua", 'Water', 'de agua', "d'eau", '水', '水'],
    earth: ['di terra', 'Earth', 'de tierra', 'de terre', '木', '木'],
    thunder: ['di tuono', 'Thunder', 'de trueno', 'de foudre', '雷', '雷'],
    light: ['di luce', 'Light', 'de luz', 'de lumière', '光', '光'],
    dark: ['di tenebre', 'Dark', 'de oscuridad', 'de ténèbres', '暗', '闇']
};
// "del 300% della DIF": la statistica da cui si parte
const DBB_FROM = {
    hp: ['dei PS', 'of HP', 'de los PV', 'des PV', 'HP', 'HP'],
    atk: ["dell'ATT", 'of ATK', 'del ATQ', "de l'ATQ", '攻击', '攻撃'],
    def: ['della DIF', 'of DEF', 'de la DEF', 'de la DÉF', '防御', '防御'],
    rec: ['della REC', 'of REC', 'de la REC', 'de la REC', '回复', '回復']
};
const DBB_DROP = {
    b: ['CB', 'BC', 'BC', 'BC', 'BC', 'BC'],
    h: ['CC', 'HC', 'HC', 'HC', 'HC', 'HC'],
    i: ['oggetti', 'items', 'objetos', 'objets', '道具', 'アイテム']
};
const DBB_PURGE = {
    lsl: ['blocco della Leader Skill', 'Leader Skill lock', 'bloqueo de la Leader Skill', 'blocage de la Leader Skill', '队长技能封锁', 'リーダースキル封印'],
    esl: ["blocco dell'Extra Skill", 'Extra Skill lock', 'bloqueo de la Extra Skill', "blocage de l'Extra Skill", '额外技能封锁', 'エクストラスキル封印'],
    dot: ['danni a ogni turno', 'damage over time', 'daño por turno', 'dégâts sur la durée', '持续伤害', '継続ダメージ'],
    skip: ['salto del turno', 'turn skip', 'salto de turno', 'saut de tour', '跳过回合', 'ターンスキップ']
};

// SINERGIE: una o più righe; i valori cambiano con il livello di legame
const DBB_SYN = {
    dot: [
        ['Un nemico {e} perde {a}–{b}% dei PS massimi a ogni turno per {t}, senza poterlo ridurre.', 'One {e} foe loses {a}–{b}% of its max HP every turn for {t}, and cannot reduce it.', 'Un enemigo {e} pierde {a}–{b}% de sus PV máximos cada turno durante {t}, sin poder reducirlo.', 'Un ennemi {e} perd {a}–{b}% de ses PV max à chaque tour pendant {t}, sans pouvoir le réduire.', '1名{e}属性敌人每回合损失最大HP的{a}–{b}%，持续{t}，无法减轻。', '{e}属性の敵1体に毎ターン最大HPの{a}～{b}%のダメージ（{t}）。軽減できない。'],
        ['Non ha effetto sui nemici di altri elementi.', 'It has no effect on foes of other elements.', 'No tiene efecto en enemigos de otros elementos.', 'Aucun effet sur les ennemis des autres éléments.', '对其他属性的敌人无效。', '他の属性の敵には効果がない。']
    ],
    blast: [
        ['Si può usare solo se il nemico ha meno del {h}% dei PS.', 'Can only be used if the foe is below {h}% HP.', 'Solo se puede usar si el enemigo tiene menos del {h}% de los PV.', "Utilisable seulement si l'ennemi a moins de {h}% de ses PV.", '仅当敌人HP低于{h}%时可用。', '敵のHPが{h}%未満のときだけ使える。'],
        ['Toglie al nemico il {n}% dei PS massimi.', 'Takes away {n}% of the foe’s max HP.', 'Quita al enemigo el {n}% de sus PV máximos.', "Retire à l'ennemi {n}% de ses PV max.", '使敌人损失最大HP的{n}%。', '敵に最大HPの{n}%のダメージ。'],
        ['Rianima le unità sconfitte e rende la squadra invincibile per {t}.', 'Revives defeated units and makes the squad invincible for {t}.', 'Revive a las unidades derrotadas y hace invencible al equipo durante {t}.', "Ranime les unités KO et rend l'équipe invincible pendant {t}.", '复活阵亡单位，并使全队无敌{t}。', '倒れた味方を復活させ、全員を{t}無敵にする。'],
        ['Alla fine tutta la squadra viene sconfitta e non si può più rianimare in quella battaglia.', 'When it ends, the whole squad is defeated and cannot be revived in that battle.', 'Al terminar, todo el equipo es derrotado y no se puede revivir en esa batalla.', "À la fin, toute l'équipe est mise KO et ne peut plus être ranimée dans ce combat.", '结束时全队阵亡，且在该场战斗中无法复活。', '効果が切れると味方全員が倒れ、そのバトル中は復活できない。']
    ],
    prism: [
        ['Si può usare solo se il nemico ha meno del {h}% dei PS.', 'Can only be used if the foe is below {h}% HP.', 'Solo se puede usar si el enemigo tiene menos del {h}% de los PV.', "Utilisable seulement si l'ennemi a moins de {h}% de ses PV.", '仅当敌人HP低于{h}%时可用。', '敵のHPが{h}%未満のときだけ使える。'],
        ['Toglie al nemico il {n}% dei PS massimi.', 'Takes away {n}% of the foe’s max HP.', 'Quita al enemigo el {n}% de sus PV máximos.', "Retire à l'ennemi {n}% de ses PV max.", '使敌人损失最大HP的{n}%。', '敵に最大HPの{n}%のダメージ。'],
        ['Per {t} la squadra ha ATT +{q}% dei PS (limite {l}), danni Scintilla +{s}%, BB lanciate due volte e ignora la DIF.', 'For {t} the squad has ATK boosted by {q}% of HP (limit {l}), Spark damage +{s}%, BBs cast twice and ignores DEF.', 'Durante {t} el equipo tiene ATQ aumentado en un {q}% de los PV (límite {l}), daño de Chispa +{s}%, BB lanzadas dos veces e ignora la DEF.', "Pendant {t}, l'équipe a l'ATQ augmentée de {q}% des PV (limite {l}), dégâts d'Étincelle +{s}%, BB lancées deux fois et ignore la DÉF.", '{t}内全队攻击提升HP的{q}%（上限{l}），火花伤害 +{s}%，BB连续发动2次，并无视防御。', '{t}の間、味方全員の攻撃がHPの{q}%分アップ（上限{l}）、スパークダメージ +{s}%、BBを2回発動、防御無視。'],
        ['Chi la usa viene sconfitto e non si può più rianimare in quella battaglia.', 'The unit that uses it is defeated and cannot be revived in that battle.', 'La unidad que la usa es derrotada y no se puede revivir en esa batalla.', "L'unité qui l'utilise est mise KO et ne peut plus être ranimée dans ce combat.", '使用者阵亡，且在该场战斗中无法复活。', '使ったユニットは倒れ、そのバトル中は復活できない。']
    ],
    noko: [
        ['Per {t} il nemico non può più resistere al KO ({p}% di probabilità).', 'For {t} the foe can no longer resist a KO ({p}% chance).', 'Durante {t} el enemigo ya no puede resistir el KO ({p}% de probabilidad).', "Pendant {t}, l'ennemi ne peut plus résister au KO ({p}% de chances).", '{t}内敌人无法抵挡KO（{p}%概率）。', '{t}の間、敵はKOを耐えられなくなる（{p}%の確率）。']
    ],
    neg_purge: [
        ['Per {t} i nemici non possono togliere i potenziamenti alla squadra ({p}% di probabilità).', 'For {t} foes cannot remove the squad’s buffs ({p}% chance).', 'Durante {t} los enemigos no pueden quitar las mejoras del equipo ({p}% de probabilidad).', "Pendant {t}, les ennemis ne peuvent pas retirer les bonus de l'équipe ({p}% de chances).", '{t}内敌人无法解除我方增益（{p}%概率）。', '{t}の間、敵は味方の強化を解除できない（{p}%の確率）。']
    ],
    neg_drain: [
        ['Per {t} i nemici non possono svuotare le barre BB e Overdrive ({p}% di probabilità).', 'For {t} foes cannot drain the BB and Overdrive gauges ({p}% chance).', 'Durante {t} los enemigos no pueden vaciar las barras de BB y Overdrive ({p}% de probabilidad).', 'Pendant {t}, les ennemis ne peuvent pas vider les jauges BB et Overdrive ({p}% de chances).', '{t}内敌人无法削减BB槽和Overdrive槽（{p}%概率）。', '{t}の間、敵はBBゲージとオーバードライブゲージを減らせない（{p}%の確率）。']
    ],
    neg: [
        ['Toglie alla squadra: {w} ({p}% di probabilità).', 'Removes from the squad: {w} ({p}% chance).', 'Quita al equipo: {w} ({p}% de probabilidad).', "Retire à l'équipe : {w} ({p}% de chances).", '解除我方：{w}（{p}%概率）。', '味方の{w}を解除する（{p}%の確率）。'],
        ['Per {t} la squadra ne resta protetta ({p}% di probabilità).', 'For {t} the squad stays protected from it ({p}% chance).', 'Durante {t} el equipo queda protegido ({p}% de probabilidad).', "Pendant {t}, l'équipe en reste protégée ({p}% de chances).", '{t}内全队免疫该效果（{p}%概率）。', '{t}の間、味方はその効果を受けない（{p}%の確率）。']
    ],
    mistBc: [
        ['Per {t} le BB non consumano CB.', 'For {t} BBs cost no BC.', 'Durante {t} las BB no gastan BC.', 'Pendant {t}, les BB ne coûtent aucun BC.', '{t}内BB不消耗BC。', '{t}の間、BBのBC消費が0になる。']
    ],
    healcut: [
        ['Per {t} ogni cura del nemico è ridotta (−{n}%).', 'For {t} the foe recovers {n}% less HP from any healing.', 'Durante {t} el enemigo recupera un {n}% menos de PV con cualquier curación.', "Pendant {t}, l'ennemi récupère {n}% de PV en moins, quel que soit le soin.", '{t}内敌人的所有HP回复量 −{n}%。', '{t}の間、敵のあらゆるHP回復量 −{n}%。']
    ],
    items: [
        ['Riempie di nuovo alcuni oggetti portati in missione, scelti a caso (caselle: {n}).', 'Refills some of the items brought to the quest, chosen at random (slots: {n}).', 'Rellena algunos objetos llevados a la misión, elegidos al azar (casillas: {n}).', "Remplit à nouveau certains objets emportés en quête, choisis au hasard (cases : {n}).", '随机补满最多{n}格携带道具。', '持ち込んだアイテム枠をランダムで最大{n}枠まで補充する。'],
        ['Usi per battaglia: {u}.', 'Uses per battle: {u}.', 'Usos por batalla: {u}.', 'Utilisations par combat : {u}.', '每场战斗可用次数：{u}。', '1バトルの使用回数：{u}回。']
    ],
    quag: [
        ['Toglie gli scudi ai nemici ({p}% di probabilità).', 'Removes foes’ barriers and shields ({p}% chance).', 'Quita barreras y escudos a los enemigos ({p}% de probabilidad).', 'Retire les barrières et boucliers des ennemis ({p}% de chances).', '解除敌人的护盾（{p}%概率）。', '敵のバリアとシールドを解除する（{p}%の確率）。'],
        ['Dà alla squadra uno scudo neutro da {h} PS (DIF {f}) per {t}.', 'Gives the squad a neutral shield of {h} HP (DEF {f}) for {t}.', 'Da al equipo un escudo neutro de {h} PV (DEF {f}) durante {t}.', "Donne à l'équipe un bouclier neutre de {h} PV (DÉF {f}) pendant {t}.", '给予全队{h} HP的无属性护盾（防御{f}），持续{t}。', '味方全員に{h} HPの無属性シールド（防御{f}）を{t}付与する。']
    ],
    steam: [
        ['Dà subito {n} Frammenti di sinergia.', 'Instantly gives {n} Synergy Shards.', 'Da al instante {n} Fragmentos de sinergia.', 'Donne aussitôt {n} Fragments de synergie.', '立即获得{n}个协力碎片。', 'シナジーシャードをすぐに{n}個得る。'],
        ['Dopo l’uso bisogna aspettare {c}.', 'After use, wait {c}.', 'Tras usarla hay que esperar {c}.', 'Après utilisation, il faut attendre {c}.', '使用后需等待{c}。', '使用後は{c}待つ必要がある。'],
        ['All’inizio di ogni battaglia si parte con un’attesa di {i}.', 'Each battle starts with a wait of {i}.', 'Cada batalla empieza con una espera de {i}.', 'Chaque combat commence par une attente de {i}.', '每场战斗开始时需等待{i}。', '各バトル開始時は{i}待つ必要がある。']
    ],
    twilight: [
        ['Per {t} i PS della squadra aumentano del {n}% della REC.', 'For {t} the squad’s HP is boosted by {n}% of REC.', 'Durante {t} los PV del equipo aumentan en un {n}% de la REC.', "Pendant {t}, les PV de l'équipe augmentent de {n}% de la REC.", '{t}内全队HP提升回复的{n}%。', '{t}の間、味方全員のHPが回復の{n}%分アップ。'],
        ['Il limite dei PS sale a {l}.', 'The HP limit rises to {l}.', 'El límite de PV sube a {l}.', 'La limite de PV passe à {l}.', 'HP上限提升至{l}。', 'HPの上限が{l}になる。']
    ]
};
const DBB_NEG = {
    amnesia: ['Amnesia', 'Amnesia', 'Amnesia', 'Amnésie', '失忆', 'アムネシア'],
    lock: ['blocco di Leader Skill, Extra Skill e sfere', 'Leader Skill, Extra Skill and sphere locks', 'bloqueo de Leader Skill, Extra Skill y esferas', 'blocage de Leader Skill, Extra Skill et sphères', '队长技能、额外技能与装备球的封锁', 'リーダースキル・エクストラスキル・スフィアの封印'],
    doom: ['Doom ed Ennui', 'Doom and Ennui', 'Doom y Ennui', 'Doom et Ennui', 'Doom与Ennui', 'ドゥームとアンニュイ'],
    healcut: ['riduzione dei PS massimi e delle cure', 'max HP and healing reduction', 'reducción de PV máximos y de curación', 'réduction des PV max et des soins', '最大HP与回复量降低', '最大HP減少と回復量減少'],
    skip: ['salto del turno', 'turn skip', 'salto de turno', 'saut de tour', '跳过回合', 'ターンスキップ']
};

/* icone degli effetti: 'a12' = casella 12 di battle_buff_icon.png, 's12' = casella 12 di battle_buff_icon_sg.png */
const DBB_STAT_ICON = { atk: 'a0', def: 'a2', rec: 'a4', hp: 's51' };
const DBB_FX_ICON = {
    up: f => f.s.map(s => (f.g ? { atk: 'a139', def: 'a140', rec: 'a141' } : DBB_STAT_ICON)[s]),
    crit: 'a6', critdmg: 'a102', spark: f => (f.g ? 'a151' : 'a74'), sparkCrit: 'a142', sparkVuln: 'a118', bbatk: 'a96',
    eldmg: f => f.e.map(e => 'a' + (103 + DBB_ELEMENT_ORDER.indexOf(e))),
    rel: f => f.s.map(s => ({ atk: 'a147', def: 'a148', rec: 'a149', hp: 's51' })[s]),
    maxhp: 's51', ailDmg: 'a126', hits: 'a66', aoe: 'a160', extra: 'a65', recast: 's24',
    ail: f => f.a.map(a => 'a' + (87 + DBB_AILMENT_ORDER.indexOf(a))),
    atkDown: f => f.s.map(s => ({ atk: 'a98', def: 'a99', rec: 'a100' })[s]),
    hitDown: f => f.s.map(s => ({ atk: 'a167', def: 'a168', rec: 'a169' })[s]),
    debuff: f => f.s.map(s => ({ atk: 'a1', def: 'a3', rec: 'a5' })[s]),
    dot: 'a95', purgeFoe: 's55', mitig: 'a73', elred: f => f.e.map(e => 'a' + (48 + DBB_ELEMENT_ORDER.indexOf(e))),
    dotRed: 'a165', noCrit: 'a157', noElem: 'a158', eva: 's13',
    barrier: f => 'a' + (120 + DBB_ELEMENT_ORDER.indexOf(f.e)), shield: 's2',
    angel: 'a115', guts: 'a11', revive: 's63', regen: 'a7', absorb: 'a144', hpSpark: 'a146', purge: 's55',
    bbFull: 'a101', bbTurn: 'a60', bbHit: 'a61', bcSpark: 'a76', odFill: 'a143', odTurn: 'a164', odRate: 'a143', drops: 'a10'
};
const DBB_ICON_SHEETS = {
    a: { src: '../img/Battle img/battle_buff_icon.png', rows: 13 },
    s: { src: '../img/Battle img/battle_buff_icon_sg.png', rows: 6 }
};

// nomi corti delle statistiche
const DBB_STATS = {
    hp: ['PS', 'HP', 'PV', 'PV', 'HP', 'HP'],
    atk: ['ATT', 'ATK', 'ATQ', 'ATQ', '攻击', '攻撃'],
    def: ['DIF', 'DEF', 'DEF', 'DÉF', '防御', '防御'],
    rec: ['REC', 'REC', 'REC', 'REC', '回复', '回復']
};
const DBB_AIL = {
    poison: ['Veleno', 'Poison', 'Veneno', 'Poison', '中毒', '毒'],
    weak: ['Debolezza', 'Weaken', 'Debilidad', 'Faiblesse', '衰弱', '弱体'],
    sick: ['Malattia', 'Sick', 'Enfermedad', 'Maladie', '疾病', '病気'],
    injury: ['Ferita', 'Injury', 'Herida', 'Blessure', '受伤', '負傷'],
    curse: ['Maledizione', 'Curse', 'Maldición', 'Malédiction', '诅咒', '呪い'],
    paralysis: ['Paralisi', 'Paralysis', 'Parálisis', 'Paralysie', '麻痹', '麻痺']
};
// effetti delle sinergie mentre la battaglia va avanti (elenco degli effetti di un'unità)
const DBB_SYN_BUFF = {
    dot: ['Perde il {a}–{b}% dei PS massimi a ogni turno', 'Loses {a}–{b}% of max HP each turn', 'Pierde un {a}–{b}% de los PV máximos cada turno', 'Perd {a}–{b}% des PV max à chaque tour', '每回合损失最大HP的{a}–{b}%', '毎ターン最大HPの{a}～{b}%を失う'],
    noko: ['Non può resistere al KO ({v}%)', 'Cannot resist KO ({v}%)', 'No puede resistir el KO ({v}%)', 'Ne peut pas résister au KO ({v}%)', '无法抵抗KO（{v}%）', 'KO耐性が無効（{v}%）'],
    heal: ['Cure ridotte del {v}%', 'Healing reduced by {v}%', 'Curación reducida un {v}%', 'Soins réduits de {v}%', '治疗效果降低{v}%', '回復量{v}%減少'],
    purge: ['I nemici non possono togliere i potenziamenti ({v}%)', 'Foes cannot remove buffs ({v}%)', 'Los enemigos no pueden quitar las mejoras ({v}%)', 'Les ennemis ne peuvent pas retirer les bonus ({v}%)', '敌人无法解除增益（{v}%）', '敵は強化を解除できない（{v}%）'],
    drain: ['I nemici non possono svuotare le barre BB e Overdrive ({v}%)', 'Foes cannot drain the BB and Overdrive gauges ({v}%)', 'Los enemigos no pueden vaciar las barras de BB y Overdrive ({v}%)', 'Les ennemis ne peuvent pas vider les jauges BB et Overdrive ({v}%)', '敌人无法削减BB槽和Overdrive槽（{v}%）', '敵はBBとオーバードライブのゲージを減らせない（{v}%）'],
    neg: ['Protetta da: {w} ({v}%)', 'Protected from: {w} ({v}%)', 'Protegida de: {w} ({v}%)', 'Protégée de : {w} ({v}%)', '免疫：{w}（{v}%）', '{w}を無効化（{v}%）'],
    hp: ['PS aumentati del {v}% della REC', 'HP boosted by {v}% of REC', 'PV aumentados en un {v}% de la REC', 'PV augmentés de {v}% de la REC', 'HP提升回复的{v}%', '回復の{v}%分HPアップ'],
    invul: ['Invincibile: alla fine la squadra viene sconfitta', 'Invincible: at the end the squad is defeated', 'Invencible: al terminar, el equipo es derrotado', 'Invincible : à la fin, l’équipe est mise KO', '无敌：结束时全队阵亡', '無敵：終了時に味方全員が倒れる'],
    martyr: ['ATT +{q}% dei PS, danni Scintilla +{sp}%, BB doppie, ignora la DIF', 'ATK +{q}% of HP, Spark damage +{sp}%, BBs cast twice, ignores DEF', 'ATQ +{q}% de los PV, daño de Chispa +{sp}%, BB dobles, ignora la DEF', 'ATQ +{q}% des PV, dégâts d’Étincelle +{sp}%, BB doublées, ignore la DÉF', '攻击 +HP的{q}%，火花伤害 +{sp}%，BB发动2次，无视防御', '攻撃 +HPの{q}%、スパークダメージ +{sp}%、BB2回発動、防御無視']
};

function dbbPick(arr) {
    if (!arr) return '';
    const i = DBB_LANGS.indexOf(dbbLang());
    return arr[i < 0 ? 1 : i] || arr[1];
}

function dbbFill(arr, vars = {}) {
    return dbbPick(arr).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));
}

function dbbText(key, vars) { return dbbFill(DBB_TEXTS[key], vars); }

// "a, b e c" nella lingua scelta
function dbbJoin(list) {
    const lang = dbbLang();
    if (lang === 'zh-CN' || lang === 'ja') return list.join(lang === 'ja' ? '・' : '、');
    if (list.length < 2) return list.join('');
    const and = { it: ' e ', es: ' y ', fr: ' et ' }[lang] || ' and ';
    return list.slice(0, -1).join(', ') + and + list[list.length - 1];
}

function dbbTurnText(n) { return n === 1 ? dbbText('turn1') : dbbText('turns', { n }); }

// Durata degli effetti: +1 turno al livello 3 e +1 al livello 5 (mai oltre 5 turni, 3 per le BB doppie)
function dbbTurnsAt(f, level) {
    if (!f.d || f.d >= 99 || f.k === 'extra') return f.d;
    const cap = f.k === 'recast' ? 3 : 5;
    if (f.d >= cap) return f.d;
    return Math.min(cap, f.d + (level >= 5 ? 2 : level >= 3 ? 1 : 0));
}

function dbbIconHtml(code) {
    const sheet = DBB_ICON_SHEETS[code[0]];
    const n = Number(code.slice(1));
    const col = n % 15, row = Math.floor(n / 15);
    return `<i class="dbb-ic" style="background-image:url('${sheet.src}');background-size:1500% ${sheet.rows * 100}%;background-position:${(col / 14 * 100).toFixed(3)}% ${(row / (sheet.rows - 1) * 100).toFixed(3)}%"></i>`;
}

const dbbNum = n => (typeof n === 'number' ? n.toLocaleString('en-US') : String(n));

// testo di un effetto, nella lingua scelta
function dbbEffectText(f) {
    let key = f.k;
    if (key === 'ail' && f.a.length === DBB_AILMENT_ORDER.length) key = 'ailAll';
    if (key === 'eldmg' && f.e.length === DBB_ELEMENT_ORDER.length) key = 'eldmgAll';
    if (key === 'angel' && !f.r) key = 'angel0';
    if (key === 'bbTurn' && f.n >= 999) key = 'bbTurnFull';
    const v = {};
    ['n', 'c', 'h', 'f', 't', 'a', 'b', 'i', 'r'].forEach(k => { if (typeof f[k] === 'number') v[k] = dbbNum(f[k]); });
    if (Array.isArray(f.s)) v.s = dbbJoin(f.s.map(s => dbbPick(DBB_STATS[s])));
    if (f.k === 'rel') v.f = dbbPick(DBB_FROM[f.f]);
    if (f.k === 'drops') v.w = ['b', 'h', 'i'].filter(k => f[k]).map(k => `${dbbPick(DBB_DROP[k])} +${f[k]}%`).join(', ');
    if (f.e) v.e = dbbJoin([].concat(f.e).map(e => dbbPick(DBB_EL[e])));
    if (Array.isArray(f.a)) v.a = dbbJoin(f.a.map(a => dbbPick(DBB_AIL[a])));
    if (Array.isArray(f.w)) v.w = dbbJoin(f.w.map(w => dbbPick(DBB_PURGE[w])));
    return dbbFill(DBB_FX[key], v);
}
// icone di un effetto (codici delle caselle)
function dbbEffectIcons(f) {
    const ic = DBB_FX_ICON[f.k];
    return [].concat(typeof ic === 'function' ? ic(f) : ic).filter(Boolean);
}
// testo di un effetto di sinergia attivo su un'unità
function dbbSynBuffText(f) {
    if (DBB_NEG[f.s]) return dbbFill(DBB_SYN_BUFF.neg, { v: f.v, w: dbbPick(DBB_NEG[f.s]) });
    return dbbFill(DBB_SYN_BUFF[f.s], f);
}

// righe della sinergia con i valori del livello scelto
function dbbSynergyLines(syn, level) {
    const f = syn.fx, i = level - 1;
    const at = x => (Array.isArray(x) ? x[i] : x);
    const v = {};
    ['a', 'b', 'n', 'h', 'p', 'q', 's', 'l', 'f', 'u'].forEach(k => { if (f[k] !== undefined && typeof at(f[k]) === 'number') v[k] = dbbNum(at(f[k])); });
    if (f.t) v.t = dbbTurnText(at(f.t));
    if (f.k === 'dot') v.e = dbbPick(DBB_EL[f.foe]);
    if (f.k === 'steam') { v.c = dbbTurnText(at(f.c)); v.i = dbbTurnText(at(f.i)); }
    let rows = DBB_SYN[f.k];
    if (f.k === 'neg') {
        if (!f.pg) rows = DBB_SYN['neg_' + f.w];
        else v.w = dbbPick(DBB_NEG[f.w]);
    }
    const lines = rows.map(r => dbbFill(r, v));
    if (f.bc) lines.push(dbbFill(DBB_SYN.mistBc[0], { t: dbbTurnText(at(f.bc)) }));
    return lines;
}

// materiali per arrivare a un livello di legame: [tipo, elemento, quantità]
function dbbMaterials(syn, level) {
    const a = syn.el[0], b = syn.el[1], same = a === b;
    if (level === 1) return same ? [['g1', a, 2]] : [['g1', a, 1], ['g1', b, 1]];
    if (level === 2) return same ? [['g1', a, 2]] : [['g1', a, 1], ['g1', b, 1]];
    if (level === 3) return same ? [['g1', a, 3]] : [['g1', a, 2], ['g1', b, 1]];
    if (level === 4) return [['g2', a, 1], ['g1', b, 3]];
    const golem = syn.sw ? b : a, shard = syn.sw ? a : b;
    return level === 5
        ? [['g2', golem, 1], ['tome', '', 25], ['shard', shard, 300]]
        : [['g3', golem, 1], ['tome', '', 35], ['shard', shard, 500]];
}

const dbbCost = (row, level) => (row.s === 'Steam' ? DBB_COST_STEAM : DBB_COST)[level - 1];
const dbbBonus = (row, level) => (row.bn || (row.s === 'Steam' ? DBB_BONUS_STEAM : DBB_BONUS))[level - 1];
const dbbHelp = () => { const i = DBB_LANGS.indexOf(dbbLang()); return DBB_HELP[i < 0 ? 1 : i]; };
// Zel e Karma per arrivare a ogni livello di legame
const DBB_ZEL = [0, 1500000, 2000000, 2500000, 3000000, 3500000];
const DBB_KARMA = [0, 500000, 750000, 1000000, 1250000, 1500000];

let dbbLoading = null;
function dbbLoad() {
    if (!dbbLoading) dbbLoading = fetch('../data/unit-dbb.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
    return dbbLoading;
}

return {
    MAX: 6, IMG: '../img/DBB/', ELEMENTS: DBB_ELEMENT_ORDER, ZEL: DBB_ZEL, KARMA: DBB_KARMA,
    load: dbbLoad, text: dbbText, join: dbbJoin, turnText: dbbTurnText, turnsAt: dbbTurnsAt,
    effectText: dbbEffectText, effectIcons: dbbEffectIcons, iconHtml: dbbIconHtml,
    synergyLines: dbbSynergyLines, synBuffText: dbbSynBuffText, materials: dbbMaterials,
    cost: dbbCost, bonus: dbbBonus, help: dbbHelp
};
})();
