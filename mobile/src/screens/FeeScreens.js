import React, { useState, useEffect } from 'react';
import { ScrollView, View, StyleSheet, Alert } from 'react-native';
import { Card, Text, Button, Chip, RadioButton, Divider } from 'react-native-paper';
import * as WebBrowser from 'expo-web-browser';
import dayjs from 'dayjs';
import { useParent } from '../context/ParentContext';
import { API_BASE_URL, mobileApi } from '../services/api';

export function FeeVouchersScreen({ navigation }) {
  const { dashboard } = useParent();
  const vouchers = dashboard?.vouchers || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {vouchers.map((v) => (
        <Card key={v.id} style={styles.card} onPress={() => navigation.navigate('VoucherDetails', { voucher: v })}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text variant="titleMedium" style={{ fontWeight: '700' }}>{v.voucherNumber}</Text>
              <Chip compact>{v.status}</Chip>
            </View>
            <Text variant="bodySmall" style={{ color: '#52606D', marginTop: 4 }}>
              Month: {v.billingMonth} · Due: {dayjs(v.dueDate).format('DD MMM YYYY')}
            </Text>
            <Text variant="titleSmall" style={{ marginTop: 6, color: '#163A6B' }}>
              Balance: PKR {Number(v.balanceAmount).toLocaleString()}
            </Text>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function VoucherDetailsScreen({ route, navigation }) {
  const { voucher } = route.params || {};
  if (!voucher) return null;
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Title title={voucher.voucherNumber} subtitle={`Billing Month: ${voucher.billingMonth}`} />
        <Card.Content>
          {(voucher.items || []).map((it) => (
            <View key={it.id} style={styles.rowBetween}>
              <Text>{it.description}</Text>
              <Text>PKR {Number(it.amount).toLocaleString()}</Text>
            </View>
          ))}
          <Divider style={{ marginVertical: 10 }} />
          <Text>Discount: - PKR {Number(voucher.discountAmount).toLocaleString()}</Text>
          <Text>Late Fee: PKR {Number(voucher.lateFeeAmount).toLocaleString()}</Text>
          <Text variant="titleMedium" style={{ fontWeight: '700', marginTop: 6 }}>
            Balance Due: PKR {Number(voucher.balanceAmount).toLocaleString()}
          </Text>
          <View style={{ marginTop: 16, gap: 10 }}>
            <Button
              mode="outlined"
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/api/fees/vouchers/${voucher.id}/pdf`)}
            >
              Download 3-Part Voucher PDF
            </Button>
            {voucher.status !== 'PAID' && Number(voucher.balanceAmount) > 0 && (
              <Button mode="contained" onPress={() => navigation.navigate('OnlinePayment', { voucher })}>
                Pay Online Now
              </Button>
            )}
          </View>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

export function OnlinePaymentScreen({ route, navigation }) {
  const { voucher } = route.params || {};
  const { refreshDashboard } = useParent();
  const [gateways, setGateways] = useState([]);
  const [selected, setSelected] = useState('SANDBOX');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    mobileApi.getGateways().then((res) => {
      const list = res.data || [];
      setGateways(list);
      if (list[0]) setSelected(list[0].code);
    });
  }, []);

  const handlePay = async () => {
    setLoading(true);
    try {
      const txRes = await mobileApi.createOnlinePayment(voucher.id, selected, Number(voucher.balanceAmount));
      const completeRes = await mobileApi.completeSandboxPayment(txRes.data.transactionRef, 'SUCCESS');
      await refreshDashboard();
      Alert.alert('Payment Confirmed', `Receipt #${completeRes.data.receiptNumber} generated.`);
      navigation.navigate('PaymentHistory');
    } catch (err) {
      Alert.alert('Payment Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Title title="Select Payment Gateway" subtitle={`Payable: PKR ${Number(voucher?.balanceAmount || 0).toLocaleString()}`} />
        <Card.Content>
          <RadioButton.Group value={selected} onValueChange={setSelected}>
            {gateways.map((gw) => (
              <RadioButton.Item key={gw.code} label={`${gw.name} (${gw.mode})`} value={gw.code} />
            ))}
          </RadioButton.Group>
          <Button mode="contained" onPress={handlePay} loading={loading} style={{ marginTop: 14 }}>
            Confirm & Pay Securely
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

export function PaymentHistoryScreen({ navigation }) {
  const { dashboard } = useParent();
  const payments = dashboard?.payments || [];
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      {payments.map((p) => (
        <Card key={p.id} style={styles.card} onPress={() => navigation.navigate('DigitalReceipts', { payment: p })}>
          <Card.Content>
            <View style={styles.rowBetween}>
              <Text variant="titleSmall" style={{ fontWeight: '700' }}>{p.receipt?.receiptNumber || 'Receipt'}</Text>
              <Text style={{ color: '#1B7F4B', fontWeight: '700' }}>PKR {Number(p.amount).toLocaleString()}</Text>
            </View>
            <Text variant="bodySmall" style={{ color: '#52606D', marginTop: 4 }}>
              {p.paymentMethod} · {dayjs(p.paymentDate).format('DD MMM YYYY')}
            </Text>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );
}

export function DigitalReceiptsScreen({ route }) {
  const { dashboard } = useParent();
  const payment = route.params?.payment || dashboard?.payments?.[0];
  if (!payment) {
    return (
      <View style={styles.pad}>
        <Text>No digital receipts available yet.</Text>
      </View>
    );
  }
  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.pad}>
      <Card style={styles.card}>
        <Card.Title title={`Receipt ${payment.receipt?.receiptNumber || ''}`} subtitle={dayjs(payment.paymentDate).format('DD MMM YYYY')} />
        <Card.Content>
          <Text>Voucher: {payment.voucher?.voucherNumber}</Text>
          <Text>Method: {payment.paymentMethod}</Text>
          <Text variant="titleMedium" style={{ marginVertical: 10 }}>Amount Paid: PKR {Number(payment.amount).toLocaleString()}</Text>
          {payment.receipt && (
            <Button
              mode="contained"
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/api/fees/receipts/${payment.receipt.id}/pdf`)}
            >
              Download PDF Receipt
            </Button>
          )}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F5F7FA' },
  pad: { padding: 14 },
  card: { marginBottom: 12, borderRadius: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
