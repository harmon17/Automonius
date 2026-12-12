/* AutoTest Report UI v1 — Shared Foundation (AngularJS 1.x compatible, offline file:// safe) */
(function (global) {
  'use strict';

  var CONFIG = {
    HISTORY_ENABLED: false,
    UI_VERSION: '1.0.0',
    STORAGE_THEME_KEY: 'autotest.report.theme',
    STORAGE_SIDEBAR_KEY: 'autotest.report.sidebarCollapsed',
    STORAGE_DENSITY_KEY: 'autotest.report.density'
  };

  /* -------------------------------------------------------------------------
   * Safe Storage & Theme Management (Light / Dark / System; default System)
   * Note: Ignores DATA.theme for colors per spec while accepting it safely.
   * ----------------------------------------------------------------------- */
  function safeStorageGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, val);
      }
    } catch (e) {
      // Ignore storage quota or sandboxed file:// restrictions
    }
  }

  var systemMql = (function () {
    try {
      return global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;
    } catch (e) {
      return null;
    }
  })();

  function getSavedThemeMode() {
    var saved = safeStorageGet(CONFIG.STORAGE_THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
    return 'system';
  }

  function resolveIsDark(mode) {
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return systemMql ? !!systemMql.matches : false;
  }

  function applyTheme(mode, persist) {
    var normalized = (mode === 'light' || mode === 'dark' || mode === 'system') ? mode : 'system';
    if (persist) {
      safeStorageSet(CONFIG.STORAGE_THEME_KEY, normalized);
    }
    var useDark = resolveIsDark(normalized);
    var root = document.documentElement;
    root.classList.toggle('dark', useDark);
    root.setAttribute('data-theme', useDark ? 'dark' : 'light');
    root.setAttribute('data-theme-mode', normalized);
    return { mode: normalized, isDark: useDark };
  }

  if (systemMql) {
    var onSystemChange = function () {
      if (getSavedThemeMode() === 'system') {
        applyTheme('system', false);
        if (typeof global.dispatchEvent === 'function') {
          try {
            global.dispatchEvent(new CustomEvent('autotest:themechange', { detail: { mode: 'system', isDark: resolveIsDark('system') } }));
          } catch (e) {}
        }
      }
    };
    if (typeof systemMql.addEventListener === 'function') {
      systemMql.addEventListener('change', onSystemChange);
    } else if (typeof systemMql.addListener === 'function') {
      systemMql.addListener(onSystemChange);
    }
  }

  /* -------------------------------------------------------------------------
   * Unified Status Mapping (PASS, PASSNS, DONE, COMPLETE, FAIL, FAILNS,
   * SCREENSHOT, DEBUG, WARNING)
   * ----------------------------------------------------------------------- */
  var STATUS_TABLE = {
    PASS: {
      bucket: 'PASS',
      label: 'PASS',
      pillClass: 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
      barClass: 'bg-light-success dark:bg-dark-success',
      icon: 'check',
      isFail: false,
      isPassStep: true
    },
    PASSNS: {
      bucket: 'PASS',
      label: 'PASS',
      pillClass: 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
      barClass: 'bg-light-success dark:bg-dark-success',
      icon: 'check',
      isFail: false,
      isPassStep: true
    },
    COMPLETE: {
      bucket: 'COMPLETE',
      label: 'COMPLETE',
      pillClass: 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
      barClass: 'bg-light-success dark:bg-dark-success',
      icon: 'check',
      isFail: false,
      isPassStep: true
    },
    DONE: {
      bucket: 'DONE',
      label: 'DONE',
      pillClass: 'bg-light-info-container dark:bg-dark-info-container text-light-on-info-container dark:text-dark-on-info-container',
      barClass: 'bg-light-info dark:bg-dark-info opacity-60',
      icon: null,
      isFail: false,
      isPassStep: true
    },
    SCREENSHOT: {
      bucket: 'SCREENSHOT',
      label: 'SCREENSHOT',
      pillClass: 'bg-light-info-container dark:bg-dark-info-container text-light-on-info-container dark:text-dark-on-info-container',
      barClass: 'bg-light-info dark:bg-dark-info opacity-60',
      icon: 'camera',
      isFail: false,
      isPassStep: true
    },
    DEBUG: {
      bucket: 'DEBUG',
      label: 'DEBUG',
      pillClass: 'bg-light-info-container dark:bg-dark-info-container text-light-on-info-container dark:text-dark-on-info-container',
      barClass: 'bg-light-info dark:bg-dark-info opacity-60',
      icon: 'info',
      isFail: false,
      isPassStep: false
    },
    WARNING: {
      bucket: 'WARNING',
      label: 'WARNING',
      pillClass: 'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container',
      barClass: 'bg-light-warning dark:bg-dark-warning',
      icon: 'alert-triangle',
      isFail: false,
      isPassStep: false
    },
    FAIL: {
      bucket: 'FAIL',
      label: 'FAIL',
      pillClass: 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
      barClass: 'bg-light-error dark:bg-dark-error',
      icon: 'x',
      isFail: true,
      isPassStep: false
    },
    FAILNS: {
      bucket: 'FAIL',
      label: 'FAIL',
      pillClass: 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
      barClass: 'bg-light-error dark:bg-dark-error',
      icon: 'x',
      isFail: true,
      isPassStep: false
    }
  };

  function getStatusMeta(status) {
    var key = String(status || '').trim().toUpperCase();
    return STATUS_TABLE[key] || {
      bucket: key || 'DONE',
      label: key || 'UNKNOWN',
      pillClass: 'bg-light-info-container dark:bg-dark-info-container text-light-on-info-container dark:text-dark-on-info-container',
      barClass: 'bg-light-info dark:bg-dark-info opacity-60',
      icon: null,
      isFail: false,
      isPassStep: false
    };
  }

  /* -------------------------------------------------------------------------
   * Safe Text & Secret Masking
   * ----------------------------------------------------------------------- */
  function normalizeDescription(raw) {
    if (raw === null || raw === undefined) return '';
    return String(raw)
      .replace(/#CTAG/g, '')
      .replace(/<br\s*\/?>/gi, '\n');
  }

  function formatPlatformDisplay(platform, consoleOsName) {
    if (consoleOsName) return String(consoleOsName);
    var p = String(platform || '').trim();
    if (!p) return 'N/A';
    if (p.toUpperCase() === 'XP') return 'Windows';
    return p;
  }

  function maskTokenTail(val) {
    var str = String(val || '');
    if (!str) return str;
    if (str.length < 16) return '••••••••••••••••'.slice(0, Math.max(8, str.length));
    return '••••••••••••••••••••' + str.slice(-4);
  }

  function maskSecrets(text, enabled) {
    if (!enabled || !text) return text || '';
    var out = String(text);
    // Authorization=Bearer <token> or Authorization: Bearer <token>
    out = out.replace(/(Bearer\s+)([^\s,;'"}\]]+)/gi, function (_, prefix, tok) {
      return prefix + maskTokenTail(tok);
    });
    out = out.replace(/(Basic\s+)([^\s,;'"}\]]+)/gi, function (_, prefix, tok) {
      return prefix + maskTokenTail(tok);
    });
    // Raw JWT tokens (header.payload.signature)
    out = out.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/g, function (jwt) {
      return maskTokenTail(jwt);
    });
    // Entered Text '<secret>' on '<PasswordInput>'
    out = out.replace(/(Entered\s+Text\s+')([^']+)('\s+on\s+'[^']*(?:password|passwd|secret|token|pin|auth)[^']*')/gi, function (_, p1, val, p3) {
      return p1 + maskTokenTail(val) + p3;
    });
    // Variable %badToken% added with value <secret> & Adding to runTimeVars %badToken%:<secret>
    out = out.replace(/(Variable\s+%[^%]*(?:password|passwd|secret|token|auth|api_?key|pin)[^%]*%\s+added\s+with\s+value\s+)([^\s\r\n]+)/gi, function (_, p1, val) {
      return p1 + maskTokenTail(val);
    });
    out = out.replace(/(Adding\s+to\s+runTimeVars\s+%[^%]*(?:password|passwd|secret|token|auth|api_?key|pin)[^%]*%\s*:\s*)([^\s\r\n]+)/gi, function (_, p1, val) {
      return p1 + maskTokenTail(val);
    });
    out = out.replace(/(%[^%]*(?:password|passwd|secret|token|auth|api_?key|pin)[^%]*%\s+changed\s+to\s+)([^\s\r\n]+)/gi, function (_, p1, val) {
      return p1 + maskTokenTail(val);
    });
    // password / secret / token / apiKey in JSON or key=value pairs
    out = out.replace(/("(?:password|passwd|secret|token|authToken|accessToken|refreshToken|apiKey|api_key|authorization)"\s*:\s*")([^"]*)(")/gi, function (_, p1, val, p3) {
      return p1 + maskTokenTail(val) + p3;
    });
    out = out.replace(/(\b(?:password|passwd|secret|token|api_key|apikey)\s*[=:]\s*)([^\s,;'"}\]]+)/gi, function (_, p1, val) {
      return p1 + maskTokenTail(val);
    });
    return out;
  }

  /* -------------------------------------------------------------------------
   * Duration, Step Traversal & API Metadata Parsing
   * ----------------------------------------------------------------------- */
  var HTTP_ACTIONS = {
    postRestRequest: 'POST',
    putRestRequest: 'PUT',
    getRestRequest: 'GET',
    deleteRestRequest: 'DELETE',
    postSoapRequest: 'POST'
  };

  var HTTP_STATUS_TEXT = {
    200: 'OK',
    201: 'Created',
    202: 'Accepted',
    204: 'No Content',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
    504: 'Gateway Timeout'
  };

  function parseDurationMs(exeTime) {
    if (!exeTime) return 0;
    var parts = String(exeTime).trim().split(':');
    if (parts.length !== 3) return 0;
    var h = parseInt(parts[0], 10) || 0;
    var m = parseInt(parts[1], 10) || 0;
    var s = parseFloat(parts[2]) || 0;
    return ((h * 3600) + (m * 60) + s) * 1000;
  }

  function formatSecondsShort(ms) {
    if (!ms || ms < 0) return '0.0s';
    var sec = ms / 1000;
    if (sec < 60) return sec.toFixed(1) + 's';
    var mins = Math.floor(sec / 60);
    var rem = (sec % 60).toFixed(0);
    return mins + 'm ' + rem + 's';
  }

  function shortTime(tStamp) {
    if (!tStamp) return '';
    var s = String(tStamp).trim();
    var idx = s.indexOf(' ');
    return idx !== -1 ? s.slice(idx + 1) : s;
  }

  function extractUrlPath(urlStr) {
    if (!urlStr) return '';
    try {
      var m = String(urlStr).match(/^https?:\/\/[^/]+(\/.*)?$/i);
      return m ? (m[1] || '/') : urlStr;
    } catch (e) {
      return urlStr;
    }
  }

  function isApiStepData(d) {
    if (!d) return false;
    var link = String(d.link || '').replace(/\\/g, '/');
    if (link === '/webservice' || link.indexOf('/webservice') !== -1) return true;
    var act = String(d.action || d.stepName || '');
    return !!HTTP_ACTIONS[act];
  }

  function parseApiDescription(desc) {
    var text = normalizeDescription(desc);
    var latencyMatch = text.match(/\[\s*(\d+)\s*ms\s*\]/i);
    var statusMatch = text.match(/Status\s*code\s*:\s*(\d{3})/i) || text.match(/HTTP\s+response\s+code:\s*(\d{3})/i);
    var code = statusMatch ? parseInt(statusMatch[1], 10) : null;
    return {
      latencyMs: latencyMatch ? parseInt(latencyMatch[1], 10) : null,
      statusCode: code,
      statusText: code ? (HTTP_STATUS_TEXT[code] || '') : ''
    };
  }

  function computeMedian(values) {
    if (!values || !values.length) return null;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) return sorted[mid];
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  function flattenExecutionSteps(exe) {
    var flat = [];
    var currentEndpoint = '';
    var currentHeaders = [];
    var storedVars = [];

    function walk(node, iterName, reusableTrail) {
      if (!node) return;
      if (node.type === 'iteration') {
        currentEndpoint = '';
        currentHeaders = [];
        (node.data || []).forEach(function (child) {
          walk(child, node.name || iterName, []);
        });
        return;
      }
      if (node.type === 'reusable') {
        var nextTrail = reusableTrail.concat([node.name || 'Reusable']);
        (node.data || []).forEach(function (child) {
          walk(child, iterName, nextTrail);
        });
        return;
      }
      if (node.type === 'step' && node.data) {
        var d = node.data;
        var act = String(d.action || d.stepName || '');
        var rawDesc = normalizeDescription(d.description);

        // Track connection state for API context reconstruction
        if (act === 'setEndPoint') {
          var epMatch = rawDesc.match(/End\s*point\s*set\s*:\s*(.+)$/i);
          if (epMatch) currentEndpoint = epMatch[1].trim();
        } else if (act === 'addHeader') {
          var hdMatch = rawDesc.match(/Header\s*added\s+(.+)$/i);
          if (hdMatch) {
            var kv = hdMatch[1];
            var eqIdx = kv.indexOf('=');
            if (eqIdx > 0) {
              currentHeaders.push({ name: kv.slice(0, eqIdx).trim(), value: kv.slice(eqIdx + 1).trim() });
            }
          }
        } else if (act === 'setBasicAuthorization') {
          currentHeaders.push({ name: 'Authorization', value: 'Basic ••••••••' });
        } else if (act === 'AddVar' || act === 'addVar') {
          var vMatch = rawDesc.match(/Variable\s+(%[^%]+%)\s+added\s+with\s+value\s+(.+)$/i);
          if (vMatch) storedVars.push({ name: vMatch[1], value: vMatch[2] });
        } else if (act === 'storeJSONelementInDataSheet') {
          var dsMatch = rawDesc.match(/Element\s+text\s+\[([^\]]+)\]\s+is\s+stored\s+in\s+(\S+)/i);
          if (dsMatch) storedVars.push({ name: dsMatch[2], value: dsMatch[1] });
        } else if (act === 'storeJSONelement' || act === 'storeXMLelement') {
          storedVars.push({ name: '%token%', value: '' });
        }

        var isApi = isApiStepData(d);
        var apiMeta = null;
        if (isApi) {
          var parsed = parseApiDescription(rawDesc);
          var method = HTTP_ACTIONS[act] || 'GET';
          apiMeta = {
            method: method,
            endpoint: currentEndpoint,
            path: extractUrlPath(currentEndpoint),
            headers: currentHeaders.slice(),
            latencyMs: parsed.latencyMs,
            statusCode: parsed.statusCode,
            statusText: parsed.statusText,
            hasRequestFile: (method === 'POST' || method === 'PUT')
          };
        }

        if (act === 'closeConnection') {
          currentEndpoint = '';
          currentHeaders = [];
        }

        flat.push({
          iteration: iterName || 'Iteration_1',
          reusableTrail: reusableTrail,
          designName: node.name || '',
          stepno: d.stepno,
          stepName: d.stepName || act,
          action: act,
          rawDescription: rawDesc,
          status: d.status || 'DONE',
          statusMeta: getStatusMeta(d.status),
          tStamp: d.tStamp || '',
          shortTime: shortTime(d.tStamp),
          link: d.link || '',
          objects: d.objects || '',
          expected: d.expected || '',
          actual: d.actual || '',
          comparison: d.comparison || '',
          isApi: isApi,
          api: apiMeta,
          storedVarsSnapshot: storedVars.slice()
        });
      }
    }

    (exe && exe.STEPS ? exe.STEPS : []).forEach(function (iter) {
      walk(iter, iter.name || 'Iteration_1', []);
    });

    return flat;
  }

  function computeExecutionStats(exe) {
    var steps = flattenExecutionSteps(exe);
    var counts = {
      total: steps.length,
      PASS: 0,
      COMPLETE: 0,
      DONE: 0,
      SCREENSHOT: 0,
      DEBUG: 0,
      WARNING: 0,
      FAIL: 0,
      apiCount: 0,
      latencies: []
    };
    var failures = [];

    steps.forEach(function (s) {
      var b = s.statusMeta.bucket;
      if (counts[b] !== undefined) counts[b]++;
      if (s.isApi) {
        counts.apiCount++;
        if (s.api && typeof s.api.latencyMs === 'number') {
          counts.latencies.push(s.api.latencyMs);
        }
      }
      if (s.statusMeta.isFail) {
        failures.push(s);
      } else if (s.statusMeta.bucket === 'DEBUG' && (s.isApi || /error|exception|returned http response code/i.test(s.rawDescription))) {
        failures.push(s);
      }
    });

    var passedSteps = counts.PASS + counts.COMPLETE + counts.DONE + counts.SCREENSHOT;
    var failedSteps = counts.FAIL + (counts.FAIL === 0 && String(exe && exe.status).toUpperCase() === 'FAIL' ? counts.DEBUG : 0);
    var computedStatus = (failedSteps > 0 || String(exe && exe.status).toUpperCase() === 'FAIL' || counts.total === 0)
      ? 'FAIL'
      : 'PASS';

    return {
      steps: steps,
      counts: counts,
      passedSteps: passedSteps,
      failedSteps: failedSteps,
      failures: failures,
      computedStatus: computedStatus
    };
  }

  /* -------------------------------------------------------------------------
   * Companion JS / HTTP Fetch Loader for file:// & http(s)://
   * ----------------------------------------------------------------------- */
  function isFileProtocol() {
    return global.location && global.location.protocol === 'file:';
  }

  function loadCompanionText(companionValue, httpUrl) {
    if (companionValue !== undefined && companionValue !== null) {
      if (typeof companionValue === 'object' && companionValue.content !== undefined) {
        return Promise.resolve({
          ok: true,
          content: companionValue.content || '',
          truncated: !!companionValue.truncated,
          source: 'companion-js'
        });
      }
      return Promise.resolve({
        ok: true,
        content: String(companionValue),
        truncated: false,
        source: 'companion-js'
      });
    }

    if (!isFileProtocol() && typeof global.fetch === 'function' && httpUrl) {
      return global.fetch(httpUrl, { cache: 'no-store' })
        .then(function (resp) {
          if (!resp.ok) {
            return { ok: false, reason: 'missing', status: resp.status };
          }
          return resp.text().then(function (txt) {
            return { ok: true, content: txt, truncated: false, source: 'fetch' };
          });
        })
        .catch(function () {
          return { ok: false, reason: 'fetch-error' };
        });
    }

    return Promise.resolve({
      ok: false,
      reason: isFileProtocol() ? 'file-protocol-no-companion' : 'missing'
    });
  }

  function sanitizeLinkPath(link) {
    return String(link || '').replace(/\\/g, '/').replace(/^\/+/, '');
  }

  function parseQueryParams() {
    var params = {};
    var query = (global.location && global.location.search) ? global.location.search.substring(1) : '';
    var pl = /\+/g;
    var re = /([^&=]+)=?([^&]*)/g;
    var decode = function (s) {
      try {
        return decodeURIComponent(s.replace(pl, ' '));
      } catch (e) {
        return s;
      }
    };
    var m;
    while ((m = re.exec(query)) !== null) {
      params[decode(m[1])] = decode(m[2]);
    }
    return params;
  }

  global.AUTOTEST_CONFIG = CONFIG;
  global.ATStorage = { get: safeStorageGet, set: safeStorageSet };
  global.ATTheme = {
    getMode: getSavedThemeMode,
    resolveIsDark: resolveIsDark,
    apply: applyTheme
  };
  global.ATStatus = {
    getMeta: getStatusMeta,
    TABLE: STATUS_TABLE
  };
  global.ATText = {
    normalizeDescription: normalizeDescription,
    formatPlatformDisplay: formatPlatformDisplay,
    maskSecrets: maskSecrets,
    maskTokenTail: maskTokenTail
  };
  global.ATMetrics = {
    parseDurationMs: parseDurationMs,
    formatSecondsShort: formatSecondsShort,
    shortTime: shortTime,
    extractUrlPath: extractUrlPath,
    isApiStepData: isApiStepData,
    parseApiDescription: parseApiDescription,
    computeMedian: computeMedian,
    flattenExecutionSteps: flattenExecutionSteps,
    computeExecutionStats: computeExecutionStats,
    HTTP_STATUS_TEXT: HTTP_STATUS_TEXT
  };
  /* -------------------------------------------------------------------------
   * API Payload Formatter, Secret Header/JSON Masking, cURL & Download Helpers
   * ----------------------------------------------------------------------- */
  var SECRET_KEY_RE = /^(?:authorization|proxy-authorization|cookie|set-cookie|x-api-key|api[-_]?key|password|passwd|secret|token|auth[-_]?token|access[-_]?token|refresh[-_]?token|credential|bearer)$/i;

  function isSecretKey(key) {
    if (!key) return false;
    var k = String(key).trim();
    return SECRET_KEY_RE.test(k) || /(?:password|secret|token|api[_-]?key|authorization)/i.test(k);
  }

  function maskHeaderValue(name, value, maskOn) {
    if (!maskOn) return String(value || '');
    var val = String(value || '');
    if (!isSecretKey(name)) return val;
    var bearerMatch = val.match(/^((?:Bearer|Basic|Token)\s+)(.+)$/i);
    if (bearerMatch) return bearerMatch[1] + maskTokenTail(bearerMatch[2]);
    return maskTokenTail(val);
  }

  function utf8ByteSize(str) {
    if (!str) return 0;
    try {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
    } catch (e) {}
    return String(str).length;
  }

  function formatBytes(bytes) {
    var b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(2) + ' KB';
    return (b / 1048576).toFixed(2) + ' MB';
  }

  function splitLineSegments(lineText, maskOn, highlightVars, storedVars, searchQuery) {
    var text = String(lineText || '');
    if (!text) return [{ text: ' ', type: 'plain' }];
    var tokens = [];
    if (highlightVars) {
      // Match %var% placeholders and known stored var values (>= 4 chars)
      var patterns = ['%[A-Za-z0-9_.:-]+%'];
      (storedVars || []).forEach(function (sv) {
        if (sv && sv.value && sv.value.length >= 4 && !maskOn) {
          patterns.push(sv.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        } else if (sv && sv.value && sv.value.length >= 4 && maskOn && !/password|token|secret|auth|key/i.test(sv.name || '')) {
          patterns.push(sv.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        }
      });
      var varMap = {};
      (storedVars || []).forEach(function (sv) {
        if (sv && sv.value) varMap[sv.value] = sv.name;
      });
      var re = new RegExp('(' + patterns.join('|') + ')', 'g');
      var last = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) tokens.push({ text: text.slice(last, m.index), type: 'plain' });
        var matched = m[0];
        var label = /^%.*%$/.test(matched) ? matched : (varMap[matched] || '');
        tokens.push({ text: matched, type: 'var', varLabel: label });
        last = re.lastIndex;
      }
      if (last < text.length) tokens.push({ text: text.slice(last), type: 'plain' });
    } else {
      tokens.push({ text: text, type: 'plain' });
    }

    var q = String(searchQuery || '').trim();
    if (!q) return tokens;

    var qRe = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    var finalTokens = [];
    tokens.forEach(function (tok) {
      if (tok.type !== 'plain') {
        finalTokens.push(tok);
        return;
      }
      var lastIdx = 0;
      var sm;
      qRe.lastIndex = 0;
      while ((sm = qRe.exec(tok.text)) !== null) {
        if (sm.index > lastIdx) finalTokens.push({ text: tok.text.slice(lastIdx, sm.index), type: 'plain' });
        finalTokens.push({ text: sm[0], type: 'match' });
        lastIdx = qRe.lastIndex;
      }
      if (lastIdx < tok.text.length) finalTokens.push({ text: tok.text.slice(lastIdx), type: 'plain' });
    });
    return finalTokens.length ? finalTokens : [{ text: text, type: 'plain' }];
  }

  function buildJsonASTLines(value, maskOn, maxLines) {
    var lines = [];
    var limitHit = false;

    function pushLine(line) {
      if (lines.length >= maxLines) {
        limitHit = true;
        return false;
      }
      lines.push(line);
      return true;
    }

    function walk(val, indent, keyPrefix, trailingComma, forceMask) {
      if (limitHit) return;
      var pad = '';
      for (var s = 0; s < indent; s++) pad += '  ';
      var prefix = keyPrefix !== null ? (JSON.stringify(keyPrefix) + ': ') : '';

      if (val !== null && typeof val === 'object') {
        var isArr = Array.isArray(val);
        var keys = isArr ? val : Object.keys(val);
        if (keys.length === 0) {
          pushLine({ indent: pad, text: pad + prefix + (isArr ? '[]' : '{}') + trailingComma });
          return;
        }
        var openIdx = lines.length;
        var summary = isArr ? ('[ ' + keys.length + (keys.length === 1 ? ' item ]' : ' items ]')) : ('{ ' + keys.length + (keys.length === 1 ? ' key }' : ' keys }'));
        if (!pushLine({
          indent: pad,
          text: pad + prefix + (isArr ? '[' : '{'),
          collapsedText: pad + prefix + summary + trailingComma,
          collapsible: true,
          openLineNo: openIdx + 1,
          closeLineNo: openIdx + 1
        })) return;

        for (var i = 0; i < keys.length; i++) {
          if (limitHit) break;
          var comma = i < keys.length - 1 ? ',' : '';
          if (isArr) {
            walk(val[i], indent + 1, null, comma, forceMask);
          } else {
            var k = keys[i];
            walk(val[k], indent + 1, k, comma, isSecretKey(k));
          }
        }
        var closeIdx = lines.length;
        lines[openIdx].closeLineNo = closeIdx + 1;
        pushLine({ indent: pad, text: pad + (isArr ? ']' : '}') + trailingComma });
      } else {
        var renderedVal;
        if (typeof val === 'string' && maskOn && (forceMask || /^Bearer\s+/i.test(val) || /^eyJ[A-Za-z0-9_-]{8,}\./.test(val))) {
          var bm = val.match(/^((?:Bearer|Basic|Token)\s+)(.+)$/i);
          var masked = bm ? (bm[1] + maskTokenTail(bm[2])) : maskTokenTail(val);
          renderedVal = JSON.stringify(masked);
        } else {
          renderedVal = JSON.stringify(val);
        }
        pushLine({ indent: pad, text: pad + prefix + renderedVal + trailingComma });
      }
    }

    walk(value, 0, null, '', false);
    return { lines: lines, astTruncated: limitHit };
  }

  function buildPayloadView(rawText, options) {
    var opts = options || {};
    var text = rawText === null || rawText === undefined ? '' : String(rawText);
    var totalBytes = utf8ByteSize(text);
    var showFull = !!opts.showFull;
    var prettyMode = opts.prettyMode !== false;
    var maskOn = opts.maskSecrets !== false;
    var highlightVars = !!opts.highlightVars;
    var searchQuery = opts.searchQuery || '';
    var storedVars = opts.storedVars || [];

    if (!text) {
      return {
        isEmpty: true,
        isJson: false,
        totalBytes: 0,
        sizeText: '0 B',
        lines: [],
        matchCount: 0,
        displayTruncated: false
      };
    }

    var MAX_SAFE_CHARS = 180000;
    var MAX_SAFE_LINES = 2000;
    var displayTruncated = false;
    var workText = text;
    if (!showFull && workText.length > MAX_SAFE_CHARS) {
      workText = workText.slice(0, MAX_SAFE_CHARS);
      displayTruncated = true;
    }

    var isJson = false;
    var parsedJson = null;
    if (!displayTruncated || workText.length <= MAX_SAFE_CHARS) {
      var trimmed = workText.trim();
      if ((trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[')) {
        try {
          parsedJson = JSON.parse(trimmed);
          isJson = true;
        } catch (e) {
          isJson = false;
        }
      }
    }

    var rawLines = [];
    if (isJson && prettyMode) {
      var ast = buildJsonASTLines(parsedJson, maskOn, showFull ? 50000 : MAX_SAFE_LINES);
      rawLines = ast.lines;
      if (ast.astTruncated) displayTruncated = true;
    } else {
      var splitLines = workText.split(/\r?\n/);
      if (!showFull && splitLines.length > MAX_SAFE_LINES) {
        splitLines = splitLines.slice(0, MAX_SAFE_LINES);
        displayTruncated = true;
      }
      rawLines = splitLines.map(function (ln) {
        return { text: maskOn ? maskSecrets(ln, true) : ln, collapsible: false };
      });
    }

    var matchCount = 0;
    var outLines = rawLines.map(function (item, idx) {
      var lineNo = idx + 1;
      var segs = splitLineSegments(item.text, maskOn, highlightVars, storedVars, searchQuery);
      var hasSearchHit = false;
      segs.forEach(function (s) {
        if (s.type === 'match') {
          matchCount++;
          hasSearchHit = true;
        }
      });
      var collapsedSegs = item.collapsedText
        ? splitLineSegments(item.collapsedText, maskOn, highlightVars, storedVars, searchQuery)
        : null;
      return {
        lineNo: lineNo,
        text: item.text,
        collapsible: !!item.collapsible,
        openLineNo: item.openLineNo || lineNo,
        closeLineNo: item.closeLineNo || lineNo,
        segments: segs,
        collapsedSegments: collapsedSegs,
        hasSearchHit: hasSearchHit
      };
    });

    return {
      isEmpty: false,
      isJson: isJson,
      totalBytes: totalBytes,
      sizeText: formatBytes(totalBytes),
      lines: outLines,
      matchCount: matchCount,
      displayTruncated: displayTruncated
    };
  }

  function buildCurlCommand(step, requestBodyText, maskOn) {
    if (!step || !step.api) return '';
    var api = step.api;
    var parts = ['curl -X ' + (api.method || 'GET') + " '" + String(api.endpoint || '').replace(/'/g, "'\\''") + "'"];
    (api.headers || []).forEach(function (h) {
      var val = maskHeaderValue(h.name, h.value, maskOn);
      parts.push("  -H '" + h.name + ': ' + String(val).replace(/'/g, "'\\''") + "'");
    });
    if (requestBodyText && (api.method === 'POST' || api.method === 'PUT')) {
      var body = maskOn ? maskSecrets(requestBodyText, true) : requestBodyText;
      parts.push("  -d '" + String(body).replace(/'/g, "'\\''") + "'");
    }
    return parts.join(' \\\n');
  }

  function parseGalenObjects(rawObjects) {
    if (!rawObjects) return [];
    try {
      var arr = typeof rawObjects === 'string' ? JSON.parse(rawObjects) : rawObjects;
      if (!Array.isArray(arr)) return [];
      return arr.map(function (item) {
        var area = [];
        try {
          area = typeof item.area === 'string' ? JSON.parse(item.area) : (Array.isArray(item.area) ? item.area : []);
        } catch (e) {}
        return {
          name: item.name || 'Object',
          x: area[0] || 0,
          y: area[1] || 0,
          w: area[2] || 0,
          h: area[3] || 0
        };
      });
    } catch (e) {
      return [];
    }
  }

  function copyText(text) {
    if (text === undefined || text === null) return Promise.resolve(false);
    var str = String(text);
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
      return global.navigator.clipboard.writeText(str).then(function () { return true; }).catch(function () {
        return fallbackCopyText(str);
      });
    }
    return Promise.resolve(fallbackCopyText(str));
  }

  function fallbackCopyText(str) {
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function downloadTextFile(filename, text) {
    try {
      var blob = new Blob([String(text || '')], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename || 'payload.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}
  }

  global.ATPayload = {
    loadCompanionText: loadCompanionText,
    sanitizeLinkPath: sanitizeLinkPath,
    isFileProtocol: isFileProtocol,
    isSecretKey: isSecretKey,
    maskHeaderValue: maskHeaderValue,
    formatBytes: formatBytes,
    utf8ByteSize: utf8ByteSize,
    buildPayloadView: buildPayloadView,
    buildCurlCommand: buildCurlCommand,
    parseGalenObjects: parseGalenObjects,
    copyText: copyText,
    downloadTextFile: downloadTextFile
  };
  global.ATQuery = {
    parse: parseQueryParams
  };
})(window);
