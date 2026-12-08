document.getElementById('year').textContent = new Date().getFullYear();

if (!document.querySelector('link[href="/layout-fixes.css"]')) {
  const layoutFixes = document.createElement('link');
  layoutFixes.rel = 'stylesheet';
  layoutFixes.href = '/layout-fixes.css';
  document.head.appendChild(layoutFixes);
}

const root = document.documentElement;
const languageButton = document.querySelector('.lang-toggle');
const normalizeLang = (tag) => {
  const value = (tag || '').trim().toLowerCase();
  if (value.startsWith('zh')) return 'zh';
  if (value.startsWith('ja')) return 'ja';
  if (value.startsWith('en')) return 'en';
  return null;
};
const detectBrowserLang = () => {
  const list = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ''];
  for (const item of list) {
    const matched = normalizeLang(item);
    if (matched) return matched;
  }
  return 'en';
};
const queryLanguage = normalizeLang(new URLSearchParams(window.location.search).get('lang'));
const savedLanguage = normalizeLang(localStorage.getItem('portfolio-language'));
const browserLanguage = detectBrowserLang();

const mainNav = document.querySelector('.topbar nav');
if (mainNav) {
  const contactLink = mainNav.querySelector('a[href="#contact"]');

  if (!mainNav.querySelector('a[href="/about/"]')) {
    const aboutLink = document.createElement('a');
    aboutLink.href = '/about/';
    aboutLink.innerHTML = '<span class="lang-en">ABOUT</span><span class="lang-zh">關於我</span><span class="lang-ja">プロフィール</span>';
    mainNav.insertBefore(aboutLink, contactLink || null);
  }

  if (!mainNav.querySelector('a[href="/blog/"]')) {
    const blogLink = document.createElement('a');
    blogLink.href = '/blog/';
    blogLink.innerHTML = '<span class="lang-en">BLOG</span><span class="lang-zh">文章</span><span class="lang-ja">記事</span>';
    mainNav.insertBefore(blogLink, contactLink || null);
  }
}

const currentFeaturePrimary = document.querySelector('.current-grid > div:first-child');
if (currentFeaturePrimary && !currentFeaturePrimary.querySelector('.current-company-brand')) {
  const brand = document.createElement('div');
  brand.className = 'current-company-brand';
  const logo = document.createElement('img');
  logo.src = '/assets/ocean-city-logo.webp';
  logo.alt = 'OCEAN CITY';
  logo.width = 280;
  logo.height = 90;
  brand.appendChild(logo);
  currentFeaturePrimary.insertBefore(brand, currentFeaturePrimary.firstChild);
}

const carrefourProject = document.querySelector('#work .project');
if (carrefourProject) {
  const title = carrefourProject.querySelector('h2');
  const titleEn = title?.querySelector('.lang-en');
  const titleZh = title?.querySelector('.lang-zh');
  const titleJa = title?.querySelector('.lang-ja');
  if (titleEn) titleEn.innerHTML = 'Carrefour Cheer Squad<br>KOL Coordination';
  if (titleZh) titleZh.innerHTML = '家樂福應援團<br>KOL 對接管理';
  if (titleJa) titleJa.innerHTML = 'カルフール応援団<br>KOL 進行管理';
}

const carrefourDescription = document.querySelector('#work .project .project-main > p:nth-of-type(2)');
if (carrefourDescription) {
  const en = carrefourDescription.querySelector('.lang-en');
  const zh = carrefourDescription.querySelector('.lang-zh');
  const ja = carrefourDescription.querySelector('.lang-ja');
  if (en) en.textContent = 'Owned the marketing campaign and task mechanics behind the event website, including campaign flow, mission design, project management, content publishing, and launch execution.';
  if (zh) zh.textContent = '負責活動網站背後的行銷活動與任務機制規劃，包含活動流程、任務設計、專案管理與內容上架，並統籌整體上線執行。';
  if (ja) ja.textContent = '特設サイト裏側のマーケティング企画とミッション設計を担当。キャンペーン導線、タスク設計、進行管理、コンテンツ公開、ローンチ実行まで一貫して統括しました。';
}

const tianmuProject = document.querySelector('#work .project-numbers');
if (tianmuProject) {
  const stats = tianmuProject.querySelectorAll('.number-stack > div');
  if (stats[1]) {
    const number = stats[1].querySelector('strong');
    const label = stats[1].querySelector('span');
    if (number) number.textContent = 'TOP 10';
    if (label) label.textContent = 'LOCAL GOOGLE MAPS';
  }
  if (stats[2]) stats[2].remove();
}

const sensitiveKoreaTargets = [
  '1V8UKw-vjqHNS0yeq7G7Yl6dkprieC02l',
  '1cU_-ZEIBvKh9z_3mRYm-k2z0drFWeBAx',
  '1gCuCDqdClG4xFRYhRos6FYoN2CRYNjMZ',
  '1kSMHrxPC-flfDBlpjtT3tWWM8Z9P0XCq'
];

document.querySelectorAll('a[href]').forEach((link) => {
  if (sensitiveKoreaTargets.some((id) => link.href.includes(id))) link.remove();
});

const koreaProject = [...document.querySelectorAll('#work .project')].find((project) =>
  project.textContent.includes('Taiwan × Korea') || project.textContent.includes('台灣 × 韓國')
);
if (koreaProject) {
  koreaProject.querySelectorAll('.inline-links').forEach((container) => {
    if (!container.querySelector('a')) container.remove();
  });
}

const archivePanel = document.querySelector('.archive-panel');
if (archivePanel) {
  const archiveProject = archivePanel.closest('.project');
  archivePanel.remove();
  if (archiveProject) archiveProject.classList.add('no-side');
}

const labDemos = {
  'RED FLAG DETECTOR': {
    live: 'https://makotolab.tw/RED-FLAG-DETECTOR/',
    repo: 'https://github.com/lancer1234/RED-FLAG-DETECTOR'
  },
  'P2P Chat': {
    live: 'https://makotolab.tw/p2p-chat/',
    repo: 'https://github.com/lancer1234/p2p-chat'
  },
  'Y2K Cam': {
    live: 'https://makotolab.tw/y2k-cam/',
    repo: 'https://github.com/lancer1234/y2k-cam'
  },
  'Online Warmer': {
    live: 'https://makotolab.tw/online-warmer/',
    repo: 'https://github.com/lancer1234/online-warmer'
  }
};

document.querySelectorAll('#lab a.lab-card').forEach((card) => {
  const title = card.querySelector('h3')?.textContent.trim();
  const demo = labDemos[title];
  if (!demo) return;

  const replacement = document.createElement('article');
  replacement.className = `${card.className} lab-card-demo`;
  replacement.innerHTML = card.innerHTML;

  const oldMeta = replacement.querySelector('small');
  if (oldMeta) oldMeta.remove();

  const actions = document.createElement('div');
  actions.className = 'lab-actions';
  actions.innerHTML = `
    <a class="lab-live" href="${demo.live}" target="_blank" rel="noreferrer"><span class="lang-en">OPEN LIVE APP ↗</span><span class="lang-zh">開啟實際程式 ↗</span><span class="lang-ja">アプリを開く ↗</span></a>
    <a class="lab-source" href="${demo.repo}" target="_blank" rel="noreferrer"><span class="lang-en">SOURCE / GITHUB ↗</span><span class="lang-zh">原始碼 / GITHUB ↗</span><span class="lang-ja">ソース / GITHUB ↗</span></a>
  `;

  replacement.appendChild(actions);
  card.replaceWith(replacement);
});

const profileQuote = document.querySelector('.profile .big-copy');
if (profileQuote) {
  profileQuote.innerHTML = '<span class="lang-en">I believe data provides direction, while human insight and on-the-ground details bring warmth to strategy.</span><span class="lang-zh">我相信數據提供方向，而人性與現場細節讓策略更有溫度。</span><span class="lang-ja">データは方向を示し、人への洞察と現場のディテールが戦略に温度を与えると信じています。</span>';
}

const profileCopy = document.querySelector('.profile .profile-copy');
if (profileCopy && !profileCopy.querySelector('.profile-tagline')) {
  const tagline = document.createElement('p');
  tagline.className = 'profile-tagline';
  tagline.innerHTML = '<span class="lang-en">“See the direction through data insight, and tell brand stories through on-the-ground detail and imagery.”</span><span class="lang-zh">「以數據洞察看清方向，用現場細節與影像說好品牌故事。」</span><span class="lang-ja">「データ洞察で方向を見定め、現場のディテールと映像でブランドの物語を伝える。」</span>';
  profileCopy.insertBefore(tagline, profileCopy.firstChild);
}

if (profileCopy && !profileCopy.querySelector('a[href="/about/"]')) {
  const aboutLink = document.createElement('a');
  aboutLink.className = 'text-link profile-about-link';
  aboutLink.href = '/about/';
  aboutLink.innerHTML = '<span class="lang-en">READ FULL BIO ↗</span><span class="lang-zh">閱讀完整自傳 ↗</span><span class="lang-ja">詳しいプロフィールを読む ↗</span>';
  profileCopy.appendChild(aboutLink);
}

const experienceEntries = [
  { companyZh: '洲際聯合有限公司', companyEn: 'OCEAN CITY', companyJa: 'OCEAN CITY（洲際聯合有限公司）', roleZh: '公關副理', roleEn: 'Assistant PR Manager', roleJa: 'PR アシスタントマネージャー' },
  { companyZh: 'One Rule_規則王股份有限公司', companyEn: 'One Rule_規則王股份有限公司', companyJa: 'One Rule（規則王股份有限公司）', roleZh: '行銷企劃 / 專案合作', roleEn: 'Marketing Planner / Project Contractor', roleJa: 'マーケティングプランナー / プロジェクト協業' },
  { companyZh: '隔壁老王數位行銷有限公司', companyEn: '隔壁老王數位行銷有限公司', companyJa: '隔壁老王デジタルマーケティング', roleZh: '行銷企劃 / 專案執行', roleEn: 'Marketing Planner / Project Specialist', roleJa: 'マーケティングプランナー / プロジェクト進行' },
  { companyZh: '殿梵聲研有限公司', companyEn: '殿梵聲研有限公司', companyJa: '殿梵聲研有限公司', roleZh: '營運企劃 / 專案合作', roleEn: 'Operations Planner / Project Collaboration', roleJa: 'オペレーション企画 / プロジェクト協業' },
  { companyZh: '社團法人台北市美僑協會', companyEn: 'American Club Taipei', companyJa: 'アメリカンクラブ台北（American Club Taipei）', roleZh: '調酒師', roleEn: 'Bartender', roleJa: 'バーテンダー' },
  { companyZh: '果子電影有限公司', companyEn: 'ARS FILM PRODUCTIONS CO., LTD.', companyJa: 'ARS FILM PRODUCTIONS（果子電影）', roleZh: '製片助理 / 實習', roleEn: 'Production Assistant / Intern', roleJa: '制作アシスタント / インターン' },
  { companyZh: '積木影像', companyEn: 'BIT Production Co., Ltd.', companyJa: 'BIT Production（積木影像）', roleZh: '攝影助理 / 實習', roleEn: 'Camera Assistant / Intern', roleJa: '撮影アシスタント / インターン' }
];

function updateExperienceLanguage(lang) {
  const currentRoleTitle = document.querySelector('.current-role strong');
  if (currentRoleTitle) currentRoleTitle.textContent = lang === 'en' ? 'Assistant PR Manager' : (lang === 'ja' ? 'PR アシスタントマネージャー' : '公關副理');
  const currentRoleCompany = document.querySelector('.current-role b');
  if (currentRoleCompany) currentRoleCompany.textContent = lang === 'en' ? 'OCEAN CITY' : (lang === 'ja' ? 'OCEAN CITY（洲際聯合）' : '洲際聯合有限公司');
  const currentFeatureCompany = document.querySelector('.current-grid h2');
  if (currentFeatureCompany) currentFeatureCompany.textContent = lang === 'en' ? 'OCEAN CITY' : (lang === 'ja' ? 'OCEAN CITY' : '洲際聯合有限公司');
  const currentFeatureRole = document.querySelector('.role-title');
  if (currentFeatureRole) currentFeatureRole.textContent = lang === 'en' ? 'Assistant PR Manager' : (lang === 'ja' ? 'PR アシスタントマネージャー' : '公關副理');

  [...document.querySelectorAll('.exp-list .exp')].forEach((row, index) => {
    const entry = experienceEntries[index];
    if (!entry) return;
    const company = row.querySelector('h3');
    const role = row.querySelector('p');
    if (company) company.textContent = lang === 'en' ? entry.companyEn : (lang === 'ja' ? entry.companyJa : entry.companyZh);
    if (role) role.textContent = lang === 'en' ? entry.roleEn : (lang === 'ja' ? entry.roleJa : entry.roleZh);
  });
}

function updateEducationLanguage(lang) {
  const education = [...document.querySelectorAll('.profile-copy p')].find((p) => p.textContent.includes('銘傳大學') || p.textContent.includes('Ming Chuan University') || p.textContent.includes('銘傳大学'));
  if (!education) return;
  const lineBreaks = education.querySelectorAll('br');
  if (!lineBreaks.length) return;

  let node = lineBreaks[0].nextSibling;
  while (node && node !== lineBreaks[1]) {
    const next = node.nextSibling;
    if (node.nodeType === Node.TEXT_NODE) node.remove();
    node = next;
  }
  lineBreaks[0].after(document.createTextNode(
    lang === 'en'
      ? 'Ming Chuan University — Department of New Media and Communication Administration'
      : (lang === 'ja'
        ? '銘傳大学 ニューメディア・コミュニケーション管理学科'
        : '銘傳大學 新媒體暨傳播管理學系')
  ));
}

function setLanguage(language, persist = true) {
  const lang = language === 'zh' ? 'zh' : (language === 'ja' ? 'ja' : 'en');
  root.dataset.lang = lang;
  root.lang = lang === 'zh' ? 'zh-Hant' : (lang === 'ja' ? 'ja' : 'en');
  if (persist) localStorage.setItem('portfolio-language', lang);
  updateExperienceLanguage(lang);
  updateEducationLanguage(lang);
  if (languageButton) {
    const next = lang === 'zh' ? 'en' : (lang === 'en' ? 'ja' : 'zh');
    const labels = {
      zh: ['切換至中文', '中文'],
      en: ['Switch to English', 'English'],
      ja: ['日本語に切替', '日本語']
    };
    languageButton.setAttribute('aria-label', labels[next][0]);
    languageButton.setAttribute('title', labels[next][1]);
  }
}

setLanguage(queryLanguage || savedLanguage || browserLanguage, Boolean(queryLanguage || savedLanguage));
if (languageButton) {
  languageButton.addEventListener('click', () => {
    const cur = root.dataset.lang;
    const next = cur === 'zh' ? 'en' : (cur === 'en' ? 'ja' : 'zh');
    setLanguage(next, true);
  });
}

window.addEventListener('languagechange', () => {
  if (!queryLanguage && !localStorage.getItem('portfolio-language')) {
    setLanguage(detectBrowserLang(), false);
  }
});

document.querySelectorAll('a').forEach((link) => {
  const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    if (node.nodeValue.includes('↗')) node.nodeValue = node.nodeValue.replaceAll('↗', '↗︎');
  });
});

const sections = [...document.querySelectorAll('main section[id]')];
const navLinks = [...document.querySelectorAll('.topbar nav a[href^="#"]')];
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((link) => {
      link.style.opacity = link.getAttribute('href') === `#${entry.target.id}` ? '1' : '.62';
    });
  });
}, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
sections.forEach((section) => observer.observe(section));
