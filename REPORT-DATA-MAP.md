# AutoTest Report UI — Step 0 Discovery & Data Map

## 1. Report Generator & Asset Locations

### Source Templates & Static Assets
- **Templates:** `Resources/Configuration/ReportTemplate/html/`
  - `summary.html` (Run Summary entry point)
  - `detailed.html` (Test Case Detail entry point)
  - `perfReport.html` (Performance Waterfall + Page Metrics report)
  - `testCase.html` (Standalone per-testcase HTML template used by `HtmlTestCaseHandler`)
  - `ReportHistory.html` (Legacy multi-run history table)
- **Media Assets:** `Resources/Configuration/ReportTemplate/media/`
  - Currently copied once per project to `<Project>/Results/media/` by `HtmlSummaryHandler.createReportIfNotExists()` **only if `Results/media` does not already exist** (or copied into each run folder when `-createStandaloneReport` is passed, which rewrites `../../../../media` → `media`).
  - Existing CSS/JS/Theme folders: `media/css/`, `media/js/` (`angular.min.js` 1.x, `summary.js`, `detailed.js`, `galenReport.js`, `perf.js`, `jquery.js`, `jquery.dataTables.min.js`, `dataTables.colVis.js`, `select2.full.min.js`), `media/theme/` (`Amethyst.css`, `Coral.css`, `Pearl.css`, `Sapphire.css`), `media/fonts/`, `media/images/`.
- **Note on `Dist/`:** Maven builds package `Resources/` into `Dist/release/`. Existing sample results live under `Dist/release/Projects/<Project>/Results/...`.

### Java Report Generator Classes
- `Engine/src/main/java/org/autotest/engine/reporting/impl/html/HtmlSummaryHandler.java`
  - Builds `testSetData` (`JSONObject`) and `executions` (`JSONArray`) and calls `RDS.writeToDataJS(FilePath.getCurrentReportDataPath(), testSetData)` → writes `data.js` (`var DATA=<json>;`).
  - Copies `summary.html`, `detailed.html`, and (if enabled) `perfReport.html` into the timestamped run folder (`<Results>/<TestDesign|TestExecution>/<...>/<dd-MMM-yyyy HH-mm-ss>/`), then mirrors that folder to `.../Latest/`.
- `Engine/src/main/java/org/autotest/engine/reporting/impl/html/HtmlTestCaseHandler.java`
  - Builds each `EXECUTIONS[i]` object (`testCaseData`), manages `STEPS` → `iteration` → (`reusable` nested recursively | `step`), resolves descriptions via `ReportUtils.resolveDesc()`, captures screenshots via `ReportUtils.takeScreenshot()`, and records Galen visual comparison images (`expected`, `actual`, `comparison`) and element bounding boxes (`objects`).
- `Engine/src/main/java/org/autotest/engine/reporting/util/RDS.java` & `ReportUtils.java`
  - Defines all JSON keys written to `data.js` and `ReportUtils.resolveTags()` (which encodes newlines as `<br>` + `#CTAG`).
- `Engine/src/main/java/org/autotest/engine/reporting/impl/ConsoleReport.java`
  - Tees `System.out` and `System.err` to `<CurrentResultsPath>/console.txt`.
- `Engine/src/main/java/org/autotest/engine/reporting/TestCaseReport.java`
  - Writes per-test-case text log to `<CurrentResultsPath>/logs/<Scenario>_<TestCase>.txt`.
- `Engine/src/main/java/org/autotest/engine/commands/webservice/Webservice.java`
  - Writes request and response raw bodies to `<CurrentResultsPath>/webservice/<Scenario>_<TestCase>_Step-<stepNo>_Request.txt` (for `POST`/`PUT`) and `..._Response.txt`.
  - Sets `step.data.link = "\\webservice"` (relative) on `postRestRequest`, `putRestRequest`, `postSoapRequest`, `getRestRequest`, `deleteRestRequest`.
  - **Bug in legacy `galenReport.js`:** legacy `showDialog(stepNo, fileLink, flag)` looked for `webservice/Step-<stepNo>_Request.txt`, omitting the `<Scenario>_<TestCase>_` prefix that Java actually writes. The new drawer must construct `webservice/<Scenario>_<TestCase>_Step-<stepNo>_Request.txt` / `_Response.txt`.
- `Engine/src/main/java/org/autotest/engine/reporting/aXe/AXE.java`
  - If violations exist (`axeReport: true`), copies `ReportTemplate/aXe` to `<CurrentResultsPath>/aXe/` (`aXe/aXe.html`) and writes `aXe/data/data-list.js` (`var dataList = ...`).
- `Engine/src/main/java/org/autotest/engine/reporting/impl/html/bdd/CucumberReport.java`
  - If `bddReport: true`, writes `<CurrentResultsPath>/bdd-report.json`; legacy `summary.js` checked `cucumber-html-reports/overview-features.html` (with `cucumber-html-reports/images/favicon.png` existence probe).
- `Engine/src/main/java/org/autotest/engine/reporting/performance/PerformanceReport.java`
  - If `perfReport: true`, writes `<CurrentResultsPath>/perfLog.js` (`onPerfLog(...)`), `perfReport.html`, and raw `.har` files under `<Results>/perf/har/<pageName>/`.

---

## 2. `data.js` Schema (Exact Fields Produced by Java)

### Run / TestSet Level (`DATA.*`)
| Field | Type / Example | Producer |
|---|---|---|
| `projectName` | String (`"MobileContactE2E"`) | `HtmlSummaryHandler` |
| `releaseName` | String (`"MyRelease"` / release name) | `HtmlSummaryHandler` |
| `testsetName` | String (`"APISet"` / test set name) | `HtmlSummaryHandler` |
| `iterationMode` | String (`"ContinueOnError"`, etc.) | `HtmlSummaryHandler` |
| `runConfiguration` | String (`"Local"`, grid, etc.) | `HtmlSummaryHandler` |
| `maxThreads` | Number (`1`) | `HtmlSummaryHandler` |
| `startTime` | String (`"13-Dec-2026 03:38:53.053"`) | `HtmlSummaryHandler` |
| `endTime` | String (`"13-Dec-2026 03:39:10.010"`) | `HtmlSummaryHandler` |
| `exeTime` | String (`"00:00:16"`, `HH:mm:ss`) | `HtmlSummaryHandler` |
| `noTests` | Number (`1`) | `HtmlSummaryHandler` |
| `nopassTests` | String (`"1"`) | `HtmlSummaryHandler` |
| `nofailTests` | String (`"0"`) | `HtmlSummaryHandler` |
| `testRun` | Boolean (`true` for single TestDesign run, `false` for TestExecution suite) | `HtmlSummaryHandler` |
| `bddReport` | Boolean | `HtmlSummaryHandler` |
| `axeReport` | Boolean | `HtmlSummaryHandler` |
| `perfReport` | Boolean | `HtmlSummaryHandler` |
| `theme` | String (`"Sapphire"`, `"Amethyst"`, `"Coral"`, `"Pearl"`) | `ReportUtils.loadDefaultTheme` |
| `themes` | Array of Strings | `ReportUtils.loadDefaultTheme` |
| `EXECUTIONS` | Array of Execution objects | `HtmlSummaryHandler` |

### Execution / Test Case + Browser Level (`DATA.EXECUTIONS[i]`)
| Field | Type / Example | Producer |
|---|---|---|
| `scenarioName` | String (`"ContactListMobileE2E"`) | `HtmlTestCaseHandler` |
| `testcaseName` | String (`"UserContactMobileE2E"`) | `HtmlTestCaseHandler` |
| `description` | String (`"Test Run"`) | `HtmlTestCaseHandler` |
| `browser` | String (`"Chrome Mobile"`) | `HtmlTestCaseHandler` |
| `bversion` | String (`"158"` or `"default"`) | `HtmlTestCaseHandler` |
| `platform` | String (`"XP"`, `"Windows 11"`, `"ANY"`) | `HtmlTestCaseHandler` |
| `iterationType` | String (`"Single"`, etc.) | `HtmlTestCaseHandler` |
| `iterations` | Number (`1`) | `HtmlTestCaseHandler` |
| `startTime` | String (`"13-Dec-2026 03:38:53.053"`) | `HtmlTestCaseHandler` |
| `endTime` | String (`"13-Dec-2026 03:39:10.010"`) | `HtmlTestCaseHandler` |
| `exeTime` | String (`"00:00:16"`) | `HtmlTestCaseHandler` |
| `noTests` | Number (total step count, e.g. `38`) | `HtmlTestCaseHandler` |
| `nopassTests` | String (`"35"` — count of `DONE` + `PASSNS` + `PASS` steps; note `COMPLETE` is not added here by Java) | `HtmlTestCaseHandler` |
| `nofailTests` | String (`"0"`) | `HtmlTestCaseHandler` |
| `status` | String (`"PASS"` \| `"FAIL"`) | `HtmlTestCaseHandler` |
| `STEPS` | Array of Iteration objects | `HtmlTestCaseHandler` |

### Iteration & Reusable Nodes (`STEPS[]` / recursive `data[]`)
- **Iteration (`type: "iteration"`):** `name` (`"Iteration_1"`), `status` (`"PASS"` | `"FAIL"`), `data` (`Array` of `reusable` or `step` nodes).
- **Reusable (`type: "reusable"`):** `name`, `description`, `startTime`, `endTime`, `status` (`"PASS"` | `"FAIL"`), `data` (`Array` of nested `reusable` or `step` nodes).

### Step Node (`type: "step"` → `step.name` + `step.data.*`)
| Field | Type / Example | Notes |
|---|---|---|
| `step.name` | String (design-time step description, e.g. `"Register unique test user via POST /users"`) | Used in Group View description; currently unused in Single View |
| `step.data.stepno` | Number (`1..38`) | 1-based step index |
| `step.data.stepName` | String (`"postRestRequest"`, `"addVar"`, etc.) | Logged step/action name |
| `step.data.action` | String (`"postRestRequest"`, `"AddVar"`, etc.) | Action method name |
| `step.data.description` | String | Runtime output; multiline values end with `#CTAG` and use `<br>` |
| `step.data.status` | String | `"DONE"`, `"PASS"`, `"FAIL"`, `"COMPLETE"`, `"SCREENSHOT"`, `"DEBUG"`, `"WARNING"` (note `PASSNS`→`PASS`? Actually `Status.PASSNS.toString()` or `"PASS"`/`"FAIL"`/`"DONE"`/`"COMPLETE"` — Java stores `state.toString()`) |
| `step.data.tStamp` | String (`"13-Dec-2026 03:38:55.055"`) | Step completion timestamp |
| `step.data.link` | String (optional) | Screenshot path (`"\\img\\...png"`) or `"\\webservice"` for API calls |
| `step.data.objects` | JSON string (optional) | Galen bounding boxes `[{\"area\":\"[x,y,w,h]\",\"name\":\"...\"}]` |
| `step.data.expected` | String (optional) | Galen expected image path (`"./img/...-expected0.png"`) |
| `step.data.actual` | String (optional) | Galen actual image path (`"./img/...-actual0.png"`) |
| `step.data.comparison` | String (optional) | Galen comparison diff map path (`"./img/...-map0.png"`) |

---

## 3. Unified Status Mapping (Minimap, Chips, Badges, Counts)

Client-side counts (`passed`, `failed`, `passedSteps`, `failedSteps`, per-status chips) are **recomputed directly from `STEPS` and step statuses** rather than trusting `nopassTests` (because `HtmlTestCaseHandler` omits `COMPLETE` steps from `nopassTests` and counts `DONE` in `nopassTests`).

| Engine `Status` | Canonical Bucket | Pill / Chip Token | Minimap Color Token | Counts Toward |
|---|---|---|---|---|
| `PASS`, `PASSNS` | `pass` | Success (`success-container` / `on-success-container`) | `success` | `passedSteps` (and `PASS` chip) |
| `COMPLETE` | `complete` | Success (`success-container` / `on-success-container`) | `success` | `completeSteps` / API completed (counted as passed step execution, shown on `COMPLETE` chip) |
| `DONE` | `done` | Neutral Info (`info-container` / `on-info-container`) | `info` | `doneSteps` (`DONE` chip; non-failing execution) |
| `SCREENSHOT` | `screenshot` | Neutral Info (`info-container` / `on-info-container`) | `info` | `screenshotSteps` (`SCREENSHOT` chip; non-failing) |
| `DEBUG` | `debug` | Neutral Info (`info-container` / `on-info-container`) | `info` | `debugSteps` (`DEBUG` chip; note Java `HtmlTestCaseHandler` increments `FailedSteps` on `DEBUG` — UI preserves test-case `status` from engine while categorizing the step badge as neutral info `DEBUG` per spec) |
| `WARNING` | `warning` | Warning Amber (`warning-container` / `on-warning-container`) | `warning` | `warningSteps` (`WARNING` chip) |
| `FAIL`, `FAILNS` | `fail` | Error (`error-container` / `on-error-container`) | `error` | `failedSteps` (`FAIL` chip & "Show only failed") |

---

## 4. UI Element → Data Field Map (All 4 Screens)

### Shared Chrome (Sidebar, Top Bar, Theme)
| UI Element | Source / Mapping |
|---|---|
| Brand & Engine badge (`AutoTest`, `Engine v2.0`) | Static brand + engine info (`JDK` version only available in `console.txt` / `logs/*.txt`; hide `JDK` chip if not parsed from `console.txt` or omit on summary/detail) |
| Sidebar nav: Summary | `summary.html` (active on Summary) |
| Sidebar nav: Test Cases | `detailed.html` (active on Detail; from Summary links to `detailed.html` defaulting to first execution or `BRO=ALL`) |
| Sidebar nav: Console Log | `console.html` (new UI viewer for `console.txt`, with `?log=logs/<Scenario>_<TestCase>.txt` support for per-test-case logs) |
| Sidebar nav: Accessibility (aXe) | `aXe/aXe.html` — rendered/enabled only when `DATA.axeReport === true` |
| Sidebar nav: BDD Report | `cucumber-html-reports/overview-features.html` (or `bdd-report.json`) — rendered/enabled only when `DATA.bddReport === true` |
| Sidebar nav: Performance | `perfReport.html` — rendered/enabled only when `DATA.perfReport === true` |
| Breadcrumb `Run #N` | **DEFERRED (phase 2)** — hide when `HISTORY_ENABLED === false` |
| Breadcrumb timestamp | `DATA.startTime` |
| Global search input | Client-side filter on `EXECUTIONS` (Summary), `STEPS` (Detail), or log blocks (Console) |
| Theme switcher (`Light` / `Dark` / `System`) | `localStorage` (`autotest.report.theme`) + `prefers-color-scheme`, seeded from `DATA.theme` mapping if no user override exists |
| Print / PDF button | `window.print()` with `@media print` rules |

### Screen 1: Run Summary (`summary.html`)
| UI Element | Source / Mapping |
|---|---|
| Run title (`<h1>`) | `DATA.testRun ? (EXECUTIONS[0].scenarioName + " : " + EXECUTIONS[0].testcaseName) : (DATA.releaseName + " : " + DATA.testsetName)` (no `Run #N` in phase 1) |
| Overall status badge (`ALL PASSED` / `N FAILED`) | Computed from `Number(DATA.nofailTests) === 0 && Number(DATA.nopassTests) > 0` |
| Run config chip (`Local`) | `DATA.runConfiguration` |
| Metadata: Parallel Threads, Start, End, Duration | `DATA.maxThreads`, `DATA.startTime`, `DATA.endTime`, `DATA.exeTime` |
| All-passed banner | Shown when `Number(DATA.nofailTests) === 0 && DATA.EXECUTIONS.length > 0`; count & browser count & pass rate computed client-side |
| KPI Card: Total Tests + scenarios count | `DATA.noTests` (or `DATA.EXECUTIONS.length`) + distinct `scenarioName` count |
| KPI Card: Passed + total steps | `DATA.nopassTests` + sum of `exe.noTests` across `DATA.EXECUTIONS` |
| KPI Card: Failed | `DATA.nofailTests` (without flaky count in phase 1) |
| KPI Card: Pass Rate | Computed `(passed / total * 100).toFixed(1) + "%"` |
| KPI Card: Total Duration + Avg/test | `DATA.exeTime` + client-side average (`sum(exeTime) / EXECUTIONS.length`) |
| KPI Cards: `Show deltas vs #N` & delta chips | **DEFERRED (phase 2)** — gated by `HISTORY_ENABLED = false` (not rendered) |
| `Run History` card (trend chart + Recent 8 runs) | **DEFERRED (phase 2)** — gated by `HISTORY_ENABLED = false` (not rendered) |
| `Execution Proportion` bar + median API latency | Computed from `nopassTests` / `nofailTests`; median API latency computed client-side by parsing `[<ms>ms]` from `webservice` `COMPLETE` step descriptions (shown only if >=1 API step exists) |
| `Results by Browser` breakdown | Computed client-side by grouping `DATA.EXECUTIONS` by `browser` + `bversion` |
| `Failures` triage panel | Computed client-side by scanning `EXECUTIONS` → `STEPS` for steps with `status === "FAIL"` (or `"FAILNS"`/`"DEBUG"`); links to `detailed.html?SC=...&TC=...#step-<stepno>`. Hidden when 0 failures |
| Detailed Report toolbar: `All`, `Passed`, `Failed` chips | Computed client-side from `DATA.EXECUTIONS` |
| Detailed Report toolbar: `Flaky only` chip | **DEFERRED (phase 2)** — gated by `HISTORY_ENABLED = false` (not rendered) |
| View toggle (`Single View` / `Group View`) | Existing `Single View` vs `Group View` matrix |
| Density toggle + Columns menu | Client-side Angular state (`Compact`/`Comfortable`; column visibility toggles) |
| Single View columns: Status, Scenario, Test Case (+ `API · N` badge), Browser, Version, Platform, Iterations, Execution Time | `exe.status`, `exe.scenarioName`, `exe.testcaseName` (deep link `detailed.html?SC=...&TC=...&BRO=...&BROV=...&PLATF=...&ITYPE=...`), API call count computed from `STEPS`, `exe.browser`, `exe.bversion`, `exe.platform`, `exe.iterations`, `exe.exeTime` |
| Single View column: `Last 10 runs` & `Flaky` badge | **DEFERRED (phase 2)** — gated by `HISTORY_ENABLED = false` (not rendered) |
| Group View matrix | Pivoted `EXECUTIONS` by `(scenarioName, testcaseName)` × browser profile (`browser`, `bversion`, `platform`, `iterationType`), preserving `N/A` and deep links |
| Pagination footer | Client-side Angular pagination (`pageSize`, `currentPage`) |

### Screen 2: Test Case Detail (`detailed.html`)
| UI Element | Source / Mapping |
|---|---|
| Breadcrumb (`Scenario` → `TestCase`) | `Params.SC`, `Params.TC` (with `Run #N` **DEFERRED (phase 2)**) |
| Header Card: Scenario, Test Case, Status badge, `N API calls` badge | `cDetails.scenarioName`, `cDetails.testcaseName`, `cDetails.status`, API step count computed from `STEPS` |
| Browser Switcher (`Chrome Mobile 158`, `ALL` Group View, etc.) | Built from matching `DATA.EXECUTIONS` for `(Params.SC, Params.TC)` (`views` / `browserHeaders`) |
| Metadata grid: Browser, Platform, Start Time, End Time, Duration, Passed Steps, Failed Steps | `cDetails.browser` + `cDetails.bversion`, `cDetails.platform`, `cDetails.startTime`, `cDetails.endTime`, `cDetails.exeTime`, `cDetails.nopassTests`, `cDetails.nofailTests` |
| Step Timeline Minimap | Flattened steps from `cDetails.STEPS`, color-coded by `status` (`PASS`/`COMPLETE`, `FAIL`, `DONE`), clicking scrolls to `#step-<stepno>` |
| Filter bar: Status chips (`All`, `PASS`, `FAIL`, `COMPLETE`, `DONE`), `Has API calls`, search input, `Show only failed`, `Mask secrets` | Computed client-side over `cDetails.STEPS`; secret masking masks `Authorization=Bearer ...`, tokens, passwords in descriptions/inputs |
| Collapsible Iteration & Reusable groups | `iteration` and nested `reusable` nodes in `cDetails.STEPS` |
| Steps Table: `Step`, `Step Name`, `Description`, `Status`, `Time`, `Actions` | `stepno`, `stepName`, `description` (for API steps, enriched with parsed method/status/latency/endpoint from preceding `setEndPoint` + `description`), `status`, `tStamp`; Actions column shows `View API message` (`link === "\\webservice"`), `View screenshot` (`link` ending in `.png`), or `Compare images` (`expected`/`actual`/`comparison` present) |
| Auto-expanded Assertion Error card on failed steps | Parsed client-side from `step.data.description` when `status === "FAIL"` / `"FAILNS"` / `"DEBUG"` (e.g., extracting Expected vs Actual when present in message like `Expected ...` / `but should be ...` / `but is expected to be ...`, otherwise showing full failure message without fabricating fields) |
| Group View (`BRO=ALL`) | Multi-browser step comparison matrix from `getGRPExedata()` |
| Footer actions: `Back to summary`, `Download log` / `View log`, `Performance report` | `summary.html`, `console.html?log=logs/<SC>_<TC>.txt` + raw `logs/<SC>_<TC>.txt`, `perfReport.html?SC=...&TC=...` (shown only if `DATA.perfReport`) |

### Screen 3: Step Evidence Drawer (Overlay in `detailed.html`)
| UI Element | Source / Mapping |
|---|---|
| Drawer header: `Step #N`, `stepName`, `status`, Prev/Next API call (`1 / N`), Expand width, Close (`Esc`) | Selected step in `detailed.html`; Prev/Next iterates over API steps in current view |
| Tabs: `Screenshot` / `API Message` / `Comparison` | `API Message` shown when step is a webservice request; `Screenshot` shown when `step.data.link` is an image (or shows designed empty state); `Comparison` shown **only** when `step.data.expected`, `step.data.actual`, and `step.data.comparison` exist (Galen visual comparison) |
| API Summary Strip: Method, URL, Status chip + text, Time, Size, Timestamp | **Method** from `action` (`postRestRequest`→`POST`, etc.); **URL** from preceding `setEndPoint` step; **Status code** + **Time (ms)** parsed from `description` (`Response received in : [945ms] with Status code : 201`); **Size** computed from response body bytes; **Timestamp** from `tStamp` |
| Failed API hint line | Derived from failure step description / following assertion step (`assertResponseCode`, etc.) if present |
| `Compare with previous passing call` button | **DEFERRED (phase 2)** — gated by `HISTORY_ENABLED = false` (not rendered) |
| Mode toggle (`Request` / `Response` / `Both`), `Highlight stored vars (%var%)` | Client-side state; highlights `%var%` tokens from preceding `addVar` / `storeJSONelement` steps and `{Sheet:Col}` tokens |
| Request Headers table + `Reveal secrets` toggle | Derived from preceding `addHeader` / `setBasicAuthorization` steps before the request (`closeConnection` resets); masks `Authorization` / token / password values by default |
| Response Headers table (`content-type`, `x-request-id`, etc.) | **NOT AVAILABLE** in current engine (`Webservice.java` does not persist HTTP response headers to `data.js` or `Response.txt`). Hide Response Headers block when empty (`x-request-id` not fabricated) |
| Request & Error/Success Response Bodies (line numbers, JSON pretty-print, copy, copy as cURL, download `.json`, non-JSON/large truncation) | Read from `webservice/<SC>_<TC>_Step-<stepno>_Request.txt` and `..._Response.txt` (see Section 4 regarding `file://` access!) |
| Screenshot Tab: zoom (`100%`, `150%`, `Fit`), Open in new tab, Download, Galen bounding-box overlay (`objects`) | `step.data.link` (e.g. `./img/...png`) + `step.data.objects` |
| Comparison Tab: Expected / Actual / Diff Map | `step.data.expected`, `step.data.actual`, `step.data.comparison` (hidden when absent; baseline-vs-previous-run comparison is **DEFERRED (phase 2)**) |

### Screen 4: Console Log Viewer (`console.html`)
| UI Element | Source / Mapping |
|---|---|
| Run Information collapsible card (`autotest.engine`, `java.version`, `os.name`, `file.encoding`, `Scenario`, `TestCase`, `Browser`, `Running Iteration`, start timestamp) | Parsed from header block of `logs/<SC>_<TC>.txt` or `console.txt` (`Run Information ...`) |
| Toolbar: Search + match counter, Level filter (`All`, `PASS`, `COMPLETE`, `DONE`, `FAIL`), Wrap lines, `Jump to first failure`, `Copy all`, `Download .txt`, Raw/Parsed toggle | Client-side parser over `console.txt` (or `?log=logs/<SC>_<TC>.txt`) splitting on `========` step separators (`Step:N | Object:... | Action:... | Input:... | Condition:... | @timestamp` + `[STATUS] | message`), with raw text fallback if structured blocks aren't matched |
| `Passing / Failed run` variant switcher in design | Design-only demo control — **NOT RENDERED** in production |

---

## 5. Approved Build & Java Decisions

1. **CSS & Offline Assets (`media-ui-v1/`):**
   - Tailwind CSS v3 source and config live in `tools/report-ui/` with `npm run build:css` outputting static `Resources/Configuration/ReportTemplate/media-ui-v1/css/report-ui.css` (zero runtime Node dependency).
   - `IBM Plex Sans` and `JetBrains Mono` `.woff2` files, `angular.min.js`, and an inline Lucide SVG sprite live under `Resources/Configuration/ReportTemplate/media-ui-v1/`.
   - `HtmlSummaryHandler` copies `media-ui-v1/` when missing or when `version.txt` differs (leaving legacy `media/` untouched for older reports) and rewrites `../../../../media-ui-v1` → `media-ui-v1` in standalone mode.
2. **Companion `.js` Files for `file://` Access:**
   - Java emits `console-data.js`, `logs/logs-data.js`, and `webservice/webservice-data.js` alongside the existing `.txt` files (UTF-8, JSON-escaped with `</script>` → `<\/script>` and `\u2028`/`\u2029` escaped, capped at 2 MB per body with a `truncated` flag).
   - Frontend uses `<script>` companion data when present, `fetch()` fallback over `http(s)://`, and a designed prompt (`"Open from a web server or re-run to enable body view"`) for older reports opened over `file://`.
3. **Webservice Error Body Capture (`Webservice.java`):**
   - On HTTP status `>= 400`, `Webservice.returnResponseDetails()` reads `getErrorStream()` (instead of throwing on `getInputStream()`), saves it to `Response.txt`, and preserves existing pass/fail and exception behavior (verified by TestNG tests for 200, 201, 401, and 500).
