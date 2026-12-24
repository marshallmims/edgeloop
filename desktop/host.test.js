import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { startDesktopHost } from './host.mjs';
import { followTimestampServer } from './deo-link.mjs';
import { encodeState } from '../src/js/desktop/deo-remote.js';

const host = await startDesktopHost({
    appPort: 0,
    mediaPort: 0,
    statePath: path.join(tmpdir(), `edgeloop-desktop-state-${process.pid}.json`)
});
after(() => host.close());

function get(url, headers) {
    return fetch(url, { headers });
}

describe('desktop host', () => {
    it('serves the app and says whether smbclient is present', async () => {
        const page = await get(host.url);
        assert.equal(page.status, 200);
        const html = await page.text();
        assert.match(html, /id="playerSection" aria-label="Player" class="space-y-3"/);
        const status = await (await get(`http://127.0.0.1:${host.appPort}/desktop-api/status`)).json();
        assert.equal(status.ok, true);
        assert.equal(typeof status.smbclient, 'boolean');
        assert.equal(status.deo.hosting, false);
        const shell = await get(`http://127.0.0.1:${host.appPort}/?shell=1`);
        const shellHtml = await shell.text();
        assert.match(shellHtml, /id="shellNav"/);
        assert.match(shellHtml, /get\('shell'\) === '1'/);
        const launcher = readFileSync(new URL('../Start EdgeLoop Desktop.bat', import.meta.url), 'utf8');
        assert.match(launcher, /desktop\\host\.mjs/);
        const startHere = readFileSync(new URL('../START-HERE.txt', import.meta.url), 'utf8');
        assert.match(startHere, /EdgeLoop\.exe/);
        assert.match(startHere, /AppImage/);
        assert.match(startHere, /\.apk/);
        assert.match(startHere, /own window/);
        const electronMain = readFileSync(new URL('./electron-main.mjs', import.meta.url), 'utf8');
        assert.match(electronMain, /BrowserWindow/);
        assert.match(electronMain, /EDGELOOP_NO_OPEN/);
        const shellJs = readFileSync(new URL('../src/js/desktop/shell.js', import.meta.url), 'utf8');
        assert.match(shellJs, /playerToggleBtn/);
        const state = await get(`http://127.0.0.1:${host.appPort}/desktop/desktop-state.json`);
        assert.equal(state.status, 404);
        const foreign = await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/status`, {
            headers: { Origin: 'http://evil.example' }
        });
        assert.equal(foreign.status, 403);
        const home = await get(host.url);
        assert.equal(home.headers.get('access-control-allow-origin'), null);
    });

    it('serves a video with a range, at an address that ends in the file name', async () => {
        const dir = mkdtempSync(path.join(tmpdir(), 'edgeloop-media-'));
        const filePath = path.join(dir, 'Scene.mp4');
        try {
            writeFileSync(filePath, Buffer.from('0123456789abcdef'));
            const posted = await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/media`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: filePath })
            });
            const body = await posted.json();
            assert.equal(body.ok, true);
            assert.match(body.url, /\/Scene\.mp4$/);
            const part = await get(body.url, { Range: 'bytes=0-3' });
            assert.equal(part.status, 206);
            assert.equal(Buffer.from(await part.arrayBuffer()).toString(), '0123');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it('hosts a timestamp clock another tool can follow', async () => {
        const opened = await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/deo/host`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: true, port: 0 })
        });
        const openedBody = await opened.json();
        assert.equal(openedBody.ok, true);
        assert.ok(openedBody.deo.hostPort > 0);
        await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/deo/state`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                path: 'http://192.168.1.8:17322/media/secrettoken/Scene.mp4',
                currentTime: 8.5,
                duration: 90,
                motion: 'playing'
            })
        });
        const follow = followTimestampServer({ host: '127.0.0.1', port: openedBody.deo.hostPort });
        try {
            const seen = await waitFor(() => follow.latest());
            assert.equal(seen.path, 'Scene.mp4');
            assert.equal(seen.currentTime, 8.5);
            assert.equal(seen.motion, 'playing');
        } finally {
            follow.close();
            await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/deo/host`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled: false })
            });
        }
    });

    it('follows a headset and names the matching scripts in the folder', async () => {
        const dir = mkdtempSync(path.join(tmpdir(), 'edgeloop-follow-'));
        writeFileSync(path.join(dir, 'Scene.funscript'), '{"actions":[{"at":0,"pos":0},{"at":1000,"pos":100}]}');
        writeFileSync(path.join(dir, 'Scene.v0.funscript'), '{"actions":[{"at":0,"pos":10},{"at":1000,"pos":20}]}');
        const headset = net.createServer((socket) => {
            socket.write(Buffer.from(encodeState({
                path: '/storage/Movies/Scene.mp4',
                duration: 30,
                currentTime: 4,
                playbackSpeed: 1,
                motion: 'playing'
            })));
            socket.on('data', () => {});
        });
        await new Promise((resolve) => headset.listen(0, '127.0.0.1', resolve));
        try {
            const library = await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/library`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: dir })
            });
            assert.equal((await library.json()).ok, true);
            const connected = await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/deo/follow`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ host: '127.0.0.1', port: headset.address().port })
            });
            assert.equal((await connected.json()).ok, true);
            const seen = await waitFor(async () => {
                const status = await (await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/status`)).json();
                return status.deo.following && status.match && status.match.stroke ? status : null;
            });
            assert.equal(seen.match.stroke.name, 'Scene.funscript');
            assert.equal(seen.match.vib.name, 'Scene.v0.funscript');
            assert.equal(seen.deo.latest.motion, 'playing');
            const script = await (await fetch(
                `http://127.0.0.1:${host.appPort}/desktop-api/library/script?id=${encodeURIComponent(seen.match.stroke.id)}`
            )).json();
            assert.equal(script.name, 'Scene.funscript');
            assert.match(script.text, /actions/);
        } finally {
            headset.close();
            await fetch(`http://127.0.0.1:${host.appPort}/desktop-api/deo/follow`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled: false })
            });
            rmSync(dir, { recursive: true, force: true });
        }
    });
});

async function waitFor(read) {
    const start = Date.now();
    for (;;) {
        const value = await read();
        if (value) return value;
        if (Date.now() - start > 3000) throw new Error('the timestamp clock did not answer');
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
}
