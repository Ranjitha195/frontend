import { styled, alpha } from '@mui/material/styles';
import { Box, Button, LinearProgress, Card, Typography } from '@mui/material';

// Dashboard theme
export const dashboardTheme = {
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: {
      fontWeight: 600,
      fontSize: '1.5rem',
      lineHeight: 1.2,
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.25rem',
      lineHeight: 1.2,
    },
    body1: {
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    button: {
      textTransform: 'none',
      fontWeight: 500,
    },
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '12px',
          boxShadow: '0 4px 20px 0 rgba(0,0,0,0.05)',
          '&:hover': {
            boxShadow: '0 8px 24px 0 rgba(0,0,0,0.1)',
          },
        },
      },
    },
    MuiCardHeader: {
      styleOverrides: {
        root: {
          padding: '20px 24px 12px',
        },
        title: {
          fontSize: '1rem',
          fontWeight: 600,
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: '12px 24px 24px',
          '&:last-child': {
            paddingBottom: '24px',
          },
        },
      },
    },
  },
};

// Styled Components
export const StatIcon = styled(Box, {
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
  fontSize: '1.25rem',
}));

export const StyledButton = styled(Button)({
  textTransform: 'none',
  borderRadius: '24px',
  padding: '8px 20px',
  fontWeight: 500,
  boxShadow: 'none',
  '&:hover': {
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  },
});

export const StyledLinearProgress = styled(LinearProgress)(({ theme, color = 'primary' }) => ({
  height: 8,
  borderRadius: 4,
  backgroundColor: alpha(theme.palette[color].main, 0.1),
  '& .MuiLinearProgress-bar': {
    borderRadius: 4,
  },
}));

export const ChartContainer = styled(Box)({
  width: '100%',
  height: '300px',
  position: 'relative',
  '& .recharts-responsive-container': {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export const StatCard = styled(Card)(({ theme }) => ({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  borderRadius: '12px',
  padding: theme.spacing(3),
  background: theme.palette.background.paper,
  boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
  border: '1px solid',
  borderColor: theme.palette.divider,
  transition: 'all 0.3s ease',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 6px 16px rgba(0,0,0,0.08)',
  },
}));

export const StatValue = styled(Typography)({
  fontSize: '1.75rem',
  fontWeight: 600,
  lineHeight: 1.2,
  margin: '8px 0',
});

export const StatLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.875rem',
}));

export const SectionTitle = styled(Typography)({
  fontSize: '1.25rem',
  fontWeight: 600,
  marginBottom: '16px',
});

export const FilterContainer = styled(Box)({
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
  marginBottom: '24px',
  flexWrap: 'wrap',
});

export const TableContainer = styled(Box)({
  width: '100%',
  overflowX: 'auto',
  marginTop: '16px',
  borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
});

export const GradientBox = styled(Box)(({ theme }) => ({
  background: 'linear-gradient(135deg, #4b6cb7 0%, #182848 100%)',
  color: theme.palette.common.white,
  padding: theme.spacing(3, 4),
  borderRadius: '12px',
  marginBottom: theme.spacing(4),
  boxShadow: '0 4px 20px 0 rgba(0,0,0,0.1)',
}));
