'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  Stack,
  InputAdornment,
  IconButton,
  Divider,
  Chip,
  Paper,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import FamilyRestroomOutlinedIcon from '@mui/icons-material/FamilyRestroomOutlined';
import LoginIcon from '@mui/icons-material/Login';
import { useAuth } from '@/hooks/useAuth';

const QUICK_ACCOUNTS = [
  {
    role: 'Head Office',
    name: 'Rangers School Super Admin (All Campuses)',
    email: 'admin@rangersschool.edu.pk',
    password: 'ChangeMe@Admin123',
    color: 'primary',
    icon: 'admin',
  },
  {
    role: 'Head Office',
    name: 'Head Office Director',
    email: 'headoffice@rangersschool.edu.pk',
    password: 'ChangeMe@Admin123',
    color: 'primary',
    icon: 'admin',
  },
  {
    role: 'Campus Admin',
    name: 'Main Campus Principal (MBD-MAIN)',
    email: 'main.campus@rangersschool.edu.pk',
    password: 'ChangeMe@Admin123',
    color: 'warning',
    icon: 'admin',
  },
  {
    role: 'Campus Admin',
    name: 'Girls Wing Principal (MBD-GIRLS)',
    email: 'girls.campus@rangersschool.edu.pk',
    password: 'ChangeMe@Admin123',
    color: 'warning',
    icon: 'admin',
  },
  {
    role: 'Teacher',
    name: 'Ayesha Siddiqui',
    email: 'ayesha.teacher@rangersschool.edu.pk',
    password: 'ChangeMe@Teacher123',
    color: 'secondary',
    icon: 'teacher',
  },
  {
    role: 'Parent',
    name: 'Imran Ahmed',
    email: 'imran.parent@rangersschool.edu.pk',
    password: 'ChangeMe@Parent123',
    color: 'info',
    icon: 'parent',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState(QUICK_ACCOUNTS[0].email);
  const [password, setPassword] = useState(QUICK_ACCOUNTS[0].password);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLogin = async (loginEmail, loginPassword) => {
    setError('');
    setLoading(true);
    try {
      const user = await login(loginEmail, loginPassword);
      if (user.role === 'TEACHER') {
        router.push('/teacher/dashboard');
      } else if (user.role === 'PARENT') {
        router.push('/parent/dashboard');
      } else {
        router.push('/admin/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  const handleSelectAccount = (account, autoSubmit = false) => {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
    if (autoSubmit) {
      performLogin(account.email, account.password);
    }
  };

  const renderRoleIcon = (type) => {
    if (type === 'admin') return <AdminPanelSettingsOutlinedIcon fontSize="small" />;
    if (type === 'teacher') return <PersonOutlineIcon fontSize="small" />;
    return <FamilyRestroomOutlinedIcon fontSize="small" />;
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        width: '100%',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: { xs: 2, sm: 4 },
        backgroundImage: 'url(/assets/login-campus.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          bgcolor: 'rgba(15, 41, 74, 0.42)',
        },
      }}
    >
      <Card
        sx={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 480,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
          borderRadius: 0,
          bgcolor: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.5)',
        }}
      >
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack direction="row" alignItems="center" spacing={1.75} sx={{ mb: 2.5 }}>
            <Box
              component="img"
              src="/logos/rangers-logo.png"
              alt="Rangers Public School & College Logo"
              sx={{ width: 58, height: 58, objectFit: 'contain', flexShrink: 0 }}
            />
            <Box>
              <Typography variant="h4" color="text.primary" sx={{ lineHeight: 1.15 }}>
                Login
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Rangers Public School &amp; College
              </Typography>
            </Box>
          </Stack>

            {error && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 0 }}>
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField
                  label="Email Address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  fullWidth
                  autoFocus
                  placeholder="name@rangersschool.edu.pk"
                />
                <TextField
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  fullWidth
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                            {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Link href="/forgot-password" style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0F294A', textDecoration: 'none' }}>
                    Forgot password?
                  </Link>
                </Box>
                <Button type="submit" variant="contained" size="large" fullWidth disabled={loading} sx={{ py: 1.25, borderRadius: 0 }}>
                  {loading ? 'Signing in...' : 'Sign In to Portal'}
                </Button>
              </Stack>
            </form>

            <Divider sx={{ my: 2.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                Quick Account Login
              </Typography>
            </Divider>

            <Stack spacing={1}>
              {QUICK_ACCOUNTS.map((acc) => {
                const isSelected = email === acc.email;
                return (
                  <Paper
                    key={acc.email}
                    variant="outlined"
                    onClick={() => handleSelectAccount(acc, false)}
                    sx={{
                      p: 1.25,
                      borderRadius: 0,
                      cursor: 'pointer',
                      borderColor: isSelected ? 'primary.main' : 'divider',
                      bgcolor: isSelected ? 'rgba(15, 41, 74, 0.05)' : 'background.paper',
                      transition: 'background-color 0.15s, border-color 0.15s',
                      '&:hover': {
                        borderColor: 'primary.main',
                        bgcolor: 'rgba(15, 41, 74, 0.04)',
                      },
                    }}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            flexShrink: 0,
                            borderRadius: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: isSelected ? 'primary.main' : 'action.hover',
                            color: isSelected ? '#FFFFFF' : 'primary.main',
                          }}
                        >
                          {renderRoleIcon(acc.icon)}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" alignItems="center" spacing={0.75}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.82rem' }} noWrap>
                              {acc.name}
                            </Typography>
                            <Chip
                              label={acc.role}
                              size="small"
                              color={acc.color}
                              variant={isSelected ? 'filled' : 'outlined'}
                              sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700, borderRadius: 0 }}
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.73rem' }} noWrap>
                            {acc.email} &nbsp;|&nbsp; {acc.password}
                          </Typography>
                        </Box>
                      </Stack>
                      <Button
                        size="small"
                        variant={isSelected ? 'contained' : 'outlined'}
                        disabled={loading}
                        endIcon={<LoginIcon sx={{ fontSize: '0.9rem !important' }} />}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectAccount(acc, true);
                        }}
                        sx={{ flexShrink: 0, px: 1.25, py: 0.4, fontSize: '0.72rem', borderRadius: 0 }}
                      >
                        Login
                      </Button>
                    </Stack>
                  </Paper>
                );
              })}
            </Stack>

            <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mt: 2 }}>
              Protected by encrypted sessions & role-based server authorization
            </Typography>
          </CardContent>
        </Card>
    </Box>
  );
}
