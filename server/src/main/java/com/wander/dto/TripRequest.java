package com.wander.dto;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record TripRequest(
    @NotBlank String title, @NotBlank String destination, String coverImageUrl,
    @NotNull LocalDate startDate, @NotNull LocalDate endDate,
    @NotNull @DecimalMin("0") BigDecimal budget,
    @NotNull String status, @Min(1) @Max(5) Integer expectationRating,
    @Min(0) @Max(100) Integer preparationProgress, String notes, @Size(max=100) String country, com.wander.entity.Trip.Mode mode
) {}
