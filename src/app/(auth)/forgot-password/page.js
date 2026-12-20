'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Box, Card, CardContent, Typography, TextField, Button, Alert, Stack } from '@mui/material';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState('REQUEST'); // REQUEST | RESET
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setMessage(json.data.message);
      if (json.data.resetToken) {
        setToken(json.data.resetToken);
      }
      setStep('RESET');
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setMessage(json.data.message);
    } catch (err) {
      setError(err.message || 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 430 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" gutterBottom>
            Password Recovery
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {step === 'REQUEST'
              ? 'Enter your registered email address to request a password reset token.'
              : 'Enter the reset token and your new password.'}
          </Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

          {step === 'REQUEST' ? (
            <form onSubmit={handleRequest}>
              <Stack spacing={2}>
                <TextField label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required fullWidth />
                <Button type="submit" variant="contained" disabled={loading} fullWidth>
                  {loading ? 'Sending...' : 'Request Reset Token'}
                </Button>
              </Stack>
            </form>
          ) : (
            <form onSubmit={handleReset}>
              <Stack spacing={2}>
                <TextField label="Reset Token" value={token} onChange={(e) => setToken(e.target.value)} required fullWidth />
                <TextField label="New Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required fullWidth helperText="Minimum 8 characters" />
                <Button type="submit" variant="contained" disabled={loading} fullWidth>
                  {loading ? 'Updating...' : 'Reset Password'}
                </Button>
              </Stack>
            </form>
          )}

          <Box sx={{ mt: 2.5, textAlign: 'center' }}>
            <Link href="/login" style={{ fontSize: '0.85rem', color: '#163A6B', textDecoration: 'none' }}>
              Back to Sign In
            </Link>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
