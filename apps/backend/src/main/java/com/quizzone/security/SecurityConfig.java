package com.quizzone.security;

import org.springframework.boot.security.autoconfigure.web.servlet.SecurityFilterProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import com.quizzone.reliability.DeviceSessionService;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Value("${game.security.allowed-origins:http://localhost:4200,http://127.0.0.1:4200,http://*.localhost:4200}")
    private String allowedOrigins;

    /** Solo la prova in casa incornicia TV, admin e telefoni nella stessa pagina. */
    @Value("${spring.profiles.active:}")
    private String activeProfiles;

    /**
     * Politica di contenuto per l'app servita dal jar: solo risorse proprie,
     * script inline ammessi per il tema prima del primo paint, niente plugin o
     * oggetti esterni. `frame-ancestors 'self'` consente solo la pagina sim-duo
     * locale, che sta sulla stessa origine.
     */
    private static final String CONTENT_SECURITY_POLICY = String.join("; ",
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "media-src 'self' data: blob: https:",
            "font-src 'self' data:",
            "connect-src 'self' ws: wss:",
            "worker-src 'self' blob:",
            "manifest-src 'self'",
            "frame-src 'self'",
            "frame-ancestors 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'");

    /**
     * Limite REST subito dopo la catena di sicurezza: lì l'attributo di
     * sessione è già valorizzato dal filtro di autenticazione (MT-B18).
     */
    @Bean
    public FilterRegistrationBean<RestRateLimitFilter> restRateLimitFilter(RateLimitService rateLimits) {
        FilterRegistrationBean<RestRateLimitFilter> registration =
                new FilterRegistrationBean<>(new RestRateLimitFilter(rateLimits));
        registration.setOrder(SecurityFilterProperties.DEFAULT_FILTER_ORDER + 1);
        return registration;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, DeviceSessionService sessions) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())
                .addFilterBefore(new SessionAuthenticationFilter(sessions), AnonymousAuthenticationFilter.class)
                .headers(headers -> headers
                        .addHeaderWriter(new StaticHeadersWriter("Content-Security-Policy", CONTENT_SECURITY_POLICY))
                        .addHeaderWriter(new StaticHeadersWriter("Referrer-Policy", "strict-origin-when-cross-origin")))
                .authorizeHttpRequests(auth -> auth
                        .anyRequest().permitAll());

        // La pagina sim-duo incornicia le tre viste sulla stessa macchina.
        // In produzione resta il default DENY: nessun clickjacking.
        if (activeProfiles.contains("test-night")) {
            http.headers(headers -> headers.frameOptions(frame -> frame.disable()));
        }

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        // `*.localhost` copre le viste quad su anna.localhost, bruno.localhost…:
        // sono nomi riservati al loopback, non raggiungibili dalla rete. Le
        // origini esatte restano separate dalle wildcard, che Spring accetta
        // solo con allowedOriginPatterns.
        List<String> configured = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim).filter(origin -> !origin.isEmpty()).toList();
        List<String> exactOrigins = configured.stream().filter(origin -> !origin.contains("*")).toList();
        List<String> originPatterns = configured.stream().filter(origin -> origin.contains("*")).toList();
        CorsConfiguration configuration = new CorsConfiguration();
        if (configured.contains("*")) {
            // `*` esplicito resta `*`: nessun cookie, nessun riflesso dell'origine.
            configuration.setAllowedOrigins(List.of("*"));
        } else {
            configuration.setAllowedOrigins(exactOrigins);
            if (!originPatterns.isEmpty()) configuration.setAllowedOriginPatterns(originPatterns);
        }
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        configuration.setAllowedHeaders(Arrays.asList("*"));
        // Nessun cookie né sessione: credenziali off, così la wildcard non è un buco.
        configuration.setAllowCredentials(false);
        configuration.setExposedHeaders(Arrays.asList("Authorization"));

        // SockJS richiede credenziali: conserva le origini configurate e, solo
        // con wildcard esplicita, rispecchia l'origine invece di inviare "*".
        CorsConfiguration socketConfiguration = new CorsConfiguration(configuration);
        if (configured.contains("*")) {
            socketConfiguration.setAllowedOrigins(null);
            socketConfiguration.setAllowedOriginPatterns(List.of("*"));
        }
        socketConfiguration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/ws-quizzone/**", socketConfiguration);
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}