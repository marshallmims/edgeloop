// The packaged desktop window. Double-clicking EdgeLoop opens this window.
// It does not open a command shell or the system browser.

import { app, BrowserWindow, session } from 'electron';
import { startDesktopHost } from './host.mjs';

process.env.EDGELOOP_NO_OPEN = '1';
app.commandLine.appendSwitch('enable-features', 'WebBluetooth,WebSerial');

let host = null;
let mainWindow = null;

function allowDevicePermissions() {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((_contents, permission, callback) => {
        callback(['bluetooth', 'serial', 'hid', 'media', 'fullscreen', 'notifications'].includes(permission));
    });
    ses.setPermissionCheckHandler((_contents, permission) => {
        return ['bluetooth', 'serial', 'hid', 'media', 'fullscreen', 'notifications'].includes(permission);
    });
    let bluetoothCallback = null;
    let bluetoothTimer = null;
    ses.on('select-bluetooth-device', (event, devices, callback) => {
        event.preventDefault();
        bluetoothCallback = callback;
        if (bluetoothTimer) clearTimeout(bluetoothTimer);
        bluetoothTimer = setTimeout(() => {
            const choose = bluetoothCallback;
            bluetoothCallback = null;
            if (!choose) return;
            pickDevice('Choose a Bluetooth device', devices.map((device) => ({
                id: device.deviceId,
                label: device.deviceName || device.deviceId
            })), choose);
        }, 1200);
    });
    ses.on('select-serial-port', (event, ports, _contents, callback) => {
        event.preventDefault();
        pickDevice('Choose a serial port', ports.map((port) => ({
            id: port.portId,
            label: port.displayName || port.portName || port.portId
        })), callback);
    });
}

function pickDevice(title, items, callback) {
    if (!items.length) {
        callback('');
        return;
    }
    if (items.length === 1) {
        callback(items[0].id);
        return;
    }
    const picker = new BrowserWindow({
        width: 420,
        height: 360,
        parent: mainWindow || undefined,
        modal: Boolean(mainWindow),
        autoHideMenuBar: true,
        title,
        webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    const rows = items.map((item) => `<button data-id="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`).join('');
    picker.loadURL(`data:text/html,${encodeURIComponent(`<!doctype html>
      <html><body style="font:14px sans-serif;background:#020617;color:#e2e8f0;padding:16px">
      <p>${escapeHtml(title)}</p>
      <style>button{display:block;width:100%;margin:6px 0;padding:10px;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:8px}</style>
      ${rows}
      <script>
        for (const button of document.querySelectorAll('button')) {
          button.onclick = () => { document.title = button.dataset.id; window.close(); };
        }
      </script></body></html>`)}`);
    let chosen = '';
    picker.on('page-title-updated', (_event, next) => {
        if (next && next !== title) chosen = next;
    });
    picker.on('closed', () => callback(chosen));
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

async function openWindow() {
    allowDevicePermissions();
    try {
        host = await startDesktopHost({
            appPort: 17321,
            mediaPort: 17322,
            clockPort: 23554,
            hostClock: true
        });
    } catch (err) {
        if (!err || err.code !== 'EADDRINUSE') throw err;
    }
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 860,
        minWidth: 900,
        minHeight: 640,
        title: 'EdgeLoop',
        autoHideMenuBar: true,
        backgroundColor: '#020617',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });
    await mainWindow.loadURL('http://127.0.0.1:17321/?shell=1#/loop');
}

app.whenReady().then(openWindow);
app.on('window-all-closed', async () => {
    if (host) await host.close();
    app.quit();
});
