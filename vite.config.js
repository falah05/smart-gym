import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base: './' penting untuk Electron & Capacitor supaya asset path relatif,
// bukan absolut dari root domain (yang tidak ada saat dibungkus jadi app).
export default defineConfig({
    base: './',
    plugins: [react()],
    build: {
        outDir: 'dist',
    },
});
