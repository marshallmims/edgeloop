// The live clock link. HereSphere and DeoVR listen on TCP 23554 and send
// the playback packet once a second. followTimestampServer connects there
// the way ScriptPlayer does. startTimestampServer is the other direction:
// EdgeLoop listens, and anything that already follows DeoVR can follow
// the same playhead.
//
// The packet shape lives in src/js/desktop/deo-remote.js. This file only
// owns the sockets.

import net from 'node:net';
import {
    encodePing, encodeState, createPacketReader, DEO_PORT
} from '../src/js/desktop/deo-remote.js';

const QUIET_MS = 3500;
const RETRY_MS = 1500;

export function startTimestampServer({ port = 0, host = '127.0.0.1' } = {}) {
    let state = { path: '', duration: 0, currentTime: 0, playbackSpeed: 1, playerState: 1 };
    let lastCommand = null;
    const server = net.createServer((socket) => {
        const reader = createPacketReader();
        let lastHeard = Date.now();
        const send = () => {
            if (socket.destroyed) return;
            try { socket.write(Buffer.from(encodeState(state))); } catch (e) { socket.destroy(); }
        };
        socket.on('data', (chunk) => {
            lastHeard = Date.now();
            let packets = [];
            try {
                packets = reader.push(chunk);
            } catch (e) {
                socket.destroy();
                return;
            }
            for (const packet of packets) {
                if (packet.kind === 'state') lastCommand = { ...packet, at: Date.now() };
            }
        });
        const timer = setInterval(() => {
            if (Date.now() - lastHeard > QUIET_MS) {
                socket.destroy();
                return;
            }
            send();
        }, 250);
        socket.on('close', () => clearInterval(timer));
        socket.on('error', () => {});
        send();
    });
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
            const address = server.address();
            resolve({
                port: address.port,
                setState(next) {
                    state = { ...state, ...next };
                },
                lastCommand() {
                    return lastCommand;
                },
                close() {
                    return new Promise((done) => server.close(() => done()));
                }
            });
        });
    });
}

export function followTimestampServer({ host, port = DEO_PORT } = {}) {
    let latest = null;
    let connected = false;
    let error = '';
    let closed = false;
    let socket = null;
    let retry = null;
    let reader = createPacketReader();

    const sendPing = () => {
        if (!socket || socket.destroyed) return;
        try { socket.write(Buffer.from(encodePing())); } catch (e) { socket.destroy(); }
    };

    function connect() {
        if (closed) return;
        reader = createPacketReader();
        const next = net.connect({ host, port });
        socket = next;
        next.on('connect', () => {
            if (socket !== next) return;
            connected = true;
            error = '';
            sendPing();
        });
        next.on('data', (chunk) => {
            if (socket !== next) return;
            let packets = [];
            try {
                packets = reader.push(chunk);
            } catch (e) {
                error = 'The headset sent a packet that is not a timestamp.';
                next.destroy();
                return;
            }
            for (const packet of packets) {
                if (packet.kind !== 'state') continue;
                const path = packet.path || (latest && latest.path) || '';
                latest = { ...packet, path, at: Date.now() };
            }
        });
        next.on('error', (err) => {
            if (socket !== next) return;
            connected = false;
            error = err && err.code === 'ECONNREFUSED'
                ? 'Nothing is listening on that address. In HereSphere or DeoVR, turn the timestamp server on and use the headset\'s IP.'
                : 'The headset clock could not be reached.';
        });
        next.on('close', () => {
            if (socket !== next) return;
            connected = false;
            socket = null;
            if (!closed) retry = setTimeout(connect, RETRY_MS);
        });
    }

    connect();
    const timer = setInterval(sendPing, 1000);
    return {
        latest() { return latest; },
        connected() { return connected; },
        error() { return error; },
        close() {
            closed = true;
            clearInterval(timer);
            if (retry) clearTimeout(retry);
            if (socket) socket.destroy();
        }
    };
}

// Where the playhead is now, given the last packet. Paused time stays put.
export function extrapolateClock(latest, now = Date.now()) {
    if (!latest) return null;
    const rate = Number(latest.playbackSpeed) > 0 ? Number(latest.playbackSpeed) : 1;
    let currentTime = Number(latest.currentTime) || 0;
    if (latest.motion === 'playing' && Number.isFinite(latest.at)) {
        currentTime += Math.max(0, now - latest.at) / 1000 * rate;
    }
    if (Number(latest.duration) > 0) currentTime = Math.min(currentTime, Number(latest.duration));
    return {
        path: latest.path || '',
        duration: Number(latest.duration) || 0,
        currentTime: Math.max(0, currentTime),
        playbackSpeed: rate,
        playerState: latest.playerState,
        motion: latest.motion || 'paused',
        at: now
    };
}
