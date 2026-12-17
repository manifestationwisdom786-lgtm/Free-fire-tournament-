import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

/// Firebase options configured for FF Tournament Pro.
/// Run `flutterfire configure --project=gen-lang-client-0961328806` to
/// regenerate platform keys, or pass `--dart-define=FIREBASE_ANDROID_API_KEY=...`
/// at build time.
class DefaultFirebaseOptions {
  static const String projectId = 'gen-lang-client-0961328806';
  static const String firestoreDatabaseId =
      'ai-studio-fftournamentpro-3c1295b4-8b1f-426b-85f6-e32ce031daa2';
  static const String storageBucket = 'gen-lang-client-0961328806.firebasestorage.app';
  static const String messagingSenderId = '640367770726';

  static const String _androidApiKey =
      String.fromEnvironment('FIREBASE_ANDROID_API_KEY');
  static const String _androidAppId = String.fromEnvironment(
    'FIREBASE_ANDROID_APP_ID',
    defaultValue: '1:640367770726:android:ff_tournament_pro',
  );
  static const String _webApiKey =
      String.fromEnvironment('FIREBASE_WEB_API_KEY');
  static const String _webAppId = String.fromEnvironment(
    'FIREBASE_WEB_APP_ID',
    defaultValue: '1:640367770726:web:275d440f69a4dd9cd1c1a7',
  );

  static FirebaseOptions get currentPlatform {
    if (kIsWeb) {
      return FirebaseOptions(
        apiKey: _webApiKey,
        appId: _webAppId,
        messagingSenderId: messagingSenderId,
        projectId: projectId,
        authDomain: '$projectId.firebaseapp.com',
        storageBucket: storageBucket,
      );
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return FirebaseOptions(
          apiKey: _androidApiKey,
          appId: _androidAppId,
          messagingSenderId: messagingSenderId,
          projectId: projectId,
          storageBucket: storageBucket,
        );
      default:
        throw UnsupportedError(
          'DefaultFirebaseOptions are configured for Android and Web targets.',
        );
    }
  }
}
