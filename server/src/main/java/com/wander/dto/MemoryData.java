package com.wander.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class MemoryData {
 private MemoryData() {}
 public record Entry(String id,Long userId,String title,String destination,String country,LocalDate startDate,
  LocalDate endDate,String coverImageUrl,int photoCount,String reflection,String story,boolean favorite,
  String favoriteImageUrl,String favoriteCaption,LocalDateTime createdAt,LocalDateTime updatedAt) {}
 public record Input(@NotBlank @Size(max=200) String title,@NotBlank @Size(max=200) String destination,
  @Size(max=100) String country,@NotNull LocalDate startDate,@NotNull LocalDate endDate,
  @Size(max=1500000) String coverImageUrl,@NotNull @Min(0) @Max(1000000) Integer photoCount,
  @NotNull @Size(max=500) String reflection,@NotNull @Size(max=20000) String story,boolean favorite,
  @Size(max=1500000) String favoriteImageUrl,@NotNull @Size(max=500) String favoriteCaption) {}
 public record Favorite(@NotNull Boolean favorite) {}
}
