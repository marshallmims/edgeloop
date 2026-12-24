package app.edgeloop.desktop;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.IBinder;

public class HostService extends Service {
    static DesktopHost host;

    static String apiToken() {
        return host == null ? "" : host.apiToken;
    }

    static void setLibraryTree(Context context, Uri tree) {
        context.getSharedPreferences("edgeloop", MODE_PRIVATE).edit().putString("libraryTree", tree.toString()).apply();
        if (host != null) host.scanTree(context, tree);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationChannel channel = new NotificationChannel("edgeloop", "EdgeLoop", NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        Notification notice = new Notification.Builder(this, "edgeloop")
            .setContentTitle("EdgeLoop is running")
            .setContentText("EdgeLoop is open in its own window.")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .build();
        startForeground(7, notice);
        if (host == null) {
            DesktopHost.resolver = getContentResolver();
            host = new DesktopHost(getAssets(), getFilesDir());
            String saved = getSharedPreferences("edgeloop", MODE_PRIVATE).getString("libraryTree", "");
            if (!saved.isEmpty()) host.scanTree(this, Uri.parse(saved));
            host.start();
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
