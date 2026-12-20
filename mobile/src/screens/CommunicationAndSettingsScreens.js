import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Card, Text, Button, List } from 'react-native-paper';
import dayjs from 'dayjs';
import { useParent } from '../context/ParentContext';

export function CircularsScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.circulars || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((c) => (
        <Card key={c.id} style={styles.card}>
          <Card.Title title={c.title} subtitle={`${c.category} · ${dayjs(c.publishedAt).format('DD MMM YYYY')}`} />
          <Card.Content><Text>{c.content}</Text></Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function NotificationsScreen() {
  const { dashboard } = useParent();
  const list = dashboard?.notifications || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {list.map((n) => (
        <Card key={n.id} style={styles.card}>
          <Card.Title title={n.title} subtitle={dayjs(n.createdAt).format('DD MMM YYYY, hh:mm A')} />
          <Card.Content><Text>{n.message}</Text></Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function ProfileSettingsScreen() {
  const { user, signOut } = useParent();
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Title title={user?.fullName || 'Parent'} subtitle={user?.email} />
        <Card.Content>
          <List.Item title="Role" description={user?.roleDisplayName || user?.role} />
          <List.Item title="Phone" description={user?.phone || 'N/A'} />
          <Button mode="contained" buttonColor="#C62828" onPress={signOut} style={{ marginTop: 16 }}>
            Logout
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F5F7FA' },
  pad: { padding: 14 },
  card: { marginBottom: 12, borderRadius: 10 },
});
