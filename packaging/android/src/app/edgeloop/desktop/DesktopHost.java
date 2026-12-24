package app.edgeloop.desktop;

import android.content.ContentResolver;
import android.content.Context;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

// The same desktop API the Node host serves, small enough to run on a phone.
// The app window opens the page. This process owns the headset clock and the folder.
public class DesktopHost {
    final String apiToken = UUID.randomUUID().toString();
    private final AssetManager assets;
    private final File filesDir;
    private final List<LibFile> library = new ArrayList<>();
    private String libraryPath = "";
    private Socket follow;
    private volatile boolean following;
    private volatile String followError = "";
    private volatile JSONObject latest;
    private ServerSocket clockServer;
    private volatile boolean hosting;
    private int hostPort;
    private Thread followThread;

    DesktopHost(AssetManager assets, File filesDir) {
        this.assets = assets;
        this.filesDir = filesDir;
    }

    void start() {
        new Thread(this::serveApp, "edgeloop-app").start();
        startClockHost(23554);
    }

    void scanTree(Context context, Uri tree) {
        library.clear();
        libraryPath = tree.toString();
        walk(context.getContentResolver(), tree, DocumentsContract.getTreeDocumentId(tree), "");
    }

    private void walk(ContentResolver resolver, Uri tree, String docId, String prefix) {
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
        try (Cursor cursor = resolver.query(children, new String[] {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE
        }, null, null, null)) {
            if (cursor == null) return;
            while (cursor.moveToNext()) {
                String id = cursor.getString(0);
                String name = cursor.getString(1);
                String mime = cursor.getString(2);
                if (name == null) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    walk(resolver, tree, id, prefix.isEmpty() ? name : prefix + "/" + name);
                    continue;
                }
                String lower = name.toLowerCase(Locale.US);
                if (!(lower.endsWith(".funscript") || lower.endsWith(".mp4") || lower.endsWith(".mkv") || lower.endsWith(".webm") || lower.endsWith(".m4v") || lower.endsWith(".mov"))) {
                    continue;
                }
                library.add(new LibFile(prefix.isEmpty() ? name : prefix + "/" + name, name, DocumentsContract.buildDocumentUriUsingTree(tree, id)));
            }
        } catch (Exception ignored) {}
    }

    private void serveApp() {
        try (ServerSocket server = new ServerSocket(17321, 16, InetAddress.getByName("127.0.0.1"))) {
            while (true) {
                Socket socket = server.accept();
                new Thread(() -> handle(socket), "edgeloop-http").start();
            }
        } catch (Exception ignored) {}
    }

    private void handle(Socket socket) {
        try {
            InputStream in = socket.getInputStream();
            ByteArrayOutputStream head = new ByteArrayOutputStream();
            int prev = 0;
            int b;
            while ((b = in.read()) != -1) {
                head.write(b);
                if (prev == '\n' && b == '\n') break;
                if (b != '\r') prev = b;
                if (head.size() > 16000) break;
            }
            String header = head.toString(StandardCharsets.UTF_8.name());
            String[] lines = header.split("\r\n");
            if (lines.length == 0) return;
            String[] parts = lines[0].split(" ");
            if (parts.length < 2) return;
            String method = parts[0];
            String target = parts[1];
            int length = 0;
            String token = "";
            for (String line : lines) {
                String lower = line.toLowerCase(Locale.US);
                if (lower.startsWith("content-length:")) {
                    length = Integer.parseInt(line.substring(15).trim());
                }
                if (lower.startsWith("x-edgeloop-token:")) {
                    token = line.substring(line.indexOf(':') + 1).trim();
                }
            }
            byte[] body = in.readNBytes(Math.max(0, length));
            String path = target;
            String query = "";
            int q = target.indexOf('?');
            if (q >= 0) {
                path = target.substring(0, q);
                query = target.substring(q + 1);
            }
            if (path.startsWith("/desktop-api/")) {
                handleApi(socket, method, path, query, body, token);
            } else {
                serveAsset(socket, path);
            }
        } catch (Exception ignored) {
        } finally {
            try { socket.close(); } catch (Exception ignored) {}
        }
    }

    private void handleApi(Socket socket, String method, String path, String query, byte[] body, String token) throws Exception {
        String offered = token;
        if (offered.isEmpty()) offered = queryValue(query, "hostToken");
        if (!apiToken.equals(offered)) {
            sendJson(socket, 403, new JSONObject().put("ok", false).put("error", "This request is not from EdgeLoop."));
            return;
        }
        JSONObject req = body.length == 0 ? new JSONObject() : new JSONObject(new String(body, StandardCharsets.UTF_8));
        if (path.equals("/desktop-api/status") && method.equals("GET")) {
            sendJson(socket, 200, status());
            return;
        }
        if (path.equals("/desktop-api/library") && method.equals("POST")) {
            sendJson(socket, 200, status());
            return;
        }
        if (path.equals("/desktop-api/library/script") && method.equals("GET")) {
            String id = queryValue(query, "id");
            LibFile file = find(id);
            if (file == null || !file.name.toLowerCase(Locale.US).endsWith(".funscript")) {
                sendJson(socket, 404, new JSONObject().put("ok", false).put("error", "That script is not in the library."));
                return;
            }
            sendJson(socket, 200, new JSONObject().put("ok", true).put("name", file.name).put("text", readUri(file.uri)));
            return;
        }
        if (path.equals("/desktop-api/deo/follow") && method.equals("POST")) {
            stopFollow();
            if (req.optBoolean("enabled", true) == false) {
                sendJson(socket, 200, status());
                return;
            }
            String hostName = req.optString("host", "").trim();
            int port = req.optInt("port", 23554);
            if (hostName.isEmpty()) {
                sendJson(socket, 400, new JSONObject().put("ok", false).put("error", "Enter the headset's IP address."));
                return;
            }
            startFollow(hostName, port);
            sendJson(socket, 200, status());
            return;
        }
        if (path.equals("/desktop-api/deo/host") && method.equals("POST")) {
            if (!req.optBoolean("enabled", true)) stopClockHost();
            else startClockHost(req.optInt("port", 23554));
            sendJson(socket, 200, status());
            return;
        }
        if (path.equals("/desktop-api/deo/state") && method.equals("POST")) {
            sendJson(socket, 200, status());
            return;
        }
        sendJson(socket, 404, new JSONObject().put("ok", false).put("error", "No such desktop request."));
    }

    private JSONObject status() throws Exception {
        JSONObject match = matchPlaying();
        JSONArray videos = new JSONArray();
        JSONObject deo = new JSONObject();
        deo.put("source", "headset");
        deo.put("host", "");
        deo.put("port", 23554);
        deo.put("following", following);
        deo.put("followError", followError);
        deo.put("latest", latest == null ? JSONObject.NULL : latest);
        deo.put("hosting", hosting);
        deo.put("hostPort", hostPort);
        deo.put("hostAddress", hosting ? lan() + ":" + hostPort : "");
        JSONObject libraryJson = new JSONObject();
        libraryJson.put("path", libraryPath);
        libraryJson.put("count", library.size());
        libraryJson.put("videos", videos);
        JSONObject out = new JSONObject();
        out.put("ok", true);
        out.put("smbclient", false);
        out.put("lanHost", lan());
        out.put("mediaPort", 17322);
        out.put("library", libraryJson);
        out.put("match", match);
        out.put("deo", deo);
        return out;
    }

    private JSONObject matchPlaying() throws Exception {
        JSONObject match = new JSONObject();
        match.put("stroke", JSONObject.NULL);
        match.put("vib", JSONObject.NULL);
        match.put("match", "none");
        if (latest == null) return match;
        String video = basename(latest.optString("path", ""));
        String stem = video.replaceFirst("\\.[^.]+$", "").toLowerCase(Locale.US);
        if (stem.isEmpty()) return match;
        LibFile stroke = null;
        LibFile vib = null;
        for (LibFile file : library) {
            String name = file.name.toLowerCase(Locale.US);
            if (name.equals(stem + ".funscript")) stroke = file;
            if (name.equals(stem + ".v0.funscript") || name.equals(stem + ".vib.funscript")) vib = file;
        }
        if (stroke != null) match.put("stroke", new JSONObject().put("id", stroke.id).put("name", stroke.name));
        if (vib != null) match.put("vib", new JSONObject().put("id", vib.id).put("name", vib.name));
        match.put("match", stroke != null ? "exact" : "none");
        return match;
    }

    private void startFollow(String hostName, int port) {
        followError = "";
        followThread = new Thread(() -> {
            try {
                follow = new Socket(hostName, port);
                following = true;
                InputStream in = follow.getInputStream();
                OutputStream out = follow.getOutputStream();
                long lastPing = 0;
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] chunk = new byte[4096];
                follow.setSoTimeout(500);
                while (following && follow != null && !follow.isClosed()) {
                    long now = System.currentTimeMillis();
                    if (now - lastPing > 1000) {
                        out.write(new byte[] {0, 0, 0, 0});
                        out.flush();
                        lastPing = now;
                    }
                    try {
                        int n = in.read(chunk);
                        if (n < 0) break;
                        buf.write(chunk, 0, n);
                        readPackets(buf);
                    } catch (java.net.SocketTimeoutException ignored) {}
                }
            } catch (Exception err) {
                followError = "Nothing is listening on that address. In HereSphere, turn the timestamp server on and use the headset IP.";
            } finally {
                following = false;
            }
        }, "edgeloop-follow");
        followThread.start();
    }

    private void readPackets(ByteArrayOutputStream buf) throws Exception {
        byte[] all = buf.toByteArray();
        int offset = 0;
        while (all.length - offset >= 4) {
            int len = ByteBuffer.wrap(all, offset, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
            if (len < 0 || len > 1000000) {
                buf.reset();
                return;
            }
            if (all.length - offset < 4 + len) break;
            offset += 4;
            if (len > 0) {
                JSONObject json = new JSONObject(new String(all, offset, len, StandardCharsets.UTF_8));
                String path = json.optString("path", json.optString("resource", ""));
                int state = json.has("playerState") ? json.optInt("playerState", 0) : 0;
                JSONObject packet = new JSONObject();
                packet.put("path", path);
                packet.put("duration", json.optDouble("duration", 0));
                packet.put("currentTime", json.optDouble("currentTime", 0));
                packet.put("playbackSpeed", json.optDouble("playbackSpeed", 1));
                packet.put("playerState", state);
                packet.put("motion", state == 1 ? "paused" : state == 2 ? "finished" : "playing");
                packet.put("at", System.currentTimeMillis());
                latest = packet;
            }
            offset += len;
        }
        buf.reset();
        if (offset < all.length) buf.write(all, offset, all.length - offset);
    }

    private void stopFollow() {
        following = false;
        try { if (follow != null) follow.close(); } catch (Exception ignored) {}
        follow = null;
    }

    private void startClockHost(int port) {
        if (hosting) return;
        try {
            clockServer = new ServerSocket(port);
            hosting = true;
            hostPort = clockServer.getLocalPort();
            new Thread(() -> {
                while (hosting && clockServer != null && !clockServer.isClosed()) {
                    try {
                        Socket client = clockServer.accept();
                        new Thread(() -> serveClock(client), "edgeloop-clock-client").start();
                    } catch (Exception ignored) {
                        break;
                    }
                }
            }, "edgeloop-clock").start();
        } catch (Exception err) {
            hosting = false;
        }
    }

    private void serveClock(Socket client) {
        try {
            OutputStream out = client.getOutputStream();
            while (hosting && !client.isClosed()) {
                JSONObject packet = latest == null
                    ? new JSONObject().put("path", "").put("currentTime", 0).put("playbackSpeed", 1).put("playerState", 1)
                    : new JSONObject()
                        .put("path", latest.optString("path"))
                        .put("duration", latest.optDouble("duration"))
                        .put("currentTime", latest.optDouble("currentTime"))
                        .put("playbackSpeed", latest.optDouble("playbackSpeed", 1))
                        .put("playerState", latest.optInt("playerState", 0));
                byte[] json = packet.toString().getBytes(StandardCharsets.UTF_8);
                ByteBuffer head = ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(json.length);
                out.write(head.array());
                out.write(json);
                out.flush();
                Thread.sleep(250);
            }
        } catch (Exception ignored) {
        } finally {
            try { client.close(); } catch (Exception ignored) {}
        }
    }

    private void stopClockHost() {
        hosting = false;
        try { if (clockServer != null) clockServer.close(); } catch (Exception ignored) {}
        clockServer = null;
    }

    private void serveAsset(Socket socket, String path) throws Exception {
        if (path.equals("/")) path = "/index.html";
        String asset = path.startsWith("/") ? path.substring(1) : path;
        if (asset.contains("..")) {
            send(socket, 403, "text/plain", "Forbidden".getBytes(StandardCharsets.UTF_8));
            return;
        }
        try (InputStream in = assets.open(asset)) {
            send(socket, 200, mime(asset), in.readAllBytes());
        } catch (Exception missing) {
            send(socket, 404, "text/plain", "Not found".getBytes(StandardCharsets.UTF_8));
        }
    }

    private String readUri(Uri uri) throws Exception {
        // The activity stores the resolver on the host through a static field.
        ContentResolver resolver = DesktopHost.resolver;
        try (InputStream in = resolver.openInputStream(uri)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    static ContentResolver resolver;

    private LibFile find(String id) {
        for (LibFile file : library) if (file.id.equals(id)) return file;
        return null;
    }

    private void sendJson(Socket socket, int status, JSONObject body) throws Exception {
        send(socket, status, "application/json; charset=utf-8", body.toString().getBytes(StandardCharsets.UTF_8));
    }

    private void send(Socket socket, int status, String type, byte[] body) throws Exception {
        String head = "HTTP/1.1 " + status + " OK\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    private static String mime(String name) {
        if (name.endsWith(".html")) return "text/html; charset=utf-8";
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript; charset=utf-8";
        if (name.endsWith(".css")) return "text/css; charset=utf-8";
        if (name.endsWith(".json")) return "application/json; charset=utf-8";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private static String queryValue(String query, String key) {
        for (String part : query.split("&")) {
            String[] pair = part.split("=", 2);
            if (pair.length == 2 && pair[0].equals(key)) return Uri.decode(pair[1]);
        }
        return "";
    }

    private static String basename(String path) {
        String text = path.replace('\\', '/');
        int cut = text.lastIndexOf('/');
        return cut >= 0 ? text.substring(cut + 1) : text;
    }

    private static String lan() {
        try {
            Enumeration<NetworkInterface> list = NetworkInterface.getNetworkInterfaces();
            while (list.hasMoreElements()) {
                Enumeration<InetAddress> addresses = list.nextElement().getInetAddresses();
                while (addresses.hasMoreElements()) {
                    InetAddress address = addresses.nextElement();
                    if (address instanceof Inet4Address && !address.isLoopbackAddress()) return address.getHostAddress();
                }
            }
        } catch (Exception ignored) {}
        return "127.0.0.1";
    }

    private static class LibFile {
        final String id;
        final String name;
        final Uri uri;
        LibFile(String id, String name, Uri uri) {
            this.id = id;
            this.name = name;
            this.uri = uri;
        }
    }
}
