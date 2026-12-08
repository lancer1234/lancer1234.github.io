document.getElementById('year').textContent = new Date().getFullYear();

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

function setLanguage(language, persist = true) {
  const lang = language === 'zh' ? 'zh' : (language === 'ja' ? 'ja' : 'en');
  root.dataset.lang = lang;
  root.lang = lang === 'zh' ? 'zh-Hant' : (lang === 'ja' ? 'ja' : 'en');
  if (persist) localStorage.setItem('portfolio-language', lang);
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
