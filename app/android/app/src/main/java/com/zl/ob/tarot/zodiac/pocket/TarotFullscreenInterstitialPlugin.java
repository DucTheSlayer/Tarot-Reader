package com.zl.ob.tarot.zodiac.pocket;

import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Reusable interstitial slot, independent from the once-only startup slot. */
@CapacitorPlugin(name = "TarotFullscreenInterstitial")
public class TarotFullscreenInterstitialPlugin extends TarotStartupInterstitialPlugin {
    @PluginMethod
    public void reset(PluginCall call) { resetForNextPlacement(call); }
}
