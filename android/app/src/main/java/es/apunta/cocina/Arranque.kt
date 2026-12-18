package es.apunta.cocina

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Al encender la tablet (o al actualizarse la app) se abre Apunta. */
class Arranque : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val a = Intent(context, MainActivity::class.java)
        a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { context.startActivity(a) } catch (_: Exception) { }
    }
}
