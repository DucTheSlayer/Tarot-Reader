package com.zl.ob.tarot.zodiac.pocket;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.content.pm.ApplicationInfo;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        registerPlugin(TarotAdMobUiProxyPlugin.class);
        registerPlugin(TarotLoadingAdPlugin.class);
        registerPlugin(TarotStartupInterstitialPlugin.class);
        registerPlugin(TarotFullscreenInterstitialPlugin.class);
        registerPlugin(TarotFullscreenNativePlugin.class);
        registerPlugin(TarotReadingNativePlugin.class);
        // Initial plugins are appended after auto-loaded SDK classes in load().
        // Register the safe ALFAdMob replacement last so production SDK calls
        // cannot overwrite or bypass it when Capacitor builds the bridge.
        initialPlugins.add(TarotMainThreadAdMobPlugin.class);
        super.onCreate(savedInstanceState);

        // Android 15+ enforces edge-to-edge for apps targeting recent SDKs.
        // Some WebView versions report CSS safe-area insets as zero. Keep its
        // viewport inside both system bars so native bottom banners line up
        // with the space reserved by the web layout.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            applySystemBarInsets();
        }
    }

    private void applySystemBarInsets() {
        View webView = bridge.getWebView();
        ViewGroup.MarginLayoutParams initialParams = (ViewGroup.MarginLayoutParams) webView.getLayoutParams();
        int initialTopMargin = initialParams.topMargin;
        int initialBottomMargin = initialParams.bottomMargin;

        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, windowInsets) -> {
            Insets topInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.statusBars()
                    | WindowInsetsCompat.Type.displayCutout()
            );
            Insets bottomInsets = windowInsets.getInsets(WindowInsetsCompat.Type.navigationBars());
            // WebView padding does not shrink the CSS viewport. Using it for
            // the status bar left a CSS slot apparently visible while native
            // bounds rejected its bottom edge. Margins resize both viewports.
            ViewGroup.MarginLayoutParams layoutParams = (ViewGroup.MarginLayoutParams) view.getLayoutParams();
            int topMargin = initialTopMargin + topInsets.top;
            int bottomMargin = initialBottomMargin + bottomInsets.bottom;
            if (layoutParams.topMargin != topMargin || layoutParams.bottomMargin != bottomMargin) {
                layoutParams.topMargin = topMargin;
                layoutParams.bottomMargin = bottomMargin;
                view.setLayoutParams(layoutParams);
            }
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(webView);
    }
}
