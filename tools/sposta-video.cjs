// SPOSTA FUORI DAL SITO I VIDEO SOSTITUITI DAGLI SPRITE (non cancella niente)
// -------------------------------------------------------------------------------------------
// Le unità che hanno lo sprite del gioco (cartella sprite, creata da crea-sprite.bat) non usano
// più i loro video: questo programma sposta quei video (default, idle, atk in .webm e .webp)
// FUORI dal sito, nella cartella accanto:  <cartella del sito>-video-tolti
// (es. D:\brave-frontier-wiki-video-tolti), con le stesse sottocartelle.
// Sposta anche le cose vecchie che non servono più: sprite\move e tools\crea-move.*
//
// Non si toccano:
//  - i video delle unità senza sprite;
//  - i video usati anche da un'unità senza sprite;
//  - gli effetti (Atk, BB...), le animazioni dei dungeon e tutto il resto della cartella video.
// data\units.json non cambia: le pagine usano lo sprite quando c'è.
//
// Come si usa: doppio clic su tools\sposta-video.bat (prima fa vedere cosa sposterebbe).
// Per rimettere tutto com'era: doppio clic su tools\rimetti-video.bat
//   node tools/sposta-video.cjs --prova      solo elenco, non sposta niente
//   node tools/sposta-video.cjs              sposta
//   node tools/sposta-video.cjs --rimetti    rimette nel sito i file spostati
// -------------------------------------------------------------------------------------------
'use strict';
const fs = require('fs');
const path = require('path');

const SITE = path.resolve(__dirname, '..');
const BACKUP = path.resolve(SITE, '..', path.basename(SITE) + '-video-tolti');
const LIST = path.join(BACKUP, 'elenco.txt');
const args = process.argv.slice(2);
const PROVA = args.includes('--prova');
const RIMETTI = args.includes('--rimetti');
const EXTS = ['.webm', '.webp', '.gif', '.mp4', '.mov'];
const MOTIONS = ['default', 'idle', 'atk'];

const mb = n => (n / 1048576).toFixed(1) + ' MB';

function moveFile(from, to) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    try {
        fs.renameSync(from, to);
    } catch (err) {
        if (err.code !== 'EXDEV') throw err;
        // altro disco: si copia e poi si toglie l'originale
        fs.copyFileSync(from, to);
        fs.unlinkSync(from);
    }
}

// cartelle rimaste vuote dopo lo spostamento (solo dentro "stop")
function removeEmptyDirs(dir, stop) {
    while (dir !== stop && dir.startsWith(stop + path.sep)) {
        try {
            if (fs.readdirSync(dir).length) return;
            fs.rmdirSync(dir);
        } catch (err) { return; }
        dir = path.dirname(dir);
    }
}

function allFiles(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
        const p = path.join(dir, d.name);
        if (d.isDirectory()) allFiles(p, out);
        else if (d.isFile()) out.push(p);
    });
    return out;
}

// file che non si sono potuti spostare (di solito perché aperti in un altro programma)
function reportFailed(failed) {
    if (!failed.length) return;
    console.log('');
    console.log(`ATTENZIONE: ${failed.length} file non si sono potuti spostare (forse sono aperti in un altro programma:`);
    console.log('chiudi il browser con il sito, Live Server e le anteprime, poi rilancia).');
    failed.slice(0, 15).forEach(f => console.log('   - ' + f));
    if (failed.length > 15) console.log(`   ... e altri ${failed.length - 15}`);
}

function rimetti() {
    if (!fs.existsSync(BACKUP)) {
        console.log(`Non c'e' niente da rimettere (manca la cartella ${BACKUP}).`);
        return;
    }
    let back = 0, there = 0;
    const failed = [];
    allFiles(BACKUP).forEach(file => {
        if (file === LIST) return;
        const target = path.join(SITE, path.relative(BACKUP, file));
        if (fs.existsSync(target)) { there++; return; }
        try {
            moveFile(file, target);
            removeEmptyDirs(path.dirname(file), BACKUP);
            back++;
        } catch (err) { failed.push(`${path.relative(BACKUP, file)} (${err.code || err.message})`); }
    });
    console.log(`Fatto. File rimessi nel sito: ${back}`);
    if (there) console.log(`  gia' presenti nel sito (lasciati nella cartella ${path.basename(BACKUP)}): ${there}`);
    reportFailed(failed);
}

function main() {
    if (RIMETTI) { rimetti(); return; }
    const indexFile = path.join(SITE, 'sprite', 'index.json');
    if (!fs.existsSync(indexFile)) {
        console.log('Manca sprite\\index.json: prima fai doppio clic su tools\\crea-sprite.bat');
        process.exit(1);
    }
    const ids = new Set((JSON.parse(fs.readFileSync(indexFile, 'utf8')).ids || []).map(String));
    // solo le unità con i file dello sprite davvero presenti (l'immagine può essere quella
    // di un'unità con lo stesso nome)
    const hasSprite = id => {
        if (!ids.has(id)) return false;
        const jsonFile = path.join(SITE, 'sprite', `${id}.json`);
        if (!fs.existsSync(jsonFile)) return false;
        let img = `${id}.png`;
        try { img = JSON.parse(fs.readFileSync(jsonFile, 'utf8')).img || img; } catch (err) { /* si usa il nome solito */ }
        return fs.existsSync(path.join(SITE, 'sprite', img));
    };
    const units = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'units.json'), 'utf8'));
    // ogni file video -> le unità che lo usano
    const refs = new Map();
    units.forEach(u => {
        const id = String(u.realId || '');
        const anims = u.animations || {};
        MOTIONS.forEach(m => {
            const p = String(anims[m] || '').split(/[?#]/)[0];
            if (!p || /^[a-z]+:/i.test(p)) return;              // vuoto o file di un altro sito
            let rel = p.replace(/^(\.\.\/|\.\/)+/, '');
            try { rel = decodeURIComponent(rel); } catch (err) { /* già leggibile */ }
            const base = rel.replace(/\.[a-z0-9]+$/i, '');
            EXTS.forEach(ext => {
                const file = path.join(SITE, ...(base + ext).split('/'));
                if (!fs.existsSync(file)) return;
                const key = file.toLowerCase();
                if (!refs.has(key)) refs.set(key, { file, ids: new Set() });
                refs.get(key).ids.add(id);
            });
        });
    });
    const moves = [];
    let kept = 0;
    refs.forEach(r => {
        if ([...r.ids].every(hasSprite)) moves.push(r.file);
        else if ([...r.ids].some(hasSprite)) kept++;
    });
    // cose vecchie che non servono più
    const extras = [path.join(SITE, 'tools', 'crea-move.cjs'), path.join(SITE, 'tools', 'crea-move.bat')]
        .concat(allFiles(path.join(SITE, 'sprite', 'move')))
        .filter(f => fs.existsSync(f));
    const list = moves.concat(extras);
    const bytes = list.reduce((t, f) => t + fs.statSync(f).size, 0);
    console.log(`Unita' con lo sprite: ${[...ids].filter(hasSprite).length}`);
    console.log(`File video da spostare: ${moves.length}`);
    if (extras.length) console.log(`File vecchi da spostare (sprite\\move, crea-move): ${extras.length}`);
    if (kept) console.log(`Video lasciati nel sito perche' li usa anche un'unita' senza sprite: ${kept}`);
    console.log(`Totale: ${mb(bytes)}`);
    console.log(`Vanno nella cartella: ${BACKUP}`);
    if (PROVA || !list.length) return;
    fs.mkdirSync(BACKUP, { recursive: true });
    fs.appendFileSync(LIST, `--- ${new Date().toLocaleString()} ---\r\n`);
    let moved = 0;
    const failed = [];
    list.forEach(file => {
        const rel = path.relative(SITE, file);
        try {
            moveFile(file, path.join(BACKUP, rel));
            fs.appendFileSync(LIST, rel + '\r\n');      // subito nell'elenco: così si può sempre rimettere
            removeEmptyDirs(path.dirname(file), SITE);
            moved++;
        } catch (err) { failed.push(`${rel} (${err.code || err.message})`); }
    });
    console.log('');
    console.log(`Fatto. Spostati ${moved} file. Elenco in ${LIST}`);
    reportFailed(failed);
    console.log("Ora controlla il sito con Live Server, poi fai Commit e Push. Per rimetterli: tools\\rimetti-video.bat");
}

main();
