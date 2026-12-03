// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  outDir: process.env.ASTRO_OUT_DIR ?? './dist',
});
