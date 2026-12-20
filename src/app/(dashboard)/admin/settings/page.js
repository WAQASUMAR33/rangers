'use client';

import React, { useEffect, useState } from 'react';
import { Box, Card, CardContent, Typography, Grid2 as Grid, TextField, Button, Alert, Snackbar } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState } from '@/components/common/StateViews';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetch('/api/settings', { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        setSettings(json.data || []);
        setLoading(false);
      });
  }, []);

  const updateValue = (key, value) => {
    setSettings((prev) => prev.map((s) => (s.key === key ? { ...s, value } : s)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ settings }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      setToast({ open: true, message: 'School settings updated successfully', severity: 'success' });
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState rows={6} />;

  const groups = ['SCHOOL', 'FINANCIAL', 'ACADEMIC', 'GENERAL'];

  return (
    <Box>
      <PageHeader
        title="System & School Settings"
        subtitle="Configure Rangers School profile, financial prefixes, partial payments, and academic criteria"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Settings' }]}
        action={
          <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        }
      />

      {groups.map((grp) => {
        const items = settings.filter((s) => s.group === grp);
        if (items.length === 0) return null;
        return (
          <Card key={grp} sx={{ mb: 2.5 }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>{grp} SETTINGS</Typography>
              <Grid container spacing={2}>
                {items.map((item) => (
                  <Grid size={{ xs: 12, md: 6 }} key={item.key}>
                    <TextField
                      label={item.key.replace(/_/g, ' ').toUpperCase()}
                      helperText={item.description || ''}
                      value={item.value}
                      onChange={(e) => updateValue(item.key, e.target.value)}
                      fullWidth
                      size="small"
                    />
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        );
      })}

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
