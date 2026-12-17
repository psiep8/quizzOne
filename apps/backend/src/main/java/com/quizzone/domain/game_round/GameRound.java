package com.quizzone.domain.game_round;

import com.quizzone.config.SafeId;
import com.quizzone.domain.enums.GameType;
import com.quizzone.domain.enums.RoundStatus;
import com.quizzone.domain.game.Game;
import com.quizzone.domain.question.Question;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "game_round")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GameRound {

    @Id
    @SafeId("game_round")
    private Long id;

    @ManyToOne
    private Game game;

    private int roundIndex;

    /** Identità dell'apertura restituita alla TV, non una colonna persistente. */
    @Transient
    private String roundStartId;

    @ManyToOne
    @JoinColumn(name = "question_id")
    private Question question;

    @Column(columnDefinition = "json")
    private String payload;

    @Enumerated(EnumType.STRING)
    private GameType type = GameType.QUIZ;

    @Enumerated(EnumType.STRING)
    private RoundStatus status = RoundStatus.CREATED;
}
