/* AutoTest Report UI v1 — Run Summary AngularJS Controller */
(function (global) {
  'use strict';

  var app = angular.module('summaryReport', []);

  app.config(['$compileProvider', function ($compileProvider) {
    $compileProvider.aHrefSanitizationWhitelist(/^\s*(https?|local|data|file):/);
  }]);

  app.controller('TestSet', ['$scope', '$window', function ($scope, $window) {
    var rawData = global.DATA || { EXECUTIONS: [] };
    var executions = Array.isArray(rawData.EXECUTIONS) ? rawData.EXECUTIONS : [];

    // Gate for Phase 2 history features (strictly false in Phase 1)
    $scope.HISTORY_ENABLED = !!(global.AUTOTEST_CONFIG && global.AUTOTEST_CONFIG.HISTORY_ENABLED);
    $scope.Details = rawData;

    // Theme state (default System; ignores DATA.theme for colors)
    $scope.themeMode = global.ATTheme.getMode();
    $scope.themeMenuOpen = false;
    $scope.setThemeMode = function (mode) {
      var res = global.ATTheme.apply(mode, true);
      $scope.themeMode = res.mode;
      $scope.themeMenuOpen = false;
    };

    // Sidebar collapse state
    $scope.sidebarCollapsed = global.ATStorage.get(global.AUTOTEST_CONFIG.STORAGE_SIDEBAR_KEY) === '1';
    $scope.toggleSidebar = function () {
      $scope.sidebarCollapsed = !$scope.sidebarCollapsed;
      global.ATStorage.set(global.AUTOTEST_CONFIG.STORAGE_SIDEBAR_KEY, $scope.sidebarCollapsed ? '1' : '0');
    };

    // Density state ('compact' | 'comfortable')
    $scope.density = global.ATStorage.get(global.AUTOTEST_CONFIG.STORAGE_DENSITY_KEY) === 'comfortable' ? 'comfortable' : 'compact';
    $scope.toggleDensity = function () {
      $scope.density = $scope.density === 'compact' ? 'comfortable' : 'compact';
      global.ATStorage.set(global.AUTOTEST_CONFIG.STORAGE_DENSITY_KEY, $scope.density);
    };

    // Column visibility menu (Single View)
    $scope.colMenuOpen = false;
    $scope.columns = {
      bversion: true,
      platform: true,
      iterations: true
    };

    // Title
    $scope.Title = (function () {
      if (rawData.testRun && executions.length > 0) {
        return executions[0].scenarioName + ' : ' + executions[0].testcaseName;
      }
      return (rawData.releaseName || 'Release') + ' : ' + (rawData.testsetName || 'TestSet');
    })();

    // Deep link builders (preserve exact legacy query parameter contract)
    $scope.getQParamTCLink = function (exe) {
      if (!exe) return '';
      return 'SC=' + encodeURIComponent(exe.scenarioName || '') +
        '&TC=' + encodeURIComponent(exe.testcaseName || '') +
        '&BRO=' + encodeURIComponent(exe.browser || '') +
        '&BROV=' + encodeURIComponent(exe.bversion || '') +
        '&PLATF=' + encodeURIComponent(exe.platform || '') +
        '&ITYPE=' + encodeURIComponent(exe.iterationType || '');
    };

    $scope.getQParamTCLinkAll = function (row) {
      return 'SC=' + encodeURIComponent(row.scenarioName || '') +
        '&TC=' + encodeURIComponent(row.testcaseName || '') +
        '&BRO=ALL';
    };

    $scope.getQParamTCLinkFor = function (row, bro) {
      return 'SC=' + encodeURIComponent(row.scenarioName || '') +
        '&TC=' + encodeURIComponent(row.testcaseName || '') +
        '&BRO=' + encodeURIComponent(bro.name || '') +
        '&BROV=' + encodeURIComponent(bro.ver || '') +
        '&PLATF=' + encodeURIComponent(bro.platf || '') +
        '&ITYPE=' + encodeURIComponent(bro.iType || '');
    };

    // Enrich executions with client-side recomputed step stats & API counts
    var totalStepsAll = 0;
    var failedStepsAll = 0;
    var passedTestsCount = 0;
    var failedTestsCount = 0;
    var totalDurationMs = 0;
    var allApiLatencies = [];
    var scenarioSet = {};
    var browserBuckets = {};
    var allFailures = [];

    var enrichedExecutions = executions.map(function (exe, idx) {
      var stats = global.ATMetrics.computeExecutionStats(exe);
      var statusUpper = stats.computedStatus;
      if (statusUpper === 'PASS') {
        passedTestsCount++;
      } else {
        failedTestsCount++;
      }

      totalStepsAll += stats.counts.total;
      failedStepsAll += stats.failedSteps;
      totalDurationMs += global.ATMetrics.parseDurationMs(exe.exeTime);
      allApiLatencies = allApiLatencies.concat(stats.counts.latencies);
      if (exe.scenarioName) scenarioSet[exe.scenarioName] = true;

      var broLabel = (exe.browser || 'Unknown') + (exe.bversion && exe.bversion !== 'default' ? ' ' + exe.bversion : '');
      if (!browserBuckets[broLabel]) {
        browserBuckets[broLabel] = { label: broLabel, total: 0, passed: 0, failed: 0 };
      }
      browserBuckets[broLabel].total++;
      if (statusUpper === 'PASS') browserBuckets[broLabel].passed++;
      else browserBuckets[broLabel].failed++;

      stats.failures.forEach(function (f) {
        allFailures.push({
          scenarioName: exe.scenarioName,
          testcaseName: exe.testcaseName,
          browser: exe.browser,
          stepno: f.stepno,
          stepName: f.stepName,
          status: f.status,
          statusMeta: f.statusMeta,
          description: global.ATText.maskSecrets(f.rawDescription, true),
          href: 'detailed.html?' + $scope.getQParamTCLink(exe) + '#step-' + f.stepno
        });
      });

      var isMobile = /mobile|android|ios|iphone|ipad/i.test(exe.browser || '') || /android|ios/i.test(exe.platform || '');

      return {
        _idx: idx,
        scenarioName: exe.scenarioName || '',
        testcaseName: exe.testcaseName || '',
        browser: exe.browser || '',
        bversion: exe.bversion || '',
        platform: exe.platform || '',
        platformDisplay: global.ATText.formatPlatformDisplay(exe.platform),
        iterationType: exe.iterationType || '',
        iterations: exe.iterations != null ? exe.iterations : 1,
        exeTime: exe.exeTime || '00:00:00',
        exeTimeMs: global.ATMetrics.parseDurationMs(exe.exeTime),
        status: statusUpper,
        statusMeta: global.ATStatus.getMeta(statusUpper),
        apiCount: stats.counts.apiCount,
        totalSteps: stats.counts.total,
        passedSteps: stats.passedSteps,
        failedSteps: stats.failedSteps,
        isMobile: isMobile,
        detailHref: 'detailed.html?' + $scope.getQParamTCLink(exe)
      };
    });

    var totalTests = enrichedExecutions.length;
    var passRateNum = totalTests > 0 ? (passedTestsCount / totalTests) * 100 : 0;
    var avgMs = totalTests > 0 ? Math.round(totalDurationMs / totalTests) : 0;
    var medianLatency = global.ATMetrics.computeMedian(allApiLatencies);

    var browserBreakdown = Object.keys(browserBuckets).map(function (k) {
      var b = browserBuckets[k];
      b.passPct = b.total > 0 ? (b.passed / b.total) * 100 : 0;
      b.failPct = b.total > 0 ? (b.failed / b.total) * 100 : 0;
      return b;
    });

    $scope.Executions = enrichedExecutions;
    $scope.firstTestHref = enrichedExecutions.length > 0 ? enrichedExecutions[0].detailHref : 'detailed.html';
    $scope.bddHref = rawData.bddLink || 'cucumber-html-reports/overview-features.html';

    $scope.summary = {
      totalTests: totalTests,
      passedTests: passedTestsCount,
      failedTests: failedTestsCount,
      passRateNum: passRateNum,
      passRateText: passRateNum.toFixed(1) + '%',
      failRateNum: totalTests > 0 ? (failedTestsCount / totalTests) * 100 : 0,
      failRateText: (totalTests > 0 ? (failedTestsCount / totalTests) * 100 : 0).toFixed(1) + '%',
      scenarioCount: Object.keys(scenarioSet).length,
      browserCount: browserBreakdown.length,
      totalSteps: totalStepsAll,
      failedSteps: failedStepsAll,
      avgDurationText: global.ATMetrics.formatSecondsShort(avgMs),
      medianApiLatency: medianLatency,
      hasApiCalls: allApiLatencies.length > 0,
      browserBreakdown: browserBreakdown,
      failures: allFailures,
      allPassed: totalTests > 0 && failedTestsCount === 0
    };

    // Build Group View matrix
    var grpBrowsers = [];
    var grpBrowserMap = {};
    var grpRows = [];
    var grpRowMap = {};

    function browserProfileId(exe) {
      return [exe.browser, exe.bversion, exe.platform, exe.iterationType].join('||');
    }

    enrichedExecutions.forEach(function (exe) {
      var bid = browserProfileId(exe);
      if (!grpBrowserMap[bid]) {
        var prof = {
          id: bid,
          name: exe.browser,
          ver: exe.bversion,
          platf: exe.platform,
          platfDisplay: exe.platformDisplay,
          iType: exe.iterationType
        };
        grpBrowserMap[bid] = prof;
        grpBrowsers.push(prof);
      }
      var rk = exe.scenarioName + '||' + exe.testcaseName;
      if (!grpRowMap[rk]) {
        var row = {
          scenarioName: exe.scenarioName,
          testcaseName: exe.testcaseName,
          apiCount: exe.apiCount,
          results: {},
          hasPass: false,
          hasFail: false
        };
        row.allHref = 'detailed.html?' + $scope.getQParamTCLinkAll(row);
        grpRowMap[rk] = row;
        grpRows.push(row);
      }
      var targetRow = grpRowMap[rk];
      if (exe.apiCount > targetRow.apiCount) targetRow.apiCount = exe.apiCount;
      if (exe.status === 'PASS') targetRow.hasPass = true;
      else targetRow.hasFail = true;

      targetRow.results[bid] = {
        status: exe.status,
        statusMeta: exe.statusMeta,
        exeTime: exe.exeTime,
        href: exe.detailHref
      };
    });

    $scope.GRPBrowsers = grpBrowsers;
    $scope.GRPExecutions = grpRows;

    // View mode ('single' | 'group')
    $scope.viewMode = 'single';
    $scope.setViewMode = function (mode) {
      $scope.viewMode = mode;
      $scope.currentPage = 1;
      $scope.applyFilters();
    };

    // Filtering, Sorting & Pagination
    $scope.statusFilter = 'ALL';
    $scope.globalSearch = '';
    $scope.colFilter = {
      status: '',
      scenarioName: '',
      testcaseName: '',
      browser: '',
      bversion: '',
      platform: ''
    };
    $scope.sortKey = '';
    $scope.sortReverse = false;
    $scope.pageSize = 25;
    $scope.currentPage = 1;
    $scope.filteredExecutions = [];
    $scope.pagedExecutions = [];
    $scope.filteredGrpExecutions = [];
    $scope.pagedGrpExecutions = [];

    $scope.setStatusFilter = function (st) {
      $scope.statusFilter = st;
      $scope.currentPage = 1;
      $scope.applyFilters();
    };

    $scope.toggleSort = function (key) {
      if ($scope.sortKey === key) {
        $scope.sortReverse = !$scope.sortReverse;
      } else {
        $scope.sortKey = key;
        $scope.sortReverse = false;
      }
      $scope.applyFilters();
    };

    $scope.resetFilters = function () {
      $scope.statusFilter = 'ALL';
      $scope.globalSearch = '';
      $scope.colFilter = { status: '', scenarioName: '', testcaseName: '', browser: '', bversion: '', platform: '' };
      $scope.currentPage = 1;
      $scope.applyFilters();
    };

    function containsCI(hay, needle) {
      if (!needle) return true;
      return String(hay || '').toLowerCase().indexOf(String(needle).toLowerCase()) !== -1;
    }

    $scope.applyFilters = function () {
      var gq = ($scope.globalSearch || '').trim().toLowerCase();
      var cf = $scope.colFilter;

      // Single view filtering
      var list = enrichedExecutions.filter(function (exe) {
        if ($scope.statusFilter !== 'ALL' && exe.status !== $scope.statusFilter) return false;
        if (cf.status && !containsCI(exe.status, cf.status)) return false;
        if (cf.scenarioName && !containsCI(exe.scenarioName, cf.scenarioName)) return false;
        if (cf.testcaseName && !containsCI(exe.testcaseName, cf.testcaseName)) return false;
        if (cf.browser && !containsCI(exe.browser, cf.browser)) return false;
        if (cf.bversion && !containsCI(exe.bversion, cf.bversion)) return false;
        if (cf.platform && !containsCI(exe.platform, cf.platform) && !containsCI(exe.platformDisplay, cf.platform)) return false;
        if (gq) {
          var blob = (exe.scenarioName + ' ' + exe.testcaseName + ' ' + exe.browser + ' ' + exe.platform + ' ' + exe.platformDisplay + ' ' + exe.status).toLowerCase();
          if (blob.indexOf(gq) === -1) return false;
        }
        return true;
      });

      if ($scope.sortKey) {
        var sk = $scope.sortKey;
        var dir = $scope.sortReverse ? -1 : 1;
        list = list.slice().sort(function (a, b) {
          var va = sk === 'exeTime' ? a.exeTimeMs : a[sk];
          var vb = sk === 'exeTime' ? b.exeTimeMs : b[sk];
          if (typeof va === 'number' && typeof vb === 'number') {
            return (va - vb) * dir;
          }
          return String(va || '').localeCompare(String(vb || '')) * dir;
        });
      }

      $scope.filteredExecutions = list;

      // Group view filtering
      var glist = grpRows.filter(function (row) {
        if ($scope.statusFilter === 'PASS' && !row.hasPass) return false;
        if ($scope.statusFilter === 'FAIL' && !row.hasFail) return false;
        if (cf.scenarioName && !containsCI(row.scenarioName, cf.scenarioName)) return false;
        if (cf.testcaseName && !containsCI(row.testcaseName, cf.testcaseName)) return false;
        if (gq) {
          if ((row.scenarioName + ' ' + row.testcaseName).toLowerCase().indexOf(gq) === -1) return false;
        }
        return true;
      });
      $scope.filteredGrpExecutions = glist;

      $scope.updatePagination();
    };

    $scope.updatePagination = function () {
      var activeList = $scope.viewMode === 'single' ? $scope.filteredExecutions : $scope.filteredGrpExecutions;
      var total = activeList.length;
      var size = parseInt($scope.pageSize, 10) || 25;
      if (size <= 0) size = Math.max(total, 1);
      var totalPages = Math.max(1, Math.ceil(total / size));
      if ($scope.currentPage > totalPages) $scope.currentPage = totalPages;
      if ($scope.currentPage < 1) $scope.currentPage = 1;

      var start = ($scope.currentPage - 1) * size;
      var end = Math.min(start + size, total);

      $scope.totalPages = totalPages;
      $scope.pageStartDisplay = total === 0 ? 0 : start + 1;
      $scope.pageEndDisplay = end;
      $scope.activeTotalCount = total;

      var pages = [];
      var maxBtns = 5;
      var pStart = Math.max(1, $scope.currentPage - 2);
      var pEnd = Math.min(totalPages, pStart + maxBtns - 1);
      pStart = Math.max(1, pEnd - maxBtns + 1);
      for (var p = pStart; p <= pEnd; p++) pages.push(p);
      $scope.pageNumbers = pages;

      if ($scope.viewMode === 'single') {
        $scope.pagedExecutions = activeList.slice(start, end);
      } else {
        $scope.pagedGrpExecutions = activeList.slice(start, end);
      }
    };

    $scope.setPage = function (p) {
      if (p < 1 || p > $scope.totalPages) return;
      $scope.currentPage = p;
      $scope.updatePagination();
    };

    $scope.printReport = function () {
      $window.print();
    };

    // Close menus on Escape or outside click
    var onDocKeyDown = function (e) {
      if (e.key === 'Escape' && ($scope.themeMenuOpen || $scope.colMenuOpen)) {
        $scope.$apply(function () {
          $scope.themeMenuOpen = false;
          $scope.colMenuOpen = false;
        });
      }
    };
    var onDocClick = function (e) {
      var target = e.target;
      if (!target.closest('#theme-menu-wrap') && $scope.themeMenuOpen) {
        $scope.$apply(function () { $scope.themeMenuOpen = false; });
      }
      if (!target.closest('#col-menu-wrap') && $scope.colMenuOpen) {
        $scope.$apply(function () { $scope.colMenuOpen = false; });
      }
    };
    document.addEventListener('keydown', onDocKeyDown);
    document.addEventListener('click', onDocClick);

    $scope.$on('$destroy', function () {
      document.removeEventListener('keydown', onDocKeyDown);
      document.removeEventListener('click', onDocClick);
    });

    $scope.applyFilters();
  }]);
})(window);
