import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme/app_theme.dart';
import '../providers/parent_provider.dart';
import '../widgets/common_widgets.dart';

class AcademicsScreen extends StatelessWidget {
  const AcademicsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final attSummary = (provider.summary['attendance'] as Map<String, dynamic>?) ?? {};
    final attendance = provider.attendance;
    final diary = provider.diary;
    final examResults = provider.examResults;
    final complaints = provider.complaints;
    final studentId = provider.selectedChild?['id'] as int?;

    // Group exam results by exam ID
    final Map<int, Map<String, dynamic>> examsMap = {};
    for (final r in examResults) {
      final exam = r['exam'] as Map<String, dynamic>?;
      if (exam == null) continue;
      final eid = exam['id'] as int;
      examsMap.putIfAbsent(eid, () => {'exam': exam, 'results': <Map<String, dynamic>>[]});
      (examsMap[eid]!['results'] as List<Map<String, dynamic>>).add(r);
    }
    final groupedExams = examsMap.values.toList();

    return DefaultTabController(
      length: 4,
      child: Column(
        children: [
          Container(
            color: Colors.white,
            child: const TabBar(
              isScrollable: true,
              tabAlignment: TabAlignment.start,
              labelColor: AppColors.primary,
              unselectedLabelColor: AppColors.textSecondary,
              indicatorColor: AppColors.primary,
              tabs: [
                Tab(text: 'Attendance'),
                Tab(text: 'Daily Diary'),
                Tab(text: 'Exam Results'),
                Tab(text: 'Complaints'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                // 1. Attendance Tab
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Container(
                        color: Colors.white,
                        padding: const EdgeInsets.all(16),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _StatCol(label: 'Present', value: '${attSummary['present'] ?? 0}', color: AppColors.success),
                            _StatCol(label: 'Absent', value: '${attSummary['absent'] ?? 0}', color: AppColors.error),
                            _StatCol(label: 'Leave', value: '${attSummary['leave'] ?? 0}', color: AppColors.warning),
                            _StatCol(label: 'Late', value: '${attSummary['late'] ?? 0}', color: AppColors.info),
                            _StatCol(label: 'Rate', value: '${attSummary['percentage'] ?? 100}%', color: AppColors.primary),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      if (attendance.isEmpty)
                        const EmptySectionView(
                          icon: Icons.fact_check_outlined,
                          title: 'No Attendance Records This Month',
                          subtitle: 'Daily attendance marked by teachers will appear here.',
                        )
                      else
                        ...attendance.map((a) => Container(
                              margin: const EdgeInsets.only(bottom: 8),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(formatDate(a['date']), style: const TextStyle(fontWeight: FontWeight.w700)),
                                      if (a['remarks'] != null && a['remarks'].toString().isNotEmpty)
                                        Text(
                                          a['remarks'].toString(),
                                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                        ),
                                    ],
                                  ),
                                  StatusBadge(status: a['status']?.toString() ?? 'PRESENT'),
                                ],
                              ),
                            )),
                    ],
                  ),
                ),

                // 2. Daily Diary & Homework Tab
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: diary.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.menu_book_outlined,
                              title: 'No Published Diary Entries',
                              subtitle: 'Daily classwork, homework, and test schedules will appear here.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: diary.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final d = diary[idx];
                            final subject = (d['subject'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Subject';
                            final teacher = (d['teacher'] as Map<String, dynamic>?)?['fullName']?.toString() ?? '';
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(subject, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
                                      Text(formatDate(d['date']), style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
                                    ],
                                  ),
                                  if (teacher.isNotEmpty)
                                    Text('Teacher: $teacher', style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary)),
                                  const Divider(height: 16),
                                  if (d['classwork'] != null && d['classwork'].toString().isNotEmpty)
                                    _DiaryLine(label: 'Classwork', text: d['classwork'].toString()),
                                  if (d['homework'] != null && d['homework'].toString().isNotEmpty)
                                    _DiaryLine(label: 'Homework', text: d['homework'].toString()),
                                  if (d['testSchedule'] != null && d['testSchedule'].toString().isNotEmpty)
                                    _DiaryLine(label: 'Test Schedule', text: d['testSchedule'].toString()),
                                  if (d['instructions'] != null && d['instructions'].toString().isNotEmpty)
                                    _DiaryLine(label: 'Instructions', text: d['instructions'].toString()),
                                ],
                              ),
                            );
                          },
                        ),
                ),

                // 3. Exam Results & Report Cards Tab
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: groupedExams.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.grading_outlined,
                              title: 'No Published Exam Results',
                              subtitle: 'Published examination results and PDF report cards will appear here.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: groupedExams.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (context, idx) {
                            final group = groupedExams[idx];
                            final exam = group['exam'] as Map<String, dynamic>;
                            final list = group['results'] as List<Map<String, dynamic>>;
                            final totalMarks = list.fold<double>(
                              0,
                              (sum, r) => sum + (double.tryParse(r['totalMarks']?.toString() ?? '0') ?? 0),
                            );
                            final obtained = list.fold<double>(
                              0,
                              (sum, r) => sum + (double.tryParse(r['obtainedMarks']?.toString() ?? '0') ?? 0),
                            );
                            final overallPct = totalMarks > 0 ? (obtained / totalMarks) * 100 : 0.0;

                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              exam['name']?.toString() ?? 'Examination',
                                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                                            ),
                                            Text(
                                              '${exam['examType']} · Overall: ${overallPct.toStringAsFixed(1)}%',
                                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                            ),
                                          ],
                                        ),
                                      ),
                                      if (studentId != null)
                                        OutlinedButton.icon(
                                          onPressed: () async {
                                            final url = provider.api.reportCardPdfUrl(exam['id'] as int, studentId);
                                            await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                                          },
                                          icon: const Icon(Icons.picture_as_pdf_outlined, size: 16),
                                          label: const Text('Report Card'),
                                        ),
                                    ],
                                  ),
                                  const Divider(height: 18),
                                  ...list.map((r) {
                                    final subName = ((r['examSubject'] as Map<String, dynamic>?)?['subject']
                                            as Map<String, dynamic>?)?['name']
                                        ?.toString() ??
                                        'Subject';
                                    return Padding(
                                      padding: const EdgeInsets.only(bottom: 8),
                                      child: Row(
                                        children: [
                                          Expanded(
                                            child: Text(subName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                                          ),
                                          Text(
                                            '${r['obtainedMarks']}/${r['totalMarks']} (${r['percentage']}%)',
                                            style: const TextStyle(fontSize: 12.5),
                                          ),
                                          const SizedBox(width: 8),
                                          StatusBadge(status: r['grade']?.toString() ?? '-'),
                                        ],
                                      ),
                                    );
                                  }),
                                ],
                              ),
                            );
                          },
                        ),
                ),

                // 4. Complaints & Behavioral Remarks Tab
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: complaints.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.verified_user_outlined,
                              title: 'No Complaints Logged',
                              subtitle: 'Great news! There are no behavioral or academic complaints for this student.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: complaints.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final c = complaints[idx];
                            final cat = (c['category'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Remark';
                            final teacher = (c['teacher'] as Map<String, dynamic>?)?['fullName']?.toString() ?? 'Teacher';
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(cat, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.error)),
                                      StatusBadge(status: c['status']?.toString() ?? 'OPEN'),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'By $teacher · ${formatDate(c['date'])}',
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(c['description']?.toString() ?? '', style: const TextStyle(fontSize: 13)),
                                ],
                              ),
                            );
                          },
                        ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCol extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _StatCol({required this.label, required this.value, required this.color});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: color)),
        const SizedBox(height: 2),
        Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
      ],
    );
  }
}

class _DiaryLine extends StatelessWidget {
  final String label;
  final String text;

  const _DiaryLine({required this.label, required this.text});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: RichText(
        text: TextSpan(
          style: const TextStyle(fontSize: 13, color: AppColors.textPrimary),
          children: [
            TextSpan(text: '$label: ', style: const TextStyle(fontWeight: FontWeight.w700)),
            TextSpan(text: text),
          ],
        ),
      ),
    );
  }
}
