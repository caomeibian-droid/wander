package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.service.TripMemoryService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trips/{tripId}/memory")
public class TripMemoryController {
    private final TripMemoryService memories;

    public TripMemoryController(TripMemoryService memories) {
        this.memories = memories;
    }

    public record TripMemory(String memoryId) {}

    @GetMapping
    public ApiResponse<TripMemory> find(Authentication auth, @PathVariable Long tripId) {
        return ApiResponse.ok(new TripMemory(memories.find((Long) auth.getPrincipal(), tripId)));
    }

    @PostMapping
    public ApiResponse<TripMemory> generate(Authentication auth, @PathVariable Long tripId) {
        return ApiResponse.ok(new TripMemory(memories.generate((Long) auth.getPrincipal(), tripId)));
    }
}
