import React, { useState, useEffect } from 'react';
import { Box, Typography, Paper, CircularProgress, Alert } from '@mui/material';
import axios from 'axios';

const LicenseViewer = () => {
  const [licenseContent, setLicenseContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLicense = async () => {
    try {
      setLoading(true);
      const response = await axios.get('http://localhost:5000/api/license');
      if (response.data.success) {
        setLicenseContent(response.data.content);
        setError(null);
      } else {
        setError(response.data.error || 'Failed to load license');
      }
    } catch (err) {
      setError(err.message || 'Error fetching license');
      console.error('Error fetching license:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLicense();
    
    // Refresh license every 5 seconds
    const interval = setInterval(fetchLicense, 5000);
    
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mt: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Paper elevation={3} sx={{ p: 3, mt: 3, whiteSpace: 'pre-wrap' }}>
      <Typography variant="h5" gutterBottom>
        License Information
      </Typography>
      <Box component="pre" sx={{ 
        fontFamily: 'monospace',
        backgroundColor: '#f5f5f5',
        p: 2,
        borderRadius: 1,
        maxHeight: '500px',
        overflow: 'auto'
      }}>
        {licenseContent || 'No license information available'}
      </Box>
    </Paper>
  );
};

export default LicenseViewer;
