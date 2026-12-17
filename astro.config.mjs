// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages: username.github.io  -> site = https://<user>.github.io, base = '/'
// GitHub Pages: username.github.io/<repo> -> site = https://<user>.github.io, base = '/<repo>'
// 自定义域名: site = 'https://example.com', base = '/'
//
// 构建指定档案: PROFILE=alice npx astro build
//   或批量: npm run build:all

// Astro 7 的 defineConfig 只接受对象（不支持 ({ mode }) => ({ ... }) 回调），
// 回调形式的配置会被 mergeConfig 静默丢弃（site/base/vite 全部失效）。
// 这里改为普通对象；NODE_ENV 由 astro build/dev 在加载配置前设置，用它选择对应的 mode 读取 .env。
const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production';
// Astro 还没注入 .env，这里手动加载（只取 PUBLIC_* 和 PROFILE/SITE/BASE_PATH）
const env = loadEnv(mode, process.cwd(), '');
const profile = process.env.PROFILE || process.env.LITTLELINK_PROFILE || env.PROFILE || env.LITTLELINK_PROFILE || 'default';
const basePath = process.env.BASE_PATH || env.PUBLIC_BASE_PATH || env.BASE_PATH || '/';

export default defineConfig({
  site: process.env.SITE || env.PUBLIC_SITE_URL || env.SITE || 'https://example.github.io',
  base: basePath,
  output: 'static',
  trailingSlash: 'ignore',
  vite: {
    // Tailwind CSS 4 的 Vite 插件：只扫描项目里实际用到的工具类并生成对应 CSS。
    // 它不改动 LittleLink 原有的三份样式表（reset.css / style.css / brands.css），
    // 入口文件是 src/styles/tailwind.css，在 BaseLayout.astro 里最后引入。
    plugins: [tailwindcss()],
    define: {
      'import.meta.env.PROFILE': JSON.stringify(profile),
      'import.meta.env.LITTLELINK_PROFILE': JSON.stringify(profile),
    },
  },
});
