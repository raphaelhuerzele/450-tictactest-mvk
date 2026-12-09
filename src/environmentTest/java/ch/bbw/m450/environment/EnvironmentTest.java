package ch.bbw.m450.environment;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Set;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

@Timeout(15)
class EnvironmentTest {
    private static final String BANNER = "tictactest-staging-banner";
    private static final Pattern INTERNAL_DETAIL = Pattern.compile(
            "Stack trace|Exception in thread|/opt/tictactest/|nginx/\\d|AWS_SECRET_ACCESS_KEY",
            Pattern.CASE_INSENSITIVE);
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(5)).build();

    private String configured(String key) {
        String value = System.getProperty(key, "");
        assertFalse(value.isBlank(), "Missing " + key);
        return value;
    }

    private String target() {
        String target = configured("DEPLOYMENT_ENVIRONMENT");
        assertTrue(Set.of("staging", "prod").contains(target), "Invalid deployment environment");
        return target;
    }

    private URI frontend() {
        return URI.create(configured("FRONTEND_URL"));
    }

    private HttpResponse<String> read(URI url) throws IOException, InterruptedException {
        return http.send(HttpRequest.newBuilder(url).timeout(Duration.ofSeconds(6)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private String frontendConfig() throws IOException, InterruptedException {
        var response = read(frontend().resolve("/config.js"));
        assertEquals(200, response.statusCode(), "config.js");
        return response.body();
    }

    private URI endpoint(String config, String key) {
        var match = Pattern.compile("\"" + key + "\"\\s*:\\s*\"([^\"]+)\"").matcher(config);
        assertTrue(match.find(), "Missing frontend config key " + key);
        return frontend().resolve(match.group(1));
    }

    @Test
    @DisplayName("TZ-U01 endpointsBelongToEnvironment — Terminal und Version gehören zum Ziel")
    void endpointsBelongToEnvironment() throws IOException, InterruptedException {
        target();
        String config = frontendConfig();
        URI terminal = endpoint(config, "terminalUrl");
        URI backend = endpoint(config, "backendVersionUrl");
        assertEquals(URI.create(configured("TERMINAL_URL")), terminal, "Terminal origin or path differs");
        assertEquals(URI.create(configured("BACKEND_VERSION_URL")), backend, "Backend origin or path differs");
        assertEquals(frontend().getAuthority(), terminal.getAuthority(), "Terminal uses a different host");
        assertEquals(frontend().getAuthority(), backend.getAuthority(), "Backend uses a different host");
    }

    @Test
    @DisplayName("TZ-U02 stagingHasVisibleBanner — Staging stellt den sichtbaren Hinweis bereit")
    void stagingHasVisibleBanner() throws IOException, InterruptedException {
        assumeTrue(target().equals("staging"));
        assertTrue(frontendConfig().contains(BANNER), "STAGING banner is missing from the runtime configuration");
    }

    @Test
    @DisplayName("TZ-U02 prodHasNoStagingBanner — Kein Staging-Hinweis auf prod")
    void prodHasNoStagingBanner() throws IOException, InterruptedException {
        assumeTrue(target().equals("prod"));
        assertFalse(frontendConfig().contains(BANNER), "Production is configured to show a staging banner");
    }

    @Test
    @DisplayName("TZ-U03 prodDoesNotExposeSsh — Kein öffentlicher SSH-Zugang auf prod")
    void prodDoesNotExposeSsh() throws IOException {
        assumeTrue(target().equals("prod"));
        try (var socket = new Socket()) {
            IOException blocked = assertThrows(IOException.class,
                    () -> socket.connect(new InetSocketAddress(frontend().getHost(), 22), 3000));
            assertTrue(blocked instanceof ConnectException || blocked instanceof SocketTimeoutException,
                    () -> "Unexpected network failure: " + blocked);
        }
    }

    @Test
    @DisplayName("TZ-U04 prodDoesNotExposeDebugDetails — Öffentliche Fehlerseite bleibt generisch")
    void prodDoesNotExposeDebugDetails() throws IOException, InterruptedException {
        assumeTrue(target().equals("prod"));
        var response = read(frontend().resolve("/environment-check-nonexistent"));
        assertEquals(404, response.statusCode());
        assertFalse(INTERNAL_DETAIL.matcher(response.body()).find(), "Public error page contains internal details");
        String server = response.headers().firstValue("server").orElse("");
        assertFalse(INTERNAL_DETAIL.matcher(server).find(), "Server exposes its version");
    }
}
