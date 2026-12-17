package com.quizzone.domain.question;

import com.quizzone.config.SafeId;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;


@Entity
@Table(name = "question_option")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class QuestionOption {

    @Id
    @SafeId("question_option")
    private Long id;

    @Column(name = "opt_value")
    private String value;

    private boolean correct;

    @ManyToOne
    private Question question;
}
