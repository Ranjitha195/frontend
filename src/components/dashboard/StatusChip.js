import React from 'react';
import { Chip, Tooltip } from '@mui/material';
import { format, isValid, parseISO } from 'date-fns';

const StatusChip = ({ status, expiryDate }) => {
  // Log incoming props for debugging
  console.log('StatusChip received:', { status, expiryDate });

  // Format expiry date for tooltip if available
  const expiryTooltip = (() => {
    if (!expiryDate) return null;
    const expiry = new Date(expiryDate);
    return isValid(expiry) ? `Expiry: ${format(expiry, 'MMM d, yyyy')}` : null;
  })();

  // If status is provided, use it directly
  if (status) {
    const statusMap = {
      // Standard statuses
      'active': { 
        label: 'Active', 
        color: 'success' 
      },
      'active_no_start_date': { 
        label: 'Active (No Start Date)', 
        color: 'info' 
      },
      'expiring_soon': { 
        label: (() => {
          if (!expiryDate) return 'Expiring Soon';
          const expiry = new Date(expiryDate);
          if (!isValid(expiry)) return 'Expiring Soon';
          const days = Math.ceil((expiry - new Date()) / (1000 * 60 * 60 * 24));
          return `Expires in ${days} day${days !== 1 ? 's' : ''}`;
        })(),
        color: 'warning' 
      },
      'expiring_soon_no_start_date': { 
        label: 'Expiring Soon (No Start Date)', 
        color: 'warning' 
      },
      'expired': { 
        label: 'Expired', 
        color: 'error' 
      },
      'expired_no_start_date': { 
        label: 'Expired (No Start Date)', 
        color: 'error' 
      },
      'expiry_unknown': { 
        label: 'Expiry Unknown', 
        color: 'default' 
      },
      'no_expiry_info': { 
        label: 'No Expiry Info', 
        color: 'default' 
      },
      'unknown': { 
        label: 'Unknown', 
        color: 'default' 
      },
      // Additional possible statuses that might come from backend
      'ok': {
        label: 'Active',
        color: 'success'
      },
      'valid': {
        label: 'Valid',
        color: 'success'
      },
      'invalid': {
        label: 'Invalid',
        color: 'error'
      },
      'perpetual': {
        label: 'Perpetual',
        color: 'success'
      },
      'trial': {
        label: 'Trial',
        color: 'warning'
      },
      'demo': {
        label: 'Demo',
        color: 'info'
      },
      'beta': {
        label: 'Beta',
        color: 'info'
      },
      'maintenance': {
        label: 'Maintenance',
        color: 'info'
      },
      'suspended': {
        label: 'Suspended',
        color: 'error'
      },
      'revoked': {
        label: 'Revoked',
        color: 'error'
      }
    };

    const statusLower = status.toLowerCase();
    const { label, color } = statusMap[statusLower] || { 
      label: `Unknown (${status})`, 
      color: 'default' 
    };
    
    return (
      <Tooltip title={expiryTooltip || ''} arrow>
        <Chip 
          size="small" 
          label={label} 
          color={color} 
          variant="outlined" 
          sx={{ minWidth: 100 }}
        />
      </Tooltip>
    );
  }

  // Fallback to date-based status if no status is provided
  if (!expiryDate) {
    return (
      <Tooltip title="No expiry date available" arrow>
        <Chip 
          size="small" 
          label="No Expiry" 
          color="default" 
          variant="outlined" 
          sx={{ minWidth: 100 }}
        />
      </Tooltip>
    );
  }
  
  try {
    const expiry = new Date(expiryDate);
    const today = new Date();
    
    // Handle invalid dates
    if (isNaN(expiry.getTime())) {
      return (
        <Tooltip title="Invalid date format" arrow>
          <Chip 
            size="small" 
            label="Invalid Date" 
            color="default" 
            variant="outlined" 
            sx={{ minWidth: 100 }}
          />
        </Tooltip>
      );
    }
    
    const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
    const formattedExpiry = format(expiry, 'MMM d, yyyy');
    
    if (expiry < today) {
      return (
        <Tooltip title={`Expired on ${formattedExpiry}`} arrow>
          <Chip 
            size="small" 
            label="Expired" 
            color="error" 
            variant="outlined" 
            sx={{ minWidth: 100 }}
          />
        </Tooltip>
      );
    } else if (daysToExpiry <= 30) {
      return (
        <Tooltip title={`Expires on ${formattedExpiry}`} arrow>
          <Chip 
            size="small" 
            label={`Expires in ${daysToExpiry} day${daysToExpiry !== 1 ? 's' : ''}`} 
            color="warning" 
            variant="outlined" 
            sx={{ minWidth: 100 }}
          />
        </Tooltip>
      );
    } else {
      return (
        <Tooltip title={`Expires on ${formattedExpiry}`} arrow>
          <Chip 
            size="small" 
            label="Active" 
            color="success" 
            variant="outlined" 
            sx={{ minWidth: 100 }}
          />
        </Tooltip>
      );
    }
  } catch (error) {
    console.error('Error processing expiry date:', error);
    return (
      <Tooltip title="Error processing date" arrow>
        <Chip 
          size="small" 
          label="Date Error" 
          color="error" 
          variant="outlined" 
          sx={{ minWidth: 100 }}
        />
      </Tooltip>
    );
  }
};

export default StatusChip;
