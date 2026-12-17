package com.wander.dto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
public record PlanRequest(
 @NotNull @Size(max=365) List<@Valid Day> days,
 @NotNull @Size(max=100) List<@Valid Check> checklist,
 @NotNull @Size(max=5) List<@Valid Budget> budget
) {
 public record Day(@Min(1) @Max(365) int number, @NotNull @Size(max=300) String title, @NotNull @Size(max=10000) String notes, @NotNull @Size(max=50) List<@Valid Note> messages, @Size(max=200) List<@Valid Item> items, @Size(max=100) String id) {}
 public record Item(@NotBlank @Size(max=100) String id,@NotBlank @Size(max=2000) String text,boolean done) {}
 public record Note(@NotBlank @Size(max=80) String author,@NotBlank @Size(max=2000) String text) {}
 public record Check(@NotBlank @Size(max=100) String id,@NotBlank @Size(max=200) String title,boolean done) {}
 public record Budget(@NotBlank @Size(max=30) String category,@NotNull @DecimalMin("0") @DecimalMax("999999999") BigDecimal amount) {}
}
