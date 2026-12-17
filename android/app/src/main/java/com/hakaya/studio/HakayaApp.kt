package com.hakaya.studio

import android.app.Application
import android.content.pm.ApplicationInfo
import android.webkit.WebView

class HakayaApp : Application() {
    override fun onCreate() {
        super.onCreate()
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
    }
}
