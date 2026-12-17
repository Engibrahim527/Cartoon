package com.hakaya.studio

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * محرّك النطق العربي في الجهاز: يحوّل كل سطر حوار إلى ملف WAV حقيقي،
 * فيدخل الصوت في الفيديو المصدَّر وتتطابق حركة الشفاه معه بدقة.
 */
class NativeTts(context: Context, private val onStatus: (String) -> Unit) {
    private val cacheDir = File(context.cacheDir, "tts").apply { mkdirs() }
    private val jobs = ConcurrentHashMap<String, Pair<File, (ByteArray?, String?) -> Unit>>()
    @Volatile var status = "init"; private set
    private var voices: List<Voice> = emptyList()
    private lateinit var tts: TextToSpeech

    init {
        tts = TextToSpeech(context.applicationContext) { code ->
            if (code != TextToSpeech.SUCCESS) { status = "none"; onStatus(status); return@TextToSpeech }
            val all = runCatching { tts.voices?.toList() ?: emptyList() }.getOrDefault(emptyList())
            val arabic = all.filter { it.locale.language == "ar" && !it.features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) }
            // الأصوات المحلية أولاً (تعمل بلا إنترنت)، ثم الأعلى جودة
            voices = arabic.sortedWith(compareBy<Voice> { it.isNetworkConnectionRequired }.thenByDescending { it.quality }.thenBy { it.name })
            val lang = tts.isLanguageAvailable(Locale("ar"))
            status = if (voices.isNotEmpty() || lang >= TextToSpeech.LANG_AVAILABLE) "ready" else "no-arabic"
            if (status == "ready" && voices.isEmpty()) tts.language = Locale("ar")
            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String) {}
                override fun onDone(utteranceId: String) = finish(utteranceId, null)
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String) = finish(utteranceId, "tts error")
                override fun onError(utteranceId: String, errorCode: Int) = finish(utteranceId, "tts error $errorCode")
            })
            onStatus(status)
        }
    }

    val voiceCount get() = voices.size.coerceAtLeast(1)

    @Synchronized
    fun synth(id: String, text: String, pitch: Float, rate: Float, voice: Int, done: (ByteArray?, String?) -> Unit) {
        if (status != "ready") { done(null, "tts $status"); return }
        val file = File(cacheDir, "u_$id.wav")
        jobs[id] = file to done
        // الطبقة والسرعة والصوت تُثبَّت لحظة إدراج الطلب في الطابور
        tts.setPitch(pitch.coerceIn(0.5f, 2f))
        tts.setSpeechRate(rate.coerceIn(0.5f, 2f))
        if (voices.isNotEmpty()) tts.voice = voices[Math.floorMod(voice, voices.size)]
        val r = tts.synthesizeToFile(text, null, file, id)
        if (r != TextToSpeech.SUCCESS) finish(id, "synthesize failed")
    }

    private fun finish(id: String, err: String?) {
        val (file, done) = jobs.remove(id) ?: return
        if (err != null || !file.exists() || file.length() < 100) { file.delete(); done(null, err ?: "empty"); return }
        val bytes = file.readBytes(); file.delete(); done(bytes, null)
    }

    fun shutdown() = runCatching { tts.shutdown() }
}
