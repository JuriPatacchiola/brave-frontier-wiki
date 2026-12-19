// CREA GLI SPRITE DELLE UNITÀ PER IL SITO (al posto dei video)
// -------------------------------------------------------------------------------------------
// Legge i file originali del gioco dalla tua cartella "Animaction Files":
//   cgg\unit_cgg_<id>.csv          come si montano i pezzi di ogni fotogramma
//   cgs\unit_idle_cgs_<id>.csv     la mossa "idle" (fermo)
//   cgs\unit_atk_cgs_<id>.csv      la mossa "atk" (attacco; è anche la posa del BB)
//   cgs\unit_move_cgs_<id>.csv     la mossa "move" (lo scatto verso il nemico)
//   img\unit_anime_<id>.png        il foglio con i pezzi
// Le unità europee si prendono dalla sottocartella "Eu" (Eu\CGG, Eu\CGS, Eu\Img): lì i file possono
// avere la versione nel nome (es. unit_cgg_710195__v2.csv: si usa la più nuova) e possono stare
// in una qualsiasi delle tre cartelle.
// Le unità fatte con SuperAnim (cartella "sam": sam\unit_<id>\unit_anime_<id>.sam più tante piccole
// immagini) si leggono da lì: le immagini si mettono insieme in un solo foglio (sprite\<id>.png)
// e il file .sam va dentro sprite\<id>.json.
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

/* ---------- PNG: scrittura (per il foglio delle unità SuperAnim) ---------- */
const CRC = new Int32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
});
function crc32(buf) {
    let c = -1;
    for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
}
function pngChunk(name, data) {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(name, 4, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
}
function writePng(width, height, rgba) {
    const stride = width * 4;
    const raw = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++) {
        raw[y * (stride + 1)] = 1;   // filtro "Sub": file più piccolo
        for (let x = 0; x < stride; x++) {
            const v = rgba[y * stride + x], a = x >= 4 ? rgba[y * stride + x - 4] : 0;
            raw[y * (stride + 1) + 1 + x] = (v - a) & 255;
        }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
        pngChunk('IEND', Buffer.alloc(0))
    ]);
}

/* ---------- file SuperAnim (.sam) ----------
   Come il lettore del gioco: intestazione "MAS.", fotogrammi al secondo, la scena (x, y, larghezza, altezza
   in ventesimi di pixel: numeri corti o lunghi), le immagini (nome, grandezza, posizione di base), poi
   i fotogrammi (pezzi tolti, aggiunti, spostati) e i nomi delle mosse (Idle, Move, Attack, Dead...). */
function readSamWith(b, longHeader) {
    let p = 0;
    const byte = () => b[p++];
    const short = () => { const n = b.readInt16LE(p); p += 2; return n; };
    const ushort = () => { const n = b.readUInt16LE(p); p += 2; return n; };
    const long = () => { const n = b.readInt32LE(p); p += 4; return n; };
    const text = () => { const n = ushort(); const t = b.toString('latin1', p, p + n); p += n; return t; };
    if (b.toString('latin1', 0, 4) !== 'MAS.') throw new Error('file .sam non valido');
    p = 8;
    const fps = byte() || 24;
    const scene = longHeader ? [long(), long(), long(), long()] : [short(), short(), short(), short()];
    const nImg = ushort();
    const images = [];
    for (let i = 0; i < nImg; i++) {
        const name = text();
        const w = short(), h = short();
        const l0 = long(), l1 = long(), l2 = long(), l3 = long();
        const tx = short(), ty = short();
        images.push({ name, w, h, a: l0 / 65536, b: l2 / 65536, c: l1 / 65536, d: l3 / 65536, tx, ty });
    }
    const nFrames = ushort();
    const objects = new Map();
    const frames = [];
    const labels = {};
    for (let f = 0; f < nFrames && p < b.length; f++) {
        const flags = byte();
        if (flags & 0x01) { const n = byte(); for (let i = 0; i < n; i++) objects.delete(ushort()); }
        if (flags & 0x02) {
            const n = byte();
            for (let i = 0; i < n; i++) {
                const id = ushort() & 0x07FF;
                const img = byte();
                const o = objects.get(id) || { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
                o.img = img;
                o.alpha = 1;
                objects.set(id, o);
            }
        }
        if (flags & 0x04) {
            const n = byte();
            for (let i = 0; i < n; i++) {
                const head = ushort();
                const id = head & 0x03FF;
                const o = objects.get(id) || { img: 0, alpha: 1 };
                o.a = 1; o.b = 0; o.c = 0; o.d = 1;
                if (head & 0x1000) {
                    const l0 = long(), l1 = long(), l2 = long(), l3 = long();
                    o.a = l0 / 65536; o.c = l1 / 65536; o.b = l2 / 65536; o.d = l3 / 65536;
                } else if (head & 0x4000) {
                    const r = short() / 1000;
                    o.a = Math.cos(r); o.c = -Math.sin(r); o.b = Math.sin(r); o.d = Math.cos(r);
                }
                if (head & 0x0800) { o.x = long(); o.y = long(); } else { o.x = short(); o.y = short(); }
                if (head & 0x2000) { p += 3; o.alpha = byte() / 255; }
                objects.set(id, o);
            }
        }
        if (flags & 0x08) labels[text()] = f;
        const list = [];
        [...objects.keys()].sort((x, y) => x - y).forEach(id => {
            const o = objects.get(id);
            if (images[o.img]) list.push([id, o.img, o.a, o.b, o.c, o.d, o.x, o.y, o.alpha]);
        });
        frames.push(list);
    }
    return { fps, scene, images, frames, labels, long: longHeader, complete: p === b.length && frames.length === nFrames };
}
function readSam(file) {
    const b = fs.readFileSync(file);
    try {
        const s = readSamWith(b, false);
        if (s.complete) return s;
    } catch (err) { /* si prova con i numeri lunghi */ }
    const s = readSamWith(b, true);
    if (!s.complete) throw new Error('file .sam non letto fino in fondo');
    return s;
}

// cartelle sam\unit_<id> -> la cartella e il suo file .sam
function scanSam(dir) {
    const found = new Map();
    if (!dir) return found;
    let dirs = [];
    try { dirs = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()); } catch (err) { return found; }
    dirs.forEach(d => {
        const m = /^unit_(\d+)$/i.exec(d.name);
        if (!m) return;
        const folder = path.join(dir, d.name);
        let names = [];
        try { names = fs.readdirSync(folder); } catch (err) { return; }
        const sam = names.find(n => n.toLowerCase() === `unit_anime_${m[1]}.sam`) || names.find(n => /\.sam$/i.test(n));
        if (sam) found.set(m[1], { folder, sam: path.join(folder, sam), names });
    });
    return found;
}

// mette le immagini una accanto all'altra, a righe (prima le più alte)
function packRects(list, pad) {
    const order = list.filter(r => r.w > 0 && r.h > 0).sort((a, b) => b.h - a.h || b.w - a.w);
    const area = order.reduce((t, r) => t + (r.w + pad * 2) * (r.h + pad * 2), 0);
    const W = Math.max(16, ...order.map(r => r.w + pad * 2), Math.ceil(Math.sqrt(area) * 1.1));
    let x = 0, y = 0, rowH = 0;
    order.forEach(r => {
        const rw = r.w + pad * 2, rh = r.h + pad * 2;
        if (x + rw > W) { x = 0; y += rowH; rowH = 0; }
        r.nx = x + pad; r.ny = y + pad;
        x += rw; rowH = Math.max(rowH, rh);
    });
    return { W, H: Math.max(1, y + rowH) };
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

/* ---------- dove sono i file ---------- */
// sottocartella di "dir" con questo nome (maiuscole e minuscole non contano)
function subDir(dir, name) {
    try {
        const d = fs.readdirSync(dir, { withFileTypes: true }).find(e => e.isDirectory() && e.name.toLowerCase() === name);
        return d ? path.join(dir, d.name) : null;
    } catch (err) { return null; }
}

// tutti i file del gioco in queste cartelle (solo quelle, non le sottocartelle):
// "tipo:id" -> il file con la versione più nuova (unit_cgg_123__v2.csv è più nuovo di unit_cgg_123.csv)
const FILE_RE = /^unit_(?:(cgg)|(idle|atk|move)_cgs|(anime))_(\d+)(?:__v(\d+))?\.(csv|png)$/i;
function scanFiles(dirs) {
    const found = new Map();
    dirs.filter(Boolean).forEach(dir => {
        let names = [];
        try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name); } catch (err) { return; }
        names.forEach(name => {
            const m = FILE_RE.exec(name);
            if (!m) return;
            const kind = m[1] ? 'cgg' : m[2] ? m[2].toLowerCase() : 'png';
            if ((kind === 'png') !== (m[6].toLowerCase() === 'png')) return;
            const key = kind + ':' + m[4];
            const ver = m[5] ? Number(m[5]) : 1;
            const old = found.get(key);
            if (!old || ver > old.ver) found.set(key, { file: path.join(dir, name), ver });
        });
    });
    return found;
}

// i file di un'unità in una delle due raccolte (null se manca qualcosa di indispensabile)
function filesIn(set, id) {
    const get = k => (set.files.get(k + ':' + id) || {}).file || null;
    const files = { cgg: get('cgg'), idle: get('idle'), atk: get('atk'), move: get('move'), png: get('png') };
    return files.cgg && files.idle && files.png ? Object.assign(files, { from: set.name }) : null;
}

let SETS = null;
function sourceFiles(id, european) {
    // unità europee: prima la cartella Eu; le altre: prima le cartelle normali
    const order = european ? [SETS.eu, SETS.main] : [SETS.main, SETS.eu];
    for (const set of order) {
        const files = set && filesIn(set, id);
        if (files) return files;
    }
    // unità SuperAnim (cartella sam)
    const sam = SETS.sam && SETS.sam.get(id);
    return sam ? { from: 'sam', sam } : null;
}

/* ---------- un'unità ---------- */

// "impronta" dei file di partenza: se non cambia, l'unità non si rifà
function stampOf(files) {
    if (files.from === 'sam') {
        // il .sam e tutte le immagini della cartella
        let size = 0, time = 0, count = 0;
        files.sam.names.forEach(n => {
            try { const st = fs.statSync(path.join(files.sam.folder, n)); size += st.size; time = Math.max(time, st.mtimeMs); count++; } catch (err) { /* niente */ }
        });
        return `${VERSION}:sam:${count}-${size}-${Math.round(time)}`;
    }
    return VERSION + ':' + files.from + ':' + ['cgg', 'idle', 'atk', 'move', 'png'].map(k => {
        try { const s = fs.statSync(files[k]); return path.basename(files[k]) + '-' + s.size + '-' + Math.round(s.mtimeMs); } catch (err) { return '-'; }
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

/* ---------- un'unità SuperAnim ---------- */
function buildSamUnit(id, files) {
    const sam = readSam(files.sam.sam);
    const byName = new Map(files.sam.names.map(n => [n.toLowerCase(), n]));
    // le immagini dei pezzi, tutte in un foglio
    let missingPics = 0;
    const pics = sam.images.map(im => {
        const name = byName.get(String(im.name).toLowerCase());
        if (!name) { missingPics++; return { w: 0, h: 0, png: null }; }
        const png = readPng(path.join(files.sam.folder, name));
        return { w: png.width, h: png.height, png };
    });
    const PAD = 2;
    const { W, H } = packRects(pics, PAD);
    const atlas = Buffer.alloc(W * H * 4);
    pics.forEach(r => {
        if (!r.png) return;
        for (let y = 0; y < r.h; y++) r.png.rgba.copy(atlas, ((r.ny + y) * W + r.nx) * 4, y * r.w * 4, (y + 1) * r.w * 4);
    });
    // rettangolo visibile di ogni immagine (tutti i pixel e solo quelli pieni)
    const sheet = { width: W, height: H, rgba: atlas };
    pics.forEach(r => {
        r.vis = r.png ? tightRect(sheet, r.nx, r.ny, r.w, r.h, false, 1) : null;
        r.solid = r.png ? tightRect(sheet, r.nx, r.ny, r.w, r.h, false, SOLID_ALPHA) : null;
    });
    // il punto dell'unità: in basso al centro della scena del file (ventesimi di pixel)
    const [sx, sy, sw, sh] = sam.scene;
    const ax = sx + sw / 2, ay = sy + sh;
    // mosse: dal nome del punto fino al punto dopo
    const marks = Object.entries(sam.labels).sort((a, b) => a[1] - b[1]);
    const range = names => {
        const i = marks.findIndex(([n]) => names.includes(n.toLowerCase()));
        if (i < 0) return null;
        const end = i + 1 < marks.length ? marks[i + 1][1] : sam.frames.length;
        return end > marks[i][1] ? [marks[i][1], end] : null;
    };
    const seqs = {
        idle: range(['idle', 'wait', 'stand']) || (sam.frames.length ? [0, marks.length > 1 ? marks[1][1] : sam.frames.length] : null),
        atk: range(['attack', 'atk']),
        move: range(['move', 'run', 'dash'])
    };
    if (!seqs.idle) return { skip: 'nel file .sam non ci sono fotogrammi' };
    const grow = (box, o, rect) => {
        const im = sam.images[o[1]];
        const [, , a, b, c, d, x, y] = o;
        [[rect[0], rect[1]], [rect[2], rect[1]], [rect[0], rect[3]], [rect[2], rect[3]]].forEach(([u, v]) => {
            const x1 = im.a * u + im.c * v + im.tx, y1 = im.b * u + im.d * v + im.ty;
            const X = (a * x1 + c * y1 + x - ax) / 20, Y = (b * x1 + d * y1 + y - ay) / 20;
            if (X < box[0]) box[0] = X;
            if (Y < box[1]) box[1] = Y;
            if (X > box[2]) box[2] = X;
            if (Y > box[3]) box[3] = Y;
        });
    };
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const boxes = {};
    Object.entries(seqs).forEach(([k, r]) => {
        if (!r) return;
        const b = [Infinity, Infinity, -Infinity, -Infinity];
        for (let f = r[0]; f < r[1]; f++) sam.frames[f].forEach(o => { if (o[8] > 0.01 && pics[o[1]].vis) grow(b, o, pics[o[1]].vis); });
        if (!Number.isFinite(b[0])) return;
        boxes[k] = b;
        box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]);
        box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]);
    });
    if (!Number.isFinite(box[0])) return { skip: 'fotogrammi vuoti' };
    const stand = [Infinity, Infinity, -Infinity, -Infinity];
    sam.frames[seqs.idle[0]].forEach(o => { if (o[8] >= 0.5 && pics[o[1]].solid) grow(stand, o, pics[o[1]].solid); });
    const round = b => [Math.floor(b[0]), Math.floor(b[1]), Math.ceil(b[2]), Math.ceil(b[3])];
    const data = {
        v: VERSION,
        id,
        type: 'sam',
        img: `${id}.png`,
        size: [W, H],
        fps: sam.fps,
        anchor: [ax, ay],
        // per ogni immagine del .sam: dov'è nel foglio
        pics: pics.map(r => (r.png ? [r.nx, r.ny, r.w, r.h] : [0, 0, 0, 0])),
        seq: Object.fromEntries(Object.entries(seqs).filter(([, r]) => r)),
        box: round(box),
        boxes: Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, round(b)])),
        stand: Number.isFinite(stand[0]) ? round(stand) : round(box),
        sam: fs.readFileSync(files.sam.sam).toString('base64')
    };
    return { data, png: writePng(W, H, atlas), missingPics };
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
    // unità europee: immagini in "img Europe" o video nella cartella EU
    const european = new Set(units.filter(u => /img Europe/i.test(u.image || '') || /\/EU\//.test(JSON.stringify(u.animations || {})))
        .map(u => String(u.realId)));
    const eu = subDir(SOURCE, 'eu');
    SETS = {
        main: { name: 'main', files: scanFiles(['cgg', 'cgs', 'img'].map(n => subDir(SOURCE, n))) },
        eu: eu ? { name: 'eu', files: scanFiles(['cgg', 'cgs', 'img'].map(n => subDir(eu, n))) } : null,
        sam: scanSam(subDir(SOURCE, 'sam'))
    };
    if (eu) console.log(`Cartella delle unita' europee: ${eu}`);
    let fromEu = 0, fromSam = 0;
    fs.mkdirSync(OUT, { recursive: true });
    const done = [];
    let written = 0, same = 0, missing = 0, errors = 0, bytes = 0;
    const problems = [];
    const t0 = Date.now();
    ids.forEach((id, n) => {
        if ((n + 1) % 100 === 0) process.stdout.write(`  ${n + 1}/${ids.length}...\n`);
        const files = sourceFiles(id, european.has(id));
        const jsonFile = path.join(OUT, `${id}.json`);
        const pngFile = path.join(OUT, `${id}.png`);
        if (!files) { missing++; return; }
        if (files.from === 'eu') fromEu++;
        if (files.from === 'sam') fromSam++;
        const stamp = stampOf(files);
        // già fatta e niente è cambiato: non si rilegge
        try {
            const old = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
            if (old.stamp === stamp && fs.existsSync(pngFile) && (files.from === 'sam' || fs.statSync(pngFile).size === fs.statSync(files.png).size)) {
                done.push(id);
                same++;
                bytes += fs.statSync(jsonFile).size + fs.statSync(pngFile).size;
                return;
            }
        } catch (err) { /* non c'è ancora */ }
        let res;
        try { res = files.from === 'sam' ? buildSamUnit(id, files) : buildUnit(id, files); } catch (err) { res = { skip: 'errore: ' + err.message }; }
        if (res.skip) {
            if (res.skip === 'mancano dei file') missing++;
            else { errors++; problems.push(`${id}: ${res.skip}`); }
            return;
        }
        if (res.otherPages) problems.push(`${id}: ${res.otherPages} pezzi su un altro foglio (non usati)`);
        if (res.outside) problems.push(`${id}: ${res.outside} pezzi escono dal foglio`);
        if (res.missingPics) problems.push(`${id}: ${res.missingPics} immagini del .sam non trovate`);
        res.data.stamp = stamp;
        const text = JSON.stringify(res.data);
        const png = res.png || fs.readFileSync(files.png);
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
    if (SETS.eu) console.log(`    dalla cartella Eu:        ${fromEu}`);
    if (SETS.sam.size) console.log(`    dalla cartella sam:       ${fromSam}`);
    console.log(`    create o aggiornate:      ${written}`);
    console.log(`    gia' pronte (non toccate): ${same}`);
    console.log(`  senza file del gioco:       ${missing}  (usano ancora i video)`);
    if (errors) console.log(`  con problemi:               ${errors}`);
    console.log(`  grandezza della cartella sprite: ${(bytes / 1048576).toFixed(1)} MB`);
    problems.slice(0, 30).forEach(p => console.log('   - ' + p));
    if (problems.length > 30) console.log(`   ... e altri ${problems.length - 30}`);
}

main();
