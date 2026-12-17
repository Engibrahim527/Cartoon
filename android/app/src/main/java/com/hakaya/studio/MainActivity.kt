package com.hakaya.studio

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.util.Base64
import android.webkit.*
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {
    lateinit var web: WebView
    private lateinit var tts: NativeTts
    private var loaded = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermission: PermissionRequest? = null
    private var lastBack = 0L

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val HOME = "https://$HOST/assets/web/index.html"
        const val PUBLIC_HOST = "engibrahim527.github.io"
    }

    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res.resultCode, res.data))
        fileCallback = null
    }
    private val micPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        pendingPermission?.let { if (granted) it.grant(it.resources) else { it.deny(); Toast.makeText(this, R.string.mic_denied, Toast.LENGTH_LONG).show() } }
        pendingPermission = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        val started = SystemClock.uptimeMillis()
        splash.setKeepOnScreenCondition { !loaded && SystemClock.uptimeMillis() - started < 4000 }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        web = WebView(this).apply { setBackgroundColor(Color.parseColor("#0E1016")) }
        setContentView(web)
        // حواف الشاشة: لا تختفي الواجهة تحت شريط الحالة أو أزرار التنقّل أو الكاميرا
        ViewCompat.setOnApplyWindowInsetsListener(web) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, maxOf(b.bottom, ime.bottom))
            insets
        }

        tts = NativeTts(this) { status -> if (status == "no-arabic") runOnUiThread { offerArabicVoice() } }

        val loader = WebViewAssetLoader.Builder().setDomain(HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            textZoom = 100
            setSupportZoom(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            offscreenPreRaster = true
            userAgentString = "$userAgentString HakayaStudioApp/${packageManager.getPackageInfo(packageName, 0).versionName}"
        }
        web.addJavascriptInterface(NativeBridge(this, tts), "HakayaNative")

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == HOST) return false
                if (u.host == PUBLIC_HOST && (u.path ?: "").startsWith("/Cartoon")) { openFilmLink(u); return true }
                openExternal(u); return true
            }

            override fun onPageFinished(view: WebView, url: String) { loaded = true }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // إن انهار محرّك العرض (ذاكرة الجهاز) نعيد التحميل بدل إغلاق التطبيق؛ المشروع محفوظ تلقائياً
                recreate(); return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) = runOnUiThread {
                if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                    if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    else { pendingPermission = request; micPermission.launch(Manifest.permission.RECORD_AUDIO) }
                } else request.deny()
            }

            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = cb
                val i = params.createIntent().apply {
                    // الامتدادات (‎.vrm ‎.fbx ‎.json) لا تعرفها أنواع أندرويد: نسمح بكل الملفات ويتحقق الاستوديو
                    if (params.acceptTypes.any { it.startsWith(".") || it.isBlank() }) { type = "*/*"; removeExtra(Intent.EXTRA_MIME_TYPES) }
                }
                return try { chooser.launch(i); true } catch (e: ActivityNotFoundException) { fileCallback = null; false }
            }

            override fun onConsoleMessage(m: ConsoleMessage): Boolean { android.util.Log.d("Hakaya", "${m.message()} @${m.sourceId()}:${m.lineNumber()}"); return true }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.__hakayaNative && window.__hakayaNative.back()) || false") { r ->
                    if (r == "true") return@evaluateJavascript
                    val now = SystemClock.uptimeMillis()
                    if (now - lastBack < 2000) finish()
                    else { lastBack = now; Toast.makeText(this@MainActivity, R.string.press_back_again, Toast.LENGTH_SHORT).show() }
                }
            }
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else { web.loadUrl(HOME); handleIntent(intent, initial = true) }
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); handleIntent(intent, initial = false) }

    private fun handleIntent(intent: Intent?, initial: Boolean) {
        val data = intent?.data ?: return
        when {
            data.host == PUBLIC_HOST -> if (initial) web.loadUrl(HOME + (data.fragment?.let { "#$it" } ?: "")) else openFilmLink(data)
            data.scheme == "content" -> {
                // فتح ملف مشروع ‎.json مباشرة
                val text = runCatching { contentResolver.openInputStream(data)!!.bufferedReader().readText() }.getOrNull() ?: return
                val b64 = Base64.encodeToString(text.toByteArray(), Base64.NO_WRAP)
                val run = { web.evaluateJavascript("window.__hakayaNative && window.__hakayaNative.openProject(decodeURIComponent(escape(atob('$b64'))))", null) }
                if (loaded) run() else web.postDelayed(run, 2500)
            }
        }
    }

    private fun openFilmLink(u: Uri) {
        val frag = u.fragment ?: return web.loadUrl(HOME)
        web.evaluateJavascript("location.hash = '#$frag'", null)
    }

    fun openExternal(u: Uri) {
        try { startActivity(Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)) }
        catch (e: ActivityNotFoundException) { Toast.makeText(this, u.toString(), Toast.LENGTH_SHORT).show() }
    }

    fun openTtsSettings() {
        val tries = listOf(Intent("com.android.settings.TTS_SETTINGS"), Intent(android.speech.tts.TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA))
        for (i in tries) if (runCatching { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true }.getOrDefault(false)) return
    }

    private fun offerArabicVoice() {
        val prefs = getSharedPreferences("hakaya", MODE_PRIVATE)
        if (prefs.getBoolean("askedVoice", false)) return
        prefs.edit().putBoolean("askedVoice", true).apply()
        AlertDialog.Builder(this)
            .setTitle("🗣 صوت عربي للشخصيات")
            .setMessage("لا يوجد صوت عربي مثبّت في محرّك النطق بجهازك. ثبّت «العربية» من إعدادات تحويل النص إلى كلام (مجاناً من Google) لتتكلّم الشخصيات بالعربية ويدخل صوتها في الفيديو.")
            .setPositiveButton("فتح الإعدادات") { _, _ -> openTtsSettings() }
            .setNegativeButton("لاحقاً", null).show()
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onPause() { super.onPause(); web.evaluateJavascript("window.__hakaya && window.__hakaya.pause && window.__hakaya.pause()", null) }
    override fun onDestroy() { tts.shutdown(); web.destroy(); super.onDestroy() }
}
