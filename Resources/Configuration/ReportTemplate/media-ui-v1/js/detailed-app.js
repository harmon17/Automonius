/* AutoTest Report UI v1 — Test Case Detail AngularJS Controller */
(function (global) {
  'use strict';

  var app = angular.module('detailedReport', []);

  app.config(['$compileProvider', function ($compileProvider) {
    $compileProvider.aHrefSanitizationWhitelist(/^\s*(https?|local|data|file):/);
  }]);

  app.controller('TestCase', ['$scope', '$window', '$timeout', function ($scope, $window, $timeout) {
    var rawData = global.DATA || { EXECUTIONS: [] };
    var allExecutions = Array.isArray(rawData.EXECUTIONS) ? rawData.EXECUTIONS : [];
    var params = global.ATQuery.parse();

    $scope.HISTORY_ENABLED = !!(global.AUTOTEST_CONFIG && global.AUTOTEST_CONFIG.HISTORY_ENABLED);
    $scope.DetailsMeta = rawData;
    $scope.perfReport = !!rawData.perfReport;
    $scope.axeReport = !!rawData.axeReport;
    $scope.bddReport = !!rawData.bddReport;
    $scope.bddHref = rawData.bddLink || 'cucumber-html-reports/overview-features.html';

    // Theme state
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

    // Resolve matching Scenario + TestCase (fallback to first execution if opened directly)
    var targetSC = params.SC || (allExecutions[0] && allExecutions[0].scenarioName) || '';
    var targetTC = params.TC || (allExecutions[0] && allExecutions[0].testcaseName) || '';
    $scope.ScenarioName = targetSC;
    $scope.TestCaseName = targetTC;
    $scope.Title = targetSC && targetTC ? (targetSC + ' : ' + targetTC) : (targetTC || 'Test Case Detail');

    var logFileName = (targetSC && targetTC) ? ('logs/' + targetSC + '_' + targetTC + '.txt') : 'console.txt';
    $scope.rawLogHref = logFileName;
    $scope.consoleViewerHref = (targetSC && targetTC)
      ? ('console.html?log=' + encodeURIComponent(logFileName) + '&SC=' + encodeURIComponent(targetSC) + '&TC=' + encodeURIComponent(targetTC))
      : 'console.html';
    $scope.perfHref = 'perfReport.html?SC=' + encodeURIComponent(targetSC) + '&TC=' + encodeURIComponent(targetTC);

    function makeBrowserId(exe) {
      return [exe.browser || '', exe.bversion || '', exe.platform || '', exe.iterationType || ''].join(' ');
    }

    function makeBrowserLabel(exe) {
      var ver = (exe.bversion && exe.bversion !== 'default') ? (' ' + exe.bversion) : '';
      return (exe.browser || 'Browser') + ver;
    }

    function parseFailureDetails(step) {
      var desc = step.rawDescription || '';
      var expected = '';
      var actual = '';
      var title = 'Assertion Error';

      // Match: "Status code is : 401 but should be 201"
      var m1 = desc.match(/^(.*?)\s+is\s*:\s*(.+?)\s+but\s+should\s+be\s+(.+)$/i);
      // Match: "Element text is [foo] but is expected to be [bar]"
      var m2 = desc.match(/^(.*?)\s+is\s*\[(.+?)\]\s+but\s+is\s+expected\s+to\s+be\s+\[(.+?)\]$/i);
      // Match: "Expected 201, received 401"
      var m3 = desc.match(/Expected\s+([^,]+),\s*received\s+(.+)$/i);

      if (m1) {
        title = m1[1].trim() || 'Assertion Error';
        actual = m1[2].trim();
        expected = m1[3].trim();
      } else if (m2) {
        title = m2[1].trim() || 'Assertion Error';
        actual = m2[2].trim();
        expected = m2[3].trim();
      } else if (m3) {
        expected = m3[1].trim();
        actual = m3[2].trim();
      } else if (step.isApi && step.api && step.api.statusCode && step.api.statusCode >= 400) {
        title = 'HTTP Error · ' + step.api.method + ' ' + (step.api.path || step.api.endpoint);
        actual = 'HTTP ' + step.api.statusCode + (step.api.statusText ? (' ' + step.api.statusText) : '');
      }

      return {
        title: title,
        expected: expected,
        actual: actual,
        message: desc
      };
    }

    function buildIterationRows(exe) {
      var stats = global.ATMetrics.computeExecutionStats(exe);
      var stepByNo = {};
      stats.steps.forEach(function (s) {
        if (s.stepno != null) stepByNo[s.stepno + '::' + s.stepName + '::' + s.tStamp] = s;
      });

      var iterations = [];
      (exe.STEPS || []).forEach(function (iterNode, iterIdx) {
        var iterId = 'iter-' + iterIdx;
        var items = [];
        var iterStepCount = 0;

        function walkNode(node, depth, parentReusableIds) {
          if (!node) return;
          if (node.type === 'reusable') {
            var rId = iterId + '-r-' + items.length;
            var rStatus = node.status || 'DONE';
            items.push({
              kind: 'reusable',
              id: rId,
              iterId: iterId,
              parentIds: parentReusableIds.slice(),
              depth: depth,
              name: node.name || 'Reusable',
              description: global.ATText.normalizeDescription(node.description || ''),
              status: rStatus,
              statusMeta: global.ATStatus.getMeta(rStatus)
            });
            var nextParents = parentReusableIds.concat([rId]);
            (node.data || []).forEach(function (child) {
              walkNode(child, depth + 1, nextParents);
            });
          } else if (node.type === 'step' && node.data) {
            var d = node.data;
            var key = d.stepno + '::' + (d.stepName || d.action) + '::' + d.tStamp;
            var enriched = stepByNo[key];
            if (!enriched) {
              // Fallback lookup by stepno
              for (var k = 0; k < stats.steps.length; k++) {
                if (stats.steps[k].stepno === d.stepno) {
                  enriched = stats.steps[k];
                  break;
                }
              }
            }
            if (enriched) {
              iterStepCount++;
              enriched.failureInfo = enriched.statusMeta.isFail
                ? parseFailureDetails(enriched)
                : null;
              enriched.hasScreenshot = !!(enriched.link && !enriched.isApi && /\.(png|jpg|jpeg|gif|webp)$/i.test(enriched.link));
              enriched.hasComparison = !!(enriched.expected && enriched.actual && enriched.comparison);
              items.push({
                kind: 'step',
                id: iterId + '-s-' + enriched.stepno + '-' + items.length,
                iterId: iterId,
                parentIds: parentReusableIds.slice(),
                depth: depth,
                step: enriched
              });
            }
          }
        }

        (iterNode.data || []).forEach(function (child) {
          walkNode(child, 0, []);
        });

        var iterStatus = iterNode.status || stats.computedStatus;
        iterations.push({
          id: iterId,
          name: iterNode.name || ('Iteration_' + (iterIdx + 1)),
          status: iterStatus,
          statusMeta: global.ATStatus.getMeta(iterStatus),
          stepCount: iterStepCount,
          items: items
        });
      });

      return {
        stats: stats,
        iterations: iterations
      };
    }

    // Collect matching browser executions
    var matchingExecutions = allExecutions.filter(function (exe) {
      return exe.scenarioName === targetSC && exe.testcaseName === targetTC;
    });

    var browserViews = [];
    var browserMap = {};

    matchingExecutions.forEach(function (exe, idx) {
      var bid = makeBrowserId(exe);
      var built = buildIterationRows(exe);
      var v = {
        id: bid,
        shortLabel: makeBrowserLabel(exe),
        platformDisplay: global.ATText.formatPlatformDisplay(exe.platform),
        exe: exe,
        stats: built.stats,
        iterations: built.iterations,
        computedStatus: built.stats.computedStatus,
        statusMeta: global.ATStatus.getMeta(built.stats.computedStatus)
      };
      browserViews.push(v);
      browserMap[bid] = v;
    });

    $scope.browserViews = browserViews;
    $scope.hasMultipleBrowsers = browserViews.length > 1;

    // Group View data (for BRO=ALL across multiple browsers)
    function buildGroupIterations() {
      if (browserViews.length === 0) return [];
      // Align by iteration index & recursive node tree across browsers
      var maxIters = 0;
      browserViews.forEach(function (bv) {
        if (bv.iterations.length > maxIters) maxIters = bv.iterations.length;
      });
      var grpIters = [];
      for (var ii = 0; ii < maxIters; ii++) {
        var baseIter = null;
        for (var bi = 0; bi < browserViews.length; bi++) {
          if (browserViews[bi].iterations[ii]) {
            baseIter = browserViews[bi].iterations[ii];
            break;
          }
        }
        if (!baseIter) continue;

        var grpItems = [];
        // Map each step in each browser by (stepno + action) for alignment
        var stepMaps = browserViews.map(function (bv) {
          var m = {};
          var it = bv.iterations[ii];
          if (it) {
            it.items.forEach(function (item) {
              if (item.kind === 'step') {
                m[item.step.stepno] = item.step;
              }
            });
          }
          return m;
        });

        baseIter.items.forEach(function (item) {
          if (item.kind === 'reusable') {
            grpItems.push({
              kind: 'reusable',
              id: 'grp-' + item.id,
              iterId: 'grp-' + baseIter.id,
              parentIds: item.parentIds.map(function (pid) { return 'grp-' + pid; }),
              depth: item.depth,
              name: item.name,
              status: item.status,
              statusMeta: item.statusMeta
            });
          } else if (item.kind === 'step') {
            var cells = {};
            browserViews.forEach(function (bv, bIdx) {
              var s = stepMaps[bIdx][item.step.stepno];
              cells[bv.id] = s || null;
            });
            grpItems.push({
              kind: 'step',
              id: 'grp-' + item.id,
              iterId: 'grp-' + baseIter.id,
              parentIds: item.parentIds.map(function (pid) { return 'grp-' + pid; }),
              depth: item.depth,
              step: item.step,
              cells: cells
            });
          }
        });

        grpIters.push({
          id: 'grp-' + baseIter.id,
          name: baseIter.name,
          stepCount: baseIter.stepCount,
          items: grpItems
        });
      }
      return grpIters;
    }

    $scope.groupIterations = buildGroupIterations();

    // Determine initial view from query params
    var requestedBroId = [params.BRO || '', params.BROV || '', params.PLATF || '', params.ITYPE || ''].join(' ');
    if (params.BRO === 'ALL' && browserViews.length > 0) {
      $scope.activeView = 'ALL';
    } else if (browserMap[requestedBroId]) {
      $scope.activeView = requestedBroId;
    } else if (browserViews.length > 0) {
      $scope.activeView = browserViews[0].id;
    } else {
      $scope.activeView = 'ALL';
    }

    // Collapsible states
    $scope.collapsedIterations = {};
    $scope.collapsedReusables = {};

    $scope.toggleIteration = function (iterId) {
      $scope.collapsedIterations[iterId] = !$scope.collapsedIterations[iterId];
      $scope.applyStepFilters();
    };

    $scope.toggleReusable = function (rId) {
      $scope.collapsedReusables[rId] = !$scope.collapsedReusables[rId];
      $scope.applyStepFilters();
    };

    // Filters
    $scope.statusChip = 'ALL';
    $scope.apiOnly = false;
    $scope.onlyFailed = false;
    $scope.maskSecrets = true;
    $scope.stepQuery = '';
    $scope.pageSize = 100;
    $scope.currentPage = 1;

    $scope.setActiveView = function (viewId) {
      $scope.activeView = viewId;
      $scope.statusChip = 'ALL';
      $scope.apiOnly = false;
      $scope.onlyFailed = false;
      $scope.currentPage = 1;
      syncCurrentViewData();
    };

    $scope.setStatusChip = function (chip) {
      $scope.statusChip = chip;
      if (chip !== 'ALL') {
        $scope.onlyFailed = (chip === 'FAIL');
      } else {
        $scope.onlyFailed = false;
      }
      $scope.currentPage = 1;
      $scope.applyStepFilters();
    };

    $scope.toggleApiOnly = function () {
      $scope.apiOnly = !$scope.apiOnly;
      $scope.currentPage = 1;
      $scope.applyStepFilters();
    };

    $scope.onOnlyFailedChange = function () {
      if ($scope.onlyFailed) {
        $scope.statusChip = 'FAIL';
      } else if ($scope.statusChip === 'FAIL') {
        $scope.statusChip = 'ALL';
      }
      $scope.currentPage = 1;
      $scope.applyStepFilters();
    };

    $scope.resetStepFilters = function () {
      $scope.statusChip = 'ALL';
      $scope.apiOnly = false;
      $scope.onlyFailed = false;
      $scope.stepQuery = '';
      $scope.currentPage = 1;
      $scope.applyStepFilters();
    };

    $scope.formatStepDesc = function (step) {
      if (!step) return '';
      return global.ATText.maskSecrets(step.rawDescription, $scope.maskSecrets);
    };

    $scope.formatHeaderPreview = function (val) {
      return global.ATText.maskSecrets(val, $scope.maskSecrets);
    };

    function syncCurrentViewData() {
      var emptyStats = {
        steps: [],
        counts: { total: 0, PASS: 0, COMPLETE: 0, DONE: 0, SCREENSHOT: 0, DEBUG: 0, WARNING: 0, FAIL: 0, apiCount: 0 },
        passedSteps: 0,
        failedSteps: 0,
        failures: [],
        computedStatus: 'PASS'
      };
      if ($scope.activeView === 'ALL') {
        $scope.currentBrowserView = browserViews[0] || null;
      } else {
        $scope.currentBrowserView = browserMap[$scope.activeView] || browserViews[0] || null;
      }
      $scope.cDetails = ($scope.currentBrowserView && $scope.currentBrowserView.exe) || {};
      $scope.cPlatformDisplay = ($scope.currentBrowserView && $scope.currentBrowserView.platformDisplay) || global.ATText.formatPlatformDisplay($scope.cDetails.platform);
      $scope.currentStats = ($scope.currentBrowserView && $scope.currentBrowserView.stats) || emptyStats;

      // Build available status chips dynamically (always keep All; DEBUG & FAILNS grouped under FAIL)
      var c = $scope.currentStats.counts;
      var chips = [{ key: 'ALL', label: 'All', count: c.total }];
      ['FAIL', 'WARNING', 'PASS', 'COMPLETE', 'DONE', 'SCREENSHOT'].forEach(function (k) {
        if (c[k] > 0) {
          chips.push({ key: k, label: k, count: c[k] });
        }
      });
      $scope.statusChips = chips;
      $scope.minimapSegments = buildMinimapSegments($scope.currentStats.steps);
      $scope.applyStepFilters();
    }

    function buildMinimapSegments(steps) {
      if (!steps || steps.length === 0) return [];
      var MAX_SEGMENTS = 140;
      if (steps.length <= MAX_SEGMENTS) {
        return steps.map(function (s) {
          var statusDesc = s.statusMeta.subLabel ? (s.statusMeta.label + ' · ' + s.statusMeta.subLabel) : s.statusMeta.label;
          return {
            stepno: s.stepno,
            barClass: s.statusMeta.barClass,
            title: 'Step ' + s.stepno + ': ' + s.stepName + ' (' + statusDesc + ')'
          };
        });
      }
      var bucketSize = Math.ceil(steps.length / MAX_SEGMENTS);
      var out = [];
      for (var i = 0; i < steps.length; i += bucketSize) {
        var slice = steps.slice(i, i + bucketSize);
        var rep = slice[0];
        var priority = function (st) {
          if (st.statusMeta.isFail) return 4;
          if (st.failureInfo) return 3;
          if (st.statusMeta.bucket === 'WARNING') return 2;
          if (st.statusMeta.bucket === 'PASS' || st.statusMeta.bucket === 'COMPLETE') return 1;
          return 0;
        };
        var bestScore = priority(rep);
        for (var j = 1; j < slice.length; j++) {
          var sc = priority(slice[j]);
          if (sc > bestScore) {
            bestScore = sc;
            rep = slice[j];
          }
        }
        var first = slice[0];
        var last = slice[slice.length - 1];
        out.push({
          stepno: rep.stepno,
          barClass: rep.statusMeta.barClass,
          title: 'Steps ' + first.stepno + '–' + last.stepno + ' (' + slice.length + ' steps · jump to #' + rep.stepno + ' ' + rep.status + ')'
        });
      }
      return out;
    }

    function stepMatchesFilters(step) {
      if ($scope.onlyFailed && !(step.statusMeta.isFail || step.failureInfo)) return false;
      if ($scope.statusChip !== 'ALL' && step.statusMeta.bucket !== $scope.statusChip) return false;
      if ($scope.apiOnly && !step.isApi) return false;
      var q = ($scope.stepQuery || '').trim().toLowerCase();
      if (q) {
        var hay = [
          step.stepno,
          step.stepName,
          step.action,
          step.rawDescription,
          step.status,
          step.api ? (step.api.method + ' ' + step.api.endpoint + ' ' + (step.api.statusCode || '')) : ''
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }

    function hasActiveStepFilter() {
      return $scope.onlyFailed || $scope.statusChip !== 'ALL' || $scope.apiOnly || !!($scope.stepQuery || '').trim();
    }

    $scope.applyStepFilters = function () {
      var isGroup = ($scope.activeView === 'ALL');
      var sourceIterations = isGroup
        ? $scope.groupIterations
        : ($scope.currentBrowserView ? $scope.currentBrowserView.iterations : []);
      var filtering = hasActiveStepFilter();
      var flatRenderRows = [];
      var visibleStepCount = 0;

      sourceIterations.forEach(function (iter) {
        var matchingItems = [];
        var visibleReusableIds = {};

        // First identify matching steps (when filtering, also keep their ancestor reusables visible)
        iter.items.forEach(function (item) {
          if (item.kind === 'step') {
            var matches = isGroup && item.cells
              ? Object.keys(item.cells).some(function (k) { return item.cells[k] && stepMatchesFilters(item.cells[k]); })
              : stepMatchesFilters(item.step);
            if (!filtering) {
              // Respect collapsed parent reusables when not filtering
              var hiddenByReusable = item.parentIds.some(function (pid) { return !!$scope.collapsedReusables[pid]; });
              if (!hiddenByReusable) {
                matchingItems.push(item);
                visibleStepCount++;
              }
            } else if (matches) {
              item.parentIds.forEach(function (pid) { visibleReusableIds[pid] = true; });
              matchingItems.push(item);
              visibleStepCount++;
            }
          } else if (item.kind === 'reusable') {
            if (!filtering) {
              var hiddenByAncestor = item.parentIds.some(function (pid) { return !!$scope.collapsedReusables[pid]; });
              if (!hiddenByAncestor) {
                matchingItems.push(item);
              }
            } else {
              matchingItems.push(item);
            }
          }
        });

        if (filtering) {
          matchingItems = matchingItems.filter(function (item) {
            return item.kind === 'step' || !!visibleReusableIds[item.id];
          });
          if (matchingItems.length === 0) {
            return;
          }
        }

        flatRenderRows.push({
          kind: 'iteration',
          id: iter.id,
          iteration: iter
        });

        if (filtering || !$scope.collapsedIterations[iter.id]) {
          matchingItems.forEach(function (item) {
            flatRenderRows.push(item);
          });
        }
      });

      $scope.totalFilteredSteps = visibleStepCount;
      $scope.allVisibleRows = flatRenderRows;
      $scope.updateStepPagination();
    };

    $scope.updateStepPagination = function () {
      var list = $scope.allVisibleRows || [];
      var total = list.length;
      var size = parseInt($scope.pageSize, 10) || 100;
      if (size <= 0) size = Math.max(total, 1);
      var totalPages = Math.max(1, Math.ceil(total / size));
      if ($scope.currentPage > totalPages) $scope.currentPage = totalPages;
      if ($scope.currentPage < 1) $scope.currentPage = 1;

      var start = ($scope.currentPage - 1) * size;
      var end = Math.min(start + size, total);
      $scope.totalStepPages = totalPages;
      $scope.pagedRows = list.slice(start, end);
      $scope.pageRowStart = total === 0 ? 0 : start + 1;
      $scope.pageRowEnd = end;
      $scope.totalRowCount = total;
    };

    $scope.setStepPage = function (p) {
      if (p < 1 || p > $scope.totalStepPages) return;
      $scope.currentPage = p;
      $scope.updateStepPagination();
    };

    $scope.jumpToStep = function (stepno, $event) {
      if ($event) $event.preventDefault();
      // Find row index and switch page if needed
      var rows = $scope.allVisibleRows || [];
      var idx = -1;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].kind === 'step' && rows[i].step.stepno === stepno) {
          idx = i;
          break;
        }
      }
      if (idx === -1) {
        $scope.resetStepFilters();
        rows = $scope.allVisibleRows || [];
        for (var j = 0; j < rows.length; j++) {
          if (rows[j].kind === 'step' && rows[j].step.stepno === stepno) {
            idx = j;
            break;
          }
        }
      }
      if (idx !== -1) {
        var size = parseInt($scope.pageSize, 10) || 100;
        var targetPage = Math.floor(idx / size) + 1;
        if (targetPage !== $scope.currentPage) {
          $scope.currentPage = targetPage;
          $scope.updateStepPagination();
        }
        $timeout(function () {
          var el = document.getElementById('step-' + stepno);
          if (el && el.scrollIntoView) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 40);
      }
    };

    // Step 4: Full Step Evidence Drawer + API Message + Screenshot + Comparison
    var lastDrawerTrigger = null;
    var wsCompanionPromise = null;

    function ensureWebserviceCompanion() {
      if (global.AUTOTEST_WEBSERVICE_DATA) {
        return Promise.resolve(true);
      }
      if (wsCompanionPromise) {
        return wsCompanionPromise;
      }
      wsCompanionPromise = new Promise(function (resolve) {
        var s = document.createElement('script');
        s.src = 'webservice/webservice-data.js';
        s.async = true;
        s.onload = function () { resolve(true); };
        s.onerror = function () { resolve(false); };
        document.head.appendChild(s);
      });
      return wsCompanionPromise;
    }

    $scope.drawerOpen = false;
    $scope.activeDrawerStep = null;
    $scope.activeDrawerTab = 'screenshot';
    $scope.drawerApiList = [];
    $scope.drawerApiIndex = -1;
    $scope.drawer = {
      expanded: false,
      paneMode: 'both',
      highlightVars: true,
      maskSecrets: true,
      prettyMode: true,
      searchQuery: '',
      screenshotZoom: 'fit'
    };
    $scope.drawerShowFullReq = false;
    $scope.drawerShowFullRes = false;
    $scope.drawerCollapsedReq = {};
    $scope.drawerCollapsedRes = {};
    $scope.drawerReqState = { loading: false, ok: false, reason: 'none', rawText: '', companionTruncated: false, view: null };
    $scope.drawerResState = { loading: false, ok: false, reason: 'none', rawText: '', companionTruncated: false, view: null };
    $scope.drawerTotalSizeText = '—';
    $scope.drawerCopiedBadge = '';

    $scope.isSecretHeader = function (name) {
      return global.ATPayload.isSecretKey(name);
    };

    $scope.formatDrawerHeader = function (h) {
      return global.ATPayload.maskHeaderValue(h.name, h.value, $scope.drawer.maskSecrets);
    };

    $scope.isDrawerFailedApi = function () {
      var st = $scope.activeDrawerStep;
      return !!(st && (st.statusMeta.isFail || (st.api && st.api.statusCode >= 400) || st.failureInfo));
    };

    $scope.toggleDrawerSecrets = function () {
      $scope.drawer.maskSecrets = !$scope.drawer.maskSecrets;
      rebuildPayloadViews();
    };

    $scope.setDrawerPaneMode = function (mode) {
      $scope.drawer.paneMode = mode;
    };

    $scope.toggleDrawerExpand = function () {
      $scope.drawer.expanded = !$scope.drawer.expanded;
    };

    $scope.toggleDrawerPretty = function () {
      $scope.drawer.prettyMode = !$scope.drawer.prettyMode;
      rebuildPayloadViews();
    };

    $scope.setDrawerZoom = function (z) {
      $scope.drawer.screenshotZoom = z;
    };

    $scope.getApiErrorHint = function (step) {
      if (!step || !step.isApi || !step.api) return '';
      var code = step.api.statusCode;
      if (!code && !step.failureInfo && !step.statusMeta.isFail) return '';
      if (code === 401) return 'HTTP 401 Unauthorized — Credentials or Bearer token were rejected by the server.';
      if (code === 403) return 'HTTP 403 Forbidden — Authenticated caller lacks permission for this endpoint.';
      if (code === 404) return 'HTTP 404 Not Found — Target resource or route does not exist.';
      if (code >= 500) return 'HTTP ' + code + ' Server Error — Downstream service failed to fulfill the request.';
      if (code >= 400) return 'HTTP ' + code + ' Client Error — Check request payload, headers, or query parameters.';
      return step.rawDescription || 'API call failed.';
    };

    $scope.isDrawerLineHidden = function (side, lineNo) {
      var collapsed = side === 'req' ? $scope.drawerCollapsedReq : $scope.drawerCollapsedRes;
      var state = side === 'req' ? $scope.drawerReqState : $scope.drawerResState;
      if (!state || !state.view || !state.view.lines) return false;
      var lines = state.view.lines;
      for (var openStr in collapsed) {
        if (!collapsed[openStr]) continue;
        var openNo = parseInt(openStr, 10);
        var openLine = lines[openNo - 1];
        if (openLine && lineNo > openNo && lineNo <= openLine.closeLineNo) {
          return true;
        }
      }
      return false;
    };

    $scope.toggleJsonBlock = function (side, lineNo) {
      var collapsed = side === 'req' ? $scope.drawerCollapsedReq : $scope.drawerCollapsedRes;
      collapsed[lineNo] = !collapsed[lineNo];
    };

    $scope.setAllJsonCollapsed = function (side, collapseAll) {
      var target = {};
      var state = side === 'req' ? $scope.drawerReqState : $scope.drawerResState;
      if (collapseAll && state && state.view && state.view.lines) {
        state.view.lines.forEach(function (ln) {
          if (ln.collapsible && ln.openLineNo > 1) {
            target[ln.openLineNo] = true;
          }
        });
      }
      if (side === 'req') $scope.drawerCollapsedReq = target;
      else $scope.drawerCollapsedRes = target;
    };

    function rebuildPayloadViews() {
      var step = $scope.activeDrawerStep;
      if (!step) return;
      var baseOpts = {
        prettyMode: $scope.drawer.prettyMode,
        maskSecrets: $scope.drawer.maskSecrets,
        highlightVars: $scope.drawer.highlightVars,
        searchQuery: $scope.drawer.searchQuery,
        storedVars: step.storedVarsSnapshot || []
      };
      if ($scope.drawerReqState.ok) {
        $scope.drawerReqState.view = global.ATPayload.buildPayloadView($scope.drawerReqState.rawText, Object.assign({}, baseOpts, { showFull: $scope.drawerShowFullReq }));
      }
      if ($scope.drawerResState.ok) {
        $scope.drawerResState.view = global.ATPayload.buildPayloadView($scope.drawerResState.rawText, Object.assign({}, baseOpts, { showFull: $scope.drawerShowFullRes }));
      }
      if ($scope.drawerResState.ok) {
        $scope.drawerTotalSizeText = $scope.drawerResState.view.sizeText;
      } else if ($scope.drawerReqState.ok) {
        $scope.drawerTotalSizeText = $scope.drawerReqState.view.sizeText;
      } else {
        $scope.drawerTotalSizeText = '—';
      }
    }

    $scope.refreshDrawerPayloads = function () {
      rebuildPayloadViews();
    };

    $scope.revealFullPayload = function (side) {
      if (side === 'req') $scope.drawerShowFullReq = true;
      else $scope.drawerShowFullRes = true;
      rebuildPayloadViews();
    };

    function loadActiveApiPayloads(step) {
      $scope.drawerCollapsedReq = {};
      $scope.drawerCollapsedRes = {};
      $scope.drawerShowFullReq = false;
      $scope.drawerShowFullRes = false;

      if (!step || !step.isApi) {
        $scope.drawerReqState = { loading: false, ok: false, reason: 'none', rawText: '', companionTruncated: false, view: null };
        $scope.drawerResState = { loading: false, ok: false, reason: 'none', rawText: '', companionTruncated: false, view: null };
        $scope.drawerTotalSizeText = '—';
        return;
      }

      var hasReqFile = !!(step.api && step.api.hasRequestFile);
      $scope.drawer.paneMode = hasReqFile ? 'both' : 'response';
      $scope.drawerReqState = { loading: hasReqFile, ok: false, reason: hasReqFile ? 'loading' : 'not-applicable', rawText: '', companionTruncated: false, view: null };
      $scope.drawerResState = { loading: true, ok: false, reason: 'loading', rawText: '', companionTruncated: false, view: null };

      var prefix = targetSC + '_' + targetTC + '_Step-' + step.stepno;
      var reqKey = prefix + '_Request.txt';
      var resKey = prefix + '_Response.txt';

      ensureWebserviceCompanion().then(function () {
        var store = global.AUTOTEST_WEBSERVICE_DATA || {};
        var reqPromise = hasReqFile
          ? global.ATPayload.loadCompanionText(store[reqKey], 'webservice/' + reqKey)
          : Promise.resolve({ ok: false, reason: 'not-applicable' });
        var resPromise = global.ATPayload.loadCompanionText(store[resKey], 'webservice/' + resKey);

        Promise.all([reqPromise, resPromise]).then(function (results) {
          var reqRes = results[0];
          var resRes = results[1];
          $timeout(function () {
            if ($scope.activeDrawerStep !== step) return;
            $scope.drawerReqState = {
              loading: false,
              ok: !!reqRes.ok,
              reason: reqRes.reason || (hasReqFile ? 'missing' : 'not-applicable'),
              rawText: reqRes.content || '',
              companionTruncated: !!reqRes.truncated,
              view: null
            };
            $scope.drawerResState = {
              loading: false,
              ok: !!resRes.ok,
              reason: resRes.reason || 'missing',
              rawText: resRes.content || '',
              companionTruncated: !!resRes.truncated,
              view: null
            };
            rebuildPayloadViews();
          });
        });
      });
    }

    function setupStepVisualMedia(step) {
      var imgPath = step && step.hasScreenshot ? ('./' + global.ATPayload.sanitizeLinkPath(step.link)) : '';
      $scope.drawerScreenshotSrc = imgPath;
      $scope.drawer.screenshotZoom = 'fit';
      $scope.drawerGalenObjects = step ? global.ATPayload.parseGalenObjects(step.objects) : [];
      $scope.drawerComparison = (step && step.hasComparison) ? {
        expected: './' + global.ATPayload.sanitizeLinkPath(step.expected),
        actual: './' + global.ATPayload.sanitizeLinkPath(step.actual),
        comparison: './' + global.ATPayload.sanitizeLinkPath(step.comparison)
      } : null;
    }

    $scope.openEvidence = function (step, tab, $event, browserView) {
      if (!step) return;
      if ($event && $event.currentTarget) {
        lastDrawerTrigger = $event.currentTarget;
      } else if (document.activeElement && document.activeElement !== document.body) {
        lastDrawerTrigger = document.activeElement;
      }

      var targetBv = browserView || $scope.currentBrowserView;
      var stepSource = (targetBv && targetBv.stats && targetBv.stats.steps)
        ? targetBv.stats.steps
        : ($scope.currentStats && $scope.currentStats.steps ? $scope.currentStats.steps : []);
      var apis = stepSource.filter(function (s) { return !!s.isApi; });
      $scope.activeDrawerBrowser = targetBv ? targetBv.shortLabel : '';
      $scope.drawerApiList = apis;
      $scope.drawerApiIndex = apis.indexOf(step);
      $scope.activeDrawerStep = step;
      $scope.drawer.maskSecrets = !!$scope.maskSecrets;
      $scope.drawer.searchQuery = '';
      $scope.activeDrawerTab = tab || (step.isApi ? 'api' : (step.hasComparison ? 'comparison' : 'screenshot'));
      if ($scope.activeDrawerTab === 'comparison' && !step.hasComparison) {
        $scope.activeDrawerTab = step.isApi ? 'api' : 'screenshot';
      }
      $scope.drawerOpen = true;

      setupStepVisualMedia(step);
      loadActiveApiPayloads(step);

      $timeout(function () {
        var drawer = document.getElementById('evidence-drawer');
        if (drawer) {
          var firstFocus = drawer.querySelector('#drawer-close-btn') || drawer;
          if (firstFocus && typeof firstFocus.focus === 'function') firstFocus.focus();
        }
      }, 40);
    };

    $scope.stepDrawerApi = function (delta) {
      if (!$scope.drawerApiList || !$scope.drawerApiList.length) return;
      var nextIdx = $scope.drawerApiIndex + delta;
      if (nextIdx < 0 || nextIdx >= $scope.drawerApiList.length) return;
      var nextStep = $scope.drawerApiList[nextIdx];
      $scope.drawerApiIndex = nextIdx;
      $scope.activeDrawerStep = nextStep;
      $scope.activeDrawerTab = 'api';
      $scope.drawer.searchQuery = '';
      setupStepVisualMedia(nextStep);
      loadActiveApiPayloads(nextStep);
    };

    $scope.closeEvidence = function () {
      if (!$scope.drawerOpen) return;
      $scope.drawerOpen = false;
      $timeout(function () {
        if (lastDrawerTrigger && typeof lastDrawerTrigger.focus === 'function') {
          lastDrawerTrigger.focus();
          lastDrawerTrigger = null;
        }
      }, 30);
    };

    $scope.switchDrawerTab = function (tab) {
      if (tab === 'comparison' && (!$scope.activeDrawerStep || !$scope.activeDrawerStep.hasComparison)) return;
      $scope.activeDrawerTab = tab;
    };

    $scope.copyDrawerItem = function (kind) {
      var step = $scope.activeDrawerStep;
      if (!step) return;
      var text = '';
      if (kind === 'url') text = step.api ? (step.api.endpoint || '') : '';
      else if (kind === 'req') text = $scope.drawer.maskSecrets ? global.ATText.maskSecrets($scope.drawerReqState.rawText, true) : $scope.drawerReqState.rawText;
      else if (kind === 'res') text = $scope.drawer.maskSecrets ? global.ATText.maskSecrets($scope.drawerResState.rawText, true) : $scope.drawerResState.rawText;
      else if (kind === 'curl') text = global.ATPayload.buildCurlCommand(step, $scope.drawerReqState.rawText, $scope.drawer.maskSecrets);
      global.ATPayload.copyText(text).then(function (ok) {
        if (ok) {
          $timeout(function () {
            $scope.drawerCopiedBadge = kind;
            $timeout(function () {
              if ($scope.drawerCopiedBadge === kind) $scope.drawerCopiedBadge = '';
            }, 1600);
          });
        }
      });
    };

    $scope.downloadDrawerBody = function (side) {
      var step = $scope.activeDrawerStep;
      if (!step) return;
      var state = side === 'req' ? $scope.drawerReqState : $scope.drawerResState;
      var ext = (state && state.view && state.view.isJson) ? '.json' : '.txt';
      var name = targetSC + '_' + targetTC + '_Step-' + step.stepno + '_' + (side === 'req' ? 'Request' : 'Response') + ext;
      var content = state && state.rawText ? state.rawText : '';
      if ($scope.drawer.prettyMode && state && state.view && state.view.isJson) {
        try { content = JSON.stringify(JSON.parse(content), null, 2); } catch (e) {}
      }
      global.ATPayload.downloadTextFile(name, content);
    };

    $scope.printReport = function () {
      $window.print();
    };

    // Theme menu dismissal & Drawer keyboard trap / Escape
    var onDocKeyDown = function (e) {
      if (e.key === 'Escape') {
        $scope.$apply(function () {
          $scope.themeMenuOpen = false;
          if ($scope.drawerOpen) {
            $scope.closeEvidence();
          }
        });
        return;
      }
      if (e.key === 'Tab' && $scope.drawerOpen) {
        var drawer = document.getElementById('evidence-drawer');
        if (!drawer) return;
        var focusables = Array.prototype.slice.call(
          drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
        ).filter(function (el) {
          return el.offsetParent !== null && !el.hasAttribute('hidden');
        });
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !drawer.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !drawer.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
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

    syncCurrentViewData();

    // Jump to #step-N hash if arrived via Failures panel deep link
    if (global.location && global.location.hash) {
      var hm = global.location.hash.match(/^#step-(\d+)$/);
      if (hm) {
        $scope.jumpToStep(parseInt(hm[1], 10));
      }
    }
  }]);
})(window);
