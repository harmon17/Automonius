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

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.testng.annotations.Test;
import static org.testng.Assert.*;

public class CompanionJsWriterTest {

    @Test
    public void testEscapesScriptTagsAndLineSeparators() throws IOException {
        String payload = "Hello </script><SCRIPT>alert(1)</sCrIpT> \u2028line\u2029 <img onerror=alert(1)>";
        String json = CompanionJsWriter.toSafeJsJson(Map.of("content", payload));
        assertFalse(json.toLowerCase().contains("</script"), "Must escape closing script tags");
        assertFalse(json.contains("\u2028"), "Must escape U+2028");
        assertFalse(json.contains("\u2029"), "Must escape U+2029");
        assertTrue(json.contains("\\u2028"));
        assertTrue(json.contains("\\u2029"));
    }

    @Test
    public void testTruncatesAboveMaxBytesWithFlag() throws IOException {
        Path tmp = Files.createTempFile("companion-trunc-", ".txt");
        try {
            byte[] data = new byte[1024];
            for (int i = 0; i < data.length; i++) {
                data[i] = 'a';
            }
            Files.write(tmp, data);

            Map<String, Object> capped = CompanionJsWriter.readBoundedUtf8(tmp.toFile(), 256);
            assertEquals(capped.get("truncated"), Boolean.TRUE);
            assertEquals(((Number) capped.get("size")).intValue(), 1024);
            assertEquals(((String) capped.get("content")).length(), 256);

            Map<String, Object> full = CompanionJsWriter.readBoundedUtf8(tmp.toFile(), 2048);
            assertEquals(full.get("truncated"), Boolean.FALSE);
            assertEquals(((String) full.get("content")).length(), 1024);
        } finally {
            Files.deleteIfExists(tmp);
        }
    }

    @Test
    public void testWriteAllCreatesExpectedCompanions() throws IOException {
        Path dir = Files.createTempDirectory("companion-all-");
        try {
            Files.writeString(dir.resolve("console.txt"), "Run line 1\n</script>", StandardCharsets.UTF_8);
            Path ws = Files.createDirectory(dir.resolve("webservice"));
            Files.writeString(ws.resolve("S_T_Step-4_Response.txt"), "{\"ok\":true}", StandardCharsets.UTF_8);
            Path logs = Files.createDirectory(dir.resolve("logs"));
            Files.writeString(logs.resolve("S_T.txt"), "Step:1", StandardCharsets.UTF_8);

            CompanionJsWriter.writeAll(dir.toFile());

            String consoleJs = Files.readString(dir.resolve("console-data.js"), StandardCharsets.UTF_8);
            assertTrue(consoleJs.startsWith("window.AUTOTEST_CONSOLE_DATA = "));
            assertFalse(consoleJs.toLowerCase().contains("</script"));

            String wsJs = Files.readString(ws.resolve("webservice-data.js"), StandardCharsets.UTF_8);
            assertTrue(wsJs.contains("S_T_Step-4_Response.txt"));

            String logsJs = Files.readString(logs.resolve("logs-data.js"), StandardCharsets.UTF_8);
            assertTrue(logsJs.contains("S_T.txt"));
        } finally {
            deleteDir(dir.toFile());
        }
    }

    private static void deleteDir(File f) {
        File[] children = f.listFiles();
        if (children != null) {
            for (File c : children) {
                deleteDir(c);
            }
        }
        f.delete();
    }
}
