import React, { useState, useEffect, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import axios from 'axios';
import { 
  Box, 
  Button, 
  Card, 
  CardContent, 
  CardHeader, 
  CircularProgress, 
  Divider, 
  FormControl,
  Grid, 
  IconButton,
  InputAdornment, 
  LinearProgress, 
  Menu,
  MenuItem,
  Paper, 
  Select,
  Skeleton,
  Tab,
  Tabs,
  TextField,
  Tooltip, 
  Typography, 
  alpha, 
  createTheme,
  styled, 
  useTheme, 
  ToggleButton, 
  ToggleButtonGroup,
  ThemeProvider,
  ListItemIcon,
  ListItemText
} from '@mui/material';
import { 
  Search as SearchIcon, 
  Refresh as RefreshIcon, 
  GridView as GridViewIcon, 
  TableView as TableViewIcon,
  Description as LicenseIcon,
  PictureAsPdf as PictureAsPdfIcon,
  TableChart as CsvIcon,
  Email as EmailIcon,
  Memory as MemoryIcon,
  Download as DownloadIcon,
  ArrowDropDown as ArrowDropDownIcon,
  FilterList as FilterIcon,
  CheckCircleOutline as CheckCircleOutlineIcon,
  EventAvailable as EventAvailableIcon,
  Speed as SpeedIcon,
  DonutLarge as DonutLargeIcon,
  BarChart as BarChartIcon,
  InfoOutlined as InfoOutlinedIcon,
  Extension as ExtensionIcon,
  Storage as StorageIcon,
  FiberManualRecord as FiberManualRecordIcon,
  Dns as DnsIcon,
  Security as SecurityIcon,
  Alert as AlertIcon,
  InsertChart as ChartIcon,
  TableChart as TableIcon,
  TableRows as TableIcon2,
  PictureAsPdf as PdfIcon
} from '@mui/icons-material';
import LicenseViewer from '../LicenseViewer';
import { generateLicensePdf } from '../../utils/generatePdf';

// Import Alert and AlertTitle from MUI
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { 
  PieChart, 
  Pie, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip as RechartsTooltip, 
  Legend, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import FeatureTable from './FeatureTable';
import FeatureDetail from './FeatureDetail';
import LicenseFileViewer from './LicenseFileViewer';
import StatusChip from './StatusChip';
import UserListDialog from './UserListDialog';

// Error boundary for charts
class ChartErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Chart error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box 
          sx={{ 
            height: '100%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            flexDirection: 'column',
            p: 2,
            textAlign: 'center',
            color: 'text.secondary'
          }}
        >
          <Typography variant="body2" color="error">
            Failed to load chart data
          </Typography>
          <Button 
            size="small" 
            onClick={() => this.setState({ hasError: false })}
            sx={{ mt: 1 }}
          >
            Retry
          </Button>
        </Box>
      );
    }

    return this.props.children;
  }
}

// Function to transform API data to match the expected format
const transformLicenseData = (apiResponse) => {
  const featuresMap = new Map(); // Use a Map to track unique features by composite key
  
  // Check if the API response is in the expected format
  if (!apiResponse.success) {
    console.error('Unexpected API response format:', apiResponse);
    return [];
  }
  
  // Handle both old files-based format and new direct features array format
  let featuresList = [];
  if (apiResponse.files) {
    // Old format: features are nested under files
    Object.entries(apiResponse.files).forEach(([filename, fileData]) => {
      if (fileData && !fileData.error && fileData.features) {
        // Add filename and server to each feature
        const featuresWithSource = fileData.features.map(feature => ({
          ...feature,
          _filename: filename,
          _server: fileData.server || 'N/A'
        }));
        featuresList = featuresList.concat(featuresWithSource);
      }
    });
  } else if (apiResponse.features) {
    // New format: features are directly in the response
    featuresList = apiResponse.features;
  }
  
  // Process each feature
  featuresList.forEach(feature => {
    if (!feature) return;
    
    const toolName = feature.tool || 'Unknown';
    const featureName = feature.feature || 'Unknown Feature';
    // Ensure version is properly extracted - check both version and version_raw fields
    const version = feature.version || (feature.version_raw ? feature.version_raw.toString() : 'N/A');
    
    // Create a unique key for this feature
    const featureKey = `${featureName}-${toolName}-${version}`.toLowerCase();
    
    // Process users data to ensure it's in the correct format
    const users = (feature.users || []).map(user => ({
      username: user.user_name || user.username || 'Unknown',
      uses: user.uses || 1,
      hosts: user.hosts || [],
      timestamps: user.timestamps || [],
      startTime: user.timestamps && user.timestamps.length > 0 ? user.timestamps[0] : null,
      lastActive: user.timestamps && user.timestamps.length > 0 ? 
        user.timestamps[user.timestamps.length - 1] : null
    }));
    
    // If we've already seen this feature, merge the user data
    if (featuresMap.has(featureKey)) {
      const existingFeature = featuresMap.get(featureKey);
      // Merge users, avoiding duplicates
      const existingUsernames = new Set(existingFeature.users.map(u => u.username.toLowerCase()));
      const newUsers = users.filter(user => !existingUsernames.has(user.username.toLowerCase()));
      existingFeature.users = [...existingFeature.users, ...newUsers];
      existingFeature.inUse += feature.in_use || 0;
      existingFeature.available = Math.max(0, existingFeature.total - existingFeature.inUse);
      // Keep the earliest expiry date
      if (feature.expiry_date) {
        const today = new Date();
        const expiry = new Date(feature.expiry_date);
        const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
        
        existingFeature.expiry = feature.expiry_date;
        existingFeature.expiry_date = feature.expiry_date;
        
        if (expiry < today) {
          existingFeature.status = 'expired';
        } else if (daysToExpiry <= 30) {
          existingFeature.status = 'expiring_soon';
        } else {
          existingFeature.status = 'active';
        }
      } else {
        existingFeature.status = 'expiry_unknown';
      }
    } else {
      // Determine status based on expiry date
      let status = 'expiry_unknown';
      if (feature.expiry_date) {
        const today = new Date();
        const expiry = new Date(feature.expiry_date);
        const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
        
        if (expiry < today) {
          status = 'expired';
        } else if (daysToExpiry <= 30) {
          status = 'expiring_soon';
        } else {
          status = 'active';
        }
      }
      
      // Add new feature to the map
      featuresMap.set(featureKey, {
        id: featuresMap.size + 1,
        version: version,
        feature: featureName,
        tool: toolName,
        expiry: feature.expiry_raw || 'N/A',
        expiry_date: feature.expiry_date,
        startDate: feature.start_date || feature.issue_date || null,
        total: feature.total_licenses || 0,
        inUse: feature.in_use || 0,
        available: feature.available || 0,
        host: feature._server || 'N/A',
        status: status,
        filename: feature._filename || 'N/A',
        vendor: toolName,
        users: users,
        _rawUsers: feature.users || []
      });
    }
  });
  
  // Convert the map values to an array
  const features = Array.from(featuresMap.values());
  console.log('Transformed features:', features); // Debug log
  return features;
};

// Custom theme for the dashboard
const dashboardTheme = createTheme({
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 700, fontSize: '2rem', lineHeight: 1.2 },
    h2: { fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.3 },
    h3: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.4 },
    body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
    button: { textTransform: 'none', fontWeight: 500 }
  },
  palette: {
    primary: { main: '#4b6cb7', light: '#7d9bd4', dark: '#2a4a8a', contrastText: '#fff' },
    secondary: { main: '#ff7043', light: '#ffa270', dark: '#c63f17', contrastText: '#fff' },
    error: { main: '#f44336', light: '#e57373', dark: '#d32f2f', contrastText: '#fff' },
    warning: { main: '#ff9800', light: '#ffb74d', dark: '#f57c00', contrastText: '#fff' },
    success: { main: '#4caf50', light: '#81c784', dark: '#388e3c', contrastText: '#fff' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: { primary: '#1e293b', secondary: '#64748b', disabled: '#94a3b8' },
    divider: '#e2e8f0'
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow: 'none',
          padding: '8px 16px',
          textTransform: 'none',
          fontWeight: 500,
          '&:hover': { boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }
        }
      }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
          border: '1px solid',
          borderColor: 'divider',
          transition: 'all 0.3s ease',
          '&:hover': { boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }
        }
      }
    }
  }
});

// Styled components
const GradientBox = styled(Box)(({ theme }) => ({
  background: 'linear-gradient(135deg, #4b6cb7 0%, #182848 100%)',
  color: theme.palette.common.white,
  padding: theme.spacing(3, 4),
  borderRadius: '12px',
  marginBottom: theme.spacing(4),
  boxShadow: '0 4px 20px 0 rgba(0,0,0,0.1)'
}));

const StatCard = styled(Card)(({ theme }) => ({
  borderRadius: '12px',
  padding: theme.spacing(3),
  height: '100%',
  background: theme.palette.background.paper,
  boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
  border: '1px solid',
  borderColor: theme.palette.divider,
  transition: 'all 0.3s ease',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 6px 16px rgba(0,0,0,0.08)'
  }
}));

const StatIcon = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'color',
})(({ theme, color = 'primary' }) => ({
  width: 44,
  height: 44,
  borderRadius: '12px',
  backgroundColor: alpha(theme.palette[color].main, 0.1),
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: theme.palette[color].main,
  fontSize: '1.25rem'
}));

const LinearProgressWithLabel = ({ value = 0, color = 'primary', ...props }) => {
  // Ensure value is a valid number between 0 and 100
  const progressValue = Math.min(100, Math.max(0, Number(value) || 0));
  
  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <Box sx={{ width: '100%', mr: 1 }}>
        <LinearProgress 
          variant="determinate"
          value={progressValue}
          color={color}
          {...props} 
          sx={{
            height: 8,
            borderRadius: 4,
            backgroundColor: (theme) => alpha(theme.palette[color].main, 0.1),
            '& .MuiLinearProgress-bar': {
              borderRadius: 4
            },
            ...props.sx
          }}
        />
      </Box>
    </Box>
  );
};

// Add prop validation
LinearProgressWithLabel.propTypes = {
  value: PropTypes.number,
  color: PropTypes.oneOf(['primary', 'secondary', 'error', 'info', 'success', 'warning'])
};

const StyledButton = styled(Button)({
  textTransform: 'none',
  borderRadius: '24px',
  padding: '8px 20px',
  fontWeight: 500,
  boxShadow: 'none',
  '&:hover': {
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
  }
});

const Dashboard = () => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [view, setView] = useState('table');
  const [exportAnchorEl, setExportAnchorEl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [features, setFeatures] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTool, setSelectedTool] = useState('All');
  const [availableTools, setAvailableTools] = useState(['All']);
  const [toolCounts, setToolCounts] = useState({});
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [featuresByTool, setFeaturesByTool] = useState({});
  const [availableFeatures, setAvailableFeatures] = useState([]);
  const [selectedFeatureFilter, setSelectedFeatureFilter] = useState('All');
  const [licenseViewerOpen, setLicenseViewerOpen] = useState(false);
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [activeTab, setActiveTab] = useState(0);
  const [licenseFiles, setLicenseFiles] = useState({});
  const [sortBy, setSortBy] = useState('feature');
  const [sortOrder, setSortOrder] = useState('asc');
  const [userListOpen, setUserListOpen] = useState(false);
  
  // Fetch features for a specific tool
  const fetchFeaturesByTool = useCallback(async (tool) => {
    if (tool === 'All') {
      setAvailableFeatures([]);
      setSelectedFeatureFilter('All');
      return;
    }
    
    try {
      const response = await axios.get(`/api/features/by-tool/${tool}`);
      if (response.data.success) {
        setFeaturesByTool(prev => ({
          ...prev,
          [tool]: response.data.features
        }));
        setAvailableFeatures(response.data.features);
      }
    } catch (err) {
      console.error('Error fetching features for tool:', tool, err);
      setAvailableFeatures([]);
    }
  }, []);

  // Handle tool filter change
  const handleToolChange = useCallback((event) => {
    const tool = event.target.value;
    setSelectedTool(tool);
    
    // Reset feature filter first
    setSelectedFeatureFilter('All');
    
    // If 'All' is selected, clear available features
    if (tool === 'All') {
      setAvailableFeatures([]);
      return;
    }
    
    // Filter features for the selected tool from existing data first
    const toolFeatures = features
      .filter(f => f.tool && f.tool.toLowerCase() === tool.toLowerCase())
      .map(f => f.feature)
      .filter((f, i, arr) => arr.indexOf(f) === i); // Get unique features
    
    if (toolFeatures.length > 0) {
      setAvailableFeatures(toolFeatures);
    }
    
    // Then fetch features from the API to ensure we have the latest data
    fetchFeaturesByTool(tool);
  }, [fetchFeaturesByTool, features]);

  // Handle sort change
  const handleSort = useCallback((property) => {
    const isAsc = sortBy === property && sortOrder === 'asc';
    setSortOrder(isAsc ? 'desc' : 'asc');
    setSortBy(property);
  }, [sortBy, sortOrder]);
  
  // Handle closing the feature detail dialog
  const handleCloseDetail = useCallback(() => {
    console.log('Closing feature detail');
    setSelectedFeature(null);
  }, []);
  
  // Handle opening a feature detail
  const handleOpenFeatureDetail = useCallback((feature) => {
    console.log('Opening feature detail for:', feature?.feature);
    setSelectedFeature(feature);
    // Open the license file viewer when a feature is clicked
    setLicenseViewerOpen(true);
  }, []);

  // Handle feature click from the table
  const handleFeatureClick = useCallback((feature) => {
    console.log('Feature clicked:', feature?.feature);
    
    // Create a new object to ensure state updates
    const featureWithUsers = {
      ...feature,
      users: Array.isArray(feature.users) ? [...feature.users] : []
    };
    
    console.log('Setting selectedFeature and opening license viewer for:', featureWithUsers.feature);
    setSelectedFeature(featureWithUsers);
    setLicenseViewerOpen(true);
  }, []);
  
  // Handle user click from the table
  const handleUserClick = useCallback((feature) => {
    console.log('User list requested for feature:', feature.feature);
    console.log('Users data:', feature.users);
    
    // If feature.users is an array, use it directly
    if (Array.isArray(feature.users) && feature.users.length > 0) {
      setSelectedFeature({
        ...feature,
        users: feature.users.map(user => ({
          username: user.username || user.user_name || 'Unknown',
          host: user.host || (user.hosts && user.hosts[0]) || 'N/A',
          sessions: user.uses || user.sessions || 1,
          startTime: user.startTime || (user.timestamps && user.timestamps[0]) || null,
          lastActive: user.lastActive || (user.timestamps && user.timestamps[user.timestamps.length - 1]) || null,
          status: 'active',
          timestamps: user.timestamps || []
        }))
      });
    } else {
      // If no users array, create a default user from the feature
      setSelectedFeature({
        ...feature,
        users: [{
          username: 'No users found',
          host: 'N/A',
          sessions: 0,
          startTime: null,
          lastActive: null,
          status: 'inactive'
        }]
      });
    }
    
    setUserListOpen(true);
  }, []);
  
  // Handle closing the user list dialog
  const handleUserListClose = useCallback(() => {
    setUserListOpen(false);
  }, []);
  
  // Cache for storing previous data to enable optimistic UI
  const featuresCache = React.useRef([]);
  // Debounce timer ref
  const debounceTimer = React.useRef(null);

  // Memoize filtered and sorted features to prevent unnecessary re-renders
  const filteredFeatures = React.useMemo(() => {
    console.log('=== FILTERING FEATURES ===');
    console.log('Total features:', features.length);
    console.log('Selected tool:', selectedTool);
    console.log('Search term:', searchTerm);
    console.log('Expiry filter:', expiryFilter);
    
    let result = [...features];
    
    // First apply tool filter if a specific tool is selected
    if (selectedTool && selectedTool !== 'All') {
      result = result.filter(feature => {
        console.log(`Checking tool filter for ${feature.feature} (tool: ${feature.tool})`);
        
        if (!feature.tool) return false;
        
        const selectedToolLower = selectedTool.toLowerCase().trim();
        const featureToolLower = feature.tool.toLowerCase().trim();
        const vendorLower = (feature.vendor || '').toLowerCase().trim();
        
        console.log(`Filtering: Selected='${selectedToolLower}', FeatureTool='${featureToolLower}', Vendor='${vendorLower}'`);
        
        // Special handling for different tool name variations
        if (selectedToolLower === 'cadence') {
          console.log('Processing Cadence feature:', feature.feature);
          // First, check if the feature is from a Cadence file or has Cadence in vendor/tool
          const isFromCadenceFile = 
            (feature.filename && 
              (feature.filename.toLowerCase().includes('cadence') ||
               feature.filename.toLowerCase().includes('cds'))) ||
            featureToolLower.includes('cadence') || 
            vendorLower.includes('cadence');
          
          // If it's from a Cadence file, include it
          if (isFromCadenceFile) {
            console.log(`Including Cadence feature: ${feature.feature} from ${feature.filename}`);
            return true;
          }
          
          // For features not from Cadence files, check if they match known Cadence patterns
          const featureName = (feature.feature || '').toLowerCase().trim();
          
          // Common Cadence feature patterns
          const cadencePatterns = [
            /^[a-z]+_[a-z_]+_cds/i,  // e.g., feature_cds, feature_name_cds
            /^cds_/i,                // e.g., cds_feature
            /^[a-z]+_cds_/i,         // e.g., feature_cds_version
            /_cds$/i,                // e.g., feature_cds
            /^[a-z]+_[0-9]+_cds/i,   // e.g., feature_123_cds
            /^[a-z]+_[a-z]+[0-9]+$/i, // e.g., virtuoso61
            /^[a-z]+[0-9]+[a-z]+$/i  // e.g., genus123a
          ];
          
          // Check if feature matches any Cadence pattern
          const matchesPattern = cadencePatterns.some(pattern => pattern.test(featureName));
          
          // Log the feature check for debugging
          console.log(`Cadence pattern check for ${feature.feature}:`, {
            tool: featureToolLower,
            vendor: vendorLower,
            filename: feature.filename,
            matchesPattern,
            isFromCadenceFile
          });
          
          return matchesPattern;
        }
        else if (selectedToolLower === 'synopsys') {
          console.log('Processing Synopsys feature:', feature.feature);
          
          // First, check if the feature is from a Synopsys file or has Synopsys in vendor/tool
          const isFromSynopsysFile = 
            (feature.filename && 
              (feature.filename.toLowerCase().includes('synopsys') || 
               feature.filename.toLowerCase().includes('sps'))) ||
            featureToolLower.includes('synopsys') || 
            vendorLower.includes('synopsys');
          
          // If it's from a Synopsys file, include it
          if (isFromSynopsysFile) {
            console.log(`✅ Including Synopsys feature: ${feature.feature} from ${feature.filename}`);
            return true;
          }
          
          // For features not from Synopsys files, check if they match known Synopsys patterns
          const featureName = (feature.feature || '').toLowerCase().trim();
          
          // Common Synopsys feature patterns - expanded list
          const synopsysPatterns = [
            /^[a-z]+_[a-z_]+_sps/i,  // e.g., feature_sps, feature_name_sps
            /^sps_/i,                // e.g., sps_feature
            /^[a-z]+_sps_/i,         // e.g., feature_sps_version
            /_sps$/i,                // e.g., feature_sps
            /^[a-z]+_[0-9]+$/i,      // e.g., feature_123
            /^[0-9]+$/i,             // e.g., 12345
            /^[a-z]+_[0-9]+[a-z]?$/i, // e.g., feature_123a
            /^[a-z]+[0-9]+$/i,       // e.g., feature123
            /^[a-z]+[0-9]+[a-z]+$/i, // e.g., feature123a
            /^[a-z]+_[a-z]+$/i,      // e.g., dc_shell
            /^[a-z]+_[a-z]+[0-9]+$/i, // e.g., design_vision2023
            /^[a-z]+_[0-9]+[a-z]+$/i, // e.g., vcs_2023a
            /^[a-z]+[0-9]+_[a-z]+$/i  // e.g., vcs2023_64
          ];
          
          // Check if feature matches any Synopsys pattern
          const matchesPattern = synopsysPatterns.some(pattern => {
            const matches = pattern.test(featureName);
            if (matches) {
              console.log(`✅ Pattern ${pattern} matched for ${featureName}`);
            }
            return matches;
          });
          
          // Log the feature check for debugging
          console.log(`🔍 Synopsys check for ${feature.feature}:`, {
            tool: featureToolLower,
            vendor: vendorLower,
            filename: feature.filename,
            matchesPattern,
            isFromSynopsysFile,
            featureName
          });
          
          return matchesPattern || isFromSynopsysFile;
        }
        else if (selectedToolLower.includes('mentor') || selectedToolLower.includes('mgs')) {
          console.log(`Processing Mentor Graphics feature: ${feature.feature}`);
          
          // First, check if the feature is from a Mentor Graphics file or has Mentor in vendor/tool
          const isFromMentorFile = 
            (feature.filename && 
              (feature.filename.toLowerCase().includes('mentor') || 
               feature.filename.toLowerCase().includes('mgs') ||
               feature.filename.toLowerCase().includes('mentor_graphics'))) ||
            featureToolLower.includes('mentor') || 
            featureToolLower.includes('mgs') ||
            vendorLower.includes('mentor') || 
            vendorLower.includes('mgs');
            
          // Also check for Mentor feature patterns
          const isMentorFeature = (feature.feature || '').toLowerCase().startsWith('mgc_');
          
          // Exclude Synopsys files
          const isSynopsysFile = (feature.filename || '').toLowerCase().includes('synopsys');
          
          return isFromMentorFile || (isMentorFeature && !isSynopsysFile);
        }
        
        // Default case - should not reach here
        return false;
      });
      
      console.log(`Filtered features for ${selectedTool}:`, result);
    }
    
    // Apply expiry filter if needed
    if (expiryFilter === 'expired') {
      const today = new Date();
      result = result.filter(feature => new Date(feature.expiry) < today);
    } else if (expiryFilter === 'expiring') {
      const today = new Date();
      const nextWeek = new Date();
      nextWeek.setDate(today.getDate() + 7);
      result = result.filter(feature => {
        const expiry = new Date(feature.expiry);
        return expiry >= today && expiry <= nextWeek;
      });
    }
    
    // Apply search term filter if present
    if (searchTerm) {
      const term = searchTerm.trim().toLowerCase();
      if (term) {
        const initialCount = result.length;
        result = result.filter(feature => {
          const matches = (
            (feature.feature && feature.feature.toLowerCase().includes(term)) ||
            (feature.tool && feature.tool.toLowerCase().includes(term)) ||
            (feature.vendor && feature.vendor.toLowerCase().includes(term)) ||
            (feature.license && feature.license.toLowerCase().includes(term)) ||
            (feature.filename && feature.filename.toLowerCase().includes(term))
          );
          
          if (!matches) {
            console.log(`Feature '${feature.feature}' excluded by search term '${term}'`);
          }
          
          return matches;
        });
        console.log(`Search term '${term}' filtered ${initialCount - result.length} features`);
      }
    }
    
    // Apply feature filter if a specific feature is selected
    if (selectedFeatureFilter && selectedFeatureFilter !== 'All') {
      const initialCount = result.length;
      result = result.filter(feature => {
        const matches = feature.feature === selectedFeatureFilter;
        if (!matches) {
          console.log(`Feature '${feature.feature}' excluded by feature filter '${selectedFeatureFilter}'`);
        }
        return matches;
      });
      console.log(`Feature filter '${selectedFeatureFilter}' filtered ${initialCount - result.length} features`);
    }
    
    // Log final filtered results
    console.log('=== FILTERING COMPLETE ===');
    console.log('Final filtered count:', result.length);
    
    // Log detailed info about filtered features
    console.log('Filtered features:', result.map(f => ({
      feature: f.feature,
      tool: f.tool,
      vendor: f.vendor,
      filename: f.filename,
      license: f.license
    })));
    
    // Log features that were filtered out (for debugging)
    if (result.length < features.length) {
      const filteredOut = features.filter(f => !result.some(r => r.feature === f.feature));
      console.log(`Filtered out ${filteredOut.length} features`, filteredOut);
    }
    
    // Sort the results
    return [...result].sort((a, b) => {
      let aValue = a[sortBy] || '';
      let bValue = b[sortBy] || '';
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }
      
      if (aValue < bValue) {
        return sortOrder === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortOrder === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [features, searchTerm, selectedTool, selectedFeatureFilter, expiryFilter, sortBy, sortOrder]);

  // Debounced refresh function
  const debouncedRefresh = React.useCallback(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    
    debounceTimer.current = setTimeout(() => {
      fetchData();
    }, 300); // 300ms debounce time
    
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, []);

  // Initial data load and set up auto-refresh
  React.useEffect(() => {
    fetchData();
    
    // Set up auto-refresh every 30 seconds
    const refreshInterval = setInterval(fetchData, 30000);
    
    // Cleanup on unmount
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      clearInterval(refreshInterval);
    };
  }, []);

  const fetchLicenseData = async () => {
    try {
      console.log('Fetching license data from API...');
      const response = await axios.get('http://localhost:5000/api/licenses');
      
      if (response.data && response.data.success) {
        // Debug: Log the raw API response
        console.log('Raw API response:', JSON.stringify(response.data, null, 2));
        
        // Debug: Check if we have files and their features
        if (response.data.files) {
          console.log('Files in response:', Object.keys(response.data.files));
          Object.entries(response.data.files).forEach(([filename, fileData]) => {
            if (fileData && fileData.features) {
              console.log(`File ${filename} has ${fileData.features.length} features`);
              // Log first couple of features for inspection
              fileData.features.slice(0, 2).forEach((feature, idx) => {
                console.log(`  Feature ${idx + 1}:`, {
                  feature: feature.feature,
                  expiry_date: feature.expiry_date,
                  expiry_raw: feature.expiry_raw,
                  status: feature.status,
                  expiry_status: feature.expiry_status
                });
              });
            }
          });
        }
        
        // Transform the data using our utility function
        const transformedData = transformLicenseData(response.data);
        
        // Log the transformed data for debugging
        console.log('Transformed data sample (first 2 items):', 
          JSON.stringify(transformedData.slice(0, 2), null, 2));
        
        // Update the features state and cache
        setFeatures(transformedData);
        featuresCache.current = transformedData;
        setError(null);
        
        // Define all possible tools
        const toolNames = ['Cadence', 'Synopsys', 'Mentor Graphics (MGS)'];
        const allTools = ['All', ...toolNames];
        setAvailableTools(allTools);
        
        // Calculate counts dynamically from the transformed data
        const counts = transformedData.reduce((acc, feature) => {
          const tool = feature.tool || 'Unknown';
          acc[tool] = (acc[tool] || 0) + 1;
          return acc;
        }, {});
        
        // Add the 'All' count
        counts['All'] = transformedData.length;
        
        // Ensure all tools are included even if count is 0
        toolNames.forEach(tool => {
          if (!(tool in counts)) {
            counts[tool] = 0;
          }
        });
        
        console.log('Feature counts by tool:', counts);
        // Log the counts in a more readable format
        console.log('--- Feature Counts ---');
        Object.entries(counts).forEach(([tool, count]) => {
          console.log(`${tool}: ${count} features`);
        });
        console.log('----------------------');
        setToolCounts(counts);
      } else {
        throw new Error(response.data.error || 'Failed to fetch license data');
      }
    } catch (err) {
      console.error('Error fetching license data:', err);
      setError('Failed to load license data. Please check the server connection.');
      if (featuresCache.current) {
        setFeatures(featuresCache.current);
      }
    }
  };

  const fetchData = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) {
        setIsRefreshing(true);
        // Clear cache to force fresh data
        featuresCache.current = null;
      } else if (features.length === 0) {
        setLoading(true);
      }
      
      // Only show cached data if not a manual refresh
      if (featuresCache.current && !isManualRefresh) {
        setFeatures(featuresCache.current);
      }
      
      // Always fetch fresh data
      await fetchLicenseData();
    } catch (err) {
      console.error('Error in fetchData:', err);
      setError('Failed to refresh data. Please try again.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  // Calculate overall license usage statistics
  const overallStats = React.useMemo(() => {
    const stats = features.reduce((acc, feature) => {
      acc.totalLicenses += Number(feature.total) || 0;
      acc.totalInUse += Number(feature.inUse) || 0;
      acc.totalAvailable += Number(feature.available) || 0;
      return acc;
    }, { totalLicenses: 0, totalInUse: 0, totalAvailable: 0 });
    
    // Add calculated percentage
    stats.inUsePercentage = stats.totalLicenses > 0 
      ? Math.round((stats.totalInUse / stats.totalLicenses) * 100) 
      : 0;
      
    return stats;
  }, [features]);

  // Prepare data for charts
  const chartData = React.useMemo(() => {
    // If there's a search term and filtered features, show data for the first matching feature
    const showFeatureSpecific = searchTerm && filteredFeatures.length > 0;
    const targetFeature = showFeatureSpecific ? filteredFeatures[0] : null;
    
    let totalInUse, totalAvailable, totalLicenses, utilization, featureName;
    
    if (showFeatureSpecific && targetFeature) {
      // Calculate stats for the specific feature
      featureName = targetFeature.feature;
      totalInUse = Number(targetFeature.inUse) || 0;
      totalAvailable = Number(targetFeature.available) || 0;
      totalLicenses = Number(targetFeature.total) || 0;
      utilization = totalLicenses > 0 ? Math.round((totalInUse / totalLicenses) * 100) : 0;
    } else {
      // Calculate overall stats
      totalInUse = overallStats.totalInUse;
      totalAvailable = overallStats.totalAvailable;
      totalLicenses = overallStats.totalLicenses;
      utilization = totalLicenses > 0 ? Math.round((totalInUse / totalLicenses) * 100) : 0;
      featureName = 'Licenses';
    }
      
    // For pie chart (In Use vs Available)
    const pieData = [
      { name: 'In Use', value: totalInUse, color: '#4b6cb7' },
      { name: 'Available', value: totalAvailable, color: '#e2e8f0' }
    ];
    
    // For bar chart (All metrics)
    const barData = [{
      name: featureName,
      'Total': Number(totalLicenses) || 0,
      'In Use': Number(totalInUse) || 0,
      'Available': Number(totalAvailable) || 0,
      'Utilization': Number(utilization) || 0,
      amt: Math.max(Number(totalLicenses) || 100, 100) // For consistent scale, minimum 100
    }];
    
    return { 
      pieData, 
      barData, 
      utilization,
      isFeatureSpecific: showFeatureSpecific 
    };
  }, [overallStats, searchTerm, filteredFeatures]);

  // Filtering is already handled by the main filteredFeatures useMemo above
  
  const handleExportCSV = () => {
    // Simple CSV export implementation
    const headers = [
      'Feature', 'Tool', 'Version', 'Expiry Date', 'Total Licenses', 
      'In Use', 'Available', 'Host', 'Start Date', 'Status'
    ];
    
    // Status mapping for CSV export
    const statusMap = {
      'active': 'Active',
      'active_no_start_date': 'Active (No Start Date)',
      'expiring_soon': 'Expiring Soon',
      'expiring_soon_no_start_date': 'Expiring Soon (No Start Date)',
      'expired': 'Expired',
      'expired_no_start_date': 'Expired (No Start Date)',
      'expiry_unknown': 'Expiry Unknown',
      'no_expiry_info': 'No Expiry Info',
      'unknown': 'Unknown'
    };
    
    const csvContent = [
      headers.join(','),
      ...filteredFeatures.map(f => {
        // Use the backend-provided status value if available, otherwise fall back to legacy calculation
        let status = f.status ? (statusMap[f.status] || 'Unknown') : 'Unknown';
                      
        return [
          `"${f.feature || ''}"`,
          `"${f.tool || ''}"`,
          `"${f.version || ''}"`,
          `"${f.expiry || ''}"`,
          f.total || 0,
          f.inUse || 0,
          f.available || 0,
          `"${f.host || ''}"`,
          `"${f.startDate || ''}"`,
          `"${status}"`
        ].join(',');
      })
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'eda-licenses-export.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleExportPDF = () => {
    const pdfData = preparePdfData();
    generateLicensePdf('EDA License Report', pdfData);
  };
  
  const handleEmailReport = (dataUrl = null) => {
    const subject = 'EDA License Usage Report';
    let body = 'Please find attached the EDA license usage report.';
    
    if (dataUrl) {
      // If we have a data URL (from combined export), we'll handle it differently
      return { subject, body, dataUrl };
    }
    
    // Regular email report without attachment
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return null;
  };
  
  const handleCombinedExport = async () => {
    // 1. Generate PDF
    const pdfData = preparePdfData();
    
    // 2. Generate CSV
    const csvContent = generateCsvContent();
    
    // 3. Prepare email with attachments
    const emailData = handleEmailReport();
    
    // Create a zip file containing both PDF and CSV
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    
    // Add PDF to zip
    const pdfDoc = new (await import('jspdf')).jsPDF();
    generateLicensePdf('EDA License Report', pdfData, pdfDoc);
    const pdfBlob = pdfDoc.output('blob');
    zip.file('eda_license_report.pdf', pdfBlob);
    
    // Add CSV to zip
    zip.file('eda_license_report.csv', csvContent);
    
    // Generate zip file
    const content = await zip.generateAsync({ type: 'blob' });
    const zipUrl = URL.createObjectURL(content);
    
    // Create download link for zip
    const link = document.createElement('a');
    link.href = zipUrl;
    link.download = `eda_license_reports_${new Date().toISOString().split('T')[0]}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Open email client with pre-filled data
    if (emailData) {
      const emailLink = `mailto:?subject=${encodeURIComponent(emailData.subject)}&body=${encodeURIComponent(emailData.body)}`;
      window.open(emailLink, '_blank');
    }
  };
  
  const preparePdfData = () => {
    return {
      totalLicenses: overallStats.totalLicenses,
      totalInUse: overallStats.totalInUse,
      totalAvailable: overallStats.totalAvailable,
      utilization: overallStats.inUsePercentage,
      features: filteredFeatures.map(feature => ({
        ...feature,
        total: Number(feature.total) || 0,
        inUse: Number(feature.inUse) || 0,
        available: Number(feature.available) || 0,
      }))
    };
  };
  
  const generateCsvContent = () => {
    const headers = [
      'Feature', 'Tool', 'Version', 'Expiry Date', 'Total Licenses', 
      'In Use', 'Available', 'Host', 'Start Date', 'Status'
    ];
    
    // Status mapping for CSV export
    const statusMap = {
      'active': 'Active',
      'active_no_start_date': 'Active (No Start Date)',
      'expiring_soon': 'Expiring Soon',
      'expiring_soon_no_start_date': 'Expiring Soon (No Start Date)',
      'expired': 'Expired',
      'expired_no_start_date': 'Expired (No Start Date)',
      'expiry_unknown': 'Expiry Unknown',
      'no_expiry_info': 'No Expiry Info',
      'unknown': 'Unknown'
    };
    
    const csvContent = [
      headers.join(','),
      ...filteredFeatures.map(f => {
        // Use the backend-provided status value if available, otherwise fall back to legacy calculation
        let status = f.status ? (statusMap[f.status] || 'Unknown') : 'Unknown';
                      
        return [
          `"${f.feature || ''}"`,
          `"${f.tool || ''}"`,
          `"${f.version || ''}"`,
          `"${f.expiry || ''}"`,
          f.total || 0,
          f.inUse || 0,
          f.available || 0,
          `"${f.host || ''}"`,
          `"${f.startDate || ''}"`,
          `"${status}"`
        ].join(',');
      })
    ].join('\n');
    
    return csvContent;
  };

  const handleRefresh = () => {
    fetchData(true);
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Skeleton variant="rectangular" width="100%" height={56} sx={{ mb: 2 }} />
        <Skeleton variant="rectangular" width="100%" height={400} />
      </Box>
    );
  }

  // Tab panel component
  function TabPanel({ children, value, index, ...other }) {
    return (
      <div
        role="tabpanel"
        hidden={value !== index}
        id={`simple-tabpanel-${index}`}
        aria-labelledby={`simple-tab-${index}`}
        {...other}
      >
        {value === index && (
          <Box sx={{ pt: 3 }}>
            {children}
          </Box>
        )}
      </div>
    );
  }

  TabPanel.propTypes = {
    children: PropTypes.node,
    index: PropTypes.any.isRequired,
    value: PropTypes.any.isRequired,
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  function a11yProps(index) {
    return {
      id: `simple-tab-${index}`,
      'aria-controls': `simple-tabpanel-${index}`,
    };
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header with Tabs */}
      <Box sx={{ mb: 3 }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
          <Tabs 
            value={activeTab === 'dashboard' ? 0 : 1} 
            onChange={handleTabChange}
            aria-label="dashboard tabs"
            textColor="primary"
            indicatorColor="primary"
          >
            <Tab 
              icon={<MemoryIcon />} 
              iconPosition="start" 
              label="Dashboard" 
              {...a11yProps(0)} 
              sx={{ minHeight: '64px' }}
            />
            <Tab 
              icon={<LicenseIcon />} 
              iconPosition="start" 
              label="License" 
              {...a11yProps(1)} 
              sx={{ minHeight: '64px' }}
            />
          </Tabs>
        </Box>
      </Box>

      {/* Dashboard Tab */}
      <TabPanel value={activeTab} index={0}>
        <GradientBox>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Box display="flex" alignItems="center" gap={2} mb={1}>
              <MemoryIcon sx={{ fontSize: 32, opacity: 0.9 }} />
              <Typography variant="h4" component="h1" sx={{ fontWeight: 700, color: 'white' }}>
                EDA License Manager
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.9)', maxWidth: '600px' }}>
              Monitor and manage all your EDA tool licenses in one place with real-time usage statistics and alerts.
            </Typography>
          </Box>
          <Box display="flex" gap={2}>
            <StyledButton 
              variant="contained" 
              color="secondary"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={isRefreshing}
              sx={{ 
                bgcolor: 'rgba(255,255,255,0.15)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
                '&.Mui-disabled': {
                  bgcolor: 'rgba(255,255,255,0.05)',
                  color: 'rgba(255,255,255,0.5)'
                }
              }}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </StyledButton>
          </Box>
        </Box>
        </GradientBox>
      </TabPanel>

      {/* License Tab */}
      <TabPanel value={activeTab} index={1}>
        <Card sx={{ mb: 3, borderRadius: 2, boxShadow: 3 }}>
          <CardContent>
            <Typography variant="h5" gutterBottom sx={{ mb: 3, display: 'flex', alignItems: 'center' }}>
              <LicenseIcon sx={{ mr: 1, color: 'primary.main' }} />
              License Information
            </Typography>
            <LicenseViewer />
          </CardContent>
        </Card>
      </TabPanel>

      {/* Filters Section */}
      <Card variant="outlined" sx={{ 
        mb: 3, 
        borderRadius: '8px', 
        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden'
      }}>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ 
            px: 2, 
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            background: 'linear-gradient(to right, #f8f9fa, #ffffff)'
          }}>
            <Typography variant="subtitle2" component="h2" sx={{ 
              fontWeight: 600, 
              color: 'text.primary',
              letterSpacing: '0.3px',
              fontSize: '0.85rem',
              textTransform: 'uppercase'
            }}>
              Filter & Search
            </Typography>
          </Box>
          
          <Box sx={{ p: 2.5, backgroundColor: 'background.paper', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <Box sx={{ 
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              gap: 1.5,
              alignItems: { xs: 'stretch', sm: 'flex-end' },
              '& > *': {
                flex: '1 1 auto',
                minWidth: { sm: '160px', md: '180px' },
                maxWidth: { sm: '220px' }
              }
            }}>
              {/* Search Field */}
              <Box sx={{ flex: { sm: '2 1 300px', maxWidth: '400px' } }}>
                <Typography variant="caption" component="label" sx={{ 
                  display: 'block',
                  mb: 0.75, 
                  fontWeight: 600,
                  color: 'primary.dark',
                  fontSize: '0.7rem',
                  letterSpacing: '0.3px',
                  lineHeight: 1.3,
                  textTransform: 'uppercase'
                }}>
                  Search Features & Tools
                </Typography>
                <TextField
                  fullWidth
                  placeholder="Search licenses..."
                  variant="outlined"
                  size="small"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: 'background.paper',
                      borderRadius: '8px',
                      '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'primary.light',
                      },
                      '&.Mui-focused': {
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderWidth: '1px',
                          borderColor: 'primary.main',
                        },
                        '& .MuiSvgIcon-root': {
                          color: 'primary.main'
                        }
                      },
                    },
                    '& .MuiInputBase-input': {
                      fontSize: '0.825rem',
                      py: '8.5px',
                      '&::placeholder': {
                        color: 'text.secondary',
                        opacity: 0.7
                      }
                    }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start" sx={{ ml: 0.5, mr: 0.5 }}>
                        <SearchIcon fontSize="small" sx={{ 
                          color: 'primary.main',
                          opacity: 0.8
                        }} />
                      </InputAdornment>
                    ),
                    sx: {
                      '& input': {
                        padding: '8.5px 12px 8.5px 4px',
                      },
                    }
                  }}
                />
              </Box>
              
              {/* Tool Filter */}
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" component="label" sx={{ 
                    display: 'block',
                    mb: 0.75, 
                    fontWeight: 600,
                    color: 'primary.dark',
                    fontSize: '0.7rem',
                    letterSpacing: '0.3px',
                    textTransform: 'uppercase',
                    lineHeight: 1.3
                  }}>
                    Tool
                  </Typography>
                  <FormControl fullWidth size="small" variant="outlined">
                    <Select
                      value={selectedTool}
                      onChange={handleToolChange}
                      label=""
                      sx={{
                        '& .MuiSelect-select': {
                          py: '8.5px',
                          fontSize: '0.875rem',
                          backgroundColor: 'background.paper',
                          borderRadius: '6px',
                          '&:hover': {
                            backgroundColor: 'action.hover'
                          },
                          '&:focus': {
                            backgroundColor: 'transparent'
                          }
                        },
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(0, 0, 0, 0.12)'
                        },
                        '&:hover .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(0, 0, 0, 0.23)'
                        }
                      }}
                    >
                      {availableTools.map((tool) => (
                        <MenuItem key={tool} value={tool}>
                          {tool} ({toolCounts[tool] || 0})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>

                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" component="label" sx={{ 
                    display: 'block',
                    mb: 0.75, 
                    fontWeight: 600,
                    color: 'primary.dark',
                    fontSize: '0.7rem',
                    letterSpacing: '0.3px',
                    textTransform: 'uppercase',
                    lineHeight: 1.3
                  }}>
                    Feature
                  </Typography>
                  <FormControl fullWidth size="small" variant="outlined" disabled={selectedTool === 'All'}>
                    <Select
                      value={selectedFeatureFilter}
                      onChange={(e) => setSelectedFeatureFilter(e.target.value)}
                      label=""
                      sx={{
                        '& .MuiSelect-select': {
                          py: '8.5px',
                          fontSize: '0.875rem',
                          backgroundColor: 'background.paper',
                          borderRadius: '6px',
                          '&:hover': {
                            backgroundColor: 'action.hover'
                          },
                          '&:focus': {
                            backgroundColor: 'transparent'
                          }
                        },
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(0, 0, 0, 0.12)'
                        },
                        '&:hover .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(0, 0, 0, 0.23)'
                        },
                        '&.Mui-disabled': {
                          backgroundColor: 'action.disabledBackground',
                          '& .MuiOutlinedInput-notchedOutline': {
                            borderColor: 'rgba(0, 0, 0, 0.12)'
                          }
                        }
                      }}
                    >
                      <MenuItem value="All">All Features</MenuItem>
                      {availableFeatures.map((feature) => (
                        <MenuItem key={feature} value={feature}>
                          {feature}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>
              </Box>
              
              {/* Expiry Status Filter */}
              <Box>
                <Typography variant="caption" component="label" sx={{ 
                  display: 'block',
                  mb: 0.75, 
                  fontWeight: 600,
                  color: 'primary.dark',
                  fontSize: '0.7rem',
                  letterSpacing: '0.3px',
                  textTransform: 'uppercase',
                  lineHeight: 1.3
                }}>
                  License Status
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    value={expiryFilter}
                    onChange={(e) => setExpiryFilter(e.target.value)}
                    displayEmpty
                    inputProps={{ 'aria-label': 'License status' }}
                    sx={{
                      '& .MuiSelect-select': {
                        py: '8.5px',
                        fontSize: '0.825rem',
                        color: 'text.primary',
                        backgroundColor: 'background.paper',
                        borderRadius: '8px',
                        '&:focus': {
                          backgroundColor: 'transparent'
                        }
                      },
                      '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'rgba(0, 0, 0, 0.12)'
                      },
                      '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'primary.light',
                        boxShadow: '0 0 0 2px rgba(25, 118, 210, 0.05)'
                      },
                      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                        borderColor: 'primary.main',
                        borderWidth: '1px',
                        boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.1)'
                      },
                      '& .MuiSelect-icon': {
                        color: 'text.secondary',
                        right: '8px'
                      },
                      '& .MuiMenuItem-root': {
                        fontSize: '0.825rem',
                        padding: '6px 16px'
                      }
                    }}
                  >
                    <MenuItem value="all">All Licenses</MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="expiring-soon">Expiring Soon</MenuItem>
                    <MenuItem value="expired">Expired</MenuItem>
                  </Select>
                </FormControl>
              </Box>
              
              {/* Spacer to push content to the right */}
              <Box sx={{ flexGrow: 1 }} />
            </Box>
          </Box>
          
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            mb: 2,
            p: 2,
            bgcolor: 'background.paper',
            borderRadius: 2,
            boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)'
          }}>
            <Box display="flex" alignItems="center" gap={1}>
              <Typography variant="subtitle1" fontWeight={600} color="text.primary">
                License Features
              </Typography>
              
              <Tooltip title="Refresh data">
                <IconButton 
                  size="small" 
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  sx={{
                    ml: 1,
                    bgcolor: 'action.hover',
                    '&:hover': { 
                      bgcolor: 'action.selected',
                      color: 'primary.main'
                    }
                  }}
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            
            <Box display="flex" alignItems="center" gap={2}>
              {/* Export Buttons */}
              <Box>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<DownloadIcon />}
                  onClick={(e) => setExportAnchorEl(e.currentTarget)}
                  sx={{ 
                    bgcolor: '#ff9900',
                    '&:hover': { 
                      bgcolor: '#e68a00',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                    },
                    px: 3,
                    py: 1,
                    fontWeight: 500,
                    textTransform: 'none',
                    fontSize: '0.875rem',
                    borderRadius: '8px'
                  }}
                >
                  Export
                </Button>
                <Menu
                  anchorEl={exportAnchorEl}
                  open={Boolean(exportAnchorEl)}
                  onClose={() => setExportAnchorEl(null)}
                  anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right',
                  }}
                  transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                  }}
                >
                  <MenuItem 
                    onClick={async () => {
                      setExportAnchorEl(null);
                      const pdfData = preparePdfData();
                      await generateLicensePdf('EDA License Report', pdfData);
                    }}
                  >
                    <ListItemIcon>
                      <PictureAsPdfIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Export as PDF</ListItemText>
                  </MenuItem>
                  <MenuItem 
                    onClick={() => {
                      setExportAnchorEl(null);
                      handleExportCSV();
                    }}
                  >
                    <ListItemIcon>
                      <CsvIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Export as CSV</ListItemText>
                  </MenuItem>
                  <MenuItem 
                    onClick={() => {
                      setExportAnchorEl(null);
                      handleEmailReport();
                    }}
                  >
                    <ListItemIcon>
                      <EmailIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Email Report</ListItemText>
                  </MenuItem>
                </Menu>
              </Box>
              
              <Divider orientation="vertical" flexItem sx={{ mx: 1, borderColor: 'divider' }} />
              
              {/* View Toggle */}
              <Box sx={{ 
                display: 'flex',
                alignItems: 'center',
                '& .MuiTypography-root': {
                  mr: 1,
                  color: 'text.secondary',
                  fontSize: '0.75rem',
                  fontWeight: 600
                }
              }}>
                <ToggleButtonGroup
                  value={view}
                  exclusive
                  onChange={(e, newView) => newView && setView(newView)}
                  size="small"
                  sx={{
                    '& .MuiToggleButtonGroup-grouped': {
                      minWidth: '32px',
                      height: '28px',
                      p: 0,
                      border: '1px solid',
                      borderColor: 'divider',
                      '&:not(:first-of-type)': {
                        borderLeft: '1px solid',
                        borderTopLeftRadius: 0,
                        borderBottomLeftRadius: 0,
                      },
                      '&:first-of-type': {
                        borderTopRightRadius: 0,
                        borderBottomRightRadius: 0,
                      },
                      '&.Mui-selected': {
                        bgcolor: 'primary.main',
                        color: 'primary.contrastText',
                        '&:hover': {
                          bgcolor: 'primary.dark',
                        },
                      },
                      '&:hover': {
                        bgcolor: 'action.hover',
                      },
                    },
                  }}
                >
                  <ToggleButton value="table" aria-label="table view">
                    <TableViewIcon fontSize="small" />
                  </ToggleButton>
                  <ToggleButton value="grid" aria-label="grid view">
                    <GridViewIcon fontSize="small" />
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>
            </Box>
          </Box>

          {/* Status Bar */}
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            px: 2,
            py: 1.5,
            backgroundColor: 'background.paper',
            borderTop: '1px solid',
            borderColor: 'divider',
            borderBottomLeftRadius: '8px',
            borderBottomRightRadius: '8px',
            '&:hover': {
              backgroundColor: 'action.hover',
              '& .MuiTypography-root': {
                color: 'text.primary'
              }
            }
          }}>
            <Typography variant="caption" sx={{ 
              fontWeight: 500,
              fontSize: '0.725rem',
              color: 'text.secondary',
              transition: 'color 0.2s ease-in-out',
              '& strong': {
                color: 'text.primary',
                fontWeight: 600
              }
            }}>
              Showing <strong>{filteredFeatures.length}</strong> of <strong>{features.length}</strong> features
            </Typography>
            <Typography variant="caption" sx={{ 
              fontSize: '0.725rem',
              color: 'text.secondary',
              transition: 'color 0.2s ease-in-out',
              '& strong': {
                color: 'text.primary',
                fontWeight: 600
              }
            }}>
              Last updated: <strong>{new Date().toLocaleTimeString()}</strong>
            </Typography>
          </Box>
        </CardContent>
      </Card>

      {/* Stats Overview */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard>
            <Box display="flex" alignItems="center" mb={2}>
              <StatIcon color="primary">
                <MemoryIcon fontSize="small" />
              </StatIcon>
              <Box ml={2}>
                <Typography variant="body2" color="text.secondary">License Files</Typography>
                <Typography variant="h4">{Object.keys(licenseFiles).length}</Typography>
              </Box>
            </Box>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="caption" color="text.secondary">
                {features.filter(f => f.status === 'active').length} active features • {features.filter(f => f.expiry_status === 'expiring' || f.expiry_status === 'expired').length} with issues
              </Typography>
            </Box>
          </StatCard>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <StatCard>
            <Box display="flex" alignItems="center" mb={2}>
              <StatIcon color="success">
                <CheckCircleOutlineIcon fontSize="small" />
              </StatIcon>
              <Box ml={2}>
                <Typography variant="body2" color="text.secondary">In Use</Typography>
                <Typography 
                  variant="h4" 
                  color={overallStats.inUsePercentage > 80 ? 'error.main' : 'success.main'}
                >
                  {overallStats.totalInUse}
                </Typography>
              </Box>
            </Box>
            <Box display="flex" alignItems="center">
              <Box flexGrow={1}>
                <LinearProgressWithLabel 
                  value={overallStats.inUsePercentage} 
                  color={overallStats.inUsePercentage > 80 ? 'error' : 'primary'}
                />
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ ml: 1, minWidth: 40, textAlign: 'right' }}>
                {overallStats.inUsePercentage}%
              </Typography>
            </Box>
          </StatCard>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <StatCard>
            <Box display="flex" alignItems="center" mb={2}>
              <StatIcon color={overallStats.availablePercentage < 20 ? 'warning' : 'info'}>
                <EventAvailableIcon fontSize="small" />
              </StatIcon>
              <Box ml={2}>
                <Typography variant="body2" color="text.secondary">Available</Typography>
                <Typography 
                  variant="h4" 
                  color={overallStats.availablePercentage < 20 ? 'warning.main' : 'info.main'}
                >
                  {overallStats.totalAvailable}
                </Typography>
              </Box>
            </Box>
            <Box display="flex" alignItems="center">
              <Box flexGrow={1}>
                <LinearProgressWithLabel 
                  value={overallStats.availablePercentage} 
                  color={overallStats.availablePercentage < 20 ? 'warning' : 'info'}
                />
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ ml: 1, minWidth: 40, textAlign: 'right' }}>
                {overallStats.availablePercentage}%
              </Typography>
            </Box>
          </StatCard>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <StatCard>
            <Box display="flex" alignItems="center" mb={2}>
              <StatIcon color="secondary">
                <SpeedIcon fontSize="small" />
              </StatIcon>
              <Box ml={2}>
                <Typography variant="body2" color="text.secondary">Utilization</Typography>
                <Typography variant="h4" color="secondary.main">
                  {overallStats.inUsePercentage}%
                </Typography>
              </Box>
            </Box>
            <Box display="flex" alignItems="center">
              <Box flexGrow={1}>
                <Box sx={{ position: 'relative', display: 'inline-flex', width: '100%' }}>
                  <CircularProgress 
                    variant="determinate" 
                    value={overallStats.inUsePercentage} 
                    size={24}
                    thickness={6}
                    color={
                      overallStats.inUsePercentage > 90 ? 'error' : 
                      overallStats.inUsePercentage > 70 ? 'warning' : 'primary'
                    }
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                    }}
                  />
                  <Box
                    sx={{
                      top: 0,
                      left: 0,
                      bottom: 0,
                      right: 0,
                      position: 'absolute',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Typography variant="caption" component="div" color="text.secondary">
                      {`${Math.round(overallStats.inUsePercentage)}%`}
                    </Typography>
                  </Box>
                </Box>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                {overallStats.inUsePercentage > 90 ? 'High' : overallStats.inUsePercentage > 70 ? 'Moderate' : 'Low'}
              </Typography>
            </Box>
          </StatCard>
        </Grid>
      </Grid>

      {/* Main content */}
      <Box sx={{ flexGrow: 1, p: 3, maxWidth: '100%', overflowX: 'hidden' }}>
        {/* Charts Section */}
        <Box sx={{ mb: 4 }}>
          <Grid container spacing={3} sx={{ mb: 3 }}>
            {/* Pie Chart */}
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%', borderRadius: 3, boxShadow: '0 4px 20px 0 rgba(0,0,0,0.04)' }}>
                <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <DonutLargeIcon color="primary" sx={{ mr: 1 }} />
                      <Typography variant="h6" fontWeight={600} color="text.primary">
                        {chartData.isFeatureSpecific ? 'Feature Distribution' : 'License Distribution'}
                        {chartData.isFeatureSpecific && (
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 1, fontStyle: 'italic' }}>
                            (Filtered by search)
                          </Typography>
                        )}
                      </Typography>
                    </Box>
                    <Tooltip title={chartData.isFeatureSpecific ? "Shows the proportion of in-use vs available licenses for this feature" : "Shows the proportion of in-use vs available licenses"}>
                      <InfoOutlinedIcon fontSize="small" sx={{ color: 'text.secondary', opacity: 0.7 }} />
                    </Tooltip>
                  </Box>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Box sx={{ width: '100%', height: 250, mt: 2, minWidth: 0 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData.pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={90}
                            paddingAngle={5}
                            dataKey="value"
                            labelLine={false}
                            label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
                          >
                            {chartData.pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip 
                            formatter={(value, name) => [value, name]}
                            contentStyle={{
                              borderRadius: 8,
                              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                              border: '1px solid #e2e8f0',
                              padding: '8px 12px',
                              fontSize: '0.875rem'
                            }}
                          />
                          <Legend 
                            layout="horizontal" 
                            verticalAlign="bottom" 
                            align="center"
                            wrapperStyle={{
                              paddingTop: '16px',
                              fontSize: '0.75rem'
                            }}
                            formatter={(value, entry, index) => {
                              const { color } = chartData.pieData[index];
                              return (
                                <span style={{ color, margin: '0 8px', fontSize: '0.75rem' }}>
                                  {value}
                                </span>
                              );
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-around', width: '100%', mt: 1 }}>
                      {chartData.pieData.map((item, index) => (
                        <Box key={index} sx={{ textAlign: 'center', px: 2 }}>
                          <Typography variant="h6" fontWeight={600} color={item.color}>
                            {item.value}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {item.name}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            
            {/* Bar Chart */}
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%', borderRadius: 3, boxShadow: '0 4px 20px 0 rgba(0,0,0,0.04)' }}>
                <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <BarChartIcon color="primary" sx={{ mr: 1 }} />
                      <Typography variant="h6" fontWeight={600} color="text.primary">
                        {chartData.isFeatureSpecific ? 'Feature Metrics' : 'License Metrics'}
                        {chartData.isFeatureSpecific && (
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 1, fontStyle: 'italic' }}>
                            (Filtered by search)
                          </Typography>
                        )}
                      </Typography>
                    </Box>
                    <Tooltip title={chartData.isFeatureSpecific ? "Shows metrics for this specific feature" : "Shows a comparison of different license metrics"}>
                      <InfoOutlinedIcon fontSize="small" sx={{ color: 'text.secondary', opacity: 0.7 }} />
                    </Tooltip>
                  </Box>
                  <Box sx={{ flex: 1, mt: 2, minWidth: 0, overflow: 'hidden' }}>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={chartData.barData}
                        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                      >
                        <XAxis dataKey="name" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" tickFormatter={(value) => `${value}%`} domain={[0, 100]} />
                        <RechartsTooltip 
                          contentStyle={{
                            borderRadius: 8,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                            border: '1px solid #e2e8f0',
                            padding: '8px 12px',
                            fontSize: '0.875rem'
                          }}
                          formatter={(value, name) => {
                            if (name === 'Utilization') return [`${value}%`, name];
                            return [value, name];
                          }}
                        />
                        <Legend 
                          wrapperStyle={{
                            paddingTop: '10px',
                            fontSize: '0.75rem'
                          }}
                        />
                        <Bar dataKey="Total" fill="#4b6cb7" name="Total Licenses" radius={[4, 4, 0, 0]} yAxisId="left" />
                        <Bar dataKey="In Use" fill="#3d5a9c" name="In Use" radius={[4, 4, 0, 0]} yAxisId="left" />
                        <Bar dataKey="Available" fill="#e2e8f0" name="Available" radius={[4, 4, 0, 0]} yAxisId="left" />
                        <Bar dataKey="Utilization" fill="#ff7043" name="Utilization %" radius={[4, 4, 0, 0]} yAxisId="right" />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>

        {view === 'grid' ? (
          <Grid container spacing={3}>
            {filteredFeatures.map((feature) => (
              <Grid item xs={12} sm={6} md={4} key={feature.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography variant="h6" component="div">
                        {feature.feature}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {feature.tool} v{feature.version}
                      </Typography>
                      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between' }}>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            In Use
                          </Typography>
                          <Typography variant="body1">
                            {feature.inUse} / {feature.total}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            Available
                          </Typography>
                          <Typography variant="body1" color={feature.available === 0 ? 'error' : 'inherit'}>
                            {feature.available}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            Status
                          </Typography>
                          <StatusChip expiryDate={feature.expiry} />
                        </Box>
                      </Box>
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="caption" display="block" color="text.secondary">
                          Host: {feature.host}
                        </Typography>
                        <Typography variant="caption" display="block" color="text.secondary">
                          Expires: {new Date(feature.expiry).toLocaleDateString()}
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        ) : view === 'table' ? (
          <Box sx={{ mt: 2 }}>
            <FeatureTable 
              features={filteredFeatures} 
              onFeatureClick={handleFeatureClick}
              onUserClick={handleUserClick}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
              selectedFeature={selectedFeature}
              status={filteredFeatures.status}
            />

            <Box sx={{ mt: 2, fontSize: '0.8rem', color: 'text.secondary' }}>
              Debug: {filteredFeatures.length} features loaded
              {filteredFeatures.length > 0 && filteredFeatures[0].users && (
                <span>, First feature has {filteredFeatures[0].users.length} users</span>
              )}
            </Box>
          </Box>
        ) : (
          <Grid container spacing={3}>
            {filteredFeatures.map((feature) => (
              <Grid item xs={12} sm={6} md={4} key={feature.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography variant="h6" component="div">
                        {feature.feature}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {feature.tool} v{feature.version}
                      </Typography>
                      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between' }}>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            In Use
                          </Typography>
                          <Typography variant="body1">
                            {feature.inUse} / {feature.total}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            Available
                          </Typography>
                          <Typography 
                            variant="body1" 
                            color={feature.available === 0 ? 'error' : 'inherit'}
                          >
                            {feature.available}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" display="block" color="text.secondary">
                            Status
                          </Typography>
                          <StatusChip expiryDate={feature.expiry} />
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

      {/* Feature Detail Dialog */}
      {selectedFeature && (
        <FeatureDetail 
          open={!!selectedFeature} 
          onClose={handleCloseDetail}
          feature={selectedFeature}
          onRefresh={fetchData}
        />
      )}
      
      {/* User List Dialog */}
      <UserListDialog
        open={userListOpen}
        onClose={handleUserListClose}
        users={selectedFeature?.users || []}
        featureName={selectedFeature?.feature || 'this feature'}
      />
      
      {/* License File Viewer */}
      <LicenseFileViewer
        open={licenseViewerOpen}
        onClose={() => setLicenseViewerOpen(false)}
        featureName={selectedFeature?.feature || ''}
      />
      </Box>
    </Box>
  );
};

export default Dashboard;
