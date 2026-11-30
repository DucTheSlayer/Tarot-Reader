package com.zl.ob.tarot.zodiac.pocket;

import android.view.View;
import android.view.ViewGroup;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import alf.admob.ALFAdMobPlugin;
import alf.applovin.ALFAppLovinMAXPlugin;

/**
 * App-owned compatibility proxy. Capacitor invokes plugin methods on a worker
 * thread, while recent Google Mobile Ads releases require ad operations on the
 * main UI thread. The company SDK remains untouched.
 */
@CapacitorPlugin(name = "TarotAdMobUiProxy")
public class TarotAdMobUiProxyPlugin extends Plugin {

    @FunctionalInterface
    private interface AdMobAction {
        void run(ALFAdMobPlugin plugin);
    }

    private void onUiThread(PluginCall call, AdMobAction action) {
        getActivity().runOnUiThread(() -> {
            try {
                PluginHandle handle = getBridge().getPlugin("ALFAdMob");
                if (handle == null || !(handle.getInstance() instanceof ALFAdMobPlugin)) {
                    call.reject("ALFAdMob plugin is unavailable");
                    return;
                }
                action.run((ALFAdMobPlugin) handle.getInstance());
            } catch (Exception error) {
                call.reject("AdMob operation failed", error);
            }
        });
    }

    @PluginMethod
    public void createBanner(PluginCall call) {
        onUiThread(call, plugin -> {
            plugin.createBanner(call);
            hidePreloadedBanner(call);
        });
    }

    private boolean matchesBanner(View view, String adUnitId) {
        String className = view.getClass().getName();
        if (!"com.google.android.gms.ads.AdView".equals(className)
                && !"com.applovin.mediation.ads.MaxAdView".equals(className)) return false;
        try {
            return adUnitId.equals(view.getClass().getMethod("getAdUnitId").invoke(view));
        } catch (ReflectiveOperationException error) {
            return false;
        }
    }

    private void hidePreloadedBanner(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("hidden", false))) return;
        String adUnitId = call.getString("adUnitId");
        if (adUnitId == null) return;
        ViewGroup content = getActivity().findViewById(android.R.id.content);
        for (int i = 0; i < content.getChildCount(); i++) {
            View view = content.getChildAt(i);
            if (matchesBanner(view, adUnitId)) view.setVisibility(View.GONE);
        }
    }

    @FunctionalInterface
    private interface MaxBannerAction {
        void run(ALFAppLovinMAXPlugin plugin);
    }

    private void onMaxUiThread(PluginCall call, MaxBannerAction action) {
        getActivity().runOnUiThread(() -> {
            try {
                PluginHandle handle = getBridge().getPlugin("ALFAppLovinMAX");
                if (handle == null || !(handle.getInstance() instanceof ALFAppLovinMAXPlugin)) {
                    call.reject("AppLovin plugin is unavailable");
                    return;
                }
                action.run((ALFAppLovinMAXPlugin) handle.getInstance());
            } catch (Exception error) {
                call.reject("AppLovin banner operation failed", error);
            }
        });
    }

    @PluginMethod
    public void createMaxBanner(PluginCall call) {
        onMaxUiThread(call, plugin -> {
            plugin.createBanner(call);
            hidePreloadedBanner(call);
        });
    }

    @PluginMethod
    public void showMaxBanner(PluginCall call) {
        onMaxUiThread(call, plugin -> plugin.showBanner(call));
    }

    @PluginMethod
    public void hideMaxBanner(PluginCall call) {
        onMaxUiThread(call, plugin -> plugin.hideBanner(call));
    }

    @PluginMethod
    public void destroyMaxBanner(PluginCall call) {
        onMaxUiThread(call, plugin -> plugin.destroyBanner(call));
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        onUiThread(call, plugin -> plugin.showBanner(call));
    }

    @PluginMethod
    public void getBannerState(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            String adUnitId = call.getString("adUnitId", "");
            ViewGroup content = getActivity().findViewById(android.R.id.content);
            boolean exists = false;
            boolean visible = false;
            int heightPx = 0;
            for (int i = 0; i < content.getChildCount(); i++) {
                View view = content.getChildAt(i);
                if (!matchesBanner(view, adUnitId)) continue;
                exists = true;
                visible = view.isShown() && view.getWindowVisibility() == View.VISIBLE;
                heightPx = Math.max(view.getHeight(), view.getLayoutParams().height);
                break;
            }
            float density = getContext().getResources().getDisplayMetrics().density;
            JSObject result = new JSObject();
            result.put("exists", exists);
            result.put("visible", visible);
            result.put("height", density > 0 ? Math.ceil(heightPx / density) : 0);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void getBannerHeight(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            ViewGroup content = getActivity().findViewById(android.R.id.content);
            int heightPx = 0;
            for (int i = 0; i < content.getChildCount(); i++) {
                View child = content.getChildAt(i);
                if ("com.google.android.gms.ads.AdView".equals(child.getClass().getName())
                        || "com.applovin.mediation.ads.MaxAdView".equals(child.getClass().getName())) {
                    heightPx = Math.max(child.getHeight(), child.getLayoutParams().height);
                    break;
                }
            }
            float density = getContext().getResources().getDisplayMetrics().density;
            JSObject result = new JSObject();
            result.put("height", density > 0 ? Math.ceil(heightPx / density) : 0);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        onUiThread(call, plugin -> plugin.hideBanner(call));
    }

    @PluginMethod
    public void destroyBanner(PluginCall call) {
        onUiThread(call, plugin -> {
            plugin.destroyBanner(call);
            // The SDK removes failed loads from its map but can leave their
            // views attached. Clean those up before a retry or MAX fallback.
            String adUnitId = call.getString("adUnitId");
            if (adUnitId == null) return;
            ViewGroup content = getActivity().findViewById(android.R.id.content);
            for (int i = content.getChildCount() - 1; i >= 0; i--) {
                View child = content.getChildAt(i);
                if (!"com.google.android.gms.ads.AdView".equals(child.getClass().getName())
                        || !matchesBanner(child, adUnitId)) continue;
                content.removeView(child);
                try {
                    child.getClass().getMethod("destroy").invoke(child);
                } catch (ReflectiveOperationException ignored) {
                    // Detaching the orphan still prevents it covering the UI.
                }
            }
        });
    }

    @PluginMethod
    public void loadInterstitial(PluginCall call) {
        onUiThread(call, plugin -> plugin.loadInterstitial(call));
    }

    @PluginMethod
    public void isInterstitialReady(PluginCall call) {
        onUiThread(call, plugin -> plugin.isInterstitialReady(call));
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        onUiThread(call, plugin -> plugin.showInterstitial(call));
    }

    @PluginMethod
    public void loadRewardedAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.loadRewardedAd(call));
    }

    @PluginMethod
    public void isRewardedAdReady(PluginCall call) {
        onUiThread(call, plugin -> plugin.isRewardedAdReady(call));
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.showRewardedAd(call));
    }

    @PluginMethod
    public void loadOpenAppAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.loadOpenAppAd(call));
    }

    @PluginMethod
    public void isOpenAppAdReady(PluginCall call) {
        onUiThread(call, plugin -> plugin.isOpenAppAdReady(call));
    }

    @PluginMethod
    public void showOpenAppAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.showOpenAppAd(call));
    }

    @PluginMethod
    public void loadNativeAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.loadNativeAd(call));
    }

    @PluginMethod
    public void destroyNativeAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.destroyNativeAd(call));
    }

    @PluginMethod
    public void showNativeAd(PluginCall call) {
        onUiThread(call, plugin -> plugin.showNativeAd(call));
    }

    @PluginMethod
    public void updateNativeAdRect(PluginCall call) {
        onUiThread(call, plugin -> plugin.updateNativeAdRect(call));
    }
}
