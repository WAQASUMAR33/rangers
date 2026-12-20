import React, { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, Card, ActivityIndicator, HelperText } from 'react-native-paper';
import { useParent } from '../context/ParentContext';
import { mobileApi } from '../services/api';

export function SplashScreen() {
  return (
    <View style={styles.center}>
      <Text variant="headlineMedium" style={{ color: '#163A6B', fontWeight: '700', marginBottom: 8 }}>
        Rangers School
      </Text>
      <Text variant="bodyMedium" style={{ color: '#52606D', marginBottom: 20 }}>
        Parent Mobile Portal
      </Text>
      <ActivityIndicator size="large" color="#163A6B" />
    </View>
  );
}

export function LoginScreen({ navigation }) {
  const { signIn } = useParent();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="headlineSmall" style={styles.title}>Rangers School Parent</Text>
          <Text variant="bodySmall" style={styles.subtitle}>Sign in with your parent account</Text>

          <TextInput
            label="Email Address"
            mode="outlined"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
          />
          <TextInput
            label="Password"
            mode="outlined"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
          {error ? <HelperText type="error">{error}</HelperText> : null}
          <Button mode="contained" onPress={onLogin} loading={loading} disabled={loading} style={styles.btn}>
            Sign In
          </Button>
          <Button mode="text" onPress={() => navigation.navigate('ForgotPassword')}>
            Forgot Password?
          </Button>
        </Card.Content>
      </Card>
    </KeyboardAvoidingView>
  );
}

export function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setLoading(true);
    try {
      const res = await mobileApi.forgotPassword(email.trim());
      setMsg(res.data?.message || 'Reset instructions sent.');
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleLarge" style={styles.title}>Forgot Password</Text>
          <TextInput label="Registered Email" mode="outlined" autoCapitalize="none" value={email} onChangeText={setEmail} style={styles.input} />
          {msg ? <Text style={{ marginBottom: 12, color: '#1E6F5C' }}>{msg}</Text> : null}
          <Button mode="contained" onPress={onSubmit} loading={loading} style={styles.btn}>
            Request Reset
          </Button>
          <Button mode="text" onPress={() => navigation.goBack()}>Back to Login</Button>
        </Card.Content>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F7FA' },
  container: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F5F7FA' },
  card: { borderRadius: 12 },
  title: { fontWeight: '700', color: '#163A6B', textAlign: 'center', marginBottom: 4 },
  subtitle: { color: '#52606D', textAlign: 'center', marginBottom: 20 },
  input: { marginBottom: 14 },
  btn: { marginTop: 6, marginBottom: 8 },
});
