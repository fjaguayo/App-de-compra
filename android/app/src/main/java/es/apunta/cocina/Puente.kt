package es.apunta.cocina

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.vision.digitalink.DigitalInkRecognition
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModel
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModelIdentifier
import com.google.mlkit.vision.digitalink.DigitalInkRecognizer
import com.google.mlkit.vision.digitalink.DigitalInkRecognizerOptions
import com.google.mlkit.vision.digitalink.Ink
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/**
 * Lo que la web pide a la app (window.ApuntaNativo en JavaScript):
 *  - escritura a mano con ML Kit Digital Ink (gratis; el idioma, unos 20 MB, se baja una vez),
 *  - reconocimiento de voz con el de Android (el WebView no trae el de Chrome),
 *  - leer en voz alta con la voz del sistema.
 * Las respuestas vuelven a la web llamando a funciones globales de JavaScript.
 */
class Puente(private val actividad: Activity, private val web: WebView) {

    /* ---------- Escritura a mano ---------- */
    @Volatile private var lector: DigitalInkRecognizer? = null

    init {
        try {
            val id = DigitalInkRecognitionModelIdentifier.fromLanguageTag("es")
            if (id != null) {
                val modelo = DigitalInkRecognitionModel.builder(id).build()
                val gestor = RemoteModelManager.getInstance()
                gestor.isModelDownloaded(modelo).addOnSuccessListener { ya ->
                    if (ya) lector = DigitalInkRecognition.getClient(DigitalInkRecognizerOptions.builder(modelo).build())
                    else gestor.download(modelo, DownloadConditions.Builder().build()).addOnSuccessListener {
                        lector = DigitalInkRecognition.getClient(DigitalInkRecognizerOptions.builder(modelo).build())
                    }
                }
            }
        } catch (_: Exception) { }
    }

    @JavascriptInterface
    fun escrituraDisponible(): Boolean = lector != null

    /** trazos: [[{x,y,t}, ...], ...] — responde con window.ApuntaNativoRespuesta(id, '["texto", ...]') */
    @JavascriptInterface
    fun reconocerEscritura(id: String, trazos: String) {
        val l = lector
        if (l == null) { responder(id, "[]"); return }
        try {
            val ink = Ink.builder()
            val arr = JSONArray(trazos)
            for (i in 0 until arr.length()) {
                val tr = arr.getJSONArray(i)
                val st = Ink.Stroke.builder()
                for (j in 0 until tr.length()) {
                    val p = tr.getJSONObject(j)
                    st.addPoint(Ink.Point.create(p.getDouble("x").toFloat(), p.getDouble("y").toFloat(), p.optLong("t", 0L)))
                }
                ink.addStroke(st.build())
            }
            l.recognize(ink.build())
                .addOnSuccessListener { r ->
                    val salida = JSONArray()
                    r.candidates.take(3).forEach { salida.put(it.text) }
                    responder(id, salida.toString())
                }
                .addOnFailureListener { responder(id, "[]") }
        } catch (_: Exception) {
            responder(id, "[]")
        }
    }

    private fun responder(id: String, json: String) {
        js("window.ApuntaNativoRespuesta && window.ApuntaNativoRespuesta(${JSONObject.quote(id)}, ${JSONObject.quote(json)})")
    }

    /* ---------- Voz ---------- */
    private var oido: SpeechRecognizer? = null

    @JavascriptInterface
    fun vozDisponible(): Boolean = SpeechRecognizer.isRecognitionAvailable(actividad)

    /** Llama a window.ApuntaNativoVoz(id, 'parcial'|'fin'|'error', texto) */
    @JavascriptInterface
    fun escuchar(id: String) {
        actividad.runOnUiThread {
            try {
                oido?.destroy()
                val r = SpeechRecognizer.createSpeechRecognizer(actividad)
                oido = r
                var terminado = false
                r.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {}
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                    override fun onPartialResults(partialResults: Bundle?) {
                        val t = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
                        voz(id, "parcial", t)
                    }
                    override fun onResults(results: Bundle?) {
                        if (terminado) return
                        terminado = true
                        val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
                        voz(id, "fin", t)
                    }
                    override fun onError(error: Int) {
                        if (terminado) return
                        terminado = true
                        val cual = when (error) {
                            SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "no-speech"
                            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "not-allowed"
                            SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> "network"
                            SpeechRecognizer.ERROR_CLIENT -> "aborted"
                            else -> "error"
                        }
                        voz(id, "error", cual)
                    }
                })
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-ES")
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                r.startListening(intent)
            } catch (_: Exception) {
                voz(id, "error", "no-arranca")
            }
        }
    }

    @JavascriptInterface
    fun parar() {
        actividad.runOnUiThread { try { oido?.cancel() } catch (_: Exception) { } }
    }

    private fun voz(id: String, tipo: String, texto: String) {
        js("window.ApuntaNativoVoz && window.ApuntaNativoVoz(${JSONObject.quote(id)}, ${JSONObject.quote(tipo)}, ${JSONObject.quote(texto)})")
    }

    /* ---------- Leer en voz alta ---------- */
    @Volatile private var hablaLista = false
    private val habla: TextToSpeech = TextToSpeech(actividad) { estado ->
        if (estado == TextToSpeech.SUCCESS) hablaLista = true
    }

    @JavascriptInterface
    fun hablar(texto: String): Boolean {
        if (!hablaLista) return false
        habla.language = Locale("es", "ES")
        habla.setSpeechRate(0.95f)
        habla.speak(texto, TextToSpeech.QUEUE_FLUSH, null, "apunta")
        return true
    }

    private fun js(codigo: String) {
        web.post { web.evaluateJavascript(codigo, null) }
    }

    fun cerrar() {
        try { oido?.destroy() } catch (_: Exception) { }
        try { habla.shutdown() } catch (_: Exception) { }
        try { lector?.close() } catch (_: Exception) { }
    }
}
