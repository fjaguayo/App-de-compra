plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "es.apunta.cocina"
    compileSdk = 35

    defaultConfig {
        applicationId = "es.apunta.cocina"
        minSdk = 23
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    /* Firma fija para que las actualizaciones se instalen encima de la versión anterior.
       La clave está en el repositorio a propósito: es una app para instalar a mano en la
       tablet de casa, no se publica en ninguna tienda. */
    signingConfigs {
        create("casa") {
            storeFile = file("apunta.keystore")
            storePassword = "apunta-cocina"
            keyAlias = "apunta"
            keyPassword = "apunta-cocina"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("casa")
        }
        debug {
            signingConfig = signingConfigs.getByName("casa")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    /* Lectura de letra escrita a mano, gratis y sin internet una vez bajado el idioma */
    implementation("com.google.mlkit:digital-ink-recognition:18.1.0")
}
