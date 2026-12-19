# AutoTest Installation & Setup

## How to Install

Download and extract `autotest-2.0-setup.zip` (built via `mvn clean install` in `Dist/target/`).

> *installation_location* below refers to the directory where you extracted `autotest-2.0-setup.zip` (or `Dist/release/` when running from source).

### Java Requirement

AutoTest 2.0 requires **JDK 17** or newer.

- `Run.bat` (Windows) and `Run.command` (macOS / Linux) automatically locate Java from `JAVA_HOME`, `PATH`, Windows Registry, or standard JDK 17 install paths.

---

## Launching the Desktop IDE

### Windows

Double-click `Run.bat` inside *installation_location* (or run `Run.bat` from a terminal).

### macOS / Linux

Open a terminal in *installation_location* and run:

```bash
chmod +x Run.command
./Run.command
```

On macOS, if Gatekeeper shows a quarantine warning after downloading an archive:

```bash
xattr -d -r com.apple.quarantine /path/to/autotest-2.0
```

---

## Browser Drivers

AutoTest uses **WebDriverManager** at runtime to detect your installed **Chrome**, **Edge**, and **Firefox** versions and download/cache matching driver binaries automatically.

If you need custom offline driver paths (for example on air-gapped machines or macOS/Linux custom binaries), configure them in the IDE under **Configuration -> Browser Configuration** or in a project's `Settings/DriverSettings.Properties`.

---

## Sikuli OCR Support (Optional)

If you use image-based OCR actions in AutoTest, download the Tesseract language data files (`tessdata`) and place them in:

- **Windows:** `%APPDATA%\Sikulix\SikulixTesseract\tessdata`
- **macOS:** `~/Library/Application Support/Sikulix/SikulixTesseract/tessdata`
- **Linux:** `~/.Sikulix/SikulixTesseract/tessdata`

---

## Included Sample Projects

- **WebserviceDemoProject:** Demonstrates REST (`GET`, `POST`, `PUT`, `DELETE`) and SOAP (`POST`) API automation with JSONPath/XPath assertions.
- **RestfulBookerE2E:** Demonstrates combined browser UI form submission and backend REST API verification (`EndToEndTests/ContactUsE2E`).
- **DemoProject:** Reference scenarios covering Accessibility testing (`AccessibilityTesting/AccessibilityActions` via aXe), AngularJS (`ngwebdriver`), Galen layout assertions, database actions, and mobile/emulator configurations.
