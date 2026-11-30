package com.zl.ob.tarot.zodiac.pocket;

import com.applovin.mediation.MaxAd;
import com.applovin.mediation.MaxAdListener;
import com.applovin.mediation.MaxError;
import com.applovin.mediation.ads.MaxInterstitialAd;
import com.applovin.sdk.AppLovinSdk;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;

/** One cached startup placement, consumed exactly once after loading. */
@CapacitorPlugin(name = "TarotStartupInterstitial")
public class TarotStartupInterstitialPlugin extends Plugin {
    private MaxInterstitialAd maxAd;
    private InterstitialAd googleAd;
    private PluginCall loading;
    private PluginCall showing;
    private int generation;
    private boolean consumed;
    private boolean resumed = true;

    private void onUi(PluginCall call, Runnable action) {
        if (getActivity() == null) {
            call.reject("Startup interstitial Activity is unavailable.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                action.run();
            } catch (Exception error) {
                boolean owned = loading == call || showing == call;
                consumed = true;
                clear();
                if (!owned) call.reject("Startup interstitial operation failed.", error);
            }
        });
    }

    @PluginMethod
    public void preload(PluginCall call) {
        onUi(call, () -> {
            if (consumed) {
                call.reject("Startup placement is already consumed.");
                return;
            }
            clear();
            String id = call.getString("adUnitId", "").trim();
            String provider = call.getString("provider", "");
            if (id.isEmpty() || (!provider.equals("appLovin") && !provider.equals("admob"))) {
                call.reject("Startup interstitial ID and provider are required.");
                return;
            }
            loading = call;
            final int request = generation;
            if (provider.equals("admob")) {
                // AdMob placements and QA share the same close/failure contract.
                InterstitialAd.load(getActivity(), id, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
                    @Override public void onAdLoaded(InterstitialAd ad) {
                        if (request != generation || consumed) return;
                        googleAd = ad;
                        completeLoad();
                    }
                    @Override public void onAdFailedToLoad(LoadAdError error) {
                        failLoad(request, error.getMessage());
                    }
                });
            } else {
                maxAd = new MaxInterstitialAd(id, AppLovinSdk.getInstance(getContext()), getActivity());
                final String placement = this instanceof TarotFullscreenInterstitialPlugin ? "fullscreen_inter" : "startup_inter";
                maxAd.setRevenueListener(ad -> TarotAdRevenue.logMax(getContext(), ad, placement));
                maxAd.setListener(new MaxAdListener() {
                    @Override public void onAdLoaded(MaxAd ad) {
                        if (request == generation && !consumed) completeLoad();
                    }
                    @Override public void onAdLoadFailed(String unit, MaxError error) {
                        failLoad(request, "MAX interstitial miss (" + error.getCode() + "): " + error.getMessage());
                    }
                    @Override public void onAdDisplayed(MaxAd ad) {}
                    @Override public void onAdClicked(MaxAd ad) {}
                    @Override public void onAdHidden(MaxAd ad) {
                        if (request == generation) finishShow(true);
                    }
                    @Override public void onAdDisplayFailed(MaxAd ad, MaxError error) {
                        if (request == generation) finishShow(false);
                    }
                });
                maxAd.loadAd();
            }
        });
    }

    private void completeLoad() {
        if (loading == null) return;
        PluginCall call = loading;
        loading = null;
        call.resolve();
    }

    private void failLoad(int request, String message) {
        if (request != generation || loading == null) return;
        PluginCall call = loading;
        loading = null;
        clear();
        call.reject(message);
    }

    @PluginMethod
    public void showIfReady(PluginCall call) {
        onUi(call, () -> {
            if (consumed) {
                call.resolve(new JSObject().put("shown", false));
                return;
            }
            consumed = true;
            boolean ready = googleAd != null || (maxAd != null && maxAd.isReady());
            if (!ready || !resumed || !getActivity().hasWindowFocus()) {
                clear();
                call.resolve(new JSObject().put("shown", false));
                return;
            }
            showing = call;
            final int request = generation;
            if (googleAd != null) {
                googleAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override public void onAdDismissedFullScreenContent() {
                        if (request == generation) finishShow(true);
                    }
                    @Override public void onAdFailedToShowFullScreenContent(AdError error) {
                        if (request == generation) finishShow(false);
                    }
                });
                googleAd.show(getActivity());
            } else {
                maxAd.showAd(getActivity());
            }
            // Resolve only on close/failure. No app timer changes the creative's
            // duration, dismisses it, or causes Home to flash behind its launch.
        });
    }

    private void finishShow(boolean shown) {
        PluginCall call = showing;
        showing = null;
        clear();
        if (call != null) call.resolve(new JSObject().put("shown", shown));
    }

    @PluginMethod
    public void destroy(PluginCall call) {
        onUi(call, () -> {
            consumed = true;
            clear();
            call.resolve();
        });
    }

    protected void resetForNextPlacement(PluginCall call) {
        onUi(call, () -> {
            if (showing != null) {
                call.reject("Cannot reset an open interstitial.");
                return;
            }
            clear();
            consumed = false;
            call.resolve();
        });
    }

    private void clear() {
        generation++;
        if (maxAd != null) {
            maxAd.setListener(null);
            maxAd.destroy();
        }
        maxAd = null;
        if (googleAd != null) googleAd.setFullScreenContentCallback(null);
        googleAd = null;
        if (loading != null) {
            PluginCall call = loading;
            loading = null;
            call.reject("Startup interstitial preload cancelled.");
        }
        if (showing != null) {
            PluginCall call = showing;
            showing = null;
            call.resolve(new JSObject().put("shown", false));
        }
    }

    @Override protected void handleOnPause() { resumed = false; }
    @Override protected void handleOnResume() { resumed = true; }
    @Override protected void handleOnDestroy() {
        consumed = true;
        clear();
    }
}
