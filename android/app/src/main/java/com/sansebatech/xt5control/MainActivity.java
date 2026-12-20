package com.sansebatech.xt5control;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Xt5NativePlugin.class);
        super.onCreate(savedInstanceState);
        try {
            // Evita un destello claro entre la pantalla de inicio y el primer render de la app.
            getBridge().getWebView().setBackgroundColor(Color.parseColor("#0B0C0E"));
        } catch (Exception ignored) {}
        EdgeToEdge.enable(this);
        applyImmersive();
    }

    @Override
    public void onBackPressed() {
        if (Xt5NativePlugin.dispatchBackPressed()) return;
        super.onBackPressed();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        setIntent(intent);
        super.onNewIntent(intent);
        applyImmersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersive();
    }

    private void applyImmersive() {
        try {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        } catch (Exception ignored) {}
    }
}
