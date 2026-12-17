package com.quizzone.domain.game;

import com.quizzone.config.SafeId;
import com.quizzone.domain.enums.GameStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "game")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Game {

    @Id
    @SafeId("game")
    private Long id;

    @Enumerated(EnumType.STRING)
    private GameStatus status;
}