import { parse } from 'date-fns';

/**
 * Merges license file data with existing dashboard features
 * @param {Array} features - Existing features from the dashboard
 * @param {Object} licenseData - Parsed license data from files
 * @returns {Array} Updated features with merged license information
 */
export const updateFeaturesWithLicenseData = (features = [], licenseData = {}) => {
  if (!features.length || !Object.keys(licenseData).length) {
    return features;
  }

  return features.map(feature => {
    // Skip if feature name is not available
    if (!feature.feature) {
      return feature;
    }

    // Find matching license data (case-insensitive match)
    const licenseKey = Object.keys(licenseData).find(
      key => key.toLowerCase() === feature.feature.toLowerCase()
    );

    if (!licenseKey) {
      return feature; // No matching license data found
    }

    const licenseInfo = licenseData[licenseKey];
    const updatedFeature = { ...feature };

    // Update version if missing or unknown
    if ((!updatedFeature.version || updatedFeature.version === 'N/A') && licenseInfo.version) {
      updatedFeature.version = licenseInfo.version;
    }

    // Update expiry date if missing or unknown
    if ((!updatedFeature.expiry_date || updatedFeature.expiry_date === 'N/A') && licenseInfo.expiryDate) {
      updatedFeature.expiry_date = licenseInfo.expiryDate;
      
      // Update status based on expiry date
      if (licenseInfo.expiryDate) {
        const expiry = parse(licenseInfo.expiryDate, 'dd-MMM-yyyy', new Date());
        const today = new Date();
        const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

        if (expiry < today) {
          updatedFeature.status = 'expired';
        } else if (daysToExpiry <= 30) {
          updatedFeature.status = 'expiring_soon';
        } else {
          updatedFeature.status = 'active';
        }
      }
    }

    // Update start date if missing or unknown
    if ((!updatedFeature.start_date || updatedFeature.start_date === 'N/A') && licenseInfo.startDate) {
      updatedFeature.start_date = licenseInfo.startDate;
    }

    // Update server/host information if missing
    if ((!updatedFeature.server || updatedFeature.server === 'N/A') && licenseInfo.server) {
      updatedFeature.server = licenseInfo.server;
    }

    // Update vendor information if missing
    if ((!updatedFeature.vendor || updatedFeature.vendor === 'N/A') && licenseInfo.vendor) {
      updatedFeature.vendor = licenseInfo.vendor;
    }

    return updatedFeature;
  });
};

/**
 * Parses a date string from various formats into a standard format
 * @param {string} dateStr - Date string to parse
 * @returns {string} Formatted date string (YYYY-MM-DD) or original string if parsing fails
 */
const parseDate = (dateStr) => {
  if (!dateStr) return dateStr;
  
  try {
    // Handle different date formats
    const formats = [
      'dd-MMM-yyyy',  // 16-nov-2025
      'MMM d, yyyy',  // Nov 16, 2025
      'MM/dd/yyyy',   // 11/16/2025
      'yyyy-MM-dd',   // 2025-11-16
      'dd MMM yyyy',  // 16 Nov 2025
      'MMM dd yyyy',  // Nov 16 2025
    ];

    for (const format of formats) {
      try {
        const date = parse(dateStr, format, new Date());
        if (isValid(date)) {
          return format(date, 'yyyy-MM-dd');
        }
      } catch (e) {
        // Try next format
        continue;
      }
    }
    
    return dateStr; // Return original if no format matched
  } catch (error) {
    console.error('Error parsing date:', error);
    return dateStr;
  }
};

export default {
  updateFeaturesWithLicenseData,
  parseDate
};
