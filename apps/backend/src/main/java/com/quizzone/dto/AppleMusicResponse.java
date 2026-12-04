package com.quizzone.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public class AppleMusicResponse {
    public List<AppleMusicTrack> results;
}