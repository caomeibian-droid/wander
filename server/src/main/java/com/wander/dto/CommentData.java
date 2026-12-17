package com.wander.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.List;

public final class CommentData {
  private CommentData() {}
  public record Comment(String id, Long tripId, Long authorId, String authorType, String authorName,
    String avatarUrl, String content, String anchorType, String section, Double xRatio, Double yRatio,
    String targetType, String targetId, LocalDateTime createdAt, LocalDateTime updatedAt) {}
  public record Position(@NotBlank @Size(max=2000) String content, @NotBlank String section,
    @NotNull Double xRatio, @NotNull Double yRatio) {}
  public record Edit(@NotBlank @Size(max=2000) String content) {}
  public record Ai(@NotBlank @Size(max=2000) String content, @NotBlank String targetType,
    @NotBlank @Size(max=240) String targetId, @Size(max=80) String authorName) {}
  public record Invite(@NotBlank @Email String email) {}
  public record Member(Long userId, String nickname, String email) {}
  public record Thread(boolean owner, List<Comment> items, List<Member> members) {}
}
