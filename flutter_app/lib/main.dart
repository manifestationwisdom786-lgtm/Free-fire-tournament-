import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/theme/app_theme.dart';
import 'core/utils/pkt_time.dart';
import 'firebase_options.dart';
import 'screens/auth/auth_screen.dart';
import 'screens/main_shell.dart';
import 'services/firebase_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  PktTime.init();
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );
  runApp(const ProviderScope(child: FFTournamentProApp()));
}

class FFTournamentProApp extends StatelessWidget {
  const FFTournamentProApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'FF Tournament Pro',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.darkEsportsTheme,
      home: StreamBuilder(
        stream: FirebaseService.instance.authStateChanges,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Scaffold(
              body: Center(
                child: CircularProgressIndicator(color: AppColors.neonGreen),
              ),
            );
          }
          if (snapshot.data == null) {
            return const AuthScreen();
          }
          return const MainShell();
        },
      ),
    );
  }
}
