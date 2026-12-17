import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/pkt_time.dart';

class CountdownText extends StatefulWidget {
  final DateTime targetTime;
  final String prefix;
  final TextStyle? style;

  const CountdownText({
    super.key,
    required this.targetTime,
    this.prefix = '',
    this.style,
  });

  @override
  State<CountdownText> createState() => _CountdownTextState();
}

class _CountdownTextState extends State<CountdownText> {
  Timer? _timer;
  String _label = '';

  @override
  void initState() {
    super.initState();
    _update();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _update());
  }

  void _update() {
    if (!mounted) return;
    setState(() {
      _label = PktTime.formatCountdown(widget.targetTime);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Text(
      '${widget.prefix}$_label',
      style: widget.style ??
          const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: AppColors.neonGreen,
          ),
    );
  }
}
