# Xadrez FC Porto vs Benfica

Jogo de xadrez para um jogador contra o computador, disponível como **Web App (PWA)** e **App Android** (em `android/`).

## Jogar / Instalar no telemóvel (PWA)

- **Link direto:** https://erreve12.github.io/jogo/
- **Link curto:** https://tinyurl.com/2ccj5xxb

No **Google Chrome (Android)**, abre o link e toca em **Instalar app** (ou menu `⋮` → **Adicionar ao ecrã principal**) para jogar em ecrã inteiro e offline.

## Funcionalidades

- 3 níveis de dificuldade: **Fácil**, **Médio** e **Difícil** (algoritmo Minimax com poda alfa-beta)
- Destaque das jogadas legais, capturas, xeque e última jogada
- Suporte para roque, promoção de peão e desfazer jogada
- Modo offline via Service Worker (PWA) e WebView local na app Android

## App Android

O projeto Android encontra-se na pasta `android/`:

- **Package / Application ID:** `com.fcporto.xadrez`
- **minSdk:** 23 | **compileSdk / targetSdk:** 35
- **Android Gradle Plugin:** 9.5.0 | **Gradle Wrapper:** 9.6.0

### Compilar localmente

1. Abrir a pasta `android/` no **Android Studio** (com Android SDK 35 instalado), ou
2. Executar na linha de comandos com `ANDROID_HOME` configurado:

```bash
cd android
./gradlew :app:assembleDebug
```

O APK de debug é gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.

### Compilação automática (GitHub Actions)

Cada push executa o workflow [Android CI](.github/workflows/android.yml), que compila o APK de debug e disponibiliza-o nos artifacts da execução.
