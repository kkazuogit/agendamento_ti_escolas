import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/agendamento_ti_escolas/',
  plugins: [react(), tailwindcss()],
});
