package com.eqmaster.pro;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.audiofx.AudioEffect;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.List;

/**
 * Capacitor bridge exposing Android system-wide background audio EQ control,
 * session re-attachment, battery settings, and live Visualizer beat telemetry
 * to the EQ Master PRO web UI.
 */
@CapacitorPlugin(
        name = "SystemEq",
        permissions = {
                @Permission(
                        alias = "notifications",
                        strings = {Manifest.permission.POST_NOTIFICATIONS}
                ),
                @Permission(
                        alias = "audio",
                        strings = {Manifest.permission.RECORD_AUDIO}
                )
        }
)
public class SystemEqPlugin extends Plugin {
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void isSupported(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("supported", true);
        ret.put("apiLevel", Build.VERSION.SDK_INT);
        ret.put("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
        ret.put("hasDynamicsProcessing", Build.VERSION.SDK_INT >= 28);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(buildStatusObject());
    }

    @PluginMethod
    public void getAudioLevels(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("active", SystemEqService.isVisualizerActive());
        ret.put("rms", SystemEqService.getLiveRms());
        ret.put("sub", SystemEqService.getLiveSub());
        ret.put("mid", SystemEqService.getLiveMid());
        ret.put("high", SystemEqService.getLiveHigh());
        ret.put("beat", SystemEqService.getLiveBeat());
        JSArray spec = new JSArray();
        for (float v : SystemEqService.getLiveSpectrum10()) {
            double safeVal = (!Float.isNaN(v) && !Float.isInfinite(v)) ? (double) v : 0.0;
            try {
                spec.put(safeVal);
            } catch (Exception ignored) {
                spec.put(0);
            }
        }
        ret.put("spectrum10", spec);
        call.resolve(ret);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
            return;
        }
        maybeRequestAudioForVisualizer(call);
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        maybeRequestAudioForVisualizer(call);
    }

    private void maybeRequestAudioForVisualizer(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 23 && getPermissionState("audio") != PermissionState.GRANTED) {
            requestPermissionForAlias("audio", call, "audioPermsCallback");
            return;
        }
        startServiceInternal(call);
    }

    @PermissionCallback
    private void audioPermsCallback(PluginCall call) {
        // Even if RECORD_AUDIO (for beat lights) is declined, start SystemEqService cleanly
        startServiceInternal(call);
    }

    private void startServiceInternal(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(ctx, SystemEqService.class);
            intent.setAction(SystemEqService.ACTION_START);
            if (Build.VERSION.SDK_INT >= 26) {
                ctx.startForegroundService(intent);
            } else {
                ctx.startService(intent);
            }

            // Report real post-startup status honestly after Android starts onStartCommand
            mainHandler.postDelayed(() -> {
                JSObject ret = buildStatusObject();
                boolean started = SystemEqService.isRunning();
                ret.put("ok", started);
                if (!started && ret.getString("lastError", "").isEmpty()) {
                    ret.put("error", "บริการเบื้องหลังยังเริ่มไม่สำเร็จ กรุณาปิดประหยัดแบตเตอรี่ของแอปแล้วลองใหม่");
                }
                call.resolve(ret);
            }, 220);
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("running", false);
            ret.put("hasControl", false);
            ret.put("error", t.getMessage() != null ? t.getMessage() : "Cannot start SystemEqService");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void reattach(PluginCall call) {
        try {
            Context ctx = getContext();
            if (!SystemEqService.isRunning()) {
                startServiceInternal(call);
                return;
            }
            SystemEqService.reattachGlobalMix(ctx);
            JSObject ret = buildStatusObject();
            ret.put("ok", SystemEqService.isRunning());
            call.resolve(ret);
        } catch (Throwable t) {
            JSObject ret = buildStatusObject();
            ret.put("ok", false);
            ret.put("error", t.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(ctx, SystemEqService.class);
            intent.setAction(SystemEqService.ACTION_STOP);
            ctx.startService(intent);
            ctx.stopService(new Intent(ctx, SystemEqService.class));
        } catch (Throwable ignored) {}
        JSObject ret = buildStatusObject();
        ret.put("running", false);
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void applySettings(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", true);
        float[] bands = readFloatArray(call.getArray("bands10Db"), 10, 0f);
        float preGainDb = call.getDouble("preGainDb", 0.0).floatValue();
        int bassStrength = call.getInt("bassStrength", 0);
        int virtualizerStrength = call.getInt("virtualizerStrength", 0);
        int loudnessMb = call.getInt("loudnessMb", 0);
        boolean limiterEnabled = call.getBoolean("limiterEnabled", true);
        float limiterThresholdDb = call.getDouble("limiterThresholdDb", -1.0).floatValue();
        float limiterReleaseMs = call.getDouble("limiterReleaseMs", 60.0).floatValue();
        boolean mbcEnabled = call.getBoolean("mbcEnabled", false);
        float mbcLowMidHz = call.getDouble("mbcLowMidHz", 200.0).floatValue();
        float mbcMidHighHz = call.getDouble("mbcMidHighHz", 3000.0).floatValue();
        float[] mbcThresh = readFloatArray(call.getArray("mbcThresh"), 3, -22f);
        float[] mbcRatio = readFloatArray(call.getArray("mbcRatio"), 3, 2.0f);
        float[] mbcGain = readFloatArray(call.getArray("mbcGain"), 3, 0f);
        float[] mbcAttack = readFloatArray(call.getArray("mbcAttack"), 3, 20f);
        float[] mbcRelease = readFloatArray(call.getArray("mbcRelease"), 3, 150f);
        boolean gateEnabled = call.getBoolean("gateEnabled", false);
        float gateThreshDb = call.getDouble("gateThreshDb", -60.0).floatValue();
        float gateRatio = call.getDouble("gateRatio", 3.0).floatValue();
        float frameDurationMs = call.getDouble("frameDurationMs", 20.0).floatValue();

        SystemEqService.updateParameters(
                getContext(),
                enabled,
                bands,
                preGainDb,
                bassStrength,
                virtualizerStrength,
                loudnessMb,
                limiterEnabled,
                limiterThresholdDb,
                limiterReleaseMs,
                mbcEnabled,
                mbcLowMidHz,
                mbcMidHighHz,
                mbcThresh,
                mbcRatio,
                mbcGain,
                mbcAttack,
                mbcRelease,
                gateEnabled,
                gateThreshDb,
                gateRatio,
                frameDurationMs
        );

        call.resolve(buildStatusObject());
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", ctx.getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", t.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable t) {
            // Fallback to app details settings
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openSystemEqPanel(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL);
            intent.putExtra(AudioEffect.EXTRA_PACKAGE_NAME, ctx.getPackageName());
            intent.putExtra(AudioEffect.EXTRA_AUDIO_SESSION, 0);
            intent.putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable t) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "ไม่พบแผงปรับเสียงระบบในเครื่องนี้");
            call.resolve(ret);
        }
    }

    private float[] readFloatArray(JSArray arr, int length, float fallback) {
        float[] out = new float[length];
        for (int i = 0; i < length; i++) out[i] = fallback;
        if (arr != null) {
            for (int i = 0; i < Math.min(length, arr.length()); i++) {
                try {
                    out[i] = (float) arr.getDouble(i);
                } catch (Throwable ignored) {
                    out[i] = fallback;
                }
            }
        }
        return out;
    }

    private JSObject buildStatusObject() {
        JSObject ret = new JSObject();
        ret.put("running", SystemEqService.isRunning());
        ret.put("enabled", SystemEqService.isDspEnabled());
        ret.put("mode", SystemEqService.getActiveMode());
        ret.put("activeSessions", SystemEqService.getActiveSessionCount());
        ret.put("hasControl", SystemEqService.hasAudioControl());
        ret.put("controlLostCount", SystemEqService.getControlLostCount());
        ret.put("visualizerActive", SystemEqService.isVisualizerActive());
        ret.put("lastError", SystemEqService.getLastError());
        JSArray pkgs = new JSArray();
        List<String> list = SystemEqService.getActivePackages();
        for (String p : list) {
            pkgs.put(p);
        }
        ret.put("sessionPackages", pkgs);
        return ret;
    }
}
