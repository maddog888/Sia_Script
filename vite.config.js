import { defineConfig } from "vite";
import { fileURLToPath, URL } from 'node:url'
import { copyFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = fileURLToPath(new URL('.', import.meta.url))

/**
 * Monaco 会把内置语言服务的 worker 一并产出，但「Sia Script」是自定义语言，
 * getWorker 永远返回内联的 editor worker，这些文件不会被加载。
 * 删掉它们，让 dist 只剩 index.html。
 */
function pruneUnusedWorkers() {
  return {
    name: 'sia-prune-unused-workers',
    apply: 'build',
    closeBundle() {
      const dist = resolve(root, 'dist')
      if (!existsSync(dist)) return
      for (const name of readdirSync(dist)) {
        if (/\.worker-[\w-]+\.js$/.test(name)) unlinkSync(resolve(dist, name))
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [
    tailwindcss(),
    vue(),
    viteSingleFile(),
    pruneUnusedWorkers(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 100000000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
