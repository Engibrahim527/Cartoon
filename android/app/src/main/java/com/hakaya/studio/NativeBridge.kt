package com.hakaya.studio

import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap

/** الجسر بين الاستوديو (JavaScript) وقدرات أندرويد الأصلية */
class NativeBridge(private val act: MainActivity, private val tts: NativeTts) {
    private val saves = ConcurrentHashMap<String, Pair<File, String>>()
    private var counter = 0

    private fun js(code: String) = act.runOnUiThread { act.web.evaluateJavascript(code, null) }
    private fun q(s: String) = "'" + s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n") + "'"

    // ---------- النطق ----------
    @JavascriptInterface fun ttsReady(): Boolean = tts.status == "ready"
    @JavascriptInterface fun ttsStatus(): String = tts.status
    @JavascriptInterface fun ttsVoiceCount(): Int = tts.voiceCount
    @JavascriptInterface fun tts(id: String, text: String, pitch: Double, rate: Double, voice: Int) {
        tts.synth(id, text, pitch.toFloat(), rate.toFloat(), voice) { bytes, err ->
            if (bytes != null) js("window.__hakayaNative.resolve(${q(id)}, '${Base64.encodeToString(bytes, Base64.NO_WRAP)}')")
            else js("window.__hakayaNative.reject(${q(id)}, ${q(err ?: "error")})")
        }
    }
    @JavascriptInterface fun ttsSettings() = act.runOnUiThread { act.openTtsSettings() }

    // ---------- حفظ الملفات في «التنزيلات» ----------
    @JavascriptInterface fun saveBegin(name: String, mime: String): String {
        val h = "s" + (++counter)
        val f = File(act.cacheDir, "save_$h"); f.delete()
        saves[h] = f to "$name|$mime"
        return h
    }
    @JavascriptInterface fun saveChunk(h: String, b64: String) {
        val (f, _) = saves[h] ?: return
        FileOutputStream(f, true).use { it.write(Base64.decode(b64, Base64.DEFAULT)) }
    }
    @JavascriptInterface fun saveEnd(h: String): String {
        val (tmp, meta) = saves.remove(h) ?: return ""
        val name = meta.substringBefore('|').replace(Regex("[\\\\/:*?\"<>|]"), "_")
        var mime = meta.substringAfter('|').substringBefore(';')
        if (mime.isBlank() || mime == "application/octet-stream") mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "")) ?: "application/octet-stream"
        return try {
            val uri = saveToDownloads(tmp, name, mime)
            act.runOnUiThread { afterSave(uri, name, mime, tmp) }
            name
        } catch (e: Exception) {
            act.runOnUiThread { Toast.makeText(act, act.getString(R.string.save_failed) + ": " + e.message, Toast.LENGTH_LONG).show() }
            ""
        }
    }

    private fun saveToDownloads(tmp: File, name: String, mime: String): Uri {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val cv = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Hakaya")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val r = act.contentResolver
            val uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: error("MediaStore")
            r.openOutputStream(uri)!!.use { out -> tmp.inputStream().use { it.copyTo(out) } }
            cv.clear(); cv.put(MediaStore.MediaColumns.IS_PENDING, 0); r.update(uri, cv, null, null)
            return uri
        }
        val dir = File(act.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Hakaya").apply { mkdirs() }
        val out = File(dir, name); tmp.copyTo(out, overwrite = true)
        return FileProvider.getUriForFile(act, act.packageName + ".files", shareCopy(tmp, name))
    }

    private fun shareCopy(tmp: File, name: String): File {
        val dir = File(act.cacheDir, "shared").apply { mkdirs() }
        return File(dir, name).also { tmp.copyTo(it, overwrite = true) }
    }

    private fun afterSave(uri: Uri, name: String, mime: String, tmp: File) {
        val shareUri = FileProvider.getUriForFile(act, act.packageName + ".files", shareCopy(tmp, name))
        tmp.delete()
        val media = mime.startsWith("video") || mime.startsWith("image")
        if (!media) { Toast.makeText(act, act.getString(R.string.saved_to, "Download/Hakaya/$name"), Toast.LENGTH_LONG).show(); return }
        AlertDialog.Builder(act)
            .setTitle(if (mime.startsWith("video")) "🎬 فيلمك جاهز!" else "🖼 الصورة جاهزة!")
            .setMessage(act.getString(R.string.saved_to, "Download/Hakaya/$name"))
            .setPositiveButton(R.string.share) { _, _ ->
                val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, shareUri)
                    .putExtra(Intent.EXTRA_TEXT, "🎬 صنعته في استوديو حكايا").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                act.startActivity(Intent.createChooser(send, act.getString(R.string.share)))
            }
            .setNeutralButton(R.string.open) { _, _ ->
                runCatching { act.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(shareUri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
            }
            .setNegativeButton("تم", null)
            .show()
    }

    // ---------- مشاركة وروابط ----------
    @JavascriptInterface fun shareText(text: String) = act.runOnUiThread {
        act.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), act.getString(R.string.share)))
    }
    @JavascriptInterface fun openUrl(url: String) = act.runOnUiThread { act.openExternal(Uri.parse(url)) }

    // ---------- الشاشة ----------
    @JavascriptInterface fun keepAwake(on: Boolean) = act.runOnUiThread {
        if (on) act.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else act.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
    @JavascriptInterface fun setImmersive(on: Boolean) = act.runOnUiThread {
        val c = WindowCompat.getInsetsController(act.window, act.window.decorView)
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (on) c.hide(WindowInsetsCompat.Type.systemBars()) else c.show(WindowInsetsCompat.Type.systemBars())
    }
    @JavascriptInterface fun appVersion(): String = act.packageManager.getPackageInfo(act.packageName, 0).versionName ?: ""
}
