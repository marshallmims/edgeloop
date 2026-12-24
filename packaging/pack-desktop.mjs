// Build a Windows folder a tester can unzip and open with EdgeLoop.exe.
// Node is inside the folder. Nothing else needs to be installed.
//
//   node packaging/pack-desktop.mjs
//
// Writes dist/EdgeLoop-Desktop-Windows.zip

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CACHE = path.join(os.tmpdir(), 'edgeloop-node-cache');
const KEEP = [
    'index.html',
    'sw.js',
    'manifest.json',
    'manifest-dev.json',
    'CHANGELOG.md',
    'LICENSE',
    'START-HERE.txt',
    'icon.svg',
    'icon-dev.svg',
    'icon-180.png',
    'icon-192.png',
    'icon-512.png',
    'icon-maskable-512.png',
    'icon-maskable.svg',
    'icon-dev-180.png',
    'icon-dev-192.png',
    'icon-dev-512.png',
    'icon-dev-maskable-512.png',
    'icon-dev-maskable.svg',
    'src',
    'desktop'
];
const SKIP_NAME = new Set(['desktop-state.json', 'app-state.json']);

function run(cmd, args, cwd) {
    const result = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
}

async function nodeVersion() {
    const index = await fetch('https://nodejs.org/dist/index.json').then((r) => r.json());
    const found = index.find((item) => item.lts && String(item.version).startsWith('v22.'));
    if (!found) throw new Error('No Node 22 LTS build was listed.');
    return found.version;
}

async function download(url, dest) {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed ${response.status}: ${url}`);
    fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
}

function copyPath(from, to) {
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        for (const name of fs.readdirSync(from)) {
            if (SKIP_NAME.has(name)) continue;
            copyPath(path.join(from, name), path.join(to, name));
        }
        return;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
}

function compileLauncher(dest) {
    const src = path.join(ROOT, 'packaging', 'windows-launcher.c');
    const gcc = 'x86_64-w64-mingw32-gcc';
    run(gcc, ['-O2', '-o', dest, src, '-luser32']);
}

async function main() {
    const version = await nodeVersion();
    console.log('Node', version);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.mkdirSync(DIST, { recursive: true });

    const archive = path.join(CACHE, `node-${version}-win-x64.zip`);
    await download(`https://nodejs.org/dist/${version}/node-${version}-win-x64.zip`, archive);

    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'el-desktop-'));
    const folder = path.join(stage, 'EdgeLoop Desktop');
    fs.mkdirSync(folder, { recursive: true });
    for (const name of KEEP) {
        const from = path.join(ROOT, name);
        if (fs.existsSync(from)) copyPath(from, path.join(folder, name));
    }

    const unpackedRoot = path.join(stage, 'node-win');
    fs.mkdirSync(unpackedRoot, { recursive: true });
    run('unzip', ['-q', archive, '-d', unpackedRoot]);
    const unpacked = fs.readdirSync(unpackedRoot).find((name) => name.startsWith('node-'));
    fs.mkdirSync(path.join(folder, 'runtime'), { recursive: true });
    fs.copyFileSync(path.join(unpackedRoot, unpacked, 'node.exe'), path.join(folder, 'runtime', 'node.exe'));

    compileLauncher(path.join(folder, 'EdgeLoop.exe'));
    fs.writeFileSync(path.join(folder, 'START-HERE.txt'), [
        'EdgeLoop Desktop',
        '',
        '1. Unzip this folder somewhere easy, such as the Desktop.',
        '2. Double-click EdgeLoop.exe.',
        '3. Chrome or Edge opens EdgeLoop 2.0. Leave EdgeLoop running while you play.',
        '4. Use Chrome or Microsoft Edge. Those browsers can talk to Bluetooth heart-rate monitors and USB toys.',
        '',
        'HereSphere',
        '- Put videos and scripts in one folder. Movie.mp4 goes with Movie.funscript and Movie.v0.funscript.',
        '- In HereSphere, turn on the timestamp server and note the headset IP.',
        '- In EdgeLoop, open Library.',
        '- Enter the folder path, for example D:\\Videos, and press Use folder.',
        '- Enter the headset IP, leave the port at 23554, and press Follow.',
        '- Play a video in HereSphere. The matching scripts should load.',
        '- Connect a heart-rate monitor and a toy, then start the session.',
        '',
        'If Windows Firewall asks, allow EdgeLoop on private networks.',
        'You do not need to install Node.js. It is already inside this folder.',
        ''
    ].join('\r\n'));

    const zip = path.join(DIST, 'EdgeLoop-Desktop-Windows.zip');
    if (fs.existsSync(zip)) fs.rmSync(zip);
    run('zip', ['-r', '-q', zip, 'EdgeLoop Desktop'], stage);
    fs.rmSync(stage, { recursive: true, force: true });
    const mb = (fs.statSync(zip).size / (1024 * 1024)).toFixed(1);
    console.log(`${zip}  ${mb} MB`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
