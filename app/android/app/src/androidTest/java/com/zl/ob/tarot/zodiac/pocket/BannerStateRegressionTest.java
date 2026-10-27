package com.zl.ob.tarot.zodiac.pocket;

import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.google.android.gms.ads.AdView;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class BannerStateRegressionTest {
    private static final String UNIT = "ca-app-pub-3940256099942544/9214589741";

    private static class StateCall extends PluginCall {
        final CountDownLatch completed = new CountDownLatch(1);
        volatile JSObject result;

        StateCall() {
            super(null, "TarotAdMobUiProxy", "banner-state-test", "getBannerState",
                new JSObject().put("adUnitId", UNIT));
        }

        @Override public void resolve(JSObject data) {
            result = data;
            completed.countDown();
        }
    }

    @Test
    public void distinguishesHiddenAndDetachedViewsWithoutRequestingAnAd() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<TarotAdMobUiProxyPlugin> proxy = new AtomicReference<>();
            AtomicReference<AdView> banner = new AtomicReference<>();
            scenario.onActivity(activity -> {
                proxy.set((TarotAdMobUiProxyPlugin) activity.getBridge()
                    .getPlugin("TarotAdMobUiProxy").getInstance());
                AdView view = new AdView(activity);
                view.setAdUnitId(UNIT);
                view.setVisibility(View.GONE);
                ViewGroup root = activity.findViewById(android.R.id.content);
                root.addView(view, new FrameLayout.LayoutParams(320, 50));
                banner.set(view);
                // Deliberately never call loadAd: this test needs no inventory.
            });

            StateCall hidden = new StateCall();
            proxy.get().getBannerState(hidden);
            assertTrue(hidden.completed.await(5, TimeUnit.SECONDS));
            assertTrue(hidden.result.getBoolean("exists"));
            assertFalse(hidden.result.getBoolean("visible"));
            assertTrue(hidden.result.getDouble("height") > 0);

            scenario.onActivity(activity -> {
                ((ViewGroup) banner.get().getParent()).removeView(banner.get());
                banner.get().destroy();
            });

            StateCall detached = new StateCall();
            proxy.get().getBannerState(detached);
            assertTrue(detached.completed.await(5, TimeUnit.SECONDS));
            assertFalse(detached.result.getBoolean("exists"));
            assertFalse(detached.result.getBoolean("visible"));
            assertEquals(0, detached.result.getDouble("height"), 0);
        }
    }
}
