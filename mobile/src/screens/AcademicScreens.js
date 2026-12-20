import React from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Card, Text, Chip, Button } from 'react-native-paper';
import * as WebBrowser from 'expo-web-browser';
import dayjs from 'dayjs';
import { useParent } from '../context/ParentContext';
import { API_BASE_URL } from '../services/api';

export function AttendanceScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.attendance || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((a) => (
        <Card key={a.id} style={styles.card}>
          <Card.Content style={styles.rowBetween}>
            <Text>{dayjs(a.date).format('DD MMM YYYY')}</Text>
            <Chip compact>{a.status}</Chip>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function DailyDiaryScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.diary || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((d) => (
        <Card key={d.id} style={styles.card}>
          <Card.Title title={d.subject?.name} subtitle={`${dayjs(d.date).format('DD MMM YYYY')} · ${d.teacher?.fullName}`} />
          <Card.Content>
            {d.classwork ? <Text>Classwork: {d.classwork}</Text> : null}
            {d.homework ? <Text style={{ marginTop: 4 }}>Homework: {d.homework}</Text> : null}
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function HomeworkScreen() {
  const { dashboard } = useParent();
  const list = (dashboard?.diary || []).filter((d) => Boolean(d.homework));
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((d) => (
        <Card key={d.id} style={styles.card}>
          <Card.Title title={d.subject?.name} subtitle={dayjs(d.date).format('DD MMM YYYY')} />
          <Card.Content><Text>{d.homework}</Text></Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function ComplaintsScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.complaints || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((c) => (
        <Card key={c.id} style={styles.card}>
          <Card.Title title={c.category?.name} subtitle={`${dayjs(c.date).format('DD MMM YYYY')} · ${c.teacher?.fullName}`} />
          <Card.Content><Text>{c.description}</Text></Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function ExamResultsScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.examResults || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((r) => (
        <Card key={r.id} style={styles.card}>
          <Card.Content style={styles.rowBetween}>
            <View>
              <Text variant="titleSmall" style={{ fontWeight: '700' }}>{r.examSubject?.subject?.name}</Text>
              <Text variant="bodySmall">{r.exam?.name} · {r.obtainedMarks}/{r.totalMarks} ({Number(r.percentage).toFixed(1)}%)</Text>
            </View>
            <Chip compact>{r.grade}</Chip>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function ReportCardsScreen() {
  const { dashboard } = useParent();
  const child = dashboard?.selectedChild;
  const exams = [...new Map((dashboard?.examResults || []).map((r) => [r.examId, r.exam])).values()];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {exams.map((ex) => (
        <Card key={ex.id} style={styles.card}>
          <Card.Title title={ex.name} subtitle={ex.examType} />
          <Card.Content>
            <Button
              mode="contained"
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/api/exams/${ex.id}/report-card?studentId=${child.id}`)}
            >
              View / Download Report Card PDF
            </Button>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F5F7FA' },
  pad: { padding: 14 },
  card: { marginBottom: 12, borderRadius: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
