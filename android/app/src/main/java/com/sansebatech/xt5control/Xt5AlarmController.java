package com.sansebatech.xt5control;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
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
 * - pérdida de conexión con el EROBOT.
 */
public final class Xt5AlarmController {
    private static final String CHANNEL_ALARM = "xt5_scooter_alarm";
    private static final String CHANNEL_SIREN = "xt5_scooter_alarm_siren";
    private static final String CHANNEL_LOST = "xt5_scooter_link";
    private static final int ID_ALARM = 4107;
    private static final int ID_LOST = 4108;
    private static final long SIREN_MAX_MS = 120_000L;
    private static final long[] VIBRATE_PATTERN = new long[] { 0, 700, 350, 700, 350, 700, 350, 700 };

    private static MediaPlayer sirenPlayer;
    private static Ringtone sirenRingtone;
    private static Handler sirenHandler;
    private static Runnable sirenStopTask;
    private static boolean sirenActive = false;

    private Xt5AlarmController() {}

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
                ch.setDescription("Sirena de la alarma del scooter bloqueado; el sonido lo reproduce la app hasta silenciar.");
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

    /** Aviso único de alarma: notificación con sonido de alarma + vibración. */
    public static void showSingleAlarm(Context ctx, boolean en) {
        ensureChannels(ctx);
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

    /** Sirena repetida hasta silenciar (o 2 minutos como máximo). */
    public static void showSirenAlarm(Context ctx, boolean en) {
        stop(ctx);
        ensureChannels(ctx);
        sirenActive = true;
        startSirenSound(ctx);
        try {
            Vibrator vibrator = getVibrator(ctx);
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(VIBRATE_PATTERN, 0));
                } else {
                    vibrator.vibrate(VIBRATE_PATTERN, 0);
                }
            }
        } catch (Exception ignored) {}
        try {
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_SIREN)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle(en ? "XT5 alarm detected!" : "¡Alarma del XT5 detectada!")
                .setContentText(en ? "Siren on. Tap Silence to stop it." : "Sirena activa. Tocá Silenciar para detenerla.")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(en ? "The locked scooter alarm is sounding. Siren on until you silence it." : "El scooter bloqueado está sonando. La sirena sigue hasta que la silencies."))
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
            sirenHandler.postDelayed(sirenStopTask, SIREN_MAX_MS);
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

    /** Detiene la sirena y quita la notificación de alarma. */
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

    public static void showAlarm(Context ctx, boolean siren, boolean en) {
        if (siren) showSirenAlarm(ctx, en);
        else showSingleAlarm(ctx, en);
    }
}
