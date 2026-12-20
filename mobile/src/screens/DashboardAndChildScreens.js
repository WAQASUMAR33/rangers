import React from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Card, Text, Button, Chip, List, ActivityIndicator } from 'react-native-paper';
import dayjs from 'dayjs';
import { useParent } from '../context/ParentContext';

export function ParentDashboardScreen({ navigation }) {
  const { dashboard, loadingDashboard, refreshDashboard } = useParent();
  if (loadingDashboard || !dashboard) {
    return <ActivityIndicator style={{ marginTop: 60 }} size="large" />;
  }
  const { selectedChild, summary } = dashboard;

  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleLarge" style={{ fontWeight: '700', color: '#163A6B' }}>
            {selectedChild?.fullName}
          </Text>
          <Text variant="bodyMedium" style={{ color: '#52606D', marginBottom: 10 }}>
            {selectedChild?.class?.name} – Section {selectedChild?.section?.name} · {selectedChild?.admissionNumber}
          </Text>
          <View style={styles.row}>
            <Button mode="outlined" compact onPress={() => navigation.navigate('ChildSelection')}>
              Switch Child
            </Button>
            <Button mode="outlined" compact onPress={() => navigation.navigate('ChildProfile')}>
              Profile
            </Button>
            <Button mode="text" compact onPress={refreshDashboard}>Refresh</Button>
          </View>
        </Card.Content>
      </Card>

      <View style={styles.grid}>
        <Card style={styles.kpi} onPress={() => navigation.navigate('FeeVouchers')}>
          <Card.Content>
            <Text variant="labelSmall">OUTSTANDING FEES</Text>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: '#C27803', marginTop: 4 }}>
              PKR {Number(summary?.outstandingBalance || 0).toLocaleString()}
            </Text>
            <Text variant="bodySmall">{summary?.pendingVouchersCount || 0} pending</Text>
          </Card.Content>
        </Card>
        <Card style={styles.kpi} onPress={() => navigation.navigate('Attendance')}>
          <Card.Content>
            <Text variant="labelSmall">ATTENDANCE</Text>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: '#1B7F4B', marginTop: 4 }}>
              {summary?.attendance?.percentage ?? 100}%
            </Text>
            <Text variant="bodySmall">Present: {summary?.attendance?.present || 0}</Text>
          </Card.Content>
        </Card>
      </View>

      <Card style={styles.card}>
        <Card.Title title="Quick Modules" />
        <Card.Content>
          {[
            ['Fee Vouchers & Pay Online', 'FeeVouchers'],
            ['Payment History & Receipts', 'PaymentHistory'],
            ['Attendance History', 'Attendance'],
            ['Daily Class Diary', 'DailyDiary'],
            ['Homework Assignments', 'Homework'],
            ['Teacher Complaints', 'Complaints'],
            ['Examination Results', 'ExamResults'],
            ['Report Cards (PDF)', 'ReportCards'],
            ['School Circulars', 'Circulars'],
            ['Notifications', 'Notifications'],
          ].map(([label, screen]) => (
            <List.Item
              key={screen}
              title={label}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => navigation.navigate(screen)}
            />
          ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

export function ChildSelectionScreen({ navigation }) {
  const { childrenList, selectedChildId, selectChild } = useParent();
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {childrenList.map((child) => (
        <Card key={child.id} style={styles.card}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text variant="titleMedium" style={{ fontWeight: '700' }}>{child.fullName}</Text>
              {child.id === selectedChildId && <Chip compact>Active</Chip>}
            </View>
            <Text variant="bodySmall" style={{ color: '#52606D', marginVertical: 4 }}>
              {child.class?.name} – Section {child.section?.name} · {child.category?.name}
            </Text>
            <Button
              mode={child.id === selectedChildId ? 'contained' : 'outlined'}
              onPress={async () => {
                await selectChild(child.id);
                navigation.goBack();
              }}
              style={{ marginTop: 8 }}
            >
              {child.id === selectedChildId ? 'Selected' : 'Select Child'}
            </Button>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function ChildProfileScreen() {
  const { dashboard } = useParent();
  const c = dashboard?.selectedChild;
  if (!c) return null;
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Title title={c.fullName} subtitle={`Admission #: ${c.admissionNumber}`} />
        <Card.Content>
          <List.Item title="Father Name" description={c.fatherName} />
          <List.Item title="Class & Section" description={`${c.class?.name} - Section ${c.section?.name}`} />
          <List.Item title="Student Category" description={c.category?.name} />
          <List.Item title="Date of Birth" description={dayjs(c.dateOfBirth).format('DD MMM YYYY')} />
          <List.Item title="Blood Group" description={c.bloodGroup || 'N/A'} />
          <List.Item title="Status" description={c.admissionStatus} />
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F5F7FA' },
  pad: { padding: 14 },
  card: { marginBottom: 14, borderRadius: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpi: { flex: 1, borderRadius: 10 },
});
