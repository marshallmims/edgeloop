package app.edgeloop.desktop;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    static final int PICK_LIBRARY = 41;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(48, 48, 48, 48);
        TextView title = new TextView(this);
        title.setText("EdgeLoop Desktop");
        title.setTextSize(22);
        TextView help = new TextView(this);
        help.setText("This starts EdgeLoop on this phone or tablet, then opens Chrome. Use Chrome so Bluetooth toys and the heart-rate monitor can connect. Allow unknown apps if Android asks. Developer options are not required.");
        Button open = new Button(this);
        open.setText("Open EdgeLoop");
        open.setOnClickListener((view) -> startHost());
        Button library = new Button(this);
        library.setText("Choose video and script folder");
        library.setOnClickListener((view) -> {
            Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            startActivityForResult(pick, PICK_LIBRARY);
        });
        layout.addView(title);
        layout.addView(help);
        layout.addView(library);
        layout.addView(open);
        setContentView(layout);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 8);
        }
        startHost();
    }

    private void startHost() {
        Intent service = new Intent(this, HostService.class);
        startForegroundService(service);
        Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse("http://127.0.0.1:17321/?shell=1#/library"));
        startActivity(browser);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_LIBRARY || result != RESULT_OK || data == null || data.getData() == null) return;
        Uri tree = data.getData();
        getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        HostService.setLibraryTree(this, tree);
        startHost();
    }
}
