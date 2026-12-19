// CREA I FILE DEL "MOVE" (lo scatto verso il nemico) PER IL SITO
// -------------------------------------------------------------------------------------------
// Legge i file originali del gioco dalla tua cartella "Animaction Files":
//   cgg\unit_cgg_<id>.csv          come si montano i pezzi di ogni fotogramma
//   cgs\unit_move_cgs_<id>.csv     la mossa "move" (pochi fotogrammi: lo scatto)
//   cgs\unit_idle_cgs_<id>.csv     la mossa "idle" (serve il primo fotogramma, per mettere il move al posto giusto)
//   img\unit_anime_<id>.png        il foglio con i pezzi
// e per ogni unità del sito scrive UN solo file piccolo: sprite\move\<id>.json
// Dentro c'è solo quello che serve allo scatto: i fotogrammi del move, il primo dell'idle e
// i pezzi usati (già dentro il file, niente immagini a parte).
//
// Come si usa (dalla cartella del sito, nel terminale di VS Code):
//   node tools/crea-move.cjs
// oppure, se la cartella è da un'altra parte:
//   node tools/crea-move.cjs "D:\Animaction Files"
// Quando migliori o aggiorni dei file in "Animaction Files", rilancialo: riscrive solo i file cambiati.
// Non servono altri programmi (solo Node, che hai già).
// -------------------------------------------------------------------------------------------
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SITE = path.resolve(__dirname, '..');
const SOURCE = path.resolve(process.argv[2] || 'D:\\Animaction Files');
const OUT = path.join(SITE, 'sprite', 'move');
const PAD = 2;   // spazio vuoto intorno a ogni pezzo (così i bordi restano puliti quando si ingrandisce)

/* ---------- PNG: lettura e scrittura (solo con zlib, già dentro Node) ---------- */
function readPng(file) {
    const buf = fs.readFileSync(file);
    if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("non e' un PNG");
    let p = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null;
    const idat = [];
    while (p < buf.length) {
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
    const bpp = Math.max(1, (channels * depth) >> 3);               // byte per pixel (per i filtri)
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
function chunk(name, data) {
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
        // filtro "Sub": i pezzi hanno molti pixel uguali vicini, così il file è più piccolo
        raw[y * (stride + 1)] = 1;
        for (let x = 0; x < stride; x++) {
            const v = rgba[y * stride + x], a = x >= 4 ? rgba[y * stride + x - 4] : 0;
            raw[y * (stride + 1) + 1 + x] = (v - a) & 255;
        }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0))
    ]);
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

/* ---------- un'unità ---------- */
function buildUnit(id) {
    const move = readCgs(path.join(SOURCE, 'cgs', `unit_move_cgs_${id}.csv`));
    const idle = readCgs(path.join(SOURCE, 'cgs', `unit_idle_cgs_${id}.csv`));
    const cgg = readCgg(path.join(SOURCE, 'cgg', `unit_cgg_${id}.csv`));
    const pngFile = path.join(SOURCE, 'img', `unit_anime_${id}.png`);
    if (!move || !move.length || !idle || !idle.length || !cgg || !fs.existsSync(pngFile)) return { skip: 'mancano dei file' };
    // fotogrammi usati: il primo dell'idle e tutti quelli del move
    const used = [idle[0][0], ...move.map(s => s[0])].filter((f, i, a) => a.indexOf(f) === i);
    if (used.some(f => !cgg[f])) return { skip: "il cgs usa un fotogramma che nel cgg non c'e'" };
    const sheet = readPng(pngFile);
    // pezzi diversi usati (stesso rettangolo del foglio = stesso pezzo)
    const rects = new Map();
    let pagesSkipped = 0;
    used.forEach(f => cgg[f].forEach(p => {
        const [, , , , , , sx, sy, w, h, page] = p;
        if (w <= 0 || h <= 0) return;
        if (page) { pagesSkipped++; return; }
        const key = `${sx},${sy},${w},${h}`;
        if (!rects.has(key)) rects.set(key, { sx, sy, w, h });
    }));
    // si mettono i pezzi uno accanto all'altro, a righe (prima i più alti)
    const list = [...rects.values()].sort((a, b) => b.h - a.h || b.w - a.w);
    const area = list.reduce((s, r) => s + (r.w + PAD * 2) * (r.h + PAD * 2), 0);
    const W = Math.max(...list.map(r => r.w + PAD * 2), Math.ceil(Math.sqrt(area) * 1.1), 16);
    let x = 0, y = 0, rowH = 0;
    list.forEach(r => {
        const rw = r.w + PAD * 2, rh = r.h + PAD * 2;
        if (x + rw > W) { x = 0; y += rowH; rowH = 0; }
        r.nx = x + PAD; r.ny = y + PAD;
        x += rw; rowH = Math.max(rowH, rh);
    });
    const H = Math.max(1, y + rowH);
    const atlas = Buffer.alloc(W * H * 4);
    list.forEach(r => {
        for (let yy = 0; yy < r.h; yy++) {
            const sy = r.sy + yy, ty = r.ny + yy;
            if (sy < 0 || sy >= sheet.height) continue;
            for (let xx = 0; xx < r.w; xx++) {
                const sx = r.sx + xx;
                if (sx < 0 || sx >= sheet.width) continue;
                sheet.rgba.copy(atlas, (ty * W + r.nx + xx) * 4, (sy * sheet.width + sx) * 4, (sy * sheet.width + sx) * 4 + 4);
            }
        }
    });
    const index = new Map(used.map((f, i) => [f, i]));
    const frames = used.map(f => ({
        parts: cgg[f].filter(p => p[8] > 0 && p[9] > 0 && !p[10]).map(p => {
            const r = rects.get(`${p[6]},${p[7]},${p[8]},${p[9]}`);
            return [p[0], p[1], p[2], p[3], p[4], p[5], r.nx, r.ny, p[8], p[9]];
        })
    }));
    const data = {
        v: 1,
        id,
        idle: [[index.get(idle[0][0]), idle[0][1], idle[0][2], idle[0][3]]],
        move: move.map(s => [index.get(s[0]), s[1], s[2], s[3]]),
        frames,
        image: 'data:image/png;base64,' + writePng(W, H, atlas).toString('base64')
    };
    return { data, pagesSkipped };
}

/* ---------- tutte le unità del sito ---------- */
function main() {
    if (!fs.existsSync(path.join(SOURCE, 'cgs'))) {
        console.error(`Non trovo la cartella "cgs" dentro: ${SOURCE}`);
        console.error('Scrivi il percorso giusto, per esempio: node tools/crea-move.cjs "D:\\Animaction Files"');
        process.exit(1);
    }
    const units = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'units.json'), 'utf8'));
    const ids = [...new Set(units.map(u => String(u.realId || '')).filter(id => /^\d+$/.test(id)))];
    fs.mkdirSync(OUT, { recursive: true });
    let written = 0, same = 0, missing = 0, errors = 0, bytes = 0;
    const problems = [];
    ids.forEach((id, n) => {
        let res;
        try { res = buildUnit(id); } catch (err) { res = { skip: 'errore: ' + err.message }; }
        if (res.skip) {
            if (res.skip === 'mancano dei file') missing++;
            else { errors++; problems.push(`${id}: ${res.skip}`); }
            return;
        }
        if (res.pagesSkipped) problems.push(`${id}: ${res.pagesSkipped} pezzi su un altro foglio (non usati)`);
        const text = JSON.stringify(res.data);
        const file = path.join(OUT, `${id}.json`);
        bytes += text.length;
        if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) { same++; return; }
        fs.writeFileSync(file, text);
        written++;
        if ((n + 1) % 200 === 0) process.stdout.write(`  ${n + 1}/${ids.length}...\n`);
    });
    console.log(`Fatto. Unita' del sito: ${ids.length}`);
    console.log(`  file scritti o aggiornati: ${written}`);
    console.log(`  gia' uguali (non toccati): ${same}`);
    console.log(`  senza file del move:       ${missing}`);
    if (errors) console.log(`  con problemi:              ${errors}`);
    console.log(`  grandezza totale: ${(bytes / 1048576).toFixed(1)} MB in sprite/move`);
    problems.slice(0, 30).forEach(p => console.log('   - ' + p));
    if (problems.length > 30) console.log(`   ... e altri ${problems.length - 30}`);
}

main();
