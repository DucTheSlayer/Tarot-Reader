package com.zl.ob.tarot.zodiac.pocket;

import android.content.Context;
import android.util.Log;

import com.applovin.mediation.MaxAd;

import alf.firebase.ALFFirebasePlugin;

/**
 * Revenue for MAX ads shown through Tarot's own bridges (loading/reading MREC,
 * startup and fullscreen interstitials). MAX impressions never reach Firebase
 * by themselves, so - exactly like the SDK's ALFAppLovinMAXPlugin - each paid
 * impression logs a Firebase `ad_impression` with USD revenue and its placement.
 * AdMob impressions are logged to Firebase by the Google Mobile Ads SDK itself.
 * Tarot only requests MAX with production IDs (test ads use AdMob test units),
 * so these impressions are never test inventory.
 */
final class TarotAdRevenue {
    private TarotAdRevenue() {}

    static void logMax(Context context, MaxAd ad, String placement) {
        if (context == null || ad == null) return;
        try {
            ALFFirebasePlugin.logAdImpression(
                context,
                "appLovin",
                ad.getNetworkName(),
                ad.getFormat().getLabel(),
                ad.getAdUnitId(),
                ad.getRevenue(),
                "USD",
                placement
            );
            Log.i("TarotAdRevenue", "ad_impression " + placement + " " + ad.getFormat().getLabel()
                + " " + ad.getNetworkName() + " revenue=" + ad.getRevenue());
        } catch (Exception error) {
            Log.w("TarotAdRevenue", "Could not log MAX revenue for " + placement, error);
        }
    }
}
