package com.sansebatech.xt5control;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * Notificaciones y vibración de las alertas del scooter:
 * - alarma del XT5 bloqueado (aviso simple o sirena repetida hasta silenciar),
 * - pérdida de conexión con el EROBOT,
 * - indicaciones de giro para bandas conectadas a Zepp (experimental: izquierda 1 aviso, derecha 2).
 */
public final class Xt5AlarmController {
    private static final String CHANNEL_ALARM = "xt5_scooter_alarm";
    private static final String CHANNEL_SIREN = "xt5_scooter_alarm_siren";
    private static final String CHANNEL_LOST = "xt5_scooter_link";
    private static final String CHANNEL_TURN = "xt5_turn_cue";
    private static final int ID_ALARM = 4107;
    private static final int ID_LOST = 4108;
    private static final int ID_TURN_MAIN = 4201;
    private static final int ID_TURN_SECOND = 4202;
    private static final int ID_TURN_ARRIVE = 4203; // 4203..4205 (3 avisos de llegada)
    private static final int DEFAULT_SIREN_DURATION_S = 120;
    private static final long TURN_REPEAT_MS = 120L;
    private static final long TURN_AUTO_DISMISS_MS = 4000L;
    private static final long[] VIBRATE_PATTERN = new long[] { 0, 700, 350, 700, 350, 700, 350, 700 };

    private static MediaPlayer sirenPlayer;
    private static Ringtone sirenRingtone;
    private static Handler sirenHandler;
    private static Runnable sirenStopTask;
    private static boolean sirenActive = false;
    private static Handler turnHandler;
    private static Handler turnDismissHandler;

    private Xt5AlarmController() {}

    /** Ajustes persistidos de avisos (compartidos con Xt5NativePlugin en SharedPreferences "xt5_alarm"). */
    public static final class Prefs {
        public boolean siren = false;
        public boolean sirenSound = true;
        public boolean sirenVibrate = true;
        public int sirenDurationS = DEFAULT_SIREN_DURATION_S;
        public boolean bandTurns = false;
        public boolean notifyLost = true;
    }

    public static Prefs readPrefs(Context ctx) {
        Prefs p = new Prefs();
        try {
            SharedPreferences sp = ctx.getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE);
            p.siren = sp.getBoolean("siren", false);
            p.sirenSound = sp.getBoolean("siren_sound", true);
            p.sirenVibrate = sp.getBoolean("siren_vibrate", true);
            int dur = sp.getInt("siren_duration_s", DEFAULT_SIREN_DURATION_S);
            if (dur < 5) dur = DEFAULT_SIREN_DURATION_S;
            if (dur > 300) dur = 300;
            p.sirenDurationS = dur;
            p.bandTurns = sp.getBoolean("band_turns", false);
            p.notifyLost = sp.getBoolean("notify_lost", true);
        } catch (Exception ignored) {}
        return p;
    }

    public static boolean isSirenActive() {
        return sirenActive;
    }

    private static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            AudioAttributes alarmAttrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            if (nm.getNotificationChannel(CHANNEL_ALARM) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_ALARM, "Alarma del XT5", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Avisa cuando suena la alarma del scooter bloqueado.");
                ch.setSound(Settings.System.DEFAULT_ALARM_ALERT_URI, alarmAttrs);
                ch.enableVibration(true);
                ch.setVibrationPattern(VIBRATE_PATTERN);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
            if (nm.getNotificationChannel(CHANNEL_SIREN) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_SIREN, "Sirena de alarma del XT5", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Sirena de la alarma del scooter bloqueado; el sonido y la vibración los controla la app hasta silenciar.");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
            if (nm.getNotificationChannel(CHANNEL_LOST) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_LOST, "Conexión con el XT5", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Avisa si se pierde la conexión Bluetooth con el scooter.");
                ch.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
                ch.enableVibration(true);
                ch.setVibrationPattern(new long[] { 0, 450, 200, 450 });
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
            if (nm.getNotificationChannel(CHANNEL_TURN) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL_TURN, "Indicaciones de giro", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Indicaciones de giro para la band (experimental); el teléfono no suena.");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
        } catch (Exception ignored) {}
    }

    private static PendingIntent openIntent(Context ctx) {
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(ctx, 41, open, flags);
    }

    private static PendingIntent silenceIntent(Context ctx) {
        Intent silence = new Intent(ctx, Xt5AlarmActionReceiver.class);
        silence.setAction(Xt5AlarmActionReceiver.ACTION_SILENCE);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, 42, silence, flags);
    }

    private static Vibrator getVibrator(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) return vm.getDefaultVibrator();
            } catch (Exception ignored) {}
        }
        return (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private static void cancelVibration(Context ctx) {
        try {
            Vibrator vibrator = getVibrator(ctx);
            if (vibrator != null) vibrator.cancel();
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vm.cancel();
            } catch (Exception ignored) {}
        }
    }

    private static void vibrateOnce(Context ctx, long[] pattern) {
        try {
            Vibrator vibrator = getVibrator(ctx);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1));
            } else {
                vibrator.vibrate(pattern, -1);
            }
        } catch (Exception ignored) {}
    }

    private static void startSirenVibration(Context ctx) {
        try {
            Vibrator vibrator = getVibrator(ctx);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(VIBRATE_PATTERN, 0));
            } else {
                vibrator.vibrate(VIBRATE_PATTERN, 0);
            }
        } catch (Exception ignored) {}
    }

    /** Aviso único de alarma: notificación con sonido de alarma + vibración. */
    public static void showSingleAlarm(Context ctx, boolean en) {
        ensureChannels(ctx);
        try {
            NotificationManagerCompat.from(ctx).cancel(ID_ALARM);
        } catch (Exception ignored) {}
        try {
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ALARM)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle(en ? "XT5 alarm detected!" : "¡Alarma del XT5 detectada!")
                .setContentText(en ? "The locked scooter alarm is sounding. Check it." : "El scooter bloqueado está sonando. Revisalo.")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(openIntent(ctx))
                .setOnlyAlertOnce(false)
                .setVibrate(VIBRATE_PATTERN);
            NotificationManagerCompat.from(ctx).notify(ID_ALARM, builder.build());
        } catch (Exception ex) {
            android.util.Log.w("XT5Alarm", "No se pudo mostrar la notificación de alarma", ex);
        }
        vibrateOnce(ctx, VIBRATE_PATTERN);
    }

    private static String durationText(int seconds, boolean en) {
        if (seconds >= 60 && seconds % 60 == 0) {
            int min = seconds / 60;
            return en ? min + " min" : min + " min";
        }
        return seconds + " s";
    }

    /** Sirena repetida hasta silenciar o hasta agotar la duración configurada. */
    public static void showSirenAlarm(Context ctx, boolean en) {
        stop(ctx);
        ensureChannels(ctx);
        Prefs prefs = readPrefs(ctx);
        int durationS = prefs.sirenDurationS > 0 ? prefs.sirenDurationS : DEFAULT_SIREN_DURATION_S;
        sirenActive = true;
        if (prefs.sirenSound) startSirenSound(ctx);
        if (prefs.sirenVibrate) startSirenVibration(ctx);
        String dur = durationText(durationS, en);
        try {
            String text = en
                ? "Siren on (" + dur + "). Tap Silence to stop it."
                : "Sirena activa (" + dur + "). Tocá Silenciar para detenerla.";
            String big = en
                ? "The locked scooter alarm is sounding. The siren continues until you silence it or the chosen duration ends."
                : "El scooter bloqueado está sonando. La sirena sigue hasta que la silencies o termine la duración elegida.";
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_SIREN)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle(en ? "XT5 alarm detected!" : "¡Alarma del XT5 detectada!")
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(big))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(openIntent(ctx))
                .setOnlyAlertOnce(true)
                .addAction(0, en ? "Silence" : "Silenciar", silenceIntent(ctx));
            NotificationManagerCompat.from(ctx).notify(ID_ALARM, builder.build());
        } catch (Exception ex) {
            android.util.Log.w("XT5Alarm", "No se pudo mostrar la notificación de sirena", ex);
        }
        try {
            sirenHandler = new Handler(Looper.getMainLooper());
            sirenStopTask = new Runnable() {
                @Override
                public void run() {
                    stop(ctx);
                }
            };
            sirenHandler.postDelayed(sirenStopTask, durationS * 1000L);
        } catch (Exception ignored) {}
    }

    private static void startSirenSound(Context ctx) {
        try {
            Uri uri = Settings.System.DEFAULT_ALARM_ALERT_URI;
            MediaPlayer player = new MediaPlayer();
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            player.setAudioAttributes(attrs);
            player.setDataSource(ctx, uri);
            player.setLooping(true);
            player.prepare();
            player.start();
            sirenPlayer = player;
            return;
        } catch (Exception ex) {
            android.util.Log.w("XT5Alarm", "MediaPlayer de sirena falló, uso Ringtone", ex);
        }
        try {
            Ringtone ringtone = RingtoneManager.getRingtone(ctx, Settings.System.DEFAULT_ALARM_ALERT_URI);
            if (ringtone != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) ringtone.setLooping(true);
                ringtone.play();
                sirenRingtone = ringtone;
            }
        } catch (Exception ignored) {}
    }

    /** Detiene la sirena (sonido y vibración) y quita la notificación de alarma. */
    public static void stop(Context ctx) {
        try {
            if (sirenPlayer != null) {
                try { sirenPlayer.stop(); } catch (Exception ignored) {}
                try { sirenPlayer.release(); } catch (Exception ignored) {}
                sirenPlayer = null;
            }
            if (sirenRingtone != null) {
                try { sirenRingtone.stop(); } catch (Exception ignored) {}
                sirenRingtone = null;
            }
            if (sirenHandler != null && sirenStopTask != null) sirenHandler.removeCallbacks(sirenStopTask);
            sirenHandler = null;
            sirenStopTask = null;
            cancelVibration(ctx);
        } catch (Exception ignored) {}
        sirenActive = false;
        try {
            NotificationManagerCompat.from(ctx).cancel(ID_ALARM);
        } catch (Exception ignored) {}
    }

    /** Aviso de pérdida de conexión Bluetooth con el scooter. */
    public static void notifyConnectionLost(Context ctx, boolean en) {
        ensureChannels(ctx);
        try {
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_LOST)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle(en ? "XT5 connection lost" : "Se perdió la conexión con el XT5")
                .setContentText(en ? "The scooter moved away or turned off. The app is trying to reconnect." : "El scooter se alejó o se apagó. La app intenta reconectarse.")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(en ? "The scooter moved away or turned off. The app is trying to reconnect." : "El scooter se alejó o se apagó. La app intenta reconectarse."))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(openIntent(ctx))
                .setOnlyAlertOnce(false);
            NotificationManagerCompat.from(ctx).notify(ID_LOST, builder.build());
        } catch (Exception ex) {
            android.util.Log.w("XT5Alarm", "No se pudo mostrar la notificación de conexión perdida", ex);
        }
        vibrateOnce(ctx, new long[] { 0, 450, 200, 450 });
    }

    private static void postTurnNotification(final Context ctx, final int id, String title, String body) {
        try {
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_TURN)
                .setSmallIcon(android.R.drawable.ic_menu_directions)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(openIntent(ctx))
                .setOnlyAlertOnce(false);
            NotificationManagerCompat.from(ctx).notify(id, builder.build());
            try {
                if (turnDismissHandler == null) turnDismissHandler = new Handler(Looper.getMainLooper());
                turnDismissHandler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            NotificationManagerCompat.from(ctx).cancel(id);
                        } catch (Exception ignored) {}
                    }
                }, TURN_AUTO_DISMISS_MS);
            } catch (Exception ignored) {}
        } catch (Exception ex) {
            android.util.Log.w("XT5Alarm", "No se pudo mostrar el aviso de giro", ex);
        }
    }

    private static void cancelTurnDismiss() {
        try {
            if (turnDismissHandler != null) turnDismissHandler.removeCallbacksAndMessages(null);
        } catch (Exception ignored) {}
        turnDismissHandler = null;
    }

    private static void cancelTurnSecond() {
        try {
            if (turnHandler != null) turnHandler.removeCallbacksAndMessages(null);
        } catch (Exception ignored) {}
        turnHandler = null;
    }

    private static void postTurnDelayed(final Context ctx, final int id, final String title, final String body, long delayMs) {
        if (delayMs <= 0) {
            postTurnNotification(ctx, id, title, body);
            return;
        }
        try {
            if (turnHandler == null) turnHandler = new Handler(Looper.getMainLooper());
            turnHandler.postDelayed(new Runnable() {
                @Override
                public void run() {
                    postTurnNotification(ctx, id, title, body);
                }
            }, delayMs);
        } catch (Exception ignored) {}
    }

    /**
     * Indicaciones de giro para la band (experimental): izquierda publica 1 notificación y
     * derecha publica 2 notificaciones en rápida sucesión (120 ms) para que Zepp vibre distinto en la muñeca.
     */
    public static void showTurnAlert(Context ctx, String dir, String name, boolean en) {
        cancelTurnNotifications(ctx);
        ensureChannels(ctx);
        boolean right = "R".equalsIgnoreCase(dir);
        String cleanName = name != null ? name.trim() : "";
        if ("null".equals(cleanName)) cleanName = "";
        String arrow = right ? "\u27A1" : "\u2B05";
        final String base = arrow + " " + (right
            ? (en ? "Turn right" : "Girá a la derecha")
            : (en ? "Turn left" : "Girá a la izquierda"));
        final String body = cleanName.isEmpty()
            ? (en ? "Turn alert from XT5 Control" : "Aviso de giro de XT5 Control")
            : (en ? "On " + cleanName : "En " + cleanName);
        if (!right) {
            postTurnNotification(ctx, ID_TURN_MAIN, base, body);
            return;
        }
        postTurnNotification(ctx, ID_TURN_MAIN, base + " (1/2)", body);
        postTurnDelayed(ctx, ID_TURN_SECOND, base + " (2/2)", body, TURN_REPEAT_MS);
    }

    /** Aviso de llegada a destino en la band: 3 notificaciones separadas para distinguirla de un giro. */
    public static void showArrivalAlert(Context ctx, boolean en) {
        cancelTurnNotifications(ctx);
        ensureChannels(ctx);
        final String base = en ? "Arrived at destination" : "Llegaste al destino";
        final String body = en ? "XT5 Control · trip finished" : "XT5 Control · viaje terminado";
        postTurnNotification(ctx, ID_TURN_ARRIVE, base + " (1/3)", body);
        postTurnDelayed(ctx, ID_TURN_ARRIVE + 1, base + " (2/3)", body, TURN_REPEAT_MS);
        postTurnDelayed(ctx, ID_TURN_ARRIVE + 2, base + " (3/3)", body, TURN_REPEAT_MS * 2);
    }

    public static void cancelTurnNotifications(Context ctx) {
        cancelTurnSecond();
        cancelTurnDismiss();
        try {
            NotificationManagerCompat.from(ctx).cancel(ID_TURN_MAIN);
            NotificationManagerCompat.from(ctx).cancel(ID_TURN_SECOND);
            NotificationManagerCompat.from(ctx).cancel(ID_TURN_ARRIVE);
            NotificationManagerCompat.from(ctx).cancel(ID_TURN_ARRIVE + 1);
            NotificationManagerCompat.from(ctx).cancel(ID_TURN_ARRIVE + 2);
        } catch (Exception ignored) {}
    }

    public static void showAlarm(Context ctx, boolean siren, boolean en) {
        if (siren) showSirenAlarm(ctx, en);
        else showSingleAlarm(ctx, en);
    }
}
