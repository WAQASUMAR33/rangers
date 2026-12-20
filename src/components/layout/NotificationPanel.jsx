'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Popover,
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemText,
  Divider,
  Button,
  Chip,
  Stack,
} from '@mui/material';
import dayjs from 'dayjs';

export default function NotificationPanel({ anchorEl, open, onClose, onUnreadCountChange }) {
  const [notifications, setNotifications] = useState([]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications?limit=15', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        const items = json.data?.items || [];
        setNotifications(items);
        if (onUnreadCountChange) {
          onUnreadCountChange(json.data?.unreadCount || 0);
        }
      }
    } catch {
      // ignore transient errors
    }
  }, [onUnreadCountChange]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, open]);

  const markAsRead = async (id) => {
    await fetch(`/api/notifications/${id}/read`, { method: 'PUT', credentials: 'include' });
    fetchNotifications();
  };

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { width: 360, maxHeight: 460 } } }}
    >
      <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="subtitle1">Notifications</Typography>
        <Button size="small" onClick={fetchNotifications}>
          Refresh
        </Button>
      </Box>
      <Divider />
      <List disablePadding sx={{ maxHeight: 360, overflowY: 'auto' }}>
        {notifications.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No notifications yet.
            </Typography>
          </Box>
        ) : (
          notifications.map((n) => (
            <React.Fragment key={n.id}>
              <ListItemButton
                onClick={() => !n.isRead && markAsRead(n.id)}
                sx={{ bgcolor: n.isRead ? 'transparent' : 'action.hover', alignItems: 'flex-start' }}
              >
                <ListItemText
                  primary={
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Typography variant="subtitle2" noWrap>
                        {n.title}
                      </Typography>
                      {!n.isRead && <Chip label="New" size="small" color="primary" sx={{ height: 18 }} />}
                    </Stack>
                  }
                  secondary={
                    <>
                      <Typography variant="body2" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                        {n.message}
                      </Typography>
                      <Typography variant="caption" color="text.disabled">
                        {dayjs(n.createdAt).format('DD MMM YYYY, hh:mm A')}
                      </Typography>
                    </>
                  }
                />
              </ListItemButton>
              <Divider />
            </React.Fragment>
          ))
        )}
      </List>
    </Popover>
  );
}
