package com.eqmaster.pro;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.audiofx.AudioEffect;
import android.media.audiofx.BassBoost;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.Equalizer;
import android.media.audiofx.LoudnessEnhancer;
import android.media.audiofx.Virtualizer;
import android.media.audiofx.Visualizer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Foreground Android service that applies EQ Master PRO DSP settings
 * across YouTube Music, YouTube Premium, Spotify, and other background audio apps.
 *
 * Key guarantees:
 * 1. Persists full DSP snapshot to SharedPreferences so service restarts never reset EQ flat.
 * 2. Listens for AudioEffect control/enable status changes; automatically falls back to
 *    legacy Equalizer or re-attaches session 0 when OEM stock EQ steals control.
 * 3. Supports live reattachGlobalMix() on app resume (returning from YouTube Music/Spotify).
 * 4. Optional Visualizer(0) FFT/waveform capture (when RECORD_AUDIO is granted) drives
 *    real-time beat-reactive EQ lighting and RTA meters during background playback.
 */
public class SystemEqService extends Service {
    private static final String TAG = "EqMasterSystemEq";
    private static final String PREFS_NAME = "eq_master_pro_system_eq";
    private static final String KEY_STATE_JSON = "dsp_state_v2";

    public static final String CHANNEL_ID = "eq_master_system_eq_channel";
    public static final int NOTIFICATION_ID = 7042;
    public static final String ACTION_START = "com.eqmaster.pro.ACTION_START_EQ";
    public static final String ACTION_STOP = "com.eqmaster.pro.ACTION_STOP_EQ";
    public static final String ACTION_REATTACH = "com.eqmaster.pro.ACTION_REATTACH_EQ";

    private static final float[] EQ_CENTER_HZ = {
            31f, 63f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f
    };
    private static final float[] EQ_CUTOFF_HZ = {
            45f, 90f, 180f, 355f, 710f, 1400f, 2800f, 5600f, 11200f, 20000f
    };

    // Shared runtime snapshot read by SystemEqPlugin
    private static volatile boolean running = false;
    private static volatile boolean dspEnabled = true;
    private static volatile float[] bands10Db = new float[10];
    private static volatile float preGainDb = 0f;
    private static volatile int bassStrength = 0;         // 0..1000
    private static volatile int virtualizerStrength = 0;  // 0..1000
    private static volatile int loudnessMb = 0;           // 0..1200
    private static volatile boolean limiterEnabled = true;
    private static volatile float limiterThresholdDb = -1.0f;
    private static volatile float limiterReleaseMs = 60.0f;
    private static volatile boolean mbcEnabled = false;
    private static volatile float mbcLowMidHz = 200f;
    private static volatile float mbcMidHighHz = 3000f;
    private static volatile float[] mbcThresh = {-24f, -22f, -24f};
    private static volatile float[] mbcRatio = {2.0f, 1.8f, 2.0f};
    private static volatile float[] mbcGain = {2.0f, 1.0f, 1.5f};
    private static volatile float[] mbcAttack = {30f, 20f, 10f};
    private static volatile float[] mbcRelease = {200f, 150f, 120f};
    private static volatile boolean gateEnabled = false;
    private static volatile float gateThreshDb = -60f;
    private static volatile float gateRatio = 3.0f;
    private static volatile float frameDurationMs = 20.0f;

    private static volatile String activeMode = "IDLE";
    private static volatile String lastError = "";
    private static volatile boolean hasControl = true;
    private static volatile int controlLostCount = 0;

    // Real-time Visualizer telemetry (0..1)
    private static volatile boolean visualizerActive = false;
    private static volatile float liveRms = 0f;
    private static volatile float liveSub = 0f;
    private static volatile float liveMid = 0f;
    private static volatile float liveHigh = 0f;
    private static volatile float liveBeat = 0f;
    private static volatile float prevSub = 0f;
    private static volatile float[] liveSpectrum10 = new float[10];

    private static final Object LOCK = new Object();
    private static final Map<Integer, SessionEffects> sessionMap = new HashMap<>();
    private static final Map<Integer, String> sessionPackages = new HashMap<>();
    private static volatile SystemEqService instance = null;

    private BroadcastReceiver sessionReceiver;
    private boolean receiverRegistered = false;
    private Visualizer visualizer = null;

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static Runnable pendingPersistRunnable = null;

    private static final class SessionEffects {
        final int sessionId;
        DynamicsProcessing dp;
        Equalizer eq;
        BassBoost bass;
        Virtualizer virt;
        LoudnessEnhancer loud;
        boolean dpControlLost = false;
        boolean eqControlLost = false;

        // Per-session dirty tracking to avoid resetting DSP stages during smooth fader drags
        boolean appliedInit = false;
        boolean lastOn = false;
        boolean lastMuted = false;
        float lastPreGainDb = Float.NaN;
        float[] lastBands = new float[10];
        int lastBass = -1;
        int lastVirt = -1;
        int lastLoud = -1;
        int lastMbcHash = 0;
        int lastLimHash = 0;

        SessionEffects(int sessionId) {
            this.sessionId = sessionId;
        }

        void release() {
            try {
                if (dp != null) {
                    dp.setEnabled(false);
                    dp.release();
                }
            } catch (Throwable ignored) {}
            try {
                if (eq != null) {
                    eq.setEnabled(false);
                    eq.release();
                }
            } catch (Throwable ignored) {}
            try {
                if (bass != null) {
                    bass.setEnabled(false);
                    bass.release();
                }
            } catch (Throwable ignored) {}
            try {
                if (virt != null) {
                    virt.setEnabled(false);
                    virt.release();
                }
            } catch (Throwable ignored) {}
            try {
                if (loud != null) {
                    loud.setEnabled(false);
                    loud.release();
                }
            } catch (Throwable ignored) {}
            dp = null;
            eq = null;
            bass = null;
            virt = null;
            loud = null;
        }
    }

    public static boolean isRunning() {
        return running;
    }

    public static boolean isDspEnabled() {
        return dspEnabled;
    }

    public static String getActiveMode() {
        return activeMode;
    }

    public static String getLastError() {
        return lastError;
    }

    public static boolean hasAudioControl() {
        return hasControl;
    }

    public static int getControlLostCount() {
        return controlLostCount;
    }

    public static boolean isVisualizerActive() {
        return visualizerActive;
    }

    public static float getLiveRms() {
        return liveRms;
    }

    public static float getLiveSub() {
        return liveSub;
    }

    public static float getLiveMid() {
        return liveMid;
    }

    public static float getLiveHigh() {
        return liveHigh;
    }

    public static float getLiveBeat() {
        return liveBeat;
    }

    public static float[] getLiveSpectrum10() {
        float[] copy = new float[10];
        float[] src = liveSpectrum10;
        System.arraycopy(src, 0, copy, 0, Math.min(10, src.length));
        return copy;
    }

    public static int getActiveSessionCount() {
        synchronized (LOCK) {
            return sessionMap.size();
        }
    }

    public static List<String> getActivePackages() {
        synchronized (LOCK) {
            Set<String> pkgs = new HashSet<>(sessionPackages.values());
            List<String> list = new ArrayList<>(pkgs);
            Collections.sort(list);
            return list;
        }
    }

    public static void updateParameters(
            Context ctx,
            boolean enabled,
            float[] newBands10,
            float newPreGainDb,
            int newBassStrength,
            int newVirtualizerStrength,
            int newLoudnessMb,
            boolean newLimiterEnabled,
            float newLimiterThresholdDb,
            float newLimiterReleaseMs,
            boolean newMbcEnabled,
            float newLowMidHz,
            float newMidHighHz,
            float[] newMbcThresh,
            float[] newMbcRatio,
            float[] newMbcGain,
            float[] newMbcAttack,
            float[] newMbcRelease,
            boolean newGateEnabled,
            float newGateThreshDb,
            float newGateRatio,
            float newFrameDurationMs
    ) {
        boolean enabledChanged = (dspEnabled != enabled);
        dspEnabled = enabled;
        if (newBands10 != null && newBands10.length == 10) {
            float[] copy = new float[10];
            for (int i = 0; i < 10; i++) {
                copy[i] = clampFloat(newBands10[i], -15f, 15f);
            }
            bands10Db = copy;
        }
        preGainDb = clampFloat(newPreGainDb, -96f, 20f);
        bassStrength = clampInt(newBassStrength, 0, 1000);
        virtualizerStrength = clampInt(newVirtualizerStrength, 0, 1000);
        loudnessMb = clampInt(newLoudnessMb, 0, 1900);
        limiterEnabled = newLimiterEnabled;
        limiterThresholdDb = clampFloat(newLimiterThresholdDb, -18f, 0f);
        limiterReleaseMs = clampFloat(newLimiterReleaseMs, 10f, 500f);
        mbcEnabled = newMbcEnabled;
        mbcLowMidHz = clampFloat(newLowMidHz, 80f, 800f);
        mbcMidHighHz = clampFloat(newMidHighHz, 1200f, 8000f);
        if (newMbcThresh != null && newMbcThresh.length == 3) {
            mbcThresh = new float[]{
                    clampFloat(newMbcThresh[0], -60f, 0f),
                    clampFloat(newMbcThresh[1], -60f, 0f),
                    clampFloat(newMbcThresh[2], -60f, 0f)
            };
        }
        if (newMbcRatio != null && newMbcRatio.length == 3) {
            mbcRatio = new float[]{
                    clampFloat(newMbcRatio[0], 1f, 20f),
                    clampFloat(newMbcRatio[1], 1f, 20f),
                    clampFloat(newMbcRatio[2], 1f, 20f)
            };
        }
        if (newMbcGain != null && newMbcGain.length == 3) {
            mbcGain = new float[]{
                    clampFloat(newMbcGain[0], -12f, 12f),
                    clampFloat(newMbcGain[1], -12f, 12f),
                    clampFloat(newMbcGain[2], -12f, 12f)
            };
        }
        if (newMbcAttack != null && newMbcAttack.length == 3) {
            mbcAttack = new float[]{
                    clampFloat(newMbcAttack[0], 1f, 250f),
                    clampFloat(newMbcAttack[1], 1f, 250f),
                    clampFloat(newMbcAttack[2], 1f, 250f)
            };
        }
        if (newMbcRelease != null && newMbcRelease.length == 3) {
            mbcRelease = new float[]{
                    clampFloat(newMbcRelease[0], 20f, 1000f),
                    clampFloat(newMbcRelease[1], 20f, 1000f),
                    clampFloat(newMbcRelease[2], 20f, 1000f)
            };
        }
        gateEnabled = newGateEnabled;
        gateThreshDb = clampFloat(newGateThreshDb, -90f, -10f);
        gateRatio = clampFloat(newGateRatio, 1f, 10f);
        frameDurationMs = clampFloat(newFrameDurationMs, 5f, 40f);

        if (ctx != null) {
            schedulePersistState(ctx.getApplicationContext());
        }

        synchronized (LOCK) {
            for (SessionEffects fx : sessionMap.values()) {
                applyToSession(fx);
            }
        }
        SystemEqService svc = instance;
        if (svc != null && running && enabledChanged) {
            svc.refreshNotification();
        }
    }

    /** Re-attaches session 0 (global mix) and refreshes all sessions (called when returning from YouTube Music/Spotify). */
    public static void reattachGlobalMix(Context ctx) {
        if (ctx != null) {
            restoreStateIfNeeded(ctx.getApplicationContext());
        }
        synchronized (LOCK) {
            SessionEffects global = sessionMap.remove(0);
            if (global != null) {
                global.release();
            }
            hasControl = true;
            attachSession(0, "system-mix");

            for (Map.Entry<Integer, SessionEffects> entry : new ArrayList<>(sessionMap.entrySet())) {
                int sid = entry.getKey();
                if (sid == 0) continue;
                SessionEffects fx = entry.getValue();
                if (fx.dpControlLost && fx.eq == null) {
                    try {
                        fx.eq = new Equalizer(1000, sid);
                    } catch (Throwable ignored) {}
                }
                fx.appliedInit = false;
                applyToSession(fx);
            }
        }
        SystemEqService svc = instance;
        if (svc != null && running) {
            svc.ensureVisualizer();
            svc.refreshNotification();
        }
    }

    private static void schedulePersistState(final Context appCtx) {
        if (appCtx == null) return;
        if (pendingPersistRunnable != null) {
            MAIN_HANDLER.removeCallbacks(pendingPersistRunnable);
        }
        pendingPersistRunnable = new Runnable() {
            @Override
            public void run() {
                pendingPersistRunnable = null;
                persistState(appCtx);
            }
        };
        MAIN_HANDLER.postDelayed(pendingPersistRunnable, 450L);
    }

    private static void persistState(Context ctx) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("enabled", dspEnabled);
            JSONArray bArr = new JSONArray();
            for (float v : bands10Db) {
                bArr.put((!Float.isNaN(v) && !Float.isInfinite(v)) ? (double) v : 0.0);
            }
            obj.put("bands10Db", bArr);
            obj.put("preGainDb", preGainDb);
            obj.put("bassStrength", bassStrength);
            obj.put("virtualizerStrength", virtualizerStrength);
            obj.put("loudnessMb", loudnessMb);
            obj.put("limiterEnabled", limiterEnabled);
            obj.put("limiterThresholdDb", limiterThresholdDb);
            obj.put("limiterReleaseMs", limiterReleaseMs);
            obj.put("mbcEnabled", mbcEnabled);
            obj.put("mbcLowMidHz", mbcLowMidHz);
            obj.put("mbcMidHighHz", mbcMidHighHz);
            obj.put("mbcThresh", toJsonArray(mbcThresh));
            obj.put("mbcRatio", toJsonArray(mbcRatio));
            obj.put("mbcGain", toJsonArray(mbcGain));
            obj.put("mbcAttack", toJsonArray(mbcAttack));
            obj.put("mbcRelease", toJsonArray(mbcRelease));
            obj.put("gateEnabled", gateEnabled);
            obj.put("gateThreshDb", gateThreshDb);
            obj.put("gateRatio", gateRatio);
            obj.put("frameDurationMs", frameDurationMs);

            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_STATE_JSON, obj.toString()).apply();
        } catch (Throwable t) {
            Log.w(TAG, "persistState failed: " + t.getMessage());
        }
    }

    private static void restoreStateIfNeeded(Context ctx) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_STATE_JSON, null);
            if (raw == null || raw.isEmpty()) return;
            JSONObject obj = new JSONObject(raw);
            dspEnabled = obj.optBoolean("enabled", dspEnabled);
            JSONArray bArr = obj.optJSONArray("bands10Db");
            if (bArr != null && bArr.length() == 10) {
                float[] copy = new float[10];
                for (int i = 0; i < 10; i++) {
                    copy[i] = clampFloat((float) bArr.optDouble(i, 0.0), -15f, 15f);
                }
                bands10Db = copy;
            }
            preGainDb = clampFloat((float) obj.optDouble("preGainDb", preGainDb), -96f, 20f);
            bassStrength = clampInt(obj.optInt("bassStrength", bassStrength), 0, 1000);
            virtualizerStrength = clampInt(obj.optInt("virtualizerStrength", virtualizerStrength), 0, 1000);
            loudnessMb = clampInt(obj.optInt("loudnessMb", loudnessMb), 0, 1900);
            limiterEnabled = obj.optBoolean("limiterEnabled", limiterEnabled);
            limiterThresholdDb = clampFloat((float) obj.optDouble("limiterThresholdDb", limiterThresholdDb), -18f, 0f);
            limiterReleaseMs = clampFloat((float) obj.optDouble("limiterReleaseMs", limiterReleaseMs), 10f, 500f);
            mbcEnabled = obj.optBoolean("mbcEnabled", mbcEnabled);
            mbcLowMidHz = clampFloat((float) obj.optDouble("mbcLowMidHz", mbcLowMidHz), 80f, 800f);
            mbcMidHighHz = clampFloat((float) obj.optDouble("mbcMidHighHz", mbcMidHighHz), 1200f, 8000f);
            mbcThresh = fromJsonArray(obj.optJSONArray("mbcThresh"), mbcThresh, -60f, 0f);
            mbcRatio = fromJsonArray(obj.optJSONArray("mbcRatio"), mbcRatio, 1f, 20f);
            mbcGain = fromJsonArray(obj.optJSONArray("mbcGain"), mbcGain, -12f, 12f);
            mbcAttack = fromJsonArray(obj.optJSONArray("mbcAttack"), mbcAttack, 1f, 250f);
            mbcRelease = fromJsonArray(obj.optJSONArray("mbcRelease"), mbcRelease, 20f, 1000f);
            gateEnabled = obj.optBoolean("gateEnabled", gateEnabled);
            gateThreshDb = clampFloat((float) obj.optDouble("gateThreshDb", gateThreshDb), -90f, -10f);
            gateRatio = clampFloat((float) obj.optDouble("gateRatio", gateRatio), 1f, 10f);
            frameDurationMs = clampFloat((float) obj.optDouble("frameDurationMs", frameDurationMs), 5f, 40f);
        } catch (Throwable t) {
            Log.w(TAG, "restoreState failed: " + t.getMessage());
        }
    }

    private static JSONArray toJsonArray(float[] arr) {
        JSONArray ja = new JSONArray();
        for (float v : arr) {
            double safeVal = (!Float.isNaN(v) && !Float.isInfinite(v)) ? (double) v : 0.0;
            try {
                ja.put(safeVal);
            } catch (Exception ignored) {
                ja.put(0);
            }
        }
        return ja;
    }

    private static float[] fromJsonArray(JSONArray ja, float[] fallback, float min, float max) {
        if (ja == null || ja.length() != fallback.length) return fallback;
        float[] out = new float[fallback.length];
        for (int i = 0; i < fallback.length; i++) {
            out[i] = clampFloat((float) ja.optDouble(i, fallback[i]), min, max);
        }
        return out;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        restoreStateIfNeeded(getApplicationContext());
        createNotificationChannel();
        registerSessionReceiver();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            releaseVisualizer();
            shutdownEffects();
            running = false;
            activeMode = "IDLE";
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (intent != null && ACTION_REATTACH.equals(intent.getAction())) {
            startForegroundCompat();
            running = true;
            reattachGlobalMix(getApplicationContext());
            refreshNotification();
            return START_STICKY;
        }

        restoreStateIfNeeded(getApplicationContext());
        startForegroundCompat();
        running = true;
        lastError = "";
        hasControl = true;

        // Attach global output mix (session 0) so apps without session broadcasts work too
        attachSession(0, "system-mix");
        ensureVisualizer();
        refreshNotification();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (pendingPersistRunnable != null) {
            MAIN_HANDLER.removeCallbacks(pendingPersistRunnable);
            pendingPersistRunnable = null;
        }
        persistState(getApplicationContext());
        releaseVisualizer();
        shutdownEffects();
        unregisterSessionReceiver();
        running = false;
        activeMode = "IDLE";
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void registerSessionReceiver() {
        if (receiverRegistered) return;
        sessionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || intent.getAction() == null) return;
                String action = intent.getAction();
                int sessionId = intent.getIntExtra(AudioEffect.EXTRA_AUDIO_SESSION, -1);
                String pkg = intent.getStringExtra(AudioEffect.EXTRA_PACKAGE_NAME);
                if (sessionId < 0) return;

                if (AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION.equals(action)) {
                    Log.i(TAG, "Audio session opened: " + sessionId + " pkg=" + pkg);
                    attachSession(sessionId, pkg != null ? pkg : "app");
                    ensureVisualizer();
                    refreshNotification();
                } else if (AudioEffect.ACTION_CLOSE_AUDIO_EFFECT_CONTROL_SESSION.equals(action)) {
                    Log.i(TAG, "Audio session closed: " + sessionId + " pkg=" + pkg);
                    if (sessionId != 0) {
                        detachSession(sessionId);
                        refreshNotification();
                    }
                }
            }
        };

        IntentFilter filter = new IntentFilter();
        filter.addAction(AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION);
        filter.addAction(AudioEffect.ACTION_CLOSE_AUDIO_EFFECT_CONTROL_SESSION);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(sessionReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(sessionReceiver, filter);
        }
        receiverRegistered = true;
    }

    private void unregisterSessionReceiver() {
        if (!receiverRegistered || sessionReceiver == null) return;
        try {
            unregisterReceiver(sessionReceiver);
        } catch (Throwable ignored) {}
        receiverRegistered = false;
        sessionReceiver = null;
    }

    private void ensureVisualizer() {
        if (visualizer != null && visualizerActive) return;
        if (Build.VERSION.SDK_INT >= 23 &&
                checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            visualizerActive = false;
            return;
        }
        releaseVisualizer();
        try {
            Visualizer vz = new Visualizer(0);
            int[] sizes = Visualizer.getCaptureSizeRange();
            int capSize = sizes != null && sizes.length >= 2 ? Math.min(1024, sizes[1]) : 512;
            vz.setCaptureSize(capSize);
            vz.setDataCaptureListener(new Visualizer.OnDataCaptureListener() {
                @Override
                public void onWaveFormDataCapture(Visualizer v, byte[] waveform, int samplingRate) {
                    if (waveform == null || waveform.length == 0) return;
                    double sumSq = 0;
                    for (byte b : waveform) {
                        double norm = ((b & 0xFF) - 128) / 128.0;
                        sumSq += norm * norm;
                    }
                    float rms = (float) Math.sqrt(sumSq / waveform.length);
                    liveRms = liveRms * 0.55f + Math.min(1f, rms * 2.4f) * 0.45f;
                }

                @Override
                public void onFftDataCapture(Visualizer v, byte[] fft, int samplingRate) {
                    if (fft == null || fft.length < 4) return;
                    int nBins = fft.length / 2;
                    float sr = samplingRate > 0 ? samplingRate / 1000f : 44100f;
                    float nyquist = sr / 2f;

                    float[] spec = new float[10];
                    float subAccum = 0f;
                    float midAccum = 0f;
                    float highAccum = 0f;
                    int subCnt = 0, midCnt = 0, highCnt = 0;

                    for (int i = 1; i < nBins; i++) {
                        float re = fft[2 * i];
                        float im = fft[2 * i + 1];
                        float mag = (float) (Math.hypot(re, im) / 128.0);
                        float hz = (i / (float) nBins) * nyquist;

                        if (hz < 180f) {
                            subAccum += mag;
                            subCnt++;
                        } else if (hz < 3000f) {
                            midAccum += mag;
                            midCnt++;
                        } else {
                            highAccum += mag;
                            highCnt++;
                        }

                        // Map logarithmically into 10 EQ center bands
                        int bandIdx = 0;
                        for (int b = 0; b < 10; b++) {
                            if (hz <= EQ_CUTOFF_HZ[b]) {
                                bandIdx = b;
                                break;
                            }
                            bandIdx = 9;
                        }
                        if (mag > spec[bandIdx]) spec[bandIdx] = Math.min(1f, mag * 1.8f);
                    }

                    float subVal = subCnt > 0 ? Math.min(1f, (subAccum / subCnt) * 2.2f) : 0f;
                    float midVal = midCnt > 0 ? Math.min(1f, (midAccum / midCnt) * 2.8f) : 0f;
                    float highVal = highCnt > 0 ? Math.min(1f, (highAccum / highCnt) * 3.6f) : 0f;

                    float delta = Math.max(0f, subVal - prevSub);
                    prevSub = subVal * 0.72f + prevSub * 0.28f;
                    liveSub = liveSub * 0.5f + subVal * 0.5f;
                    liveMid = liveMid * 0.5f + midVal * 0.5f;
                    liveHigh = liveHigh * 0.5f + highVal * 0.5f;
                    liveBeat = Math.max(liveBeat * 0.78f, Math.min(1f, delta * 3.2f));
                    liveSpectrum10 = spec;
                }
            }, Visualizer.getMaxCaptureRate() / 2, true, true);
            vz.setEnabled(true);
            visualizer = vz;
            visualizerActive = true;
            Log.i(TAG, "Visualizer(0) started for beat-reactive lighting");
        } catch (Throwable t) {
            Log.w(TAG, "Visualizer unavailable: " + t.getMessage());
            visualizerActive = false;
            visualizer = null;
        }
    }

    private void releaseVisualizer() {
        visualizerActive = false;
        liveRms = 0f;
        liveSub = 0f;
        liveMid = 0f;
        liveHigh = 0f;
        liveBeat = 0f;
        if (visualizer != null) {
            try {
                visualizer.setEnabled(false);
                visualizer.release();
            } catch (Throwable ignored) {}
            visualizer = null;
        }
    }

    private static void attachControlListeners(AudioEffect effect, final SessionEffects fx, final boolean isDp) {
        try {
            effect.setControlStatusListener((e, controlGranted) -> {
                if (isDp) {
                    fx.dpControlLost = !controlGranted;
                } else {
                    fx.eqControlLost = !controlGranted;
                }
                if (!controlGranted) {
                    controlLostCount++;
                    hasControl = false;
                    Log.w(TAG, "Control lost on session " + fx.sessionId + " dp=" + isDp);
                    // Fallback to legacy Equalizer if DP lost control
                    if (isDp && fx.eq == null) {
                        synchronized (LOCK) {
                            try {
                                fx.eq = new Equalizer(1000, fx.sessionId);
                                attachControlListeners(fx.eq, fx, false);
                                applyToSession(fx);
                            } catch (Throwable ignored) {}
                        }
                    }
                } else {
                    hasControl = true;
                    applyToSession(fx);
                }
                SystemEqService svc = instance;
                if (svc != null && running) {
                    svc.refreshNotification();
                }
            });
            effect.setEnableStatusListener((e, enabled) -> {
                if (dspEnabled && !enabled && !fx.dpControlLost) {
                    Log.i(TAG, "Effect unexpectedly disabled on session " + fx.sessionId + ", re-applying");
                    applyToSession(fx);
                }
            });
        } catch (Throwable ignored) {}
    }

    private static void attachSession(int sessionId, String pkg) {
        synchronized (LOCK) {
            SessionEffects existing = sessionMap.get(sessionId);
            if (existing != null) {
                if (pkg != null && !pkg.isEmpty()) {
                    sessionPackages.put(sessionId, pkg);
                }
                applyToSession(existing);
                return;
            }

            SessionEffects fx = new SessionEffects(sessionId);
            boolean attachedAny = false;

            if (Build.VERSION.SDK_INT >= 28) {
                try {
                    DynamicsProcessing.Config.Builder builder = new DynamicsProcessing.Config.Builder(
                            DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                            2,
                            true, 10,
                            true, 3,
                            false, 0,
                            true
                    );
                    builder.setPreferredFrameDuration(frameDurationMs);
                    DynamicsProcessing dp = new DynamicsProcessing(1000, sessionId, builder.build());
                    fx.dp = dp;
                    fx.dpControlLost = !dp.hasControl();
                    attachControlListeners(dp, fx, true);
                    if (!fx.dpControlLost) {
                        activeMode = "DYNAMICS_PROCESSING";
                        hasControl = true;
                    }
                    attachedAny = true;
                } catch (Throwable t) {
                    Log.w(TAG, "DynamicsProcessing unavailable for session " + sessionId + ": " + t.getMessage());
                    if (lastError.isEmpty()) {
                        lastError = "DP: " + t.getMessage();
                    }
                }
            }

            if (fx.dp == null || fx.dpControlLost) {
                try {
                    Equalizer eq = new Equalizer(1000, sessionId);
                    fx.eq = eq;
                    fx.eqControlLost = !eq.hasControl();
                    attachControlListeners(eq, fx, false);
                    if ("IDLE".equals(activeMode) || fx.dp == null) {
                        activeMode = "LEGACY_EQ";
                    }
                    if (!fx.eqControlLost) {
                        hasControl = true;
                    }
                    attachedAny = true;
                } catch (Throwable t) {
                    Log.w(TAG, "Equalizer unavailable for session " + sessionId + ": " + t.getMessage());
                    if (lastError.isEmpty()) {
                        lastError = "EQ: " + t.getMessage();
                    }
                }
            }

            try {
                BassBoost bass = new BassBoost(1000, sessionId);
                fx.bass = bass;
                attachedAny = true;
            } catch (Throwable ignored) {}

            try {
                Virtualizer virt = new Virtualizer(1000, sessionId);
                fx.virt = virt;
                attachedAny = true;
            } catch (Throwable ignored) {}

            try {
                LoudnessEnhancer loud = new LoudnessEnhancer(sessionId);
                fx.loud = loud;
                attachedAny = true;
            } catch (Throwable ignored) {}

            if (attachedAny) {
                sessionMap.put(sessionId, fx);
                if (pkg != null && !pkg.isEmpty()) {
                    sessionPackages.put(sessionId, pkg);
                }
                applyToSession(fx);
            }
        }
    }

    private static void detachSession(int sessionId) {
        synchronized (LOCK) {
            SessionEffects fx = sessionMap.remove(sessionId);
            sessionPackages.remove(sessionId);
            if (fx != null) {
                fx.release();
            }
        }
    }

    private static void shutdownEffects() {
        synchronized (LOCK) {
            for (SessionEffects fx : sessionMap.values()) {
                fx.release();
            }
            sessionMap.clear();
            sessionPackages.clear();
        }
    }

    private static int computeMbcHash(boolean active) {
        int h = active ? 1 : 0;
        h = 31 * h + (mbcEnabled ? 1 : 0);
        h = 31 * h + (gateEnabled ? 1 : 0);
        h = 31 * h + Float.floatToIntBits(mbcLowMidHz);
        h = 31 * h + Float.floatToIntBits(mbcMidHighHz);
        h = 31 * h + Float.floatToIntBits(gateThreshDb);
        h = 31 * h + Float.floatToIntBits(gateRatio);
        for (int i = 0; i < 3; i++) {
            h = 31 * h + Float.floatToIntBits(mbcThresh[i]);
            h = 31 * h + Float.floatToIntBits(mbcRatio[i]);
            h = 31 * h + Float.floatToIntBits(mbcGain[i]);
            h = 31 * h + Float.floatToIntBits(mbcAttack[i]);
            h = 31 * h + Float.floatToIntBits(mbcRelease[i]);
        }
        return h;
    }

    private static int computeLimHash(boolean muted) {
        int h = muted ? 1 : 0;
        h = 31 * h + (limiterEnabled ? 1 : 0);
        h = 31 * h + Float.floatToIntBits(limiterThresholdDb);
        h = 31 * h + Float.floatToIntBits(limiterReleaseMs);
        return h;
    }

    private static void applyToSession(SessionEffects fx) {
        boolean on = dspEnabled;
        boolean muted = on && preGainDb <= -60f;
        float[] currentBands = bands10Db;
        boolean first = !fx.appliedInit;
        boolean stateChanged = first || fx.lastOn != on || fx.lastMuted != muted;
        float targetPreGain = on ? (muted ? -96f : preGainDb) : 0f;
        boolean preGainChanged = first || Float.isNaN(fx.lastPreGainDb) || Math.abs(fx.lastPreGainDb - targetPreGain) >= 0.02f;

        boolean bandsChanged = first || stateChanged;
        if (!bandsChanged) {
            for (int i = 0; i < 10; i++) {
                if (Math.abs(fx.lastBands[i] - currentBands[i]) >= 0.05f) {
                    bandsChanged = true;
                    break;
                }
            }
        }

        boolean anyDynActive = on && !muted && (mbcEnabled || gateEnabled);
        int mbcHash = computeMbcHash(anyDynActive);
        boolean mbcChanged = first || stateChanged || fx.lastMbcHash != mbcHash;

        int limHash = computeLimHash(muted);
        boolean limChanged = first || stateChanged || fx.lastLimHash != limHash;

        if (Build.VERSION.SDK_INT >= 28 && fx.dp != null && !fx.dpControlLost) {
            try {
                if (preGainChanged || stateChanged) {
                    fx.dp.setInputGainAllChannelsTo(targetPreGain);
                }

                if (bandsChanged) {
                    DynamicsProcessing.Eq preEq = new DynamicsProcessing.Eq(true, on, 10);
                    for (int i = 0; i < 10; i++) {
                        float bandGain = !on ? 0f : muted ? -15f : currentBands[i];
                        preEq.setBand(i, new DynamicsProcessing.EqBand(on, EQ_CUTOFF_HZ[i], bandGain));
                    }
                    fx.dp.setPreEqAllChannelsTo(preEq);
                }

                if (mbcChanged) {
                    float[] mbcCutoffs = {mbcLowMidHz, mbcMidHighHz, 20000f};
                    DynamicsProcessing.Mbc mbc = new DynamicsProcessing.Mbc(true, anyDynActive, 3);
                    for (int i = 0; i < 3; i++) {
                        float ratio = mbcEnabled ? mbcRatio[i] : 1.0f;
                        float thresh = mbcEnabled ? mbcThresh[i] : 0f;
                        float gain = mbcEnabled ? mbcGain[i] : 0f;
                        float ngThresh = gateEnabled ? gateThreshDb : -90f;
                        float expanderRatio = gateEnabled ? gateRatio : 1.0f;
                        mbc.setBand(i, new DynamicsProcessing.MbcBand(
                                anyDynActive,
                                mbcCutoffs[i],
                                mbcAttack[i],
                                mbcRelease[i],
                                ratio,
                                thresh,
                                6f,
                                ngThresh,
                                expanderRatio,
                                0f,
                                gain
                        ));
                    }
                    fx.dp.setMbcAllChannelsTo(mbc);
                }

                if (limChanged) {
                    DynamicsProcessing.Limiter limiter = new DynamicsProcessing.Limiter(
                            true,
                            on && (muted || limiterEnabled),
                            0,
                            1.0f,
                            limiterReleaseMs,
                            10.0f,
                            muted ? -60f : limiterThresholdDb,
                            muted ? -60f : 0f
                    );
                    fx.dp.setLimiterAllChannelsTo(limiter);
                }

                if (first || fx.lastOn != on) {
                    fx.dp.setEnabled(on);
                }
                hasControl = fx.dp.hasControl();
            } catch (Throwable t) {
                Log.w(TAG, "Failed applying DynamicsProcessing on session " + fx.sessionId + ": " + t.getMessage());
            }
        }

        if (fx.eq != null && !fx.eqControlLost) {
            try {
                if (bandsChanged) {
                    short numBands = fx.eq.getNumberOfBands();
                    short[] range = fx.eq.getBandLevelRange();
                    short minMb = range != null && range.length >= 2 ? range[0] : -1500;
                    short maxMb = range != null && range.length >= 2 ? range[1] : 1500;
                    for (short b = 0; b < numBands; b++) {
                        if (muted) {
                            fx.eq.setBandLevel(b, minMb);
                        } else {
                            float centerHz = fx.eq.getCenterFreq(b) / 1000f;
                            float targetDb = on ? sampleEqAtFreq(currentBands, centerHz) : 0f;
                            int targetMb = Math.round(targetDb * 100f);
                            short clamped = (short) clampInt(targetMb, minMb, maxMb);
                            fx.eq.setBandLevel(b, clamped);
                        }
                    }
                }
                if (first || fx.lastOn != on) {
                    fx.eq.setEnabled(on);
                }
            } catch (Throwable t) {
                Log.w(TAG, "Failed applying Equalizer on session " + fx.sessionId + ": " + t.getMessage());
            }
        }

        int targetBass = (on && !muted) ? bassStrength : 0;
        if (fx.bass != null && (first || fx.lastBass != targetBass)) {
            try {
                if (fx.bass.getStrengthSupported()) {
                    fx.bass.setStrength((short) targetBass);
                }
                boolean bassEn = targetBass > 0;
                if (first || (fx.lastBass > 0) != bassEn) {
                    fx.bass.setEnabled(bassEn);
                }
            } catch (Throwable ignored) {}
        }

        int targetVirt = (on && !muted) ? virtualizerStrength : 0;
        if (fx.virt != null && (first || fx.lastVirt != targetVirt)) {
            try {
                if (fx.virt.getStrengthSupported()) {
                    fx.virt.setStrength((short) targetVirt);
                }
                boolean virtEn = targetVirt > 0;
                if (first || (fx.lastVirt > 0) != virtEn) {
                    fx.virt.setEnabled(virtEn);
                }
            } catch (Throwable ignored) {}
        }

        int targetLoud = (on && !muted) ? loudnessMb : 0;
        if (fx.loud != null && (first || fx.lastLoud != targetLoud)) {
            try {
                fx.loud.setTargetGain(targetLoud);
                boolean loudEn = targetLoud > 0;
                if (first || (fx.lastLoud > 0) != loudEn) {
                    fx.loud.setEnabled(loudEn);
                }
            } catch (Throwable ignored) {}
        }

        fx.appliedInit = true;
        fx.lastOn = on;
        fx.lastMuted = muted;
        fx.lastPreGainDb = targetPreGain;
        System.arraycopy(currentBands, 0, fx.lastBands, 0, 10);
        fx.lastBass = targetBass;
        fx.lastVirt = targetVirt;
        fx.lastLoud = targetLoud;
        fx.lastMbcHash = mbcHash;
        fx.lastLimHash = limHash;
    }

    private static float sampleEqAtFreq(float[] bands, float freqHz) {
        if (freqHz <= EQ_CENTER_HZ[0]) return bands[0];
        if (freqHz >= EQ_CENTER_HZ[EQ_CENTER_HZ.length - 1]) return bands[bands.length - 1];
        double logF = Math.log(freqHz);
        for (int i = 0; i < EQ_CENTER_HZ.length - 1; i++) {
            float f0 = EQ_CENTER_HZ[i];
            float f1 = EQ_CENTER_HZ[i + 1];
            if (freqHz >= f0 && freqHz <= f1) {
                double t = (logF - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
                return (float) (bands[i] + (bands[i + 1] - bands[i]) * t);
            }
        }
        return 0f;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "EQ Master PRO System Audio",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("ปรับเสียงเบื้องหลังสำหรับ YouTube Music, YouTube Premium และ Spotify");
            channel.setShowBadge(false);
            NotificationManager mgr = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (mgr != null) {
                mgr.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
                this,
                0,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent reattachIntent = new Intent(this, SystemEqService.class);
        reattachIntent.setAction(ACTION_REATTACH);
        PendingIntent reattachPending = PendingIntent.getService(
                this,
                2,
                reattachIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, SystemEqService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(
                this,
                1,
                stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        int count = getActiveSessionCount();
        String modeShort = "DYNAMICS_PROCESSING".equals(activeMode) ? "DP" : "LEGACY_EQ".equals(activeMode) ? "EQ" : "IDLE";
        String ctrlShort = hasControl ? "OK" : "ถูกแอปอื่นแย่งสิทธิ์";
        String title = dspEnabled
                ? "EQ Master PRO · " + modeShort + " (" + ctrlShort + ")"
                : "EQ Master PRO · Bypass (ปิดชั่วคราว)";
        String text = "YouTube Music / YouTube / Spotify · ช่องสัญญาณ: " + count;

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            builder = new Notification.Builder(this, CHANNEL_ID);
        } else {
            builder = new Notification.Builder(this);
        }

        builder.setContentTitle(title)
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentIntent(openPending)
                .setOngoing(true)
                .addAction(android.R.drawable.ic_popup_sync, "ดึงสิทธิ์กลับ", reattachPending)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "ปิด EQ", stopPending);

        return builder.build();
    }

    private void startForegroundCompat() {
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void refreshNotification() {
        NotificationManager mgr = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (mgr != null && running) {
            try {
                mgr.notify(NOTIFICATION_ID, buildNotification());
            } catch (Throwable ignored) {}
        }
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    private static float clampFloat(float v, float min, float max) {
        if (Float.isNaN(v) || Float.isInfinite(v)) return 0f;
        return Math.max(min, Math.min(max, v));
    }

    private static int clampInt(int v, int min, int max) {
        return Math.max(min, Math.min(max, v));
    }
}
