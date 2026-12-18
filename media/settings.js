(function () {
  const vscode = acquireVsCodeApi();
  const $ = (id) => document.getElementById(id);

  const GENERAL_FIELDS = [
    { key: 'primaryLanguage', label: '主要语言', type: 'enum', options: [
      ['auto', '检测语言'], ['zh-CN', '中文（简体）'], ['en', '英语'], ['nl', '荷兰语'],
      ['zh-TW', '中文（繁体）'], ['yue', '粤语'], ['lzh', '文言文'], ['ja', '日语'], ['ko', '韩语'],
      ['fr', '法语'], ['de', '德语'], ['es', '西班牙语'], ['th', '泰语'], ['ar', '阿拉伯语'],
      ['ru', '俄语'], ['pt', '葡萄牙语'], ['it', '意大利语']
    ] },
    { key: 'sourceLanguage', label: '源语言', type: 'enum', options: [
      ['auto', '检测语言'], ['primary', '主要语言'], ['lastUsed', '上次使用的语言'],
      ['zh-CN', '中文（简体）'], ['en', '英语'], ['ja', '日语'], ['ko', '韩语'], ['fr', '法语'],
      ['de', '德语'], ['es', '西班牙语'], ['zh-TW', '中文（繁体）'], ['ru', '俄语']
    ] },
    { key: 'targetLanguage', label: '目标语言', type: 'enum', options: [
      ['primaryOrEnglish', '主要语言或英语'], ['primary', '主要语言'], ['lastUsed', '上次使用的语言'],
      ['auto', '检测语言'], ['zh-CN', '中文（简体）'], ['en', '英语'], ['ja', '日语'], ['ko', '韩语'],
      ['fr', '法语'], ['de', '德语'], ['es', '西班牙语'], ['zh-TW', '中文（繁体）'], ['ru', '俄语']
    ] },
    { key: 'showStatusBarItem', label: '状态栏显示翻译图标', type: 'bool' },
    { key: 'addToContextMenu', label: '加入右键菜单', type: 'bool' },
    { key: 'autoRead', label: '翻译后自动朗读', type: 'bool' },
    { key: 'autoReadTarget', label: '自动朗读语言', type: 'enum', options: [
      ['original', '原文'], ['translated', '译文']
    ] }
  ];

  const ADVANCED_FIELDS = [
    { key: 'mainFontFamily', label: '主要字体（留空用默认）', type: 'text' },
    { key: 'transliterationFontFamily', label: '注音字体（留空用默认）', type: 'text' },
    { key: 'preserveFormat', label: '保留内容格式', type: 'bool' },
    { key: 'getLastWord', label: '未选中时取光标最近单词', type: 'bool' },
    { key: 'getWordOnOpen', label: '打开弹窗时自动取词', type: 'bool' },
    { key: 'ignoreRegex', label: '忽略正则（翻译前剔除）', type: 'text' },
    { key: 'foldOriginal', label: '折叠原文', type: 'bool' },
    { key: 'panelPosition', label: '弹窗位置', type: 'enum', options: [
      ['editor', '编辑器区域'], ['mouse', '鼠标位置'], ['active', '活动编辑器']
    ] },
    { key: 'beforeTranslateSelectLang', label: '翻译前选择语言', type: 'bool' },
    { key: 'useLastLang', label: '使用上次语言', type: 'bool' },
    { key: 'autoReplaceIfSingleResult', label: '单结果自动替换', type: 'bool' },
    { key: 'delimiter', label: '多段结果分隔符', type: 'text' }
  ];

  let config = {};
  let initial = {};
  let translateEngines = [];
  let ttsEngines = [];

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function renderFields(containerId, fields) {
    const container = $(containerId);
    container.innerHTML = '';
    fields.forEach((f) => {
      const wrap = el('div', 'field');
      const label = el('label', 'field-label', f.label);
      label.htmlFor = 'cfg_' + f.key;
      wrap.appendChild(label);
      let input;
      if (f.type === 'bool') {
        input = el('input');
        input.type = 'checkbox';
        input.id = 'cfg_' + f.key;
        input.checked = !!config[f.key];
        input.className = 'checkbox';
      } else if (f.type === 'enum') {
        input = el('select');
        input.id = 'cfg_' + f.key;
        input.className = 'select';
        (f.options || []).forEach(([val, name]) => {
          const opt = el('option', null, name);
          opt.value = val;
          input.appendChild(opt);
        });
        input.value = config[f.key] !== undefined ? config[f.key] : (f.options[0] && f.options[0][0]);
      } else {
        input = el('input');
        input.type = 'text';
        input.id = 'cfg_' + f.key;
        input.className = 'input';
        input.value = config[f.key] || '';
        if (f.placeholder) input.placeholder = f.placeholder;
      }
      wrap.appendChild(input);
      container.appendChild(wrap);
    });
  }

  function renderEngineSelect(selectId, engines, current) {
    const sel = $(selectId);
    sel.innerHTML = '';
    engines.forEach((eng) => {
      const opt = el('option', null, eng.name);
      opt.value = eng.id;
      sel.appendChild(opt);
    });
    sel.value = current || (engines[0] && engines[0].id);
  }

  function renderEngineBox(boxId, engines, engineId) {
    const box = $(boxId);
    box.innerHTML = '';
    const eng = engines.find((e) => e.id === engineId);
    if (!eng) return;

    if (eng.note) {
      box.appendChild(el('div', 'note', eng.note));
    }
    if (!eng.fields || !eng.fields.length) {
      box.appendChild(el('div', 'note', '该引擎无需填写任何凭证，可直接使用。'));
      return;
    }

    eng.fields.forEach((f) => {
      const wrap = el('div', 'field');
      const label = el('label', 'field-label', f.label);
      label.htmlFor = 'cred_' + f.key;
      wrap.appendChild(label);
      const input = el('input');
      input.type = f.password ? 'password' : 'text';
      input.id = 'cred_' + f.key;
      input.className = 'input';
      input.value = config[f.key] !== undefined ? config[f.key] : (f.default || '');
      if (f.placeholder) input.placeholder = f.placeholder;
      wrap.appendChild(input);
      box.appendChild(wrap);
    });

    if (eng.applyUrl) {
      const link = el('a', 'apply-link', '没有凭证？前往申请 →');
      link.href = '#';
      link.addEventListener('click', (e) => {
        e.preventDefault();
        vscode.postMessage({ type: 'openUrl', url: eng.applyUrl });
      });
      box.appendChild(link);
    }
  }

  function collectValues() {
    const values = {};
    const all = [...GENERAL_FIELDS, ...ADVANCED_FIELDS];
    all.forEach((f) => {
      const node = $('cfg_' + f.key);
      if (!node) return;
      values[f.key] = f.type === 'bool' ? node.checked : node.value;
    });
    values.engine = $('engineSelect').value;
    values.ttsEngine = $('ttsEngineSelect').value;

    const selectedTranslate = translateEngines.find((e) => e.id === values.engine);
    if (selectedTranslate && selectedTranslate.fields) {
      selectedTranslate.fields.forEach((f) => {
        const node = $('cred_' + f.key);
        if (node) values[f.key] = node.value;
      });
    }
    const selectedTts = ttsEngines.find((e) => e.id === values.ttsEngine);
    if (selectedTts && selectedTts.fields) {
      selectedTts.fields.forEach((f) => {
        const node = $('cred_' + f.key);
        if (node) values[f.key] = node.value;
      });
    }
    return values;
  }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('show'), 1600);
  }

  // tabs
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.tab-page').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      $('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  $('engineSelect').addEventListener('change', (e) => {
    config.engine = e.target.value;
    renderEngineBox('translateEngineBox', translateEngines, e.target.value);
  });
  $('ttsEngineSelect').addEventListener('change', (e) => {
    config.ttsEngine = e.target.value;
    renderEngineBox('ttsEngineBox', ttsEngines, e.target.value);
  });

  $('saveBtn').addEventListener('click', () => {
    const values = collectValues();
    config = Object.assign({}, config, values);
    vscode.postMessage({ type: 'save', values });
  });

  $('resetBtn').addEventListener('click', () => {
    config = Object.assign({}, initial);
    renderFields('generalFields', GENERAL_FIELDS);
    renderFields('advancedFields', ADVANCED_FIELDS);
    renderEngineSelect('engineSelect', translateEngines, config.engine);
    renderEngineSelect('ttsEngineSelect', ttsEngines, config.ttsEngine);
    renderEngineBox('translateEngineBox', translateEngines, config.engine);
    renderEngineBox('ttsEngineBox', ttsEngines, config.ttsEngine);
    showToast('已还原为保存的值');
  });

  $('openNative').addEventListener('click', () => {
    vscode.postMessage({ type: 'openNativeSettings' });
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (msg.type === 'init') {
      config = msg.config || {};
      initial = Object.assign({}, config);
      translateEngines = msg.translateEngines || [];
      ttsEngines = msg.ttsEngines || [];
      renderFields('generalFields', GENERAL_FIELDS);
      renderFields('advancedFields', ADVANCED_FIELDS);
      renderEngineSelect('engineSelect', translateEngines, config.engine);
      renderEngineSelect('ttsEngineSelect', ttsEngines, config.ttsEngine);
      renderEngineBox('translateEngineBox', translateEngines, config.engine);
      renderEngineBox('ttsEngineBox', ttsEngines, config.ttsEngine);
    } else if (msg.type === 'saved') {
      initial = Object.assign({}, config);
      showToast('已保存');
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
