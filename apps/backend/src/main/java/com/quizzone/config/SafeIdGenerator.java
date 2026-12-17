package com.quizzone.config;

import org.hibernate.engine.spi.SharedSessionContractImplementor;
import org.hibernate.generator.AnnotationBasedGenerator;
import org.hibernate.generator.BeforeExecutionGenerator;
import org.hibernate.generator.EventType;
import org.hibernate.generator.GeneratorCreationContext;

import java.lang.reflect.Member;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.EnumSet;

/**
 * Allocatore ID transazionale su H2 (MT-B27).
 *
 * <p>Legge e incrementa {@code id_allocator.next_id} sulla stessa connessione
 * della transazione che inserisce la riga. Se la transazione va a buon fine
 * sono salvati sia il contatore sia l'ID; se fallisce o il processo cade,
 * tornano indietro entrambi. Un crash non riusa quindi un ID già presente,
 * come faceva la cache in memoria di H2 IDENTITY. Rispetto a
 * {@code GenerationType.TABLE} non chiede una seconda connessione al pool,
 * quindi non blocca i pool piccoli.</p>
 */
public class SafeIdGenerator implements BeforeExecutionGenerator, AnnotationBasedGenerator<SafeId> {

    private String entityName;

    @Override
    public void initialize(SafeId annotation, Member member, GeneratorCreationContext context) {
        this.entityName = annotation.value();
    }

    @Override
    public EnumSet<EventType> getEventTypes() {
        return EnumSet.of(EventType.INSERT);
    }

    @Override
    public boolean generatedOnExecution() {
        return false;
    }

    @Override
    public Object generate(SharedSessionContractImplementor session, Object owner, Object currentValue,
            EventType eventType) {
        return session.doReturningWork(connection -> nextId(connection));
    }

    private Long nextId(Connection connection) throws SQLException {
        long next;
        try (PreparedStatement select = connection.prepareStatement(
                "SELECT next_id FROM id_allocator WHERE entity_name = ? FOR UPDATE")) {
            select.setString(1, entityName);
            try (ResultSet rs = select.executeQuery()) {
                if (!rs.next()) {
                    throw new IllegalStateException("Riga mancante in id_allocator per " + entityName);
                }
                next = rs.getLong(1);
            }
        }
        try (PreparedStatement update = connection.prepareStatement(
                "UPDATE id_allocator SET next_id = ? WHERE entity_name = ?")) {
            update.setLong(1, next + 1L);
            update.setString(2, entityName);
            update.executeUpdate();
        }
        return next;
    }
}
