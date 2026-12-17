/**
 * 批量构建多个档案
 *
 * 用法：
 *   npm run build:all
 *   node scripts/build-profiles.mjs alice bob
 *
 * 每个档案读取 profiles/<name>.env（或 src/profiles/<name>.json 回退），
 * 输出到 dist-<name>/
 *
 * 优先级：命令行 / 外部环境变量 > profiles/<name>.env > src/profiles/<name>.json
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const requested = process.argv.slice(2);
const profiles = requested.length > 0 ? requested : ['alice', 'bob'];

/** 极简 .env 解析（支持引号、注释、export 前缀、反斜杠续行） */
function parseEnv(text) {
  const out = {};
  // 反斜杠续行拼成一行
  const joined = text.replace(/\\\r?\n/g, '');
  for (const rawLine of joined.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const withoutExport = line.replace(/^export\s+/, '');
    const eq = withoutExport.indexOf('=');
    if (eq === -1) continue;
    const key = withoutExport.slice(0, eq).trim();
    let value = withoutExport.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** 命令行已设置的变量不被档案 env 文件覆盖 */
function applyEnv(obj) {
  for (const [k, v] of Object.entries(obj)) {
    if (process.env[k] !== undefined && process.env[k] !== '') continue;
    process.env[k] = v;
  }
}

/** 清掉上一个档案留下的 PUBLIC_* / SITE / BASE_PATH，避免串档；
 *  命令行显式传入的值保留，让它对每个档案都生效 */
const cliEnv = { ...process.env };

function clearProfileEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      (key.startsWith('PUBLIC_') || key === 'SITE' || key === 'BASE_PATH') &&
      cliEnv[key] === undefined
    ) {
      delete process.env[key];
    }
  }
}

function buildOne(name) {
  console.log(`\n========== build profile: ${name} ==========`);

  clearProfileEnv();
  process.env.PROFILE = name;
  process.env.LITTLELINK_PROFILE = name;

  const envPath = resolve(root, `profiles/${name}.env`);
  const jsonPath = resolve(root, `src/profiles/${name}.json`);
  if (!existsSync(envPath) && !existsSync(jsonPath)) {
    console.error(`✗ 找不到档案 ${name}：既没有 profiles/${name}.env 也没有 src/profiles/${name}.json`);
    process.exit(1);
  }
  if (existsSync(envPath)) {
    applyEnv(parseEnv(readFileSync(envPath, 'utf8')));
    // 档案名以命令行参数为准，env 文件不允许改写
    process.env.PROFILE = name;
    process.env.LITTLELINK_PROFILE = name;
    console.log(`  env: profiles/${name}.env（命令行同名变量优先）`);
  } else {
    console.log(`  env: profiles/${name}.env 不存在，使用 src/profiles/${name}.json`);
  }

  const outDir = resolve(root, `dist-${name}`);
  rmSync(outDir, { recursive: true, force: true });

  // 直接用当前 Node 跑 astro.mjs，不走 npx / shell，
  // 避免 Windows 上 shell 转义问题和 npx 额外一层进程
  const astroBin = resolve(root, 'node_modules/astro/bin/astro.mjs');
  if (!existsSync(astroBin)) {
    console.error(`✗ 未找到 ${astroBin}，请先 npm install`);
    process.exit(1);
  }
  const r = spawnSync(process.execPath, [astroBin, 'build', '--outDir', `dist-${name}`], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });

  if (r.status !== 0) {
    console.error(`✗ profile ${name} 构建失败`);
    process.exit(r.status ?? 1);
  }
  console.log(`✓ profile ${name} -> dist-${name}/`);
}

mkdirSync(resolve(root, 'profiles'), { recursive: true });
for (const name of profiles) {
  buildOne(name);
}
console.log('\n全部完成。');
