# AutoTest QuickStart Guide

Get AutoTest 2.0 running from a release ZIP or source build in under 5 minutes.

---

## Prerequisites

- **JDK 17** (e.g., Eclipse Temurin, OpenJDK, Microsoft Build of OpenJDK)
- **Apache Maven 3.6+** (only required when building from source)
- **Browser(s):** Google Chrome, Microsoft Edge, or Mozilla Firefox for UI tests. Matching WebDriver binaries (`chromedriver`, `msedgedriver`, `geckodriver`) are resolved automatically at runtime via WebDriverManager.

---

## Option A: Run from Release Archive (`autotest-2.0-setup.zip`)

1. Extract `autotest-2.0-setup.zip` into a directory of your choice (e.g., `C:\Tools\autotest-2.0`).
2. Launch the **Desktop IDE**:
   - **Windows:** Double-click `Run.bat` (or run `Run.bat` from a terminal).
   - **macOS / Linux:**
     ```bash
     chmod +x Run.command
     ./Run.command
     ```
   > **Note:** `Run.bat` and `Run.command` automatically detect `JAVA_HOME`, `java` on `PATH`, Windows Registry `JAVA_HOME`, or standard JDK 17 install paths.

---

## Option B: Build from Source

From the repository root:

```bash
mvn clean install
```

This compiles all 9 Maven modules, runs unit tests, stages the runnable distribution in `Dist/release/`, and creates `Dist/target/autotest-2.0-setup.zip`.

Launch the staged build directly:

```bash
# Windows
Dist\release\Run.bat

# macOS / Linux
chmod +x Dist/release/Run.command && ./Dist/release/Run.command
```

---

## Run Your First Test Case via CLI (Headless / CI)

Run from inside `Dist/release/` (or the unpacked `autotest-2.0/` folder):

### 1. REST API Smoke Test (`WebserviceDemoProject`)

```bash
# Windows
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\WebserviceDemoProject" -scenario "Rest" -testcase "GET" -browser "No Browser"

# macOS / Linux
./Run.command -run -dont_launch_report -standalone_report -project_location "Projects/WebserviceDemoProject" -scenario "Rest" -testcase "GET" -browser "No Browser"
```

### 2. End-to-End Web + API Test (`RestfulBookerE2E`)

```bash
# Chrome Headless (recommended for CI)
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\RestfulBookerE2E" -scenario "EndToEndTests" -testcase "ContactUsE2E" -browser "Chrome Headless"

# Microsoft Edge
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\RestfulBookerE2E" -scenario "EndToEndTests" -testcase "ContactUsE2E" -browser "Edge"
```

### 3. Accessibility Check (`DemoProject`)

```bash
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\DemoProject" -scenario "AccessibilityTesting" -testcase "AccessibilityActions" -browser "Chrome Headless"
```

---

## CLI Options & Exit Codes

| Flag | Description |
|---|---|
| `-run` | Execute the selected test case or test set |
| `-project_location <path>` | Path to the AutoTest project directory |
| `-scenario <name>` / `-testcase <name>` | Single test case execution |
| `-release <name>` / `-testset <name>` | Test set execution (optional `-tags <tag1,tag2>`) |
| `-browser <name>` | `Chrome`, `Chrome Headless`, `Edge`, `Firefox`, or `No Browser` |
| `-dont_launch_report` | Suppress auto-opening the HTML report in a browser (CI-safe) |
| `-standalone_report` | Bundle `media/` assets directly inside the timestamped result folder |
| `-v` / `-version` | Print AutoTest build version and timestamp |
| `-help` | Print full CLI option list |

**Exit Codes:**
- `0` — Test execution passed (`PassedTestCases > 0` and `FailedTestCases == 0`), or info command succeeded.
- `1` — One or more test cases failed, an uncaught execution error occurred, or CLI arguments were invalid.

---

## Where Reports & Logs Are Written

Each run writes timestamped artifacts under `<project>\Results\...\<timestamp>\` (and mirrors the latest run to `Latest\`):
- `summary.html` & `detailed.html` — Interactive HTML test reports
- `console.txt` — Full stdout/stderr execution log
- `img/` — Captured step screenshots
- `webservice/` — Request/response payloads for REST/SOAP steps
- `aXe/aXe.html` — Accessibility audit report (when aXe actions are executed)
