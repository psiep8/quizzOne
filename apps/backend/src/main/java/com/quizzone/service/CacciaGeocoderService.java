package com.quizzone.service;

import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;

/**
 * Ricerca dei luoghi per il centro mappa della Caccia.
 *
 * <p>La chiamata a Nominatim parte dal server, non dal browser: OpenStreetMap
 * non manda le intestazioni CORS e il pannello admin non potrebbe leggerla.
 * Restituiamo solo i tre campi che servono, con un limite piccolo per rispettare
 * il servizio pubblico.</p>
 */
@Service
public class CacciaGeocoderService {

    private static final String NOMINATIM = "https://nominatim.openstreetmap.org/search";
    private static final int MAX_RESULTS = 5;

    private final RestTemplate restTemplate;

    public CacciaGeocoderService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public JSONArray search(String rawQuery) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        if (query.length() < 3) {
            throw new IllegalArgumentException("Scrivi almeno tre lettere del luogo");
        }
        if (query.length() > 120) {
            throw new IllegalArgumentException("Il nome del luogo è troppo lungo");
        }
        URI uri = UriComponentsBuilder.fromUriString(NOMINATIM)
                .queryParam("format", "jsonv2")
                .queryParam("limit", MAX_RESULTS)
                .queryParam("accept-language", "it")
                .queryParam("q", query)
                .build()
                .encode()
                .toUri();
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.ACCEPT, "application/json");
        headers.set(HttpHeaders.USER_AGENT, "quizzOne-setup/4.0 (configurazione locale)");
        try {
            ResponseEntity<String> response = restTemplate.exchange(
                    uri, HttpMethod.GET, new HttpEntity<>(headers), String.class);
            JSONArray raw = new JSONArray(response.getBody() == null ? "[]" : response.getBody());
            JSONArray result = new JSONArray();
            for (int index = 0; index < raw.length() && index < MAX_RESULTS; index++) {
                JSONObject item = raw.optJSONObject(index);
                if (item == null) continue;
                String name = item.optString("display_name", "").trim();
                String lat = item.optString("lat", "").trim();
                String lon = item.optString("lon", "").trim();
                if (!name.isEmpty() && !lat.isEmpty() && !lon.isEmpty()) {
                    result.put(new JSONObject().put("display_name", name).put("lat", lat).put("lon", lon));
                }
            }
            return result;
        } catch (RestClientException | IllegalArgumentException error) {
            throw new IllegalStateException("Ricerca luogo non disponibile: riprova tra poco", error);
        }
    }
}
