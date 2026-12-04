package com.quizzone.service;

import com.quizzone.domain.game_round.GameRound;
import com.quizzone.repository.GameRoundRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class GameService {

    private final GameRoundRepository gameRoundRepository;

    public Optional<GameRound> getCurrentRound(Long gameId) {
        return gameRoundRepository
                .findFirstByGameIdOrderByRoundIndexDesc(gameId);
    }

}