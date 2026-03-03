import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.ICICI_API_KEY': JSON.stringify(env.ICICI_API_KEY),
        'process.env.ICICI_CLIENT_ID': JSON.stringify(env.ICICI_CLIENT_ID),
        'process.env.ICICI_ACCOUNT_NUMBER': JSON.stringify(env.ICICI_ACCOUNT_NUMBER)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
