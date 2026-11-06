package com.zl.ob.tarot.zodiac.pocket;

import android.graphics.Color;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.applovin.mediation.MaxAd;
import com.applovin.mediation.MaxAdFormat;
import com.applovin.mediation.MaxAdViewAdListener;
import com.applovin.mediation.MaxError;
import com.applovin.mediation.ads.MaxAdView;
import com.applovin.sdk.AppLovinSdk;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdLoader;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.VideoController;
import com.google.android.gms.ads.VideoOptions;
import com.google.android.gms.ads.nativead.MediaView;
import com.google.android.gms.ads.nativead.NativeAd;
import com.google.android.gms.ads.nativead.NativeAdOptions;
import com.google.android.gms.ads.nativead.NativeAdView;

/** A single loading-screen slot. SDK views own all clicks and impressions. */
@CapacitorPlugin(name = "TarotLoadingAd")
public class TarotLoadingAdPlugin extends Plugin {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int generation;
    private PluginCall pending;
    private PluginCall pendingShow;
    private ViewTreeObserver.OnPreDrawListener showListener;
    private Runnable afterDraw;
    private Runnable timeout;
    private FrameLayout container;
    private NativeAd nativeAd;
    private NativeAdView nativeView;
    private MaxAdView maxView;
    private boolean loaded;
    private boolean wantsVisible;
    private boolean resumed = true;
    private boolean framedNative;
    private boolean compactNative;
    // Firebase ad_placement for MAX revenue: which screen this bridge serves.
    private String revenuePlacement = "loading_native";
    private String fullscreenTemplate = "";
    private String activeAdUnitId = "";

    private int dp(float value) {
        return Math.round(value * getContext().getResources().getDisplayMetrics().density);
    }

    private void onUi(PluginCall call, Runnable action) {
        if (getActivity() == null) {
            call.reject("Loading ad Activity is unavailable.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                action.run();
            } catch (Exception error) {
                // Also release a pending load if rendering fails in a callback.
                boolean wasPending = pending == call || pendingShow == call;
                clear();
                if (!wasPending) call.reject("Loading ad operation failed: " + error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void load(PluginCall call) {
        onUi(call, () -> {
            clear();
            String id = call.getString("adUnitId", "").trim();
            String provider = call.getString("provider", "");
            String theme = call.getString("theme", "");
            revenuePlacement = this instanceof TarotReadingNativePlugin ? "reading_native"
                : theme.isEmpty() ? "loading_native" : theme + "_native";
            fullscreenTemplate = theme.equals("fullscreen-video") ? "video" : theme.equals("fullscreen-image") ? "image" : "";
            boolean profileTheme = "profile".equals(call.getString("theme", ""));
            compactNative = profileTheme && provider.equals("admob");
            framedNative = profileTheme || "onboarding".equals(call.getString("theme", ""));
            if (id.isEmpty() || (!provider.equals("admob") && !provider.equals("appLovin")) || (!fullscreenTemplate.isEmpty() && !provider.equals("admob"))) {
                call.reject("A loading ad unit and supported provider are required.");
                return;
            }
            pending = call;
            activeAdUnitId = id;
            final int request = generation;
            int timeoutMs = Math.max(1_000, Math.min(30_000, call.getInt("timeoutMs", 4_000)));
            android.util.Log.i("TarotNativeAd", "Load " + provider + " unit=" + id + " timeoutMs=" + timeoutMs);
            // A second native bound still clears requests if the WebView is paused.
            timeout = () -> fail(request, "Loading ad request timed out.");
            handler.postDelayed(timeout, timeoutMs);
            if (provider.equals("admob")) loadNative(id, request);
            else loadMrec(id, request);
        });
    }

    private void loadNative(String id, int request) {
        AdLoader loader = new AdLoader.Builder(getActivity(), id)
            .forNativeAd(ad -> {
                if (request != generation || pending == null) {
                    ad.destroy();
                    return;
                }
                try {
                    nativeAd = ad;
                    if (ad.getMediaContent() != null && ad.getMediaContent().hasVideoContent()) {
                        ad.getMediaContent().getVideoController().setVideoLifecycleCallbacks(new VideoController.VideoLifecycleCallbacks() {
                            @Override public void onVideoPlay() {
                                if (request == generation) android.util.Log.i("TarotNativeAd", "Video playing unit=" + id);
                            }
                        });
                    }
                    nativeView = createNativeView(ad);
                    complete(request);
                } catch (Exception error) {
                    fail(request, "Could not render the loading native ad: " + error.getMessage());
                }
            })
            .withNativeAdOptions(new NativeAdOptions.Builder()
                .setAdChoicesPlacement(NativeAdOptions.ADCHOICES_TOP_RIGHT)
                .setVideoOptions(new VideoOptions.Builder().setStartMuted(true).build())
                .build())
            .withAdListener(new AdListener() {
                @Override public void onAdFailedToLoad(LoadAdError error) {
                    fail(request, "AdMob native miss (" + error.getCode() + "): " + error.getMessage());
                }
            }).build();
        loader.loadAd(new AdRequest.Builder().build());
    }

    private void loadMrec(String id, int request) {
        maxView = new MaxAdView(id, MaxAdFormat.MREC, AppLovinSdk.getInstance(getContext()), getActivity());
        final String placement = revenuePlacement;
        maxView.setPlacement(placement);
        maxView.setRevenueListener(ad -> TarotAdRevenue.logMax(getContext(), ad, placement));
        maxView.setExtraParameter("allow_pause_auto_refresh_immediately", "true");
        attachHidden(maxView);
        maxView.setListener(new MaxAdViewAdListener() {
            @Override public void onAdLoaded(MaxAd ad) {
                if (request != generation) return;
                maxView.stopAutoRefresh();
                complete(request);
            }
            @Override public void onAdLoadFailed(String unit, MaxError error) {
                fail(request, "MAX MREC miss (" + error.getCode() + "): " + error.getMessage());
            }
            @Override public void onAdDisplayFailed(MaxAd ad, MaxError error) {}
            @Override public void onAdDisplayed(MaxAd ad) {}
            @Override public void onAdHidden(MaxAd ad) {}
            @Override public void onAdClicked(MaxAd ad) {}
            @Override public void onAdExpanded(MaxAd ad) {}
            @Override public void onAdCollapsed(MaxAd ad) {}
        });
        maxView.loadAd();
        maxView.stopAutoRefresh();
    }

    private void complete(int request) {
        if (request != generation || pending == null) return;
        handler.removeCallbacks(timeout);
        timeout = null;
        loaded = true;
        PluginCall call = pending;
        pending = null;
        JSObject info = new JSObject().put("format", nativeAd != null ? "native" : "mrec");
        if (nativeAd != null) {
            info.put("hasMediaContent", nativeAd.getMediaContent() != null);
            info.put("hasVideoContent", nativeAd.getMediaContent() != null && nativeAd.getMediaContent().hasVideoContent());
            if (nativeAd.getResponseInfo() != null) {
                info.put("adapter", nativeAd.getResponseInfo().getMediationAdapterClassName());
            }
        }
        android.util.Log.i("TarotNativeAd", "Loaded unit=" + activeAdUnitId + " " + info);
        call.resolve(info);
    }

    private void fail(int request, String message) {
        if (request != generation || pending == null) return;
        PluginCall call = pending;
        pending = null;
        android.util.Log.w("TarotNativeAd", "Miss unit=" + activeAdUnitId + ": " + message);
        clear();
        call.reject(message);
    }

    private TextView text(String value, float size) {
        TextView view = new TextView(getActivity());
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(framedNative ? Color.rgb(240, 234, 255) : Color.rgb(32, 24, 40));
        view.setMaxLines(1);
        view.setEllipsize(TextUtils.TruncateAt.END);
        return view;
    }

    private NativeAdView createNativeView(NativeAd ad) {
        if (!fullscreenTemplate.isEmpty()) return FullscreenNativeAdLayout.create(getActivity(), ad, fullscreenTemplate.equals("video"));
        NativeAdView view = new NativeAdView(getActivity());
        if (framedNative) {
            GradientDrawable background = new GradientDrawable();
            background.setColor(Color.rgb(36, 29, 63));
            background.setCornerRadius(dp(14));
            view.setBackground(background);
            // Do not clip descendants: the SDK's AdChoices overlay and media
            // controls must remain intact, including at the rounded corners.
        } else {
            view.setBackgroundColor(Color.WHITE);
        }
        LinearLayout layout = new LinearLayout(getActivity());
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(dp(8), dp(4), dp(8), dp(4));
        view.addView(layout, new FrameLayout.LayoutParams(-1, -1));

        TextView attribution = text("Ad", 10);
        if (framedNative) attribution.setTextColor(Color.rgb(207, 186, 245));
        layout.addView(attribution, new LinearLayout.LayoutParams(dp(44), dp(18)));

        // Keep video media at least 120 × 120 dp while placing copy beside it.
        // Loading/introduction retain their existing full-width media template.
        LinearLayout compactRow = new LinearLayout(getActivity());
        if (compactNative) {
            compactRow.setGravity(Gravity.CENTER_VERTICAL);
            layout.addView(compactRow, new LinearLayout.LayoutParams(-1, dp(124)));
        }

        MediaView media = new MediaView(getActivity());
        if (framedNative) media.setBackgroundColor(Color.rgb(25, 19, 42));
        media.setImageScaleType(ImageView.ScaleType.CENTER_INSIDE);
        if (compactNative) compactRow.addView(media, new LinearLayout.LayoutParams(dp(124), dp(124)));
        else layout.addView(media, new LinearLayout.LayoutParams(-1, dp(124)));
        view.setMediaView(media);
        if (ad.getMediaContent() != null) media.setMediaContent(ad.getMediaContent());

        LinearLayout summary = new LinearLayout(getActivity());
        summary.setGravity(Gravity.CENTER_VERTICAL);
        if (compactNative) {
            summary.setOrientation(LinearLayout.VERTICAL);
            summary.setGravity(Gravity.CENTER_VERTICAL | Gravity.LEFT);
            summary.setPadding(dp(8), 0, 0, 0);
            compactRow.addView(summary, new LinearLayout.LayoutParams(0, -1, 1));
        } else layout.addView(summary, new LinearLayout.LayoutParams(-1, dp(56)));
        ImageView icon = new ImageView(getActivity());
        icon.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        if (ad.getIcon() != null) icon.setImageDrawable(ad.getIcon().getDrawable());
        else icon.setVisibility(View.GONE);
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(40), dp(40));
        iconParams.setMarginEnd(dp(8));
        summary.addView(icon, iconParams);
        view.setIconView(icon);

        LinearLayout copy = new LinearLayout(getActivity());
        copy.setOrientation(LinearLayout.VERTICAL);
        summary.addView(copy, compactNative
            ? new LinearLayout.LayoutParams(-1, -2)
            : new LinearLayout.LayoutParams(0, -2, 1));
        TextView headline = text(ad.getHeadline(), 14);
        if (compactNative) headline.setMaxLines(2);
        copy.addView(headline);
        view.setHeadlineView(headline);
        TextView body = text(ad.getBody(), 11);
        if (ad.getBody() == null) body.setVisibility(View.GONE);
        copy.addView(body);
        view.setBodyView(body);
        TextView advertiser = text(ad.getAdvertiser(), 10);
        if (ad.getAdvertiser() == null) advertiser.setVisibility(View.GONE);
        copy.addView(advertiser);
        view.setAdvertiserView(advertiser);

        Button cta = new Button(getActivity());
        cta.setText(ad.getCallToAction());
        cta.setAllCaps(false);
        cta.setTextSize(14);
        if (framedNative) {
            cta.setTextColor(compactNative ? Color.rgb(40, 29, 22) : Color.WHITE);
            cta.setBackgroundTintList(ColorStateList.valueOf(compactNative ? Color.rgb(218, 187, 109) : Color.rgb(115, 70, 205)));
        }
        if (ad.getCallToAction() == null) cta.setVisibility(View.INVISIBLE);
        layout.addView(cta, new LinearLayout.LayoutParams(-1, dp(44)));
        view.setCallToActionView(cta);
        // No custom click listeners: Google/Meta SDKs register the actual views.
        view.setNativeAd(ad);
        return view;
    }

    @PluginMethod
    public void show(PluginCall call) {
        onUi(call, () -> {
            if (!loaded) {
                call.reject("No loading ad is ready.");
                return;
            }
            if (container == null) {
                View child = nativeView != null ? nativeView : maxView;
                attachHidden(child);
            }
            applyBounds(call);
            if (pendingShow != null) {
                call.reject("Loading ad is already being shown.");
                return;
            }
            pendingShow = call;
            final int request = generation;
            final FrameLayout shownContainer = container;
            // Resolve show only after the view has participated in a visible
            // draw traversal. JS starts its display hold after this resolves.
            showListener = () -> {
                if (request != generation || !resumed || !shownContainer.isShown() ||
                        shownContainer.getWidth() == 0 || shownContainer.getHeight() == 0) return true;
                if (!fullscreenTemplate.isEmpty() && !FullscreenNativeAdLayout.fits(nativeView, nativeAd)) {
                    removeShowListener();
                    wantsVisible = false;
                    shownContainer.setVisibility(View.GONE);
                    PluginCall failed = pendingShow;
                    pendingShow = null;
                    if (failed != null) failed.reject("Fullscreen native assets do not fit the visible area.", "AD_BOUNDS_UNAVAILABLE");
                    return true;
                }
                removeShowListener();
                afterDraw = () -> {
                    afterDraw = null;
                    if (request != generation || pendingShow != call || !resumed || !shownContainer.isShown()) return;
                    pendingShow = null;
                    call.resolve();
                };
                shownContainer.postOnAnimation(afterDraw);
                return true;
            };
            shownContainer.getViewTreeObserver().addOnPreDrawListener(showListener);
            wantsVisible = true;
            container.setVisibility(resumed ? View.VISIBLE : View.GONE);
            container.invalidate();
        });
    }

    private void removeShowListener() {
        if (showListener != null && container != null && container.getViewTreeObserver().isAlive()) {
            container.getViewTreeObserver().removeOnPreDrawListener(showListener);
        }
        showListener = null;
    }

    private void attachHidden(View child) {
        container = new FrameLayout(getActivity());
        container.setTag("tarot-loading-ad");
        container.setVisibility(View.GONE);
        int slotHeight = fullscreenTemplate.isEmpty() ? dp(compactNative ? 200 : 250) : ViewGroup.LayoutParams.MATCH_PARENT;
        int slotWidth = fullscreenTemplate.isEmpty() ? dp(300) : ViewGroup.LayoutParams.MATCH_PARENT;
        container.addView(child, new FrameLayout.LayoutParams(slotWidth, slotHeight));
        ViewGroup content = getActivity().findViewById(android.R.id.content);
        content.addView(container, new FrameLayout.LayoutParams(slotWidth, slotHeight));
    }

    private void applyBounds(PluginCall call) {
        if (container == null) return;
        View web = getBridge().getWebView();
        ViewGroup content = getActivity().findViewById(android.R.id.content);
        double viewportWidth = call.getDouble("viewportWidth", 0.0);
        double x = call.getDouble("x", -1.0);
        double y = call.getDouble("y", -1.0);
        if (viewportWidth <= 0 || !Double.isFinite(viewportWidth) || !Double.isFinite(x) || !Double.isFinite(y)) {
            throw new IllegalArgumentException("Invalid loading ad bounds.");
        }
        double scale = (web.getWidth() - web.getPaddingLeft() - web.getPaddingRight()) / viewportWidth;
        double width = call.getDouble("width", 0.0) * scale;
        double height = call.getDouble("height", 0.0) * scale;
        boolean fullscreen = !fullscreenTemplate.isEmpty();
        int slotWidth = fullscreen ? (int) Math.round(width) : dp(300);
        int slotHeight = fullscreen ? (int) Math.round(height) : dp(compactNative ? 200 : 250);
        int left = (int) Math.round(x * scale + (width - slotWidth) / 2);
        int top = (int) Math.round(y * scale);
        if (!Double.isFinite(width) || !Double.isFinite(height) || width + 1 < slotWidth || height + 1 < slotHeight ||
                (fullscreen && (slotWidth < dp(256) || slotHeight < dp(320))) ||
                left < 0 || top < 0 || left + slotWidth > web.getWidth() ||
                top + slotHeight > web.getHeight() - web.getPaddingTop() - web.getPaddingBottom()) {
            throw new IllegalArgumentException("Loading ad does not fit the visible slot: css=" +
                call.getData() + " scale=" + scale + " pixels=" + width + "x" + height +
                " slot=" + slotWidth + "x" + slotHeight + " at=" + left + "," + top +
                " web=" + web.getWidth() + "x" + web.getHeight() + " padding=" +
                web.getPaddingLeft() + "," + web.getPaddingTop() + "," +
                web.getPaddingRight() + "," + web.getPaddingBottom());
        }
        int[] webLocation = new int[2], contentLocation = new int[2];
        web.getLocationInWindow(webLocation);
        content.getLocationInWindow(contentLocation);
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(slotWidth, slotHeight);
        params.leftMargin = webLocation[0] - contentLocation[0] + web.getPaddingLeft() + left;
        params.topMargin = webLocation[1] - contentLocation[1] + web.getPaddingTop() + top;
        params.gravity = Gravity.TOP | Gravity.LEFT;
        container.setLayoutParams(params);
    }

    @PluginMethod
    public void updateBounds(PluginCall call) {
        onUi(call, () -> {
            try {
                applyBounds(call);
                call.resolve();
            } catch (IllegalArgumentException error) {
                // WebView/IME resize events can arrive one frame apart. Hide
                // the retained ad until JS sends bounds that fit the new view.
                wantsVisible = false;
                if (container != null) container.setVisibility(View.GONE);
                call.reject(error.getMessage(), "AD_BOUNDS_UNAVAILABLE");
            }
        });
    }

    @PluginMethod
    public void setVisible(PluginCall call) {
        onUi(call, () -> {
            wantsVisible = Boolean.TRUE.equals(call.getBoolean("visible", false));
            if (container != null) container.setVisibility(wantsVisible && resumed ? View.VISIBLE : View.GONE);
            call.resolve();
        });
    }

    @PluginMethod
    public void destroy(PluginCall call) {
        onUi(call, () -> {
            clear();
            call.resolve();
        });
    }

    private void clear() {
        generation++;
        loaded = false;
        wantsVisible = false;
        removeShowListener();
        if (afterDraw != null && container != null) container.removeCallbacks(afterDraw);
        afterDraw = null;
        if (timeout != null) handler.removeCallbacks(timeout);
        timeout = null;
        if (container != null && container.getParent() instanceof ViewGroup) {
            ((ViewGroup) container.getParent()).removeView(container);
        }
        container = null;
        if (nativeView != null) nativeView.destroy();
        nativeView = null;
        if (nativeAd != null) nativeAd.destroy();
        nativeAd = null;
        if (maxView != null) {
            maxView.setListener(null);
            maxView.stopAutoRefresh();
            maxView.destroy();
        }
        maxView = null;
        if (pending != null) {
            PluginCall cancelled = pending;
            pending = null;
            cancelled.reject("Loading ad request cancelled.");
        }
        if (pendingShow != null) {
            PluginCall cancelled = pendingShow;
            pendingShow = null;
            cancelled.reject("Loading ad display cancelled.");
        }
    }

    @Override protected void handleOnPause() {
        resumed = false;
        if (container != null) container.setVisibility(View.GONE);
    }

    @Override protected void handleOnResume() {
        resumed = true;
        if (container != null && wantsVisible) container.setVisibility(View.VISIBLE);
    }

    @Override protected void handleOnDestroy() {
        clear();
    }
}
