(function () {
  'use strict';

  var SUPABASE_URL = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  var VALID_AMOUNTS = ['10萬-20萬', '20萬-30萬', '30萬-50萬', '50萬-100萬'];
  var LANDING_VARIANT = 'C';
  var IS_LOCAL_PREVIEW = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var STORAGE_KEY = 'd_project_c_selected_amount';
  var ENTERPRISE_LINE_ID = '';
  var ENTERPRISE_LINE_URL = 'https://lin.ee/591VM3X';
  var repositoryPixelsReady = window.RepoPixels ? window.RepoPixels.load(LANDING_VARIANT) : Promise.resolve([]);
  var initializedPixelIds = {};

  function safeSessionGet(key) {
    try { return sessionStorage.getItem(key) || ''; } catch (error) { return ''; }
  }

  function safeSessionSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch (error) { /* session storage is optional */ }
  }

  function getTrackingParams() {
    var source = new URLSearchParams(window.location.search);
    var allowed = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
      'source', 'fbclid', 'ttclid',
      'campaign_id', 'adset_id', 'ad_id', 'ad_name', 'placement', 'site_source_name'
    ];
    var target = new URLSearchParams();
    allowed.forEach(function (key) {
      var value = source.get(key);
      if (value) target.set(key, value);
    });
    return target;
  }

  function getTrafficSource() {
    var params = new URLSearchParams(window.location.search);
    var explicit = (params.get('utm_source') || params.get('source') || '').trim();
    if (explicit) return explicit.slice(0, 80);
    if (params.get('fbclid')) return 'FB';
    if (params.get('ttclid')) return 'TikTok';
    return '';
  }

  function createLeadId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (char) {
      var random = Math.random() * 16 | 0;
      var value = char === 'x' ? random : (random & 3 | 8);
      return value.toString(16);
    });
  }

  function installFbPixelBase() {
    if (window.fbq) return;
    var fbq = function () {
      fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
    };
    window.fbq = fbq;
    if (!window._fbq) window._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    var firstScript = document.getElementsByTagName('script')[0];
    firstScript.parentNode.insertBefore(script, firstScript);
  }

  function initializeFbPixels(pixelIds) {
    installFbPixelBase();
    var newlyInitializedIds = [];
    pixelIds.forEach(function (pixelId) {
      var normalized = String(pixelId || '').trim();
      if (!/^\d{8,20}$/.test(normalized) || initializedPixelIds[normalized]) return;
      window.fbq('init', normalized);
      initializedPixelIds[normalized] = true;
      newlyInitializedIds.push(normalized);
    });
    newlyInitializedIds.forEach(function (pixelId) {
      window.fbq('trackSingle', pixelId, 'PageView');
    });
  }

  function trackFbEvent(eventName, parameters) {
    if (typeof window.fbq !== 'function') return;
    Object.keys(initializedPixelIds).forEach(function (pixelId) {
      window.fbq('trackSingle', pixelId, eventName, parameters || {});
    });
  }

  function applyLineConfig() {
    var lineButton = document.getElementById('line-add-button');
    var lineIdText = document.getElementById('line-id-text');
    var lineIdLabel = lineIdText ? lineIdText.closest('.line-id-label') : null;
    if (lineButton) lineButton.href = ENTERPRISE_LINE_URL;
    if (lineIdText) lineIdText.textContent = ENTERPRISE_LINE_ID;
    if (lineIdLabel) lineIdLabel.hidden = !ENTERPRISE_LINE_ID;
  }

  async function loadSiteConfig() {
    if (IS_LOCAL_PREVIEW) return;
    try {
      var response = await fetch(SUPABASE_URL + '/rest/v1/site_settings?id=eq.1&select=line_url,line_id', {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY
        }
      });
      if (!response.ok) throw new Error('Settings unavailable');
      var rows = await response.json();
      var settings = rows && rows[0] ? rows[0] : {};
      var configuredLineUrl = settings.line_url;
      if (configuredLineUrl) {
        ENTERPRISE_LINE_URL = String(configuredLineUrl).trim();
        ENTERPRISE_LINE_ID = /^https:\/\/lin\.ee\//i.test(ENTERPRISE_LINE_URL)
          ? ''
          : String(settings.line_id || '').trim();
      }
    } catch (error) { /* Keep the original C fallback when settings are unavailable. */ }
    applyLineConfig();
  }

  loadSiteConfig();
  // Keep pixel readiness independent of the LINE lookup.
  var pixelsReady = repositoryPixelsReady.then(function (ids) {
    if (!IS_LOCAL_PREVIEW && ids.length) initializeFbPixels(ids);
  }).catch(function () { /* An unavailable pixel must not stop an application. */ });

  function $(selector) { return document.querySelector(selector); }
  function $all(selector) { return Array.from(document.querySelectorAll(selector)); }
  var amount = $('#amount');
  var terms = $all('[data-term]');
  var purposes = $all('.purposes button');
  var form = $('#lead-form');
  var submitButton = $('#next');
  var formStatus = $('#form-status');
  var warningHelp = $('#warning-help');
  var lineButton = $('#line-add-button');
  var lineNameToSend = $('#line-name-to-send');
  var copyLineNameStatus = $('#copy-line-name-status');
  var submittedApplicantName = '';
  var selectedAmount = '';
  var isSubmitting = false;
  var metadataPromise;
  var preciseKey = 'd_project_c_copper_calc_amount';
  var selectedTerm = 60;
  var rates = {24:.035,36:.03,60:.025,84:.02,120:.015,144:.015,180:.015,240:.015,300:.015,360:.015};
  var bands = [
    {end:200000,value:VALID_AMOUNTS[0],mid:150000},
    {end:300000,value:VALID_AMOUNTS[1],mid:250000},
    {end:500000,value:VALID_AMOUNTS[2],mid:400000},
    {end:1000000,value:VALID_AMOUNTS[3],mid:750000}
  ];
  var incoming = new URLSearchParams(location.search);
  function bandFor(value) { return bands.find(function (band) { return value <= band.end; }) || bands[3]; }
  function money(value) { return 'NT$ ' + Math.max(0,Math.round(value)).toLocaleString('zh-TW'); }
  var fromLink = bands.find(function (band) { return band.value === incoming.get('amount'); });
  var savedBand = bands.find(function (band) { return band.value === safeSessionGet(STORAGE_KEY); });
  var precise = Number(safeSessionGet(preciseKey));
  var validPrecise = Number.isInteger(precise) && precise >= 100000 && precise <= 1000000 && precise % 50000 === 0;
  if (fromLink) amount.value = fromLink.mid;
  else if (validPrecise && (!savedBand || bandFor(precise) === savedBand)) amount.value = precise;
  else if (savedBand) amount.value = savedBand.mid;

  function render() {
    var principal = Number(amount.value);
    var rate = rates[selectedTerm];
    var monthlyRate = rate / 12;
    var payment = principal * monthlyRate / (1 - Math.pow(1 + monthlyRate,-selectedTerm));
    document.getElementById('amount-value').textContent = money(principal);
    document.getElementById('payment').textContent = money(payment);
    document.getElementById('rate').textContent = (rate * 100).toFixed(1) + '%';
    document.getElementById('total').textContent = money(payment * selectedTerm);
    document.getElementById('interest').textContent = money(payment * selectedTerm - principal);
  }
  amount.addEventListener('input',render);
  terms.forEach(function (button) {
    var term = Number(button.dataset.term);
    button.setAttribute('aria-pressed',String(term === selectedTerm));
    button.addEventListener('click',function () {
      selectedTerm = term;
      terms.forEach(function (item) {
        item.classList.toggle('selected',item === button);
        item.setAttribute('aria-pressed',String(item === button));
      });
      render();
    });
  });
  purposes.forEach(function (button) {
    button.setAttribute('aria-pressed',String(button.classList.contains('selected')));
    button.addEventListener('click',function () {
      purposes.forEach(function (item) {
        item.classList.toggle('selected',item === button);
        item.setAttribute('aria-pressed',String(item === button));
      });
    });
  });
  render();

  function setBand(band) {
    if (!VALID_AMOUNTS.includes(band) || isSubmitting) return;
    selectedAmount = band;
    safeSessionSet(STORAGE_KEY, band);
    $('#summary').textContent = band;
    $('#success-amount').textContent = band;
    $all('[data-band]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.band === band));
    });
  }

  $all('[data-band]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (isSubmitting) return;
      setBand(button.dataset.band);
      if (bandFor(Number(amount.value)).value !== selectedAmount) {
        amount.value = bands.find(function (band) { return band.value === selectedAmount; }).mid;
        amount.dispatchEvent(new Event('input'));
        safeSessionSet(preciseKey, amount.value);
      }
      $('#amount-editor').open = false;
    });
  });

  function changeView(open) {
    $('#calculator').hidden = open;
    $('#application').hidden = !open;
    (open ? $('#form-title') : $('#apply')).focus({preventScroll:true});
    window.scrollTo(0, 0);
    // Preserve the PageView previously sent on navigation between C's two pages.
    pixelsReady.then(function () { trackFbEvent('PageView'); });
  }

  function prepareForm() {
    setBand(bandFor(Number(amount.value)).value);
    safeSessionSet(preciseKey, amount.value);
    $('#amount-editor').open = true;
    if (!metadataPromise) metadataPromise = IS_LOCAL_PREVIEW ? Promise.resolve({}) : collectClientMetadata();
  }

  // Older C campaign links can still start at apply.html?amount=...
  if (!$('#application').hidden) prepareForm();

  $('#apply').addEventListener('click', function () {
    if ($('#calculator').hidden || isSubmitting) return;
    prepareForm();
    changeView(true);
  });

  $('#back').addEventListener('click', function () {
    if (!isSubmitting && !$('#application').hidden) changeView(false);
  });

  var ageInput = $('#age');
  ageInput.addEventListener('input', function () {
    ageInput.value = ageInput.value.replace(/\D/g, '').slice(0, 3);
  });
  ['name', 'age', 'phone'].forEach(function (key) {
    form.elements[key].addEventListener('input', function () {
      form.elements[key].classList.remove('invalid');
      form.querySelector('[data-error-for="' + key + '"]').textContent = '';
    });
  });
  $all('input[name="warning_account"]').forEach(function (input) {
    input.addEventListener('change', function () {
      var blocked = input.checked && input.value === '警示戶';
      submitButton.disabled = isSubmitting || blocked;
      warningHelp.classList.toggle('rejected', blocked);
      warningHelp.textContent = blocked ? '警示戶或告誡戶目前無法送出申請。' : '本服務目前不受理警示戶或告誡戶申請。';
      form.querySelector('[data-error-for="warning_account"]').textContent = '';
    });
  });

  function clearErrors() {
    Array.prototype.forEach.call(form.querySelectorAll('.field-error'), function (element) { element.textContent = ''; });
    Array.prototype.forEach.call(form.querySelectorAll('input.invalid'), function (element) { element.classList.remove('invalid'); });
    formStatus.textContent = '';
  }

  function showFieldError(name, text) {
    var errorElement = form.querySelector('[data-error-for="' + name + '"]');
    var inputElement = form.elements[name];
    if (errorElement) errorElement.textContent = text;
    if (inputElement && inputElement.classList) inputElement.classList.add('invalid');
  }

  function readAndValidate() {
    clearErrors();
    var data = new FormData(form);
    var values = {
      name: String(data.get('name') || '').trim(),
      age: String(data.get('age') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      warningAccount: String(data.get('warning_account') || '')
    };
    var valid = true;
    var ageNumber = Number(values.age);

    if (!values.name) { showFieldError('name', '請填寫姓名。'); valid = false; }
    if (!/^\d{1,3}$/.test(values.age) || ageNumber < 1 || ageNumber > 120) {
      showFieldError('age', '請填寫正確年齡。');
      valid = false;
    }
    if (form.elements.phone && !values.phone) { showFieldError('phone', '請填寫手機號碼。'); valid = false; }
    if (!values.warningAccount) { showFieldError('warning_account', '請選擇是否為警示戶/告誡戶。'); valid = false; }
    if (values.warningAccount === '警示戶') {
      showFieldError('warning_account', '警示戶或告誡戶目前無法辦理。');
      formStatus.textContent = '本服務目前不受理警示戶或告誡戶，資料不會送出。';
      valid = false;
    }
    if (!VALID_AMOUNTS.includes(selectedAmount)) { formStatus.textContent = '請先選擇需求金額。'; valid = false; }

    return valid ? values : null;
  }

  function detectClientDevice(userAgent) {
    var ua = String(userAgent || '');
    if (/iPad|Tablet/i.test(ua)) return '平板';
    if (/iPhone|iPod/i.test(ua)) return '手機（iPhone）';
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? '手機（Android）' : '平板（Android）';
    if (/Windows/i.test(ua)) return '桌機（Windows）';
    if (/Macintosh|Mac OS X/i.test(ua)) return '桌機（macOS）';
    if (/Linux/i.test(ua)) return '桌機（Linux）';
    return '其他設備';
  }

  function detectClientBrowser(userAgent) {
    var ua = String(userAgent || '');
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook 內建瀏覽器';
    if (/Instagram/i.test(ua)) return 'Instagram 內建瀏覽器';
    if (/Line\//i.test(ua)) return 'LINE 內建瀏覽器';
    if (/Edg\//i.test(ua)) return 'Microsoft Edge';
    if (/CriOS\//i.test(ua)) return 'Google Chrome（iOS）';
    if (/Chrome\//i.test(ua)) return 'Google Chrome';
    if (/FxiOS\//i.test(ua)) return 'Firefox（iOS）';
    if (/Firefox\//i.test(ua)) return 'Firefox';
    if (/Safari\//i.test(ua)) return 'Safari';
    return '其他瀏覽器';
  }

  async function collectClientMetadata() {
    var userAgent = navigator.userAgent || '';
    var metadata = {
      ip_address: '',
      device_type: detectClientDevice(userAgent),
      browser_name: detectClientBrowser(userAgent)
    };
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 2500) : null;
    try {
      var response = await fetch('https://api64.ipify.org?format=json', {
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (response.ok) {
        var result = await response.json();
        metadata.ip_address = String(result.ip || '').trim();
      }
    } catch (error) {
      console.warn('IP lookup unavailable', error);
    } finally {
      if (timer) clearTimeout(timer);
    }
    return metadata;
  }

  async function submitLeadPayload(payload) {
    var options = {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(payload)
    };

    var optionalFields = ['traffic_source', 'ip_address', 'device_type', 'browser_name'];
    var response;
    for (var attempt = 0; attempt <= optionalFields.length; attempt += 1) {
      response = await fetch(SUPABASE_URL + '/rest/v1/leads', options);
      if (response.ok) return response;
      var errorText = await response.clone().text();
      var fallback = JSON.parse(options.body);
      var removedField = false;
      optionalFields.forEach(function (field) {
        if (Object.prototype.hasOwnProperty.call(fallback, field) && errorText.includes(field)) {
          delete fallback[field];
          removedField = true;
        }
      });
      if (!removedField) return response;
      options.body = JSON.stringify(fallback);
    }
    return response;
  }

  async function markLineClicked() {
    if (IS_LOCAL_PREVIEW || !window.__lastLeadId) return;
    try {
      await fetch(SUPABASE_URL + '/rest/v1/rpc/mark_line_clicked', {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ lead_id: window.__lastLeadId })
      });
    } catch (error) { /* LINE still opens if click tracking is unavailable */ }
  }

  async function copyApplicantName() {
    var name = submittedApplicantName || String(form.elements.name.value || '').trim();
    if (!name) {
      if (copyLineNameStatus) copyLineNameStatus.textContent = '請先確認姓名後再加入 LINE。';
      return false;
    }

    var copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(name);
        copied = true;
      }
    } catch (error) { /* use the fallback below */ }

    if (!copied) {
      try {
        var textarea = document.createElement('textarea');
        textarea.value = name;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        textarea.remove();
      } catch (error) { copied = false; }
    }

    if (copyLineNameStatus) {
      copyLineNameStatus.textContent = copied
        ? '姓名已複製，進入 LINE 後貼上並發送。'
        : '請進入 LINE 後手動輸入並發送上方姓名。';
    }
    return copied;
  }

  $('#copy-line-name-button').addEventListener('click', copyApplicantName);

  if (lineButton) {
    lineButton.addEventListener('click', function () {
      copyApplicantName();
      markLineClicked();
    });
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (submitButton.disabled || isSubmitting || $('#application').hidden) return;
    var values = readAndValidate();
    if (!values) {
      var invalid = form.querySelector('input.invalid') || form.querySelector('input[name="warning_account"]');
      if (invalid) invalid.focus();
      return;
    }
    isSubmitting = true;
    form.inert = true;
    form.setAttribute('aria-busy', 'true');
    $('#back').disabled = true;

    submitButton.disabled = true;
    submitButton.textContent = '資料送出中，請稍候';
    formStatus.textContent = '';

    var source = new URL(window.location.href);
    source.search = getTrackingParams().toString();
    source.hash = '';
    var clientMetadata = await metadataPromise;
    var payload = {
      id: createLeadId(),
      name: values.name,
      age: values.age,
      city: '',
      id_number: '',
      phone: values.phone,
      line_id: '',
      q1_existing_loan: '',
      q2_bank_status: values.warningAccount,
      q3_amount_needed: selectedAmount,
      q4_foreign_currency_account: '',
      source_url: source.href,
      traffic_source: getTrafficSource() || null,
      user_agent: navigator.userAgent,
      ip_address: clientMetadata.ip_address,
      device_type: clientMetadata.device_type,
      browser_name: clientMetadata.browser_name,
      business_type: 'loan',
      landing_variant: LANDING_VARIANT
    };

    try {
      var response = IS_LOCAL_PREVIEW ? {ok:true} : await submitLeadPayload(payload);
      if (!response.ok) throw new Error('Submission failed: ' + response.status);
      window.__lastLeadId = payload.id;
      submittedApplicantName = values.name;
      if (lineNameToSend) lineNameToSend.textContent = submittedApplicantName;
      if (copyLineNameStatus) copyLineNameStatus.textContent = '點擊下方按鈕會先複製姓名，再開啟 LINE。';
      pixelsReady.then(function () {
        trackFbEvent('CompleteRegistration', {
          content_name: 'D項目' + LANDING_VARIANT + '版本',
          status: 'submitted'
        });
        trackFbEvent('Lead', {
          content_name: 'D項目' + LANDING_VARIANT + '版本',
          content_category: '貸款申請',
          value: 0,
          currency: 'TWD'
        });
      });
      $('#application').hidden = true;
      var successPanel = $('#success');
      successPanel.hidden = false;
      successPanel.focus({ preventScroll: true });
      successPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      console.warn('Lead submission failed', error);
      formStatus.textContent = '資料暫時無法送出，請稍後再試。你已填寫的內容仍保留在頁面中。';
      isSubmitting = false;
      form.inert = false;
      $('#back').disabled = false;
      form.setAttribute('aria-busy', 'false');
      submitButton.disabled = false;
      submitButton.textContent = '重新送出資料';
    }
  });
})();
