// The desktop host. It serves this repository on 127.0.0.1 and opens the
// paged shell. The website deploy never runs this file.
//
// Jobs beside the pages:
//   a folder of videos and scripts on this computer
//   the share listing (smbclient, when the machine has it)
//   the headset clock (connect to HereSphere / DeoVR, or to VLC)
//   a timestamp server on the LAN, so another tool can follow the same playhead
//   a file address on the local network, so a television can open a video
//
// The page API stays on localhost. The timestamp server and the television
// address are the two things that listen for another device.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir, networkInterfaces, tmpdir } from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { castMediaUrl } from '../src/js/desktop/cast.js';
import { parseSmbLocation, childPath, safeSharePath } from '../src/js/desktop/smb-path.js';
import { matchLibrary, matchPlayingFile } from '../src/js/desktop/library.js';
import { normalizeVlc } from '../src/js/player/sync-protocol.js';
import { startTimestampServer, followTimestampServer, extrapolateClock } from './deo-link.mjs';
import { scanLibrary, fileInsideLibrary } from './library-scan.mjs';
import { smbclientAvailable, listShare, fetchShareFile } from './smb-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_PATH = path.join(homedir(), '.config', 'edgeloop', 'desktop-state.json');
const LEGACY_STATE_PATH = path.join(ROOT, 'desktop', 'desktop-state.json');
const APP_PORT = 17321;
const MEDIA_PORT = 17322;
const CLOCK_PORT = 23554;
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json; charset=utf-8',
    '.webm': 'video/webm',
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mkv': 'video/x-matroska',
    '.mov': 'video/quicktime',
    '.ogv': 'video/ogg',
    '.md': 'text/plain; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8'
};

function lanIPv4() {
    for (const list of Object.values(networkInterfaces())) {
        for (const entry of list || []) {
            if (entry.family === 'IPv4' && !entry.internal) return entry.address;
        }
    }
    return '127.0.0.1';
}

function insideRoot(root, urlPath) {
    let decoded;
    try { decoded = decodeURIComponent(urlPath.split('?')[0]); } catch (e) { return null; }
    const full = path.resolve(root, `.${decoded}`);
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    if (full !== root && !full.startsWith(prefix)) return null;
    if (full.split(path.sep).includes('.git')) return null;
    return full;
}

function contentType(filePath) {
    return TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function serveRange(req, res, filePath, cors = false) {
    let stat;
    try { stat = fs.statSync(filePath); } catch (e) {
        res.writeHead(404);
        res.end();
        return;
    }
    if (!stat.isFile()) {
        res.writeHead(404);
        res.end();
        return;
    }
    const total = stat.size;
    const type = contentType(filePath);
    const headers = {
        'Accept-Ranges': 'bytes',
        'Content-Type': type,
        'Cache-Control': 'no-store'
    };
    if (cors) headers['Access-Control-Allow-Origin'] = '*';
        const range = req.headers.range;
        if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            if (!match || (match[1] === '' && match[2] === '')) {
                res.writeHead(416, headers);
                res.end();
                return;
            }
            let start;
            let end;
            if (match[1] === '') {
                const suffix = Number(match[2]);
                start = Math.max(0, total - suffix);
                end = total - 1;
            } else {
                start = Number(match[1]);
                end = match[2] === '' ? total - 1 : Number(match[2]);
            }
            if (!Number.isFinite(end) || end >= total) end = total - 1;
        if (start > end || start < 0) {
            res.writeHead(416, { ...headers, 'Content-Range': `bytes */${total}` });
            res.end();
            return;
        }
        res.writeHead(206, {
            ...headers,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': end - start + 1
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
    }
    res.writeHead(200, { ...headers, 'Content-Length': total });
    fs.createReadStream(filePath).pipe(res);
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > 1_000_000) {
                reject(Object.assign(new Error('That request is too large.'), { status: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (!chunks.length) return resolve({});
            try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
            catch (e) { reject(Object.assign(new Error('That was not JSON.'), { status: 400 })); }
        });
        req.on('error', reject);
    });
}

function sendJson(res, status, body) {
    const data = Buffer.from(JSON.stringify(body));
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': data.length,
        'Cache-Control': 'no-store'
    });
    res.end(data);
}

function readState(file = STATE_PATH) {
    try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        return raw && typeof raw === 'object' ? raw : {};
    } catch (e) {
        if (file === STATE_PATH) return readState(LEGACY_STATE_PATH);
        return {};
    }
}

function writeState(next, file = STATE_PATH) {
    try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(next, null, 2), { mode: 0o600 });
    } catch (e) {}
}

function clockFileName(value) {
    const text = String(value || '').trim();
    if (!text) return '';
    try {
        if (/^https?:\/\//i.test(text)) {
            const url = new URL(text);
            const parts = url.pathname.split('/').filter(Boolean);
            return decodeURIComponent(parts.pop() || '');
        }
    } catch (e) {}
    const clean = text.split('?')[0].replace(/\\/g, '/');
    const cut = clean.lastIndexOf('/');
    return cut >= 0 ? clean.slice(cut + 1) : clean;
}

function allowedLocalCaller(req) {
    const port = req.socket.localPort;
    const host = String(req.headers.host || '').toLowerCase();
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return false;
    const origin = req.headers.origin;
    if (!origin) return true;
    return origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}

function safeDownloadName(name) {
    const base = path.basename(String(name || 'file')).replace(/[^\w.\- ()[\]]+/g, '_');
    return base || 'file';
}

export async function startDesktopHost({
    appPort = 0,
    mediaPort = 0,
    clockPort = 0,
    root = ROOT,
    statePath = STATE_PATH,
    hostClock = false
} = {}) {
    const media = new Map();
    const sessions = new Map();
    const temps = [];
    let deoServer = null;
    let deoFollow = null;
    let vlcFollow = null;
    let library = { root: '', files: [] };
    let source = { kind: 'headset', host: '', port: CLOCK_PORT };
    let relayTimer = null;
    const smbOk = await smbclientAvailable();
    const saved = readState(statePath);

    function currentClock() {
        if (vlcFollow) return vlcFollow.latest();
        if (deoFollow) return extrapolateClock(deoFollow.latest());
        return null;
    }

    function playingMatch(clock) {
        if (!clock || !clock.path || !library.files.length) {
            return { stroke: null, vib: null, match: 'none' };
        }
        const row = matchPlayingFile(clock.path, library.files);
        return {
            video: row.video ? { id: row.video.id || row.video.path, name: row.video.name } : null,
            stroke: row.stroke ? { id: row.stroke.id || row.stroke.path, name: row.stroke.name } : null,
            vib: row.vib ? { id: row.vib.id || row.vib.path, name: row.vib.name } : null,
            match: row.match || 'none'
        };
    }

    function publicState() {
        const latest = currentClock();
        const match = playingMatch(latest);
        const following = Boolean(
            (deoFollow && deoFollow.connected()) || (vlcFollow && vlcFollow.connected())
        );
        const followError = vlcFollow ? vlcFollow.error() : (deoFollow ? deoFollow.error() : '');
        return {
            ok: true,
            smbclient: smbOk,
            lanHost: lanIPv4(),
            mediaPort: mediaServer.address().port,
            library: {
                path: library.root,
                count: library.files.length,
                videos: matchLibrary(library.files).videos.map((row) => ({
                    name: row.video.name,
                    stroke: row.stroke ? row.stroke.name : '',
                    vib: row.vib ? row.vib.name : '',
                    match: row.match
                }))
            },
            match,
            deo: {
                source: source.kind,
                host: source.host,
                port: source.port,
                following,
                followError,
                latest: latest ? {
                    path: latest.path,
                    duration: latest.duration,
                    currentTime: latest.currentTime,
                    playbackSpeed: latest.playbackSpeed,
                    motion: latest.motion,
                    at: latest.at
                } : null,
                hosting: Boolean(deoServer),
                hostPort: deoServer ? deoServer.port : 0,
                hostAddress: deoServer ? `${lanIPv4()}:${deoServer.port}` : '',
                lastCommand: deoServer ? deoServer.lastCommand() : null
            }
        };
    }

    function remember(patch) {
        writeState({ ...readState(statePath), ...patch }, statePath);
    }

    function stopFollow() {
        if (deoFollow) deoFollow.close();
        deoFollow = null;
        if (vlcFollow) vlcFollow.close();
        vlcFollow = null;
    }

    function startVlc(host, port, password) {
        let latest = null;
        let connected = false;
        let error = '';
        let closed = false;
        const headers = { Authorization: `Basic ${Buffer.from(`:${password || ''}`).toString('base64')}` };
        async function poll() {
            if (closed) return;
            try {
                let response = await fetch(`http://${host}:${port}/requests/status.json`, { headers });
                if (response.status === 404) {
                    response = await fetch(`http://${host}:${port}/requests/status.xml`, { headers });
                }
                if (response.status === 401) {
                    connected = false;
                    error = 'VLC refused the password. Set the Web interface password in VLC, or leave it empty here when VLC has none.';
                    return;
                }
                if (!response.ok) {
                    connected = false;
                    error = 'VLC did not answer. Turn on the Web interface.';
                    return;
                }
                const sync = normalizeVlc(await response.text());
                if (!sync) {
                    connected = false;
                    error = 'VLC answered, but not with a playback status.';
                    return;
                }
                connected = true;
                error = '';
                latest = {
                    path: sync.path,
                    duration: sync.durationMs ? sync.durationMs / 1000 : 0,
                    currentTime: sync.mediaMs / 1000,
                    playbackSpeed: sync.rate,
                    playerState: sync.playing ? 0 : 1,
                    motion: sync.playing ? 'playing' : 'paused',
                    at: Date.now()
                };
            } catch (e) {
                connected = false;
                error = 'VLC is not answering. Enable the Web interface and use port 8080.';
            }
        }
        const timer = setInterval(poll, 400);
        poll();
        return {
            latest() { return latest; },
            connected() { return connected; },
            error() { return error; },
            close() {
                closed = true;
                clearInterval(timer);
            }
        };
    }

    async function ensureClockHost(port = CLOCK_PORT) {
        if (deoServer) return deoServer;
        deoServer = await startTimestampServer({ port, host: '0.0.0.0' });
        if (!relayTimer) {
            relayTimer = setInterval(() => {
                if (!deoServer) return;
                const clock = currentClock();
                if (!clock) return;
                deoServer.setState({
                    path: clockFileName(clock.path),
                    duration: clock.duration,
                    currentTime: clock.currentTime,
                    playbackSpeed: clock.playbackSpeed,
                    playerState: clock.playerState,
                    motion: clock.motion
                });
            }, 200);
        }
        return deoServer;
    }

    async function handleApi(req, res, url) {
        try {
            if (req.method === 'GET' && url.pathname === '/desktop-api/status') {
                sendJson(res, 200, publicState());
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/media') {
                const body = await readJson(req);
                const filePath = path.resolve(String(body.path || ''));
                let stat;
                try { stat = fs.statSync(filePath); } catch (e) { stat = null; }
                if (!stat || !stat.isFile()) {
                    sendJson(res, 404, { ok: false, error: 'That file is not on this computer.' });
                    return;
                }
                const built = castMediaUrl({
                    host: lanIPv4(),
                    port: mediaServer.address().port,
                    token: 'pending',
                    filePath
                });
                if (!built.ok) {
                    sendJson(res, 400, { ok: false, error: built.error });
                    return;
                }
                const token = randomBytes(16).toString('hex');
                media.set(token, filePath);
                const urlBuilt = castMediaUrl({
                    host: lanIPv4(),
                    port: mediaServer.address().port,
                    token,
                    filePath
                });
                sendJson(res, 200, { ok: true, url: urlBuilt.url, name: urlBuilt.name });
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/library') {
                const body = await readJson(req);
                const dir = String(body.path || '').trim();
                if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
                    sendJson(res, 400, { ok: false, error: 'That folder does not exist on this computer.' });
                    return;
                }
                library = scanLibrary(dir);
                remember({ libraryPath: library.root });
                sendJson(res, 200, { ...publicState(), ok: true });
                return;
            }
            if (req.method === 'GET' && url.pathname === '/desktop-api/library/script') {
                const file = fileInsideLibrary(library, url.searchParams.get('id') || '');
                if (!file || !file.name.toLowerCase().endsWith('.funscript')) {
                    sendJson(res, 404, { ok: false, error: 'That script is not in the library.' });
                    return;
                }
                const text = fs.readFileSync(file.file, 'utf8');
                if (text.length > 8_000_000) {
                    sendJson(res, 413, { ok: false, error: 'That script is larger than this copy will take.' });
                    return;
                }
                sendJson(res, 200, { ok: true, name: file.name, text });
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/deo/follow') {
                const body = await readJson(req);
                stopFollow();
                if (body.enabled === false) {
                    source = { kind: 'headset', host: '', port: CLOCK_PORT };
                    sendJson(res, 200, publicState());
                    return;
                }
                const kind = body.kind === 'vlc' ? 'vlc' : 'headset';
                const host = String(body.host || '').trim();
                const port = body.port == null || body.port === ''
                    ? (kind === 'vlc' ? 8080 : CLOCK_PORT)
                    : Number(body.port);
                if (!host || !Number.isFinite(port)) {
                    sendJson(res, 400, { ok: false, error: kind === 'vlc' ? 'Enter the VLC address.' : 'Enter the headset\'s IP address.' });
                    return;
                }
                source = { kind, host, port };
                remember({
                    source: kind,
                    headsetHost: host,
                    headsetPort: port,
                    vlcPassword: kind === 'vlc' ? String(body.password || '') : (saved.vlcPassword || '')
                });
                if (kind === 'vlc') vlcFollow = startVlc(host, port, String(body.password || ''));
                else deoFollow = followTimestampServer({ host, port });
                sendJson(res, 200, publicState());
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/deo/host') {
                const body = await readJson(req);
                if (body.enabled === false) {
                    if (deoServer) await deoServer.close();
                    deoServer = null;
                    sendJson(res, 200, publicState());
                    return;
                }
                const port = body.port == null || body.port === '' ? CLOCK_PORT : Number(body.port);
                try {
                    await ensureClockHost(port);
                } catch (err) {
                    sendJson(res, 500, {
                        ok: false,
                        error: err && err.code === 'EADDRINUSE'
                            ? `Port ${port} is already in use. Close the other timestamp server, or pick another port.`
                            : 'The timestamp server could not start.'
                    });
                    return;
                }
                sendJson(res, 200, publicState());
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/deo/state') {
                const body = await readJson(req);
                if (deoServer && !currentClock()) {
                    deoServer.setState({
                        path: clockFileName(body.path),
                        duration: Number(body.duration) || 0,
                        currentTime: Number(body.currentTime) || 0,
                        playbackSpeed: Number(body.playbackSpeed) || 1,
                        playerState: body.playerState,
                        motion: body.motion
                    });
                }
                sendJson(res, 200, publicState());
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/smb/open') {
                const body = await readJson(req);
                const parsed = parseSmbLocation(String(body.address || ''));
                if (!parsed.ok) {
                    sendJson(res, 400, { ok: false, error: parsed.error });
                    return;
                }
                const location = {
                    ...parsed.location,
                    username: body.username ? String(body.username) : parsed.location.username,
                    password: body.password ? String(body.password) : (parsed.location.password || '')
                };
                const entries = await listShare(location);
                const id = randomBytes(16).toString('hex');
                sessions.set(id, location);
                sendJson(res, 200, { ok: true, id, display: parsed.display, path: location.path, entries });
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/smb/list') {
                const body = await readJson(req);
                const saved = sessions.get(String(body.id || ''));
                if (!saved) {
                    sendJson(res, 404, { ok: false, error: 'Open the share again.' });
                    return;
                }
                const checked = safeSharePath(body.path ?? saved.path ?? '');
                if (!checked.ok) {
                    sendJson(res, 400, { ok: false, error: checked.error });
                    return;
                }
                const next = { ...saved, path: checked.path };
                const entries = await listShare(next);
                sessions.set(body.id, next);
                sendJson(res, 200, { ok: true, path: next.path, display: `smb://${next.host}/${next.share}${next.path ? `/${next.path}` : ''}`, entries });
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/smb/serve') {
                const body = await readJson(req);
                const saved = sessions.get(String(body.id || ''));
                if (!saved) {
                    sendJson(res, 404, { ok: false, error: 'Open the share again.' });
                    return;
                }
                const folder = safeSharePath(body.folder || '');
                if (!folder.ok) {
                    sendJson(res, 400, { ok: false, error: folder.error });
                    return;
                }
                const stepped = childPath({ ...saved, path: folder.path }, body.name);
                if (!stepped.ok) {
                    sendJson(res, 400, { ok: false, error: stepped.error });
                    return;
                }
                const dir = await mkdtemp(path.join(tmpdir(), 'edgeloop-smb-video-'));
                temps.push(dir);
                const dest = path.join(dir, safeDownloadName(body.name));
                await fetchShareFile({ ...saved, path: stepped.location.path }, dest);
                const token = randomBytes(16).toString('hex');
                media.set(token, dest);
                const built = castMediaUrl({
                    host: lanIPv4(),
                    port: mediaServer.address().port,
                    token,
                    filePath: dest
                });
                if (!built.ok) {
                    sendJson(res, 400, { ok: false, error: built.error });
                    return;
                }
                sendJson(res, 200, { ok: true, url: built.url, name: built.name });
                return;
            }
            if (req.method === 'POST' && url.pathname === '/desktop-api/smb/file') {
                const body = await readJson(req);
                const saved = sessions.get(String(body.id || ''));
                if (!saved) {
                    sendJson(res, 404, { ok: false, error: 'Open the share again.' });
                    return;
                }
                const folder = safeSharePath(body.folder || '');
                if (!folder.ok) {
                    sendJson(res, 400, { ok: false, error: folder.error });
                    return;
                }
                const stepped = childPath({ ...saved, path: folder.path }, body.name);
                if (!stepped.ok) {
                    sendJson(res, 400, { ok: false, error: stepped.error });
                    return;
                }
                const dir = await mkdtemp(path.join(tmpdir(), 'edgeloop-smb-file-'));
                const dest = path.join(dir, 'file');
                try {
                    await fetchShareFile({ ...saved, path: stepped.location.path }, dest);
                    const data = fs.readFileSync(dest);
                    if (data.length > 8_000_000) {
                        sendJson(res, 413, { ok: false, error: 'That script is larger than this copy will take.' });
                        return;
                    }
                    sendJson(res, 200, { ok: true, name: body.name, text: data.toString('utf8') });
                } finally {
                    await rm(dir, { recursive: true, force: true });
                }
                return;
            }
            sendJson(res, 404, { ok: false, error: 'No such desktop request.' });
        } catch (err) {
            const status = err.status || (err.code === 'NO_SMBCLIENT' ? 501 : 500);
            sendJson(res, status, { ok: false, error: err.message || 'The desktop host failed.' });
        }
    }

    const mediaServer = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://127.0.0.1');
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts[0] !== 'media' || !parts[1]) {
            res.writeHead(404);
            res.end();
            return;
        }
        let token;
        try { token = decodeURIComponent(parts[1]); } catch (e) { token = ''; }
        const filePath = media.get(token);
        if (!filePath) {
            res.writeHead(404);
            res.end();
            return;
        }
        serveRange(req, res, filePath, true);
    });

    const appServer = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://127.0.0.1');
        if (!allowedLocalCaller(req)) {
            res.writeHead(403);
            res.end();
            return;
        }
        if (url.pathname.startsWith('/desktop-api/')) {
            handleApi(req, res, url);
            return;
        }
        if (/(^|\/)desktop-state\.json$/i.test(url.pathname) || /(^|\/)app-state\.json$/i.test(url.pathname)) {
            res.writeHead(404);
            res.end();
            return;
        }
        let filePath = insideRoot(root, url.pathname);
        if (!filePath) {
            res.writeHead(403);
            res.end();
            return;
        }
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        serveRange(req, res, filePath);
    });

    await listen(mediaServer, mediaPort, '0.0.0.0');
    await listen(appServer, appPort, '127.0.0.1');

    if (saved.libraryPath && fs.existsSync(saved.libraryPath)) {
        library = scanLibrary(saved.libraryPath);
    }
    if (saved.headsetHost) {
        source = {
            kind: saved.source === 'vlc' ? 'vlc' : 'headset',
            host: saved.headsetHost,
            port: saved.headsetPort || (saved.source === 'vlc' ? 8080 : CLOCK_PORT)
        };
        if (source.kind === 'vlc') vlcFollow = startVlc(source.host, source.port, saved.vlcPassword || '');
        else deoFollow = followTimestampServer({ host: source.host, port: source.port });
    }
    if (hostClock) {
        try {
            await ensureClockHost(clockPort || CLOCK_PORT);
        } catch (e) {
            // Port 23554 can already be taken. Follow still works. The page
            // can start hosting later, or the user can free the port.
        }
    }

    return {
        appPort: appServer.address().port,
        mediaPort: mediaServer.address().port,
        clockPort: deoServer ? deoServer.port : 0,
        lanHost: lanIPv4(),
        url: `http://127.0.0.1:${appServer.address().port}/?shell=1#/loop`,
        async close() {
            stopFollow();
            if (relayTimer) clearInterval(relayTimer);
            relayTimer = null;
            if (deoServer) await deoServer.close();
            deoServer = null;
            await closeServer(appServer);
            await closeServer(mediaServer);
            for (const dir of temps) {
                await rm(dir, { recursive: true, force: true });
            }
        }
    };
}

function listen(server, port, host) {
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => resolve());
    });
}

function closeServer(server) {
    return new Promise((resolve) => server.close(() => resolve()));
}

function openPage(url) {
    if (process.env.EDGELOOP_NO_OPEN === '1') return;
    const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    try {
        const child = spawn(command, args, { stdio: 'ignore', detached: true });
        child.unref();
    } catch (e) {}
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    let host;
    try {
        host = await startDesktopHost({
            appPort: APP_PORT,
            mediaPort: MEDIA_PORT,
            clockPort: CLOCK_PORT,
            hostClock: true
        });
    } catch (err) {
        if (err && err.code === 'EADDRINUSE') {
            const url = `http://127.0.0.1:${APP_PORT}/?shell=1#/loop`;
            console.log('EdgeLoop desktop is already running.');
            console.log(url);
            openPage(url);
            process.exit(0);
        }
        throw err;
    }
    console.log(`EdgeLoop desktop  ${host.url}`);
    console.log('Leave this window open while you play.');
    console.log('The site is unchanged. This window is the paged shell only.');
    if (host.clockPort) {
        console.log(`Timestamp server  ${host.lanHost}:${host.clockPort}`);
        console.log('HereSphere hosts its own clock. Put the headset IP in Library, then Follow.');
        console.log('A tool that follows DeoVR can use the timestamp address above.');
    } else {
        console.log('Timestamp server did not start. Port 23554 may already be in use.');
    }
    openPage(host.url);
}
