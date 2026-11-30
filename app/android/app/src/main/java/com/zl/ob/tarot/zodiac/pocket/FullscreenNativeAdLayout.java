package com.zl.ob.tarot.zodiac.pocket;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Rect;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.google.android.gms.ads.nativead.MediaView;
import com.google.android.gms.ads.nativead.NativeAd;
import com.google.android.gms.ads.nativead.NativeAdView;

/** Two reusable asset layouts. All creative assets/clicks stay inside NativeAdView. */
final class FullscreenNativeAdLayout {
    private static int dp(Context context, int value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }

    private static TextView text(Context context, String value, int size, int color) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setIncludeFontPadding(false);
        return view;
    }

    static NativeAdView create(Context context, NativeAd ad, boolean videoLayout) {
        NativeAdView view = new NativeAdView(context);
        view.setBackgroundColor(videoLayout ? Color.rgb(17, 16, 24) : Color.rgb(255, 253, 248));
        int foreground = videoLayout ? Color.rgb(248, 244, 252) : Color.rgb(37, 29, 47);
        int secondary = videoLayout ? Color.rgb(200, 190, 212) : Color.rgb(94, 82, 105);
        LinearLayout layout = new LinearLayout(context);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(dp(context, 12), dp(context, 8), dp(context, 12), dp(context, 12));
        view.addView(layout, new FrameLayout.LayoutParams(-1, -1));

        // Leave the top-right corner clear for the SDK's AdChoices overlay.
        TextView attribution = text(context, "Ad", 12, secondary);
        layout.addView(attribution, new LinearLayout.LayoutParams(dp(context, 48), dp(context, 24)));

        LinearLayout summary = new LinearLayout(context);
        summary.setGravity(Gravity.CENTER_VERTICAL);
        summary.setPadding(0, dp(context, 10), 0, dp(context, 10));
        ImageView icon = new ImageView(context);
        icon.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        if (ad.getIcon() != null) icon.setImageDrawable(ad.getIcon().getDrawable());
        else icon.setVisibility(View.GONE);
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(context, 44), dp(context, 44));
        iconParams.setMarginEnd(dp(context, 12));
        summary.addView(icon, iconParams);
        view.setIconView(icon);
        LinearLayout copy = new LinearLayout(context);
        copy.setOrientation(LinearLayout.VERTICAL);
        summary.addView(copy, new LinearLayout.LayoutParams(0, -2, 1));
        TextView title = text(context, ad.getHeadline(), 19, foreground);
        copy.addView(title, new LinearLayout.LayoutParams(-1, -2));
        view.setHeadlineView(title);
        TextView advertiser = text(context, ad.getAdvertiser(), 12, secondary);
        if (ad.getAdvertiser() == null) advertiser.setVisibility(View.GONE);
        copy.addView(advertiser, new LinearLayout.LayoutParams(-1, -2));
        view.setAdvertiserView(advertiser);

        MediaView media = new MediaView(context);
        media.setImageScaleType(ImageView.ScaleType.FIT_CENTER);
        media.setMinimumHeight(dp(context, 120));
        media.setMinimumWidth(dp(context, 120));
        media.setBackgroundColor(videoLayout ? Color.BLACK : Color.rgb(245, 240, 232));
        if (ad.getMediaContent() != null) media.setMediaContent(ad.getMediaContent());
        else media.setVisibility(View.GONE);
        view.setMediaView(media);
        LinearLayout.LayoutParams mediaParams = new LinearLayout.LayoutParams(-1, 0, 1);
        mediaParams.topMargin = dp(context, 8);
        mediaParams.bottomMargin = dp(context, 8);
        if (!videoLayout) layout.addView(summary, new LinearLayout.LayoutParams(-1, -2));
        layout.addView(media, mediaParams);
        if (videoLayout) layout.addView(summary, new LinearLayout.LayoutParams(-1, -2));

        TextView body = text(context, ad.getBody(), 14, secondary);
        if (ad.getBody() == null) body.setVisibility(View.GONE);
        LinearLayout.LayoutParams bodyParams = new LinearLayout.LayoutParams(-1, -2);
        bodyParams.bottomMargin = dp(context, 12);
        layout.addView(body, bodyParams);
        view.setBodyView(body);

        Button cta = new Button(context);
        cta.setText(ad.getCallToAction());
        cta.setAllCaps(false);
        cta.setTextSize(16);
        cta.setTextColor(Color.WHITE);
        cta.setBackgroundTintList(ColorStateList.valueOf(Color.rgb(113, 70, 181)));
        cta.setMinHeight(dp(context, 48));
        if (ad.getCallToAction() == null) cta.setVisibility(View.GONE);
        layout.addView(cta, new LinearLayout.LayoutParams(-1, -2));
        view.setCallToActionView(cta);
        // No click handlers or clickable background; the SDK owns interaction.
        view.setNativeAd(ad);
        return view;
    }

    static boolean fits(NativeAdView view, NativeAd ad) {
        if (view == null || ad == null) return false;
        View[] assets = { view.getHeadlineView(), view.getIconView(), view.getBodyView(), view.getCallToActionView() };
        for (View asset : assets) {
            if (asset == null || asset.getVisibility() != View.VISIBLE) continue;
            Rect bounds = new Rect();
            asset.getDrawingRect(bounds);
            view.offsetDescendantRectToMyCoords(asset, bounds);
            if (bounds.left < 0 || bounds.top < 0 || bounds.right > view.getWidth() || bounds.bottom > view.getHeight()) return false;
        }
        MediaView media = view.getMediaView();
        return ad.getMediaContent() == null || (media != null && media.getWidth() >= dp(view.getContext(), 120) && media.getHeight() >= dp(view.getContext(), 120));
    }
}
