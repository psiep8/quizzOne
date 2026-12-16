package com.quizzone.repository;

import com.quizzone.domain.question.QuestionOption;
import org.springframework.data.jpa.repository.JpaRepository;


public interface QuestionOptionRepository extends JpaRepository<QuestionOption, Long> {
}
