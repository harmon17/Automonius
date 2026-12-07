# AutoTest Architecture

**AutoTest 2.0** (`org.autotest.*`) is a multi-module Java 17 test automation platform combining a Swing/JavaFX desktop IDE, a keyword-driven execution engine, dynamic WebDriver management, and multi-channel reporting.

---

## 1. Maven Module Layout

| Module | Artifact | Role |
|---|---|---|
| Root POM | `org.autotest:autotest:2.0` | Shared dependency versions, Java 17 compiler config, `Dist/release` clean hook |
| `Datalib` | `autotest-datalib-2.0.jar` | Core domain models (`Project`, `Scenario`, `TestCase`, `TestSet`, `ObjectRepository`, `ProjectSettings`, `DriverSettings`) |
| `TestData - Csv` | `autotest-testdata-csv-2.0.jar` | Default CSV test data provider (`org.autotest.testdata.csv`) |
| `Engine` | `autotest-engine-2.0.jar` | Execution engine, CLI parser, Selenium/Appium/REST/SOAP/DB/aXe/Galen/Sikuli commands, WebDriverManager integration, reporters |
| `ExtensionConnect` | `autotest-extensionconnect-2.0.jar` | WebSocket server bridge for browser recorder / heal extensions |
| `IDE` | `autotest-ide-2.0.jar` | Desktop IDE (`AppMainFrame`, test editor, Object Repository tree, Test Lab) and primary entry point (`org.autotest.ide.main.Main`) |
| `GridNode` | `autotest-gridnode-2.0.jar` | Standalone Selenium Grid node launcher UI (`org.autotest.gridnode.GridNode`) |
| `StoryWriter` | `autotest-storywriter-2.0-full.jar` | Standalone BDD Gherkin feature editor (`org.autotest.storywriter.bdd.ui.UIControl`) |
| `Dist` | `autotest-2.0-setup.zip` | Assembly module staging `Dist/release/` and building the distributable ZIP |
| `QcConnection` *(optional profile `qc-com`)* | `autotest-qc-connection-2.0.jar` | Optional COM-based ALM/QC integration |

### Module Dependency Flow

```
Datalib ──► TestData - Csv ──► Engine ──► IDE ──► Dist (autotest-2.0-setup.zip)
                                 ▲         ▲
                        ExtensionConnect ──┘
```

`GridNode` and `StoryWriter` build as standalone helper JARs bundled into `Dist/release/GridNode/` and `Dist/release/Tools/`.

---

## 2. Startup & Execution Flow

### Entry Point (`Run.bat` / `Run.command` -> `Main`)
1. Launchers locate JDK 17+ and invoke `org.autotest.ide.main.Main` with `-Xms128m -Xmx1024m -Dfile.encoding=UTF-8` and `lib/*;lib/clib/*` on the classpath.
2. **GUI mode** (no arguments): initializes `TestDataFactory`, `About`, `Encryption`, `MethodInfoManager`, and `ByObjectProp`, then opens `Splash` and `AppMainFrame`.
3. **CLI mode** (with arguments): checks `UICli.exe(args)` (`-v`, `-version`, `-bDate`, `-bTime`, `-bVersion`), otherwise delegates to `LookUp.exeWithStatus(args)` and exits the JVM with status `0` (pass) or `1` (fail/error).

### Engine Pipeline
1. `CLI.executeWith(...)` populates `GlobalSettings` (`RunManager.getGlobalSettings()`).
2. `Control.call()` loads `ProjectRunner`, initializes `ConsoleReport` and `WebDriverFactory.initDriverLocation(...)`, builds the execution queue (`RunManager.loadRunManager()`), and creates `SummaryReport`.
3. `ThreadPool` dispatches each `RunContext` as a `Task`:
   - `Task` resolves the `TestCase` and drives `TestCaseRunner` across data iterations.
   - `TestStepRunner` resolves parameters and invokes command actions via `MethodExecutor` (discovered from packages listed in `Configuration/package.properties`).
   - `TestCaseReport` records step statuses, screenshots, and logs.
4. `Control.start()` captures `lastRunPassed` from `ReportManager.isPassed()` before resetting state, handles optional retries, and finalizes `ConsoleReport`.

---

## 3. Driver & Browser Management

`org.autotest.engine.drivers.WebDriverFactory` supports:
- **Browsers:** `Chrome`, `Chrome Headless`, `Edge`, `Firefox`, `HtmlUnit`, `IE`, `Opera`, `Safari`, `Emulator`, and `No Browser` (for API/DB-only runs).
- **Dynamic driver resolution:** On startup, `WebDriverFactory` checks the installed local browser version (via Windows Registry / binary inspection) against any configured local driver binary and falls back to **WebDriverManager** (`io.github.bonigarcia.wdm.WebDriverManager`) for `chromedriver`, `msedgedriver`, and `geckodriver`.
- **Remote / Grid execution:** Controlled via project `RunSettings` (`ExecutionMode` -> Grid hub URL).

---

## 4. Reporting Architecture

`SummaryReport` broadcasts lifecycle events (`createReport`, `updateTestCaseResults`, `finalizeReport`) to registered `SummaryHandler` implementations:
- **`HtmlSummaryHandler` (PrimaryHandler):** Writes `data.js`, `summary.html`, `detailed.html`, and `Latest/` mirror. With `-standalone_report`, copies `media/` assets into the timestamped result directory and rewrites relative `../../../../media` links to `media`.
- **`ExtentSummaryHandler`:** Generates Extent HTML reports when enabled in `RunSettings`.
- **`AXE`:** Aggregates aXe accessibility violations into `aXe/aXe.html` and `aXe/data/data-list.js`.
- **`PerformanceReport`:** Captures HAR / page-load timings when enabled.
- **`SlackSummaryHandler` / `Mailer` / `TMIntegration`:** Optional notifications and test-management sync (Azure DevOps, Jira/Zephyr, TestRail, ReportPortal, etc.).

---

## 5. Configuration & Extensibility

Runtime configuration lives in `Configuration/`:
- `app.settings` — Default wait times, log settings, UI theme (`Sapphire`), addon/HAR ports.
- `package.properties` — Comma-separated Java packages scanned for custom `@Action` commands (`actions=org.autotest.engine.commands`) and data providers (`dataprovider=org.autotest.testdata.csv`).
- `SampleScript.java` — Starter template for implementing custom Java actions under `org.autotest.engine.*`.
- `ReportTemplate/` — HTML, Extent, Excel, aXe, and email templates packaged with the distribution.
