package es.apunta.cocina

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import java.util.Calendar

/**
 * Apunta para la tablet de la cocina.
 *
 * - Enseña la web de Apunta a pantalla completa (la misma que ve el móvil).
 * - Si la app es "propietaria del aparato" (Device Owner, ver android/README.md), se
 *   convierte en la pantalla de inicio y bloquea la tablet en la app (Lock Task):
 *   no hay barra de notificaciones, ni botón de inicio, ni otras apps.
 * - Sin ser propietaria funciona como una app normal (útil para probar en otra tablet).
 * - Salida para Javier: 5 toques seguidos en la esquina de arriba a la izquierda y el PIN.
 * - Da a la web lo que el WebView no trae: voz, escritura a mano y lectura en voz alta (Puente).
 */
class MainActivity : Activity() {

    companion object {
        const val URL_POR_DEFECTO = "https://fjaguayo.github.io/App-de-compra/?app=1"
        const val PIN_POR_DEFECTO = "0000"
        private const val PEDIR_PERMISOS = 7
    }

    private lateinit var web: WebView
    private lateinit var prefs: SharedPreferences
    private lateinit var puente: Puente
    private val reloj = Handler(Looper.getMainLooper())
    private var toques = 0
    private var primerToque = 0L
    private var permisoPendiente: PermissionRequest? = null
    private var falloCarga = false

    private val dpm by lazy { getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager }
    private val admin by lazy { ComponentName(this, Admin::class.java) }
    private fun esPropietaria() = dpm.isDeviceOwnerApp(packageName)

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences("apunta", MODE_PRIVATE)

        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true)
        @Suppress("DEPRECATION")
        window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)

        web = WebView(this)
        web.setBackgroundColor(Color.WHITE)
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.userAgentString = s.userAgentString + " ApuntaTablet/1"
        puente = Puente(this, web)
        web.addJavascriptInterface(puente, "ApuntaNativo")

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val destino = request.url
                val casa = Uri.parse(url()).host
                /* Solo se navega dentro de la web de Apunta; el resto de enlaces no se abren */
                return destino.host != casa
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                falloCarga = false
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    falloCarga = true
                    view.loadDataWithBaseURL(null, paginaSinInternet(), "text/html", "utf-8", null)
                    reloj.postDelayed({ if (falloCarga) cargar() }, 30_000)
                }
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                /* Si el motor de la web se cae, se vuelve a crear todo en vez de cerrar la app */
                recreate()
                return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (tienePermisos()) concederWeb(request)
                    else {
                        permisoPendiente = request
                        pedirPermisos()
                    }
                }
            }
        }

        /* Esquina secreta para Javier */
        val esquina = View(this)
        esquina.setOnTouchListener { _, e ->
            if (e.action == MotionEvent.ACTION_DOWN) {
                val ahora = System.currentTimeMillis()
                if (ahora - primerToque > 3000) { primerToque = ahora; toques = 0 }
                toques++
                if (toques >= 5) { toques = 0; pedirPin() }
            }
            false
        }
        val marco = FrameLayout(this)
        marco.addView(web, FrameLayout.LayoutParams(-1, -1))
        val lado = (72 * resources.displayMetrics.density).toInt()
        marco.addView(esquina, FrameLayout.LayoutParams(lado, lado, Gravity.TOP or Gravity.START))
        setContentView(marco)

        if (!tienePermisos()) pedirPermisos()
        prepararQuiosco()
        cargar()
        reloj.post(horario)
    }

    private fun url(): String = prefs.getString("url", URL_POR_DEFECTO) ?: URL_POR_DEFECTO
    private fun cargar() = web.loadUrl(url())

    private fun paginaSinInternet(): String = """
        <html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f2f4f7;color:#1a1d21;text-align:center">
        <div><p style="font-size:34px;font-weight:700;margin:0 0 12px">Sin internet</p>
        <p style="font-size:22px;color:#5b6470;margin:0">Lo vuelvo a intentar solo en unos segundos.</p></div></body></html>
    """.trimIndent()

    /* ---------- Permisos de cámara y micrófono ---------- */
    private fun tienePermisos(): Boolean =
        Build.VERSION.SDK_INT < 23 ||
            (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED &&
                checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)

    private fun pedirPermisos() {
        if (Build.VERSION.SDK_INT >= 23) requestPermissions(arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO), PEDIR_PERMISOS)
    }

    private fun concederWeb(r: PermissionRequest) {
        val ok = r.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE || it == PermissionRequest.RESOURCE_AUDIO_CAPTURE }
        if (ok.isEmpty()) r.deny() else r.grant(ok.toTypedArray())
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val r = permisoPendiente ?: return
        permisoPendiente = null
        if (tienePermisos()) concederWeb(r) else r.deny()
    }

    /* ---------- Modo quiosco ---------- */
    private fun prepararQuiosco() {
        if (!esPropietaria()) return
        try {
            dpm.setLockTaskPackages(admin, arrayOf(packageName))
            if (prefs.getBoolean("quiosco", true)) {
                val inicio = IntentFilter(Intent.ACTION_MAIN)
                inicio.addCategory(Intent.CATEGORY_HOME)
                inicio.addCategory(Intent.CATEGORY_DEFAULT)
                dpm.addPersistentPreferredActivity(admin, inicio, ComponentName(this, MainActivity::class.java))
                packageManager.setComponentEnabledSetting(
                    ComponentName(this, "$packageName.Inicio"),
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP
                )
                dpm.setKeyguardDisabled(admin, true)
                dpm.setStatusBarDisabled(admin, true)
                /* Permisos de cámara y micrófono concedidos sin preguntar */
                for (p in listOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)) {
                    dpm.setPermissionGrantState(admin, packageName, p, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED)
                }
            }
        } catch (e: Exception) {
            Toast.makeText(this, "No se pudo activar el modo quiosco: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun bloquear() {
        val quiere = prefs.getBoolean("quiosco", true)
        try {
            if (quiere && esPropietaria() && dpm.isLockTaskPermitted(packageName)) startLockTask()
            else if (prefs.getBoolean("fijar", false)) startLockTask()   /* sin ser propietaria: fijación de pantalla de Android */
        } catch (_: Exception) { }
    }

    private fun salirDelQuiosco() {
        prefs.edit().putBoolean("quiosco", false).putBoolean("fijar", false).apply()
        try { stopLockTask() } catch (_: Exception) { }
        if (esPropietaria()) {
            try {
                dpm.clearPackagePersistentPreferredActivities(admin, packageName)
                packageManager.setComponentEnabledSetting(
                    ComponentName(this, "$packageName.Inicio"),
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP
                )
                dpm.setKeyguardDisabled(admin, false)
                dpm.setStatusBarDisabled(admin, false)
            } catch (_: Exception) { }
        }
        Toast.makeText(this, "Modo quiosco desactivado", Toast.LENGTH_LONG).show()
    }

    override fun onResume() {
        super.onResume()
        pantallaCompleta()
        bloquear()
        web.onResume()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        reloj.removeCallbacksAndMessages(null)
        puente.cerrar()
        web.destroy()
        super.onDestroy()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) pantallaCompleta()
    }

    @Suppress("DEPRECATION")
    private fun pantallaCompleta() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
        }
    }

    @Deprecated("Atrás solo navega dentro de la web")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack()
    }

    /* ---------- Horario de pantalla: encendida de día, que se apague de noche ---------- */
    private val horario = object : Runnable {
        override fun run() {
            val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
            val desde = prefs.getInt("desde", 8)
            val hasta = prefs.getInt("hasta", 22)
            val encendida = if (desde <= hasta) h in desde until hasta else (h >= desde || h < hasta)
            if (encendida) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            reloj.postDelayed(this, 60_000)
        }
    }

    /* ---------- Ajustes ocultos (PIN) ---------- */
    private fun campo(texto: String, numerico: Boolean, secreto: Boolean = false): EditText {
        val e = EditText(this)
        e.setText(texto)
        e.inputType = when {
            numerico && secreto -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
            numerico -> InputType.TYPE_CLASS_NUMBER
            else -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        }
        return e
    }

    private fun conMargen(v: View): View {
        val l = LinearLayout(this)
        val m = (24 * resources.displayMetrics.density).toInt()
        l.setPadding(m, m / 2, m, 0)
        l.addView(v, LinearLayout.LayoutParams(-1, -2))
        return l
    }

    private fun pedirPin() {
        val e = campo("", numerico = true, secreto = true)
        AlertDialog.Builder(this)
            .setTitle("PIN de ajustes")
            .setView(conMargen(e))
            .setPositiveButton("Entrar") { _, _ ->
                if (e.text.toString() == prefs.getString("pin", PIN_POR_DEFECTO)) mostrarAjustes()
                else Toast.makeText(this, "PIN incorrecto", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun mostrarAjustes() {
        val quiosco = esPropietaria() && prefs.getBoolean("quiosco", true)
        val opciones = arrayListOf(
            "Recargar la app",
            "Cambiar el PIN (ahora ${if (prefs.getString("pin", PIN_POR_DEFECTO) == PIN_POR_DEFECTO) "es 0000" else "personalizado"})",
            "Horario de pantalla (${prefs.getInt("desde", 8)}:00 a ${prefs.getInt("hasta", 22)}:00)",
            "Cambiar la dirección de la web",
            "Abrir los ajustes de Android",
            if (esPropietaria()) (if (quiosco) "Salir del modo quiosco" else "Volver al modo quiosco")
            else (if (prefs.getBoolean("fijar", false)) "Dejar de fijar la app" else "Fijar la app en pantalla"),
        )
        if (esPropietaria()) opciones.add("Quitar la app como propietaria (para desinstalarla)")
        AlertDialog.Builder(this)
            .setTitle("Ajustes de Apunta ${BuildConfigLite.version(this)}")
            .setItems(opciones.toTypedArray()) { _, i ->
                when (i) {
                    0 -> { web.clearCache(false); cargar() }
                    1 -> cambiarPin()
                    2 -> cambiarHorario()
                    3 -> cambiarUrl()
                    4 -> {
                        try { stopLockTask() } catch (_: Exception) { }
                        startActivity(Intent(Settings.ACTION_SETTINGS))
                    }
                    5 -> if (esPropietaria()) {
                        if (quiosco) salirDelQuiosco()
                        else { prefs.edit().putBoolean("quiosco", true).apply(); prepararQuiosco(); bloquear() }
                    } else {
                        val fijar = !prefs.getBoolean("fijar", false)
                        prefs.edit().putBoolean("fijar", fijar).apply()
                        if (fijar) bloquear() else try { stopLockTask() } catch (_: Exception) { }
                    }
                    6 -> confirmarQuitarPropietaria()
                }
            }
            .setNegativeButton("Cerrar", null)
            .show()
    }

    private fun cambiarPin() {
        val e = campo("", numerico = true, secreto = true)
        AlertDialog.Builder(this)
            .setTitle("Nuevo PIN (4 a 8 cifras)")
            .setView(conMargen(e))
            .setPositiveButton("Guardar") { _, _ ->
                val p = e.text.toString()
                if (p.length in 4..8) { prefs.edit().putString("pin", p).apply(); Toast.makeText(this, "PIN cambiado", Toast.LENGTH_SHORT).show() }
                else Toast.makeText(this, "El PIN tiene que tener de 4 a 8 cifras", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun cambiarHorario() {
        val desde = campo(prefs.getInt("desde", 8).toString(), numerico = true)
        val hasta = campo(prefs.getInt("hasta", 22).toString(), numerico = true)
        val l = LinearLayout(this)
        l.orientation = LinearLayout.VERTICAL
        desde.hint = "Se enciende a las (0-23)"
        hasta.hint = "Se apaga a las (0-23)"
        l.addView(desde); l.addView(hasta)
        AlertDialog.Builder(this)
            .setTitle("Pantalla encendida de… a…")
            .setView(conMargen(l))
            .setPositiveButton("Guardar") { _, _ ->
                val d = desde.text.toString().toIntOrNull()
                val h = hasta.text.toString().toIntOrNull()
                if (d != null && h != null && d in 0..23 && h in 0..23) {
                    prefs.edit().putInt("desde", d).putInt("hasta", h).apply()
                    reloj.removeCallbacks(horario); reloj.post(horario)
                }
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun cambiarUrl() {
        val e = campo(url(), numerico = false)
        AlertDialog.Builder(this)
            .setTitle("Dirección de la web")
            .setView(conMargen(e))
            .setPositiveButton("Guardar") { _, _ ->
                val u = e.text.toString().trim()
                if (u.startsWith("https://")) { prefs.edit().putString("url", u).apply(); cargar() }
                else Toast.makeText(this, "Tiene que empezar por https://", Toast.LENGTH_SHORT).show()
            }
            .setNeutralButton("Por defecto") { _, _ -> prefs.edit().remove("url").apply(); cargar() }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun confirmarQuitarPropietaria() {
        AlertDialog.Builder(this)
            .setTitle("¿Quitar la app como propietaria?")
            .setMessage("La tablet vuelve a ser normal y la app se podrá desinstalar. Para volver al modo quiosco habrá que repetir el paso del ordenador (adb).")
            .setPositiveButton("Quitar") { _, _ ->
                salirDelQuiosco()
                try {
                    @Suppress("DEPRECATION")
                    dpm.clearDeviceOwnerApp(packageName)
                } catch (_: Exception) { }
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }
}

/** Versión de la app para enseñarla en los ajustes (sin depender de BuildConfig). */
object BuildConfigLite {
    fun version(c: Context): String = try {
        @Suppress("DEPRECATION")
        c.packageManager.getPackageInfo(c.packageName, 0).versionName ?: ""
    } catch (_: Exception) { "" }
}
