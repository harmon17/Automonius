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
package org.autotest.engine.reporting.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Pattern;

/**
 * Writes script-loadable UTF-8 JS companion payloads alongside raw .txt artifacts
 * so static HTML reports can inspect logs and API bodies over file:// without CORS errors.
 */
public final class CompanionJsWriter {

    public static final int MAX_BODY_BYTES = 2 * 1024 * 1024;
    private static final Logger LOGGER = Logger.getLogger(CompanionJsWriter.class.getName());
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Pattern SCRIPT_CLOSE_PATTERN = Pattern.compile("</script", Pattern.CASE_INSENSITIVE);

    private CompanionJsWriter() {
    }

    public static void writeAll(File resultsDir) {
        if (resultsDir == null || !resultsDir.isDirectory()) {
            return;
        }
        writeConsoleCompanion(resultsDir);
        writeDirectoryCompanion(
                new File(resultsDir, "logs"),
                "logs-data.js",
                "window.AUTOTEST_LOGS_DATA"
        );
        writeDirectoryCompanion(
                new File(resultsDir, "webservice"),
                "webservice-data.js",
                "window.AUTOTEST_WEBSERVICE_DATA"
        );
    }

    public static void writeConsoleCompanion(File resultsDir) {
        File consoleTxt = new File(resultsDir, "console.txt");
        if (!consoleTxt.isFile()) {
            return;
        }
        try {
            Map<String, Object> entry = readBoundedUtf8(consoleTxt, MAX_BODY_BYTES);
            String js = "window.AUTOTEST_CONSOLE_DATA = " + toSafeJsJson(entry) + ";\n";
            Files.write(new File(resultsDir, "console-data.js").toPath(), js.getBytes(StandardCharsets.UTF_8));
        } catch (IOException ex) {
            LOGGER.log(Level.WARNING, "Failed writing console-data.js", ex);
        }
    }

    public static void writeDirectoryCompanion(File dir, String outFileName, String globalVar) {
        if (dir == null || !dir.isDirectory()) {
            return;
        }
        File[] files = dir.listFiles((d, name) -> name.toLowerCase().endsWith(".txt"));
        if (files == null || files.length == 0) {
            return;
        }
        Arrays.sort(files);
        Map<String, Object> entries = new LinkedHashMap<>();
        for (File file : files) {
            try {
                entries.put(file.getName(), readBoundedUtf8(file, MAX_BODY_BYTES));
            } catch (IOException ex) {
                LOGGER.log(Level.WARNING, "Failed reading companion txt: " + file.getName(), ex);
            }
        }
        try {
            String js = globalVar + " = " + toSafeJsJson(entries) + ";\n";
            Files.write(new File(dir, outFileName).toPath(), js.getBytes(StandardCharsets.UTF_8));
        } catch (IOException ex) {
            LOGGER.log(Level.WARNING, "Failed writing companion JS: " + outFileName, ex);
        }
    }

    public static Map<String, Object> readBoundedUtf8(File file, int maxBytes) throws IOException {
        byte[] raw = Files.readAllBytes(file.toPath());
        boolean truncated = raw.length > maxBytes;
        byte[] slice = truncated ? Arrays.copyOf(raw, maxBytes) : raw;
        if (truncated) {
            // Trim any trailing incomplete UTF-8 multi-byte sequence
            int end = slice.length;
            while (end > 0 && (slice[end - 1] & 0xC0) == 0x80) {
                end--;
            }
            if (end > 0 && (slice[end - 1] & 0x80) != 0) {
                int lead = slice[end - 1] & 0xFF;
                int expectedLen = (lead >= 0xF0) ? 4 : (lead >= 0xE0) ? 3 : (lead >= 0xC0) ? 2 : 1;
                if (slice.length - (end - 1) < expectedLen) {
                    slice = Arrays.copyOf(slice, end - 1);
                }
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("content", new String(slice, StandardCharsets.UTF_8));
        out.put("size", raw.length);
        out.put("truncated", truncated);
        return out;
    }

    public static String toSafeJsJson(Object value) throws IOException {
        String json = MAPPER.writeValueAsString(value);
        // Escape </script (any case) and JS line terminators U+2028 / U+2029 so inline/external <script> never breaks
        json = SCRIPT_CLOSE_PATTERN.matcher(json).replaceAll("<\\\\/script");
        json = json.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        return json;
    }
}
