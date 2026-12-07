# AutoTest

**AutoTest** is a multi-module, scriptless and extensible Java test automation framework for Web, Mobile, Database, Image, Accessibility, Performance, and REST/SOAP API testing, with both a desktop IDE and CLI runner.

---

## Documentation

- [QUICKSTART.md](QUICKSTART.md) — Unpack or build, launch the IDE, and run headless CLI tests in under 5 minutes
- [ARCHITECTURE.md](ARCHITECTURE.md) — Module layout, execution pipeline, WebDriverManager, and reporting architecture
- [Resources/Installation.md](Resources/Installation.md) — Platform driver notes, Sikuli OCR setup, and sample projects

---

## Modules

| Module | Artifact | Description |
|---|---|---|
| `Datalib` | `autotest-datalib-2.0.jar` | Test models, Object Repository, project & driver settings |
| `TestData - Csv` | `autotest-testdata-csv-2.0.jar` | CSV test data provider (`org.autotest.testdata.csv`) |
| `Engine` | `autotest-engine-2.0.jar` | Core execution engine, WebDriver/Appium/REST/DB commands, HTML/Extent/Slack/Email reporters |
| `IDE` | `autotest-ide-2.0.jar` | Swing/JavaFX desktop IDE & CLI entry point (`org.autotest.ide.main.Main`) |
| `GridNode` | `autotest-gridnode-2.0.jar` | Selenium Grid node launcher UI |
| `StoryWriter` | `autotest-storywriter-2.0-full.jar` | BDD Gherkin feature editor tool |
| `ExtensionConnect` | `autotest-extensionconnect-2.0.jar` | Browser recorder/heal WebSocket bridge |
| `Dist` | `autotest-2.0-setup.zip` | Release assembly staging runnable `Dist/release/` |

---

## Prerequisites

- **JDK 17** (`javac` / `java` 17+)
- **Apache Maven 3.6+** (for building from source)

---

## Build & Run

Build all modules, run unit tests, and assemble the runnable distribution in `Dist/release/` and `Dist/target/autotest-2.0-setup.zip`:

```bash
mvn clean install
```

### Launch AutoTest Desktop IDE

- **Windows:** run `Dist\release\Run.bat`
- **macOS / Linux:** `chmod +x Dist/release/Run.command && ./Dist/release/Run.command`

### Headless CLI Execution Examples

Run from `Dist/release/` (or an extracted `autotest-2.0/` release folder):

```bash
# REST API test
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\WebserviceDemoProject" -scenario "Rest" -testcase "GET" -browser "No Browser"

# End-to-End Web + API test in Chrome Headless
Run.bat -run -dont_launch_report -standalone_report -project_location "Projects\RestfulBookerE2E" -scenario "EndToEndTests" -testcase "ContactUsE2E" -browser "Chrome Headless"
```

CLI runs exit `0` when all executed test cases pass and `1` on failures or invalid arguments. See [QUICKSTART.md](QUICKSTART.md) for all flags and report outputs.

---

## Custom Actions & Data Providers

Custom action packages and test data providers are configured in `Configuration/package.properties`:

```properties
actions=org.autotest.engine.commands
dataprovider=org.autotest.testdata.csv
```

Use `Configuration/SampleScript.java` as a starter template for custom Java commands under `org.autotest.engine.*`.

---

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening pull requests.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
