import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode }) => {
  const useHttps = mode === 'https';

  return {
    plugins: useHttps ? [basicSsl()] : [],
    server: {
      host: true,
      https: useHttps,
      port: 5173
    }
  };
});
