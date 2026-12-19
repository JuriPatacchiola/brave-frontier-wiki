// CREA GLI SPRITE DELLE UNITÀ PER IL SITO (al posto dei video)
// -------------------------------------------------------------------------------------------
// Legge i file originali del gioco dalla tua cartella "Animaction Files":
//   cgg\unit_cgg_<id>.csv          come si montano i pezzi di ogni fotogramma
//   cgs\unit_idle_cgs_<id>.csv     la mossa "idle" (fermo)
//   cgs\unit_atk_cgs_<id>.csv      la mossa "atk" (attacco; è anche la posa del BB)
//   cgs\unit_move_cgs_<id>.csv     la mossa "move" (lo scatto verso il nemico)
//   img\unit_anime_<id>.png        il foglio con i pezzi
// e per ogni unità del sito scrive nella cartella "sprite" del sito:
//   sprite\<id>.json   tutte le mosse (idle, atk, move) e come si montano i fotogrammi
//   sprite\<id>.png    il foglio dei pezzi (copiato così com'è)
//   sprite\index.json  l'elenco delle unità che hanno lo sprite (il sito guarda qui)
// Il sito disegna le animazioni da questi file, come fa il gioco: niente più video per queste unità.
// Le unità senza file in "Animaction Files" continuano a usare i video di prima.
//
// Come si usa: doppio clic su tools\crea-sprite.bat
// oppure dalla cartella del sito, nel terminale di VS Code:
//   node tools/crea-sprite.cjs "D:\Animaction Files"
// Quando migliori o aggiorni dei file in "Animaction Files", rilancialo: rifà solo le unità cambiate.
// Non servono altri programmi (solo Node, che hai già).
// -------------------------------------------------------------------------------------------
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const VERSION = 2;
const SITE = path.resolve(__dirname, '..');
const SOURCE = path.resolve(process.argv[2] || 'D:\\Animaction Files');
const OUT = path.join(SITE, 'sprite');
const ADD_DARK = 8;      // pezzi "che si sommano" (luci): i pixel più scuri di così non si vedono
const SOLID_ALPHA = 128; // per la sagoma del personaggio fermo: solo i pixel pieni

/* ---------- PNG: lettura (solo con zlib, già dentro Node) ---------- */
function readPng(file) {
    const buf = fs.readFileSync(file);
    if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error("non e' un PNG");
    let p = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null;
    const idat = [];
    while (p + 8 <= buf.length) {
        const len = buf.readUInt32BE(p);
        const name = buf.toString('ascii', p + 4, p + 8);
        const data = buf.subarray(p + 8, p + 8 + len);
        if (name === 'IHDR') {
            width = data.readUInt32BE(0); height = data.readUInt32BE(4);
            depth = data[8]; type = data[9]; interlace = data[12];
        } else if (name === 'PLTE') palette = data;
        else if (name === 'tRNS') trns = data;
        else if (name === 'IDAT') idat.push(data);
        else if (name === 'IEND') break;
        p += 12 + len;
    }
    if (interlace) throw new Error('PNG interlacciato: non supportato');
    if (depth === 16) throw new Error('PNG a 16 bit: non supportato');
    const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
    if (!channels) throw new Error('tipo di PNG sconosciuto');
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const bpp = Math.max(1, (channels * depth) >> 3);
    const stride = Math.ceil(width * channels * depth / 8);
    const lines = Buffer.alloc(stride * height);
    let prev = Buffer.alloc(stride);
    for (let y = 0; y < height; y++) {
        const f = raw[y * (stride + 1)];
        const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        const out = lines.subarray(y * stride, (y + 1) * stride);
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
            let v = line[x];
            if (f === 1) v += a;
            else if (f === 2) v += b;
            else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) {
                const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
                v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
            }
            out[x] = v & 255;
        }
        prev = out;
    }
    // tutto in RGBA
    const rgba = Buffer.alloc(width * height * 4);
    const sample = (row, i) => {
        if (depth === 8) return row[i];
        const per = 8 / depth, byte = row[Math.floor(i / per)];
        const shift = 8 - depth * (1 + (i % per));
        return (byte >> shift) & ((1 << depth) - 1);
    };
    const scale = depth < 8 && type !== 3 ? 255 / ((1 << depth) - 1) : 1;
    for (let y = 0; y < height; y++) {
        const row = lines.subarray(y * stride, (y + 1) * stride);
        for (let x = 0; x < width; x++) {
            const o = (y * width + x) * 4;
            if (type === 3) {
                const i = sample(row, x);
                rgba[o] = palette[i * 3]; rgba[o + 1] = palette[i * 3 + 1]; rgba[o + 2] = palette[i * 3 + 2];
                rgba[o + 3] = trns && i < trns.length ? trns[i] : 255;
            } else if (type === 0 || type === 4) {
                const g = Math.round(sample(row, x * channels) * scale);
                rgba[o] = rgba[o + 1] = rgba[o + 2] = g;
                rgba[o + 3] = type === 4 ? row[x * 2 + 1] : 255;
            } else {
                rgba[o] = row[x * channels]; rgba[o + 1] = row[x * channels + 1]; rgba[o + 2] = row[x * channels + 2];
                rgba[o + 3] = type === 6 ? row[x * 4 + 3] : 255;
            }
        }
    }
    return { width, height, rgba };
}

/* ---------- file cgg / cgs ---------- */
function readCsv(file) {
    if (!fs.existsSync(file)) return null;
    return fs.readFileSync(file, 'utf8').split(/\r?\n/)
        .map(l => l.trim().replace(/,+$/, ''))
        .filter(Boolean)
        .map(l => l.split(',').map(Number));
}
// una riga del cgg: ancora, numero di pezzi, poi per ogni pezzo
// x, y, specchio, fusione, opacità, rotazione, sx, sy, w, h, pagina
function readCgg(file) {
    const rows = readCsv(file);
    if (!rows) return null;
    return rows.map(v => {
        const n = v[1] || 0, parts = [];
        for (let k = 0; k < n; k++) {
            const p = v.slice(2 + k * 11, 2 + (k + 1) * 11);
            if (p.length === 11 && p.every(Number.isFinite)) parts.push(p);
        }
        return parts;
    });
}
// una riga del cgs: fotogramma, spostamento x, spostamento y, durata (in sessantesimi di secondo)
function readCgs(file) {
    const rows = readCsv(file);
    return rows ? rows.filter(r => r.length >= 4 && r.every(Number.isFinite)).map(r => r.slice(0, 4)) : null;
}

/* ---------- misure ---------- */
// rettangolo dei pixel visibili dentro un pezzo del foglio (null = pezzo vuoto)
function tightRect(sheet, sx, sy, w, h, add, minAlpha) {
    let l = w, t = h, r = -1, b = -1;
    for (let y = 0; y < h; y++) {
        const yy = sy + y;
        if (yy < 0 || yy >= sheet.height) continue;
        for (let x = 0; x < w; x++) {
            const xx = sx + x;
            if (xx < 0 || xx >= sheet.width) continue;
            const o = (yy * sheet.width + xx) * 4;
            const a = sheet.rgba[o + 3];
            // i pezzi che si sommano si vedono solo dove sono chiari
            const seen = add
                ? Math.max(sheet.rgba[o], sheet.rgba[o + 1], sheet.rgba[o + 2]) * a / 255 > ADD_DARK
                : a >= minAlpha;
            if (!seen) continue;
            if (x < l) l = x;
            if (x > r) r = x;
            if (y < t) t = y;
            if (y > b) b = y;
        }
    }
    return r < 0 ? null : [l, t, r + 1, b + 1];
}

// angoli del rettangolo visibile di un pezzo, girato e specchiato come nel gioco, aggiunti al riquadro
function growBox(box, part, rect, dx, dy) {
    const [x, y, mirror, , , rotation, , , w, h] = part;
    const cx = x + dx + w / 2, cy = y + dy + h / 2;
    const a = (rotation || 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const xs = [rect[0] - w / 2, rect[2] - w / 2].map(v => (mirror & 1 ? -v : v));
    const ys = [rect[1] - h / 2, rect[3] - h / 2].map(v => (mirror & 2 ? -v : v));
    xs.forEach(px => ys.forEach(py => {
        const X = cx + px * cos - py * sin, Y = cy + px * sin + py * cos;
        if (X < box[0]) box[0] = X;
        if (Y < box[1]) box[1] = Y;
        if (X > box[2]) box[2] = X;
        if (Y > box[3]) box[3] = Y;
    }));
}

/* ---------- un'unità ---------- */
function sourceFiles(id) {
    return {
        cgg: path.join(SOURCE, 'cgg', `unit_cgg_${id}.csv`),
        idle: path.join(SOURCE, 'cgs', `unit_idle_cgs_${id}.csv`),
        atk: path.join(SOURCE, 'cgs', `unit_atk_cgs_${id}.csv`),
        move: path.join(SOURCE, 'cgs', `unit_move_cgs_${id}.csv`),
        png: path.join(SOURCE, 'img', `unit_anime_${id}.png`)
    };
}

// "impronta" dei file di partenza: se non cambia, l'unità non si rifà
function stampOf(files) {
    return VERSION + ':' + Object.values(files).map(f => {
        try { const s = fs.statSync(f); return s.size + '-' + Math.round(s.mtimeMs); } catch (err) { return '-'; }
    }).join(',');
}

function buildUnit(id, files) {
    const cgg = readCgg(files.cgg);
    const seq = {
        idle: readCgs(files.idle) || [],
        atk: readCgs(files.atk) || [],
        move: readCgs(files.move) || []
    };
    if (!cgg || !seq.idle.length || !fs.existsSync(files.png)) return { skip: 'mancano dei file' };
    // fotogrammi usati, nell'ordine in cui compaiono
    const used = [];
    ['idle', 'atk', 'move'].forEach(k => seq[k].forEach(s => { if (!used.includes(s[0])) used.push(s[0]); }));
    const missing = used.filter(f => !cgg[f]);
    if (missing.length) {
        // un cgs che usa fotogrammi che il cgg non ha: si tolgono quei passi
        ['idle', 'atk', 'move'].forEach(k => { seq[k] = seq[k].filter(s => cgg[s[0]]); });
        if (!seq.idle.length) return { skip: "l'idle usa fotogrammi che nel cgg non ci sono" };
        used.splice(0, used.length, ...used.filter(f => cgg[f]));
    }
    const sheet = readPng(files.png);
    const rects = new Map();
    const rectOf = (p, minAlpha) => {
        const add = p[3] === 1;
        const key = `${p[6]},${p[7]},${p[8]},${p[9]},${add ? 1 : 0},${minAlpha}`;
        if (!rects.has(key)) rects.set(key, tightRect(sheet, p[6], p[7], p[8], p[9], add, minAlpha));
        return rects.get(key);
    };
    let otherPages = 0, outside = 0;
    const index = new Map(used.map((f, i) => [f, i]));
    const frames = used.map(f => cgg[f].filter(p => {
        if (p[8] <= 0 || p[9] <= 0 || p[4] <= 0) return false;
        if (p[10]) { otherPages++; return false; }
        if (p[6] < 0 || p[7] < 0 || p[6] + p[8] > sheet.width || p[7] + p[9] > sheet.height) outside++;
        return !!rectOf(p, 1);
    }).map(p => p.slice(0, 10)));
    // riquadro di ogni mossa e di tutte insieme (con gli spostamenti dei cgs)
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const boxes = {};
    ['idle', 'atk', 'move'].forEach(k => {
        const b = [Infinity, Infinity, -Infinity, -Infinity];
        seq[k].forEach(([f, dx, dy]) => frames[index.get(f)].forEach(p => growBox(b, p, rectOf(p, 1), dx, dy)));
        if (!Number.isFinite(b[0])) return;
        boxes[k] = b;
        box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]);
        box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]);
    });
    if (!Number.isFinite(box[0])) return { skip: 'fotogrammi vuoti' };
    // sagoma del personaggio fermo: primo fotogramma dell'idle, solo i pezzi pieni
    const [f0, dx0, dy0] = seq.idle[0];
    const stand = [Infinity, Infinity, -Infinity, -Infinity];
    frames[index.get(f0)].forEach(p => {
        if (p[3] === 1 || p[4] < 50) return;
        const r = rectOf(p, SOLID_ALPHA);
        if (r) growBox(stand, p, r, dx0, dy0);
    });
    const round = b => [Math.floor(b[0]), Math.floor(b[1]), Math.ceil(b[2]), Math.ceil(b[3])];
    const step = s => [index.get(s[0]), s[1], s[2], s[3]];
    const data = {
        v: VERSION,
        id,
        img: `${id}.png`,
        size: [sheet.width, sheet.height],
        box: round(box),
        boxes: Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, round(b)])),
        stand: Number.isFinite(stand[0]) ? round(stand) : round(box),
        idle: seq.idle.map(step),
        atk: seq.atk.map(step),
        move: seq.move.map(step),
        frames
    };
    return { data, otherPages, outside };
}

/* ---------- tutte le unità del sito ---------- */
function main() {
    if (!fs.existsSync(path.join(SOURCE, 'cgg')) || !fs.existsSync(path.join(SOURCE, 'cgs'))) {
        console.error(`Non trovo le cartelle "cgg" e "cgs" dentro: ${SOURCE}`);
        console.error('Scrivi il percorso giusto, per esempio: node tools/crea-sprite.cjs "D:\\Animaction Files"');
        process.exit(1);
    }
    const units = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'units.json'), 'utf8'));
    const ids = [...new Set(units.map(u => String(u.realId || '')).filter(id => /^\d+$/.test(id)))];
    fs.mkdirSync(OUT, { recursive: true });
    const done = [];
    let written = 0, same = 0, missing = 0, errors = 0, bytes = 0;
    const problems = [];
    const t0 = Date.now();
    ids.forEach((id, n) => {
        if ((n + 1) % 100 === 0) process.stdout.write(`  ${n + 1}/${ids.length}...\n`);
        const files = sourceFiles(id);
        const jsonFile = path.join(OUT, `${id}.json`);
        const pngFile = path.join(OUT, `${id}.png`);
        if (!fs.existsSync(files.cgg) || !fs.existsSync(files.idle) || !fs.existsSync(files.png)) { missing++; return; }
        const stamp = stampOf(files);
        // già fatta e niente è cambiato: non si rilegge
        try {
            const old = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
            if (old.stamp === stamp && fs.existsSync(pngFile) && fs.statSync(pngFile).size === fs.statSync(files.png).size) {
                done.push(id);
                same++;
                bytes += fs.statSync(jsonFile).size + fs.statSync(pngFile).size;
                return;
            }
        } catch (err) { /* non c'è ancora */ }
        let res;
        try { res = buildUnit(id, files); } catch (err) { res = { skip: 'errore: ' + err.message }; }
        if (res.skip) {
            if (res.skip === 'mancano dei file') missing++;
            else { errors++; problems.push(`${id}: ${res.skip}`); }
            return;
        }
        if (res.otherPages) problems.push(`${id}: ${res.otherPages} pezzi su un altro foglio (non usati)`);
        if (res.outside) problems.push(`${id}: ${res.outside} pezzi escono dal foglio`);
        res.data.stamp = stamp;
        const text = JSON.stringify(res.data);
        const png = fs.readFileSync(files.png);
        if (!fs.existsSync(pngFile) || !fs.readFileSync(pngFile).equals(png)) fs.writeFileSync(pngFile, png);
        if (!fs.existsSync(jsonFile) || fs.readFileSync(jsonFile, 'utf8') !== text) fs.writeFileSync(jsonFile, text);
        bytes += text.length + png.length;
        done.push(id);
        written++;
    });
    // elenco delle unità con lo sprite
    done.sort((a, b) => Number(a) - Number(b));
    const indexText = JSON.stringify({ v: VERSION, ids: done.map(Number) });
    const indexFile = path.join(OUT, 'index.json');
    if (!fs.existsSync(indexFile) || fs.readFileSync(indexFile, 'utf8') !== indexText) fs.writeFileSync(indexFile, indexText);
    console.log('');
    console.log(`Fatto in ${Math.round((Date.now() - t0) / 1000)} secondi. Unita' del sito: ${ids.length}`);
    console.log(`  con lo sprite:              ${done.length}`);
    console.log(`    create o aggiornate:      ${written}`);
    console.log(`    gia' pronte (non toccate): ${same}`);
    console.log(`  senza file del gioco:       ${missing}  (usano ancora i video)`);
    if (errors) console.log(`  con problemi:               ${errors}`);
    console.log(`  grandezza della cartella sprite: ${(bytes / 1048576).toFixed(1)} MB`);
    problems.slice(0, 30).forEach(p => console.log('   - ' + p));
    if (problems.length > 30) console.log(`   ... e altri ${problems.length - 30}`);
}

main();
