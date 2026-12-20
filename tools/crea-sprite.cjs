// CREA GLI SPRITE DELLE UNITÀ PER IL SITO (al posto dei video)
// -------------------------------------------------------------------------------------------
// Legge i file originali del gioco dalla tua cartella "Animaction Files" e per ogni unità del sito
// scrive nella cartella "sprite" del sito:
//   sprite\<id>.json   tutte le mosse (idle, atk, move) e come si montano i fotogrammi
//   sprite\<id>.png    il foglio dei pezzi
//   sprite\index.json  l'elenco delle unità che hanno lo sprite (il sito guarda qui)
// Il sito disegna le animazioni da questi file, come fa il gioco: niente più video per queste unità.
//
// DOVE CERCA I FILE (in tutta la cartella "Animaction Files", sottocartelle comprese):
//   unit_cgg_<id>.csv         come si montano i pezzi di ogni fotogramma
//   unit_idle_cgs_<id>.csv    la mossa "idle" (fermo)
//   unit_atk_cgs_<id>.csv     la mossa "atk" (attacco; è anche la posa del BB)
//   unit_move_cgs_<id>.csv    la mossa "move" (lo scatto verso il nemico)
//   unit_anime_<id>.png       il foglio con i pezzi
//  - prima nelle cartelle cgg, cgs e img;
//  - le unità europee prima nella cartella Eu (Eu\CGG, Eu\CGS, Eu\Img);
//  - poi in tutte le altre cartelle e dentro i file .zip (es. "file zip\10324-unita.zip"):
//    se la stessa unità c'è in più posti si usa la versione più recente;
//  - la versione nel nome vale (unit_cgg_710195__v2.csv è più nuovo di unit_cgg_710195.csv);
//  - come nel gioco, alcune unità usano il cgg e i cgs di un'altra unità con il loro foglio
//    (es. Logi 850977 usa unit_cgg_50975.csv e i cgs di 50975; Fire Ghost 10202 quelli di 60132);
//  - le unità SuperAnim: sam\unit_<id>\unit_anime_<id>.sam più tante piccole immagini (vanno
//    tutte in un foglio solo; il .sam va dentro sprite\<id>.json).
// I .csv vanno bene anche salvati da Excel (con il ; al posto della , ).
// Le unità senza file continuano a usare i video di prima: alla fine c'è l'elenco
// (anche nel file "rapporto-sprite.txt" dentro la cartella Animaction Files).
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

const VERSION = 3;
// regola dei pezzi girati (specchio e verso della rotazione): le unità fatte con una regola
// diversa e con pezzi girati si rifanno da sole
const ROT_RULE = 2;
const usesRotation = data => Array.isArray(data.frames) && data.frames.some(parts => parts.some(p => p[5]));
const SITE = path.resolve(__dirname, '..');
const SOURCE = path.resolve(process.argv[2] || 'D:\\Animaction Files');
const OUT = path.join(SITE, 'sprite');
const ADD_DARK = 0;      // pezzi "che si sommano" (luci): conta ogni pixel che non è nero del tutto
const SOLID_ALPHA = 128; // per la sagoma del personaggio fermo: solo i pixel pieni
const MAX_DEPTH = 8;     // fin quante sottocartelle si cerca

/* ---------- PNG: lettura (solo con zlib, già dentro Node) ----------
   Va bene qualsiasi PNG: a colori, in scala di grigi, con tavolozza, 8 o 16 bit, interlacciato. */
function readPng(buf) {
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
    const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
    if (!channels || !width || !height) throw new Error('PNG non leggibile');
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const bpp = Math.max(1, (channels * depth) >> 3);
    const rgba = Buffer.alloc(width * height * 4);
    const max = (1 << depth) - 1;
    // valore del campione numero i della riga (8 bit)
    const sample = (row, i) => {
        if (depth === 8) return row[i];
        if (depth === 16) return row[i * 2];
        const per = 8 / depth, byte = row[Math.floor(i / per)];
        return (byte >> (8 - depth * (1 + (i % per)))) & max;
    };
    const index = (row, i) => (depth === 16 ? (row[i * 2] << 8) | row[i * 2 + 1] : sample(row, i));
    const put = (row, x, o) => {
        if (type === 3) {
            const i = sample(row, x);
            rgba[o] = palette[i * 3]; rgba[o + 1] = palette[i * 3 + 1]; rgba[o + 2] = palette[i * 3 + 2];
            rgba[o + 3] = trns && i < trns.length ? trns[i] : 255;
        } else if (type === 0 || type === 4) {
            const g = depth < 8 ? Math.round(sample(row, x * channels) * 255 / max) : sample(row, x * channels);
            rgba[o] = rgba[o + 1] = rgba[o + 2] = g;
            rgba[o + 3] = type === 4 ? sample(row, x * 2 + 1) : 255;
            if (type === 0 && trns && trns.length >= 2 && index(row, x) === trns.readUInt16BE(0)) rgba[o + 3] = 0;
        } else {
            rgba[o] = sample(row, x * channels); rgba[o + 1] = sample(row, x * channels + 1); rgba[o + 2] = sample(row, x * channels + 2);
            rgba[o + 3] = type === 6 ? sample(row, x * 4 + 3) : 255;
        }
    };
    let pos = 0;
    // toglie i filtri di un'immagine (o di un passaggio dell'interlacciatura) w x h e la mette al suo posto
    const pass = (w, h, x0, y0, dx, dy) => {
        if (!w || !h) return;
        const stride = Math.ceil(w * channels * depth / 8);
        let prev = Buffer.alloc(stride);
        for (let y = 0; y < h; y++) {
            const f = raw[pos];
            const line = raw.subarray(pos + 1, pos + 1 + stride);
            pos += stride + 1;
            const out = Buffer.alloc(stride);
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
            for (let x = 0; x < w; x++) put(out, x, ((y0 + y * dy) * width + x0 + x * dx) * 4);
        }
    };
    if (interlace) {
        [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]].forEach(([x0, y0, dx, dy]) => {
            pass(Math.ceil((width - x0) / dx), Math.ceil((height - y0) / dy), x0, y0, dx, dy);
        });
    } else pass(width, height, 0, 0, 1, 1);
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
// righe di numeri; vanno bene la virgola, il punto e virgola (Excel in italiano) e il tab
// righe del file, valore per valore, lette come le legge l'animator
function readLines(file) {
    if (!file) return null;
    return file.read().toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
        .filter(l => l.trim())
        .map(l => l.split(/[,;\t]/).map(v => v.trim()));
}
// una riga del cgg: numero, numero di pezzi, poi per ogni pezzo
// x, y, specchio, fusione, opacità, rotazione, sx, sy, w, h, pagina
// (i valori vuoti si saltano; le righe con meno di 2 valori non contano, come nell'animator)
function readCgg(file) {
    const rows = readLines(file);
    if (!rows) return null;
    return rows.map(r => r.filter(v => v !== '').map(Number)).filter(v => v.length >= 2).map(v => {
        const n = v[1] || 0, parts = [];
        for (let k = 0; k < n; k++) {
            const p = v.slice(2 + k * 11, 2 + (k + 1) * 11);
            if (p.length === 11) parts.push(p.map(x => (Number.isFinite(x) ? x : 0)));
        }
        return parts;
    });
}
// una riga del cgs: fotogramma, spostamento x, spostamento y, durata (in sessantesimi di secondo)
// come nell'animator: un valore che manca vale 0 (la durata 1); un fotogramma che il cgg non ha
// resta un passo vuoto, con la sua durata
function readCgs(file) {
    const rows = readLines(file);
    if (!rows) return null;
    return rows.map(r => {
        const n = r.map(Number);
        const val = (i, d) => (r[i] !== undefined && Number.isFinite(n[i]) ? n[i] : d);
        return [val(0, 0), val(1, 0), val(2, 0), val(3, 1)];
    });
}

/* ---------- misure ---------- */
// rettangolo dei pixel visibili dentro un pezzo del foglio (null = pezzo vuoto)
function tightRect(sheet, sx, sy, w, h, add, minAlpha) {
    if (!sheet.rgba) return [0, 0, w, h];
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
// (come nelle pagine: prima la rotazione al contrario, poi lo specchio)
function growBox(box, part, rect, dx, dy) {
    const [x, y, mirror, , , rotation, , , w, h] = part;
    const cx = x + dx + w / 2, cy = y + dy + h / 2;
    const a = (rotation || 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const xs = [rect[0] - w / 2, rect[2] - w / 2];
    const ys = [rect[1] - h / 2, rect[3] - h / 2];
    xs.forEach(px => ys.forEach(py => {
        const rx = px * cos + py * sin, ry = py * cos - px * sin;
        const X = cx + (mirror & 1 ? -rx : rx), Y = cy + (mirror & 2 ? -ry : ry);
        if (X < box[0]) box[0] = X;
        if (Y < box[1]) box[1] = Y;
        if (X > box[2]) box[2] = X;
        if (Y > box[3]) box[3] = Y;
    }));
}

/* ---------- dove sono i file: cartelle e file .zip ----------
   Ogni file trovato diventa { name, where, size, time, read() }: così un file dentro uno .zip
   si usa come uno normale. */
function looseFile(file, st) {
    return { name: path.basename(file), where: file, size: st.size, time: st.mtimeMs, read: () => fs.readFileSync(file) };
}

// legge l'elenco dei file di uno .zip (solo la fine del file: va bene anche per zip molto grandi)
function zipEntries(file) {
    const fd = fs.openSync(file, 'r');
    try {
        const size = fs.fstatSync(fd).size;
        const tailLen = Math.min(size, 65557);
        const tail = Buffer.alloc(tailLen);
        fs.readSync(fd, tail, 0, tailLen, size - tailLen);
        let e = -1;
        for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
        if (e < 0) return [];
        const count = tail.readUInt16LE(e + 10);
        const cdSize = tail.readUInt32LE(e + 12), cdStart = tail.readUInt32LE(e + 16);
        if (cdStart === 0xffffffff || cdStart + cdSize > size) return [];
        const cd = Buffer.alloc(cdSize);
        fs.readSync(fd, cd, 0, cdSize, cdStart);
        const st = fs.fstatSync(fd);
        const list = [];
        let p = 0;
        for (let n = 0; n < count && p + 46 <= cd.length; n++) {
            if (cd.readUInt32LE(p) !== 0x02014b50) break;
            const method = cd.readUInt16LE(p + 10);
            const csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
            const nlen = cd.readUInt16LE(p + 28), xlen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32);
            const local = cd.readUInt32LE(p + 42);
            const name = cd.toString('utf8', p + 46, p + 46 + nlen);
            p += 46 + nlen + xlen + clen;
            if (name.endsWith('/')) continue;
            list.push({
                name: name.split('/').pop(), where: `${file} > ${name}`, size: usize, time: st.mtimeMs,
                read: () => {
                    const fd2 = fs.openSync(file, 'r');
                    try {
                        const head = Buffer.alloc(30);
                        fs.readSync(fd2, head, 0, 30, local);
                        const start = local + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
                        const data = Buffer.alloc(csize);
                        fs.readSync(fd2, data, 0, csize, start);
                        if (method === 0) return data;
                        if (method === 8) return zlib.inflateRawSync(data);
                        throw new Error('zip compresso in un modo non supportato');
                    } finally { fs.closeSync(fd2); }
                }
            });
        }
        return list;
    } finally { fs.closeSync(fd); }
}

// i file del gioco tra questi file: "tipo:id" -> il file con la versione più nuova
// (unit_cgg_123__v2.csv è più nuovo di unit_cgg_123.csv; a parità, il più recente)
const FILE_RE = /^unit_(?:(cgg)|(idle|atk|move)_cgs|(anime))_(\d+)(?:__v(\d+))?\.(csv|png)$/i;
function gameFiles(list) {
    const found = new Map();
    list.forEach(f => {
        const m = FILE_RE.exec(f.name);
        if (!m) return;
        const kind = m[1] ? 'cgg' : m[2] ? m[2].toLowerCase() : 'png';
        if ((kind === 'png') !== (m[6].toLowerCase() === 'png')) return;
        const key = kind + ':' + m[4];
        const ver = m[5] ? Number(m[5]) : 1;
        const old = found.get(key);
        if (!old || ver > old.ver || (ver === old.ver && f.time > old.file.time)) found.set(key, { file: f, ver });
    });
    return found;
}

function filesOf(dir) {
    const out = [];
    let names = [];
    try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch (err) { return out; }
    names.forEach(e => {
        if (!e.isFile()) return;
        const file = path.join(dir, e.name);
        try { out.push(looseFile(file, fs.statSync(file))); } catch (err) { /* niente */ }
    });
    return out;
}

// sottocartella di "dir" con questo nome (maiuscole e minuscole non contano)
function subDir(dir, name) {
    try {
        const d = fs.readdirSync(dir, { withFileTypes: true }).find(e => e.isDirectory() && e.name.toLowerCase() === name);
        return d ? path.join(dir, d.name) : null;
    } catch (err) { return null; }
}

// tutte le raccolte di file: cartelle principali, Eu, ogni altra cartella e ogni .zip
function scanAll() {
    const main = ['cgg', 'cgs', 'img'].map(n => subDir(SOURCE, n)).filter(Boolean);
    const eu = subDir(SOURCE, 'eu');
    const euDirs = eu ? ['cgg', 'cgs', 'img'].map(n => subDir(eu, n)).filter(Boolean) : [];
    const sam = subDir(SOURCE, 'sam');
    const skip = new Set([...main, ...euDirs, sam].filter(Boolean).map(d => d.toLowerCase()));
    const others = [];
    let zips = 0;
    const walk = (dir, depth) => {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (err) { return; }
        if (dir !== SOURCE && !skip.has(dir.toLowerCase())) {
            const files = gameFiles(filesOf(dir));
            if (files.size) others.push({ name: dir, files });
        }
        entries.forEach(e => {
            const p = path.join(dir, e.name);
            if (e.isDirectory()) {
                // "org" = vecchi originali; sam ha il suo modo
                if (depth < MAX_DEPTH && e.name.toLowerCase() !== 'org' && (!sam || p.toLowerCase() !== sam.toLowerCase())) walk(p, depth + 1);
            } else if (/\.zip$/i.test(e.name)) {
                try {
                    const files = gameFiles(zipEntries(p));
                    if (files.size) { others.push({ name: p, files }); zips++; }
                } catch (err) { /* zip rovinato: si salta */ }
            }
        });
    };
    walk(SOURCE, 0);
    return {
        main: { name: 'main', files: gameFiles(main.flatMap(filesOf)) },
        eu: eu ? { name: 'eu', files: gameFiles(euDirs.flatMap(filesOf)) } : null,
        others,
        sam: scanSam(sam),
        eu_dir: eu,
        zips
    };
}

let SETS = null;
// come nel gioco (tabella F_UNIT_CGS_MST): queste unità usano il cgg e i cgs di un'altra unità,
// con il loro foglio (unit_anime_<id>.png); se il loro foglio non c'è, quello dell'altra unità
const ANIM_OF = {
    '10202': '60132', '10203': '60133', '10204': '60134', '20202': '60132', '20203': '60133', '20204': '60134',
    '30202': '60132', '30203': '60133', '30204': '60134', '40202': '60132', '40203': '60133', '40204': '60134',
    '50202': '60132', '50203': '60133', '50204': '60134', '730312': '730302', '730322': '730302', '730332': '730302',
    '730342': '730302', '730352': '730302', '730362': '730302', '850977': '50975', '850978': '50976'
};

// i file di un'unità: foglio e cgg dalla stessa raccolta (devono andare insieme); i cgs, se lì mancano,
// da un'altra raccolta. Ordine: cartelle principali (le europee prima Eu), poi le altre (la più recente).
function sourceFiles(id, european) {
    const a = ANIM_OF[id];
    if (a) {
        const sets = [...(european ? [SETS.eu, SETS.main] : [SETS.main, SETS.eu]), ...SETS.others].filter(Boolean);
        const take = (set, k, i) => (set.files.get(k + ':' + i) || {}).file || null;
        const base = sets.find(s => take(s, 'cgg', a));
        if (base) {
            const pick = (k, i) => take(base, k, i) || sets.map(s => take(s, k, i)).find(Boolean) || null;
            const files = { cgg: take(base, 'cgg', a), png: pick('png', id) || pick('png', a), idle: pick('idle', a), atk: pick('atk', a), move: pick('move', a), from: base.name, anim: a };
            if (files.png && (files.idle || files.atk)) return files;
        }
    }
    const get = (set, k) => (set && set.files.get(k + ':' + id) || {}).file || null;
    const others = SETS.others
        .filter(s => get(s, 'cgg') && get(s, 'png'))
        .sort((a, b) => Math.max(get(b, 'cgg').time, get(b, 'png').time) - Math.max(get(a, 'cgg').time, get(a, 'png').time));
    const first = european ? [SETS.eu, SETS.main] : [SETS.main, SETS.eu];
    const order = [...first, ...others].filter(Boolean);
    const all = [...first, ...SETS.others].filter(Boolean);
    const base = order.find(s => get(s, 'cgg') && get(s, 'png'));
    if (base) {
        const pick = k => get(base, k) || all.map(s => get(s, k)).find(Boolean) || null;
        const files = { cgg: get(base, 'cgg'), png: get(base, 'png'), idle: pick('idle'), atk: pick('atk'), move: pick('move'), from: base.name };
        if (files.idle || files.atk) return files;
    }
    // unità SuperAnim (cartella sam)
    const sam = SETS.sam && SETS.sam.get(id);
    if (sam) return { from: 'sam', sam };
    return null;
}

// cosa manca a un'unità senza sprite (per il rapporto)
function whatIsMissing(id) {
    const all = [SETS.main, SETS.eu, ...SETS.others].filter(Boolean);
    const has = k => all.some(s => s.files.has(k + ':' + id));
    const miss = [];
    if (!has('cgg')) miss.push('cgg');
    if (!has('png')) miss.push('png');
    if (!has('idle') && !has('atk')) miss.push('cgs');
    if (!miss.length) return 'il cgg e il png non sono nella stessa cartella';
    return 'manca ' + miss.join(', ');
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
        const f = files[k];
        return f ? `${f.name}-${f.size}-${Math.round(f.time)}` : '-';
    }).join(',');
}

// larghezza e altezza scritte all'inizio del PNG (anche se il resto non si riesce a leggere)
function pngSize(buf) {
    return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 ? { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) } : null;
}

function buildUnit(id, files) {
    const cgg = readCgg(files.cgg);
    const seq = {
        idle: readCgs(files.idle) || [],
        atk: readCgs(files.atk) || [],
        move: readCgs(files.move) || []
    };
    if (!cgg || !cgg.length || !files.png) return { skip: 'mancano dei file' };
    // senza idle: si usa il primo fotogramma dell'attacco, fermo
    if (!seq.idle.length) seq.idle = [[seq.atk.length ? seq.atk[0][0] : 0, 0, 0, 60]];
    // idle senza nessun fotogramma del cgg (l'unità non si vedrebbe mai): primo fotogramma dell'attacco, fermo
    if (!seq.idle.some(s => cgg[s[0]] && cgg[s[0]].length)) {
        const f = seq.atk.find(s => cgg[s[0]] && cgg[s[0]].length);
        const f0 = f ? f[0] : cgg.findIndex(parts => parts.length);
        if (f0 < 0) return { skip: 'fotogrammi vuoti' };
        seq.idle = [[f0, 0, 0, 60]];
    }
    // una mossa che non ha nemmeno un fotogramma del cgg non si mostra (come se il cgs non ci fosse)
    ['atk', 'move'].forEach(k => { if (!seq[k].some(s => cgg[s[0]] && cgg[s[0]].length)) seq[k] = []; });
    // fotogrammi usati, nell'ordine in cui compaiono (uno che il cgg non ha resta vuoto)
    const used = [];
    ['idle', 'atk', 'move'].forEach(k => seq[k].forEach(s => { if (!used.includes(s[0])) used.push(s[0]); }));
    const pngBuf = files.png.read();
    let sheet;
    try {
        sheet = readPng(pngBuf);
    } catch (err) {
        // PNG che non si riesce a leggere qui (ma il browser sì): si usano i pezzi interi, senza ritagliarli
        const size = pngSize(pngBuf);
        if (!size) return { skip: 'il png non si apre: ' + err.message };
        sheet = { width: size.width, height: size.height, rgba: null };
    }
    const rects = new Map();
    const rectOf = (p, minAlpha) => {
        const add = p[3] === 1;
        const key = `${p[6]},${p[7]},${p[8]},${p[9]},${add ? 1 : 0},${minAlpha}`;
        if (!rects.has(key)) rects.set(key, tightRect(sheet, p[6], p[7], p[8], p[9], add, minAlpha));
        return rects.get(key);
    };
    let otherPages = 0, outside = 0;
    const index = new Map(used.map((f, i) => [f, i]));
    // tutti i pezzi del cgg, come sono scritti (anche quelli di un altro foglio, presi da questo
    // come fa l'animator); si lasciano fuori solo quelli che non si vedrebbero comunque
    const frames = used.map(f => (cgg[f] || []).filter(p => {
        if (p[8] <= 0 || p[9] <= 0 || p[4] <= 0) return false;
        if (p[10]) otherPages++;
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
    return { data, otherPages, outside, png: pngBuf };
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
        const png = readPng(fs.readFileSync(path.join(files.sam.folder, name)));
        return { w: png.width, h: png.height, png };
    });
    if (missingPics === pics.length) return { skip: "nella cartella non ci sono le immagini del .sam" };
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
    if (!fs.existsSync(SOURCE)) {
        console.error(`Non trovo la cartella: ${SOURCE}`);
        console.error('Scrivi il percorso giusto, per esempio: node tools/crea-sprite.cjs "D:\\Animaction Files"');
        process.exit(1);
    }
    const units = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'units.json'), 'utf8'));
    const ids = [...new Set(units.map(u => String(u.realId || '')).filter(id => /^\d+$/.test(id)))];
    const names = new Map(units.map(u => [String(u.realId), String(u.name || '').trim()]));
    const rarity = new Map(units.map(u => [String(u.realId), String(u.rarity || '')]));
    // famiglia di evoluzione: la prima fase (in units.json "evolution.prevId")
    const family = new Map(units.map(u => [String(u.realId), String((u.evolution && u.evolution.prevId) || u.realId)]));
    // unità europee: immagini in "img Europe" o video nella cartella EU
    const european = new Set(units.filter(u => /img Europe/i.test(u.image || '') || /\/EU\//.test(JSON.stringify(u.animations || {})))
        .map(u => String(u.realId)));
    console.log(`Cerco i file in: ${SOURCE}`);
    SETS = scanAll();
    console.log(`  cartelle con file del gioco: ${SETS.others.length - SETS.zips} in piu' di cgg/cgs/img${SETS.eu ? ' e Eu' : ''}, file .zip: ${SETS.zips}, unita' SuperAnim (sam): ${SETS.sam.size}`);
    const count = { eu: 0, sam: 0, other: 0 };
    fs.mkdirSync(OUT, { recursive: true });
    const done = [];
    let written = 0, same = 0, errors = 0, bytes = 0;
    const missing = [];
    const problems = [];
    const t0 = Date.now();
    ids.forEach((id, n) => {
        if ((n + 1) % 100 === 0) process.stdout.write(`  ${n + 1}/${ids.length}...\n`);
        let files = null;
        try { files = sourceFiles(id, european.has(id)); } catch (err) { files = null; }
        const jsonFile = path.join(OUT, `${id}.json`);
        const pngFile = path.join(OUT, `${id}.png`);
        if (!files) { missing.push(id); return; }
        const counted = () => {
            if (files.from === 'eu') count.eu++;
            else if (files.from === 'sam') count.sam++;
            else if (files.from !== 'main') count.other++;
        };
        const stamp = stampOf(files);
        // già fatta e niente è cambiato: non si rilegge
        try {
            const old = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
            if (old.stamp === stamp && (old.rot === ROT_RULE || !usesRotation(old)) && fs.existsSync(pngFile) && (files.from === 'sam' || fs.statSync(pngFile).size === files.png.size)) {
                done.push(id);
                counted();
                same++;
                bytes += fs.statSync(jsonFile).size + fs.statSync(pngFile).size;
                return;
            }
        } catch (err) { /* non c'è ancora */ }
        let res;
        try { res = files.from === 'sam' ? buildSamUnit(id, files) : buildUnit(id, files); } catch (err) { res = { skip: 'errore: ' + err.message }; }
        if (res.skip) {
            errors++;
            problems.push(`${id} ${names.get(id) || ''}: NON FATTA, ${res.skip}`);
            return;
        }
        if (res.otherPages) problems.push(`${id}: ${res.otherPages} pezzi su un altro foglio (presi da questo foglio, come nell'animator)`);
        if (res.outside) problems.push(`${id}: ${res.outside} pezzi escono dal foglio`);
        if (res.missingPics) problems.push(`${id}: ${res.missingPics} immagini del .sam non trovate`);
        res.data.stamp = stamp;
        if (usesRotation(res.data)) res.data.rot = ROT_RULE;
        const text = JSON.stringify(res.data);
        const png = res.png;
        if (!fs.existsSync(pngFile) || !fs.readFileSync(pngFile).equals(png)) fs.writeFileSync(pngFile, png);
        if (!fs.existsSync(jsonFile) || fs.readFileSync(jsonFile, 'utf8') !== text) fs.writeFileSync(jsonFile, text);
        bytes += text.length + png.length;
        done.push(id);
        counted();
        written++;
    });
    // unità senza file del gioco con lo stesso nome identico di un'altra unità che li ha
    // (es. le Dream europee uguali alla fase prima): si usa la stessa animazione, con la stessa immagine.
    // Le Dream sono uguali alla fase prima anche quando il nome cambia: si usa la fase più alta
    // della stessa evoluzione.
    const rank = id => {
        const r = rarity.get(id) || '';
        if (/^\d+$/.test(r)) return Number(r);
        if (/omni/i.test(r)) return 9;
        if (/dream/i.test(r)) return 10;
        return 0;
    };
    // unità che usano il cgg e i cgs di un'altra unità (tabella del gioco)
    const borrowed = done.filter(id => ANIM_OF[id]).map(id => `${id} ${names.get(id) || ''} = ${ANIM_OF[id]}`);
    const doneSet = new Set(done);
    const copies = [];
    const stillMissing = [];
    missing.forEach(id => {
        const name = (names.get(id) || '').toLowerCase();
        let donors = name ? done.filter(d => d !== id && (names.get(d) || '').toLowerCase() === name) : [];
        if (!donors.length && /dream/i.test(rarity.get(id) || '')) {
            const fam = family.get(id);
            donors = done.filter(d => d !== id && family.get(d) === fam);
        }
        // la fase più alta che ha i file (a parità, il numero più vicino)
        donors.sort((a, b) => (rank(b) - rank(a)) || (Math.abs(Number(a) - Number(id)) - Math.abs(Number(b) - Number(id))));
        let data = null;
        for (const d of donors) {
            try { data = JSON.parse(fs.readFileSync(path.join(OUT, `${d}.json`), 'utf8')); } catch (err) { data = null; }
            if (data && !data.same) {
                const copy = { ...data, id, img: data.img || `${d}.png`, same: d, stamp: `same:${d}:${data.stamp || ''}` };
                const text = JSON.stringify(copy);
                const jsonFile = path.join(OUT, `${id}.json`);
                if (!fs.existsSync(jsonFile) || fs.readFileSync(jsonFile, 'utf8') !== text) fs.writeFileSync(jsonFile, text);
                bytes += text.length;
                done.push(id);
                doneSet.add(id);
                copies.push(`${id} ${names.get(id) || ''} (${rarity.get(id) || '?'}) = ${d} (${rarity.get(d) || '?'})`);
                return;
            }
        }
        stillMissing.push(`${id} ${names.get(id) || ''}: ${whatIsMissing(id)}`);
    });
    missing.length = 0;
    missing.push(...stillMissing);
    // elenco delle unità con lo sprite
    done.sort((a, b) => Number(a) - Number(b));
    const indexText = JSON.stringify({ v: VERSION, ids: done.map(Number) });
    const indexFile = path.join(OUT, 'index.json');
    if (!fs.existsSync(indexFile) || fs.readFileSync(indexFile, 'utf8') !== indexText) fs.writeFileSync(indexFile, indexText);
    const lines = [];
    lines.push(`Fatto in ${Math.round((Date.now() - t0) / 1000)} secondi. Unita' del sito: ${ids.length}`);
    lines.push(`  con lo sprite:               ${done.length}`);
    lines.push(`    dalla cartella Eu:         ${count.eu}`);
    lines.push(`    dalla cartella sam:        ${count.sam}`);
    lines.push(`    da altre cartelle o .zip:  ${count.other}`);
    lines.push(`    create o aggiornate:       ${written}`);
    lines.push(`    gia' pronte (non toccate): ${same}`);
    lines.push(`    uguali a un'altra unita':  ${copies.length}  (stesso nome, o Dream = fase prima)`);
    lines.push(`    animazione di un'altra:    ${borrowed.length}  (come nel gioco)`);
    lines.push(`  NON fatte per un problema:   ${errors}`);
    lines.push(`  senza file del gioco:        ${missing.length}  (usano ancora i video)`);
    lines.push(`  grandezza della cartella sprite: ${(bytes / 1048576).toFixed(1)} MB`);
    if (problems.length) { lines.push(''); lines.push('PROBLEMI:'); problems.forEach(p => lines.push('   - ' + p)); }
    if (borrowed.length) { lines.push(''); lines.push("USANO IL CGG E I CGS DI UN'ALTRA UNITA' (come nel gioco, con il loro foglio):"); borrowed.forEach(p => lines.push('   - ' + p)); }
    if (copies.length) { lines.push(''); lines.push("STESSA ANIMAZIONE DI UN'ALTRA UNITA' (stesso nome, o Dream = fase prima):"); copies.forEach(p => lines.push('   - ' + p)); }
    if (missing.length) { lines.push(''); lines.push('SENZA FILE DEL GIOCO (cosa manca):'); missing.forEach(p => lines.push('   - ' + p)); }
    console.log('');
    lines.slice(0, 12).forEach(l => console.log(l));
    const rest = lines.slice(12);
    rest.slice(0, 60).forEach(l => console.log(l));
    if (rest.length > 60) console.log(`   ... (elenco completo nel rapporto)`);
    // rapporto completo accanto ai file del gioco
    try {
        const report = path.join(SOURCE, 'rapporto-sprite.txt');
        fs.writeFileSync(report, `${new Date().toLocaleString()}\r\n` + lines.join('\r\n') + '\r\n');
        console.log('');
        console.log(`Rapporto completo: ${report}`);
    } catch (err) { /* cartella di sola lettura */ }
}

main();
