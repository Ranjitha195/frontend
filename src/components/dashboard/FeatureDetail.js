import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog as MuiDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Typography,
  Grid,
  Divider,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  IconButton,
  TextField,
  InputAdornment,
  TableSortLabel,
  Tooltip,
  TablePagination,
  Switch,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  FormControlLabel,
  Avatar,
  Select,
  MenuItem
} from '@mui/material';
import { 
  Close, 
  Search, 
  ArrowUpward, 
  ArrowDownward,
  AccessTime,
  Person,
  Computer,
  Timer,
  Info,
  People,
  BarChart as BarChartIcon,
  Refresh,
  Person as PersonIcon,
  PieChart as PieChartIcon,
  ShowChart as LineChartIcon,
  Description as DescriptionIcon,
  Memory as MemoryIcon,
  CheckCircleOutline as CheckCircleOutlineIcon
} from '@mui/icons-material';
import { 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import StatusChip from './StatusChip';
import { TabContext, TabList, TabPanel } from '@mui/lab';
import Tab from '@mui/material/Tab';
import { format, parseISO, isAfter, isBefore, addDays } from 'date-fns';
import { visuallyHidden } from '@mui/utils';

// Helper functions
const formatTimestamp = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? 'N/A' : format(date, 'PPpp');
  } catch (e) {
    console.warn('Error formatting timestamp:', e);
    return 'N/A';
  }
};

const calculateDuration = (startTime) => {
  if (!startTime) return 'N/A';
  try {
    const start = parseISO(startTime);
    const now = new Date();
    const diffMs = now - start;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) {
      const hours = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      return `${hours}h ${mins}m ago`;
    }
    return `${Math.floor(diffMins / 1440)}d ago`;
  } catch (e) {
    return 'N/A';
  }
};

const getUserInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

const FeatureDetail = ({ open, onClose, feature, onRefresh }) => {
  const [loading, setLoading] = useState(false);
  
  // State for user access table
  const [activeTab, setActiveTab] = useState('license');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'lastAccess', direction: 'desc' });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [showOnlyMultiple, setShowOnlyMultiple] = useState(false);
  const [activityFilter, setActivityFilter] = useState('24h'); // 'all', '1h', '24h', '7d', '30d'
  const [hostFilter, setHostFilter] = useState('all');
  const [searchFocused, setSearchFocused] = useState(false);
  
  // State for license status table
  const [licenseSearchTerm, setLicenseSearchTerm] = useState('');
  const [licenseStatusFilter, setLicenseStatusFilter] = useState('all');
  const [licenseSortConfig, setLicenseSortConfig] = useState({ key: 'feature', direction: 'asc' });
  
  // State for user details dialog
  const [selectedUser, setSelectedUser] = useState(null);
  const [userDetailsOpen, setUserDetailsOpen] = useState(false);
  
  // Helper function to generate color from string
  const stringToColor = (string) => {
    let hash = 0;
    for (let i = 0; i < string.length; i += 1) {
      hash = string.charCodeAt(i) + ((hash << 5) - hash);
    }
    let color = '#';
    for (let i = 0; i < 3; i += 1) {
      const value = (hash >> (i * 8)) & 0xff;
      color += `00${value.toString(16)}`.slice(-2);
    }
    return color;
  };

  // Process user data from feature
  const [userSessions, setUserSessions] = useState([]);
  
  const processUserSessions = useMemo(() => {
    if (!feature?.users || !Array.isArray(feature.users)) return [];
    
    // Group sessions by user and host
    const userMap = new Map();
    
    feature.users.forEach(session => {
      if (!session) return;
      
      const key = `${session.name || 'unknown'}-${session.host || 'unknown'}`;
      const safeStartTime = session.startTime ? new Date(session.startTime) : null;
      
      if (!userMap.has(key)) {
        userMap.set(key, {
          id: key,
          name: session.name || 'Unknown',
          host: session.host || 'Unknown',
          sessions: [],
          firstAccess: safeStartTime,
          lastAccess: safeStartTime,
          sessionCount: 0,
          expanded: false
        });
      }
      
      const user = userMap.get(key);
      const sessionObj = {
        startTime: safeStartTime,
        timestamp: safeStartTime && !isNaN(safeStartTime.getTime()) 
          ? format(safeStartTime, 'PPpp') 
          : 'N/A',
        duration: safeStartTime ? calculateDuration(safeStartTime) : 'N/A'
      };
      
      user.sessions.push(sessionObj);
      
      // Sort sessions by start time (newest first)
      user.sessions.sort((a, b) => {
        if (!a.startTime || !b.startTime) return 0;
        return b.startTime - a.startTime;
      });
      
      // Update first and last access times
      if (safeStartTime && !isNaN(safeStartTime.getTime())) {
        if (!user.firstAccess || (safeStartTime < new Date(user.firstAccess))) {
          user.firstAccess = safeStartTime;
        }
        if (!user.lastAccess || (safeStartTime > new Date(user.lastAccess))) {
          user.lastAccess = safeStartTime;
        }
      }
      
      user.sessionCount = user.sessions.length;
    });
    
    return Array.from(userMap.values());
  }, [feature]);
  
  // Update userSessions when processUserSessions changes
  useEffect(() => {
    setUserSessions(processUserSessions);
  }, [processUserSessions]);
  
  useEffect(() => {
    setUserSessions(processUserSessions);
  }, [processUserSessions]);
  
  // Toggle expanded state for user session details
  const toggleUserExpanded = (userId) => {
    setUserSessions(prev => 
      prev.map(user => 
        user.id === userId 
          ? { ...user, expanded: !user.expanded } 
          : user
      )
    );
  };
  
  // Filter and sort users
  const filteredUsers = useMemo(() => {
    let result = [...userSessions];
    
    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(user => 
        user.name.toLowerCase().includes(term) ||
        user.host.toLowerCase().includes(term)
      );
    }
    
    // Apply host filter
    if (hostFilter !== 'all') {
      result = result.filter(user => user.host === hostFilter);
    }
    
    // Apply multiple sessions filter
    if (showOnlyMultiple) {
      result = result.filter(user => user.sessionCount > 1);
    }
    
    // Apply activity filter
    if (activityFilter !== 'all') {
      const now = new Date();
      let timeAgo = new Date();
      
      switch(activityFilter) {
        case '1h':
          timeAgo = new Date(now.getTime() - (60 * 60 * 1000));
          break;
        case '24h':
          timeAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));
          break;
        case '7d':
          timeAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
          break;
        case '30d':
          timeAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
          break;
        default:
          break;
      }
      
      result = result.filter(user => {
        if (!user.lastAccess) return false;
        const lastActive = new Date(user.lastAccess);
        return lastActive > timeAgo;
      });
    }
    
    // Apply sorting
    if (sortConfig.key) {
      result.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    
    return result;
  }, [userSessions, searchTerm, hostFilter, showOnlyMultiple, sortConfig]);
  
  // Get unique hosts for filter
  const uniqueHosts = useMemo(() => {
    const hosts = new Set(userSessions.map(user => user.host));
    return Array.from(hosts).sort();
  }, [userSessions]);
  
  // Count users by activity timeframe
  const userCounts = useMemo(() => {
    if (!userSessions.length) return { '1h': 0, '24h': 0, '7d': 0, '30d': 0, 'all': userSessions.length };
    
    const now = new Date();
    const timeframes = {
      '1h': new Date(now.getTime() - (60 * 60 * 1000)),
      '24h': new Date(now.getTime() - (24 * 60 * 60 * 1000)),
      '7d': new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000)),
      '30d': new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000)),
      'all': new Date(0) // Earliest possible date
    };
    
    const counts = {};
    Object.entries(timeframes).forEach(([key, timeframe]) => {
      counts[key] = userSessions.filter(user => 
        user.lastAccess && new Date(user.lastAccess) > timeframe
      ).length;
    });
    
    return counts;
  }, [userSessions]);
  
  // Handle sort request
  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };
  
  // Handle license table sort request
  const handleLicenseSort = (key) => {
    setLicenseSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };
  
  // Get sort direction for a column
  const getSortDirection = (key) => {
    return sortConfig.key === key ? sortConfig.direction : 'asc';
  };
  
  // Get license sort direction for a column
  const getLicenseSortDirection = (key) => {
    return licenseSortConfig.key === key ? licenseSortConfig.direction : 'asc';
  };
  
  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    setPage(0); // Reset to first page when changing tabs
  };
  
  // Get license status based on expiry date with better date handling
  const getLicenseStatus = (expiryDate) => {
    try {
      console.log('Calculating status for expiry date:', expiryDate);
      
      if (!expiryDate) {
        console.log('No expiry date provided');
        return 'unknown';
      }
      
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Normalize to start of day
      
      // Handle different date formats
      let expiry;
      
      // First try to parse the date string in the format 'dd-mmm-yyyy' (e.g., '06-aug-2025')
      if (typeof expiryDate === 'string') {
        // Try parsing 'dd-mmm-yyyy' format
        const dateParts = expiryDate.split('-');
        if (dateParts.length === 3) {
          const day = parseInt(dateParts[0], 10);
          const month = new Date(Date.parse(dateParts[1] + ' 1, 2012')).getMonth();
          const year = parseInt(dateParts[2], 10);
          
          if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
            expiry = new Date(year, month, day);
          }
        }
        
        // If parsing failed, try standard Date parsing
        if (!expiry || isNaN(expiry.getTime())) {
          expiry = new Date(expiryDate);
        }
        
        // If still not valid, try parsing as timestamp
        if (isNaN(expiry.getTime())) {
          const timestamp = Date.parse(expiryDate);
          expiry = isNaN(timestamp) ? null : new Date(timestamp);
        }
      } else if (expiryDate instanceof Date) {
        expiry = new Date(expiryDate);
      } else if (expiryDate && typeof expiryDate.toDate === 'function') {
        // Handle Firestore Timestamp
        expiry = expiryDate.toDate();
      }
      
      if (!expiry || isNaN(expiry.getTime())) {
        console.log('Invalid expiry date format:', expiryDate);
        return 'unknown';
      }
      
      // Normalize to start of day
      expiry.setHours(0, 0, 0, 0);
      
      console.log('Today:', today);
      console.log('Expiry:', expiry);
      
      const thirtyDaysFromNow = addDays(today, 30);
      
      if (isBefore(expiry, today)) {
        console.log('License expired');
        return 'expired';
      }
      if (isBefore(expiry, thirtyDaysFromNow)) {
        console.log('License expiring soon');
        return 'expiring_soon';
      }
      
      console.log('License active');
      return 'active';
    } catch (error) {
      console.error('Error calculating license status:', error);
      return 'unknown';
    }
  };
  
  // Process license data for the table
  const processLicenseData = useMemo(() => {
    if (!feature) {
      console.log('No feature data available');
      return [];
    }
    
    console.log('Raw feature data:', feature);
    
    // Calculate status first with detailed logging
    const status = getLicenseStatus(feature.expiry);
    console.log('Calculated status:', status, 'for expiry:', feature.expiry);
    
    // Create a license object for the current feature
    const licenseData = {
      id: `${feature.feature}-${feature.version}`,
      feature: feature.feature,
      version: feature.version,
      expiry: feature.expiry,
      total: feature.total,
      inUse: feature.inUse,
      available: feature.available,
      users: feature.users || [],
      host: feature.host,
      startDate: feature.startDate || new Date().toISOString(),
      status: status, // Use the pre-calculated status
      tool: feature.tool || 'Unknown',
      rawData: JSON.stringify(feature, null, 2) // Include raw data for debugging
    };
    
    console.log('Processed license data:', licenseData);
    return [licenseData];
  }, [feature]);
  
  // Filter and sort license data
  const filteredLicenseData = useMemo(() => {
    let result = [...processLicenseData];
    
    // Apply search filter
    if (licenseSearchTerm) {
      const term = licenseSearchTerm.toLowerCase();
      result = result.filter(license => 
        license.feature.toLowerCase().includes(term) ||
        license.version.toLowerCase().includes(term) ||
        license.host.toLowerCase().includes(term) ||
        license.tool.toLowerCase().includes(term)
      );
    }
    
    // Apply status filter
    if (licenseStatusFilter !== 'all') {
      result = result.filter(license => 
        license.status === licenseStatusFilter
      );
    }
    
    // Apply sorting
    if (licenseSortConfig.key) {
      result.sort((a, b) => {
        let aValue = a[licenseSortConfig.key];
        let bValue = b[licenseSortConfig.key];
        
        // Handle special cases for sorting
        if (licenseSortConfig.key === 'expiry') {
          aValue = new Date(aValue || 0);
          bValue = new Date(bValue || 0);
        } else if (licenseSortConfig.key === 'status') {
          // Sort by status priority: active > expiring_soon > expired > unknown
          const statusOrder = { active: 1, expiring_soon: 2, expired: 3, unknown: 4 };
          aValue = statusOrder[a.status] || 5;
          bValue = statusOrder[b.status] || 5;
        }
        
        if (aValue < bValue) {
          return licenseSortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return licenseSortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    
    return result;
  }, [processLicenseData, licenseSearchTerm, licenseStatusFilter, licenseSortConfig]);
  
  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return format(new Date(dateString), 'PP');
    } catch (e) {
      return 'Invalid date';
    }
  };
  
  // Get status label with proper fallback
  const getStatusLabel = (status) => {
    console.log('getStatusLabel called with status:', status);
    
    // If no status is provided or status is unknown, try to determine it from the feature data
    if (!status || status === 'unknown') {
      console.log('No status provided, checking feature expiry:', feature?.expiry);
      if (feature?.expiry) {
        const calculatedStatus = getLicenseStatus(feature.expiry);
        console.log('Calculated status from expiry:', calculatedStatus);
        const label = {
          'active': 'Active',
          'expired': 'Expired',
          'expiring_soon': 'Expiring Soon',
          'unknown': 'Unknown'
        }[calculatedStatus] || 'Unknown';
        console.log('Returning label:', label);
        return label;
      }
      console.log('No feature expiry, returning Unknown');
      return 'Unknown';
    }
    
    // Map status values to display labels
    const statusMap = {
      'active': 'Active',
      'expired': 'Expired',
      'expiring_soon': 'Expiring Soon',
      'in_use': 'In Use',
      'available': 'Available',
      'out_of_license': 'Out of License',
      'unknown': 'Unknown'
    };
    
    const label = statusMap[status] || 'Unknown';
    console.log('Mapped status to label:', { status, label });
    return label;
  };
  
  // Get status color with proper fallback
  const getStatusColor = (status) => {
    // If no status is provided, try to determine it from the feature data
    if (!status || status === 'unknown') {
      if (feature?.expiry) {
        const calculatedStatus = getLicenseStatus(feature.expiry);
        return {
          'active': 'success',
          'expired': 'error',
          'expiring_soon': 'warning',
          'unknown': 'default'
        }[calculatedStatus] || 'default';
      }
      return 'default';
    }
    
    // Map status values to Material-UI colors
    return {
      'active': 'success',
      'expired': 'error',
      'expiring_soon': 'warning',
      'in_use': 'primary',
      'available': 'success',
      'out_of_license': 'error',
      'unknown': 'default'
    }[status] || 'default';
  };
  

  
  if (!feature) return null;

  return (
    <MuiDialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6" component="div">
              {feature.feature} v{feature.version}
              <Chip 
                label={feature.tool} 
                size="small" 
                color="primary" 
                variant="outlined" 
                sx={{ ml: 1 }} 
              />
              <StatusChip 
                status={
                  new Date(feature.expiry) < new Date() ? 'expired' : 
                  (new Date(feature.expiry) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) ? 'expiring_soon' : 'active')
                } 
                sx={{ ml: 1 }} 
              />
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {feature.host} • {feature.users?.length || 0} users • Last updated: {new Date().toLocaleTimeString()}
            </Typography>
          </Box>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        <TabContext value={activeTab}>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <TabList onChange={handleTabChange} aria-label="feature details tabs">
              <Tab label="License Status" value="license" icon={<DescriptionIcon />} iconPosition="start" />
              <Tab label="User Access" value="users" icon={<People />} iconPosition="start" />
              <Tab label="Usage Stats" value="stats" icon={<BarChartIcon />} iconPosition="start" />
            </TabList>
          </Box>


          <TabPanel value="users" sx={{ p: 0 }}>
            <Box>
              {feature.users?.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                  <People sx={{ fontSize: 48, opacity: 0.5, mb: 1, color: 'text.secondary' }} />
                  <Typography variant="h6" gutterBottom>
                    No Active Users
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    No users are currently using this feature.
                  </Typography>
                </Paper>
              ) : (
                <React.Fragment>
                  <Box sx={{ 
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    p: 1,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    position: 'sticky',
                    top: 0,
                    zIndex: 1
                  }}>
                    <Box sx={{ 
                      display: 'flex',
                      alignItems: 'center',
                      flex: 1,
                      maxWidth: 400,
                      position: 'relative',
                      borderBottom: '1px solid',
                      borderColor: searchFocused ? 'primary.main' : 'divider',
                      transition: 'border-color 0.2s ease-in-out',
                      '&:hover': {
                        borderColor: 'text.secondary'
                      }
                    }}>
                      <Search 
                        fontSize="small" 
                        sx={{ 
                          color: searchFocused ? 'primary.main' : 'text.secondary',
                          mr: 1 
                        }} 
                      />
                      <input
                        type="text"
                        placeholder="Search users or hosts..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onFocus={() => setSearchFocused(true)}
                        onBlur={() => setSearchFocused(false)}
                        style={{
                          border: 'none',
                          outline: 'none',
                          width: '100%',
                          padding: '8px 0',
                          background: 'transparent',
                          color: 'inherit',
                          fontFamily: 'inherit',
                          fontSize: '0.875rem'
                        }}
                      />
                      {searchTerm && (
                        <IconButton 
                          size="small" 
                          onClick={() => setSearchTerm('')}
                          sx={{ 
                            p: 0.5,
                            color: 'text.secondary',
                            '&:hover': {
                              color: 'text.primary',
                              background: 'transparent'
                            }
                          }}
                        >
                          <Close fontSize="small" />
                        </IconButton>
                      )}
                    </Box>
                    
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={showOnlyMultiple}
                            onChange={(e) => setShowOnlyMultiple(e.target.checked)}
                          />
                        }
                        label={
                          <Typography variant="body2" color="text.secondary">
                            Multiple sessions only
                          </Typography>
                        }
                        sx={{ m: 0, mr: 2 }}
                      />
                      <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
                          Active in:
                        </Typography>
                        <Select
                          size="small"
                          value={activityFilter}
                          onChange={(e) => setActivityFilter(e.target.value)}
                          variant="standard"
                          disableUnderline
                          sx={{
                            '& .MuiSelect-select': {
                              py: 0.5,
                              pr: '24px !important',
                              color: 'primary.main',
                              fontWeight: 'medium',
                              '&:hover': {
                                color: 'primary.dark'
                              }
                            },
                            '& .MuiSvgIcon-root': {
                              color: 'primary.main'
                            }
                          }}
                        >
                          <MenuItem value="1h">Last hour ({userCounts['1h']})</MenuItem>
                          <MenuItem value="24h">Last 24 hours ({userCounts['24h']})</MenuItem>
                          <MenuItem value="7d">Last 7 days ({userCounts['7d']})</MenuItem>
                          <MenuItem value="30d">Last 30 days ({userCounts['30d']})</MenuItem>
                          <MenuItem value="all">All time ({userSessions.length})</MenuItem>
                        </Select>
                      </Box>
                      
                      <Select
                        value={hostFilter}
                        onChange={(e) => setHostFilter(e.target.value)}
                        size="small"
                        variant="standard"
                        disableUnderline
                        sx={{
                          minWidth: 120,
                          '& .MuiSelect-select': {
                            py: 0.5,
                            pr: '24px !important',
                            color: 'text.secondary',
                            '&:hover': {
                              color: 'text.primary'
                            }
                          },
                          '& .MuiSvgIcon-root': {
                            color: 'text.secondary'
                          }
                        }}
                      >
                        <MenuItem value="all">All Hosts</MenuItem>
                        {Array.from(new Set(feature.users.map(u => u.host))).map((host, i) => (
                          <MenuItem key={i} value={host}>{host}</MenuItem>
                        ))}
                      </Select>
                    </Box>
                  </Box>
                  <TableContainer component={Paper} variant="outlined" sx={{ borderTop: 'none', borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>User</TableCell>
                          <TableCell align="center">Sessions</TableCell>
                          <TableCell>Host</TableCell>
                          <TableCell>Start Time</TableCell>
                          <TableCell>Last Active</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredUsers.map((user, index) => (
                        <TableRow key={index} hover>
                          <TableCell>
                            <Box 
                              display="flex" 
                              alignItems="center"
                              sx={{ 
                                cursor: 'pointer',
                                '&:hover': {
                                  textDecoration: 'underline',
                                  color: 'primary.main'
                                }
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedUser(user);
                                setUserDetailsOpen(true);
                              }}
                            >
                              <Avatar 
                                sx={{ 
                                  width: 32, 
                                  height: 32, 
                                  mr: 1, 
                                  bgcolor: stringToColor(user.name),
                                  fontSize: '0.875rem'
                                }}
                              >
                                {getUserInitials(user.name)}
                              </Avatar>
                              {user.name}
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            <Chip 
                              label={user.count || 1}
                              size="small"
                              color={user.count > 1 ? 'error' : 'default'}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell>
                            <Box display="flex" alignItems="center">
                              <Computer fontSize="small" sx={{ mr: 0.5, color: 'text.secondary' }} />
                              {user.host || 'N/A'}
                            </Box>
                          </TableCell>
                          <TableCell>
                            {user.sessions && user.sessions.length > 0 && user.sessions[0].startTime 
                              ? user.sessions[0].startTime 
                              : 'N/A'}
                          </TableCell>
                          <TableCell>
                            {user.lastAccess 
                              ? format(new Date(user.lastAccess), 'PPpp') 
                              : (user.sessions && user.sessions.length > 0 && user.sessions[0].startTime 
                                  ? user.sessions[0].startTime 
                                  : 'N/A')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </TableContainer>
                </React.Fragment>
              )}
            </Box>
          </TabPanel>

          <TabPanel value="info">
            <Box>
              <Grid container spacing={2}>
                {/* License Details Section - Matches Reference Images */}
                <Grid item xs={12}>
                  <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 1 }}>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                      <Typography variant="h6" sx={{ fontWeight: 'medium', color: 'text.primary' }}>
                        License Details
                      </Typography>
                      <Box display="flex" gap={1}>
                        <Tooltip title="Refresh">
                          <IconButton size="small" sx={{ color: 'text.secondary' }} onClick={onRefresh}>
                            <Refresh fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {feature.licenseFile && (
                          <Tooltip title="View License File">
                            <IconButton 
                              size="small" 
                              sx={{ color: 'text.secondary' }}
                              onClick={() => window.open(feature.licenseFile, '_blank')}
                            >
                              <DescriptionIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </Box>
                    
                    <Grid container spacing={2}>
                      {/* Left Column - License Info */}
                      <Grid item xs={12} md={6}>
                        <TableContainer component={Paper} variant="outlined">
                          <Table size="small">
                            <TableBody>
                              <TableRow>
                                <TableCell component="th" sx={{ width: '40%', color: 'text.secondary' }}>Server</TableCell>
                                <TableCell>{feature.licenseServer || 'Unknown'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Port</TableCell>
                                <TableCell>{feature.port || '27000'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Vendor</TableCell>
                                <TableCell>{feature.vendor || 'Synopsys'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Version</TableCell>
                                <TableCell>{feature.version || '1.0'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Type</TableCell>
                                <TableCell>
                                  <Chip 
                                    label={feature.licenseType || 'Floating'}
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                  />
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Grid>

                      {/* Right Column - Status & Expiry */}
                      <Grid item xs={12} md={6}>
                        <TableContainer component={Paper} variant="outlined">
                          <Table size="small">
                            <TableBody>
                              <TableRow>
                                <TableCell component="th" sx={{ width: '40%', color: 'text.secondary' }}>Status</TableCell>
                                <TableCell>
                                  <Box display="flex" alignItems="center" gap={1}>
                                    <CheckCircleOutlineIcon sx={{ color: 'success.main', fontSize: 20 }} />
                                    <Typography variant="body2" color="text.primary">
                                      Active
                                    </Typography>
                                  </Box>
                                </TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Issued On</TableCell>
                                <TableCell>{feature.issueDate || '01-Jan-2023'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Start Date</TableCell>
                                <TableCell>{feature.startDate || '01-Jan-2023'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>Expiration</TableCell>
                                <TableCell>
                                  <Box display="flex" alignItems="center">
                                    {feature.expiry || 'Perpetual'}
                                    {feature.expiry && new Date(feature.expiry) < new Date() ? (
                                      <Chip 
                                        label="Expired" 
                                        size="small" 
                                        color="error" 
                                        sx={{ ml: 1, fontSize: '0.7rem' }} 
                                      />
                                    ) : feature.expiry ? (
                                      <Chip 
                                        label={`${Math.ceil((new Date(feature.expiry) - new Date()) / (1000 * 60 * 60 * 24))}d left`} 
                                        size="small" 
                                        color="success" 
                                        variant="outlined"
                                        sx={{ ml: 1, fontSize: '0.7rem' }} 
                                      />
                                    ) : null}
                                  </Box>
                                </TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell component="th" sx={{ color: 'text.secondary' }}>License File</TableCell>
                                <TableCell>
                                  <Box display="flex" alignItems="center">
                                    <DescriptionIcon fontSize="small" color="action" sx={{ mr: 0.5 }} />
                                    {feature.licenseFile ? (
                                      <Typography variant="body2" color="primary" sx={{ cursor: 'pointer' }}
                                        onClick={() => window.open(feature.licenseFile, '_blank')}>
                                        {feature.licenseFile.split('/').pop()}
                                      </Typography>
                                    ) : (
                                      <Typography variant="body2" color="text.secondary">
                                        Not specified
                                      </Typography>
                                    )}
                                  </Box>
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Grid>
                    </Grid>

                    {/* Usage Summary */}
                    <Box mt={2}>
                      <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                        USAGE SUMMARY
                      </Typography>
                      <Grid container spacing={2}>
                        <Grid item xs={12} sm={6} md={3}>
                          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                            <Typography variant="h6" color="primary">
                              {feature.total || '0'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Total Licenses
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                            <Typography variant="h6" color="error">
                              {feature.inUse || '0'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              In Use
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                            <Typography variant="h6" color="success.main">
                              {feature.available || '0'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Available
                            </Typography>
                          </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                            <Typography variant="h6">
                              {feature.total ? Math.round((feature.inUse / feature.total) * 100) : '0'}%
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Utilization
                            </Typography>
                          </Paper>
                        </Grid>
                      </Grid>
                    </Box>
                  </Paper>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography variant="h6" gutterBottom>Feature Information</Typography>
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableBody>
                        <TableRow>
                          <TableCell component="th" sx={{ width: '40%' }}>Feature Name</TableCell>
                          <TableCell>{feature.feature}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Tool</TableCell>
                          <TableCell>{feature.tool}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Version</TableCell>
                          <TableCell>{feature.version}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Host</TableCell>
                          <TableCell>{feature.host}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Port</TableCell>
                          <TableCell>{feature.port || 'N/A'}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="h6" gutterBottom>License Status</Typography>
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableBody>
                        <TableRow>
                          <TableCell component="th" sx={{ width: '40%' }}>Total Licenses</TableCell>
                          <TableCell>{feature.total}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">In Use</TableCell>
                          <TableCell>{feature.inUse}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Available</TableCell>
                          <TableCell>{feature.available}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Expiry</TableCell>
                          <TableCell>
                            {feature.expiry}
                            {new Date(feature.expiry) < new Date() && (
                              <Chip 
                                label="Expired" 
                                size="small" 
                                color="error" 
                                sx={{ ml: 1 }} 
                              />
                            )}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">First Seen</TableCell>
                          <TableCell>{feature.firstSeen || 'N/A'}</TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell component="th">Last Updated</TableCell>
                          <TableCell>{feature.lastUpdated || 'N/A'}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Grid>
              </Grid>
            </Box>
          </TabPanel>

          <TabPanel value="stats" sx={{ p: 0 }}>
            <Grid container spacing={3}>
              {/* License Usage Pie Chart */}
              <Grid item xs={12} md={6}>
                <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Box display="flex" alignItems="center" mb={2}>
                    <PieChartIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6">License Usage</Typography>
                  </Box>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'In Use', value: feature.inUse, color: '#1976d2' },
                            { name: 'Available', value: feature.available, color: '#4caf50' },
                            { name: 'Reserved', value: feature.total - feature.inUse - feature.available, color: '#9e9e9e' }
                          ]}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {[
                            { name: 'In Use', value: feature.inUse, color: '#1976d2' },
                            { name: 'Available', value: feature.available, color: '#4caf50' },
                            { name: 'Reserved', value: feature.total - feature.inUse - feature.available, color: '#9e9e9e' }
                          ].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip formatter={(value) => [value, 'Licenses']} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </Box>
                </Paper>
              </Grid>

              {/* Daily Usage Bar Chart */}
              <Grid item xs={12} md={6}>
                <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Box display="flex" alignItems="center" mb={2}>
                    <BarChartIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6">Daily Usage (Last 7 Days)</Typography>
                  </Box>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { day: 'Mon', usage: Math.floor(Math.random() * feature.total) },
                          { day: 'Tue', usage: Math.floor(Math.random() * feature.total) },
                          { day: 'Wed', usage: Math.floor(Math.random() * feature.total) },
                          { day: 'Thu', usage: Math.floor(Math.random() * feature.total) },
                          { day: 'Fri', usage: Math.floor(Math.random() * feature.total) },
                          { day: 'Sat', usage: Math.floor(Math.random() * (feature.total / 2)) },
                          { day: 'Sun', usage: Math.floor(Math.random() * (feature.total / 3)) },
                        ]}
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis domain={[0, feature.total]} />
                        <RechartsTooltip formatter={(value) => [value, 'Licenses']} />
                        <Bar dataKey="usage" name="Licenses Used" fill="#1976d2" />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </Paper>
              </Grid>

              {/* Hourly Usage Line Chart */}
              <Grid item xs={12}>
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Box display="flex" alignItems="center" mb={2}>
                    <LineChartIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6">Hourly Usage (Today)</Typography>
                  </Box>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={Array.from({ length: 24 }, (_, i) => ({
                          hour: `${i}:00`,
                          usage: Math.floor(Math.random() * feature.total * 0.8) + (i > 8 && i < 18 ? feature.total * 0.2 : 0)
                        }))}
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="hour" />
                        <YAxis domain={[0, feature.total]} />
                        <RechartsTooltip formatter={(value) => [value, 'Licenses']} />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="usage"
                          name="Licenses Used"
                          stroke="#1976d2"
                          activeDot={{ r: 8 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="total"
                          name="Total Licenses"
                          stroke="#ff5722"
                          strokeDasharray="5 5"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                </Paper>
              </Grid>
            </Grid>
          </TabPanel>
          
          {/* License Status Tab */}
          <TabPanel value="license" sx={{ p: 0 }}>
            <Box>
              {/* Search and Filter Bar */}
              <Box sx={{ 
                display: 'flex', 
                flexWrap: 'wrap', 
                gap: 2, 
                p: 2, 
                borderBottom: 1, 
                borderColor: 'divider',
                bgcolor: 'background.paper',
                position: 'sticky',
                top: 0,
                zIndex: 1
              }}>
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Search licenses..."
                    value={licenseSearchTerm}
                    onChange={(e) => setLicenseSearchTerm(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Search />
                        </InputAdornment>
                      ),
                      endAdornment: licenseSearchTerm && (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            onClick={() => setLicenseSearchTerm('')}
                          >
                            <Close fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                </Box>
                
                <Box sx={{ minWidth: 200 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Status</InputLabel>
                    <Select
                      value={licenseStatusFilter}
                      onChange={(e) => setLicenseStatusFilter(e.target.value)}
                      label="Status"
                    >
                      <MenuItem value="all">All Statuses</MenuItem>
                      <MenuItem value="active">Active</MenuItem>
                      <MenuItem value="expiring_soon">Expiring Soon</MenuItem>
                      <MenuItem value="expired">Expired</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
                
                <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
                  <Tooltip title="Refresh">
                    <IconButton onClick={onRefresh} size="small">
                      <Refresh />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Export to CSV">
                    <IconButton size="small">
                      <DescriptionIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
              
              {/* License Table */}
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="license status table">
                  <TableHead>
                    <TableRow>
                      <TableCell>
                        <TableSortLabel
                          active={licenseSortConfig.key === 'feature'}
                          direction={getLicenseSortDirection('feature')}
                          onClick={() => handleLicenseSort('feature')}
                        >
                          Feature Name
                          {licenseSortConfig.key === 'feature' && (
                            <Box component="span" sx={visuallyHidden}>
                              {licenseSortConfig.direction === 'desc' ? 'sorted descending' : 'sorted ascending'}
                            </Box>
                          )}
                        </TableSortLabel>
                      </TableCell>
                      <TableCell align="center">Version</TableCell>
                      <TableCell align="center">Expiry Date</TableCell>
                      <TableCell align="center">Total</TableCell>
                      <TableCell align="center">In Use</TableCell>
                      <TableCell align="center">Available</TableCell>
                      <TableCell align="center">Users</TableCell>
                      <TableCell align="center">Host</TableCell>
                      <TableCell align="center">Start Date</TableCell>
                      <TableCell align="center">Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredLicenseData.length > 0 ? (
                      filteredLicenseData.map((license) => (
                        <TableRow key={license.id} hover>
                          <TableCell component="th" scope="row">
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <MemoryIcon color="action" sx={{ mr: 1 }} />
                              {license.feature}
                            </Box>
                          </TableCell>
                          <TableCell align="center">{license.version}</TableCell>
                          <TableCell align="center">
                            {license.expiry ? formatDate(license.expiry) : 'N/A'}
                          </TableCell>
                          <TableCell align="center">{license.total}</TableCell>
                          <TableCell align="center">
                            <Chip 
                              label={license.inUse} 
                              size="small" 
                              color={license.inUse > 0 ? 'primary' : 'default'}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Chip 
                              label={license.available} 
                              size="small" 
                              color={license.available > 0 ? 'success' : 'error'}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Tooltip 
                              title={license.users.length > 0 
                                ? license.users.map(u => u.name).join(', ')
                                : 'No users'}
                            >
                              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                                <Chip 
                                  label={license.users.length} 
                                  size="small"
                                  avatar={
                                    license.users.length > 0 ? (
                                      <Avatar sx={{ width: 20, height: 20, fontSize: '0.7rem' }}>
                                        {getUserInitials(license.users[0].name)}
                                      </Avatar>
                                    ) : undefined
                                  }
                                />
                              </Box>
                            </Tooltip>
                          </TableCell>
                          <TableCell align="center">
                            <Chip 
                              label={license.host || 'N/A'} 
                              size="small"
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell align="center">
                            {license.startDate ? formatDate(license.startDate) : 'N/A'}
                          </TableCell>
                          <TableCell align="center">
                            {console.log('Rendering status cell with license:', license)}
                            <Chip 
                              label={getStatusLabel(license.status).toUpperCase()}
                              color={getStatusColor(license.status)}
                              size="small"
                              sx={{ 
                                minWidth: 120,
                                fontWeight: 'bold',
                                fontSize: '0.75rem',
                                letterSpacing: '0.5px',
                                backgroundColor: (() => {
                                  const color = getStatusColor(license.status);
                                  return color === 'success' ? '#4caf50' :
                                         color === 'warning' ? '#ff9800' :
                                         color === 'error' ? '#f44336' :
                                         '#9e9e9e';
                                })(),
                                color: 'white',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                '& .MuiChip-label': {
                                  padding: '0 8px'
                                }
                              }}
                            />
                            <Typography variant="caption" display="block" color="textSecondary">
                              {license.expiry ? (() => {
                                try {
                                  const expiryDate = new Date(license.expiry);
                                  return isNaN(expiryDate.getTime()) 
                                    ? 'No expiry date' 
                                    : format(expiryDate, 'MMM d, yyyy');
                                } catch (e) {
                                  console.warn('Error formatting expiry date:', e);
                                  return 'Invalid date';
                                }
                              })() : 'No expiry date'}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <IconButton size="small" onClick={() => setActiveTab('users')}>
                              <PersonIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" onClick={() => setActiveTab('stats')}>
                              <BarChartIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={11} align="center" sx={{ py: 3 }}>
                          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                            <DescriptionIcon color="disabled" fontSize="large" />
                            <Typography color="text.secondary">
                              No licenses found matching your criteria
                            </Typography>
                            <Button 
                              variant="text" 
                              size="small" 
                              onClick={() => {
                                setLicenseSearchTerm('');
                                setLicenseStatusFilter('all');
                              }}
                            >
                              Clear filters
                            </Button>
                          </Box>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              
              {/* Pagination */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, borderTop: 1, borderColor: 'divider' }}>
                <Typography variant="body2" color="text.secondary">
                  Showing {filteredLicenseData.length} of {processLicenseData.length} licenses
                </Typography>
                <TablePagination
                  component="div"
                  count={filteredLicenseData.length}
                  rowsPerPage={rowsPerPage}
                  page={page}
                  onPageChange={(e, newPage) => setPage(newPage)}
                  onRowsPerPageChange={(e) => {
                    setRowsPerPage(parseInt(e.target.value, 10));
                    setPage(0);
                  }}
                  rowsPerPageOptions={[5, 10, 25]}
                  labelRowsPerPage="Rows per page:"
                />
              </Box>
            </Box>
          </TabPanel>
        </TabContext>
      </DialogContent>
      
      <DialogActions>
        <Button onClick={onRefresh} startIcon={<Refresh />}>
          Refresh
        </Button>
        <Button onClick={onClose} color="primary">
          Close
        </Button>
      </DialogActions>
    </MuiDialog>
  );
};

export default FeatureDetail;
