'use client';

import React from 'react';
import { Box, Paper, TextField, InputAdornment, Stack } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import SearchIcon from '@mui/icons-material/Search';

export default function DataTable({
  rows = [],
  columns = [],
  loading = false,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filterSlot = null,
  pageSize = 15,
  getRowId,
  autoHeight = true,
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 0,
        overflow: 'hidden',
        bgcolor: '#FFFFFF',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 14px rgba(15, 23, 42, 0.025)',
      }}
    >
      {(onSearchChange || filterSlot) && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          sx={{
            px: 2.5,
            py: 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: '#FAFCFF',
          }}
        >
          {onSearchChange && (
            <TextField
              size="small"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              sx={{ minWidth: { xs: '100%', sm: 300 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}
          {filterSlot && <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>{filterSlot}</Box>}
        </Stack>
      )}
      <Box sx={{ width: '100%', minHeight: 380 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          getRowId={getRowId}
          autoHeight={autoHeight}
          rowHeight={54}
          columnHeaderHeight={46}
          disableRowSelectionOnClick
          pageSizeOptions={[10, 15, 25, 50]}
          initialState={{
            pagination: { paginationModel: { pageSize } },
          }}
          sx={{
            border: 0,
            '& .MuiDataGrid-columnHeaders': {
              backgroundColor: '#F8FAFC',
              borderBottom: '1px solid #E2E8F0',
            },
            '& .MuiDataGrid-columnHeaderTitle': {
              fontWeight: 700,
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: '#475569',
            },
            '& .MuiDataGrid-row': {
              transition: 'background-color 0.14s ease',
              '&:hover': {
                backgroundColor: '#F8FAFC',
              },
            },
            '& .MuiDataGrid-cell': {
              borderColor: '#F1F5F9',
              display: 'flex',
              alignItems: 'center',
              fontSize: '0.86rem',
            },
            '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': {
              outline: 'none',
            },
            '& .MuiDataGrid-footerContainer': {
              borderTop: '1px solid #E2E8F0',
              bgcolor: '#FAFCFF',
            },
          }}
        />
      </Box>
    </Paper>
  );
}
