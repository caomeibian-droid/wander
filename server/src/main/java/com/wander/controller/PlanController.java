package com.wander.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.wander.common.ApiResponse;
import com.wander.dto.PlanRequest;
import com.wander.service.PlanService;
import com.wander.service.PlanService.Snapshot;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trips/{id}/plan")
public class PlanController {
    public record Save(@NotNull @PositiveOrZero Long version, @NotNull @Valid PlanRequest plan) {}
    private final PlanService plans;

    public PlanController(PlanService plans) { this.plans = plans; }

    @GetMapping public ApiResponse<Snapshot> get(Authentication auth, @PathVariable Long id) throws JsonProcessingException {
        return ApiResponse.ok(plans.get((Long) auth.getPrincipal(), id));
    }
    @PutMapping public ApiResponse<Snapshot> save(Authentication auth, @PathVariable Long id,
            @Valid @RequestBody Save input) throws JsonProcessingException {
        return ApiResponse.ok(plans.save((Long) auth.getPrincipal(), id, input.version(), input.plan()));
    }
}
