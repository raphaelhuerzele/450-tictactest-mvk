package ch.bbw.m450.environment;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/** Read-only checks; no deployments, sessions, test data or AWS credentials. */
class EnvironmentTest {
    // ttyd/nginx expose HTTP/1.1 here; do not request an h2c upgrade on /terminal/.
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(8)).build();

    private String configured(String key) {
        String value = System.getProperty(key);
        assertNotNull(value, "Missing " + key);
        assertFalse(value.isBlank(), "Missing " + key);
        return value;
    }

    private String read(String url) throws java.io.IOException, InterruptedException {
        var response = http.send(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(8)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode(), url);
        return response.body().trim();
    }

    @Test void frontendAndVersionMarkersAreAvailable() throws java.io.IOException, InterruptedException {
        String html = read(configured("FRONTEND_URL"));
        assertTrue(html.contains("id=\"frontend-version\""));
        assertTrue(html.contains("id=\"backend-version\""));
        assertTrue(html.contains("app.js"));
    }

    @Test void terminalIsReachable() throws java.io.IOException, InterruptedException {
        assertTrue(read(configured("TERMINAL_URL")).toLowerCase().contains("<html"));
    }

    @Test void backendReportsExpectedVersion() throws java.io.IOException, InterruptedException {
        assertEquals(configured("EXPECTED_BACKEND_VERSION"), read(configured("BACKEND_VERSION_URL")));
    }

    @Test void frontendReportsExpectedVersion() throws java.io.IOException, InterruptedException {
        assertEquals(configured("EXPECTED_FRONTEND_VERSION"),
                read(URI.create(configured("FRONTEND_URL")).resolve("/frontend-version.txt").toString()));
    }

    @Test void configurationAndHealthAreAvailable() throws java.io.IOException, InterruptedException {
        URI base = URI.create(configured("FRONTEND_URL"));
        String config = read(base.resolve("/config.js").toString());
        assertTrue(config.contains(configured("TERMINAL_URL")));
        assertTrue(config.contains(configured("BACKEND_VERSION_URL")));
        assertFalse(read(base.resolve("/health").toString()).isBlank());
    }
}
