# LittleLink Astro 版

LittleLink（[sethcottle/littlelink](https://github.com/sethcottle/littlelink) v3.11.0，MIT）迁移到 Astro。
按钮样式、图标、字体、主题系统**原样保留**，个人信息和链接改从 `.env` 读取，支持一份代码构建两个不同的主页。

## 快速开始

```bash
npm install
cp .env.example .env
# 编辑 .env 填你的名字和链接
npm run dev
```

需要 Node.js 22.23.4 或更新版本。`PUBLIC_SITE_URL` 要写带 `https://` 的完整地址（如 `https://yourname.github.io`）；只写域名、不带协议头时构建会直接报 `Invalid URL` 并中止。

提交或部署前可运行 `npm run check`（即 `astro check`）做 TypeScript 与 Astro 组件的类型检查。

## 配置

面向页面的变量都要加 `PUBLIC_` 前缀（Astro/Vite 规则，构建时注入 HTML）；只有选档案的 `PROFILE` 例外，不需要前缀。

| 变量 | 说明 | 默认 |
|---|---|---|
| `PUBLIC_SITE_URL` | 站点最终 URL，用于 canonical / og:url | `https://example.github.io` |
| `PUBLIC_BASE_PATH` | 项目页子路径，如 `/links`；用户主页留 `/` | `/` |
| `PUBLIC_PROFILE_NAME` | H1 显示名 | `LittleLink` |
| `PUBLIC_PROFILE_BIO` | 名字下面的一句简介 | `An open source DIY Linktree alternative.` |
| `PUBLIC_PROFILE_TITLE` | 浏览器标签页标题 | 同 `PUBLIC_PROFILE_NAME` |
| `PUBLIC_PROFILE_DESCRIPTION` | meta description | `Replace this with your own, this appears in search results and when sharing.` |
| `PUBLIC_PROFILE_LANG` | `<html lang>` | `en` |
| `PUBLIC_PROFILE_THEME` | `theme-auto` / `theme-light` / `theme-dark` | `theme-auto` |
| `PUBLIC_PROFILE_AVATAR_SHAPE` | `avatar--rounded` / `avatar--soft` / `avatar--none` | `avatar--rounded` |
| `PUBLIC_PROFILE_AVATAR` | 头像图片链接（站内路径或 `https://` 外链） | `/images/avatar.png` |
| `PUBLIC_PROFILE_AVATAR_2X` | 2x 头像图片链接（用于 `srcset` 2x；自定义外链且未填时不输出 srcset） | `/images/avatar@2x.png`（仅默认头像） |
| `PUBLIC_PROFILE_NOINDEX` | 设为 `true` 时首页加 `<meta name="robots" content="noindex">`（搜索引擎不收录；隐私页始终 noindex） | `false` |
| `PUBLIC_PROFILE_FOOTER` | 页脚 HTML（每个 `<a>` 都会自动带 `rel="nofollow"`，已有 `noopener` 等会并入） | LittleLink 署名 |
| `PUBLIC_OG_TITLE` | og:title | 同 `PUBLIC_PROFILE_NAME` |
| `PUBLIC_OG_DESCRIPTION` | og:description | 同 `PUBLIC_PROFILE_DESCRIPTION` |
| `PUBLIC_OG_IMAGE` | og:image | `/images/avatar@2x.png` |
| `PUBLIC_OG_TYPE` | og:type | `website` |
| `PUBLIC_TWITTER_CARD` | twitter:card | `summary` |
| `PUBLIC_SECTION_TITLE_EXECUTIVE` | 第一组链接的小标题（首页分隔线上方） | `Talk to Iris` |
| `PUBLIC_SECTION_TITLE_COMPANY` | 第二组链接的小标题（分隔线下方） | `Xingji Ice` |
| `PUBLIC_LINKS_EXECUTIVE` | 第一部分「Executive Portfolio」的链接（个人联系：WhatsApp / Facebook / LinkedIn / Email），见下 | JSON 档案的 `linksExecutive` |
| `PUBLIC_LINKS_COMPANY` | 第二部分「Company Portfolio」的链接（公司网站 / Instagram / Facebook / LinkedIn 公司主页），见下 | JSON 档案的 `linksCompany` |
| `PUBLIC_LINKS` | 旧版单列链接列表（两组都没设置时才使用，保持兼容），见下 | JSON 档案的 `links` |
| `PROFILE`（别名 `LITTLELINK_PROFILE`） | 选 `src/profiles/<名字>.json` 档案；只在构建时读取，不需要 `PUBLIC_` 前缀 | `default` |

留空等同于未设置：先回退到 JSON 档案里的同名字段，再回退到表中的默认值。

头像可用 `PUBLIC_PROFILE_AVATAR`（可填 `https://` 外链）设置，或用 `PUBLIC_PROFILE_AVATAR_2X` 提供 2x 图；不设则使用站内 `public/images/avatar.png` 和 `avatar@2x.png`（替换这两个文件即可换头像），形状由 `PUBLIC_PROFILE_AVATAR_SHAPE` 决定。

### 链接格式

页面按钮分两部分显示：上面是 **Executive Portfolio**（个人联系），中间一条分隔线，下面是 **Company Portfolio**（公司主页）。

| 变量（env）/ 字段（JSON） | 显示位置 | 建议内容 |
|---|---|---|
| `PUBLIC_LINKS_EXECUTIVE` / `linksExecutive` | 分隔线上面（小标题 Executive Portfolio） | WhatsApp、Facebook（个人主页）、LinkedIn（个人主页）、Email（`mailto:`） |
| `PUBLIC_LINKS_COMPANY` / `linksCompany` | 分隔线下面（小标题 Company Portfolio） | 公司网站、Instagram、Facebook（公司主页）、LinkedIn（公司主页） |

- 两组里只要有一组有内容，就按两段式渲染；只填了一组时只显示那一组（没有分隔线）。
- 两组都没设置时，才回退到旧版单列的 `PUBLIC_LINKS` / `links`（不显示小标题和分隔线，保持兼容）。
- 两段式变量（env）优先于 JSON；环境变量里只设置了旧版 `PUBLIC_LINKS` 时按旧版单列处理（不被 JSON 的两段式覆盖）。
- 每组变量的写法完全相同（管道格式或 JSON 格式，二选一，每个变量只能写一次）；示例见 `.env.example` 和 `profiles/*.env.example`，里面已经按两部分放好了占位，把「请填写…」换成你的链接即可。

**管道格式**（推荐）：每条记录写成 `按钮class|图标文件|显示文字|链接` 四段，用 `|` 分隔。多条记录有两种写法，都写进同一个变量（例如 `PUBLIC_LINKS_EXECUTIVE`）：

全部写在一行，记录之间用字面 `\n`（反斜杠加字母 n 两个字符）：

```
PUBLIC_LINKS_EXECUTIVE=button-whatsapp|whatsapp.svg|WhatsApp|https://wa.me/<你的号码>\nbutton-faceb|facebook.svg|Facebook|https://www.facebook.com/<你的个人主页>\nbutton-linked|linkedin.svg|LinkedIn|https://www.linkedin.com/in/<你的个人主页>\nbutton-default|generic-email.svg|Email Me|mailto:<你的邮箱>
```

或者用双引号包起来，一条记录占一行：

```
PUBLIC_LINKS_COMPANY="button-default|generic-website.svg|Company Website|https://<公司网站>
button-instagram|instagram.svg|Instagram|https://www.instagram.com/<公司账号>
button-faceb|facebook.svg|Facebook|https://www.facebook.com/<公司主页>
button-linked|linkedin.svg|LinkedIn|https://www.linkedin.com/company/<公司主页>"
```

注意：

- 行尾的 `\` 不是续行符。写成 `\` 加换行只会得到一条链接，链接末尾还多出一个 `\`。
- 每个变量只能出现一次；写两行只有最后一行生效。
- 每条记录必须恰好四段。多一段或少一段，这条记录会被跳过并在构建日志里输出 `[littlelink] 跳过格式错误的链接记录` 警告。
- 链接本身含有 `|` 时，把 URL 里的 `|` 写成 `%7C`（如 `https://en.wikipedia.org/wiki/A%7CB`）。
- 显示文字和链接里不要出现字面 `\n`（这两个字符会被当成记录分隔符，把记录拆断）。Windows 路径这类含 `\` 加 `n` 的值请改用 JSON 格式。
- `.env` 里没加引号的值遇到 `#` 会被当成注释开头截掉（`C# dev` 只剩 `C`，这条记录会因字段不足被跳过）。显示文字或链接含 `#` 时，管道格式把整个值用双引号包起来，JSON 格式用单引号包起来。

**JSON 格式**（每个变量 / 字段都适用）：

```
PUBLIC_LINKS_EXECUTIVE=[{"button":"button-whatsapp","icon":"whatsapp.svg","label":"WhatsApp","href":"https://wa.me/<你的号码>"}]
```

- `button`：`src/styles/brands.css` 里定义的 93 个 `.button-*` 类名之一（不带点），其中 92 个是品牌样式，另有 1 个通用兜底的 `button-default`
- `icon`：`public/images/icons/` 下的文件名，123 个 SVG
- `mailto:` / 站内链接可把 `target` 留默认 `_blank`，或在 JSON 里加 `"target":"_self"`

### 另一种配置：JSON 档案

不想用 env 也可以在 `src/profiles/<名字>.json` 写配置（`alice.json` / `bob.json` 是示例），然后：

```bash
# bash / Git Bash
PROFILE=alice npx astro build --outDir dist-alice
```

```powershell
# PowerShell
$env:PROFILE='alice'; npx astro build --outDir dist-alice
```

优先级：环境变量 > `src/profiles/<PROFILE>.json` > `src/profiles/default.json`。选定的 JSON 档案里没有写的字段用代码内置默认值补齐（不会与 `default.json` 逐字段合并）；`PROFILE` 也可以在 `.env` 里写。

## 做两个主页

**方案 A（推荐）：两个 GitHub 仓库**

| | 主页 1（用户站） | 主页 2（项目站） |
|---|---|---|
| 仓库名 | `<user>.github.io` | 任意，如 `links` |
| 地址 | `https://<user>.github.io` | `https://<user>.github.io/<repo>` |
| `PUBLIC_BASE_PATH` | `/` | `/<repo>`（必须等于仓库名） |

两个仓库都推这份代码即可。`.env` 被 gitignore，**不会**跟着代码上 GitHub，所以第二站的路径不能靠本地 `.env`。

**主页 1**：不加任何 Secret，直接用 `src/profiles/default.json`（或仓库变量 `PROFILE` 指定别的档案）。

**主页 2**：在该仓库 **Settings → Secrets and variables → Actions** 加两个 Secret：

| Secret | 值 |
|---|---|
| `PUBLIC_SITE_URL` | `https://<user>.github.io` |
| `PUBLIC_BASE_PATH` | `/<repo>`（必须等于仓库名） |

也可以不改 Secret，改用 JSON 档案：`site` 可以直接写在 `src/profiles/default.json`（或另建一个 JSON 档案，再用仓库变量 `PROFILE` 选中它）。但 JSON 里的 `basePath` 只给站内图片、图标、og:image 和页脚里 `/privacy/` 之类的站内链接加前缀，`/_astro/` 下的 CSS 和字体路径以及 canonical 仍由环境变量 `PUBLIC_BASE_PATH` 决定，所以项目页仍然要设置 Secret `PUBLIC_BASE_PATH`。个人链接同样走 Secrets（见下一节），不要提交真实链接。

每个 GitHub 账号只能有一个 `<user>.github.io` 用户站，第二个站必须走项目页（带 base 路径）。

**方案 B：本机一次出两个包**

```bash
# profiles/alice.env 和 profiles/bob.env
cp profiles/alice.env.example profiles/alice.env
cp profiles/bob.env.example profiles/bob.env
npm run build:all          # -> dist-alice/ dist-bob/
npm run build:all alice    # 只构建一个
```

优先级：命令行 / 外部环境变量 > `profiles/<name>.env` > `src/profiles/<name>.json`。

## 部署到 GitHub Pages

> 详细版（每个步骤、Secret 的含义与示例、自定义域名、故障排查、安全提醒）见 [docs/DEPLOY.md](docs/DEPLOY.md)。

1. 推送到 GitHub 仓库
2. 仓库 **Settings → Pages → Source** 选 **GitHub Actions**（只需一次；GITHUB_TOKEN 无权自动开启 Pages）
3. 推 main 或手动 Run workflow
4. 个人链接不想进仓库的话，在 **Secrets and variables → Actions** 加同名 Secret，构建时通过环境变量注入，不写进 `.env`、不经过 shell：

   - `PUBLIC_SITE_URL`、`PUBLIC_BASE_PATH`
   - `PUBLIC_PROFILE_NAME`、`PUBLIC_PROFILE_BIO`、`PUBLIC_PROFILE_TITLE`、`PUBLIC_PROFILE_DESCRIPTION`
   - `PUBLIC_PROFILE_LANG`、`PUBLIC_PROFILE_THEME`、`PUBLIC_PROFILE_AVATAR_SHAPE`、`PUBLIC_PROFILE_NOINDEX`、`PUBLIC_PROFILE_FOOTER`
   - `PUBLIC_OG_TITLE`、`PUBLIC_OG_DESCRIPTION`、`PUBLIC_OG_IMAGE`、`PUBLIC_OG_TYPE`、`PUBLIC_TWITTER_CARD`
   - `PUBLIC_LINKS_EXECUTIVE`（第一部分：Executive Portfolio——WhatsApp / Facebook / LinkedIn / Email）
   - `PUBLIC_LINKS_COMPANY`（第二部分：Company Portfolio——公司网站 / Instagram / Facebook / LinkedIn 公司主页）
   - `PUBLIC_LINKS`（旧版单列列表，仅在前两个都没设置时使用）

   未设置的 Secret 视为空，自动回退到 JSON 档案。

5. **选档案**：仓库 **Settings → Secrets and variables → Actions → Variables** 设 `PROFILE`（如 `alice`），或手动 Run workflow 时填 `profile` 输入。都不填就是 `default`。填错名字构建会直接失败，不会悄悄退回 default。
6. **自定义域名**：到仓库 **Settings → Pages → Custom domain** 填写域名（如 `www.example.com`），只需一次。再按域名服务商的要求添加 DNS 记录。通过 Actions 发布时 GitHub 会忽略产物里的 `CNAME` 文件，所以这一步不能省。同时把 Secret `PUBLIC_SITE_URL` 设成 `https://<你的域名>`，`PUBLIC_BASE_PATH` 设为 `/`。

> `.env` 和 `profiles/*.env` 都被 gitignore，**它们不会出现在 GitHub 上**。线上配置只看 Secrets、仓库变量 `PROFILE` 和仓库里的 `src/profiles/*.json`。

本地验证构建产物：

```bash
npx astro preview
```

## 和原版的关系

- `src/styles/reset.css` / `style.css` / `brands.css`：原版三份 CSS 未改（仅字体路径交给 Vite 解析）
- `public/images/`：123 个 SVG 图标 + 占位头像，原样复制
- `src/fonts/`：Open Sans 400/600/700/800
- 页面结构、按钮 HTML、主题 class、无障碍属性与原版 `index.html` 对应
- MIT 许可见 `LICENSE.md`（保留 Seth Cottle 版权声明即可自由修改/部署）
- 品牌图标是各家商标，自用没问题，商用分发自行留意

## 目录

```
src/
  lib/config.ts          # env / json 配置加载
  layouts/BaseLayout.astro
  components/LinkButton.astro
  pages/index.astro
  pages/privacy.astro
  profiles/              # JSON 档案
  styles/                # 原版 CSS
public/
  images/                # 头像 + 图标
profiles/                # .env 档案（gitignore，不提交真实链接）
```
