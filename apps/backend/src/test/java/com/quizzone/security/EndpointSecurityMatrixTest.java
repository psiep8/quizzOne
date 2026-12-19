package com.quizzone.security;

import com.quizzone.reliability.DeviceSessionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Mappa endpoint × ruolo: inventaria tutti gli handler REST e verifica che
 * senza sessione passino il filtro solo le rotte pubbliche dichiarate qui.
 * Un endpoint nuovo che sfugge al filtro (o una rotta pubblica che smette di
 * esserlo) fa fallire questo test.
 */
class EndpointSecurityMatrixTest {

    private static final List<Pattern> PUBLIC = List.of(
            Pattern.compile("GET /health"),
            Pattern.compile("GET /games/active"),
            Pattern.compile("GET /games/\\d+/diagnostics"),
            Pattern.compile("GET /games/\\d+/leaderboard"),
            Pattern.compile("GET /games/\\d+/photos"),
            Pattern.compile("GET /games/\\d+/photos/[^/]+/file"),
            Pattern.compile("POST /games/\\d+/session"),
            Pattern.compile("POST /games/\\d+/session/heartbeat"),
            Pattern.compile("POST /games/\\d+/session/disconnect"),
            Pattern.compile("POST /games/\\d+/pairing-code"),
            Pattern.compile("POST /e2e/games/\\d+/bonus/[^/]+/hand"),
            Pattern.compile("POST /e2e/games/\\d+/caccia/begin"),
            Pattern.compile("GET /categories"),
            Pattern.compile("GET /categories/admin"),
            Pattern.compile("GET /karaoke/pronostico"),
            Pattern.compile("GET /manifest\\.webmanifest"),
            Pattern.compile("GET /tv"),
            Pattern.compile("GET /play"),
            Pattern.compile("GET /admin"),
            Pattern.compile("GET /basket"),
            Pattern.compile("GET /bonus-preview"),
            Pattern.compile("GET /bonus-preview/[^/]+"),
            Pattern.compile("GET /p/[^/]+"),
            Pattern.compile("GET /audio"),
            Pattern.compile("GET /crediti"),
            Pattern.compile("GET /sette-e-mezzo"),
            Pattern.compile("GET /caccia"),
            Pattern.compile("GET /caccia/play"),
            Pattern.compile("GET /caccia/prova"),
            Pattern.compile("GET /selfie"),
            Pattern.compile("GET /selfie-tv"),
            Pattern.compile("GET /poster"),
            Pattern.compile("GET /diplomi"),
            Pattern.compile("GET /demo/1"),
            Pattern.compile("GET /attesa-demo"));

    @Test
    void ogniEndpointRestaChiusoSenzaSessioneTranneQuelliPubbliciEspliciti() throws Exception {
        DeviceSessionService sessions = mock(DeviceSessionService.class);
        when(sessions.authenticate(any())).thenReturn(Optional.empty());
        SessionAuthenticationFilter filter = new SessionAuthenticationFilter(sessions);

        Set<String> discovered = discoverEndpoints();
        assertThat(discovered)
                .as("almeno gli endpoint principali devono essere trovati")
                .contains("GET /health", "GET /games/active", "POST /games/1/session",
                        "GET /games/1/photos/1/path", "PUT /categories/1");

        List<String> unexpectedOpen = new ArrayList<>();
        List<String> unexpectedClosed = new ArrayList<>();
        for (String endpoint : discovered) {
            String[] parts = endpoint.split(" ", 2);
            String httpMethod = parts[0];
            String path = parts[1];
            MockHttpServletRequest request = new MockHttpServletRequest(httpMethod, path);
            request.setServletPath(path);
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();

            filter.doFilter(request, response, chain);

            boolean passed = chain.getRequest() != null;
            boolean expectedPublic = PUBLIC.stream().anyMatch(p -> p.matcher(endpoint).matches());
            if (expectedPublic && !passed) {
                unexpectedClosed.add(endpoint + " (status " + response.getStatus() + ")");
            }
            if (!expectedPublic && passed) {
                unexpectedOpen.add(endpoint);
            }
        }

        assertThat(unexpectedOpen).as("endpoint aperti senza sessione e non dichiarati pubblici").isEmpty();
        assertThat(unexpectedClosed).as("endpoint pubblici dichiarati ma chiusi dal filtro").isEmpty();
    }

    private Set<String> discoverEndpoints() throws Exception {
        ClassPathScanningCandidateComponentProvider scanner =
                new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        scanner.addIncludeFilter(new AnnotationTypeFilter(Controller.class));

        Set<String> endpoints = new LinkedHashSet<>();
        for (BeanDefinition definition : scanner.findCandidateComponents("com.quizzone")) {
            Class<?> controller = Class.forName(definition.getBeanClassName());
            RequestMapping classMapping = AnnotatedElementUtils.findMergedAnnotation(controller, RequestMapping.class);
            List<String> prefixes = classMapping == null ? List.of("") : pathsOf(classMapping);
            for (Method method : controller.getDeclaredMethods()) {
                RequestMapping mapping = AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping.class);
                if (mapping == null) continue;
                List<String> methodPaths = pathsOf(mapping);
                for (String prefix : prefixes) {
                    for (String suffix : methodPaths) {
                        String joined = normalize(prefix + "/" + suffix);
                        RequestMethod[] verbs = mapping.method();
                        if (verbs == null || verbs.length == 0) {
                            endpoints.add("GET " + joined);
                        } else {
                            for (RequestMethod verb : verbs) endpoints.add(verb.name() + " " + joined);
                        }
                    }
                }
            }
        }
        return endpoints;
    }

    private List<String> pathsOf(RequestMapping mapping) {
        List<String> out = new ArrayList<>();
        for (String value : mapping.path()) out.add(value);
        for (String value : mapping.value()) if (!out.contains(value)) out.add(value);
        if (out.isEmpty()) out.add("");
        return out;
    }

    private String normalize(String raw) {
        String path = raw.replaceAll("/+", "/");
        if (!path.startsWith("/")) path = "/" + path;
        if (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
        path = path.replaceAll("\\{[^}]+\\}", "1");
        return path;
    }
}
