package com.quizzone.config;

import jakarta.persistence.EntityManagerFactory;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Porta la tabella {@code id_allocator} (usata da tutti gli ID generati con
 * {@code @SafeId}) almeno all'ID successivo a quello più alto già presente in
 * ogni tabella.
 *
 * <p>Serve per i database creati prima di questo allocatore (colonne IDENTITY)
 * e ripara un contatore rimasto indietro. Il generatore aggiorna il contatore
 * nella stessa transazione dell'inserimento, quindi un crash non riporta
 * indietro la numerazione come faceva la cache in memoria di H2 IDENTITY
 * (MT-B27).</p>
 */
@Component
public class IdAllocatorSync implements InitializingBean {

    /** Tabelle con un ID generato, nell'ordine usato come valore di entity_name. */
    private static final List<String> GENERATED_TABLES = List.of(
            "game",
            "game_round",
            "question",
            "question_option",
            "category",
            "game_event",
            "state_blob",
            "device_session",
            "answer_receipt",
            "question_usage");

    private final JdbcTemplate jdbc;

    /**
     * Il parametro EntityManagerFactory garantisce che Hibernate abbia già
     * creato o aggiornato lo schema, inclusa la tabella id_allocator.
     */
    public IdAllocatorSync(EntityManagerFactory entityManagerFactory, JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void afterPropertiesSet() {
        jdbc.execute("CREATE TABLE IF NOT EXISTS id_allocator ("
                + "entity_name VARCHAR(255) NOT NULL PRIMARY KEY, next_id BIGINT NOT NULL)");

        for (String table : GENERATED_TABLES) {
            Long max = jdbc.queryForObject("SELECT COALESCE(MAX(id), 0) FROM " + table, Long.class);
            long next = (max == null ? 0L : max) + 1L;

            List<Long> current = jdbc.queryForList(
                    "SELECT next_id FROM id_allocator WHERE entity_name = ?", Long.class, table);
            if (current.isEmpty()) {
                jdbc.update("INSERT INTO id_allocator (entity_name, next_id) VALUES (?, ?)", table, next);
            } else if (current.get(0) == null || current.get(0) < next) {
                jdbc.update("UPDATE id_allocator SET next_id = ? WHERE entity_name = ?", next, table);
            }
        }
    }
}
