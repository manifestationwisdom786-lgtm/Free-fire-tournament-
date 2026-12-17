import 'package:intl/intl.dart';
import 'package:timezone/data/latest.dart' as tz;
import 'package:timezone/timezone.dart' as tz;

class PktTime {
  static late tz.Location _karachi;
  static bool _initialized = false;

  static void init() {
    if (_initialized) return;
    tz.initializeTimeZones();
    _karachi = tz.getLocation('Asia/Karachi');
    _initialized = true;
  }

  static tz.TZDateTime nowPkt() {
    init();
    return tz.TZDateTime.now(_karachi);
  }

  static tz.TZDateTime toPkt(DateTime utcOrLocal) {
    init();
    return tz.TZDateTime.from(utcOrLocal.toUtc(), _karachi);
  }

  static String formatDate(DateTime dateTime) {
    final pkt = toPkt(dateTime);
    return DateFormat('EEE, dd MMM yyyy').format(pkt);
  }

  static String formatTime(DateTime dateTime) {
    final pkt = toPkt(dateTime);
    return '${DateFormat('hh:mm a').format(pkt)} PKT';
  }

  static String formatShortDateTime(DateTime dateTime) {
    final pkt = toPkt(dateTime);
    return '${DateFormat('dd MMM · hh:mm a').format(pkt)} PKT';
  }

  static String formatCountdown(DateTime target) {
    final diff = toPkt(target).difference(nowPkt());
    if (diff.isNegative) return '00:00:00';
    final days = diff.inDays;
    final hours = diff.inHours.remainder(24).toString().padLeft(2, '0');
    final minutes = diff.inMinutes.remainder(60).toString().padLeft(2, '0');
    final seconds = diff.inSeconds.remainder(60).toString().padLeft(2, '0');
    if (days > 0) {
      return '${days}d ${hours}h ${minutes}m';
    }
    return '$hours:$minutes:$seconds';
  }
}
