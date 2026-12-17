# FF Tournament Pro — Android APK & Firebase Setup Guide

## 1. Prerequisites
- Flutter SDK `3.24+` (`flutter doctor`)
- Android Studio / Android SDK Platform 35 + Build-Tools 35
- Java JDK 17
- Firebase CLI (`npm i -g firebase-tools`) & FlutterFire CLI (`dart pub global activate flutterfire_cli`)

## 2. Firebase Configuration
1. Open the Firebase Console for project `gen-lang-client-0961328806` (Firestore database: `ai-studio-fftournamentpro-3c1295b4-8b1f-426b-85f6-e32ce031daa2`).
2. Enable **Authentication → Email/Password** and **Google** providers.
3. Enable **Firebase Storage** and deploy `storage.rules` + `firestore.rules`:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
4. Register Android app package `com.ff_tournament_pro.app` in Firebase Console and place the downloaded `google-services.json` inside `android/app/google-services.json`.
5. Optionally run `flutterfire configure --project=gen-lang-client-0961328806` or pass `--dart-define=FIREBASE_ANDROID_API_KEY=<YOUR_ANDROID_KEY>` during build.

## 3. Deploy Cloud Functions
```bash
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions
```

## 4. Generate Android Launcher Icons & Splash Screen
```bash
flutter pub get
dart run flutter_launcher_icons
dart run flutter_native_splash:create
```

## 5. Build Release APK
For testing on Android devices (universal or split per ABI):
```bash
flutter build apk --release --dart-define=FIREBASE_ANDROID_API_KEY=<YOUR_ANDROID_KEY>
```
Output APK path:
`build/app/outputs/flutter-apk/app-release.apk`

For Play Store distribution (App Bundle):
```bash
flutter build appbundle --release --dart-define=FIREBASE_ANDROID_API_KEY=<YOUR_ANDROID_KEY>
```
