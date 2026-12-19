/* AutoTest Report UI v1 — Console Log Viewer AngularJS Controller */
(function (global) {
  'use strict';

  var app = angular.module('consoleReport', []);

  app.config(['$compileProvider', function ($compileProvider) {
    $compileProvider.aHrefSanitizationWhitelist(/^\s*(https?|local|data|file):/);
  }]);

  app.controller('ConsoleLogCtrl', ['$scope', '$window', '$timeout', function ($scope, $window, $timeout) {
    var rawData = global.DATA || { EXECUTIONS: [] };
    var params = global.ATQuery.parse();

    $scope.HISTORY_ENABLED = !!(global.AUTOTEST_CONFIG && global.AUTOTEST_CONFIG.HISTORY_ENABLED);
    $scope.DetailsMeta = rawData;
    $scope.RunTitle = (rawData.releaseName && rawData.testsetName)
      ? (rawData.releaseName + ' : ' + rawData.testsetName)
      : (rawData.testsetName || rawData.projectName || 'Run Summary');
    $scope.perfReport = !!rawData.perfReport;
    $scope.axeReport = !!rawData.axeReport;
    $scope.bddReport = !!rawData.bddReport;
    $scope.bddHref = rawData.bddLink || 'cucumber-html-reports/overview-features.html';

    // Default test-case backlink
    var firstExec = (rawData.EXECUTIONS && rawData.EXECUTIONS[0]) || null;
    $scope.targetSC = params.SC || (firstExec && firstExec.scenarioName) || '';
    $scope.targetTC = params.TC || (firstExec && firstExec.testcaseName) || '';
    $scope.detailHref = ($scope.targetSC && $scope.targetTC)
      ? ('detailed.html?SC=' + encodeURIComponent($scope.targetSC) + '&TC=' + encodeURIComponent($scope.targetTC))
      : 'detailed.html';

    // Theme & Sidebar state
    $scope.themeMode = global.ATTheme.getMode();
    $scope.themeMenuOpen = false;
    $scope.setThemeMode = function (mode) {
      var res = global.ATTheme.apply(mode, true);
      $scope.themeMode = res.mode;
      $scope.themeMenuOpen = false;
    };

    $scope.sidebarCollapsed = global.ATStorage.get(global.AUTOTEST_CONFIG.STORAGE_SIDEBAR_KEY) === '1';
    $scope.toggleSidebar = function () {
      $scope.sidebarCollapsed = !$scope.sidebarCollapsed;
      global.ATStorage.set(global.AUTOTEST_CONFIG.STORAGE_SIDEBAR_KEY, $scope.sidebarCollapsed ? '1' : '0');
    };

    // Determine which log file to display: ?log=logs/<SC>_<TC>.txt or console.txt
    var requestedLog = params.log ? global.ATPayload.sanitizeLinkPath(params.log) : 'console.txt';
    var isTcLog = /^logs\/.+\.txt$/i.test(requestedLog);
    $scope.logPath = isTcLog ? requestedLog : 'console.txt';
    $scope.isTcLog = isTcLog;
    $scope.fullConsoleHref = 'console.html';
    $scope.tcLogHref = ($scope.targetSC && $scope.targetTC)
      ? ('console.html?log=' + encodeURIComponent('logs/' + $scope.targetSC + '_' + $scope.targetTC + '.txt') + '&SC=' + encodeURIComponent($scope.targetSC) + '&TC=' + encodeURIComponent($scope.targetTC))
      : null;

    // UI state
    $scope.loading = true;
    $scope.loadError = '';
    $scope.companionTruncated = false;
    $scope.rawText = '';
    $scope.rawLines = [];
    $scope.ui = {
      runInfoExpanded: true,
      viewMode: 'structured',
      searchQuery: '',
      levelFilter: 'ALL',
      wrapLines: true,
      maskSecrets: true
    };
    $scope.showFullRaw = false;
    $scope.copiedAll = false;

    $scope.runInfo = { fields: [], meta: [], startedLine: '' };
    $scope.allBlocks = [];
    $scope.filteredBlocks = [];
    $scope.firstFailureBlockId = null;
    $scope.totalMatches = 0;

    function parseConsoleLog(text) {
      var normalized = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      var lines = normalized.split('\n');

      var runInfoFields = [];
      var runMetaPairs = [];
      var startedLine = '';
      var inRunInfo = false;
      var sepCount = 0;

      // Scan top header (first ~45 lines) for Run Information
      var headerEndIdx = 0;
      for (var i = 0; i < Math.min(lines.length, 55); i++) {
        var ln = lines[i];
        var trim = ln.trim();
        if (i === 0 && /^Run Information/i.test(trim)) {
          inRunInfo = true;
          continue;
        }
        if (inRunInfo && /^={5,}$/.test(trim)) {
          sepCount++;
          if (sepCount >= 2) {
            inRunInfo = false;
            headerEndIdx = i + 1;
          }
          continue;
        }
        if (inRunInfo) {
          var colon = ln.indexOf(':');
          if (colon > 0) {
            runInfoFields.push({
              key: ln.slice(0, colon).trim(),
              value: ln.slice(colon + 1).trim()
            });
          }
          continue;
        }
        if (/^Run Started on /i.test(trim)) {
          startedLine = trim;
          headerEndIdx = i + 1;
          continue;
        }
        if (/^(Scenario|TestCase|Browser|Browser Version|Platform|Running Iteration)\s*:/i.test(trim)) {
          var c2 = ln.indexOf(':');
          runMetaPairs.push({
            key: ln.slice(0, c2).trim(),
            value: ln.slice(c2 + 1).trim()
          });
          headerEndIdx = i + 1;
        }
        if (/^Step:\d+/i.test(trim) || /^={10,}$/.test(trim)) {
          if (i < 55) headerEndIdx = i;
          break;
        }
      }

      // Parse Step blocks across full text
      var blocks = [];
      var currentTCBanner = ($scope.targetSC && $scope.targetTC) ? ($scope.targetSC + ' : ' + $scope.targetTC) : '';
      var currentIteration = '';
      var activeStep = null;

      var STEP_RE = /^Step:(\d+)\s*\|\s*Object:\s*(.*?)\s*\|\s*Action:\s*(.*?)\s*\|\s*Input:\s*(.*?)\s*\|\s*Conditi?on:\s*(.*?)\s*\|\s*@(.+)$/i;
      var STATUS_RE = /^\[(PASS|PASSNS|COMPLETE|DONE|SCREENSHOT|DEBUG|WARNING|FAIL|FAILNS)\]\s*\|\s*(.*)$/i;
      var TC_BANNER_RE = /^Testcase Name\s*:\s*(.+)$/i;

      function flushStep() {
        if (!activeStep) return;
        var st = activeStep.status || 'DONE';
        var meta = global.ATStatus.getMeta(st);
        var msg = activeStep.messageLines.join('\n').trim();
        var isHttpErr = (meta.bucket === 'DEBUG' && /HTTP\s+response\s+code:\s*[45]\d{2}/i.test(msg));
        var isFailLike = meta.isFail || isHttpErr;
        blocks.push({
          id: 'log-block-' + (blocks.length + 1),
          tcBanner: activeStep.tcBanner,
          iteration: activeStep.iteration,
          stepno: activeStep.stepno,
          objectName: activeStep.objectName,
          action: activeStep.action,
          input: activeStep.input,
          condition: activeStep.condition,
          tStamp: activeStep.tStamp,
          details: activeStep.details,
          status: st,
          statusMeta: meta,
          message: msg,
          isFailLike: isFailLike,
          accentClass: isFailLike
            ? 'bg-light-error dark:bg-dark-error'
            : (meta.bucket === 'WARNING'
              ? 'bg-light-warning dark:bg-dark-warning'
              : (meta.isPassStep && (meta.bucket === 'PASS' || meta.bucket === 'COMPLETE')
                ? 'bg-light-success dark:bg-dark-success'
                : 'bg-light-info dark:bg-dark-info'))
        });
        activeStep = null;
      }

      for (var j = 0; j < lines.length; j++) {
        var line = lines[j];
        var t = line.trim();

        if (!t) continue;
        if (/^={10,}$/.test(t) || /^-{20,}$/.test(t)) {
          flushStep();
          continue;
        }
        var iterM = t.match(/^Running Iteration\s*(?::\s*\[?(.+?)\]?|\s+(\d+))/i);
        if (iterM) {
          flushStep();
          currentIteration = 'Iteration ' + iterM[1];
          continue;
        }
        var launchM = t.match(/^\[Scenario:([^\]]+)\]\s*\[TestCase:\s*([^\]]+)\]/i);
        if (launchM && !activeStep) {
          currentTCBanner = launchM[1].trim() + ' : ' + launchM[2].trim();
          continue;
        }

        var stepM = line.match(STEP_RE);
        if (stepM) {
          flushStep();
          activeStep = {
            tcBanner: currentTCBanner,
            iteration: currentIteration,
            stepno: parseInt(stepM[1], 10),
            objectName: stepM[2].trim(),
            action: stepM[3].trim(),
            input: stepM[4].trim(),
            condition: stepM[5].trim(),
            tStamp: stepM[6].trim(),
            details: [],
            status: 'DONE',
            messageLines: [],
            inOutcome: false
          };
          continue;
        }

        if (activeStep) {
          var statM = line.match(STATUS_RE);
          if (statM) {
            activeStep.status = statM[1].toUpperCase();
            activeStep.messageLines.push(statM[2]);
            activeStep.inOutcome = true;
          } else if (activeStep.inOutcome) {
            activeStep.messageLines.push(line);
          } else {
            activeStep.details.push(t);
          }
          continue;
        }

        var tcEndM = t.match(TC_BANNER_RE);
        if (tcEndM) {
          currentTCBanner = tcEndM[1].trim();
        }
      }
      flushStep();

      // Build raw fallback/raw-view lines (capped for smooth display unless Show all)
      $scope.rawLinesTotal = lines.length;
      $scope.allRawLines = lines;
      $scope.runInfo = {
        fields: runInfoFields,
        meta: runMetaPairs,
        startedLine: startedLine
      };
      $scope.allBlocks = blocks;

      // Find first failure ID
      $scope.firstFailureBlockId = null;
      for (var k = 0; k < blocks.length; k++) {
        if (blocks[k].isFailLike) {
          $scope.firstFailureBlockId = blocks[k].id;
          break;
        }
      }

      // Default to raw view automatically if no structured step blocks parsed
      if (blocks.length === 0 && lines.length > 0) {
        $scope.ui.viewMode = 'raw';
      }
    }

    $scope.maskIfEnabled = function (str) {
      return global.ATText.maskSecrets(str || '', $scope.ui.maskSecrets);
    };

    $scope.formatBlockInput = function (b) {
      if (!b || !b.input) return '';
      if (!$scope.ui.maskSecrets) return b.input;
      var raw = String(b.input);
      var looksSecretTarget = /(?:password|passwd|secret|token|auth|api_?key|pin)/i.test(b.condition || '') ||
        /(?:password|passwd|secret|token|pin)/i.test(b.objectName || '');
      if (looksSecretTarget) {
        var prefix = raw.charAt(0) === '@' || raw.charAt(0) === '=' ? raw.charAt(0) : '';
        var core = prefix ? raw.slice(1) : raw;
        if (!/^%.*%$/.test(core) && !/^\{.*\}$/.test(core)) {
          return prefix + global.ATText.maskTokenTail(core);
        }
      }
      return global.ATText.maskSecrets(raw, true);
    };

    $scope.applyFilters = function () {
      var q = ($scope.ui.searchQuery || '').trim().toLowerCase();
      var lvl = $scope.ui.levelFilter;
      var matches = 0;

      if ($scope.ui.viewMode === 'structured') {
        $scope.filteredBlocks = ($scope.allBlocks || []).filter(function (b) {
          if (lvl !== 'ALL') {
            if (lvl === 'FAIL') {
              if (!b.isFailLike) return false;
            } else if (b.statusMeta.bucket !== lvl && b.status !== lvl) {
              return false;
            }
          }
          if (q) {
            var hay = [
              'Step:' + b.stepno, b.objectName, b.action, b.input, b.condition,
              b.tStamp, b.status, b.message, b.details.join(' ')
            ].join(' ').toLowerCase();
            if (hay.indexOf(q) === -1) return false;
            matches++;
          }
          return true;
        });
      }

      var rawSrc = $scope.allRawLines || [];
      var maxRaw = $scope.showFullRaw ? rawSrc.length : 1500;
      $scope.rawDisplayTruncated = !$scope.showFullRaw && rawSrc.length > maxRaw;
      var visibleRaw = [];
      for (var i = 0; i < Math.min(rawSrc.length, maxRaw); i++) {
        var lnText = $scope.maskIfEnabled(rawSrc[i]);
        if (q) {
          if (lnText.toLowerCase().indexOf(q) === -1) continue;
          if ($scope.ui.viewMode === 'raw') matches++;
        }
        visibleRaw.push({ lineNo: i + 1, text: lnText });
      }
      $scope.rawLines = visibleRaw;
      $scope.totalMatches = q ? matches : 0;
    };

    $scope.setViewMode = function (mode) {
      $scope.ui.viewMode = mode;
      $scope.applyFilters();
    };

    $scope.resetLogFilters = function () {
      $scope.ui.searchQuery = '';
      $scope.ui.levelFilter = 'ALL';
      $scope.applyFilters();
    };

    $scope.revealAllRaw = function () {
      $scope.showFullRaw = true;
      $scope.applyFilters();
    };

    $scope.jumpToFirstFailure = function () {
      if (!$scope.firstFailureBlockId) return;
      $scope.ui.viewMode = 'structured';
      $scope.ui.levelFilter = 'ALL';
      $scope.ui.searchQuery = '';
      $scope.applyFilters();
      $timeout(function () {
        var el = document.getElementById($scope.firstFailureBlockId);
        if (el && el.scrollIntoView) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 40);
    };

    $scope.copyAllLog = function () {
      var out = $scope.maskIfEnabled($scope.rawText);
      global.ATPayload.copyText(out).then(function (ok) {
        if (ok) {
          $timeout(function () {
            $scope.copiedAll = true;
            $timeout(function () { $scope.copiedAll = false; }, 1600);
          });
        }
      });
    };

    $scope.downloadRawLog = function () {
      var filename = $scope.logPath.split('/').pop() || 'console.txt';
      var content = $scope.maskIfEnabled($scope.rawText);
      global.ATPayload.downloadTextFile(filename, content);
    };

    $scope.printReport = function () {
      $window.print();
    };

    // Keyboard & outside click dismissal for theme popover
    var onDocKeyDown = function (e) {
      if (e.key === 'Escape') {
        $scope.$apply(function () { $scope.themeMenuOpen = false; });
      }
    };
    var onDocClick = function (e) {
      if (!e.target.closest('#theme-menu-wrap') && $scope.themeMenuOpen) {
        $scope.$apply(function () { $scope.themeMenuOpen = false; });
      }
    };
    document.addEventListener('keydown', onDocKeyDown);
    document.addEventListener('click', onDocClick);
    $scope.$on('$destroy', function () {
      document.removeEventListener('keydown', onDocKeyDown);
      document.removeEventListener('click', onDocClick);
    });

    // Dynamic Companion Loader (only loads the file needed, zero 404 on unused companion)
    function loadLogScriptAndContent() {
      var scriptSrc = isTcLog ? 'logs/logs-data.js' : 'console-data.js';
      var readCompanion = function () {
        if (isTcLog) {
          var key = $scope.logPath.replace(/^logs\//i, '');
          var store = global.AUTOTEST_LOGS_DATA || {};
          return store[key] !== undefined ? store[key] : null;
        }
        return global.AUTOTEST_CONSOLE_DATA !== undefined ? global.AUTOTEST_CONSOLE_DATA : null;
      };

      var finishLoad = function () {
        var companion = readCompanion();
        global.ATPayload.loadCompanionText(companion, $scope.logPath).then(function (res) {
          $timeout(function () {
            $scope.loading = false;
            if (res.ok) {
              $scope.rawText = res.content || '';
              $scope.companionTruncated = !!res.truncated;
              parseConsoleLog($scope.rawText);
              $scope.applyFilters();
            } else if (res.reason === 'file-protocol-no-companion') {
              $scope.loadError = 'Open from a web server or re-run with engine v2.0 to view log files inline over file://.';
            } else {
              $scope.loadError = 'Log file "' + $scope.logPath + '" was not found for this run.';
            }
          });
        });
      };

      if (readCompanion() !== null) {
        finishLoad();
        return;
      }

      if (global.ATPayload.isFileProtocol()) {
        var s = document.createElement('script');
        s.src = scriptSrc;
        s.async = true;
        s.onload = finishLoad;
        s.onerror = finishLoad;
        document.head.appendChild(s);
      } else {
        // Over http(s):// we can try script first and fall back to fetch()
        var sh = document.createElement('script');
        sh.src = scriptSrc;
        sh.async = true;
        sh.onload = finishLoad;
        sh.onerror = finishLoad;
        document.head.appendChild(sh);
      }
    }

    loadLogScriptAndContent();
  }]);
})(window);
