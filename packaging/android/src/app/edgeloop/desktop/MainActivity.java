package app.edgeloop.desktop;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;

public class MainActivity extends Activity {
    static final int PICK_LIBRARY = 41;
    private WebView view;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        Button library = new Button(this);
        library.setText("Choose video and script folder");
        library.setOnClickListener((clicked) -> {
            Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            startActivityForResult(pick, PICK_LIBRARY);
        });
        view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        layout.addView(library);
        layout.addView(view, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(layout);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 8);
        }
        startForegroundService(new Intent(this, HostService.class));
        view.postDelayed(this::openApp, 400);
    }

    private void openApp() {
        String token = HostService.apiToken();
        if (token.isEmpty()) {
            view.postDelayed(this::openApp, 200);
            return;
        }
        view.loadUrl("http://127.0.0.1:17321/?shell=1&hostToken=" + token + "#/loop");
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_LIBRARY || result != RESULT_OK || data == null || data.getData() == null) return;
        Uri tree = data.getData();
        getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        HostService.setLibraryTree(this, tree);
        if (view != null) view.reload();
    }
}
