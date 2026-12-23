import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:rangers_parent_app/main.dart';
import 'package:rangers_parent_app/providers/parent_provider.dart';

void main() {
  testWidgets('RangersParentApp renders initial screen', (WidgetTester tester) async {
    await tester.pumpWidget(
      ChangeNotifierProvider(
        create: (_) => ParentProvider(),
        child: const RangersParentApp(),
      ),
    );
    expect(find.text('Rangers Public School & College'), findsOneWidget);
  });
}
