package com.quizzone.domain.question;

import com.quizzone.config.SafeId;
import com.quizzone.domain.category.Category;
import com.quizzone.domain.enums.QuestionType;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Entity
@Table(name = "question")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Question {

    @Id
    @SafeId("question")
    private Long id;

    @ManyToOne
    private Category category;

    @Enumerated(EnumType.STRING)
    private QuestionType type;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    private List<QuestionOption> options;

    private String text;
    private String correctAnswer;
    private String difficulty;

    @Column(columnDefinition = "TEXT")
    private String payload;
}
