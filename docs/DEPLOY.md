# GitHub Pages 部署指南

本文是 `README.md` 中「部署到 GitHub Pages」一节的详细版，面向第一次部署的人，可以照着一步步操作。
所有变量名、步骤名、文件名均与仓库当前代码一致，依据：

- `.github/workflows/deploy.yml`
- `astro.config.mjs`
- `src/lib/config.ts`
- `scripts/build-profiles.mjs`
- `package.json`（`engines` 要求 Node `>=22.23.4`、npm `>=9.6.5`）
- `.env.example`、`profiles/*.env.example`、`src/profiles/*.json`

## 目录

- [1. 概览](#1-概览)
- [2. 前置条件](#2-前置条件)
- [3. 站点类型与变量对照表](#3-站点类型与变量对照表)
  - [3.1 社媒分享标签（Open Graph / Twitter Card / SEO）](#31-社媒分享标签open-graph--twitter-card--seo)
- [4. 首次部署逐步操作](#4-首次部署逐步操作)
  - [4.1 推送代码](#41-推送代码到-github)
  - [4.2 开启 Pages](#42-开启-github-pages只需一次)
  - [4.3 配置 Secrets](#43-配置-secrets)
  - [4.4 配置仓库变量](#44-配置仓库变量variables)
  - [4.5 触发部署](#45-触发部署)
  - [4.6 两个站的配置清单](#46-两个站的完整配置清单)
  - [4.7 部署后验证](#47-部署后验证)
- [5. 档案（profile）机制详解](#5-档案profile机制详解)
- [6. 写页面的链接信息（PUBLIC_LINKS 完整教程）](#6-写页面的链接信息public_links-完整教程)
  - [6.1 一个按钮由 4 项组成](#61-一个按钮由-4-项组成)
  - [6.2 链接信息写在哪里（三选一）](#62-链接信息写在哪里三选一)
  - [6.3 写法一：管道格式（推荐新手）](#63-写法一管道格式推荐新手)
  - [6.4 写法二：JSON 格式](#64-写法二json-格式)
  - [6.5 手把手：在 GitHub Secret 里写链接（线上站）](#65-手把手在-github-secret-里写链接线上站)
  - [6.6 手把手：在本地 .env 里写链接（自己电脑预览）](#66-手把手在本地-env-里写链接自己电脑预览)
  - [6.7 手把手：在 JSON 档案里写链接](#67-手把手在-json-档案里写链接)
  - [6.8 常见链接怎么写（照着抄）](#68-常见链接怎么写照着抄)
  - [6.9 全部 button 类名对照表（93 个）](#69-全部-button-类名对照表93-个)
  - [6.10 通用按钮 button-default 与通用图标（16 个）](#610-通用按钮-button-default-与通用图标16-个)
  - [6.11 写错了会怎样（对照排查）](#611-写错了会怎样对照排查)
  - [6.12 图标不够用怎么办（新增图标）与改按钮颜色（可选）](#612-图标不够用怎么办新增图标与改按钮颜色可选)
  - [6.13 页面上的其他链接：页脚、隐私页、头像](#613-页面上的其他链接页脚隐私页头像)
- [7. 工作流逐步解析](#7-工作流逐步解析)
- [8. 自定义域名](#8-自定义域名)
- [9. 本地预检](#9-本地预检推送前自查)
- [10. 故障排查](#10-故障排查)
- [11. 安全与隐私提醒](#11-安全与隐私提醒)
- [12. 参考链接](#12-参考链接)

---

## 1. 概览

这是一个纯静态站点（Astro `output: 'static'`）。部署流程是：

```
本地 / GitHub 上的源码
        │
        ▼
GitHub Actions（.github/workflows/deploy.yml）
  build 作业：npm install → astro build → 上传 dist/ 产物
        │
        ▼
deploy 作业：actions/deploy-pages@v5 发布到 GitHub Pages
        │
        ▼
https://<username>.github.io          ← 用户站（仓库同名）
https://<username>.github.io/<repo>   ← 项目页（任意仓库名）
https://<你的域名>                     ← 自定义域名
```

### 两种站点形态

| 形态 | 仓库名 | 最终地址 | `PUBLIC_BASE_PATH` |
|---|---|---|---|
| 用户站（user site） | `<username>.github.io` | `https://<username>.github.io` | `/` |
| 项目页（project site） | 任意，如 `links` | `https://<username>.github.io/<repo>` | `/<repo>` |

每个 GitHub 账号只能有**一个** `<username>.github.io` 用户站（GitHub 官方限制：「You can only create one user or organization site for each account on GitHub」）。第二个主页必须走项目页。

### 为什么双站需要两个仓库

一个仓库只能有一个 Pages 站点（官方：project site「Maximum of one pages site per repository」）。要同时上线两个不同内容的主页（比如一个个人链接页、一个品牌链接页），就需要两个仓库，各自配置各自的 Secrets，各自跑一次部署。

### 线上配置从哪来

本地 `.env` 被 `.gitignore` 忽略，**不会**跟着代码上 GitHub。线上构建时的配置来源只有三处：

1. **Secrets**（Settings → Secrets and variables → Actions → Secrets）——注入为构建环境变量，优先级最高；
2. **仓库变量 Variables**——目前用到 `PROFILE`（选档案）和 `CUSTOM_DOMAIN`（可选写 CNAME 留档）；
3. **仓库里的 `src/profiles/*.json`**——提交到仓库的 JSON 档案，作为回退。

`profiles/*.env` 同样被 gitignore，正常情况下 GitHub 上不存在；若有人手动提交了 `profiles/<名字>.env`，工作流会把它复制为 `.env` 使用（可选路径，不推荐，见[第 5 节](#5-档案profile机制详解)）。

---

## 2. 前置条件

| 项目 | 要求 | 说明 |
|---|---|---|
| GitHub 账号 | 任意 | 用户站仓库名必须精确等于 `<用户名>.github.io` |
| 仓库 | **公开**仓库可直接用 GitHub Free | 私有仓库的 Pages 需要 GitHub Pro / Team / Enterprise Cloud 等付费计划。**以 GitHub 官方文档当前政策为准**（见 [12. 参考链接](#12-参考链接)）。本文按公开仓库撰写 |
| 本地 Node.js | `>=22.23.4` | `package.json` 的 `engines.node`；`node -v` 确认 |
| 本地 npm | `>=9.6.5` | `package.json` 的 `engines.npm`；`npm -v` 确认 |
| Git | 任意较新版本 | 推送代码用 |

> 本仓库还有 `public/.nojekyll`，GitHub Pages 不会对站点跑 Jekyll，`_astro/` 这类下划线开头的资源目录才能正常访问。如果日后把 Pages Source 改回「Deploy from a branch」，务必保留这个文件，否则样式会 404。

---

## 3. 站点类型与变量对照表

`astro.config.mjs` 的读取顺序（**本地与 CI 通用**）：

```js
site: process.env.SITE || env.PUBLIC_SITE_URL || env.SITE || 'https://example.github.io'
base: process.env.BASE_PATH || env.PUBLIC_BASE_PATH || env.BASE_PATH || '/'
```

`env` 是 Vite `loadEnv` 读到的 `.env` 文件与进程环境变量。工作流里 `SITE`/`BASE_PATH` 和 `PUBLIC_SITE_URL`/`PUBLIC_BASE_PATH` **都传了**（来自同两个 Secret），所以 CI 上写哪对名字都行；**本地推荐用 `PUBLIC_SITE_URL` / `PUBLIC_BASE_PATH`**（和 `.env.example`、`src/lib/config.ts` 一致）。

三种情况下的写法：

| 变量 | 用户站 `<user>.github.io` | 项目页 `<user>.github.io/<repo>` | 自定义域名 |
|---|---|---|---|
| `PUBLIC_SITE_URL` | `https://<user>.github.io` | `https://<user>.github.io` | `https://<域名>`（如 `https://www.example.com`） |
| `PUBLIC_BASE_PATH` | `/`（或不设） | `/<repo>`（如 `/links`） | `/` |
| `PUBLIC_OG_IMAGE` | `/images/avatar@2x.png`（站内路径）或完整 `https://` 图片地址 | 同左（站内路径会自动拼上 base） | 同左 |

**必须遵守的规则：**

- `PUBLIC_SITE_URL` **必须带 `https://`**，且**只写到主机名，不写路径**。只写域名（如 `yourname.github.io`）时构建直接报 `Invalid URL` 并中止。
  - 项目页的 `/repo` 填在 `PUBLIC_BASE_PATH`，**不要**拼进 `PUBLIC_SITE_URL`，否则 canonical 会变成 `https://<user>.github.io/<repo>/<repo>/`。
- 项目页 `PUBLIC_BASE_PATH` **必须等于仓库名**、**以 `/` 开头**、**区分大小写**。仓库叫 `Links` 就写 `/Links`，写 `/links` 会 404。
- `PUBLIC_BASE_PATH` 结尾多余的 `/` 会被剥掉（`/links/` 等价 `/links`）。

`PUBLIC_OG_IMAGE` 的处理（`src/lib/config.ts`）：

- `http://` / `https://` 开头 → 原样使用；
- 其他（站内路径，如 `/images/avatar@2x.png`）→ 先按 `basePath` 补前缀，再拼到 `site` 上，得到完整绝对地址写进 `og:image`。

### 3.1 社媒分享标签（Open Graph / Twitter Card / SEO）

把链接发到社交平台或聊天软件时，对方 App 会先抓网页 `<head>` 里的一批 `<meta>` 标签来生成标题、摘要和缩略图。这就是"社媒标签"。本站页面实际输出的标签只有下面这些（都由 `src/layouts/BaseLayout.astro` 统一写，**不需要自己改 HTML**）：

#### 首页 `<head>` 里实际输出的标签（完整清单）

| 标签 | 由哪个变量/字段控制 | 默认值 | 说明 |
|---|---|---|---|
| `<title>` | `PUBLIC_PROFILE_TITLE` / JSON `title` | 同 `PUBLIC_PROFILE_NAME` | 浏览器标签页标题，部分平台也会取它当标题 |
| `<meta name="description">` | `PUBLIC_PROFILE_DESCRIPTION` / JSON `description` | 见 4.3 表 | 搜索引擎与部分平台的摘要 |
| `<link rel="canonical">` | 自动生成（`PUBLIC_SITE_URL` + `PUBLIC_BASE_PATH` + 当前路径） | — | 规范地址；不用手动设 |
| `<meta name="robots">` | `PUBLIC_PROFILE_NOINDEX` / JSON `noindex` | 不输出 | 设为 `true` 才出现 `content="noindex"`，见 6.13 |
| `<meta name="theme-color" ...>` ×2 | 固定值，不可配 | `#ffffff` / `#121212` | 分别对应浅色/深色系统主题 |
| `<link rel="icon">` | 固定 `/images/avatar.png` | — | 浏览器标签页小图标（跟着 base 走） |
| `<meta property="og:type">` | `PUBLIC_OG_TYPE` / JSON `ogType` | `website` | Open Graph 类型，常用 `website` / `profile` / `article` |
| `<meta property="og:title">` | `PUBLIC_OG_TITLE` / JSON `ogTitle` | 同 `PUBLIC_PROFILE_NAME` | 分享卡片标题 |
| `<meta property="og:description">` | `PUBLIC_OG_DESCRIPTION` / JSON `ogDescription` | 同 `PUBLIC_PROFILE_DESCRIPTION` | 分享卡片摘要 |
| `<meta property="og:url">` | 自动生成，与 `canonical` 相同 | — | 分享卡片指向的地址 |
| `<meta property="og:image">` | `PUBLIC_OG_IMAGE` / JSON `ogImage` | `/images/avatar@2x.png` | 分享卡片图片；最终输出的是**完整绝对地址** |
| `<meta name="twitter:card">` | `PUBLIC_TWITTER_CARD` / JSON `twitterCard` | `summary` | X（Twitter）卡片样式，常用 `summary` / `summary_large_image` |

> 实际输出顺序：`description` → `canonical` → `theme-color` ×2 → `og:type` → `og:title` → `og:description` → `og:url` → `og:image` → `twitter:card`。可以在 `dist/index.html` 里搜 `og:` 核对。

#### 没有输出的社媒标签（别找了）

- `og:site_name`、`og:locale`、`og:image:width`、`og:image:height`、`og:image:alt`；
- `twitter:title`、`twitter:description`、`twitter:image`（X/Twitter 在没有这些时自动回退读 `og:title` / `og:description` / `og:image`）；
- `article:*`、`profile:*`、JSON-LD 结构化数据、`apple-touch-icon` 等。

想加这些需要自己改 `BaseLayout.astro`（本项目的页面结构保持与原版 LittleLink 一致，默认没有）。

#### 各平台大致读哪些标签

- **读 Open Graph 的平台**：Facebook、LinkedIn、Discord、Slack、Telegram、WhatsApp、iMessage、Pinterest 等（读 `og:title` / `og:description` / `og:image` / `og:url` / `og:type`）。
- **X（Twitter）**：读 `twitter:card`，标题/摘要/图片回退读对应的 `og:*`。
- **微信、QQ、小红书等国内 App**：一般不完整支持 Open Graph，通常抓 `<title>` 和页面首图（或需要接入各自的分享 SDK）。以各平台当时的行为/文档为准。

#### `og:image` 的填写要点

- 最终必须是**公网可访问的绝对地址**：填站内路径（如 `/images/card.png`）时程序会自动按 `PUBLIC_BASE_PATH` 补前缀、再拼到 `PUBLIC_SITE_URL` 上；填 `https://...` 则原样使用（图可以放在别处）。
- 建议做成 **1200×630** 的 PNG/JPG 再上传到 `public/images/` 里引用；默认的 `avatar@2x.png` 只有 256×256，普通小卡片够用，`summary_large_image` 大图卡片会偏模糊。
- 改 `PUBLIC_OG_IMAGE` 不用改 `PUBLIC_PROFILE_AVATAR_SHAPE` 那些头像设置，两者互不影响。

**示例：项目页（`/links`）配好以后的输出**（已在本地构建核对）：

```html
<meta property="og:type" content="profile">
<meta property="og:title" content="Alice Links">
<meta property="og:description" content="Alice 的链接页">
<meta property="og:url" content="https://alice.github.io/links/">
<meta property="og:image" content="https://alice.github.io/links/images/card.png">
<meta name="twitter:card" content="summary_large_image">
```

#### 隐私页 `/privacy/` 的输出

隐私页**只输出** `<title>Privacy Policy | <名字></title>`、`<meta name="description">`（固定为 `Privacy policy and data collection information for <名字>`）、`<meta name="robots" content="noindex">`、`canonical`（`.../privacy/`）、`theme-color` ×2、`favicon`；**不输出任何 `og:*` / `twitter:*` 标签**（`privacy.astro` 没有传 OG 参数）。

#### 怎么检查

- 本地：`npm run build` 后打开 `dist/index.html` 搜 `og:`；或 `npm run dev` 后浏览器"查看网页源代码"。
- 线上：部署后对站点右键 → 查看网页源代码，搜 `og:`；也可以用各平台的分享预览工具/调试器等（以平台提供为准）。

---

## 4. 首次部署逐步操作

下面以两个站为例（主页 1 = 用户站，主页 2 = 项目页）。只部署一个站的话，跳过另一个的步骤即可。

### 4.1 推送代码到 GitHub

1. 在 GitHub 上新建仓库：
   - 主页 1：仓库名填 `<你的用户名>.github.io`（例如 `alice.github.io`），公开；
   - 主页 2：任意名字，例如 `links`，公开。
2. 本地推送（两个仓库各推一次，代码相同）：

```bash
# bash / Git Bash —— 以主页 2（links）为例
cd "/path/to/linktree 平替版"
git init -b main          # 如果还没有 git 仓库
git add .
git commit -m "init"
git remote add origin https://github.com/<你的用户名>/links.git
git push -u origin main
```

```powershell
# PowerShell
cd "D:\路径\linktree 平替版"
git init -b main
git add .
git commit -m "init"
git remote add origin https://github.com/<你的用户名>/links.git
git push -u origin main
```

**默认分支必须是 `main`**。工作流只监听 `push` 到 `main`：

```yaml
on:
  push:
    branches: [main]
  workflow_dispatch:
    ...
```

如果你的默认分支是别的名字（如 `master`），要么把分支改成 `main`，要么编辑 `.github/workflows/deploy.yml` 里的 `branches: [main]`。

3. 确认 `.env`、`profiles/*.env` 没有被推上去：

```bash
git ls-files | grep -E '^\.env$|profiles/.*\.env$'
# 期望输出为空（.env.example 和 profiles/*.env.example 除外）
```

### 4.2 开启 GitHub Pages（只需一次）

`GITHUB_TOKEN` **无权自动开启** Pages（官方 `actions/configure-pages` 的 `enablement` 选项明确写着：开启 Pages 需要一个非 `GITHUB_TOKEN` 的 token）。所以这一步必须手动做，**每个仓库各做一次**：

1. 打开仓库页面 → **Settings** → 左侧 **Pages**；
2. 在 **Build and deployment** 下，**Source** 选择 **GitHub Actions**。

看到 Source 变成 GitHub Actions 就算成功。不用选分支、不用填文件夹。

### 4.3 配置 Secrets

路径：仓库 **Settings → Secrets and variables → Actions → Secrets** 标签页 → **New repository secret**。

每个 Secret 填 Name 和 Value，点 **Add secret** 保存。Secret 名字必须**一字不差**（区分大小写）。

工作流实际读取并传入构建的全部 Secret 如下。**未设置 / 留空 = 未配置**，会先回退到 `src/profiles/<PROFILE>.json` 的同名字段，再回退代码内置默认（见 [第 5 节](#5-档案profile机制详解)）。

| Secret | 必要性 | 含义 | 示例 | 缺省行为 |
|---|---|---|---|---|
| `PUBLIC_SITE_URL` | 项目页**必填**；用户站推荐 | 站点最终 URL，用于 canonical / og:url / Astro `site` | `https://alice.github.io` | `https://example.github.io` |
| `PUBLIC_BASE_PATH` | 项目页**必填** | 子路径，等于仓库名 | `/links` | `/` |
| `PUBLIC_PROFILE_NAME` | 推荐 | H1 显示名 | `Alice` | `LittleLink` |
| `PUBLIC_PROFILE_BIO` | 推荐 | 名字下面的一句简介 | `Designer & developer.` | `An open source DIY Linktree alternative.` |
| `PUBLIC_PROFILE_TITLE` | 可选 | 浏览器标签页标题 | `Alice — Links` | 同 `PUBLIC_PROFILE_NAME` |
| `PUBLIC_PROFILE_DESCRIPTION` | 推荐 | meta description | 150–160 字符的描述 | `Replace this with your own, ...` |
| `PUBLIC_PROFILE_LANG` | 可选 | `<html lang>` | `en` / `zh-CN` | `en` |
| `PUBLIC_PROFILE_THEME` | 可选 | 主题 | `theme-auto` | `theme-auto`；**非法值也回退 `theme-auto`** |
| `PUBLIC_PROFILE_AVATAR_SHAPE` | 可选 | 头像形状 | `avatar--rounded` | `avatar--rounded`；**非法值也回退 `avatar--rounded`** |
| `PUBLIC_PROFILE_AVATAR` | 可选 | 头像图片链接（站内路径或 `https://` 外链） | `/images/avatar.png` | `/images/avatar.png` |
| `PUBLIC_PROFILE_AVATAR_2X` | 可选 | 2x 头像链接（`srcset` 2x） | `/images/avatar@2x.png` | 仅默认头像回退 `/images/avatar@2x.png`；自定义外链且未填时不输出 srcset |
| `PUBLIC_PROFILE_NOINDEX` | 可选 | 首页加 `<meta name="robots" content="noindex">`（搜索引擎不收录；隐私页本来就有） | `true` / `false` | `false`；只有 `true`/`1`/`yes`/`on` 为真，其他值都按 `false` |
| `PUBLIC_PROFILE_FOOTER` | 可选 | 页脚 HTML | 见下方说明 | LittleLink 默认署名（含 `/privacy/` 链接） |
| `PUBLIC_OG_TITLE` | 可选 | og:title | `Alice` | 同 `PUBLIC_PROFILE_NAME`（见 3.1） |
| `PUBLIC_OG_DESCRIPTION` | 可选 | og:description | 同 bio | 同 `PUBLIC_PROFILE_DESCRIPTION`（见 3.1） |
| `PUBLIC_OG_IMAGE` | 可选 | og:image | `/images/avatar@2x.png` | `/images/avatar@2x.png`（见 3.1） |
| `PUBLIC_OG_TYPE` | 可选 | og:type | `website` | `website`（见 3.1） |
| `PUBLIC_TWITTER_CARD` | 可选 | twitter:card | `summary` | `summary`（见 3.1） |
| `PUBLIC_WECHAT_QR` | 可选 | WeChat 二维码图片地址（图床外链，二维码图片不进仓库，见 `docs/QRCODE.md`）；留空 = 不显示 WeChat 按钮 | `https://media.star-ice.com/image/bio/wechat-qr.png` | 空（不显示 WeChat 按钮，链接里的 `wechat:qr` 记录被自动过滤） |
| `PUBLIC_WECHAT_ID` | 可选 | 显示在二维码下方的微信号（点击复制） | `your_wechat_id` | 空（不显示） |
| `PUBLIC_SECTION_TITLE_EXECUTIVE` | 可选 | 第一组（个人联系）的小标题 | `Talk to Jerry` | `Talk to Iris` |
| `PUBLIC_SECTION_TITLE_COMPANY` | 可选 | 第二组（公司主页）的小标题 | `Xingji Ice` | `Xingji Ice` |
| `PUBLIC_LINKS_EXECUTIVE` | 推荐（两段式） | 第一部分「Executive Portfolio」：WhatsApp / Facebook（个人主页）/ LinkedIn（个人主页）/ Email | 见 [第 6 节](#6-写页面的链接信息public_links-完整教程) | JSON 档案的 `linksExecutive` |
| `PUBLIC_LINKS_COMPANY` | 推荐（两段式） | 第二部分「Company Portfolio」：公司网站 / Instagram / Facebook（公司主页）/ LinkedIn（公司主页） | 见 [第 6 节](#6-写页面的链接信息public_links-完整教程) | JSON 档案的 `linksCompany` |
| `PUBLIC_LINKS` | 可选（旧版单列，前两个都没设置时才用） | 不分组的链接列表 | 见 [第 6 节](#6-写页面的链接信息public_links-完整教程) | JSON 档案的 `links` 字段 |

取值约束（写错不报错，静默回退）：

- `PUBLIC_PROFILE_THEME` 只接受 `theme-auto` / `theme-light` / `theme-dark`；
- `PUBLIC_PROFILE_AVATAR_SHAPE` 只接受 `avatar--rounded` / `avatar--soft` / `avatar--none`；
- `PUBLIC_PROFILE_FOOTER` 是一段 HTML，会注入页脚；页脚里每个 `<a>` 都会自动带 `rel="nofollow"`（没有 rel 就补上，已有 `noopener` 等会并入，已有 `nofollow` 不重复）。默认页脚里的 `href="/privacy/"` 会被自动改写成带 base 的路径（项目页变成 `/links/privacy/`）；自定义 footer 里如果没有 `/privacy/` 链接，不会追加。
- 三个链接 Secret（`PUBLIC_LINKS_EXECUTIVE` / `PUBLIC_LINKS_COMPANY` / `PUBLIC_LINKS`）为空或纯空白时，工作流**不注入**（见 [7. 工作流逐步解析](#7-工作流逐步解析)），从而保留 JSON 档案里的链接。
- WeChat：在 `PUBLIC_LINKS_*`（或 JSON 链接数组）里加一条 `button-wechat|wechat.svg|WeChat|wechat:qr`，位置决定按钮位置；二维码地址写 `PUBLIC_WECHAT_QR`（JSON 字段 `wechatQr`），微信号写 `PUBLIC_WECHAT_ID`（JSON 字段 `wechatId`）。`PUBLIC_WECHAT_QR` 留空时该按钮被自动过滤，不会出现点了没反应的死按钮。
- 两段式（`EXECUTIVE` / `COMPANY`）与旧版 `PUBLIC_LINKS` 的优先级见 [6.2](#62-链接信息写在哪里三选一)。

> Secret 的名字如果写错（比如多了空格、写成 `PUBLIC_PROFILE_NAME `），工作流读到的就是空字符串，等于没配置，**不会报错**。站点内容不对时先核对 Secret 名。

### 4.4 配置仓库变量（Variables）

路径：同一页面 **Settings → Secrets and variables → Actions → Variables** 标签页 → **New repository variable**。

| 变量 | 必要性 | 含义 | 示例 |
|---|---|---|---|
| `PROFILE` | 可选 | 选 `src/profiles/<名字>.json` 档案 | `alice` |
| `CUSTOM_DOMAIN` | 可选 | 自定义域名，**仅**用于往产物里写 `public/CNAME` 留档 | `www.example.com` |

- `PROFILE` 不填就是 `default`。
- `CUSTOM_DOMAIN` **不会**让 GitHub 自动绑定域名。通过 Actions 发布时，GitHub **忽略**产物里的 `CNAME` 文件；域名仍必须在 **Settings → Pages → Custom domain** 手动填写（见[第 8 节](#8-自定义域名)）。这个变量只是留档。

### 4.5 触发部署

两种方式，任选：

**方式 A：push 自动触发**  
推送到 `main` 分支即自动运行。

**方式 B：手动触发**  
仓库 → **Actions** 标签页 → 左侧 **Deploy to GitHub Pages** → 右侧 **Run workflow** → 选 `main` 分支 → 可选填写 **profile** 输入 → **Run workflow**。

profile 选择优先级（工作流 `Resolve profile` 步骤）：

```
手动 dispatch 输入的 profile  >  仓库变量 PROFILE  >  default
```

- 名称只允许字母、数字、连字符、下划线（`[A-Za-z0-9_-]`），否则该步骤报 `::error::非法的 PROFILE 名称，只能包含字母、数字、连字符和下划线` 并失败；
- 选了一个既没有 `profiles/<名字>.env` 也没有 `src/profiles/<名字>.json` 的名字，构建**直接失败**（`::error::找不到档案 ...`），**不会**悄悄退回 `default`。

### 4.6 两个站的完整配置清单

**主页 1：用户站 `alice.github.io`**

| 位置 | 键 | 值 |
|---|---|---|
| Secret | `PUBLIC_SITE_URL` | `https://alice.github.io` |
| Secret | `PUBLIC_BASE_PATH` | `/` |
| Secret | `PUBLIC_PROFILE_NAME` | `Alice` |
| Secret | `PUBLIC_PROFILE_BIO` | `Designer & developer.` |
| Secret | `PUBLIC_PROFILE_DESCRIPTION` | `Alice's official link page.` |
| Secret | `PUBLIC_LINKS_EXECUTIVE` | 第一部分 Executive Portfolio（WhatsApp / Facebook / LinkedIn / Email），见 [6.5](#65-手把手在-github-secret-里写链接线上站) |
| Secret | `PUBLIC_LINKS_COMPANY` | 第二部分 Company Portfolio（公司网站 / Instagram / Facebook / LinkedIn 公司主页） |
| Variable | `PROFILE` | 不填（用 `default.json`），或填 `alice` |

**主页 2：项目页 `alice.github.io/links`（仓库叫 `links`）**

| 位置 | 键 | 值 |
|---|---|---|
| Secret | `PUBLIC_SITE_URL` | `https://alice.github.io` |
| Secret | `PUBLIC_BASE_PATH` | `/links` |
| Secret | `PUBLIC_PROFILE_NAME` | `Alice` |
| Secret | `PUBLIC_LINKS_EXECUTIVE` | 与主页 1 **不同**的第一部分链接 |
| Secret | `PUBLIC_LINKS_COMPANY` | 与主页 1 **不同**的第二部分链接 |
| Variable | `PROFILE` | 可选，如 `bob` |

两个仓库都做完 4.1–4.5，各自触发一次部署。

### 4.7 部署后验证

1. **Actions 运行结果**  
   Actions → Deploy to GitHub Pages → 最新一次运行，`build` 和 `deploy` 两个 job 都是绿勾。

2. **page_url**  
   点开 `deploy` job → 步骤 **Deploy to GitHub Pages** 的日志里会输出 Pages 地址；job 摘要的 environment `github-pages` 也会显示 URL。

3. **访问站点**  
   浏览器打开 `https://<user>.github.io`（用户站）或 `https://<user>.github.io/<repo>`（项目页）。首次部署 Pages 生效可能要等一两分钟；出现 404 先刷新或等一会再试。

4. **检查 `/privacy/`**  
   访问 `https://<user>.github.io/privacy/`（项目页是 `https://<user>.github.io/<repo>/privacy/`）。页脚「Privacy Policy」链接应指向带 base 的路径。

5. **检查 CSS / 字体 / 头像 / 图标**  
   - 首页应正常显示头像、按钮配色和 Open Sans 字体；
   - 打开浏览器开发者工具 Network，确认没有红色 404；
   - CSS 在 `/_astro/BaseLayout.*.css`，字体在 `/_astro/*.woff2`，头像在 `/images/avatar.png`（项目页为 `/<repo>/images/avatar.png`）。
   - **项目页漏设 `PUBLIC_BASE_PATH` 的典型症状**：样式 404（HTML 里 CSS 链接是 `/_astro/...` 而不是 `/<repo>/_astro/...`）、图标不显示、页脚链接跳到 `https://<user>.github.io/privacy/` 而不是 `.../<repo>/privacy/`。

6. **查看 HTML 的 canonical**  
   右键查看源代码，确认：

```html
<!-- 用户站 -->
<link rel="canonical" href="https://alice.github.io/" />

<!-- 项目页（仓库 links） -->
<link rel="canonical" href="https://alice.github.io/links/" />
```

   同时确认 `<link rel="stylesheet" href="/<repo>/_astro/...">` 带了 base。

---

## 5. 档案（profile）机制详解

一份代码可以通过「档案」构建出不同内容的主页。档案有两种存放形式：

| 形式 | 路径 | 是否进仓库 | 用途 |
|---|---|---|---|
| JSON 档案 | `src/profiles/<名字>.json` | **是**（示例：`default.json`、`alice.json`、`bob.json`） | 可提交的非私密配置；线上回退来源 |
| env 档案 | `profiles/<名字>.env` | **否**（`.gitignore` 忽略 `profiles/*.env`，只保留 `*.env.example`） | 本地私有配置，**不要提交真实链接** |

仓库自带的示例：`profiles/alice.env.example` / `profiles/bob.env.example`（复制为 `profiles/alice.env` / `profiles/bob.env` 后由 `npm run build:all` 使用）；`src/profiles/alice.json` / `src/profiles/bob.json` 是可直接提交的示例。

### 优先级

需要分两种场景说清楚（它们不完全一样）：

**场景一：GitHub Actions 构建（`deploy.yml`）**

```
Secrets / 进程环境变量 PUBLIC_*、SITE、BASE_PATH
        ▼  优先
profiles/<PROFILE>.env   ← 若仓库里恰好存在，会被复制成 .env（Vite 会读）
        ▼
src/profiles/<PROFILE>.json
        ▼
代码内置默认值（config.ts 里的 fallback，不是 default.json）
```

说明：

- `config.ts` 的 `pick()` 判断顺序是 `import.meta.env.PUBLIC_*` → JSON 档案字段 → 内置默认。`import.meta.env` 由 Vite 注入，来源是**进程环境变量**（Secrets）和 `.env` 文件。
- 工作流会把 `profiles/<名字>.env`（如果存在）复制为 `.env`，所以它在 Secrets **之后**、JSON **之前**生效。正常情况下这个文件不在 GitHub 上，这一层通常不存在。
- `astro.config.mjs` 的 `site`/`base` 只看环境变量 `SITE` / `BASE_PATH` / `PUBLIC_SITE_URL` / `PUBLIC_BASE_PATH`，**不看** JSON 档案。`config.ts` 里的 `site`/`basePath` 才会读 JSON。
- 因此 CSS/字体路径（`/_astro/`）和 canonical 用的是 Astro 的 `base`（来自环境变量）；JSON 里的 `basePath` 只影响站内图片、图标、og:image 和页脚 `/privacy/` 改写。**项目页仍然必须设 Secret `PUBLIC_BASE_PATH`，只写在 JSON 里不够。**

**场景二：本地批量构建（`scripts/build-profiles.mjs`，即 `npm run build:all`）**

```
命令行 / 外部环境变量
        ▼  优先
profiles/<name>.env
        ▼
src/profiles/<name>.json
```

脚本注释与 README 一致：命令行同名变量不会被档案 env 文件覆盖。

> README 正文写过「环境变量 > `src/profiles/<PROFILE>.json` > `src/profiles/default.json`」，`config.ts` 头部注释写的是「env (PUBLIC_*) > profiles/<PROFILE>.json > profiles/default.json」。实际行为以上面两张图为准：**外部环境变量（Secrets）最高；`profiles/<name>.env` 只有在文件存在时才参与，且在 Actions 场景排 Secrets 之后、JSON 之前。** 选定的 JSON 档案找不到时回退 `default.json`（`config.ts`：`json = exact ?? fallback ?? {}`）。

### JSON 档案不与 default.json 逐字段合并

选了 `alice.json`，里面没写的字段**不会**从 `default.json` 补，而是用 `config.ts` 里的代码内置默认值补。例如 JSON 没写 `lang`，结果是 `en`（内置默认），不是 `default.json` 里的 `lang`。

### PROFILE 怎么选

- 仓库变量 `PROFILE`，或手动 Run workflow 时填 `profile` 输入（优先级见 4.5）；
- 本地：`PROFILE=alice npx astro build` 或 PowerShell `$env:PROFILE='alice'`；
- 也可以写在 `.env` 里（`PROFILE=alice`）。`PROFILE` **不需要** `PUBLIC_` 前缀，`astro.config.mjs` 会把它注入给 `config.ts`；
- 别名 `LITTLELINK_PROFILE` 同样有效。

---

## 6. 写页面的链接信息（PUBLIC_LINKS 完整教程）

这一节回答一个问题：**页面上那一排按钮（WhatsApp、Facebook、公司网站……）的文字、图标和链接从哪里写、怎么写。** 从"一个按钮由什么组成"讲起，再分别手把手演示在 GitHub Secret（线上站）、本地 `.env`（自己电脑预览）、JSON 档案三处怎么写，最后附全部 93 个按钮类名对照表和出错对照表。

页面现在按两部分显示：上面是小标题 **Executive Portfolio**（个人联系：WhatsApp → Facebook → LinkedIn → Email），中间一条分隔线（`<hr class="link-divider">`），下面是小标题 **Company Portfolio**（公司主页：公司网站 → Instagram → Facebook → LinkedIn）。两部分各写一个变量：

- 第一部分：`PUBLIC_LINKS_EXECUTIVE`（JSON 字段 `linksExecutive`）
- 第二部分：`PUBLIC_LINKS_COMPANY`（JSON 字段 `linksCompany`）

旧版的单列 `PUBLIC_LINKS`（JSON 字段 `links`）仍然兼容：只有两段式变量都没设置时才用它，且不显示小标题和分隔线。详细规则见 [6.2](#62-链接信息写在哪里三选一)。

一句话总结：页面上的每个按钮就是你写的一行"链接信息"，形如

```text
button-github|github.svg|GitHub|https://github.com/yourname
```

这一行里的 4 段，从左到右决定按钮的颜色、图标、文字和点击后跳转的地址。

### 6.1 一个按钮由 4 项组成

构建时，上面那一行会自动生成这样的 HTML（不用自己写）：

```html
<a class="button button-github" href="https://github.com/yourname" target="_blank" rel="noopener">
  <img class="icon" aria-hidden="true" src="/images/icons/github.svg" alt="GitHub Logo">GitHub
</a>
```

你只需要提供 4 项信息：

| 第几段 | 名称 | 作用 | 示例 | 从哪里来 |
|---|---|---|---|---|
| 第 1 段 | `button`（按钮样式） | 决定按钮底色、文字颜色（品牌色） | `button-github` | 6.9 对照表，写类名、**不带点** |
| 第 2 段 | `icon`（图标文件） | 显示在文字左边的小图标 | `github.svg` | `public/images/icons/` 里的文件名，**含 `.svg`** |
| 第 3 段 | `label`（显示文字） | 按钮上显示的文字 | `GitHub` | 自己写，中文 / 英文 / 空格都可以 |
| 第 4 段 | `href`（目标链接） | 点击按钮后打开的地址 | `https://github.com/yourname` | 完整网址（要带 `https://`） |

4 段之间用一个竖线 `|` 隔开（竖线在键盘上一般是 `Shift + \`，在 Enter 键上方），**顺序不能乱、必须是 4 段**：

```text
button-github|github.svg|GitHub|https://github.com/yourname
```

小白常问的几条：

- **按钮在页面上的顺序**＝你写这些行的顺序（第一行在最上面，最后一行在最下面）。
- **不想要图标**：第 2 段留空，写成 `button-default||我的网站|https://example.com`（两个竖线中间什么都没有）。
- **想要通用蓝色按钮**：第 1 段写 `button-default`，配一个通用图标（见 6.10），例如 `button-default|generic-email.svg|发邮件给我|mailto:you@example.com`。
- 每行首尾的空格会自动去掉，不影响使用。
- 文字是纯文本：写 `<b>加粗</b>` 会把尖括号原样显示出来，不会变粗（也防止 HTML 注入）。

### 6.2 链接信息写在哪里（三选一）

页面按钮分两部分显示，各占一个变量（Secret / `.env`）或字段（JSON）：

| 部分 | env 变量 / Secret | JSON 字段 | 页面上显示 |
|---|---|---|---|
| 第一部分（个人联系） | `PUBLIC_LINKS_EXECUTIVE` | `linksExecutive` | 小标题 **Executive Portfolio** + 按钮 + 分隔线 |
| 第二部分（公司主页） | `PUBLIC_LINKS_COMPANY` | `linksCompany` | 小标题 **Company Portfolio** + 按钮 |
| 旧版单列（兼容保留） | `PUBLIC_LINKS` | `links` | 只有一排按钮，**没有**小标题和分隔线 |

| 场景 | 写在哪里 | 何时生效 | 适合 |
|---|---|---|---|
| **线上 GitHub Pages** | 仓库 **Settings → Secrets and variables → Actions** 的 `PUBLIC_LINKS_EXECUTIVE` 和 `PUBLIC_LINKS_COMPANY` 两个 Secret | 下次部署（push 或 Run workflow）后 | 线上站；链接不写进代码仓库 |
| **自己电脑预览** | 项目根目录 `.env` 的 `PUBLIC_LINKS_EXECUTIVE=...` 和 `PUBLIC_LINKS_COMPANY=...` | `npm run dev` / `npm run build` | 本地调试、先看效果 |
| **跟着代码走** | `src/profiles/<名字>.json` 的 `"linksExecutive"` / `"linksCompany"` | 构建时（`PROFILE` 选中该档案） | 公开的示例链接；会进仓库、人人可见 |

**优先级（谁盖过谁）：**

```text
1. 环境变量里设置了任一组的 EXECUTIVE / COMPANY   → 两段式（同名字段 env 优先，缺的组回退 JSON 同名字段）
2. 环境变量里只设置了旧版 PUBLIC_LINKS            → 旧版单列（不再被 JSON 里的两段式覆盖）
3. 环境变量里三个都没设置                          → 用 JSON 的 linksExecutive / linksCompany
4. JSON 的两段式也没有                             → 用 JSON 的 links（旧版单列）
5. 都没有                                          → 0 个按钮
```

- 建议：线上用两个 Secret、本地用 `.env`，两边写一样的内容；JSON 档案保持示例或公开链接，不要三处写不同的东西。
- `.env` 和 `profiles/*.env` 被 `.gitignore` 忽略，**不会上传 GitHub**；`src/profiles/*.json` 会提交，**公开可见**。
- 示例档案（`.env.example`、`profiles/*.env.example`、`src/profiles/*.json`）里已经按两部分放好了占位：把「请填写…」换成你自己的链接即可。

### 6.3 写法一：管道格式（推荐新手）

就是 6.1 的四段，中间用 `|` 连起来。多条链接有三写法，内容一样，选一种即可：

**写法 A：一行一条（GitHub Secret 里直接这样写）**

```text
button-github|github.svg|GitHub|https://github.com/yourname
button-x|x.svg|Follow on X|https://x.com/yourname
button-linked|linkedin.svg|LinkedIn|https://www.linkedin.com/in/yourname
button-default|generic-email.svg|Email Me|mailto:hi@example.com
```

每行之间是真实换行。GitHub Secret 的输入框可以直接粘贴多行（工作流用随机分隔符 heredoc 把 Secret 原样写入 `GITHUB_ENV`，换行不会丢）。

**写法 B：全写在一行，用字面 `\n` 分开（哪里都能用）**

```text
button-github|github.svg|GitHub|https://github.com/yourname\nbutton-x|x.svg|Follow on X|https://x.com/yourname
```

这里的 `\n` 是**两个字符**：反斜杠 `\` + 字母 `n`（不是按 Enter 键）。程序把它当成"换下一条记录"。

**写法 C：本地 `.env` 里用双引号包住、里面真实换行**

```dotenv
PUBLIC_LINKS="button-github|github.svg|GitHub|https://github.com/yourname
button-x|x.svg|Follow on X|https://x.com/yourname"
```

（`.env` 里不能像写法 A 那样不加引号直接换行——那样只有第一行生效，原因见 6.6。）

**三种写法都适用的规则：**

| 规则 | 说明 |
|---|---|
| 恰好 4 段 | `button\|icon\|label\|href`。多一段或少一段，这条记录被跳过，构建日志输出 `[littlelink] 跳过格式错误的链接记录：需要恰好 4 个字段（button\|icon\|label\|href），实际 N 个。` |
| `\|` 只用来分段 | `href` 里带 `\|` 时写成 `%7C`，例如 `https://en.wikipedia.org/wiki/A%7CB`；`label` 里不要出现 `\|`（必须用就改用 JSON 格式） |
| 行尾 `\` 不是续行符 | 写在行尾的 `\` 不会被忽略，反而会让链接末尾多一个 `\`，不要用 |
| 字面 `\n` 是记录分隔符 | `label` 或 `href` 里不要出现反斜杠＋字母 n（例如 Windows 路径 `C:\new`），会被拆断；含这种值请改用 JSON 格式（6.4，`config.ts` 对盘符路径有小范围还原，但不可靠） |
| `#` 只在本地 `.env` 里会截断 | `.env` 里没加引号的值遇到 `#` 会被当注释，从 `#` 往后丢掉（`C# dev` 只剩 `C`）。把整个值用双引号包起来即可。**GitHub Secret 和 JSON 格式不受影响** |
| 只在 `.env` 里写 `变量名=` | `.env` 文件里必须有 `PUBLIC_LINKS_EXECUTIVE=` 这样的前缀；**在 GitHub Secret 的 Value 里只填值本身，不要带变量名=**，否则第一个按钮的类名会变成 `PUBLIC_LINKS=button-github` 之类 |

### 6.4 写法二：JSON 格式

JSON 格式是一组 `"键":"值"` 对象，适合会写 JSON 的人，或者需要给单条链接单独设置 `target` / `rel` 时使用：

```json
[
  {"button":"button-github","icon":"github.svg","label":"GitHub","href":"https://github.com/yourname"},
  {"button":"button-default","icon":"generic-email.svg","label":"Email Me","href":"mailto:hi@example.com","target":"_self"}
]
```

| 字段 | 必填？ | 说明 | 省略时 |
|---|---|---|---|
| `button` | 可省 | 按钮样式类名（不带点），同 6.9 表 | `button-default` |
| `icon` | 可省 | 图标文件名（含 `.svg`） | 不显示图标 |
| `label` | 可省 | 显示文字 | 空 |
| `href` | 可省 | 目标链接 | `#` |
| `target` | 可省 | `_blank`（新标签页）/ `_self`（当前页） | `_blank` |
| `rel` | 可省 | 链接的 rel 属性，如 `noopener`、`nofollow` | `noopener` |

兼容别名：`buttonClass`→`button`、`title`→`label`、`url`→`href`。JSON 里 `|` 没有特殊含义，可以直接出现在文字或链接里。

**JSON 写法要点：**

- 必须用**英文双引号** `"`，不能用中文引号 `“ ”`，也不能用单引号代替。
- 最后一项后面**不能有逗号**（`[{"a":1},]` 是错的 → 构建日志出现 `[littlelink] PUBLIC_LINKS 不是合法 JSON，尝试管道格式`，随后报错跳过，按钮一个都没有）。
- 可以整段写成一行，也可以每项一行（只是为了好看）。
- **在 GitHub Secret 里**：把整个 JSON 原样粘贴，**不要在外面加单引号或双引号**（加了之后值以引号开头，不再被识别为 JSON，结果 0 个按钮）。Secret 不经过 `.env` 解析，`#` 不会被截断。
- **在本地 `.env` 里**：含 `#` 时整段用**单引号**包住 `PUBLIC_LINKS='[{...}]'`；不含 `#` 可以不加引号。多行 JSON 在 `.env` 里也用单引号包住（实测可行）。

### 6.5 手把手：在 GitHub Secret 里写链接（线上站）

适用于：站点部署在 GitHub Pages 上，想让链接在线上生效，又不想把链接写进代码仓库。**每个仓库各自设置，互不影响**（两个站要各设一次）。需要两个 Secret：

1. 打开你的 GitHub 仓库网页（例如 `https://github.com/你的用户名/links`）。
2. 点顶部 **Settings** → 左侧 **Secrets and variables** → **Actions** → 停在 **Secrets** 标签页。
3. 点右上 **New repository secret**。
4. **Name** 填 `PUBLIC_LINKS_EXECUTIVE`（一个字都不能差，全大写）。
5. **Secret**（值）填下面的内容，直接复制粘贴（每行一个按钮；不要加引号，也不要写 `PUBLIC_LINKS_EXECUTIVE=`）：

   ```text
   button-whatsapp|whatsapp.svg|WhatsApp|https://wa.me/你的WhatsApp号码
   button-faceb|facebook.svg|Facebook|https://www.facebook.com/你的个人主页
   button-linked|linkedin.svg|LinkedIn|https://www.linkedin.com/in/你的个人主页
   button-default|generic-email.svg|Email Me|mailto:你的邮箱
   ```

6. 点 **Add secret** 保存。
7. 再点 **New repository secret** 新建第二个：**Name** 填 `PUBLIC_LINKS_COMPANY`，**Secret**（值）：

   ```text
   button-default|generic-website.svg|Company Website|https://公司网站
   button-instagram|instagram.svg|Instagram|https://www.instagram.com/公司账号
   button-faceb|facebook.svg|Facebook|https://www.facebook.com/公司主页
   button-linked|linkedin.svg|LinkedIn|https://www.linkedin.com/company/公司主页
   ```

8. 点 **Add secret** 保存。
9. **重新部署**：改 Secret **不会**自动触发部署。到 **Actions** 标签页 → 左侧 **Deploy to GitHub Pages** → **Run workflow** → 分支选 `main`、profile 留空 → 点绿色 **Run workflow**。等一分钟左右，`build` 和 `deploy` 都变绿。
10. 打开你的网站刷新（首次 Pages 生效可能要等一会），两组按钮和小标题、分隔线就出现了。

验证办法：网页上右键 → **查看网页源代码**（或按 `Ctrl+U`），搜索 `link-section-title`，能看到 `Executive Portfolio` 和 `Company Portfolio` 两个小标题就说明写对了。

> 只填一个 Secret 也行：只设 `PUBLIC_LINKS_EXECUTIVE` 就只显示上面一组；只设 `PUBLIC_LINKS_COMPANY` 就只显示下面一组。两个都没设置时才用旧版 `PUBLIC_LINKS` 或 JSON 档案。
>
> 如果部署后按钮没出现、构建日志出现 `[littlelink] 跳过格式错误的链接记录`，可能是你的 GitHub 页面没保留 Secret 输入框里的换行。改用 6.3 的**写法 B（一行 + 字面 `\n`）** 重新粘贴即可，效果一样。也可以用 GitHub CLI 写入文件：`gh secret set PUBLIC_LINKS_EXECUTIVE < executive.txt`、`gh secret set PUBLIC_LINKS_COMPANY < company.txt`（每个 txt 每行一条记录）。

### 6.6 手把手：在本地 `.env` 里写链接（自己电脑预览）

只影响自己电脑上的 `npm run dev` / `npm run build` 预览，不会上传。`.env` 被 `.gitignore` 忽略。

1. 如果项目根目录还没有 `.env`，复制示例文件。PowerShell：

   ```powershell
   Copy-Item .env.example .env
   ```

   bash / Git Bash：

   ```bash
   cp .env.example .env
   ```

2. 用编辑器（VS Code、记事本都行）打开 `.env`，找到 `PUBLIC_LINKS_EXECUTIVE=` 和 `PUBLIC_LINKS_COMPANY=` 这两行，把「请填写…」换成你的链接（`变量名=` 前缀要保留）：

   方式一（单行，最省事；`\n` 是两个字符）：

   ```dotenv
   PUBLIC_LINKS_EXECUTIVE=button-whatsapp|whatsapp.svg|WhatsApp|https://wa.me/你的WhatsApp号码\nbutton-faceb|facebook.svg|Facebook|https://www.facebook.com/你的个人主页
   PUBLIC_LINKS_COMPANY=button-default|generic-website.svg|Company Website|https://公司网站\nbutton-instagram|instagram.svg|Instagram|https://www.instagram.com/公司账号
   ```

   方式二（双引号包起来 + 真实换行，一条一行）：

   ```dotenv
   PUBLIC_LINKS_EXECUTIVE="button-whatsapp|whatsapp.svg|WhatsApp|https://wa.me/你的WhatsApp号码
   button-faceb|facebook.svg|Facebook|https://www.facebook.com/你的个人主页"
   PUBLIC_LINKS_COMPANY="button-default|generic-website.svg|Company Website|https://公司网站
   button-instagram|instagram.svg|Instagram|https://www.instagram.com/公司账号"
   ```

3. 保存文件。在项目根目录运行：

   ```powershell
   npm run dev
   ```

   浏览器打开终端里显示的地址（默认 `http://localhost:4321`）。

4. 改完 `.env` 后要**停掉 `npm run dev`（Ctrl+C）再重新运行**才会生效（改 `.env` 不会热更新）。

`.env` 里的三个坑（对 `PUBLIC_LINKS_EXECUTIVE`、`PUBLIC_LINKS_COMPANY` 同样适用）：

- **每个变量只能写一行**：同一个 `.env` 里同一个变量写两次只有最后一次生效，前面的被覆盖。
- **不加引号直接换行**：Vite 读 `.env` 时只取第一行，后面的行全部丢掉且不会报错 → 必须用方式一或方式二。
- **值里有 `#`**：未加引号会从 `#` 处截断。管道格式把整行值用双引号包起来（`PUBLIC_LINKS_EXECUTIVE="button-default|generic-website.svg|C# dev|https://example.com/#top"`）；JSON 用单引号包（`PUBLIC_LINKS_EXECUTIVE='[{...}]'`）。

### 6.7 手把手：在 JSON 档案里写链接

不想用 Secret / `.env`，或者想让公开链接跟着代码仓库走，就改 `src/profiles/<名字>.json` 里的 `"linksExecutive"` / `"linksCompany"` 数组（旧的 `"links"` 仍兼容，只在两段式都没有时才用）。

1. 用编辑器打开 `src/profiles/default.json`（或自己的档案，例如 `src/profiles/mine.json`，用 `PROFILE=mine` 选中它）。
2. 找到 `"linksExecutive": [ ... ]` 和 `"linksCompany": [ ... ]` 这两块，把数组内容换成你的链接；遵守 JSON 的标点规则：

   ```json
   "linksExecutive": [
     { "button": "button-whatsapp", "icon": "whatsapp.svg", "label": "WhatsApp", "href": "https://wa.me/你的WhatsApp号码" },
     { "button": "button-default", "icon": "generic-email.svg", "label": "Email Me", "href": "mailto:你的邮箱" }
   ],
   "linksCompany": [
     { "button": "button-default", "icon": "generic-website.svg", "label": "Company Website", "href": "https://公司网站" },
     { "button": "button-instagram", "icon": "instagram.svg", "label": "Instagram", "href": "https://www.instagram.com/公司账号" }
   ]
   ```

3. 保存。本地预览：`npm run dev`（热更新）；或 `npm run build` 后看 `dist/index.html`。
4. 线上用这个档案：仓库 **Settings → Secrets and variables → Actions → Variables** 新建变量 `PROFILE`（值为文件名去掉 `.json`），或手动 Run workflow 时填 `profile`。**前提是仓库没有设置 `PUBLIC_LINKS_EXECUTIVE` / `PUBLIC_LINKS_COMPANY` / `PUBLIC_LINKS` Secret**——环境变量有值时优先用它，JSON 里同名字段会被忽略（见 [6.2](#62-链接信息写在哪里三选一)）。

注意：

- JSON 不能写注释、最后一个 `}` 或 `]` 后面不能多逗号、不能用单引号。写错时构建直接失败，报错会给出位置（例如 `trailing comma at line 21 column 4`）。
- 数组写成 `[]` 表示那一组 0 个按钮（合法写法）；两组都空才回退旧的 `"links"`。
- 选中的 JSON 档案里没写的字段用代码内置默认值补齐，**不会**与 `default.json` 合并。
- `src/profiles/` 里的文件会进仓库、公开可见；真实私密链接请走 Secret 或本地 `.env`。

本地用 `npm run build:all` 批量构建时，若 `profiles/<名字>.env` 存在也可以写 `PUBLIC_LINKS_EXECUTIVE=...` / `PUBLIC_LINKS_COMPANY=...`（格式同 6.6），它比 JSON 档案优先。

### 6.8 常见链接怎么写（照着抄）

下表每一行都可以直接复制（把 `你的用户名` 换成自己的）。管道格式下"完整一行"就是你要写的记录：

| 按钮 | `button` | `icon` | `label` 示例 | `href` 示例 | 完整一行（管道格式） |
|---|---|---|---|---|---|
| WhatsApp | `button-whatsapp` | `whatsapp.svg` | WhatsApp | `https://wa.me/你的号码（国家码+手机号，纯数字）` | `button-whatsapp\|whatsapp.svg\|WhatsApp\|https://wa.me/你的号码` |
| Facebook | `button-faceb` | `facebook.svg` | Facebook | `https://www.facebook.com/你的主页` | `button-faceb\|facebook.svg\|Facebook\|https://www.facebook.com/你的主页` |
| GitHub | `button-github` | `github.svg` | GitHub | `https://github.com/你的用户名` | `button-github\|github.svg\|GitHub\|https://github.com/你的用户名` |
| LinkedIn | `button-linked` | `linkedin.svg` | LinkedIn | `https://www.linkedin.com/in/你的ID` | `button-linked\|linkedin.svg\|LinkedIn\|https://www.linkedin.com/in/你的ID` |
| LinkedIn 公司主页 | `button-linked` | `linkedin.svg` | LinkedIn | `https://www.linkedin.com/company/公司主页名` | `button-linked\|linkedin.svg\|LinkedIn\|https://www.linkedin.com/company/公司主页名` |
| X（Twitter） | `button-x` | `x.svg` | Follow on X | `https://x.com/你的用户名` | `button-x\|x.svg\|Follow on X\|https://x.com/你的用户名` |
| Instagram | `button-instagram` | `instagram.svg` | Instagram | `https://www.instagram.com/你的用户名` | `button-instagram\|instagram.svg\|Instagram\|https://www.instagram.com/你的用户名` |
| YouTube | `button-yt` | `youtube.svg` | YouTube | `https://www.youtube.com/@你的频道` | `button-yt\|youtube.svg\|YouTube\|https://www.youtube.com/@你的频道` |
| TikTok | `button-tiktok` | `tiktok.svg` | TikTok | `https://www.tiktok.com/@你的用户名` | `button-tiktok\|tiktok.svg\|TikTok\|https://www.tiktok.com/@你的用户名` |
| Discord | `button-discord` | `discord.svg` | Join Discord | `https://discord.gg/邀请码` | `button-discord\|discord.svg\|Join Discord\|https://discord.gg/邀请码` |
| Telegram | `button-telegram` | `telegram.svg` | Telegram | `https://t.me/你的用户名` | `button-telegram\|telegram.svg\|Telegram\|https://t.me/你的用户名` |
| 邮箱 | `button-default` | `generic-email.svg` | Email Me | `mailto:you@example.com` | `button-default\|generic-email.svg\|Email Me\|mailto:you@example.com` |
| 个人网站 / 作品集 | `button-default` | `generic-website.svg` | My Website | `https://example.com` | `button-default\|generic-website.svg\|My Website\|https://example.com` |
| 博客 | `button-default` | `generic-blog.svg` | Read our blog | `https://example.com/blog` | `button-default\|generic-blog.svg\|Read our blog\|https://example.com/blog` |
| RSS 订阅 | `button-default` | `generic-rss.svg` | RSS | `https://example.com/feed.xml` | `button-default\|generic-rss.svg\|RSS\|https://example.com/feed.xml` |
| 电话 | `button-default` | `generic-phone.svg` | Call Me | `tel:+8613800000000` | `button-default\|generic-phone.svg\|Call Me\|tel:+8613800000000` |
| 预约日程 | `button-default` | `generic-calendar.svg` | Book a call | `https://cal.com/你的用户名` | `button-default\|generic-calendar.svg\|Book a call\|https://cal.com/你的用户名` |
| 商店 | `button-default` | `generic-shopping-bag.svg` | Visit Our Shop | `https://shop.example.com` | `button-default\|generic-shopping-bag.svg\|Visit Our Shop\|https://shop.example.com` |
| 下载 / 网盘 | `button-default` | `generic-cloud.svg` | Download | `https://example.com/file.zip` | `button-default\|generic-cloud.svg\|Download\|https://example.com/file.zip` |
| 请我喝咖啡 | `button-coffee` | `buy-me-a-coffee.svg` | Buy Me A Coffee | `https://buymeacoffee.com/你的用户名` | `button-coffee\|buy-me-a-coffee.svg\|Buy Me A Coffee\|https://buymeacoffee.com/你的用户名` |

`href` 怎么写才不出错：

- **必须写完整协议**：`https://example.com`。只写 `example.com` 会被浏览器当成相对路径（点开变成 `https://你的站点/example.com` → 404）。
- 邮箱用 `mailto:you@example.com`、电话用 `tel:+8613800000000`，**不加** `https://`。
- 站内链接举例：项目页想链接到隐私页，写完整的 `https://<user>.github.io/<repo>/privacy/`；**不要写 `/privacy/`**——按钮的 `href` 不会自动补 `/<repo>` 前缀（只有页脚里的 `/privacy/` 会自动补，见 6.13）。用户站写 `https://<user>.github.io/privacy/` 或 `/privacy/` 都可以。
- 链接里带 `#`（锚点）时：GitHub Secret / JSON 直接写；本地 `.env` 里给整个值加引号（见 6.6）。
- 链接里带 `|` 时改写 `%7C`；或用 JSON 格式直接写。
- 查询参数 `?a=1&b=2` 直接写即可（`.env` 不加引号也能读全）。

原版没有微信、视频号、公众号、B站、微博、知乎、小红书、抖音的品牌按钮和图标。这类链接用 `button-default` + 一个通用图标（6.10），或者按 6.12 自己加图标。

### 6.9 全部 button 类名对照表（93 个）

第 1 段 `button` 的取值来自 `src/styles/brands.css` 里定义的 93 个 `.button-*` 类名（92 个品牌样式 + 1 个通用 `button-default`，表里都**不带前面的点**）。表中"推荐图标 / 原版示例文字"取自 LittleLink 原版 `index.html`，只是建议搭配——`button` 决定颜色、`icon` 决定图标，两者互不绑定；但品牌按钮的底色与原版图标颜色是配套设计好的（多数是白色图标），随便换图标可能出现看不清（比如白底按钮配白图标），建议沿用原版这一对。

| button 类名（写进第 1 段，不带点） | 推荐图标（写进第 2 段） | 原版示例文字（可自己改） |
|---|---|---|
| `button-amazon` | `amazon.svg` | Amazon Wishlist |
| `button-amazon-music` | `amazon-music.svg` | Listen on Amazon Music |
| `button-apple-music` | `apple-music.svg` | Listen on Apple Music |
| `button-apple-music-alt` | `apple-music-alt.svg` | Listen on Apple Music |
| `button-apple-podcasts` | `apple-podcasts.svg` | Listen on Apple Podcasts |
| `button-apple-podcasts-alt` | `apple-podcasts-alt.svg` | Listen on Apple Podcasts |
| `button-appstore` | `apple.svg` | Apple App Store |
| `button-bandcamp` | `bandcamp.svg` | Bandcamp |
| `button-behance` | `behance.svg` | Behance |
| `button-bluesky` | `bluesky.svg` | Bluesky |
| `button-bluesky-alt` | `bluesky-alt.svg` | Bluesky |
| `button-cal` | `cal.svg` | Schedule with Cal.com |
| `button-calendly` | `calendly.svg` | Schedule with Calendly |
| `button-cash-app` | `cash-app-dollar.svg` | Cash App |
| `button-coffee` | `buy-me-a-coffee.svg` | Buy Me A Coffee |
| `button-default` | 见 6.10 通用图标（如 `generic-website.svg`、`generic-email.svg`） | Visit Website / Email Us 等，自定义 |
| `button-dev-to` | `dev-to.svg` | Dev.to |
| `button-discogs` | `discogs.svg` | Discogs |
| `button-discogs-alt` | `discogs-alt.svg` | Discogs |
| `button-discord` | `discord.svg` | Discord |
| `button-dribbble` | `dribbble.svg` | Dribbble |
| `button-etsy` | `etsy.svg` | Shop on Etsy |
| `button-faceb` | `facebook.svg` | Find us on Facebook |
| `button-figma` | `figma.svg` | Figma Community |
| `button-fiverr` | `fiverr.svg` | Fiverr Gig |
| `button-flickr` | `flickr.svg` | Flickr |
| `button-github` | `github.svg` | GitHub |
| `button-gitlab` | `gitlab.svg` | GitLab |
| `button-gofundme` | `gofundme.svg` | GoFundMe |
| `button-goodreads` | `goodreads.svg` | Goodreads |
| `button-google-black` | `gmail.svg`、`google.svg`、`google-calendar.svg`、`google-chat.svg`、`google-docs.svg`、`google-drive.svg`、`google-forms.svg`、`google-meet.svg`、`google-photos.svg`、`google-sheets.svg`、`google-slides.svg` | Gmail / Google / Google Calendar / View in Google Docs 等 |
| `button-google-scholar` | `google-scholar.svg` | Google Scholar |
| `button-hashnode` | `hashnode.svg` | Hashnode |
| `button-instagram` | `instagram.svg` | Instagram |
| `button-invites` | `apple-invites.svg` | Apple Invites |
| `button-kick` | `kick.svg` | Kick |
| `button-kick-alt` | `kick-alt.svg` | Kick |
| `button-kickstarter` | `kickstarter.svg` | Kickstarter |
| `button-ko-fi` | `ko-fi.svg` | Support me on Ko-fi |
| `button-last-fm` | `last-fm.svg` | Last.fm |
| `button-letterboxd` | `letterboxd.svg` | Letterboxd |
| `button-line` | `line.svg` | Line |
| `button-linked` | `linkedin.svg` | LinkedIn |
| `button-mailchimp` | `mailchimp.svg` | Mailchimp |
| `button-mastodon` | `mastodon.svg` | Mastodon |
| `button-matrix` | `matrix.svg` | Matrix |
| `button-medium` | `medium.svg` | Medium |
| `button-meetup` | `meetup.svg` | Meetup |
| `button-meetup-alt` | `meetup-alt.svg` | Meetup |
| `button-messenger` | `messenger.svg` | Chat on Messenger |
| `button-microsoft` | `microsoft.svg` | Get it from Microsoft |
| `button-notion` | `notion.svg` | Notion |
| `button-obsidian` | `obsidian.svg` | Obsidian |
| `button-onlyfans` | `onlyfans.svg` | OnlyFans (18+) |
| `button-patreon` | `patreon.svg` | Patreon |
| `button-paypal` | `paypal.svg` | PayPal |
| `button-pinterest` | `pinterest.svg` | Pinterest |
| `button-playstore` | `google-play.svg` | Google Play Store |
| `button-product-hunt` | `product-hunt.svg` | Product Hunt |
| `button-reddit` | `reddit.svg` | Reddit |
| `button-shop` | `shop.svg` | Buy with Shop |
| `button-signal` | `signal.svg` | Signal |
| `button-signal-alt` | `signal-alt.svg` | Signal |
| `button-slack` | `slack.svg` | Join Slack |
| `button-snapchat` | `snapchat.svg` | Snapchat |
| `button-soundcloud` | `soundcloud.svg` | SoundCloud |
| `button-spotify` | `spotify.svg` | Listen on Spotify |
| `button-spotify-alt` | `spotify-alt.svg` | Listen on Spotify |
| `button-square` | `square.svg` | Buy with Square |
| `button-stack-overflow` | `stack-overflow.svg` | Stack Overflow |
| `button-steam` | `steam.svg` | Steam |
| `button-steam-alt` | `steam.svg` | Steam |
| `button-strava` | `strava.svg` | Strava |
| `button-substack` | `substack.svg` | Substack |
| `button-telegram` | `telegram.svg` | Telegram |
| `button-threads` | `threads.svg` | Threads |
| `button-threema` | `threema.svg` | Threema |
| `button-tiktok` | `tiktok.svg` | TikTok |
| `button-trello` | `trello.svg` | Trello |
| `button-tumb` | `tumblr.svg` | Tumblr |
| `button-twitch` | `twitch.svg` | Twitch |
| `button-unsplash` | `unsplash.svg` | Unsplash |
| `button-venmo` | `venmo.svg` | Venmo |
| `button-vimeo` | `vimeo.svg` | Vimeo |
| `button-vsco` | `vsco.svg` | VSCO |
| `button-whatsapp` | `whatsapp.svg` | WhatsApp |
| `button-wordpress` | `wordpress.svg` | WordPress |
| `button-x` | `x.svg` | Follow on X |
| `button-yt` | `youtube.svg` | YouTube |
| `button-yt-alt` | `youtube-alt.svg` | YouTube |
| `button-yt-music` | `youtube-music.svg` | Listen on YouTube Music |
| `button-zelle` | `zelle.svg` | Zelle |
| `button-zoom` | `zoom.svg` | Join Zoom Webinar |

写错类名（比如把 `button-github` 写成 `button-githbu`）**不会报错**，但按钮会失去品牌底色（透明底、黑字、无边框），在深色主题下几乎看不见字——对不上颜色时先回来查这张表。

### 6.10 通用按钮 button-default 与通用图标（16 个）

没有对应品牌时用 `button-default`（蓝底白字，`#2457F5`）配下面 16 个通用图标之一：

| 图标文件 | 适合的用途 |
|---|---|
| `generic-website.svg` | 个人网站、作品集 |
| `generic-homepage.svg` | 主页、首页 |
| `generic-email.svg` / `generic-email-alt.svg` | 邮箱 |
| `generic-phone.svg` | 电话 |
| `generic-sms.svg` | 短信 |
| `generic-blog.svg` | 博客文章 |
| `generic-rss.svg` | RSS 订阅 |
| `generic-calendar.svg` | 日程、预约 |
| `generic-map.svg` | 地址、地图 |
| `generic-review.svg` | 评价、评论 |
| `generic-shopping-bag.svg` | 商店 |
| `generic-shopping-tag.svg` | 折扣、优惠 |
| `generic-cloud.svg` | 下载、网盘 |
| `generic-code.svg` | 代码仓库 |
| `generic-computer.svg` | 自建服务、个人主页 |

另外 5 个原版示例里没用到、但同样可用的图标：`artstation.svg`、`cash-app-btc.svg`、`cash-app-pound.svg`、`ngl.svg`、`vrchat.svg`。

### 6.11 写错了会怎样（对照排查）

写链接信息时**构建一般不会失败**，出问题表现为"按钮少了 / 按钮没颜色 / 图标裂了 / 点了 404"。对照下表找：

| 症状 | 原因 | 解决 |
|---|---|---|
| 少了一个按钮，构建日志有 `[littlelink] 跳过格式错误的链接记录：需要恰好 4 个字段…实际 N 个` | 这条记录不是恰好 4 段：URL 里有 `\|`、本地 `.env` 里 `#` 被截断、字面 `\n` 拆断了记录、行尾 `\`、`label` 里写了 `\|` | 按 6.3 规则改这一条：`\|`→`%7C`、`.env` 加引号、去掉行尾 `\`；或用 6.4 JSON 格式 |
| 一个按钮都没有，日志有 `[littlelink] PUBLIC_LINKS 不是合法 JSON，尝试管道格式` 和跳过记录警告 | JSON 不合法：尾逗号、单引号、中文引号；或 GitHub Secret 里在 JSON 外面加了单引号 | 修 JSON 语法；Secret 里原样粘贴不加引号；不确定就改管道格式 |
| 一个按钮都没有且**没有**任何警告 | `PUBLIC_LINKS_EXECUTIVE` / `PUBLIC_LINKS_COMPANY`（或 `linksExecutive` / `linksCompany`）的值都是 `[]`（合法空数组）；或 Secret 被写成空/纯空白，走 JSON 而 JSON 没链接 | 检查变量的值和 JSON 的数组 |
| 页面只有一排按钮、没有小标题和分隔线 | 只设置了旧版 `PUBLIC_LINKS`（或 JSON `links`），没设置两段式变量；或只设置了其中一组（一组时没有分隔线） | 用 `PUBLIC_LINKS_EXECUTIVE` + `PUBLIC_LINKS_COMPANY` 两个变量（见 6.2、6.5） |
| 本地 `.env` 写了多行，只有第一行生效 | `.env` 里不加引号直接换行，Vite 只读第一行 | 用 6.6 方式一（字面 `\n` 一行）或方式二（双引号多行） |
| 按钮透明底色/黑字/无边框（深色主题下看不见字） | `button` 类名拼错 | 对照 6.9 表修正（不带点、全小写） |
| 第一个按钮类名变成 `PUBLIC_LINKS_EXECUTIVE=button-whatsapp` 之类 | 把 `变量名=` 前缀也贴进了 GitHub Secret 的值 | Secret 的 Value 里只填值本身；前缀只在 `.env` 文件里写 |
| 图标位置是裂图（显示 `xxx Logo` 替代文字） | `icon` 写错：文件名拼错、大小写不对（GitHub Pages 区分大小写）、少了 `.svg`、多写了 `icons/` 路径 | 只用 6.9 / 6.10 里的文件名，例如 `github.svg`（不是 `github`、`GitHub.svg`、`icons/github.svg`） |
| 点按钮跳 404 或跳到错误地址 | `href` 没写 `https://`（被当相对路径）；或项目页里写了 `/privacy/` 这种根路径 | 写完整 `https://...`；站内链接写完整 `https://<user>.github.io/<repo>/...` |
| 改了 Secret / `.env` 页面没变 | Secret 改完不会自动部署；改错了仓库；本地 `.env` 改了没重启 `npm run dev` | Actions → Run workflow 重跑；核对是目标仓库；重启 dev |
| 页面上出现了 `<b>文字</b>` 这样的尖括号 | `label` 是纯文本，HTML 会被转义显示 | 不要写 HTML，写纯文字 |

### 6.12 图标不够用怎么办（新增图标）与改按钮颜色（可选）

**新增自己的图标（只加文件，不改代码）**

1. 准备一个 SVG 图标。建议 `viewBox="0 0 24 24"`、尺寸 24×24；页面里 `.icon` 样式统一显示为 20×20 像素（`1.25rem`）。填色按按钮底色来：多数品牌按钮是浅底/蓝底，白色 `fill="#fff"` 的图标在 `button-default` 蓝底上可见。
2. 把文件放进 `public/images/icons/`，文件名自己取，例如 `my-blog.svg`。
3. 链接信息第 2 段写这个文件名：`button-default|my-blog.svg|我的博客|https://example.com`。
4. 重新构建 / 部署（`public/` 里的新文件会随构建一起复制进 `dist/`）。

**改按钮颜色 / 新增品牌按钮（可选，会改动原版样式文件）**

> 本项目的 `src/styles/brands.css` 目前与 LittleLink 原版逐字节一致。如果要保持"原样迁移"，跳过这一小节。

按钮颜色由 CSS 变量控制。照 `src/styles/brands.css` 里原版的写法加一段：

```css
.button-mybrand {
  --button-text: #ffffff;
  --button-background: #123456;
  --button-border: 1px solid #ffffff;
}
```

然后第 1 段写 `button-mybrand`（不带点）即可。原版里有些按钮用 `background-image: linear-gradient(...)` 做渐变，照抄同样有效。

### 6.13 页面上的其他链接：页脚、隐私页、头像

除了按钮，首页还有这几处和"链接 / 地址"有关：

**页脚（首页最底下的那行）**

- 来源：`PUBLIC_PROFILE_FOOTER`（Secret 或 `.env`）或 JSON 档案的 `"footer"`，内容是一段 HTML，注入页脚。
- **`nofollow`**：页脚里每个 `<a>` 链接都会自动带 `rel="nofollow"`——没有 rel 时补 `rel="nofollow"`，已有 `rel="noopener"` 等时并入为 `rel="noopener nofollow"`，已有 `nofollow` 不重复。这是 `resolveFooter` 统一处理的，默认页脚、JSON 档案和 `PUBLIC_PROFILE_FOOTER` 都生效，不依赖你在 HTML 里手写；手写了的也会保留。
- 默认内容：

  ```html
  <a href="/privacy/" rel="nofollow">Privacy Policy</a> | Build your own by forking <a href="https://littlelink.io" target="_blank" rel="noopener nofollow">LittleLink</a>
  ```
- 其中的 `href="/privacy/"` 会按站点 base 自动改写：用户站是 `/privacy/`，项目页 `/links` 下自动变成 `/links/privacy/`。自定义页脚里没有 `/privacy/` 就不会追加。
- GitHub Secret 里直接粘贴 HTML，不用加引号；本地 `.env` 里若值含 `#`（如 `© 2026 #1`）或混用引号，用**单引号**包住整段：`PUBLIC_PROFILE_FOOTER='<a href="/privacy/">Privacy Policy</a> | © 2026 Example'`。
- 不想要 Privacy Policy 链接，就把页脚改成你自己的 HTML（不带 `/privacy/` 即可）。

**隐私页 `/privacy/`**

- 地址固定是 `/privacy/`（构建产物是 `privacy/index.html`），没有 `privacy.html`。
- 页面文字写在 `src/pages/privacy.astro` 里（目前是原版自带的模板，含 `Example LLC` 等占位文字），要改就改这个文件；页面标题是 `Privacy Policy | <你的名字>`，已加 `noindex`。页底的 LittleLink 署名链接带 `rel="noopener nofollow"`。

**头像**

- 替换 `public/images/avatar.png`（128×128）和 `public/images/avatar@2x.png`（256×256），文件名不要改。
- 头像可用 `PUBLIC_PROFILE_AVATAR` 指定图片链接（站内路径或 `https://` 外链），`PUBLIC_PROFILE_AVATAR_2X` 可选提供 2x 图；不设则替换 `public/images/avatar.png`（128×128）和 `public/images/avatar@2x.png`（256×256），文件名不要改。
- 形状由 `PUBLIC_PROFILE_AVATAR_SHAPE` 决定：`avatar--rounded`（圆形，默认）/ `avatar--soft`（圆角方形）/ `avatar--none`（直角方形）。

**让搜索引擎不收录（noindex）**

- 首页默认没有 noindex。把 Secret `PUBLIC_PROFILE_NOINDEX` 设为 `true`（或 JSON 档案里写 `"noindex": true`），首页 HTML 的 `<head>` 里就会多出 `<meta name="robots" content="noindex">`，构建后可在网页源代码中确认。隐私页本来就有这个标签。
- **仓库是不是公开不影响这个设置**：noindex 只是写在 HTML 里的给爬虫看的说明，公开仓库照样能输出。它只让搜索引擎不把页面收进结果，**不会**让页面变成需要登录才能看——知道地址的人仍可以直接访问，公开仓库里的代码和 JSON 档案也仍然公开。
- 想更彻底一点，可以在**用户站仓库**的 `public/robots.txt` 里写 `User-agent: *` 和 `Disallow: /`；但注意 `robots.txt` 只从域名根读取，项目页仓库里放 `/links/robots.txt` 不会被爬虫识别，所以项目页还是靠 `PUBLIC_PROFILE_NOINDEX` 的 meta 标签。两者同时用时也要注意：被 robots.txt 挡住后爬虫看不到 noindex 标签，已收录的旧页面可能不会很快消失。
- GitHub Pages 不能自定义 HTTP 响应头（`X-Robots-Tag` 用不了），所以 meta 标签是这里的正路。

---

## 7. 工作流逐步解析

文件：`.github/workflows/deploy.yml`，名称 `Deploy to GitHub Pages`。

### 触发条件

```yaml
on:
  push:
    branches: [main]       # 只有 main 分支的 push
  workflow_dispatch:        # 手动 Run workflow
    inputs:
      profile:              # 可选，默认空字符串
        description: 'Profile name (default / alice / bob ...)'
        required: false
        default: ''
```

### 顶层设置

```yaml
permissions:
  contents: read            # 整个 workflow 默认只读仓库

concurrency:
  group: pages
  cancel-in-progress: false # 同一时间只允许一个 Pages 部署；不取消进行中的部署
```

`pages: write` 和 `id-token: write` **只**授予 `deploy` 作业，`build` 作业拿不到。

### build 作业（`runs-on: ubuntu-latest`）

按步骤顺序：

1. **Checkout** — `actions/checkout@v7` 拉代码。

2. **Resolve profile** — 决定用哪个档案：

   ```
   INPUT_PROFILE（手动 dispatch 输入）→ VAR_PROFILE（仓库变量 PROFILE）→ default
   ```

   用 `case` 而不是 `grep` 校验字符集（`grep` 逐行匹配，带换行的输入可能有一行通过而被放行）。非法名称 → `::error::非法的 PROFILE 名称...` 并 `exit 1`。结果写入 step output `name`。

3. **Prepare .env from profile (optional)** — 如果 `profiles/<名字>.env` 存在就复制为 `.env`（GitHub 上通常不存在，日志会提示 `not found (正常：链接一般走 Secrets 或 src/profiles JSON)`）。无论是否存在，都会把 `PROFILE=<名字>` 和 `LITTLELINK_PROFILE=<名字>` 追加进 `.env`。

4. **Check profile exists** — `profiles/<名字>.env` 和 `src/profiles/<名字>.json` **都没有**就 `::error::找不到档案 ...` 并失败，不退回 default。

5. **Custom domain CNAME (optional)** — 仅当仓库变量 `CUSTOM_DOMAIN` 非空时执行：把域名（去掉所有空白字符）写入 `public/CNAME`。**Actions 发布时 GitHub 忽略这个文件**，域名仍要在 Settings → Pages 手动填。

6. **Export link secrets (only when set)** — 这一步把三个链接 Secret（`PUBLIC_LINKS`、`PUBLIC_LINKS_EXECUTIVE`、`PUBLIC_LINKS_COMPANY`）分别写入 `GITHUB_ENV`（不放进下一步的 `env:`）：
   - 某个 Secret 值为空或纯空白 → 跳过，日志 `$name 未设置，跳过`；
   - 有值 → 用 `openssl rand -hex 16` 生成随机分隔符，以 heredoc 形式写入 `GITHUB_ENV`，多行原样保留。

   工作流注释说明跳过空值的原因：空 Secret 不注入，让 `config.ts` 回退 JSON 档案里的链接。

7. **Build and upload Pages artifact** — `withastro/action@v6`，默认 **Node 24**，自动完成：检测 lockfile → setup-node → `npm install` → `npm run build` → 上传 `dist/` 作为 Pages artifact。没有 `configure-pages` 步骤（所以 4.2 必须手动开 Pages）。

   Secrets 通过这一步的 `env:` **直接注入构建进程**，不拼进 shell 命令、不追加进 `.env`。含引号、`$()`、反引号的值都会原样到达 Vite。传入的变量：

   | env 名 | 来源 |
   |---|---|
   | `SITE` | Secret `PUBLIC_SITE_URL` |
   | `BASE_PATH` | Secret `PUBLIC_BASE_PATH` |
   | `PUBLIC_SITE_URL` | 同上（给 `config.ts`） |
   | `PUBLIC_BASE_PATH` | 同上 |
   | `PUBLIC_PROFILE_NAME` … `PUBLIC_TWITTER_CARD` | 同名 Secret |
   | `PUBLIC_LINKS`、`PUBLIC_LINKS_EXECUTIVE`、`PUBLIC_LINKS_COMPANY` | 前一步注入 `GITHUB_ENV` 的同名 Secret（各自只在有值时注入） |

   未设置的 Secret 在 Actions 里是**空字符串**，`config.ts` 的 `pick()` 当作未配置并回退 JSON 档案。

### deploy 作业

```yaml
deploy:
  needs: build
  runs-on: ubuntu-latest
  permissions:
    contents: read
    pages: write       # 部署 Pages 必需
    id-token: write    # 证明部署来源
  environment:
    name: github-pages
    url: ${{ steps.deployment.outputs.page_url }}
  steps:
    - name: Deploy to GitHub Pages
      id: deployment
      uses: actions/deploy-pages@v5
```

成功后 `page_url` 就是站点地址，显示在 environment `github-pages` 上。

---

## 8. 自定义域名

以 `www.example.com` 为例。

### 8.1 GitHub 上绑定域名（必须，手动）

**Settings → Pages → Custom domain** 输入 `www.example.com` → **Save**。

这一步**不能省**：通过 Actions 发布时 GitHub 会忽略产物里的 `CNAME` 文件（官方文档原文大意：custom GitHub Actions workflow 下「no CNAME file is created, and any existing CNAME file is ignored and is not required」）。仓库变量 `CUSTOM_DOMAIN` 只是往产物写 CNAME 留档，**不**代替这一步。

### 8.2 配置 DNS 记录

在域名服务商处添加（值为 GitHub 官方文档公布的 Pages IP，**以官方文档为准**，如官方更新以官方为准）：

**apex 域名 `example.com`** —— A 记录（名称 `@`），4 条：

```text
185.199.108.153
185.199.109.153
185.199.110.153
185.199.111.153
```

官方同时提供 AAAA 记录（`2606:50c0:8000::153` 起 4 条），并**建议 A 和 AAAA 都加**，或改用 ALIAS/ANAME 指向 `<user>.github.io`。

**`www` 等子域名** —— CNAME 记录：

```text
www.example.com.   CNAME   <你的用户名>.github.io.
```

注意：CNAME 目标是 `<user>.github.io`（**不含**仓库名），不要指向 `*.pages.github.io`。

DNS 生效可能需要数分钟到 24 小时。可在终端验证：

```bash
dig www.example.com +nostats +nocomments +nocmd
# 或 Windows PowerShell
Resolve-DnsName www.example.com
```

### 8.3 Enforce HTTPS

域名添加并验证通过后，Pages 设置里会出现 **Enforce HTTPS** 开关，打开它。证书签发可能要等一会（官方文档：自定义域名配置后 HTTPS 可能需要一段时间；另见 troubleshooting 页「up to an hour」的说法）。看到「Certificate is not yet available」或「Domain is not verified」就等 DNS/验证完成再试。

### 8.4 站点变量同步修改

| 变量 | 值 |
|---|---|
| Secret `PUBLIC_SITE_URL` | `https://www.example.com`（或 `https://example.com`，与你实际访问地址一致） |
| Secret `PUBLIC_BASE_PATH` | `/` |
| Variable `CUSTOM_DOMAIN` | `www.example.com`（可选，仅 CNAME 留档） |

**改完域名后必须重新跑一次 workflow**（push 或 Run workflow），否则线上还是旧 `site` 的 canonical / og:url。

---

## 9. 本地预检（推送前自查）

在项目根目录执行。Windows 用户优先用 PowerShell（原因见下方「注意」）。

### 9.1 安装依赖与类型检查

```powershell
# PowerShell
npm install
npm run check      # astro check，类型检查
```

```bash
# bash / Git Bash
npm install
npm run check
```

`npm run check` 需要 `@astrojs/check` 和 `typescript`（已在 `package.json` 的 `devDependencies`）。如果你的副本还没有这个 script，等价命令是：

```powershell
npx astro check
```

### 9.2 构建 + 本地预览

```powershell
# PowerShell
npm run build
npx astro preview     # 默认 http://localhost:4321
```

打开预览地址确认页面正常，`Ctrl+C` 退出。

### 9.3 模拟项目页子路径（重点）

项目页最常见的事故是忘了 `PUBLIC_BASE_PATH`。推送前在本地模拟一次：

```powershell
# PowerShell —— 仓库叫 links 时
$env:PUBLIC_BASE_PATH='/links'
$env:PUBLIC_SITE_URL='https://testuser.github.io'
npm run build
```

然后检查 `dist/index.html`：

- `<link rel="canonical" href="https://testuser.github.io/links/">`
- `<link rel="stylesheet" href="/links/_astro/...">`
- 头像 `src="/links/images/avatar.png"`

> **注意（Git Bash / MSYS 路径改写）**：在 Git Bash 里写 `PUBLIC_BASE_PATH=/links npm run build`，MSYS 可能把 `/links` 改写成 Windows 路径（如 `C:/Program Files/Git/links`），导致 base 错误。**Windows 上测子路径请用上面的 PowerShell 写法**。Git Bash 里可以改用 `MSYS_NO_PATHCONV=1 PUBLIC_BASE_PATH=/links ...` 或把值写成 `PUBLIC_BASE_PATH='//links'` 再不行就换 PowerShell。

### 9.4 双档案本地构建

```powershell
# PowerShell
Copy-Item profiles\alice.env.example profiles\alice.env
Copy-Item profiles\bob.env.example profiles\bob.env
# 编辑这两个文件，填真实内容（不要提交）
npm run build:all          # -> dist-alice/  dist-bob/
npm run build:all alice    # 只构建一个
```

```bash
# bash / Git Bash
cp profiles/alice.env.example profiles/alice.env
cp profiles/bob.env.example profiles/bob.env
npm run build:all
```

构建日志会逐档案输出 `========== build profile: alice ==========` 和 `✓ profile alice -> dist-alice/`。找不到档案会报 `✗ 找不到档案 xxx：既没有 profiles/xxx.env 也没有 src/profiles/xxx.json` 并退出。

### 9.5 检查构建产物

用编辑器打开 `dist/index.html`（或 `dist-alice/index.html`），确认：

1. `<link rel="canonical" href="...">` 是你要的最终地址；
2. CSS / 字体路径带不带 base 与站点形态一致；
3. `og:image` 是完整绝对地址；
4. 页脚 Privacy 链接是 `/privacy/` 或 `/<repo>/privacy/`。

---

## 10. 故障排查

| 症状 | 原因 | 解决 |
|---|---|---|
| 构建报 `Invalid URL` | `PUBLIC_SITE_URL` 缺 `https://`，或写了纯域名 | 改成 `https://<host>`，不写路径 |
| Actions 报 `::error::非法的 PROFILE 名称，只能包含字母、数字、连字符和下划线` | dispatch 输入或仓库变量 `PROFILE` 含非法字符（空格、中文、`/` 等） | 改成 `alice`、`bob` 这类合法名 |
| Actions 报 `::error::找不到档案 xxx：既没有 profiles/xxx.env 也没有 src/profiles/xxx.json` | `PROFILE` 拼错，或档案没提交 | 核对 `src/profiles/` 下的文件名（不含 `.json`）；或把 `PROFILE` 变量删掉用 `default` |
| Secret 改了名 / 加错了仓库 | Secret 是仓库级的，加在 A 仓库不会影响 B | 在**目标仓库**的 Settings → Secrets and variables → Actions 里加，名字一字不差 |
| 改了 Secret 但站点没变 | **Secret 修改不会自动触发部署** | 推一个 commit 到 `main`，或 Actions → Run workflow 手动跑一次 |
| Pages 打开 404 | 首次部署 Pages 生效有延迟；或 Source 没选 GitHub Actions；或访问的路径不对 | 等 1–2 分钟刷新；确认 Source = GitHub Actions；项目页要访问 `/<repo>/` |
| 样式 404 / 字体不加载 / 图标裂图 / 页脚链接跳错 | 项目页 `PUBLIC_BASE_PATH` 没设，或与仓库名不一致（大小写也算） | Secret `PUBLIC_BASE_PATH` 设为 `/<仓库名>`，重新部署。HTML 里 CSS 应为 `/<repo>/_astro/...` |
| `PUBLIC_LINKS_EXECUTIVE` / `PUBLIC_LINKS_COMPANY` 写了 JSON 但站点没变化 | ① Secret 名写错或只设了旧的 `PUBLIC_LINKS`（新变量没设时仍按旧版/JSON 渲染）；② 值以 `[` 开头但不是合法 JSON，`config.ts` 警告后转管道格式解析失败被跳过；③ 改了 Secret 没重新部署 | 核对 Secret 名（两个新变量名见 6.2）；用 `jq` 或浏览器控制台验证 JSON；重新 Run workflow；看构建日志有没有 `跳过格式错误的链接记录` |
| 构建日志出现 `[littlelink] 跳过格式错误的链接记录` | 该行不是恰好 4 段：`\|` 没写成 `%7C`、`#` 被当注释截断、字面 `\n` 拆断了记录、行尾 `\` | 按 [6.11](#611-写错了会怎样对照排查) 对照表修那条记录 |
| 主题 / 头像形状不对 | `PUBLIC_PROFILE_THEME` / `PUBLIC_PROFILE_AVATAR_SHAPE` 拼错 | 只接受 `theme-auto`/`theme-light`/`theme-dark` 和 `avatar--rounded`/`avatar--soft`/`avatar--none`，非法值静默回退默认 |
| 自定义域名显示未验证 / 证书待签发 | DNS 没生效，或域名还没在 Settings → Pages 保存 | 等 DNS（最长 24 小时）；`dig`/`Resolve-DnsName` 确认解析到 GitHub IP；Pages 设置里重新 Save；之后再开 Enforce HTTPS |
| 首次部署成功但浏览器 404 | Pages 生效延迟 | 等几分钟；确认访问的是 Settings → Pages 显示的地址 |
| 报错类似「GITHUB_TOKEN 无权创建 Pages 站点」 / workflow 卡在 deploy | Pages Source 没手动选 GitHub Actions | 回到 [4.2](#42-开启-github-pages只需一次) 手动开启。`GITHUB_TOKEN` 无权自动开启 Pages |
| 私有仓库部署失败 / 没有 Pages 选项 | 私有仓库 Pages 需要付费计划 | 公开仓库，或升级 GitHub Pro / Team / Enterprise（以官方政策为准） |
| 改回「Deploy from a branch」后样式全 404 | Jekyll 忽略 `_astro/` 目录 | 保留 `public/.nojekyll`；建议始终用 GitHub Actions 作为 Source |
| canonical 出现 `<repo>/<repo>/` | `PUBLIC_SITE_URL` 里多写了路径 | `PUBLIC_SITE_URL` 只写 `https://<user>.github.io`，路径放 `PUBLIC_BASE_PATH` |
| 本地 Git Bash 设 `PUBLIC_BASE_PATH=/links` 后构建出的 base 是 `C:/...` | MSYS 路径转换 | 用 PowerShell 设环境变量（见 [9.3](#93-模拟项目页子路径重点)） |

---

## 11. 安全与隐私提醒

- `.env`、`.env.*`（除 `.env.example`）、`profiles/*.env`（除 `*.env.example`）都在 `.gitignore` 里，**不会被推上 GitHub**。
- `PUBLIC_*` 变量会**注入到公开的静态 HTML** 里，任何人查看源代码都能看到。它们**不是机密**，只是「不想写进代码仓库的配置」。**千万不要**用它们放密码、token、API key 或其他私密信息。
- GitHub Secrets 的作用只是**不显示在仓库文件和 Actions 日志里**，构建后同样会出现在公开 HTML 中（只要是 `PUBLIC_*`）。
- 不要把真实社交链接提交到 `src/profiles/*.json`（这个目录是进仓库的）；真实链接走 Secrets 或本地 `profiles/*.env`。
- `profiles/alice.env`、`profiles/bob.env` 是本地私有文件，别提交；示例 `*.env.example` 里的占位链接可以提交。
- `src/profiles/alice.json` / `bob.json` 是演示用的假数据（`alice.example.com` 等），照抄前先改成自己的，或干脆不提交、只用 Secrets。

---

## 12. 参考链接

| 内容 | 链接 |
|---|---|
| Astro 官方 GitHub Pages 部署指南 | <https://docs.astro.build/en/guides/deploy/github/> |
| withastro/action（构建动作） | <https://github.com/withastro/action> |
| actions/deploy-pages（发布动作） | <https://github.com/actions/deploy-pages> |
| GitHub Pages 自定义域名文档 | <https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site> |
| GitHub Pages 自定义域名故障排查 | <https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages> |
| GitHub Actions secrets 文档 | <https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions> |
| 配置 Pages 发布源（选 GitHub Actions） | <https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site> |
| 关于 GitHub Pages（计划限制等） | <https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages> |
| actions/configure-pages（enablement 与 GITHUB_TOKEN） | <https://github.com/actions/configure-pages> |
| LittleLink 原版 | <https://github.com/sethcottle/littlelink> |

> GitHub 平台行为（私有仓库是否支持 Pages、DNS 记录值、证书签发时长等）可能调整，遇到与本文不符时**以 GitHub 官方文档为准**。
