# EdgeLoop 2.0

This is the full application, and it is its own project. The version is tentative: 2.0.

Its base is the current `dev` line, including that build's player, device row, and session panels. That site, and edgeloop.app, stay the one-page cockpit. They never load this application, and 2.0 is not their version. This application shows 2.0 once it is open.

On Windows, double-click **Start EdgeLoop Desktop.bat** in the main folder. The short steps are in [START-HERE.txt](../START-HERE.txt). Node.js 22 or newer is required. The packaged Windows, Linux, and Android builds open EdgeLoop in its own window and do not need Node.js installed.

You can also open it with:

```bash
npm run desktop
```

That serves the repository on `http://127.0.0.1:17321/?shell=1#/loop` and prints the address. The same files, without `?shell=1`, are the website layout.

## What you see

One window with live tabs. The one-page site stays 1.1.4. This application is where the rest lives. Flipping a tab does not load a new page. The panel you leave stays mounted, so a session keeps running and a video keeps playing. A green dot on Loop means a session is going. A green dot on Video means the picture is playing. Guide, History, and Share sit as icons on the same row.

| Tab | What it is |
| --- | --- |
| Loop | The cockpit: heart rate, both channels, stroke, goal, start and stop. |
| Video | The player only. Script, offset, stroke model, heatmap. No mode list, no session setup. |
| Session | Duration, guards, voice, and backup. The popup, as a tab. |
| Library | A folder or a network share. Each video is paired with a stroker script and a secondary script. |

The heart-rate monitor, The Handy, Intiface, VacuGlide, and TCode stay in the bar. Clicking one still opens that device.

## What already works

* **Folder pairing.** Choose a folder. `Movie.mp4` finds `Movie.funscript` (stroker) and `Movie.v0.funscript` or `Movie.vib.funscript` (secondary), including files in a `scripts` folder next to the video. A resolution or a codec in the video name (`2160p`, `HEVC`) still matches a script that left those off. One stray script is not given to every video in the folder.
* **Open in Video.** A folder on this computer hands the video and both scripts to the player. A share copies the video onto this machine first (the share is not streamed yet) and then does the same.
* **Network share.** `smb://nas/videos` or `\\nas\videos`. The password stays in this process. It is not written into the address you see, and it is not put on the command line. Listing uses `smbclient` (the Samba client). Linux can install that. Windows can too, if Samba's client is installed. Android cannot, yet.
* **Headset clock, reading.** HereSphere and DeoVR *host* the timestamp server (port 23554). ScriptPlayer connects to them. This app does the same: in HereSphere, turn the timestamp server on and note the headset IP. In Library, put that address in Headset clock and press Follow. The bar shows the file, the time, and play or pause. VLC can stand in for the headset.
* **Scripts follow the headset.** Point Library at a folder on this computer. When the headset plays `Movie.mp4`, this app loads `Movie.funscript` and `Movie.v0.funscript` from that folder, even if the video itself stays on the headset. The toys follow that clock once a session is running.
* **Headset clock, hosting.** This app listens on the LAN in the same format, so MultiFunPlayer or ScriptPlayer can follow the same playhead. The printed address is this computer's IP and port 23554. HereSphere itself is the player: it does not connect to EdgeLoop. Other tools connect to EdgeLoop.
* **Television address.** Serve turns a file on this computer into `http://<this-machine>:17322/media/<token>/<file>.mp4`. A television that can open a link can play it. The toys follow the video in this app, not the television.
* **Intiface on another device.** The Intiface address can be a tablet or phone next to you (`192.168.1.20`, or `ws://192.168.1.20:12345`). Start the server there. A phone or tablet already listens for other devices. Intiface on a computer needs Listen on all network interfaces. The website on https cannot open that address. This app can, because it is served from this computer. The address is remembered.

## What this is not, yet

The pieces below are the rest of the app. They are not started, on purpose: each one needs the piece above it to be real first.

1. **One-tap casting.** The television address is a link. Chromecast and DLNA, where the TV and the toys share one playhead, are not built. The file has to be a format the TV will play (MP4 / H.264 is the safe one).
2. **Streaming a share.** Play from a share copies the whole video into a temp file, then serves that. A multi-gigabyte file is a long copy. Streaming the share, with seeking, replaces that.
3. **Windows, Linux, and Android as an installed app.** This host is Node. It runs on Windows and Linux wherever Node runs. Android needs a real shell. [Tauri 2](https://v2.tauri.app/) is the one that covers all three and can wrap this window. The tabs themselves do not change for that.

The 1.1.4 site deploy is still the static page. This application is a program you run. Merging the branch does not turn the website into 2.0, because the application script loads only for `?shell=1`.

## Layout

```text
desktop/
  host.mjs         the local server: the app, a share, the clock, a television address
  deo-link.mjs     TCP follow and TCP host for the timestamp packet
  library-scan.mjs walk a folder for videos and funscripts
  start.bat        Windows launcher
  start.sh         Linux launcher
  smb-client.mjs   smbclient, password in a file not on the command line
src/js/desktop/
  version.js       2.0, separate from the website's 1.1.4
  pages.js         which tab a hash is
  library.js       folder pairing, primary and secondary
  deo-remote.js    the packet bytes
  smb-path.js      smb:// and \\server\share
  smb-list.js      smbclient's ls text
  cast.js          the television URL
  shell.js         the tabs, loaded only for ?shell=1
```

The rules are pure modules with tests beside them, the same as the rest of EdgeLoop. `npm test` runs them.
