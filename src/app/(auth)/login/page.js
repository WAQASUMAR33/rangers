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
  Grid2 as Grid,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import FamilyRestroomOutlinedIcon from '@mui/icons-material/FamilyRestroomOutlined';
import LoginIcon from '@mui/icons-material/Login';
import { useAuth } from '@/hooks/useAuth';

const QUICK_ACCOUNTS = [
  {
    role: 'Head Office',
    name: 'Super Admin',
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
    name: 'Main Campus',
    email: 'main.campus@rangersschool.edu.pk',
    password: 'ChangeMe@Admin123',
    color: 'warning',
    icon: 'admin',
  },
  {
    role: 'Campus Admin',
    name: 'Girls Wing Campus',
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

const glassInputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 0,
    bgcolor: 'rgba(255, 255, 255, 0.16)',
    color: '#FFFFFF',
    backdropFilter: 'blur(6px)',
    transition: 'background-color 0.2s ease, border-color 0.2s ease',
    '& input': {
      color: '#FFFFFF',
      '&::placeholder': { color: 'rgba(255, 255, 255, 0.7)', opacity: 1 },
    },
    '& fieldset': {
      borderColor: 'rgba(255, 255, 255, 0.45)',
    },
    '&:hover': {
      bgcolor: 'rgba(255, 255, 255, 0.24)',
      '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.8)' },
    },
    '&.Mui-focused': {
      bgcolor: 'rgba(255, 255, 255, 0.28)',
      '& fieldset': { borderColor: '#FFFFFF', borderWidth: 1.5 },
    },
  },
  '& .MuiInputLabel-root': {
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: 600,
    '&.Mui-focused': { color: '#FFFFFF' },
  },
};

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
    if (type === 'admin') return <AdminPanelSettingsOutlinedIcon sx={{ fontSize: 17 }} />;
    if (type === 'teacher') return <PersonOutlineIcon sx={{ fontSize: 17 }} />;
    return <FamilyRestroomOutlinedIcon sx={{ fontSize: 17 }} />;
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
        p: { xs: 2, sm: 3.5 },
        backgroundImage: 'url(/assets/login-campus.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          bgcolor: 'rgba(8, 22, 42, 0.45)',
        },
      }}
    >
      <Card
        sx={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 480,
          borderRadius: 0,
          bgcolor: 'transparent',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.35)',
          borderTop: '3px solid rgba(255, 255, 255, 0.85)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
        }}
      >
        <CardContent sx={{ p: { xs: 2.75, sm: 3.75 } }}>
          {/* Centered Institutional Crest & Heading */}
          <Stack alignItems="center" textAlign="center" spacing={1} sx={{ mb: 2.75 }}>
            <Box
              sx={{
                p: 0.65,
                bgcolor: 'rgba(255, 255, 255, 0.9)',
                border: '1px solid rgba(255, 255, 255, 0.6)',
                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.25)',
              }}
            >
              <Box
                component="img"
                src="/logos/rangers-logo.png"
                alt="Rangers Public School & College Logo"
                sx={{ width: 64, height: 64, objectFit: 'contain', display: 'block' }}
              />
            </Box>
            <Box>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 800,
                  color: '#FFFFFF',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.15,
                  textShadow: '0 2px 8px rgba(0, 0, 0, 0.45)',
                }}
              >
                Login
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  display: 'block',
                  mt: 0.35,
                  fontWeight: 700,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: 'rgba(255, 255, 255, 0.9)',
                  textShadow: '0 1px 4px rgba(0, 0, 0, 0.45)',
                }}
              >
                Rangers Public School &amp; College · Mandi Bahauddin
              </Typography>
            </Box>
          </Stack>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 0 }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <Stack spacing={1.75}>
              <TextField
                label="Email Address"
                type="email"
                size="small"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                fullWidth
                autoFocus
                placeholder="name@rangersschool.edu.pk"
                sx={glassInputSx}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <EmailOutlinedIcon sx={{ fontSize: 18, color: 'rgba(255, 255, 255, 0.9)' }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                size="small"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                fullWidth
                sx={glassInputSx}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlinedIcon sx={{ fontSize: 18, color: 'rgba(255, 255, 255, 0.9)' }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small" sx={{ color: 'rgba(255, 255, 255, 0.9)' }}>
                          {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -0.5 }}>
                <Link
                  href="/forgot-password"
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#FFFFFF',
                    textDecoration: 'none',
                  }}
                >
                  Forgot password?
                </Link>
              </Box>
              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={loading}
                endIcon={<LoginIcon fontSize="small" />}
                sx={{
                  py: 1.2,
                  borderRadius: 0,
                  bgcolor: '#0F294A',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  boxShadow: '0 8px 20px rgba(15, 41, 74, 0.35)',
                  '&:hover': { bgcolor: '#0B1E38' },
                }}
              >
                {loading ? 'Signing in...' : 'Sign In to Portal'}
              </Button>
            </Stack>
          </form>

          <Divider sx={{ my: 2.25, '&::before, &::after': { borderColor: 'rgba(255, 255, 255, 0.35)' } }}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(255, 255, 255, 0.92)',
                fontSize: '0.68rem',
              }}
            >
              Quick Account Login
            </Typography>
          </Divider>

          <Grid container spacing={1}>
            {QUICK_ACCOUNTS.map((acc) => {
              const isSelected = email === acc.email;
              return (
                <Grid size={{ xs: 12, sm: 6 }} key={acc.email}>
                  <Paper
                    variant="outlined"
                    onClick={() => handleSelectAccount(acc, true)}
                    sx={{
                      p: 1.15,
                      borderRadius: 0,
                      cursor: loading ? 'wait' : 'pointer',
                      borderColor: isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.35)',
                      borderWidth: isSelected ? 1.5 : 1,
                      bgcolor: isSelected ? 'rgba(15, 41, 74, 0.65)' : 'rgba(255, 255, 255, 0.14)',
                      backdropFilter: 'blur(6px)',
                      transition: 'all 0.15s ease',
                      '&:hover': {
                        borderColor: '#FFFFFF',
                        bgcolor: 'rgba(15, 41, 74, 0.55)',
                      },
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Box
                        sx={{
                          width: 30,
                          height: 30,
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.2)',
                          color: isSelected ? '#0F294A' : '#FFFFFF',
                        }}
                      >
                        {renderRoleIcon(acc.icon)}
                      </Box>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                          variant="subtitle2"
                          noWrap
                          sx={{ fontWeight: 700, fontSize: '0.78rem', color: '#FFFFFF', lineHeight: 1.2 }}
                        >
                          {acc.name}
                        </Typography>
                        <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 0.3 }}>
                          <Chip
                            label={acc.role}
                            size="small"
                            sx={{
                              height: 16,
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              borderRadius: 0,
                              bgcolor: 'rgba(255, 255, 255, 0.22)',
                              color: '#FFFFFF',
                            }}
                          />
                        </Stack>
                      </Box>
                    </Stack>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>

          <Typography
            variant="caption"
            display="block"
            textAlign="center"
            sx={{ mt: 2, color: 'rgba(255, 255, 255, 0.85)', fontWeight: 600, fontSize: '0.7rem' }}
          >
            Click any role tile above for instant one-click login
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
