package com.quizzone.config;

import org.hibernate.annotations.IdGeneratorType;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * ID generato dalla tabella {@code id_allocator} (MT-B27). Il valore è il nome
 * del segmento nella tabella, uguale a quello della tabella dell'entità.
 */
@IdGeneratorType(SafeIdGenerator.class)
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.FIELD, ElementType.METHOD })
public @interface SafeId {

    String value();
}
