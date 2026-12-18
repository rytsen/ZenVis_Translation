(function () {
  const vscode = acquireVsCodeApi();
  const $ = (id) => document.getElementById(id);

  const sourceSel = $('sourceLang');
  const targetSel = $('targetLang');
  const sourceText = $('sourceText');
  const resultText = $('resultText');
  const swapBtn = $('swapBtn');
  const detectIcon = $('detectIcon');
  const settingsBtn = $('settingsBtn');
  const pinBtn = $('pinBtn');
  const speakSourceBtn = $('speakSourceBtn');
  const speakTargetBtn = $('speakTargetBtn');
  const clearBtn = $('clearBtn');
  const historyBtn = $('historyBtn');
  const copyBtn = $('copyBtn');
  const favoriteBtn = $('favoriteBtn');
  const toast = $('toast');

  const CREDENTIALS = {
    baidu: {
      title: '百度翻译设置',
      brand: '百度翻译',
      url: 'https://fanyi.baidu.com/manage/developer',
      fields: [
        { key: 'baidu.appid', label: '应用 ID' },
        { key: 'baidu.key', label: '应用密钥', secret: true }
      ]
    },
    youdao: {
      title: '有道翻译设置',
      brand: '有道翻译',
      url: 'https://ai.youdao.com/',
      fields: [
        { key: 'youdao.appKey', label: '应用 ID' },
        { key: 'youdao.key', label: '应用密钥', secret: true }
      ]
    },
    deepl: {
      title: 'DeepL 翻译设置',
      brand: 'DeepL',
      url: 'https://www.deepl.com/pro-api',
      fields: [{ key: 'deepl.apiKey', label: 'API Key', secret: true }]
    },
    openai: {
      title: 'OpenAI 翻译设置',
      brand: 'OpenAI',
      url: 'https://platform.openai.com/api-keys',
      fields: [
        { key: 'openai.apiKey', label: 'API Key', secret: true },
        { key: 'openai.endpoint', label: 'API 地址（可选）' },
        { key: 'openai.model', label: '模型（可选）' }
      ]
    },
    microsoft: {
      title: '微软翻译设置',
      brand: 'Microsoft Translator',
      url: 'https://portal.azure.com/',
      fields: [
        { key: 'microsoft.subscriptionKey', label: '订阅密钥', secret: true },
        { key: 'microsoft.region', label: '区域（可选）' }
      ]
    },
    ali: {
      title: '阿里翻译设置',
      brand: '阿里翻译 ALIBABA TRANSLATE',
      url: 'https://www.aliyun.com/product/ai/translate',
      fields: [
        { key: 'ali.accessKeyId', label: '应用凭证 ID' },
        { key: 'ali.accessKeySecret', label: '应用凭证密钥', secret: true }
      ]
    }
  };

  let state = {
    config: {},
    languages: [],
    sourceLang: 'auto',
    targetLang: 'zh-CN',
    result: '',
    resultLang: 'en',
    detectedLang: undefined,
    credentialDef: null,
    pendingSpeakText: '',
    pinned: false
  };

  function post(type, payload) {
    vscode.postMessage(Object.assign({ type }, payload || {}));
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 1800);
  }

  function fillSelect(sel, languages, selected) {
    sel.innerHTML = '';
    languages.forEach((l) => {
      const opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.name;
      sel.appendChild(opt);
    });
    if (selected) {
      sel.value = selected;
    }
  }

  function resolveLang(code, which) {
    const cfg = state.config;
    if (code === 'primary') {
      return cfg.primaryLanguage || 'zh-CN';
    }
    if (code === 'lastUsed') {
      return which === 'source' ? cfg.lastSourceLang || 'auto' : cfg.lastTargetLang || 'zh-CN';
    }
    if (code === 'primaryOrEnglish') {
      return cfg.primaryLanguage === 'en' ? 'zh-CN' : cfg.primaryLanguage || 'zh-CN';
    }
    return code;
  }

  function applyConfig(cfg) {
    state.config = cfg;
    fillSelect(sourceSel, state.languages, cfg.sourceLang || 'auto');
    fillSelect(targetSel, state.languages, cfg.targetLang || 'zh-CN');
    detectIcon.style.display = sourceSel.value === 'auto' ? '' : 'none';
    const root = document.documentElement;
    if (cfg.mainFontFamily) {
      root.style.setProperty('--zenvis-main-font', cfg.mainFontFamily);
    }
    if (cfg.transliterationFontFamily) {
      root.style.setProperty('--zenvis-phonetic-font', cfg.transliterationFontFamily);
    }
    if (cfg.foldOriginal) {
      sourceText.classList.add('folded');
    }
  }

  function renderResult() {
    resultText.innerHTML = '';
    if (!state.result) {
      return;
    }
    const t = document.createTextNode(state.result);
    resultText.appendChild(t);
    if (state.phonetic) {
      const p = document.createElement('div');
      p.className = 'phonetic';
      p.textContent = state.phonetic;
      resultText.appendChild(p);
    }
  }

  function doTranslate() {
    const text = sourceText.value.trim();
    if (!text) {
      state.result = '';
      state.phonetic = '';
      renderResult();
      return;
    }
    post('translate', {
      text,
      sourceLang: resolveLang(sourceSel.value, 'source'),
      targetLang: resolveLang(targetSel.value, 'target')
    });
  }

  let debounce;
  sourceText.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(doTranslate, 450);
  });

  sourceSel.addEventListener('change', () => {
    detectIcon.style.display = sourceSel.value === 'auto' ? '' : 'none';
    doTranslate();
  });

  targetSel.addEventListener('change', doTranslate);

  swapBtn.addEventListener('click', () => {
    const originalSource = sourceSel.value;
    const originalTarget = targetSel.value;
    let newSource = originalTarget;
    if (newSource === 'auto' || newSource === 'primaryOrEnglish' || newSource === 'lastUsed') {
      newSource = state.config.primaryLanguage || 'zh-CN';
    }
    sourceSel.value = newSource;
    targetSel.value = originalSource === 'auto' ? 'en' : originalSource;
    detectIcon.style.display = sourceSel.value === 'auto' ? '' : 'none';

    const input = sourceText.value;
    sourceText.value = state.result || '';
    state.result = input;
    state.phonetic = '';
    renderResult();
    doTranslate();
  });

  function speak(text, lang) {
    if (!text) {
      showToast('没有可朗读的内容');
      return;
    }
    state.pendingSpeakText = text;
    post('speak', { text, lang });
  }

  speakSourceBtn.addEventListener('click', () => speak(sourceText.value.trim(), sourceSel.value));
  speakTargetBtn.addEventListener('click', () => speak(state.result, state.resultLang || targetSel.value));

  clearBtn.addEventListener('click', () => {
    sourceText.value = '';
    state.result = '';
    state.phonetic = '';
    renderResult();
    sourceText.focus();
  });

  copyBtn.addEventListener('click', () => {
    if (!state.result) {
      showToast('没有可复制的结果');
      return;
    }
    post('copy', { text: state.result });
    showToast('已复制');
  });

  favoriteBtn.addEventListener('click', () => {
    post('favorite', {
      source: sourceText.value.trim(),
      target: state.result,
      sourceLang: sourceSel.value,
      targetLang: targetSel.value
    });
    showToast('已收藏');
  });

  historyBtn.addEventListener('click', () => {
    post('getHistory');
    $('historyModal').classList.remove('hidden');
  });

  pinBtn.addEventListener('click', () => {
    state.pinned = !state.pinned;
    pinBtn.classList.toggle('active', state.pinned);
    post('pin', { pinned: state.pinned });
  });

  settingsBtn.addEventListener('click', () => {
    const engine = state.config.engine || 'google';
    const def = CREDENTIALS[engine];
    if (!def) {
      post('openSettings');
      return;
    }
    state.credentialDef = def;
    post('getCredentials', { keys: def.fields.map((f) => f.key) });
  });

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  $('credClose').addEventListener('click', () => closeModal('credModal'));
  $('credCancel').addEventListener('click', () => closeModal('credModal'));
  $('credSave').addEventListener('click', () => {
    const def = state.credentialDef;
    if (!def) {
      return;
    }
    const values = {};
    def.fields.forEach((f) => {
      values[f.key] = $('cred_' + f.key).value.trim();
    });
    post('setCredentials', { values });
    closeModal('credModal');
    showToast('凭证已保存');
  });
  $('credApply').addEventListener('click', () => {
    const def = state.credentialDef;
    if (def && def.url) {
      post('openUrl', { url: def.url });
    }
  });
  $('credMore').addEventListener('click', () => {
    closeModal('credModal');
    post('openSettings');
  });

  $('historyClose').addEventListener('click', () => closeModal('historyModal'));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal('credModal');
      closeModal('historyModal');
    }
  });

  function renderHistory(items) {
    const container = $('historyList');
    container.innerHTML = '';
    if (!items || !items.length) {
      container.innerHTML = '<div class="history-empty">暂无翻译历史</div>';
      return;
    }
    items.forEach((item) => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const src = document.createElement('div');
      src.className = 'src';
      src.textContent = (item.sourceLang || '') + ' · ' + (item.source || '');
      const dst = document.createElement('div');
      dst.className = 'dst';
      dst.textContent = item.target || '';
      div.appendChild(src);
      div.appendChild(dst);
      div.addEventListener('click', () => {
        sourceText.value = item.source || '';
        state.result = item.target || '';
        state.resultLang = item.targetLang || targetSel.value;
        renderResult();
        closeModal('historyModal');
      });
      container.appendChild(div);
    });
  }

  function openCredentialModal(def, values) {
    $('credTitle').textContent = def.title;
    $('credBrand').textContent = def.brand;
    const fields = $('credFields');
    fields.innerHTML = '';
    def.fields.forEach((f) => {
      const label = document.createElement('label');
      label.textContent = f.label;
      label.setAttribute('for', 'cred_' + f.key);
      const input = document.createElement('input');
      input.id = 'cred_' + f.key;
      input.type = f.secret ? 'password' : 'text';
      input.value = values && values[f.key] ? values[f.key] : '';
      input.autocomplete = 'off';
      fields.appendChild(label);
      fields.appendChild(input);
    });
    $('credModal').classList.remove('hidden');
    const first = fields.querySelector('input');
    if (first) {
      first.focus();
    }
  }

  window.addEventListener('message', (event) => {
    const msg = event.data;
    switch (msg.type) {
      case 'init':
        state.languages = msg.languages || [];
        applyConfig(msg.config || {});
        if (msg.initialText) {
          sourceText.value = msg.initialText;
          doTranslate();
        }
        break;
      case 'config':
        applyConfig(msg.config || {});
        break;
      case 'setInput':
        sourceText.value = msg.text || '';
        sourceText.focus();
        doTranslate();
        break;
      case 'result':
        state.result = msg.text || '';
        state.phonetic = msg.phonetic || '';
        state.resultLang = msg.targetLang || targetSel.value;
        state.detectedLang = msg.detectedLang;
        renderResult();
        if (state.config.autoRead) {
          const lang = state.config.autoReadTarget === 'original' ? msg.sourceLang : msg.targetLang;
          speak(state.config.autoReadTarget === 'original' ? sourceText.value.trim() : state.result, lang);
        }
        break;
      case 'error':
        state.result = '';
        state.phonetic = '';
        renderResult();
        showToast(msg.message || '翻译失败');
        break;
      case 'audio': {
        const audio = new Audio(msg.src);
        audio.play().catch(() => showToast('播放失败'));
        break;
      }
      case 'web-speech': {
        try {
          if (!('speechSynthesis' in window)) {
            showToast('当前环境不支持语音朗读');
            break;
          }
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(state.pendingSpeakText);
          u.lang = msg.locale || 'zh-CN';
          window.speechSynthesis.speak(u);
        } catch (e) {
          showToast('语音朗读失败');
        }
        break;
      }
      case 'credentials':
        openCredentialModal(state.credentialDef, msg.values || {});
        break;
      case 'history':
        renderHistory(msg.items || []);
        break;
      default:
        break;
    }
  });

  post('ready');
})();
