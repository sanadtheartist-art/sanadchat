import React from 'react';
import ReactDOM from 'react-dom/client';
import { ChakraProvider, extendTheme, ColorModeScript } from '@chakra-ui/react';
import App from './App';
import './index.css';

const theme = extendTheme({
  config: { initialColorMode: 'dark', useSystemColorMode: false },
  fonts: {
    heading: `'Inter', -apple-system, sans-serif`,
    body: `'Inter', -apple-system, sans-serif`,
  },
  colors: {
    brand: {
      50: '#ebebff',
      100: '#c5c4ff',
      200: '#9e9cff',
      300: '#7874ff',
      400: '#524cff',
      500: '#6c63ff',
      600: '#554dcc',
      700: '#3e3899',
      800: '#282366',
      900: '#120e33',
    },
  },
  styles: {
    global: {
      body: { bg: '#080b14', color: '#e8eaf2' },
    },
  },
  components: {
    Button: {
      defaultProps: { size: 'lg' },
      baseStyle: {
        borderRadius: '14px',
        fontWeight: '600',
        letterSpacing: '0.01em',
      },
    },
    Input: {
      defaultProps: { size: 'lg' },
      variants: {
        filled: {
          field: {
            bg: 'rgba(255,255,255,0.06)',
            border: '1.5px solid',
            borderColor: 'rgba(255,255,255,0.08)',
            borderRadius: '14px',
            color: 'white',
            _hover: { bg: 'rgba(255,255,255,0.08)', borderColor: 'brand.500' },
            _focus: { bg: 'rgba(255,255,255,0.08)', borderColor: 'brand.500', boxShadow: '0 0 0 3px rgba(108,99,255,0.2)' },
            _placeholder: { color: 'whiteAlpha.400' },
          },
        },
      },
      defaultProps: { variant: 'filled', size: 'lg' },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <ColorModeScript initialColorMode="dark" />
      <App />
    </ChakraProvider>
  </React.StrictMode>
);
