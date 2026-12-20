package com.sansebatech.xt5control;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Acción «Silenciar» de la notificación de alarma del XT5. */
public class Xt5AlarmActionReceiver extends BroadcastReceiver {
    public static final String ACTION_SILENCE = "com.sansebatech.xt5control.action.ALARM_SILENCE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && ACTION_SILENCE.equals(intent.getAction())) {
            Xt5AlarmController.stop(context);
        }
    }
}
