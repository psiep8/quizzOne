package com.quizzone.repository;

import com.quizzone.domain.game_round.GameRound;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Repository
public interface GameRoundRepository extends JpaRepository<GameRound, Long> {

    long countByGameId(Long gameId);

    Optional<GameRound> findFirstByGameIdOrderByRoundIndexDesc(Long gameId);

    @Transactional
    long deleteByGameIdAndRoundIndexGreaterThanEqual(Long gameId, int roundIndex);

    long deleteByGameId(Long gameId);
}
