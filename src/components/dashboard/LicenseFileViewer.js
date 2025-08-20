import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  InputAdornment,
  IconButton,
  Typography,
  Box,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Tooltip
} from '@mui/material';
import { Search, Close, ContentCopy } from '@mui/icons-material';
import axios from 'axios';

const LicenseFileViewer = ({ open, onClose, featureName }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [licenseContent, setLicenseContent] = useState('');
  const [filteredContent, setFilteredContent] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    if (open && featureName) {
      console.log('LicenseFileViewer mounted with feature:', featureName);
      fetchLicenseFile();
      // Set the search term to the feature name when the dialog opens
      setSearchTerm(featureName);
    } else {
      // Reset when closing
      setSearchTerm('');
      setFilteredContent([]);
    }
  }, [open, featureName]);

  const fetchLicenseFile = async () => {
    try {
      setLoading(true);
      const response = await axios.get('http://localhost:5000/api/license-file');
      if (response.data && response.data.content) {
        console.log('Fetched license file content, length:', response.data.content.length);
        setLicenseContent(response.data.content);
        // Filter content with the current search term (which should be the feature name)
        const filtered = filterContent(response.data.content, searchTerm || featureName);
        setFilteredContent(filtered);
        console.log('Filtered content:', filtered);
      }
    } catch (error) {
      console.error('Error fetching license file:', error);
      // Set empty content on error
      setFilteredContent([]);
    } finally {
      setLoading(false);
    }
  };

  const filterContent = (content, term) => {
    if (!content) return [];
    
    const lines = content.split('\n');
    const filtered = [];
    let currentFeature = null;
    let currentLines = [];
    let inFeature = false;
    let currentFeatureName = '';

    // Extract the base feature name for matching (remove version and other details)
    const getBaseFeatureName = (featureName) => {
      if (!featureName) return '';
      // Extract from "Users of FeatureName:" format
      const usersOfMatch = featureName.match(/^Users of ([^:]+):?/i);
      if (usersOfMatch && usersOfMatch[1]) {
        return usersOfMatch[1].trim();
      }
      // Extract from "FeatureName vX.Y" format
      const versionMatch = featureName.match(/^"?([^"]+?)(?:\s+v\d|"|$)/);
      if (versionMatch && versionMatch[1]) {
        return versionMatch[1].trim();
      }
      return featureName.trim();
    };

    const targetFeature = term ? term.toLowerCase() : '';
    const linesToShow = [];

    for (const line of lines) {
      // Check if this is a feature header
      if (line.startsWith('Users of ') || line.match(/^\s*"[^"]+" v\d/)) {
        // If we were in a feature, check if it matches our search
        if (inFeature && currentFeature) {
          const baseFeature = getBaseFeatureName(currentFeature).toLowerCase();
          if (!targetFeature || baseFeature.includes(targetFeature) || 
              currentFeature.toLowerCase().includes(targetFeature)) {
            linesToShow.push(...currentLines);
          }
        }
        
        // Start new feature
        currentFeature = line.trim();
        currentLines = [line];
        inFeature = true;
      } else if (inFeature) {
        // Add line to current feature
        currentLines.push(line);
        
        // Check for empty line indicating end of feature
        if ((line.trim() === '' && currentLines.length > 1) || line === lines[lines.length - 1]) {
          const baseFeature = getBaseFeatureName(currentFeature).toLowerCase();
          if (!targetFeature || baseFeature.includes(targetFeature) || 
              currentFeature.toLowerCase().includes(targetFeature)) {
            linesToShow.push(...currentLines);
          }
          inFeature = false;
          currentFeature = null;
          currentLines = [];
        }
      }
    }

    // If we have a search term, only show matching features
    if (targetFeature) {
      return linesToShow.length > 0 ? [linesToShow.join('\n')] : [];
    }

    // If no search term, return all features
    if (inFeature && currentFeature) {
      const baseFeature = getBaseFeatureName(currentFeature).toLowerCase();
      if (!targetFeature || baseFeature.includes(targetFeature) || 
          currentFeature.toLowerCase().includes(targetFeature)) {
        linesToShow.push(...currentLines);
      }
    }

    setFilteredContent(filtered);
  };

  const handleSearchChange = (event) => {
    const term = event.target.value;
    console.log('Search term changed to:', term);
    setSearchTerm(term);
    const filtered = filterContent(licenseContent, term);
    setFilteredContent(filtered);
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      // You can add a toast notification here if needed
    });
  };

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: {
          height: '80vh',
          maxHeight: '800px',
          width: '80%',
          maxWidth: '1200px',
        }
      }}
    >
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">
            License File Viewer: {featureName}
          </Typography>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
        <TextField
          fullWidth
          variant="outlined"
          size="small"
          placeholder="Search features..."
          value={searchTerm}
          onChange={handleSearchChange}
          sx={{ mt: 1 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            ),
          }}
        />
      </DialogTitle>
      
      <DialogContent dividers>
        {loading ? (
          <Box display="flex" justifyContent="center" alignItems="center" height="100%">
            <LinearProgress style={{ width: '100%' }} />
          </Box>
        ) : (
          <TableContainer component={Paper} style={{ maxHeight: '60vh', overflow: 'auto' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Feature</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredContent
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((item, index) => (
                    <TableRow key={index} hover>
                      <TableCell>
                        <Box fontFamily="monospace" whiteSpace="pre-wrap" fontSize="0.8rem">
                          {item.lines.map((line, i) => (
                            <div key={i} style={{
                              color: i === 0 ? 'primary.main' : 'text.primary',
                              fontWeight: i === 0 ? 'bold' : 'normal'
                            }}>
                              {line}
                            </div>
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Copy to clipboard">
                          <IconButton 
                            size="small" 
                            onClick={() => copyToClipboard(item.lines.join('\n'))}
                          >
                            <ContentCopy fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      
      <DialogActions>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          count={filteredContent.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
        <Button onClick={onClose} color="primary">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default LicenseFileViewer;
