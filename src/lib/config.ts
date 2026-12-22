/**
 * LittleLink profile loader
 * 个人信息与链接从 env 读取；也支持 profiles/<name>.json 作为补充/覆盖。
 *
 * 优先级：env (PUBLIC_*) > profiles/<PROFILE>.json > profiles/default.json
 */

export interface LinkItem {
  button: string;   // brands.css 类名，如 button-github
  icon: string;     // public/images/icons/ 下的文件名
  label: string;
  href: string;
  target?: string;  // 默认 _blank
  rel?: string;     // 默认 noopener
  /** 'wechat' = 点击弹出二维码浮层（href 写 wechat:qr 或 #wechat）；未设置则是普通链接 */
  action?: 'wechat';
}

/** WeChat 弹层配置：二维码图片走图床外链，不进仓库（见 docs/QRCODE.md） */
export interface WeChatConfig {
  /** 二维码图片地址；未配置时为空字符串（此时所有 action:'wechat' 的按钮会被过滤掉） */
  qrUrl: string;
  /** 可选：显示在二维码下方的微信号（可点击复制）；未配置时为空字符串 */
  id: string;
}

export interface LinkSection {
  title: string;    // 空字符串 = 旧版单列布局（不显示小标题）
  links: LinkItem[];
}

/** 两段式链接的小标题默认值（首页按 Talk to Iris → 分隔线 → Xingji Ice 渲染）；
 *  首字母大写（sentence case），CSS 不再做强转 uppercase。
 *  每个档案可用 PUBLIC_SECTION_TITLE_EXECUTIVE / PUBLIC_SECTION_TITLE_COMPANY 覆盖
 *  （JSON 字段 sectionTitleExecutive / sectionTitleCompany），未设置时用这里的默认值 */
export const SECTION_TITLES = {
  executive: 'Talk to Iris',
  company: 'Xingji Ice',
} as const;

export interface SiteConfig {
  site: string;
  basePath: string;
  name: string;
  bio: string;
  title: string;
  description: string;
  lang: string;
  theme: 'theme-auto' | 'theme-light' | 'theme-dark';
  avatarShape: 'avatar--rounded' | 'avatar--soft' | 'avatar--none';
  /** 头像图片地址（已按 basePath 解析；可为 https:// 外链或站内路径） */
  avatar: string;
  /** 2x 头像图片地址；自定义头像未提供 2x 时为空字符串（不输出 srcset） */
  avatar2x: string;
  footer: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogType: string;
  twitterCard: string;
  noindex: boolean;
  links: LinkItem[];
  linkSections: LinkSection[];
  /** WeChat 二维码弹层配置（二维码图片地址 + 可选微信号） */
  wechat: WeChatConfig;
}

export const DEFAULT_FOOTER =
  '<a href="/privacy/" rel="nofollow">Privacy Policy</a> | Build your own by forking <a href="https://littlelink.io" target="_blank" rel="noopener nofollow">LittleLink</a>';

/** PUBLIC_PROFILE_DESCRIPTION 未设置时的 meta 兜底文案；
 *  首页渲染描述句时用它判断「用户没配置」，避免把占位句显示到页面上 */
export const DEFAULT_DESCRIPTION =
  'Replace this with your own, this appears in search results and when sharing.';

const env = import.meta.env;

/**
 * 识别 WeChat 弹层按钮：href 为 `wechat:qr`（不区分大小写）或 `#wechat`。
 * 返回 'wechat' 或 undefined，供管道格式和 JSON 两条解析路径共用。
 */
function detectWechatAction(href: string): 'wechat' | undefined {
  const h = href.trim();
  return /^wechat:/i.test(h) || h === '#wechat' ? 'wechat' : undefined;
}

function pick<T>(envVal: unknown, jsonVal: T | undefined, fallback: T): T {
  if (envVal !== undefined && envVal !== null && envVal !== '') return envVal as T;
  if (jsonVal !== undefined && jsonVal !== null && jsonVal !== '') return jsonVal;
  return fallback;
}

/**
 * 解析 PUBLIC_LINKS
 * 支持两种写法：
 * 1. JSON 数组
 *    PUBLIC_LINKS=[{"button":"button-github","icon":"github.svg","label":"GitHub","href":"https://..."}]
 * 2. 管道格式，记录之间用换行或字面 \n 分隔
 *    PUBLIC_LINKS=button-github|github.svg|GitHub|https://...
 */
export function parseLinks(raw: unknown): LinkItem[] {
  if (raw === undefined || raw === null || raw === '') return [];

  // 已经是数组/对象（来自 JSON profile）
  if (Array.isArray(raw)) {
    return raw.map((item) => normalizeLink(item));
  }
  if (typeof raw === 'object') {
    return [normalizeLink(raw as Record<string, unknown>)];
  }

  const text = String(raw).trim();

  // JSON 格式
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return arr.map((item) => normalizeLink(item));
    } catch {
      console.warn('[littlelink] PUBLIC_LINKS 不是合法 JSON，尝试管道格式');
    }
  }

  // 管道格式：
  // - 真实换行（含 CRLF）一定是记录分隔符，先按它拆行；
  // - 字面 \n 通常是记录分隔符，但 Windows 路径（如 C:\new\notes）里也会出现这两个字符。
  //   见 splitLiteralNewline：只有拼回后像盘符路径（X:\...）时才把字面 \n 当作路径的一部分，
  //   否则仍按记录分隔符处理；拼不回 4 字段的残段交给下面的字段数校验报警并跳过。
  const records = text
    .split(/\r?\n/)
    .flatMap((line) => splitLiteralNewline(line))
    .map((line) => line.trim())
    .filter(Boolean);

  const links: LinkItem[] = [];
  for (const line of records) {
    const fields = line.split('|').map((s) => s.trim());
    if (fields.length !== 4) {
      const message =
        `[littlelink] 跳过格式错误的链接记录：需要恰好 4 个字段（button|icon|label|href），实际 ${fields.length} 个。` +
        `记录：${JSON.stringify(line)}。` +
        '提示：URL 中的 | 请写成 %7C；值里的字面 \\n 会被当作记录分隔符，含 Windows 路径的值请改用 JSON 数组或 profile JSON。';
      // 首页和隐私页各自调用一次 loadConfig，同一条记录只警告一次，避免构建日志重复
      if (!warnedRecords.has(message)) {
        warnedRecords.add(message);
        console.warn(message);
      }
      continue;
    }
    const [button, icon, label, href] = fields;
    const resolvedHref = href || '#';
    links.push({
      button: button || 'button-default',
      icon: icon || '',
      label: label || '',
      href: resolvedHref,
      action: detectWechatAction(resolvedHref),
    });
  }
  return links;
}

const warnedRecords = new Set<string>();

/** `record` 按 | 拆出的字段数（用于判断字面 \n 是分隔符还是路径的一部分） */
function countFields(record: string): number {
  return record.split('|').length;
}

/**
 * 把一行（真实换行之间的一段）按字面 \n 拆成记录，并尽量还原被 Windows 路径切断的记录。
 *
 * 字面 \n 本身无法与路径里的 `\n`（如 C:\new）区分，这里用一条保守规则：
 * - 只有当前记录（按 | 拆后的最后一段）拼上下一段后，形如 `X:\...`（盘符 + 冒号 + 反斜杠）
 *   时，才认为这段字面 \n 是路径的一部分，把它拼回去；
 * - 拼回路径片段后，若下一段含 | 且拼回后正好 4 个字段，则继续拼回（记录尾部被 \n 切开的部分）；
 * - 其余情况一律仍把字面 \n 当作记录分隔符。
 * 这样正常的 4 字段记录、被路径切开成 `...|C:` + `ew` + `otes|...` 的记录都能还原；
 * 拼不回 4 字段的残段原样输出，由调用方按“字段数不是 4”报警并跳过。
 */
function splitLiteralNewline(line: string): string[] {
  const tokens = line.split(/\\n/).map((t) => t.trim()).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    let record = tokens[i];
    let recordFields = countFields(record);
    let absorbedPathFragment = false;
    i++;
    while (i < tokens.length) {
      const next = tokens[i];
      const nextFields = countFields(next);
      if (nextFields === 1 && recordFields <= 4) {
        const candidate = `${record}\\n${next}`;
        const tail = candidate.slice(candidate.lastIndexOf('|') + 1);
        if (!/^[A-Za-z]:\\/.test(tail)) break;
        record = candidate;
        absorbedPathFragment = true;
        i++;
        continue;
      }
      const mergedFields = recordFields + nextFields - 1;
      if (absorbedPathFragment && recordFields < 4 && mergedFields <= 4) {
        record = `${record}\\n${next}`;
        recordFields = mergedFields;
        i++;
        continue;
      }
      break;
    }
    out.push(record);
  }
  return out;
}

function normalizeLink(item: Record<string, unknown>): LinkItem {
  const href = String(item.href ?? item.url ?? '#');
  return {
    button: String(item.button ?? item.buttonClass ?? 'button-default'),
    icon: String(item.icon ?? ''),
    label: String(item.label ?? item.title ?? ''),
    href,
    target: item.target as string | undefined,
    rel: item.rel as string | undefined,
    action: detectWechatAction(href),
  };
}

function joinPath(base: string, path: string): string {
  const b = base.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${b}${p}`;
}

export function loadConfig(): SiteConfig {
  const profileName = env.PROFILE || env.LITTLELINK_PROFILE || 'default';

  // 同步读取 profiles/*.json（Astro 构建时可用 import.meta.glob 的 eager 模式）
  // 这里用 Vite 的 import.meta.glob 只取 JSON 默认导出
  let json: Record<string, unknown> = {};
  try {
    const modules = import.meta.glob('/src/profiles/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
    const exact = modules[`/src/profiles/${profileName}.json`];
    const fallback = modules['/src/profiles/default.json'];
    json = exact ?? fallback ?? {};
  } catch {
    json = {};
  }

  const site = pick(env.PUBLIC_SITE_URL, json.site as string, 'https://example.github.io');
  const basePath = pick(env.PUBLIC_BASE_PATH, json.basePath as string, '/').replace(/\/+$/, '') || '/';
  const name = pick(env.PUBLIC_PROFILE_NAME, json.name as string, 'LittleLink');
  const bio = pick(env.PUBLIC_PROFILE_BIO, json.bio as string, 'An open source DIY Linktree alternative.');
  const title = pick(env.PUBLIC_PROFILE_TITLE, json.title as string, name);
  const description = pick(
    env.PUBLIC_PROFILE_DESCRIPTION,
    json.description as string,
    DEFAULT_DESCRIPTION,
  );
  const lang = pick(env.PUBLIC_PROFILE_LANG, json.lang as string, 'en');
  const themeRaw = pick(env.PUBLIC_PROFILE_THEME, json.theme as string, 'theme-auto');
  const theme = (['theme-auto', 'theme-light', 'theme-dark'].includes(String(themeRaw))
    ? themeRaw
    : 'theme-auto') as SiteConfig['theme'];
  const avatarShapeRaw = pick(env.PUBLIC_PROFILE_AVATAR_SHAPE, json.avatarShape as string, 'avatar--rounded');
  const avatarShape = (['avatar--rounded', 'avatar--soft', 'avatar--none'].includes(String(avatarShapeRaw))
    ? avatarShapeRaw
    : 'avatar--rounded') as SiteConfig['avatarShape'];
  // 头像图片链接：PUBLIC_PROFILE_AVATAR / JSON avatar，支持 https:// 外链或站内路径；
  // 默认站内 /images/avatar.png（替换 public/images 下同名文件即可换头像）。
  // PUBLIC_PROFILE_AVATAR_2X / JSON avatar2x 可选：显式提供时用于 srcset 2x；
  // 未提供时仅当头像是默认站内图片才回退 /images/avatar@2x.png，自定义外链不输出 srcset。
  const avatarRaw = pick(env.PUBLIC_PROFILE_AVATAR, json.avatar as string, '/images/avatar.png');
  const avatar2xRaw = pick(env.PUBLIC_PROFILE_AVATAR_2X, json.avatar2x as string, '');
  const toAssetUrl = (p: string): string => (/^https?:\/\//.test(p) ? p : withBase(basePath, p));
  const avatar = toAssetUrl(avatarRaw);
  const avatar2x = avatar2xRaw
    ? toAssetUrl(avatar2xRaw)
    : avatarRaw === '/images/avatar.png'
      ? toAssetUrl('/images/avatar@2x.png')
      : '';
  const footer = resolveFooter(
    pick(
      env.PUBLIC_PROFILE_FOOTER,
      json.footer as string,
      DEFAULT_FOOTER,
    ),
    basePath,
  );

  const ogTitle = pick(env.PUBLIC_OG_TITLE, json.ogTitle as string, name);
  const ogDescription = pick(env.PUBLIC_OG_DESCRIPTION, json.ogDescription as string, description);
  const ogImageRaw = pick(env.PUBLIC_OG_IMAGE, json.ogImage as string, '/images/avatar@2x.png');
  const ogImage = ogImageRaw.startsWith('http')
    ? ogImageRaw
    : new URL(joinPath(basePath, ogImageRaw), site).toString();
  const ogType = pick(env.PUBLIC_OG_TYPE, json.ogType as string, 'website');
  const twitterCard = pick(env.PUBLIC_TWITTER_CARD, json.twitterCard as string, 'summary');

  // 首页是否加 <meta name="robots" content="noindex">：README / DEPLOY 说明见「noindex」
  // 只认 true / 1 / yes / on（不区分大小写）；其他值、未设置、留空都视为 false。
  const noindexRaw = pick<unknown>(env.PUBLIC_PROFILE_NOINDEX, json.noindex, false);
  const noindex = noindexRaw === true || /^(1|true|yes|on)$/i.test(String(noindexRaw).trim());

  // 分组小标题（每档案可覆盖）：env > JSON > 默认（Talk to Iris / Xingji Ice）。
  // 例：Jerry.env 写 PUBLIC_SECTION_TITLE_EXECUTIVE=Talk to Jerry；Irus.env 不写时保持 Talk to Iris。
  const sectionTitleExecutive = pick(
    env.PUBLIC_SECTION_TITLE_EXECUTIVE,
    json.sectionTitleExecutive as string,
    SECTION_TITLES.executive,
  );
  const sectionTitleCompany = pick(
    env.PUBLIC_SECTION_TITLE_COMPANY,
    json.sectionTitleCompany as string,
    SECTION_TITLES.company,
  );

  // WeChat 二维码弹层：PUBLIC_WECHAT_QR / JSON wechatQr 存图床外链（二维码不进仓库），
  // PUBLIC_WECHAT_ID / JSON wechatId 可选（显示在二维码下方，可复制）。
  // qrUrl 为空时，所有 action:'wechat' 的按钮会在下面被过滤掉，避免出现点了没反应的死按钮。
  const wechatQrRaw = pick(env.PUBLIC_WECHAT_QR, json.wechatQr as string, '');
  const wechatQrTrimmed = String(wechatQrRaw).trim();
  const wechat: WeChatConfig = {
    qrUrl: wechatQrTrimmed
      ? /^https?:\/\//.test(wechatQrTrimmed)
        ? wechatQrTrimmed
        : withBase(basePath, wechatQrTrimmed)
      : '',
    id: String(pick(env.PUBLIC_WECHAT_ID, json.wechatId as string, '')).trim(),
  };

  // 链接：
  // - 两段式（新）：PUBLIC_LINKS_EXECUTIVE / PUBLIC_LINKS_COMPANY（或 JSON 的 linksExecutive / linksCompany）
  //   渲染成「Executive Portfolio → 分隔线 → Company Portfolio」；
  // - 旧版单列：PUBLIC_LINKS / JSON links，保持兼容。
  // 优先级（和其余字段一致：env 整体优先于 JSON 档案）：
  //   1) 环境变量里设置了任一组的 var（EXECUTIVE/COMPANY）→ 用两段式（同名字段 env 优先，缺的组回退 JSON）；
  //   2) 环境变量里只设置了旧版 PUBLIC_LINKS → 旧版单列（不再被 JSON 里的两段式覆盖）；
  //   3) 环境变量里三个都没设置 → 用 JSON 的两段式；JSON 也没有才回退 JSON 的 links。
  const hasValue = (v: unknown): boolean => {
    if (typeof v === 'string') return v.trim() !== '';
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== null;
  };
  const envHasSections = hasValue(env.PUBLIC_LINKS_EXECUTIVE) || hasValue(env.PUBLIC_LINKS_COMPANY);
  const envHasLegacy = hasValue(env.PUBLIC_LINKS);

  const linkSections: LinkSection[] = [];
  if (envHasSections) {
    const executiveLinks = parseLinks(pick(env.PUBLIC_LINKS_EXECUTIVE, json.linksExecutive, undefined));
    const companyLinks = parseLinks(pick(env.PUBLIC_LINKS_COMPANY, json.linksCompany, undefined));
    if (executiveLinks.length > 0) linkSections.push({ title: sectionTitleExecutive, links: executiveLinks });
    if (companyLinks.length > 0) linkSections.push({ title: sectionTitleCompany, links: companyLinks });
  } else if (envHasLegacy) {
    const legacyLinks = parseLinks(env.PUBLIC_LINKS);
    if (legacyLinks.length > 0) linkSections.push({ title: '', links: legacyLinks });
  } else {
    const executiveLinks = parseLinks(json.linksExecutive);
    const companyLinks = parseLinks(json.linksCompany);
    if (executiveLinks.length > 0 || companyLinks.length > 0) {
      if (executiveLinks.length > 0) linkSections.push({ title: sectionTitleExecutive, links: executiveLinks });
      if (companyLinks.length > 0) linkSections.push({ title: sectionTitleCompany, links: companyLinks });
    } else {
      const legacyLinks = parseLinks(json.links);
      if (legacyLinks.length > 0) linkSections.push({ title: '', links: legacyLinks });
    }
  }

  // 没有二维码时移除所有 WeChat 按钮（覆盖上面所有分支：两段式 env / 旧版 env / JSON 两段式 / JSON legacy）。
  // 某组因此变空时整组去掉，避免只剩小标题和分隔线。
  if (wechat.qrUrl === '') {
    for (let i = linkSections.length - 1; i >= 0; i--) {
      const remaining = linkSections[i].links.filter((link) => link.action !== 'wechat');
      if (remaining.length > 0) linkSections[i].links = remaining;
      else linkSections.splice(i, 1);
    }
  }

  const links = linkSections.flatMap((section) => section.links);

  return {
    site,
    basePath,
    name,
    bio,
    title,
    description,
    lang,
    theme,
    avatarShape,
    avatar,
    avatar2x,
    footer,
    ogTitle,
    ogDescription,
    ogImage,
    ogType,
    twitterCard,
    noindex,
    links,
    linkSections,
    wechat,
  };
}

export function withBase(basePath: string, path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  if (!basePath || basePath === '/') return path;
  const b = basePath.replace(/\/+$/, '');
  return path.startsWith('/') ? `${b}${path}` : `${b}/${path}`;
}

/**
 * 页脚处理：PUBLIC_PROFILE_FOOTER / JSON footer / 默认页脚都会经过这里。
 * 1) 指向隐私页的根相对路径 /privacy/（原版是 privacy.html，Astro 路由为 privacy/index.html）
 *    按 basePath 补前缀，与其他站内资源一样走 withBase；自定义页脚里没有 /privacy/ 时不追加。
 * 2) 页脚里每个 <a> 都确保带 rel="nofollow"：没有 rel 就补上，已有 rel（如 noopener）就并入，
 *    已有 nofollow 不重复——页脚链接（尤其是 littlelink.io 署名外链）不向外部传递权重。
 */
export function resolveFooter(footer: string, basePath: string): string {
  const withBaseHref = footer.replace(/href\s*=\s*(["'])\/privacy\/\1/g, (_match, quote: string) => {
    return `href=${quote}${withBase(basePath, '/privacy/')}${quote}`;
  });
  return withBaseHref.replace(/<a\b[^>]*>/gi, addNofollowRel);
}

/** 给一个 <a …> 开标签并入 rel="nofollow"（保留原有 rel 词，如 noopener） */
function addNofollowRel(tag: string): string {
  const relPattern = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
  const match = tag.match(relPattern);
  if (!match) return tag.replace(/^<a\b/i, (open) => `${open} rel="nofollow"`);
  const current = (match[1] ?? match[2] ?? match[3] ?? '').trim();
  const tokens = current.split(/\s+/).filter(Boolean);
  if (tokens.some((token) => token.toLowerCase() === 'nofollow')) return tag;
  const merged = [...tokens, 'nofollow'].join(' ');
  return tag.replace(relPattern, `rel="${merged}"`);
}
