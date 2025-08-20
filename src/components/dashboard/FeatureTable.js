import React, { useState, useCallback } from 'react';
import { format, parseISO, isValid } from 'date-fns';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TableSortLabel,
  TablePagination,
  Tooltip,
  Chip,
  Box,
  Typography,
  IconButton,
  Avatar,
  AvatarGroup,
  useTheme,
  alpha,
  styled
} from '@mui/material';
import {
  Info as InfoIcon,
  ArrowForward as ArrowForwardIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
  Error as ErrorIcon,
  MoreVert as MoreVertIcon,
  Person as PersonIcon
} from '@mui/icons-material';

import UserListDialog from './UserListDialog';
import StatusChip from './StatusChip';

// Styled components
const StyledTableRow = styled(TableRow)(({ theme }) => ({
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.action.hover,
  },
  '&:hover': {
    backgroundColor: alpha(theme.palette.primary.main, 0.04),
  },
  '&.Mui-selected': {
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.12),
    },
  },
  cursor: 'pointer',
  transition: 'all 0.2s ease-in-out',
}));

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  borderBottom: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.5, 2),
  '&:first-of-type': {
    borderTopLeftRadius: theme.shape.borderRadius,
    borderBottomLeftRadius: theme.shape.borderRadius,
  },
  '&:last-child': {
    borderTopRightRadius: theme.shape.borderRadius,
    borderBottomRightRadius: theme.shape.borderRadius,
  },
}));

const StyledStatusChip = styled(Chip)(({ theme, status }) => {
  const statusColors = {
    active: {
      bg: theme.palette.success.light,
      color: theme.palette.success.dark,
      icon: <CheckCircleIcon fontSize="small" />
    },
    expiring: {
      bg: theme.palette.warning.light,
      color: theme.palette.warning.dark,
      icon: <WarningIcon fontSize="small" />
    },
    expired: {
      bg: theme.palette.error.light,
      color: theme.palette.error.dark,
      icon: <ErrorIcon fontSize="small" />
    }
  };

  const colors = statusColors[status] || {
    bg: theme.palette.grey[300],
    color: theme.palette.grey[800],
    icon: <InfoIcon fontSize="small" />
  };

  return {
    backgroundColor: colors.bg,
    color: colors.color,
    fontWeight: 500,
    borderRadius: '6px',
    padding: '4px 8px',
    '& .MuiChip-icon': {
      color: colors.color,
      margin: 0,
      marginRight: 4,
    },
    '&:hover': {
      boxShadow: `0 2px 8px ${alpha(colors.color, 0.2)}`,
    },
  };
});

const CountBadge = styled('span')(({ theme, color = 'primary' }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 24,
  height: 24,
  borderRadius: '12px',
  padding: theme.spacing(0, 1),
  backgroundColor: theme.palette[color].light,
  color: theme.palette[color].dark,
  fontWeight: 600,
  fontSize: '0.75rem',
  lineHeight: 1,
  marginRight: theme.spacing(1),
  '&:last-child': {
    marginRight: 0,
  },
}));

// Table header styles
const headerStyles = (theme) => ({
  background: 'linear-gradient(135deg, #4b6cb7 0%, #182848 100%)',
  color: theme.palette.common.white,
  fontWeight: 600,
  fontSize: '0.8rem',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  border: 'none',
  '&:first-of-type': {
    borderTopLeftRadius: '8px',
  },
  '&:last-child': {
    borderTopRightRadius: '8px',
  },
  '& .MuiTableSortLabel-root': {
    color: 'inherit',
    '&:hover': {
      color: theme.palette.common.white,
      opacity: 0.9,
    },
    '&.Mui-active': {
      color: theme.palette.common.white,
      '& .MuiTableSortLabel-icon': {
        color: theme.palette.common.white,
        opacity: 0.8,
      },
    },
  },
});

// Table row styles
const rowStyles = (theme) => ({
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.action.hover,
  },
  '&:hover': {
    backgroundColor: alpha(theme.palette.primary.light, 0.05),
    transform: 'translateY(-1px)',
    boxShadow: `0 2px 8px ${alpha(theme.palette.primary.main, 0.1)}`,
  },
  transition: 'all 0.2s ease-in-out',
  cursor: 'pointer',
  '&:last-child td, &:last-child th': {
    border: 0,
  },
});

// Table cell styles
const cellStyles = (theme) => ({
  padding: theme.spacing(1.5, 2),
  borderBottom: `1px solid ${theme.palette.divider}`,
  fontSize: '0.875rem',
  color: theme.palette.text.primary,
  '&:first-of-type': {
    borderTopLeftRadius: '8px',
    borderBottomLeftRadius: '8px',
  },
  '&:last-child': {
    borderTopRightRadius: '8px',
    borderBottomRightRadius: '8px',
  },
});

// Helper function to get user avatars
const UserAvatar = React.memo(({ name }) => {
  // Ensure name is a string and get first character
  const displayChar = name && typeof name === 'string' && name.length > 0 
    ? name.charAt(0).toUpperCase() 
    : '?';
    
  // Generate a fallback color if name is invalid
  const bgColor = name && typeof name === 'string' 
    ? stringToColor(name) 
    : '#757569';

  return (
    <Tooltip title={name || 'Unknown user'} arrow>
      <Avatar 
        sx={{ 
          width: 28, 
          height: 28, 
          fontSize: '0.875rem',
          bgcolor: bgColor,
          color: 'white',
          fontWeight: 600,
          border: '2px solid white',
          transition: 'all 0.2s ease-in-out',
          '&:hover': {
            transform: 'scale(1.2)',
            boxShadow: '0 2px 12px rgba(0,0,0,0.25)',
            zIndex: 1,
          }
        }}
      >
        {displayChar}
      </Avatar>
    </Tooltip>
  );
});

// Helper function to generate color from string
function stringToColor(string) {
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
}

const FeatureTable = ({
  features = [],
  onFeatureClick,
  sortBy,
  sortOrder,
  onSort,
  selectedFeature: initialSelectedFeature,
  loading = false,
  page = 0,
  rowsPerPage = 10,
  onPageChange = () => {},
  onRowsPerPageChange = () => {},
  totalCount = 0,
  onUserClick = (username) => {
    // Default implementation shows an alert, can be overridden by parent
    console.log('User clicked:', username);
  }
}) => {
  const theme = useTheme();
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [userListOpen, setUserListOpen] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState([]);

  const handleUserListOpen = useCallback((feature) => {
    setSelectedFeature(feature);
    if (feature && feature.users) {
      setSelectedUsers(Array.isArray(feature.users) ? feature.users : []);
    } else {
      setSelectedUsers([]);
    }
    setUserListOpen(true);
  }, []);

  const handleUserListClose = () => {
    setUserListOpen(false);
    setSelectedFeature(null);
  };
  
  const handleSort = (property) => (event) => {
    const isAsc = sortBy === property && sortOrder === 'asc';
    onSort(property, isAsc ? 'desc' : 'asc');
  };
  
  const handleChangePage = (event, newPage) => {
    onPageChange(newPage);
  };
  
  const handleChangeRowsPerPage = (event) => {
    onRowsPerPageChange(parseInt(event.target.value, 10));
    onPageChange(0);
  };
  
  const renderStatusChip = (status, expiryDate) => {
    // If status is not provided, try to determine it from the expiry date
    let displayStatus = status?.toLowerCase() || 'unknown';
    
    // If we have an expiry date but no status, calculate it
    if (expiryDate && (!status || status === 'unknown')) {
      const today = new Date();
      const expiry = new Date(expiryDate);
      const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
      
      if (expiry < today) {
        displayStatus = 'expired';
      } else if (daysToExpiry <= 30) {
        displayStatus = 'expiring_soon';
      } else {
        displayStatus = 'active';
      }
    }
    
    return <StatusChip status={displayStatus} expiryDate={expiryDate} />;
  };
  
  const renderUsers = (users = []) => {
    if (!users || users.length === 0) {
      return (
        <Box display="flex" alignItems="center">
          <CountBadge>0</CountBadge>
        </Box>
      );
    }
    
    return (
      <Box display="flex" alignItems="center">
        <CountBadge color={users.length > 1 ? 'secondary' : 'primary'}>
          {users.length}
        </CountBadge>
        <AvatarGroup max={4} sx={{ '& .MuiAvatar-root': { width: 28, height: 28, fontSize: '0.75rem' } }}>
          {users.slice(0, 4).map((user, index) => (
            <UserAvatar 
              key={index}
              alt={user.name || `User ${index + 1}`}
              src={user.avatar}
            >
              {user.name ? user.name.charAt(0).toUpperCase() : <PersonIcon fontSize="small" />}
            </UserAvatar>
          ))}
        </AvatarGroup>
      </Box>
    );
  };

  // Define column configurations with fixed widths and alignment
  const columns = [
    { 
      id: 'feature', 
      label: 'Feature', 
      sortable: true,
      width: '20%',
      align: 'left'
    },
    { 
      id: 'version', 
      label: 'Version', 
      sortable: true,
      width: '8%',
      align: 'center'
    },
    { 
      id: 'expiry', 
      label: 'Expiry', 
      sortable: true,
      width: '10%',
      align: 'center'
    },
    { 
      id: 'total', 
      label: 'TOTAL', 
      sortable: true,
      width: '8%',
      align: 'center',
      numeric: true
    },
    { 
      id: 'inUse', 
      label: 'IN USE', 
      sortable: true,
      width: '8%',
      align: 'center',
      numeric: true
    },
    { 
      id: 'available', 
      label: 'AVAILABLE', 
      sortable: true,
      width: '10%',
      align: 'center',
      numeric: true
    },
    { 
      id: 'users', 
      label: 'USERS', 
      sortable: true,
      width: '12%',
      align: 'center',
      numeric: true
    },
    { 
      id: 'host', 
      label: 'Host', 
      sortable: true,
      width: '12%',
      align: 'left'
    },
    { 
      id: 'startDate', 
      label: 'Start Date', 
      sortable: true,
      width: '10%',
      align: 'center'
    },
    { 
      id: 'status', 
      label: 'Status', 
      sortable: true,
      width: '10%',
      align: 'center'
    },
    { 
      id: 'actions', 
      label: '', 
      sortable: false,
      width: '5%',
      align: 'center'
    },
  ];

  // Custom cell style with monospaced font for numeric columns
  const numericCellStyle = {
    fontFamily: '\'Roboto Mono\', monospace',
    fontSize: '0.875rem',
    fontWeight: 500,
    textAlign: 'center',
    padding: '12px 8px',
    whiteSpace: 'nowrap',
    color: theme.palette.text.primary
  };

  const handleUserClick = useCallback((username) => {
    console.log('User clicked:', username);
    if (onUserClick && username) {
      onUserClick(username);
    }
  }, [onUserClick]);

  return (
    <>
      {selectedFeature && (
        <UserListDialog
          open={userListOpen}
          onClose={() => setUserListOpen(false)}
          users={selectedUsers}
          featureName={selectedFeature?.feature || 'this feature'}
        />
      )}
      <TableContainer 
        component={Paper}
        elevation={0}
        sx={{
          borderRadius: 2,
          border: `1px solid ${theme.palette.divider}`,
          width: '100%',
          overflowX: 'auto',
          '& .MuiTable-root': {
            tableLayout: 'fixed',
            minWidth: '100%',
          },
        }}
      >
      <Table>
        <TableHead>
          <TableRow sx={{
            backgroundColor: theme.palette.background.paper,
            '& th': {
              fontWeight: 600,
              color: theme.palette.text.secondary,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              fontSize: '0.75rem',
              borderBottom: `1px solid ${theme.palette.divider}`,
              backgroundColor: alpha(theme.palette.primary.main, 0.02),
              '&:first-of-type': {
                borderTopLeftRadius: theme.shape.borderRadius,
              },
              '&:last-child': {
                borderTopRightRadius: theme.shape.borderRadius,
              },
            },
          }}>
            {columns.map((column) => {
              const isActive = sortBy === column.id;
              return (
                <StyledTableCell
                  key={column.id}
                  align={column.align}
                  padding={column.disablePadding ? 'none' : 'normal'}
                  sortDirection={isActive ? sortOrder : false}
                  sx={{
                    width: column.width,
                    minWidth: column.width,
                    maxWidth: column.width,
                    padding: '12px 8px',
                    '&:hover': column.sortable ? {
                      backgroundColor: alpha(theme.palette.primary.main, 0.04),
                      cursor: 'pointer',
                    } : {},
                    ...(column.numeric ? {
                      fontFamily: '\'Roboto Mono\', monospace',
                      fontWeight: 500,
                    } : {})
                  }}
                  onClick={column.sortable ? handleSort(column.id) : undefined}
                >
                  {column.sortable ? (
                    <TableSortLabel
                      active={isActive}
                      direction={isActive ? sortOrder : 'asc'}
                      sx={{
                        '&:hover': {
                          color: theme.palette.primary.main,
                        },
                        '&.Mui-active': {
                          color: theme.palette.primary.main,
                        },
                      }}
                    >
                      <Typography variant="subtitle2" fontWeight={600}>
                        {column.label}
                      </Typography>
                      {isActive && (
                        <Box component="span" sx={{
                          border: 0,
                          clip: 'rect(0 0 0 0)',
                          height: 1,
                          margin: -1,
                          overflow: 'hidden',
                          padding: 0,
                          position: 'absolute',
                          top: 20,
                          width: 1,
                        }}>
                          {sortOrder === 'desc' ? 'sorted descending' : 'sorted ascending'}
                        </Box>
                      )}
                    </TableSortLabel>
                  ) : (
                    <Typography variant="subtitle2" fontWeight={600}>
                      {column.label}
                    </Typography>
                  )}
                </StyledTableCell>
              );
            })}
          </TableRow>
        </TableHead>
        <TableBody>
          {features.map((feature, index) => {
            const expiryDate = feature.expiryDate ? new Date(feature.expiryDate) : null;
            const isExpired = expiryDate && expiryDate < new Date();
            const expiryText = expiryDate ? format(expiryDate, 'MMM d, yyyy') : 'Perpetual';
            const startDate = feature.startDate ? format(new Date(feature.startDate), 'MMM d, yyyy') : 'N/A';
            
            const isSelected = selectedFeature?.id === feature.id;
            return (
              <StyledTableRow
                key={feature.id || index}
                hover
                onClick={() => onFeatureClick(feature)}
                selected={isSelected}
                sx={{
                  '&.Mui-selected': {
                    backgroundColor: alpha(theme.palette.primary.main, 0.04),
                    '&:hover': {
                      backgroundColor: alpha(theme.palette.primary.main, 0.08),
                    },
                  },
                }}
              >
                <StyledTableCell 
                  component="th" 
                  scope="row" 
                  sx={{
                    ...cellStyles,
                    width: '20%',
                    minWidth: '20%',
                    maxWidth: '20%',
                    padding: '12px 16px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar 
                      sx={{ 
                        width: 28, 
                        height: 28, 
                        bgcolor: stringToColor(feature.feature),
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                        fontSize: '0.875rem',
                        fontWeight: 600
                      }}
                    >
                      {feature.feature.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.2 }}>
                        {feature.feature}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {feature.tool}
                      </Typography>
                    </Box>
                  </Box>
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '8%',
                    minWidth: '8%',
                    maxWidth: '8%',
                    padding: '12px 8px',
                    textAlign: 'center'
                  }}
                >
                  <Chip 
                    label={feature.version || 'N/A'} 
                    size="small"
                    variant="outlined"
                    color="default"
                    sx={{ 
                      fontWeight: 500,
                      fontSize: '0.7rem',
                      borderRadius: '4px',
                      backgroundColor: alpha(theme.palette.primary.light, 0.1),
                      borderColor: alpha(theme.palette.primary.main, 0.2),
                      color: theme.palette.primary.dark,
                      height: '24px',
                      margin: '0 auto',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '50px'
                    }}
                  />
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '10%',
                    minWidth: '10%',
                    maxWidth: '10%',
                    padding: '12px 8px',
                    textAlign: 'center'
                  }}
                >
                  <Chip 
                    size="small" 
                    label={expiryText} 
                    color={isExpired ? 'error' : 'default'}
                    variant={isExpired ? 'filled' : 'outlined'}
                    sx={{
                      fontWeight: 500,
                      fontSize: '0.7rem',
                      borderRadius: '4px',
                      margin: '0 auto',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '80px',
                      height: '24px',
                      ...(isExpired ? {} : {
                        backgroundColor: alpha(theme.palette.success.light, 0.1),
                        borderColor: alpha(theme.palette.success.main, 0.2),
                        color: theme.palette.success.dark
                      })
                    }}
                  />
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '8%',
                    minWidth: '8%',
                    maxWidth: '8%',
                    padding: '12px 8px',
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: '0.9375rem',
                    fontWeight: 700,
                    textAlign: 'center',
                    color: theme.palette.text.primary,
                    verticalAlign: 'middle'
                  }}
                >
                  {feature.total || '∞'}
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '8%',
                    minWidth: '8%',
                    maxWidth: '8%',
                    padding: '12px 8px',
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: '0.9375rem',
                    fontWeight: 700,
                    textAlign: 'center',
                    color: theme.palette.primary.dark,
                    verticalAlign: 'middle'
                  }}
                >
                  {feature.inUse || 0}
                </StyledTableCell>
                <StyledTableCell 
                  sx={{ 
                    ...cellStyles,
                    width: '10%',
                    minWidth: '10%',
                    maxWidth: '10%',
                    padding: '12px 8px',
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: '0.9375rem',
                    fontWeight: 700,
                    textAlign: 'center',
                    color: feature.available > 0 ? theme.palette.success.dark : theme.palette.error.main,
                    verticalAlign: 'middle'
                  }}
                >
                  {feature.available >= 0 ? feature.available : '∞'}
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '12%',
                    minWidth: '12%',
                    maxWidth: '12%',
                    padding: '8px',
                    textAlign: 'center',
                    verticalAlign: 'middle',
                    cursor: 'pointer',
                    '&:hover': {
                      backgroundColor: alpha(theme.palette.primary.main, 0.04),
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleUserListOpen(feature);
                  }}
                >
                  <Box 
                    sx={{ 
                      display: 'flex', 
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: 0.5,
                      padding: '4px 0',
                      position: 'relative',
                      zIndex: 1
                    }}
                  >
                    {feature.users && feature.users.length > 0 ? (
                      <Box 
                        sx={{ 
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.5,
                          flexWrap: 'nowrap',
                          padding: '4px 8px',
                          borderRadius: '12px',
                          backgroundColor: alpha(theme.palette.primary.light, 0.05),
                          '&:hover': {
                            backgroundColor: alpha(theme.palette.primary.main, 0.08),
                          }
                        }}
                      >
                        <Typography 
                          variant="body2" 
                          sx={{ 
                            fontWeight: 600,
                            color: theme.palette.text.secondary,
                            mr: 0.5,
                            minWidth: '16px'
                          }}
                        >
                          {feature.users.length}
                        </Typography>
                        
                        {/* First User */}
                        {feature.users[0] && (
                          <Box 
                            component="span" 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUserClick(String(feature.users[0]));
                            }}
                          >
                            <UserAvatar 
                              name={String(feature.users[0])} 
                            />
                          </Box>
                        )}
                        
                        {/* Second User */}
                        {feature.users[1] && (
                          <Box 
                            component="span" 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUserClick(String(feature.users[1]));
                            }}
                          >
                            <UserAvatar 
                              name={String(feature.users[1])} 
                            />
                          </Box>
                        )}
                        
                        {/* More Users Indicator */}
                        {feature.users.length > 2 && (
                          <Box 
                            component="span"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Show all users in a tooltip or dialog
                              const userList = feature.users.slice(2).join(', ');
                              alert(`Other users: ${userList}`);
                            }}
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              bgcolor: theme.palette.grey[200],
                              color: theme.palette.grey[700],
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              '&:hover': {
                                bgcolor: theme.palette.grey[300],
                                transform: 'scale(1.1)'
                              },
                              transition: 'all 0.2s ease-in-out'
                            }}
                          >
                            +{feature.users.length - 2}
                          </Box>
                        )}
                      </Box>
                    ) : (
                      <Typography variant="caption" color="textSecondary">
                        -
                      </Typography>
                    )}
                  </Box>
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '12%',
                    minWidth: '12%',
                    maxWidth: '12%',
                    padding: '12px 8px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textAlign: 'left',
                    verticalAlign: 'middle'
                  }}
                >
                  <Chip 
                    label={feature.host || 'N/A'} 
                    size="small"
                    variant="outlined"
                    color="default"
                    sx={{ 
                      fontWeight: 400,
                      fontSize: '0.7rem',
                      borderRadius: '4px',
                      backgroundColor: alpha(theme.palette.grey[200], 0.5),
                      border: 'none',
                      color: theme.palette.text.secondary,
                      maxWidth: '100%',
                      '& .MuiChip-label': {
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        padding: '0 8px'
                      }
                    }}
                  />
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '10%',
                    minWidth: '10%',
                    maxWidth: '10%',
                    padding: '12px 8px',
                    textAlign: 'center',
                    verticalAlign: 'middle'
                  }}
                >
                  <Typography 
                    variant="body2" 
                    color="text.secondary"
                    sx={{
                      fontSize: '0.8125rem',
                      fontFamily: '"Roboto Mono", monospace',
                      letterSpacing: '0.01em'
                    }}
                  >
                    {feature.startDate ? (
                      isValid(new Date(feature.startDate)) 
                        ? format(new Date(feature.startDate), 'MMM d, yyyy')
                        : 'N/A'
                    ) : 'N/A'}
                  </Typography>
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '10%',
                    minWidth: '10%',
                    maxWidth: '10%',
                    padding: '12px 8px',
                    textAlign: 'center',
                    verticalAlign: 'middle'
                  }}
                >
                  {renderStatusChip(feature.status, feature.expiry_date || feature.expiry)}
                </StyledTableCell>
                <StyledTableCell 
                  sx={{
                    ...cellStyles,
                    width: '5%',
                    minWidth: '5%',
                    maxWidth: '5%',
                    padding: '8px',
                    textAlign: 'center',
                    verticalAlign: 'middle'
                  }}
                >
                  <Tooltip title="View details">
                    <IconButton 
                      size="small" 
                      onClick={(e) => {
                        e.stopPropagation();
                        onFeatureClick(feature);
                      }}
                      sx={{
                        color: theme.palette.primary.main,
                        backgroundColor: alpha(theme.palette.primary.main, 0.1),
                        '&:hover': {
                          backgroundColor: alpha(theme.palette.primary.main, 0.2),
                        },
                        padding: '6px',
                        transition: 'all 0.2s ease-in-out',
                      }}
                    >
                      <InfoIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </StyledTableCell>
              </StyledTableRow>
            );
          })}
        </TableBody>
      </Table>
      <TablePagination
        rowsPerPageOptions={[10, 25, 50, 100]}
        component="div"
        count={totalCount}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={handleChangePage}
        onRowsPerPageChange={handleChangeRowsPerPage}
      />
    </TableContainer>
    </>
  );
};

export default FeatureTable;
