(() => {
  const root = document.documentElement;
  const button = document.querySelector('.lang-toggle');
  const supportsJa = Boolean(document.querySelector('.lang-ja'));
  const normalize = (tag) => {
    const value = (tag || '').trim().toLowerCase();
    if (value.startsWith('zh')) return 'zh';
    if (value.startsWith('ja')) return 'ja';
    if (value.startsWith('en')) return 'en';
    return null;
  };
  const detectBrowser = () => {
    const list = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ''];
    for (const item of list) {
      const matched = normalize(item);
      if (matched) return matched;
    }
    return 'en';
  };
  const queryLang = normalize(new URLSearchParams(window.location.search).get('lang'));
  const saved = normalize(localStorage.getItem('portfolio-language'));
  const browser = detectBrowser();

  const resolveLang = (language) => {
    if (language === 'zh') return 'zh';
    if (language === 'ja') return supportsJa ? 'ja' : 'en';
    return 'en';
  };

  const setLanguage = (language, persist = true) => {
    const lang = resolveLang(language);
    root.dataset.lang = lang;
    root.lang = lang === 'zh' ? 'zh-Hant' : (lang === 'ja' ? 'ja' : 'en');
    if (persist) {
      localStorage.setItem('portfolio-language', lang);
    }
    document.querySelectorAll('img[data-poster]').forEach((img) => {
      const base = img.getAttribute('data-poster-base') || 'images';
      const file = img.getAttribute('data-poster');
      if (file) {
        img.src = `${base}/${lang}/${file}`;
      }
    });
    if (button) {
      const next = supportsJa
        ? (lang === 'zh' ? 'en' : (lang === 'en' ? 'ja' : 'zh'))
        : (lang === 'zh' ? 'en' : 'zh');
      const labels = {
        zh: ['切換至中文', '中文'],
        en: ['Switch to English', 'English'],
        ja: ['日本語に切替', '日本語']
      };
      button.setAttribute('aria-label', labels[next][0]);
      button.setAttribute('title', labels[next][1]);
    }
  };

  const initial = queryLang || saved || browser;
  // Don't overwrite a user's saved 'ja' preference when they visit a 2-language page
  const shouldPersist = Boolean(queryLang || saved) && !(saved === 'ja' && !supportsJa && !queryLang);
  setLanguage(initial, shouldPersist);

  button?.addEventListener('click', () => {
    const cur = root.dataset.lang;
    const next = supportsJa
      ? (cur === 'zh' ? 'en' : (cur === 'en' ? 'ja' : 'zh'))
      : (cur === 'zh' ? 'en' : 'zh');
    setLanguage(next, true);
  });

  window.addEventListener('languagechange', () => {
    if (!queryLang && !localStorage.getItem('portfolio-language')) {
      setLanguage(detectBrowser(), false);
    }
  });
})();
