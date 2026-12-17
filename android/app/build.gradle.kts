plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.hakaya.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.hakaya.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("HAKAYA_VERSION_CODE") ?: "1").toInt()
        versionName = "1." + (System.getenv("HAKAYA_VERSION_CODE") ?: "0")
    }

    // التوقيع: مفتاح سرّي خارج المستودع (متغيرات بيئة / أسرار GitHub)، وإلا مفتاح التطوير الافتراضي
    val ksPath = System.getenv("HAKAYA_KEYSTORE") ?: ""
    val hasKey = ksPath.isNotBlank() && file(ksPath).exists()
    signingConfigs {
        if (hasKey) create("hakaya") {
            storeFile = file(ksPath)
            storePassword = System.getenv("HAKAYA_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("HAKAYA_KEY_ALIAS") ?: "hakaya"
            keyPassword = System.getenv("HAKAYA_KEY_PASSWORD") ?: System.getenv("HAKAYA_KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (hasKey) signingConfigs.getByName("hakaya") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    androidResources { noCompress += listOf("glb", "vrm", "woff2", "js", "css", "html", "json") }
}

// نسخ الاستوديو المبني (dist) داخل التطبيق ليعمل بلا إنترنت
val syncWeb by tasks.registering(Sync::class) {
    from(rootProject.file("../dist"))
    into(layout.projectDirectory.dir("src/main/assets/web"))
    exclude("sw.js")
}
tasks.named("preBuild") { dependsOn(syncWeb) }

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-splashscreen:1.0.1")
}
