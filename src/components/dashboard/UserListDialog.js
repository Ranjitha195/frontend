import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Avatar,
  Box,
  Typography,
  useTheme,
  alpha,
  IconButton,
  Chip
} from '@mui/material';
import { 
  Close as CloseIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon
} from '@mui/icons-material';

const UserListDialog = ({ open, onClose, users = [], featureName = 'Feature' }) => {
  const theme = useTheme();

  // Helper function to get user data from raw user object
  const getUserData = (user) => {
    // Default values
    const defaultData = { 
      username: '?', 
      host: 'N/A', 
      sessions: 0, 
      startTime: null, 
      lastActive: null,
      status: 'active',
      timestamps: []
    };

    if (!user) return defaultData;
    
    // Handle string user (legacy format)
    if (typeof user === 'string') {
      return {
        ...defaultData,
        username: user,
        host: 'hostname',
        startTime: new Date().toISOString(),
        lastActive: new Date().toISOString(),
        sessions: 1
      };
    }
    
    // Handle object user
    let username = 'Unknown';
    
    // Handle different possible username formats
    if (typeof user === 'object' && user !== null) {
      // Check for username in various possible properties
      if (typeof user.username === 'string') {
        username = user.username;
      } else if (typeof user.user_name === 'string') {
        username = user.user_name;
      } else if (typeof user.user === 'string') {
        username = user.user;
      } else if (typeof user.name === 'string') {
        username = user.name;
      }
      
      // Ensure we have a valid string (not [object Object])
      if (username === '[object Object]') {
        console.warn('Invalid username format:', user);
        username = 'Unknown';
      }
    }
    
    // Handle host
    let host = 'N/A';
    if (typeof user.host === 'string') {
      host = user.host;
    } else if (Array.isArray(user.hosts) && user.hosts.length > 0) {
      host = user.hosts[0];
    } else if (user.hostname) {
      host = user.hostname;
    }
    
    // Handle sessions/uses - default to 1 if not specified
    const sessions = user.uses || user.sessions || 1;
    
    // Handle timestamps - ensure we always have an array
    let timestamps = [];
    if (Array.isArray(user.timestamps)) {
      timestamps = [...user.timestamps];
    } else if (user.timestamps) {
      timestamps = [user.timestamps];
    }
    
    // Add startTime and lastActive to timestamps if they exist
    if (user.startTime && !timestamps.includes(user.startTime)) {
      timestamps.push(user.startTime);
    }
    if (user.lastActive && !timestamps.includes(user.lastActive)) {
      timestamps.push(user.lastActive);
    }
    
    // Sort timestamps
    timestamps.sort((a, b) => new Date(a) - new Date(b));
    
    // Determine start and last active times
    const startTime = timestamps[0] || user.startTime || null;
    const lastActive = timestamps.length > 0 ? timestamps[timestamps.length - 1] : 
                     (user.lastActive || user.startTime || null);
    
    return {
      username,
      host,
      sessions,
      startTime,
      lastActive,
      status: 'active',
      timestamps
    };
  };

  // Merge users with the same username and host
  const mergedUsers = React.useMemo(() => {
    const userMap = new Map();
    
    users.forEach(user => {
      const userData = getUserData(user);
      const key = `${userData.username.toLowerCase()}-${userData.host.toLowerCase()}`;
      
      if (userMap.has(key)) {
        // Merge with existing user
        const existing = userMap.get(key);
        existing.sessions += userData.sessions;
        
        // Keep the earliest start time
        if (userData.startTime && (!existing.startTime || 
            new Date(userData.startTime) < new Date(existing.startTime))) {
          existing.startTime = userData.startTime;
        }
        
        // Keep the most recent last active time
        if (userData.lastActive && (!existing.lastActive || 
            new Date(userData.lastActive) > new Date(existing.lastActive))) {
          existing.lastActive = userData.lastActive;
        }
        
        // Combine timestamps and sort them
        existing.timestamps = [...new Set([...existing.timestamps, ...userData.timestamps])]
          .sort((a, b) => new Date(a) - new Date(b));
          
      } else {
        // Add new user
        userMap.set(key, { ...userData });
      }
    });
    
    return Array.from(userMap.values());
  }, [users]);

  // Sort merged users by username for consistent ordering
  const sortedUsers = React.useMemo(() => {
    return [...mergedUsers].sort((a, b) => 
      a.username.localeCompare(b.username)
    );
  }, [mergedUsers]);

  // Generate avatar color based on username
  const stringToColor = (string) => {
    if (!string) return '#757575';
    const str = String(string);
    let hash = 0;
    for (let i = 0; i < str.length; i += 1) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    let color = '#';
    for (let i = 0; i < 3; i += 1) {
      const value = (hash >> (i * 8)) & 0xff;
      color += `00${value.toString(16)}`.slice(-2);
    }
    return color;
  };

  // Format time to handle various date formats from the backend
  const formatTime = (dateInput) => {
    if (!dateInput) return '--:--:--';
    
    // If it's already a formatted time string like "Thu 6/26 16:12", return as is
    if (typeof dateInput === 'string' && /[a-zA-Z]{3} \d{1,2}[\/\-]\d{1,2}[\/\-]?\d{0,4} \d{1,2}:\d{2}/.test(dateInput)) {
      return dateInput;
    }
    
    let date;
    
    // Handle different date formats
    if (typeof dateInput === 'string') {
      // Try to parse as ISO string first
      if (dateInput.includes('T') || dateInput.includes('Z')) {
        date = new Date(dateInput);
      } 
      // Handle Unix timestamp (in seconds or milliseconds)
      else if (/^\d+$/.test(dateInput)) {
        const timestamp = parseInt(dateInput, 10);
        date = new Date(timestamp * (timestamp < 1e12 ? 1000 : 1)); // Convert to ms if in seconds
      }
      // Handle other string formats
      else {
        // Try to parse as is
        date = new Date(dateInput);
        
        // If invalid, try to parse common formats
        if (isNaN(date.getTime())) {
          // Try to handle 'start Thu 6/26 16:12' format
          const match = dateInput.match(/start\s+([A-Za-z]{3})\s+(\d{1,2})[\/\-](\d{1,2})[\/\-]?(\d{2,4})?\s+(\d{1,2}):(\d{2})/);
          if (match) {
            const [_, day, month, date, year, hours, minutes] = match;
            const dateStr = `${day} ${month}/${date}${year ? `/${year}` : ''} ${hours}:${minutes}`;
            return dateStr;
          }
        }
      }
    } else if (typeof dateInput === 'number') {
      // Handle numeric timestamp
      date = new Date(dateInput * (dateInput < 1e12 ? 1000 : 1));
    } else if (dateInput instanceof Date) {
      date = dateInput;
    }
    
    // If we have a valid date, format it
    if (date && !isNaN(date.getTime())) {
      return date.toLocaleString('en-US', {
        weekday: 'short',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }
    
    // If we get here, we couldn't parse the date
    console.warn('Could not parse date:', dateInput);
    return '--:--:--';
  };

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 0,
          maxHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#fff',
          boxShadow: '0 8px 16px rgba(0,0,0,0.1)',
          border: '1px solid #e0e0e0',
          minWidth: '900px'
        }
      }}
    >
      <DialogTitle sx={{ 
        display: 'flex', 
        alignItems: 'center',
        justifyContent: 'space-between',
        py: 2,
        px: 3,
        borderBottom: '1px solid #e0e0e0',
        backgroundColor: '#f8f9fa'
      }}>
        <Box>
          <Typography variant="h6" component="div" fontWeight={600} color="#333">
            User Access - {featureName}
          </Typography>
        </Box>
        <IconButton 
          onClick={onClose} 
          size="small"
          sx={{
            color: 'text.secondary',
            '&:hover': {
              backgroundColor: theme.palette.action.hover,
            },
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      
      <DialogContent sx={{ p: 0, flex: 1, minHeight: 300, overflow: 'auto' }}>
        <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 0, border: 'none' }}>
          <Table size="small" sx={{ minWidth: 900, borderCollapse: 'separate', borderSpacing: 0 }}>
            <TableHead>
              <TableRow sx={{ backgroundColor: '#f5f5f5' }}>
                <TableCell sx={{ 
                  fontWeight: 500, 
                  py: 1.5, 
                  pl: 2,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>User</TableCell>
                <TableCell sx={{ 
                  fontWeight: 500, 
                  py: 1.5,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>Host</TableCell>
                <TableCell align="center" sx={{ 
                  fontWeight: 500,
                  py: 1.5,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>Sessions</TableCell>
                <TableCell sx={{ 
                  fontWeight: 500,
                  py: 1.5,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>Start Time</TableCell>
                <TableCell sx={{ 
                  fontWeight: 500,
                  py: 1.5,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>Last Active</TableCell>
                <TableCell align="right" sx={{ 
                  fontWeight: 500,
                  py: 1.5, 
                  pr: 2,
                  color: '#555',
                  fontSize: '0.8rem',
                  borderBottom: '1px solid #e0e0e0',
                  borderTop: '1px solid #e0e0e0'
                }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedUsers.map((user, index) => {
                const userData = getUserData(user);
                const isActive = userData.status !== 'inactive';
                
                return (
                  <TableRow 
                    key={index}
                    hover
                    sx={{
                      '&:hover': {
                        backgroundColor: '#f8f9fa',
                      },
                      '& td': {
                        borderBottom: '1px solid #f0f0f0',
                        py: 1.5,
                        color: '#333',
                        fontSize: '0.85rem',
                      },
                      '&:last-child td': {
                        borderBottom: 'none'
                      }
                    }}
                  >
                    <TableCell sx={{ pl: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box 
                          sx={{ 
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            backgroundColor: stringToColor(userData.username),
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 600
                          }}
                        >
                          {userData.username.charAt(0).toUpperCase()}
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 500, color: '#333' }}>
                          {userData.username}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#666', fontSize: '0.85rem' }}>
                        {userData.host}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="body2" sx={{ 
                        color: '#333',
                        fontWeight: 500,
                        fontSize: '0.85rem'
                      }}>
                        {userData.sessions}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#666', fontSize: '0.85rem' }}>
                        {formatTime(userData.startTime)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#666', fontSize: '0.85rem' }}>
                        {formatTime(userData.lastActive)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ pr: 2 }}>
                      <Box 
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.5,
                          color: isActive ? '#4caf50' : '#ff9800',
                          backgroundColor: isActive ? 'rgba(76, 175, 80, 0.1)' : 'rgba(255, 152, 0, 0.1)',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 500,
                          justifyContent: 'flex-end',
                          marginLeft: 'auto',
                          width: 'fit-content'
                        }}
                      >
                        {isActive ? (
                          <>
                            <CheckCircleIcon fontSize="inherit" sx={{ fontSize: '1rem' }} />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <WarningIcon fontSize="inherit" sx={{ fontSize: '1rem' }} />
                            <span>Inactive</span>
                          </>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      
      <DialogActions sx={{ 
        p: 2, 
        borderTop: `1px solid ${theme.palette.divider}`,
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: theme.palette.grey[50]
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Showing {users.length} of {users.length} user{users.length !== 1 ? 's' : ''}
          </Typography>
          <Chip 
            label="All Users" 
            size="small" 
            variant="outlined"
            sx={{
              height: 24,
              borderRadius: 1,
              borderColor: theme.palette.divider,
              bgcolor: 'white',
              '& .MuiChip-label': { px: 1.5, py: 0.5 }
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button 
            variant="outlined"
            size="small"
            sx={{
              textTransform: 'none',
              borderRadius: 1,
              px: 2,
              py: 0.75,
              borderColor: theme.palette.divider,
              color: theme.palette.text.primary,
              '&:hover': {
                borderColor: theme.palette.primary.main,
                color: theme.palette.primary.main,
                backgroundColor: alpha(theme.palette.primary.main, 0.04),
              },
            }}
          >
            Export CSV
          </Button>
          <Button 
            onClick={onClose}
            variant="contained"
            disableElevation
            sx={{
              borderRadius: 1,
              textTransform: 'none',
              px: 3,
              py: 0.75,
              fontWeight: 500,
              minWidth: 100,
            }}
          >
            Done
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default UserListDialog;
