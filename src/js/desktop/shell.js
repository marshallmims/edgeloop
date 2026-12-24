// The app's tabs. Loaded only when the address has ?shell=1, which is what
// `npm run desktop` opens. The installed site never loads this file, and
// stays the one page it already is.
//
// Flipping a tab hides that panel. It does not tear it down: a session keeps
// running, and a video keeps playing, so you can look at the heart rate and
// come back to the same frame. Loop is the cockpit. Video is the player.
// Session is the setup that used to be a popup. Library is a folder or a
// share. The device cards sit in the bar on every tab.

import { hashForPage, pageFromHash } from './pages.js';
import { matchLibrary } from './library.js';
import { DESKTOP_VERSION } from './version.js';

let current = 'loop';
let mounting = false;
let paramsHome = null;
let smbId = '';
let smbFolder = '';
let hostUp = false;
let loadedScripts = { stroke: '', vib: '' };
let lastClockAt = 0;
let lastLibraryKey = '';

function show(page) {
    const hash = hashForPage(page);
    if (location.hash !== hash) location.hash = hash;
    else apply(page);
}

function apply(page) {
    current = page;
    document.documentElement.dataset.page = page;
    const tabs = document.getElementById('shellTabs');
    if (tabs) {
        for (const button of tabs.querySelectorAll('[data-page]')) {
            const on = button.dataset.page === page;
            button.setAttribute('aria-selected', on ? 'true' : 'false');
            button.tabIndex = on ? 0 : -1;
        }
    }
    // Opening Video uses the same switch as the Player button, so Play and
    // Stop move onto the picture. Closing it puts them back. The element
    // stays in the document, so a playing video keeps its place.
    setPlayerOpen(page === 'video');
    if (page === 'session') mountSession();
    else unmountSession();
}

function mountSession() {
    const params = document.getElementById('modalBodyParams');
    const host = document.getElementById('shellSessionHost');
    const overlay = document.getElementById('modalOverlay');
    if (!params || !host) return;
    if (!paramsHome) paramsHome = params.parentElement;
    mounting = true;
    document.getElementById('sessionParamsHeaderBtn')?.click();
    mounting = false;
    host.appendChild(params);
    params.classList.remove('hidden');
    overlay?.classList.add('hidden');
}

function unmountSession() {
    const params = document.getElementById('modalBodyParams');
    if (!params || !paramsHome || params.parentElement !== document.getElementById('shellSessionHost')) return;
    params.classList.add('hidden');
    paramsHome.appendChild(params);
}

// The Player header button always opens the picture. The section toggle
// is what actually opens and closes it, so Loop can put the cockpit back.
function setPlayerOpen(open) {
    const body = document.getElementById('playerBody');
    if (!body) return;
    const isOpen = body.dataset.player === 'on';
    if (isOpen === open) return;
    document.getElementById('playerToggleBtn')?.click();
}

function bindPageClicks() {
    for (const id of ['openParamsBtn', 'sessionParamsHeaderBtn']) {
        document.getElementById(id)?.addEventListener('click', (event) => {
            if (mounting) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            show('session');
        }, true);
    }
    document.getElementById('modalCloseBtn')?.addEventListener('click', () => {
        if (current !== 'session') return;
        setTimeout(() => document.getElementById('modalBodyParams')?.classList.remove('hidden'), 0);
    });
}

function moveDevices() {
    const devices = document.getElementById('deviceStatus');
    const slot = document.getElementById('shellDeviceSlot');
    if (devices && slot && devices.parentElement !== slot) slot.appendChild(devices);
    const tools = document.getElementById('shellTools');
    if (!tools) return;
    const labels = { guideBtn: 'Guide', historyBtn: 'History', shareControlWrap: 'Share' };
    for (const id of Object.keys(labels)) {
        const el = document.getElementById(id);
        if (!el || el.parentElement === tools) continue;
        const tip = el.tagName === 'BUTTON' ? el : el.querySelector('button');
        if (tip) {
            tip.title = labels[id];
            if (!tip.getAttribute('aria-label')) tip.setAttribute('aria-label', labels[id]);
        }
        tools.appendChild(el);
    }
}

// A dot on a tab means that part is still going while you look at another.
// Loop's dot is a session that has been started. Video's dot is a picture
// that is actually playing.
function paintTabLive() {
    const label = document.getElementById('playPauseText');
    const word = label ? label.textContent.trim() : '';
    const sessionOn = word === 'PAUSE' || word === 'RESUME';
    const video = document.getElementById('playerVideo');
    const videoOn = Boolean(
        video && (video.currentSrc || video.getAttribute('src')) && !video.paused && !video.ended
    );
    const mark = (name, on) => {
        const dot = document.querySelector(`[data-live="${name}"]`);
        if (dot) dot.hidden = !on;
    };
    mark('loop', sessionOn);
    mark('video', videoOn);
}

function itemName(item) {
    return item && item.name ? item.name : '—';
}

function renderLibrary(result, note) {
    const list = document.getElementById('shellLibraryList');
    const summary = document.getElementById('shellLibrarySummary');
    if (summary) summary.textContent = note || '';
    if (!list) return;
    list.replaceChildren();
    if (!result || result.videos.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'text-xs text-slate-500';
        empty.textContent = note && /script/.test(note)
            ? 'No videos in this folder. Matching scripts still load when the headset plays a file with the same name.'
            : 'No videos in this folder yet.';
        list.appendChild(empty);
        return;
    }
    for (const row of result.videos) {
        const card = document.createElement('div');
        card.className = 'flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800';
        const text = document.createElement('div');
        text.className = 'min-w-0 space-y-0.5';
        const title = document.createElement('p');
        title.className = 'text-xs font-semibold text-slate-100 break-words';
        title.textContent = itemName(row.video);
        const detail = document.createElement('p');
        detail.className = 'text-[10px] text-slate-400 break-words';
        const how = row.match === 'none' ? 'no script' : row.match;
        detail.textContent = `Stroker: ${itemName(row.stroke)} · Secondary: ${itemName(row.vib)} · ${how}`;
        text.append(title, detail);
        const play = document.createElement('button');
        play.type = 'button';
        play.className = 'min-h-[44px] px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer';
        play.textContent = 'Open in Video';
        play.addEventListener('click', () => openRow(row));
        card.append(text, play);
        list.appendChild(card);
    }
}

function filesOf(row) {
    return [row.video, row.stroke, row.vib].filter((item) => item && item.file).map((item) => item.file);
}

function giveFiles(input, files) {
    if (!input || typeof DataTransfer === 'undefined') return false;
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}

async function openRow(row) {
    const local = filesOf(row);
    if (local.length) {
        giveFiles(document.getElementById('playerFileInput'), local);
        show('video');
        return;
    }
    if (!row.video || !row.video.smb) {
        show('video');
        return;
    }
    const note = document.getElementById('shellLibrarySummary');
    if (note) note.textContent = 'Copying that video off the share so it can play…';
    const served = await postJson('/desktop-api/smb/serve', {
        id: smbId,
        folder: smbFolder,
        name: row.video.name
    });
    if (!served.ok) {
        if (note) note.textContent = served.error || 'The video could not be copied.';
        return;
    }
    for (const [item, inputId] of [[row.stroke, 'playerPrimaryInput'], [row.vib, 'playerSecondaryInput']]) {
        if (!item) continue;
        const fetched = await postJson('/desktop-api/smb/file', {
            id: smbId,
            folder: smbFolder,
            name: item.name
        });
        if (!fetched.ok) continue;
        const file = new File([fetched.text || ''], item.name, { type: 'application/json' });
        giveFiles(document.getElementById(inputId), [file]);
    }
    const urlInput = document.getElementById('playerVideoUrl');
    if (urlInput) urlInput.value = served.url;
    document.getElementById('playerVideoUrlBtn')?.click();
    const cast = document.getElementById('shellCastUrl');
    if (cast) cast.textContent = served.url;
    show('video');
}

const hostToken = new URLSearchParams(location.search).get('hostToken') || '';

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

function apiHeaders(extra = {}) {
    const headers = { ...extra };
    if (hostToken) headers['X-EdgeLoop-Token'] = hostToken;
    return headers;
}

async function postJson(url, body) {
    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify(body)
        });
        return await res.json();
    } catch (e) {
        return { ok: false, error: 'The desktop host is not running. Start it with npm run desktop.' };
    }
}

function bindLibrary() {
    const folder = document.getElementById('shellFolderInput');
    document.getElementById('shellFolderBtn')?.addEventListener('click', () => folder?.click());
    folder?.addEventListener('change', () => {
        const files = Array.from(folder.files || []);
        const entries = files.map((file) => ({
            name: file.name,
            path: file.webkitRelativePath || file.name,
            file
        }));
        const result = matchLibrary(entries);
        const paired = result.videos.filter((row) => row.stroke).length;
        renderLibrary(result, `${result.videos.length} video${result.videos.length === 1 ? '' : 's'}, ${paired} with a stroker script.`);
    });

    document.getElementById('shellSmbBtn')?.addEventListener('click', async () => {
        const address = document.getElementById('shellSmbAddress')?.value || '';
        const username = document.getElementById('shellSmbUser')?.value || '';
        const password = document.getElementById('shellSmbPass')?.value || '';
        const opened = await postJson('/desktop-api/smb/open', { address, username, password });
        if (!opened.ok) {
            renderLibrary({ videos: [] }, opened.error || 'The share could not be opened.');
            return;
        }
        smbId = opened.id;
        smbFolder = opened.path || '';
        showShare(opened.entries || [], opened.display || address);
    });

    document.getElementById('shellCastBtn')?.addEventListener('click', async () => {
        const filePath = document.getElementById('shellCastPath')?.value || '';
        const served = await postJson('/desktop-api/media', { path: filePath });
        const line = document.getElementById('shellCastUrl');
        if (!line) return;
        line.textContent = served.ok ? served.url : (served.error || 'That file could not be served.');
    });

    document.getElementById('shellLibraryPathBtn')?.addEventListener('click', async () => {
        const folder = document.getElementById('shellLibraryPath')?.value || '';
        const opened = await postJson('/desktop-api/library', { path: folder });
        if (!opened.ok) {
            renderLibrary({ videos: [] }, opened.error || 'That folder could not be read.');
            return;
        }
        paintLibraryStatus(opened);
        poll();
    });
    document.getElementById('shellFollowKind')?.addEventListener('change', () => {
        const vlc = document.getElementById('shellFollowKind')?.value === 'vlc';
        document.getElementById('shellVlcPassword')?.classList.toggle('hidden', !vlc);
        const port = document.getElementById('shellFollowPort');
        if (port && (port.value === '23554' || port.value === '8080' || !port.value)) {
            port.value = vlc ? '8080' : '23554';
        }
    });
    document.getElementById('shellFollowBtn')?.addEventListener('click', async () => {
        const host = document.getElementById('shellFollowHost')?.value || '';
        const kind = document.getElementById('shellFollowKind')?.value === 'vlc' ? 'vlc' : 'headset';
        const port = Number(document.getElementById('shellFollowPort')?.value || (kind === 'vlc' ? '8080' : '23554'));
        const password = document.getElementById('shellVlcPassword')?.value || '';
        await postJson('/desktop-api/deo/follow', { host, port, kind, password, enabled: true });
        poll();
    });
    document.getElementById('shellFollowStop')?.addEventListener('click', async () => {
        await postJson('/desktop-api/deo/follow', { enabled: false });
        const player = window.edgeloopPlayer;
        player?.clearExternalClock?.();
        loadedScripts = { stroke: '', vib: '' };
        poll();
    });
    document.getElementById('shellHostBtn')?.addEventListener('click', async () => {
        await postJson('/desktop-api/deo/host', { enabled: true, port: 23554 });
        poll();
    });
    document.getElementById('shellHostStop')?.addEventListener('click', async () => {
        await postJson('/desktop-api/deo/host', { enabled: false });
        poll();
    });
}

function showShare(entries, display) {
    const files = [];
    const folders = [];
    for (const entry of entries) {
        if (entry.directory) folders.push(entry);
        else {
            files.push({
                name: entry.name,
                path: smbFolder ? `${smbFolder}/${entry.name}` : entry.name,
                dir: smbFolder,
                smb: true
            });
        }
    }
    const result = matchLibrary(files);
    const paired = result.videos.filter((row) => row.stroke).length;
    renderLibrary(result, `${display} · ${result.videos.length} video${result.videos.length === 1 ? '' : 's'}, ${paired} with a stroker script.`);
    const list = document.getElementById('shellLibraryList');
    if (!list || folders.length === 0) return;
    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap gap-2';
    if (smbFolder) {
        const up = document.createElement('button');
        up.type = 'button';
        up.className = 'min-h-[44px] px-3 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer';
        up.textContent = 'Up';
        up.addEventListener('click', () => stepShare(parentFolder(smbFolder)));
        bar.appendChild(up);
    }
    for (const folder of folders) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'min-h-[44px] px-3 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer';
        button.textContent = folder.name;
        button.addEventListener('click', () => {
            const next = smbFolder ? `${smbFolder}/${folder.name}` : folder.name;
            stepShare(next);
        });
        bar.appendChild(button);
    }
    list.prepend(bar);
}

function parentFolder(folder) {
    const parts = String(folder || '').split('/').filter(Boolean);
    parts.pop();
    return parts.join('/');
}

async function stepShare(path) {
    const listed = await postJson('/desktop-api/smb/list', { id: smbId, path });
    if (!listed.ok) {
        renderLibrary({ videos: [] }, listed.error || 'That folder could not be listed.');
        return;
    }
    smbFolder = listed.path || '';
    showShare(listed.entries || [], listed.display || smbFolder);
}

function formatClock(seconds) {
    const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function paintLibraryStatus(body) {
    const pathInput = document.getElementById('shellLibraryPath');
    if (pathInput && body.library && body.library.path && document.activeElement !== pathInput) {
        pathInput.value = body.library.path;
    }
    if (!body.library || !body.library.path) return;
    const key = `${body.library.path}|${body.library.count}|${(body.library.videos || []).map((row) => row.name).join(',')}`;
    if (key === lastLibraryKey) return;
    lastLibraryKey = key;
    const videos = (body.library.videos || []).map((row) => ({
        video: { name: row.name },
        stroke: row.stroke ? { name: row.stroke } : null,
        vib: row.vib ? { name: row.vib } : null,
        match: row.match
    }));
    const paired = videos.filter((row) => row.stroke).length;
    const scripts = Math.max(0, Number(body.library.count) - videos.length);
    const note = videos.length
        ? `${body.library.path} · ${videos.length} video${videos.length === 1 ? '' : 's'}, ${paired} with a stroker script.`
        : `${body.library.path} · ${scripts} script${scripts === 1 ? '' : 's'}. Videos can stay on the headset.`;
    renderLibrary({ videos }, note);
}

function paintClock(body) {
    hostUp = true;
    const line = document.getElementById('shellClockLine');
    const hostNote = document.getElementById('shellHostNote');
    const hostAddress = document.getElementById('shellHostAddress');
    if (hostNote) {
        hostNote.textContent = body.smbclient
            ? 'Share listing is available on this computer.'
            : 'Share listing needs smbclient (the Samba client). A folder on this computer works without it.';
    }
    if (hostAddress) {
        hostAddress.textContent = body.deo && body.deo.hosting
            ? `Timestamp server: ${body.deo.hostAddress || `port ${body.deo.hostPort}`}`
            : '';
    }
    if (body.deo && body.deo.host && document.activeElement !== document.getElementById('shellFollowHost')) {
        const hostInput = document.getElementById('shellFollowHost');
        if (hostInput && !hostInput.value) hostInput.value = body.deo.host;
    }
    if (body.deo && body.deo.port && document.activeElement !== document.getElementById('shellFollowPort')) {
        const portInput = document.getElementById('shellFollowPort');
        if (portInput) portInput.value = String(body.deo.port);
    }
    if (body.deo && body.deo.source && document.activeElement !== document.getElementById('shellFollowKind')) {
        const kindInput = document.getElementById('shellFollowKind');
        if (kindInput) kindInput.value = body.deo.source === 'vlc' ? 'vlc' : 'headset';
        document.getElementById('shellVlcPassword')?.classList.toggle('hidden', body.deo.source !== 'vlc');
    }
    if (!line) return;
    const latest = body.deo && body.deo.latest;
    if (latest) {
        const name = latest.path ? latest.path.split(/[/\\]/).pop() : 'headset';
        const script = body.match && body.match.stroke ? body.match.stroke.name : (name ? 'no matching script' : '');
        line.textContent = `Headset ${formatClock(latest.currentTime)} ${latest.motion} · ${name}${script ? ` · ${script}` : ''}`;
        return;
    }
    if (body.deo && body.deo.followError) {
        line.textContent = body.deo.followError;
        return;
    }
    if (body.deo && body.deo.hosting) {
        line.textContent = `Timestamp server ${body.deo.hostAddress || body.deo.hostPort}`;
        return;
    }
    line.textContent = 'Headset clock off';
}

async function loadMatchedScript(which, file) {
    const player = window.edgeloopPlayer;
    if (!player || !file || !file.id) return;
    if (loadedScripts[which] === file.id) return;
    const response = await fetch(`/desktop-api/library/script?id=${encodeURIComponent(file.id)}`, {
        headers: apiHeaders()
    });
    if (!response.ok) return;
    const body = await response.json();
    if (!body || typeof body.text !== 'string' || !body.name) return;
    const blob = new File([body.text], body.name, { type: 'application/json' });
    const ok = which === 'vib' ? await player.chooseSecondary(blob) : await player.choosePrimary(blob);
    if (ok) {
        loadedScripts[which] = file.id;
        const follow = document.getElementById('playerFollowScript');
        if (follow && !follow.checked) {
            follow.checked = true;
            follow.dispatchEvent(new Event('change'));
        }
    }
}

async function followClock(body) {
    const player = window.edgeloopPlayer;
    if (!player) return;
    const latest = body.deo && body.deo.latest;
    if (!latest) {
        if (player.usingExternalClock?.()) player.clearExternalClock?.();
        return;
    }
    player.followExternal({
        state: latest.motion === 'playing' ? 'playing' : 'paused',
        mediaMs: Math.max(0, Number(latest.currentTime) || 0) * 1000,
        rate: Number(latest.playbackSpeed) || 1
    });
    if (body.match && body.match.stroke) await loadMatchedScript('stroke', body.match.stroke);
    if (body.match && body.match.vib) await loadMatchedScript('vib', body.match.vib);
}

async function poll() {
    try {
        const res = await fetch('/desktop-api/status', { headers: apiHeaders() });
        if (!res.ok) throw new Error('status');
        const body = await res.json();
        paintClock(body);
        paintLibraryStatus(body);
        paintTabLive();
        await followClock(body);
        const video = document.getElementById('playerVideo');
        const following = body.deo && (body.deo.following || body.deo.latest);
        if (!following && body.deo && body.deo.hosting && video && video.getAttribute('src')) {
            postJson('/desktop-api/deo/state', {
                path: clockFileName(video.currentSrc || video.getAttribute('src') || ''),
                currentTime: Number(video.currentTime) || 0,
                duration: Number(video.duration) || 0,
                playbackSpeed: Number(video.playbackRate) || 1,
                motion: video.paused ? 'paused' : 'playing'
            });
        }
        lastClockAt = Date.now();
    } catch (e) {
        if (hostUp) return;
        const line = document.getElementById('shellClockLine');
        if (line) line.textContent = 'Desktop host off — folder matching still works in this tab.';
        paintTabLive();
    }
}

// 2.0 is this application. The website footer stays on the site version,
// because the site never loads this file.
function markEdition() {
    const edition = document.getElementById('shellEdition');
    if (edition) edition.textContent = DESKTOP_VERSION;
    const versionEl = document.getElementById('appVersion');
    if (versionEl) versionEl.textContent = `v${DESKTOP_VERSION}`;
    document.title = `EdgeLoop ${DESKTOP_VERSION}`;
}

function start() {
    document.documentElement.classList.add('shell');
    markEdition();
    moveDevices();
    bindPageClicks();
    const tabs = document.getElementById('shellTabs');
    tabs?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-page]');
        if (!button) return;
        show(button.dataset.page);
    });
    tabs?.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        const list = [...tabs.querySelectorAll('[role="tab"]')];
        const index = list.indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        event.stopPropagation();
        const next = event.key === 'ArrowRight'
            ? list[(index + 1) % list.length]
            : list[(index - 1 + list.length) % list.length];
        next.focus();
        show(next.dataset.page);
    });
    bindLibrary();
    window.addEventListener('hashchange', () => apply(pageFromHash(location.hash)));
    if (!location.hash) {
        history.replaceState(null, '', `${location.pathname}${location.search}#/loop`);
    }
    apply(pageFromHash(location.hash));
    poll();
    setInterval(poll, 250);
}

if (document.readyState === 'complete') start();
else window.addEventListener('load', start);
