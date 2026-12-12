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
package org.autotest.engine.commands.webservice;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import org.autotest.engine.commands.Command;
import org.testng.annotations.AfterClass;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;
import static org.testng.Assert.*;

public class WebserviceResponseCaptureTest {

    private HttpServer server;
    private int port;

    @BeforeClass
    public void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        port = server.getAddress().getPort();
        registerEndpoint("/ok-200", 200, "{\"status\":\"ok\"}");
        registerEndpoint("/created-201", 201, "{\"_id\":\"abc123\",\"firstName\":\"Ava\"}");
        registerEndpoint("/unauth-401", 401, "{\"error\":\"Please authenticate.\"}");
        registerEndpoint("/error-500", 500, "{\"error\":\"Internal Server Error\"}");
        server.start();
    }

    private void registerEndpoint(String path, int code, String body) {
        server.createContext(path, exchange -> {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(code, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        });
    }

    @AfterClass(alwaysRun = true)
    public void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    private void clearState(String key) {
        Command.responsebodies.remove(key);
        Command.responsecodes.remove(key);
        Command.responsemessages.remove(key);
        Command.after.remove(key);
    }

    @Test
    public void test200OkCapturesBodyAndMetadata() throws IOException {
        String key = "unitTest200";
        clearState(key);
        Path tmpFile = Files.createTempFile("ws-200-", "_Response.txt");
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/ok-200").openConnection();
            conn.setRequestMethod("GET");
            Webservice.processResponse(key, conn, body -> writeQuietly(tmpFile, body));

            assertEquals(Command.responsecodes.get(key), "200");
            assertEquals(Command.responsebodies.get(key), "{\"status\":\"ok\"}");
            assertEquals(Files.readString(tmpFile, StandardCharsets.UTF_8), "{\"status\":\"ok\"}");
            assertNotNull(Command.after.get(key));
        } finally {
            Files.deleteIfExists(tmpFile);
            clearState(key);
        }
    }

    @Test
    public void test201CreatedCapturesBodyAndMetadata() throws IOException {
        String key = "unitTest201";
        clearState(key);
        Path tmpFile = Files.createTempFile("ws-201-", "_Response.txt");
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/created-201").openConnection();
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            try (OutputStream os = conn.getOutputStream()) {
                os.write("{}".getBytes(StandardCharsets.UTF_8));
            }
            Webservice.processResponse(key, conn, body -> writeQuietly(tmpFile, body));

            assertEquals(Command.responsecodes.get(key), "201");
            assertEquals(Command.responsebodies.get(key), "{\"_id\":\"abc123\",\"firstName\":\"Ava\"}");
            assertEquals(Files.readString(tmpFile, StandardCharsets.UTF_8), "{\"_id\":\"abc123\",\"firstName\":\"Ava\"}");
        } finally {
            Files.deleteIfExists(tmpFile);
            clearState(key);
        }
    }

    @Test
    public void test401UnauthorizedSavesErrorBodyAndPreservesIOException() throws IOException {
        String key = "unitTest401";
        clearState(key);
        Path tmpFile = Files.createTempFile("ws-401-", "_Response.txt");
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/unauth-401").openConnection();
            conn.setRequestMethod("GET");
            IOException thrown = null;
            try {
                Webservice.processResponse(key, conn, body -> writeQuietly(tmpFile, body));
            } catch (IOException ex) {
                thrown = ex;
            }
            assertNotNull(thrown, "401 must preserve IOException behavior");
            assertEquals(Files.readString(tmpFile, StandardCharsets.UTF_8), "{\"error\":\"Please authenticate.\"}");
            assertNull(Command.responsecodes.get(key), "Error flow must not alter existing responsecodes state");
            assertNull(Command.responsebodies.get(key), "Error flow must not alter existing responsebodies state");
        } finally {
            Files.deleteIfExists(tmpFile);
            clearState(key);
        }
    }

    @Test
    public void test500ServerErrorSavesErrorBodyAndPreservesIOException() throws IOException {
        String key = "unitTest500";
        clearState(key);
        Path tmpFile = Files.createTempFile("ws-500-", "_Response.txt");
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/error-500").openConnection();
            conn.setRequestMethod("GET");
            IOException thrown = null;
            try {
                Webservice.processResponse(key, conn, body -> writeQuietly(tmpFile, body));
            } catch (IOException ex) {
                thrown = ex;
            }
            assertNotNull(thrown, "500 must preserve IOException behavior");
            assertEquals(Files.readString(tmpFile, StandardCharsets.UTF_8), "{\"error\":\"Internal Server Error\"}");
            assertNull(Command.responsecodes.get(key));
        } finally {
            Files.deleteIfExists(tmpFile);
            clearState(key);
        }
    }

    private static void writeQuietly(Path target, String body) {
        try {
            Files.writeString(target, body, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }
}
