/*
 * Copyright 2026 Henrie Kenneth Mesa (Modified for AutoTest)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
// Modified: removed proprietary cloud/FASTEST driver logic;
//           added dynamic ChromeDriver, EdgeDriver, and GeckoDriver management via WebDriverManager.
package org.autotest.engine.drivers;

import org.autotest.datalib.settings.ProjectSettings;
import org.autotest.datalib.settings.emulators.Emulator;
import org.autotest.engine.constants.FilePath;
import org.autotest.engine.constants.SystemDefaults;
import org.autotest.engine.core.Control;
import org.autotest.engine.core.RunContext;
import org.autotest.engine.drivers.customWebDriver.EmptyDriver;
import org.autotest.engine.drivers.customWebDriver.ExtendedHtmlUnitDriver;
import org.autotest.engine.drivers.findObjectBy.support.ByObjectProp;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.galenframework.config.GalenConfig;
import com.galenframework.config.GalenProperty;
import com.gargoylesoftware.htmlunit.BrowserVersion;
import com.google.gson.Gson;
import io.github.bonigarcia.wdm.WebDriverManager;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.MalformedURLException;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Properties;
import java.util.Set;
import java.util.function.Supplier;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.http.client.HttpClient;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.entity.ContentType;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.HttpClients;
import org.openqa.selenium.Capabilities;
import org.openqa.selenium.Dimension;
import org.openqa.selenium.MutableCapabilities;
import org.openqa.selenium.Platform;
import org.openqa.selenium.Proxy;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.edge.EdgeDriver;
import org.openqa.selenium.edge.EdgeOptions;
import org.openqa.selenium.firefox.FirefoxDriver;
import org.openqa.selenium.firefox.FirefoxOptions;
import org.openqa.selenium.firefox.FirefoxProfile;
import org.openqa.selenium.ie.InternetExplorerDriver;
import org.openqa.selenium.ie.InternetExplorerOptions;
import org.openqa.selenium.logging.LoggingPreferences;
import org.openqa.selenium.opera.OperaDriver;
import org.openqa.selenium.opera.OperaOptions;
import org.openqa.selenium.phantomjs.PhantomJSDriver;
import org.openqa.selenium.remote.CapabilityType;
import org.openqa.selenium.remote.DesiredCapabilities;
import org.openqa.selenium.remote.HttpCommandExecutor;
import org.openqa.selenium.remote.RemoteWebDriver;
import org.openqa.selenium.safari.SafariDriver;
import org.openqa.selenium.safari.SafariOptions;

public class WebDriverFactory {

	public enum Browser {

		FireFox("Firefox"), Chrome("Chrome"), IE("IE"), Edge("Edge"), Opera("Opera"), Safari("Safari"),
		ChromeHeadless("Chrome Headless"), ChromeMobile("Chrome Mobile"), HtmlUnit("HtmlUnit"), PhantomJS("PhantomJS"),
		Empty("No Browser"), ProtractorJS("ProtractorJS"), Emulator("Emulator");

		private final String browserValue;

		Browser(String value) {
			browserValue = value;
		}

		public String getBrowserValue() {
			return browserValue;
		}

		public boolean isHeadLess() {
			return this == HtmlUnit || this == PhantomJS || this == Empty || this == ChromeHeadless;
		}

		@Override
		public String toString() {
			return getBrowserValue();
		}

		public static Browser fromString(String browserName) {
			for (Browser browser : values()) {
				if (browser.browserValue.equalsIgnoreCase(browserName)) {
					return browser;
				}
			}
			return Emulator;
		}

		public static ArrayList<String> getValuesAsList() {
			ArrayList<String> browserList = new ArrayList<>();
			for (Browser browser : values()) {
				if (!browser.equals(Emulator)) {
					browserList.add(browser.getBrowserValue());
				}
			}
			return browserList;
		}

	}

	public static ArrayList<String> getPlatFormList() {
		ArrayList<String> platFormList = new ArrayList<>();
		for (Platform platForm : Platform.values()) {
			platFormList.add(platForm.name());
		}
		return platFormList;
	}

	public static void initDriverLocation(ProjectSettings settings) {
		ByObjectProp.load();
		System.setProperty("firefox.bin.path", resolve(settings.getDriverSettings().getFirefoxBinaryPath()));
		initChromeDriver(resolve(settings.getDriverSettings().getChromeDriverPath()));
		System.setProperty("webdriver.ie.driver", resolve(settings.getDriverSettings().getIEDriverPath()));
		initEdgeDriver(resolve(settings.getDriverSettings().getEdgeDriverPath()));
		initGeckoDriver(resolve(settings.getDriverSettings().getGeckcoDriverPath()));
		GalenConfig.getConfig().setProperty(GalenProperty.SCREENSHOT_FULLPAGE,
				String.valueOf(Control.exe.getExecSettings().getRunSettings().getTakeFullPageScreenShot()));
		GalenConfig.getConfig().setProperty(GalenProperty.SCREENSHOT_AUTORESIZE, "false");
		GalenConfig.getConfig().setProperty(GalenProperty.SCREENSHOT_FULLPAGE_SCROLLWAIT, "200");
	}

	/**
	 * Resolves the ChromeDriver binary dynamically at runtime via local version check
	 * and {@link WebDriverManager#chromedriver()} fallback.
	 */
	private static void initChromeDriver(String configuredPath) {
		String[] chromeRegKeys = {
			"HKLM\\SOFTWARE\\Google\\Chrome\\BLBeacon",
			"HKCU\\SOFTWARE\\Google\\Chrome\\BLBeacon",
			"HKLM\\SOFTWARE\\WOW6432Node\\Google\\Chrome\\BLBeacon"
		};
		initManagedDriver("ChromeDriver", "webdriver.chrome.driver", configuredPath,
				chromeRegKeys, true, WebDriverManager::chromedriver);
	}

	/**
	 * Resolves the EdgeDriver binary dynamically at runtime via local version check
	 * and {@link WebDriverManager#edgedriver()} fallback.
	 */
	private static void initEdgeDriver(String configuredPath) {
		String[] edgeRegKeys = {
			"HKCU\\Software\\Microsoft\\Edge\\BLBeacon",
			"HKLM\\SOFTWARE\\Microsoft\\Edge\\BLBeacon",
			"HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Edge\\BLBeacon"
		};
		initManagedDriver("EdgeDriver", "webdriver.edge.driver", configuredPath,
				edgeRegKeys, true, WebDriverFactory::createEdgeWebDriverManager);
	}

	private static WebDriverManager createEdgeWebDriverManager() {
		WebDriverManager wdm = WebDriverManager.edgedriver();
		try {
			URL edgeHost = new URL("https://msedgedriver.microsoft.com/");
			wdm.driverRepositoryUrl(edgeHost);
			wdm.config()
					.setEdgeDriverUrl(edgeHost)
					.setEdgeDownloadUrlPattern("https://msedgedriver.microsoft.com/%s/edgedriver_%s%s.zip");
		} catch (MalformedURLException ignored) {
		}
		return wdm;
	}

	/**
	 * Resolves the GeckoDriver binary dynamically at runtime via configured local path
	 * or {@link WebDriverManager#firefoxdriver()} when missing.
	 */
	private static void initGeckoDriver(String configuredPath) {
		initManagedDriver("GeckoDriver", "webdriver.gecko.driver", configuredPath,
				null, false, WebDriverManager::firefoxdriver);
	}

	/**
	 * Resolves a browser driver executable dynamically with offline local fallback.
	 * Uses the configured binary offline when present and (if {@code matchBrowserMajor} is true)
	 * major-version compatible; otherwise downloads/caches via {@link WebDriverManager}, falling
	 * back to the configured local binary if WebDriverManager cannot reach the network.
	 */
	private static void initManagedDriver(String label, String sysProp, String configuredPath,
			String[] browserRegKeys, boolean matchBrowserMajor, Supplier<WebDriverManager> wdmSupplier) {
		File configured = (configuredPath != null && !configuredPath.isEmpty()) ? new File(configuredPath) : null;
		if (configured != null && configured.exists() && configured.isFile()) {
			if (!matchBrowserMajor) {
				System.out.println("[" + label + "] Using configured driver: " + configured.getAbsolutePath());
				System.setProperty(sysProp, configured.getAbsolutePath());
				return;
			}
			String browserVer = getInstalledBrowserVersion(label, browserRegKeys);
			String driverVer = getDriverBinaryVersion(label, configured);
			if (browserVer != null && driverVer != null) {
				String browserMajor = browserVer.split("\\.")[0];
				String driverMajor = driverVer.split("\\.")[0];
				if (browserMajor.equals(driverMajor)) {
					System.out.println("[" + label + "] Version match (Browser: " + browserVer
							+ ", Driver: " + driverVer + "). Using: " + configured.getAbsolutePath());
					System.setProperty(sysProp, configured.getAbsolutePath());
					return;
				}
				System.out.println("[" + label + "] Version mismatch — Browser: " + browserVer
						+ ", Driver: " + driverVer + ". Resolving matching driver automatically...");
			} else {
				System.out.println("[" + label + "] Could not verify versions. Using configured driver: "
						+ configured.getAbsolutePath());
				System.setProperty(sysProp, configured.getAbsolutePath());
				return;
			}
		}
		downloadAndSetDriver(label, sysProp, wdmSupplier, configured);
	}

	private static String getInstalledBrowserVersion(String label, String[] regKeys) {
		if (regKeys == null) {
			return null;
		}
		for (String key : regKeys) {
			try {
				Process process = Runtime.getRuntime().exec(new String[]{"reg", "query", key, "/v", "version"});
				try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
					String line;
					while ((line = reader.readLine()) != null) {
						line = line.trim();
						if (line.toLowerCase().contains("version") && line.contains("REG_SZ")) {
							String[] parts = line.split("\\s+");
							if (parts.length >= 3) {
								String ver = parts[parts.length - 1];
								System.out.println("[" + label + "] Detected browser version: " + ver);
								return ver;
							}
						}
					}
				}
			} catch (Exception ignored) {
			}
		}
		System.out.println("[" + label + "] Could not detect installed browser version from registry.");
		return null;
	}

	private static String getDriverBinaryVersion(String label, File driverFile) {
		try {
			Process process = new ProcessBuilder(driverFile.getAbsolutePath(), "--version")
					.redirectErrorStream(true)
					.start();
			try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
				String line = reader.readLine();
				if (line != null) {
					Matcher m = Pattern.compile("\\b(\\d+\\.\\d+(?:\\.\\d+)*)\\b").matcher(line);
					if (m.find()) {
						String ver = m.group(1);
						System.out.println("[" + label + "] Existing driver version: " + ver);
						return ver;
					}
				}
			}
		} catch (Exception ignored) {
		}
		return null;
	}

	private static void downloadAndSetDriver(String label, String sysProp,
			Supplier<WebDriverManager> wdmSupplier, File fallbackFile) {
		System.out.println("[" + label + "] Resolving driver via WebDriverManager...");
		try {
			WebDriverManager wdm = wdmSupplier.get();
			wdm.setup();
			String resolvedPath = wdm.getDownloadedDriverPath();
			if (resolvedPath != null && !resolvedPath.isEmpty()) {
				System.out.println("[" + label + "] Downloaded/cached driver: " + resolvedPath);
				System.setProperty(sysProp, resolvedPath);
			} else {
				System.out.println("[" + label + "] Driver set by WebDriverManager: " + System.getProperty(sysProp));
			}
		} catch (Exception ex) {
			if (fallbackFile != null && fallbackFile.exists() && fallbackFile.isFile()) {
				LOGGER.log(Level.WARNING,
						"[" + label + "] WebDriverManager failed (" + ex.getMessage()
						+ "). Falling back to configured driver: " + fallbackFile.getAbsolutePath());
				System.setProperty(sysProp, fallbackFile.getAbsolutePath());
			} else {
				LOGGER.log(Level.SEVERE,
						"[" + label + "] WebDriverManager failed and no local driver exists. Error: "
						+ ex.getMessage(), ex);
			}
		}
	}

	private static String resolve(String location) {
		if (location.startsWith(".")) {
			return new File(FilePath.getAppRoot() + File.separator + location.substring(1)).getAbsolutePath();
		}
		return location;
	}

	public static WebDriver createRemote(RunContext context, ProjectSettings settings) {
		String url = Control.exe.getExecSettings().getRunSettings().getRemoteGridURL();
		return create(context, settings, true, url);
	}

	public static WebDriver create(RunContext context, ProjectSettings settings) {
		return create(context, settings, false, null);
	}

	private static WebDriver create(RunContext context, ProjectSettings settings, Boolean isGrid, String remoteUrl) {
		DesiredCapabilities caps = new DesiredCapabilities();
		if (context.Platform != null && context.Platform != Platform.ANY) {
			caps.setCapability("platformName", context.Platform.name().toLowerCase());
			caps.setPlatform(context.Platform);
		}
		if (context.BrowserVersion != null && !context.BrowserVersion.equalsIgnoreCase("default")
				&& !context.BrowserVersion.trim().isEmpty()) {
			caps.setCapability("browserVersion", context.BrowserVersion);
			caps.setVersion(context.BrowserVersion);
		}
		caps.merge(getCapability(context.BrowserName, settings));
		return create(context.BrowserName, caps, settings, isGrid, remoteUrl);
	}

	private static WebDriver create(String browserName, DesiredCapabilities caps, ProjectSettings settings,
			Boolean isGrid, String remoteUrl) {
		Browser browser = Browser.fromString(browserName);
		Boolean maximize = true;
		WebDriver driver = null;
		Capabilities targetCaps = caps;

		switch (browser) {
		case FireFox:
			FirefoxOptions firefoxOptions = withFirefoxProfile(caps);
			if (!isGrid) {
				caps.setPlatform(Platform.ANY);
				driver = new FirefoxDriver(firefoxOptions);
				addGeckoDriverAddon((FirefoxDriver) driver);
			} else {
				targetCaps = firefoxOptions;
			}
			break;
		case Chrome:
			maximize = false;
			ChromeOptions chromeOptions = withChromeOptions(caps);
			if (!isGrid) {
				driver = new ChromeDriver(chromeOptions);
			} else {
				targetCaps = chromeOptions;
			}
			break;
		case ChromeHeadless:
			maximize = false;
			ChromeOptions headlessOptions = withHeadlessChrome(withChromeOptions(caps));
			if (!isGrid) {
				driver = new ChromeDriver(headlessOptions);
			} else {
				targetCaps = headlessOptions;
			}
			break;
		case ChromeMobile:
			maximize = false;
			ChromeOptions mobileOptions = withMobileChrome(caps);
			if (!isGrid) {
				driver = new ChromeDriver(mobileOptions);
			} else {
				targetCaps = mobileOptions;
			}
			break;
		case IE:
			InternetExplorerOptions ieOptions = new InternetExplorerOptions(caps);
			if (!isGrid) {
				driver = new InternetExplorerDriver(ieOptions);
			} else {
				targetCaps = ieOptions;
			}
			break;
		case Edge:
			EdgeOptions edgeOptions = new EdgeOptions();
			edgeOptions.merge(caps);
			if (!isGrid) {
				driver = new EdgeDriver(edgeOptions);
			} else {
				targetCaps = edgeOptions;
			}
			break;
		case HtmlUnit:
			return new ExtendedHtmlUnitDriver(BrowserVersion.BEST_SUPPORTED);
		case Opera:
			OperaOptions operaOptions = new OperaOptions();
			operaOptions.merge(caps);
			if (!isGrid) {
				driver = new OperaDriver(operaOptions);
			} else {
				targetCaps = operaOptions;
			}
			break;
		case Safari:
			SafariOptions safariOptions = new SafariOptions(caps);
			if (!isGrid) {
				driver = new SafariDriver(safariOptions);
			} else {
				targetCaps = safariOptions;
			}
			break;
		case PhantomJS:
			if (!isGrid) {
				driver = new PhantomJSDriver(caps);
			} else {
				targetCaps = caps;
			}
			break;
		case ProtractorJS:
			maximize = false;
			if (!isGrid) {
				System.setProperty("webdriver.chrome.silentOutput", "true");

				driver = new ChromeDriver(withHeadlessChrome(withChromeOptions(caps)));
			}

			Runtime rt = Runtime.getRuntime();

			Process proc;
			try {
				String OS = null;
				OS = System.getProperty("os.name");
				if (OS.toUpperCase().contains("WINDOWS")) {
					proc = rt.exec("cmd /c protractor --version");

					boolean flag = false;

					BufferedReader stdInput = new BufferedReader(new InputStreamReader(proc.getInputStream()));

					BufferedReader stdError = new BufferedReader(new InputStreamReader(proc.getErrorStream()));

					// Read the output from the command

					String s = null;
					while ((s = stdInput.readLine()) != null) {
						System.out.println(s);
					}

					// Read any errors from the attempted command

					while ((s = stdError.readLine()) != null) {
						System.out.println(s);
						flag = true;

					}

					if (flag) {
						System.out.println(
								"Error in launching Protractor JS, please ensure that this environment is installed with protractor JS tool");
						SystemDefaults.stopExecution.set(true);
						return null;
					}

				}
			} catch (IOException e) {
				e.printStackTrace();
			}

			break;
		case Empty:
			return new EmptyDriver();
		case Emulator:
			return checkEmulators(browserName, caps, settings, isGrid, remoteUrl);
		default:
			throw new AssertionError(browser.name());
		}

		if (isGrid) {
			Boolean checkForProxy = settings.getDriverSettings().useProxy();
			driver = createRemoteDriver(remoteUrl, targetCaps, checkForProxy, settings.getDriverSettings());
		}
		if (driver != null && maximize) {
			driver.manage().window().maximize();
		}
		return driver;
	}

	private static String toLString(Object o) {
		return Objects.toString(o, "").toLowerCase();
	}

	private static boolean isNullOrEmpty(Object o) {
		return Objects.isNull(o) || o.toString().isEmpty();
	}

	public static boolean isChromeEmulator(Emulator emulator) {
		return emulator != null && "Chrome Emulator".equalsIgnoreCase(emulator.getType());
	}

	private static WebDriver checkEmulators(String browserName, DesiredCapabilities caps, ProjectSettings settings,
			Boolean isGrid, String remoteUrl) {
		Emulator emulator = settings.getEmulators().getEmulator(browserName);
		if (emulator != null) {
			switch (emulator.getType()) {
			case "Duplicate":
				return create(emulator.getDriver(), caps, settings, isGrid, remoteUrl);
			case "Emulator":
				if (emulator.getDriver().equals("Chrome")) {
					return checkAndSetSize(
							create(emulator.getDriver(), getChromeUAECaps(caps, emulator), settings, isGrid, remoteUrl),
							emulator.getSize());
				} else {
					return checkAndSetSize(
							create(emulator.getDriver(), getFFUAECaps(caps, emulator), settings, isGrid, remoteUrl),
							emulator.getSize());
				}
			case "Chrome Emulator":
				return create("Chrome", getChromeEmulatorCaps(caps, emulator.getDriver()), settings, isGrid, remoteUrl);
			case "Remote URL": {
				return createRemoteDriver(emulator.getRemoteUrl(), caps, settings.getDriverSettings().useProxy(),
						settings.getDriverSettings());
			}
			}
		}
		return null;
	}

	private static WebDriver create(String browserName, ChromeOptions chromeEmulatorCaps, ProjectSettings settings,
			Boolean isGrid, String remoteUrl) {
		WebDriver driver = null;
		if (!isGrid) {
			driver = new ChromeDriver(chromeEmulatorCaps);
		} else {
			Boolean checkForProxy = settings.getDriverSettings().useProxy();
			driver = createRemoteDriver(remoteUrl, chromeEmulatorCaps, checkForProxy, settings.getDriverSettings());
		}
		return driver;
	}

	private static final Set<String> W3C_STANDARD_KEYS = new HashSet<>(Arrays.asList(
			"browserName",
			"browserVersion",
			"platformName",
			"acceptInsecureCerts",
			"pageLoadStrategy",
			"proxy",
			"setWindowRect",
			"timeouts",
			"unhandledPromptBehavior"
	));

	private static boolean isStandardW3CKey(String key) {
		return W3C_STANDARD_KEYS.contains(key);
	}

	private static String getPlatformName(Map<String, Object> props) {
		if (props == null) {
			return "";
		}
		if (props.containsKey("platformName") && props.get("platformName") != null) {
			return props.get("platformName").toString().trim();
		}
		if (props.containsKey("platform") && props.get("platform") != null) {
			return props.get("platform").toString().trim();
		}
		return "";
	}

	private static boolean isAppiumNative(String remoteUrl, Map<String, Object> props) {
		if (props == null) {
			return false;
		}
		String platform = getPlatformName(props);
		boolean hasNativePlatform = platform.matches("(?i)android|ios");
		boolean hasNoBrowser = !props.containsKey("browserName") || isNullOrEmpty(props.get("browserName"))
				|| toLString(props.get("browserName")).equals("no browser");
		return hasNativePlatform && hasNoBrowser;
	}

	private static boolean isAndroidNative(Map<String, Object> props) {
		return getPlatformName(props).matches("(?i)android");
	}

	private static boolean isIOSNative(Map<String, Object> props) {
		return getPlatformName(props).matches("(?i)ios");
	}

	private static Capabilities buildAppiumW3CCapabilities(Capabilities originalCaps, Map<String, Object> rawCaps) {
		DesiredCapabilities cleanCaps = new DesiredCapabilities();

		String platform = getPlatformName(rawCaps);
		if (platform.equalsIgnoreCase("android")) {
			cleanCaps.setCapability("platformName", "Android");
		} else if (platform.equalsIgnoreCase("ios")) {
			cleanCaps.setCapability("platformName", "iOS");
		} else if (!platform.isEmpty()) {
			cleanCaps.setCapability("platformName", platform);
		}

		for (Map.Entry<String, Object> entry : rawCaps.entrySet()) {
			String key = entry.getKey();
			Object value = entry.getValue();

			if (value == null) {
				continue;
			}
			String valStr = value.toString().trim();
			if (valStr.isEmpty()) {
				continue;
			}
			if (key.equalsIgnoreCase("platform") || key.equalsIgnoreCase("version")) {
				continue;
			}
			if (key.equalsIgnoreCase("browserName") && (valStr.isEmpty() || valStr.equalsIgnoreCase("no browser"))) {
				continue;
			}
			if (isStandardW3CKey(key) || key.contains(":")) {
				cleanCaps.setCapability(key, value);
			} else {
				cleanCaps.setCapability("appium:" + key, value);
			}
		}

		// Ensure modern Appium automationName
		if (isAndroidNative(rawCaps) && !cleanCaps.asMap().containsKey("appium:automationName")) {
			cleanCaps.setCapability("appium:automationName", "UiAutomator2");
		} else if (isIOSNative(rawCaps) && !cleanCaps.asMap().containsKey("appium:automationName")) {
			cleanCaps.setCapability("appium:automationName", "XCUITest");
		}

		return cleanCaps;
	}

	@SuppressWarnings("unchecked")
	private static void normalizeBrowserStackOptions(Map<String, Object> map) {
		Map<String, Object> bstackOptions;
		Object existing = map.get("bstack:options");
		if (existing instanceof Map) {
			bstackOptions = new HashMap<>((Map<String, Object>) existing);
		} else {
			bstackOptions = new HashMap<>();
		}

		List<String> toRemove = new ArrayList<>();
		for (Map.Entry<String, Object> entry : map.entrySet()) {
			String key = entry.getKey();
			if (key.startsWith("browserstack.") || key.startsWith("bstack.")) {
				String prop = key.replaceFirst("^(browserstack|bstack)\\.", "");
				if (!prop.isEmpty()) {
					bstackOptions.put(prop, entry.getValue());
					toRemove.add(key);
				}
			}
		}
		for (String k : toRemove) {
			map.remove(k);
		}
		if (!bstackOptions.isEmpty()) {
			map.put("bstack:options", bstackOptions);
		}
	}

	@SuppressWarnings("unchecked")
	private static void normalizeSauceLabsOptions(Map<String, Object> map) {
		Map<String, Object> sauceOptions;
		Object existing = map.get("sauce:options");
		if (existing instanceof Map) {
			sauceOptions = new HashMap<>((Map<String, Object>) existing);
		} else {
			sauceOptions = new HashMap<>();
		}

		List<String> toRemove = new ArrayList<>();
		for (Map.Entry<String, Object> entry : map.entrySet()) {
			String key = entry.getKey();
			if (key.startsWith("saucelabs.")) {
				String prop = key.substring("saucelabs.".length());
				if (!prop.isEmpty()) {
					sauceOptions.put(prop, entry.getValue());
					toRemove.add(key);
				}
			} else if (key.startsWith("sauce:") && !key.equals("sauce:options")) {
				String prop = key.substring("sauce:".length());
				if (!prop.isEmpty()) {
					sauceOptions.put(prop, entry.getValue());
					toRemove.add(key);
				}
			}
		}
		for (String k : toRemove) {
			map.remove(k);
		}
		if (!sauceOptions.isEmpty()) {
			map.put("sauce:options", sauceOptions);
		}
	}

	private static Capabilities buildStandardW3CCapabilities(Capabilities caps, Map<String, Object> rawCaps) {
		Map<String, Object> map = new HashMap<>(rawCaps);

		// Handle legacy platform -> platformName
		if (map.containsKey("platform")) {
			Object plat = map.remove("platform");
			if (plat != null) {
				String pStr = plat.toString().trim();
				if (!pStr.equalsIgnoreCase("ANY") && !pStr.isEmpty()) {
					if (!map.containsKey("platformName") || isNullOrEmpty(map.get("platformName"))) {
						map.put("platformName", pStr.toLowerCase());
					}
				}
			}
		}
		if (map.containsKey("platformName")) {
			Object pn = map.get("platformName");
			if (pn == null || pn.toString().trim().equalsIgnoreCase("ANY") || pn.toString().trim().isEmpty()) {
				map.remove("platformName");
			}
		}

		// Handle legacy version -> browserVersion
		if (map.containsKey("version")) {
			Object ver = map.remove("version");
			if (ver != null) {
				String vStr = ver.toString().trim();
				if (!vStr.equalsIgnoreCase("default") && !vStr.isEmpty()) {
					if (!map.containsKey("browserVersion") || isNullOrEmpty(map.get("browserVersion"))) {
						map.put("browserVersion", vStr);
					}
				}
			}
		}
		if (map.containsKey("browserVersion")) {
			Object bv = map.get("browserVersion");
			if (bv == null || bv.toString().trim().equalsIgnoreCase("default") || bv.toString().trim().isEmpty()) {
				map.remove("browserVersion");
			}
		}

		// Normalize BrowserStack vendor options (bstack:options)
		normalizeBrowserStackOptions(map);

		// Normalize SauceLabs vendor options (sauce:options)
		normalizeSauceLabsOptions(map);

		// Remove null or empty string capabilities
		List<String> emptyKeys = new ArrayList<>();
		for (Map.Entry<String, Object> entry : map.entrySet()) {
			if (entry.getValue() == null) {
				emptyKeys.add(entry.getKey());
			} else if (entry.getValue() instanceof String && ((String) entry.getValue()).trim().isEmpty()) {
				emptyKeys.add(entry.getKey());
			}
		}
		for (String k : emptyKeys) {
			map.remove(k);
		}

		return new DesiredCapabilities(map);
	}

	private static final Logger LOGGER = Logger.getLogger(WebDriverFactory.class.getName());

	private static WebDriver createRemoteDriver(String url, Capabilities caps, Boolean checkForProxy,
			Properties props) {
		try {
			if (checkForProxy) {
				RemoteProxy.setProxy(props);
			}

			Map<String, Object> rawCaps = (caps != null) ? new HashMap<>(caps.asMap()) : new HashMap<>();

			if (isAppiumNative(url, rawCaps)) {
				Capabilities appiumCaps = buildAppiumW3CCapabilities(caps, rawCaps);
				LOGGER.info("[RemoteDriver] Initializing Appium Native Driver with capabilities: " + appiumCaps.asMap());
				if (url == null || url.trim().isEmpty()) {
					LOGGER.log(Level.SEVERE, "Remote URL is null or empty for Appium execution.");
					return null;
				}
				URL remoteUrl = new URL(url);
				if (isAndroidNative(rawCaps)) {
					return new io.appium.java_client.android.AndroidDriver(remoteUrl, appiumCaps);
				} else if (isIOSNative(rawCaps)) {
					return new io.appium.java_client.ios.IOSDriver(remoteUrl, appiumCaps);
				}
			}

			Capabilities w3cCaps = buildStandardW3CCapabilities(caps, rawCaps);
			LOGGER.info("[RemoteDriver] Initializing RemoteWebDriver at " + url + " with capabilities: " + w3cCaps.asMap());
			if (url == null || url.trim().isEmpty()) {
				return new RemoteWebDriver(w3cCaps);
			}
			return new RemoteWebDriver(new URL(url), w3cCaps);
		} catch (MalformedURLException ex) {
			LOGGER.log(Level.SEVERE, "Malformed remote URL: " + ex.getMessage(), ex);
		} catch (Exception ex) {
			LOGGER.log(Level.SEVERE, "Failed to initialize Remote WebDriver: " + ex.getMessage(), ex);
		}
		return null;
	}

	private static ChromeOptions getChromeEmulatorCaps(DesiredCapabilities caps, String deviceName) {
		Map<String, String> mobileEmulation = new HashMap<>();
		mobileEmulation.put("deviceName", deviceName);
		ChromeOptions chromeOptions = new ChromeOptions();
		chromeOptions.setExperimentalOption("mobileEmulation", mobileEmulation);
		chromeOptions.merge(caps);
		// caps.setCapability(ChromeOptions.CAPABILITY, chromeOptions);
		return chromeOptions;
	}

	private static ChromeOptions getChromeUAECaps(DesiredCapabilities caps, Emulator emulator) {
		ChromeOptions chromeOptions = new ChromeOptions();
		if (!emulator.getUserAgent().trim().isEmpty()) {
			chromeOptions.addArguments("--user-agent=" + emulator.getUserAgent());
		}
		chromeOptions.merge(caps);
		// caps.setCapability(ChromeOptions.CAPABILITY, chromeOptions);
		return chromeOptions;
	}

	private static DesiredCapabilities getFFUAECaps(DesiredCapabilities caps, Emulator emulator) {
		FirefoxProfile profile = new FirefoxProfile();
		if (!emulator.getUserAgent().trim().isEmpty()) {
			profile.setPreference("general.useragent.override", emulator.getUserAgent());
		}
		caps.setCapability(FirefoxDriver.PROFILE, profile);
		return caps;
	}

	private static WebDriver checkAndSetSize(WebDriver driver, String size) {
		if (driver != null) {
			if (size.matches("[0-9]+ x [0-9]+")) {
				int w = Integer.valueOf(size.split("x")[0].trim());
				int h = Integer.valueOf(size.split("x")[1].trim());
				driver.manage().window().setSize(new Dimension(w, h));
			}
		}
		return driver;
	}

	private static Object getPropertyValueAsDesiredType(String key, String value) {
		if (value != null && !value.isEmpty()) {
			if (value.toLowerCase().matches("(true|false)")) {
				return Boolean.valueOf(value);
			}
			if (value.matches("\\d+")) {
				return Integer.valueOf(value);
			}
			if (key.contains("loggingPrefs")) {
				return getLogPrefs(value);
			}
		}
		return value;
	}

	@SuppressWarnings("unchecked")
	private static LoggingPreferences getLogPrefs(String value) {
		LoggingPreferences logs = new LoggingPreferences();
		try {
			ObjectMapper mapper = new ObjectMapper();
			HashMap<String, String> prefs = mapper.readValue(value, HashMap.class);
			for (String logType : prefs.keySet()) {
				logs.enable(logType, Level.parse(prefs.get(logType)));
			}
		} catch (IOException ex) {
			LOGGER.log(Level.SEVERE, null, ex);
		}
		return logs;
	}

	private static DesiredCapabilities getCapability(String browserName, ProjectSettings settings) {
		DesiredCapabilities caps = new DesiredCapabilities();
		Properties prop = settings.getCapabilities().getCapabiltiesFor(browserName);
		if (prop != null) {
			prop.keySet().stream().forEach((key) -> {
				caps.setCapability(key.toString(),
						getPropertyValueAsDesiredType(key.toString(), prop.getProperty(key.toString())));
			});
		}
		return caps;
	}

	private static FirefoxOptions withFirefoxProfile(DesiredCapabilities caps) {
		FirefoxOptions fOptions = new FirefoxOptions();
		FirefoxProfile fProfile;
		Object obj = caps.getCapability(FirefoxDriver.PROFILE);
		if (obj != null && obj instanceof FirefoxProfile) {
			fProfile = (FirefoxProfile) obj;
		} else {
			fProfile = new FirefoxProfile();
		}

		// Patch provided in addGeckoDriverAddon
		// if (SystemDefaults.getClassesFromJar.get() && SystemDefaults.debugMode.get())
		// {
		// if (FilePath.getFireFoxAddOnPath().exists()) {
		// fProfile.addExtension(FilePath.getFireFoxAddOnPath());
		// }
		// }
		fProfile = addFFProfile(fProfile);
		caps.setCapability(FirefoxDriver.PROFILE, fProfile);
		String binPath = System.getProperty("firefox.bin.path");

		if (binPath != null && !binPath.isEmpty()) {
			fOptions.setBinary(binPath);
		}
		fOptions.merge(caps);
		return fOptions;
	}

	/**
	 * https://developers.google.com/web/updates/2017/04/headless-chrome
	 *
	 * @param caps
	 * @return
	 */
	private static ChromeOptions withHeadlessChrome(ChromeOptions options) {
		if (options == null) {
			options = new ChromeOptions();
		}
		options.addArguments("--headless", "--disable-gpu", "--window-size=1366,768");
		return options;
	}

	/**
	 * Builds ChromeOptions configured for a non-maximized mobile viewport (390x844)
	 * using Chrome mobile emulation device metrics and a mobile user agent.
	 */
	private static ChromeOptions withMobileChrome(DesiredCapabilities caps) {
		Map<String, Object> deviceMetrics = new HashMap<>();
		deviceMetrics.put("width", 390);
		deviceMetrics.put("height", 844);
		deviceMetrics.put("pixelRatio", 3.0);
		deviceMetrics.put("touch", true);

		Map<String, Object> mobileEmulation = new HashMap<>();
		mobileEmulation.put("deviceMetrics", deviceMetrics);
		mobileEmulation.put("userAgent",
				"Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1");

		ChromeOptions options = new ChromeOptions();
		if (!SystemDefaults.debugMode.get()) {
			options.addArguments("--disable-notifications");
		}
		options.addArguments("--window-size=430,932");
		options.setExperimentalOption("mobileEmulation", mobileEmulation);
		options = addChromeOptions(options);
		if (caps != null) {
			options.merge(caps);
		}
		return options;
	}

	private static ChromeOptions withChromeOptions(DesiredCapabilities caps) {
		ChromeOptions options = new ChromeOptions();
		if (!SystemDefaults.debugMode.get()) {
			options.addArguments("--disable-notifications");
		}
		if (isBrowserExtensionEnabled()
				&& SystemDefaults.getClassesFromJar.get() && SystemDefaults.debugMode.get()) {
			File chromeAddon = FilePath.getChromeAddOnPath();
			if (chromeAddon != null && chromeAddon.exists() && chromeAddon.isFile()) {
				options.addExtensions(chromeAddon);
			}
		}
		options.addArguments("--start-maximized");
		options = addChromeOptions(options);
		if (caps != null) {
			options.merge(caps);
		}
		return options;
	}

	private static FirefoxProfile addFFProfile(FirefoxProfile fProfile) {
		// Do your FirefoxProfile Settings over here

		return fProfile;
	}

	private static ChromeOptions addChromeOptions(ChromeOptions chromeOptions) {
		// Do your ChromeOptions Settings over here

		return chromeOptions;
	}

	private static boolean isBrowserExtensionEnabled() {
		if (Boolean.parseBoolean(System.getProperty("cits.extension.enabled", "false"))) {
			return true;
		}
		try {
			if (Control.getCurrentProject() != null
					&& Control.getCurrentProject().getProjectSettings() != null
					&& Control.getCurrentProject().getProjectSettings().getUserDefinedSettings() != null) {
				String val = Control.getCurrentProject().getProjectSettings()
						.getUserDefinedSettings().getProperty("enableBrowserExtensions", "false");
				return Boolean.parseBoolean(val != null ? val.trim() : "false");
			}
		} catch (Exception ignored) {
		}
		return false;
	}

	/**
	 * Patch for GeckoDriver extension loading
	 * Based on
	 * https://github.com/mozilla/geckodriver/issues/759#issuecomment-308522851
	 *
	 * @param fDriver FirefoxDriver
	 */
	private static void addGeckoDriverAddon(FirefoxDriver fDriver) {
		if (isBrowserExtensionEnabled()
				&& SystemDefaults.getClassesFromJar.get() && SystemDefaults.debugMode.get()) {
			File ffAddon = FilePath.getFireFoxAddOnPath();
			if (ffAddon != null && ffAddon.exists() && ffAddon.isFile()) {
				HttpCommandExecutor ce = (HttpCommandExecutor) fDriver.getCommandExecutor();
				String url = ce.getAddressOfRemoteServer() + "/session/" + fDriver.getSessionId()
						+ "/moz/addon/install";
				addGeckoDriverAddon(ffAddon, url);
			}
		}
	}

	private static Boolean addGeckoDriverAddon(File addonLoc, String url) {
		try {
			HttpClient client = HttpClients.createDefault();
			HttpPost post = new HttpPost(url);
			Map<String, Object> addonInfo = new HashMap<>();
			addonInfo.put("temporary", true);
			addonInfo.put("path", addonLoc.getAbsolutePath());
			String json = new Gson().toJson(addonInfo);
			StringEntity requestEntity = new StringEntity(json, ContentType.APPLICATION_JSON);
			post.setEntity(requestEntity);
			return client.execute(post).getStatusLine().getStatusCode() == 200;
		} catch (IOException ex) {
			LOGGER.log(Level.SEVERE, null, ex);
		}
		return false;
	}
}
