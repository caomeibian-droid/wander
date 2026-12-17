package com.wander.controller;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.common.ApiResponse;
import com.wander.dto.TripRequest;
import com.wander.dto.TripView;
import com.wander.service.TripAccessService;
import com.wander.service.TripService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/trips")
public class TripController {
    private final TripService trips;
    private final TripAccessService access;

    public TripController(TripService trips, TripAccessService access) {
        this.trips = trips;
        this.access = access;
    }

    private Long user(Authentication auth) { return (Long) auth.getPrincipal(); }

    @GetMapping public ApiResponse<List<TripView>> list(Authentication auth) {
        return ApiResponse.ok(trips.list(user(auth)).stream().map(trip -> TripView.of(trip, user(auth))).toList());
    }
    @PostMapping public ApiResponse<TripView> create(Authentication auth, @Valid @RequestBody TripRequest body) {
        return ApiResponse.ok(TripView.of(trips.create(user(auth), body), user(auth)));
    }
    @GetMapping("/{id}") public ApiResponse<TripView> get(Authentication auth, @PathVariable Long id) {
        return ApiResponse.ok(TripView.of(access.read(user(auth), id), user(auth)));
    }
    @PatchMapping("/{id}") public ApiResponse<TripView> update(Authentication auth, @PathVariable Long id, @RequestBody ObjectNode body) {
        return ApiResponse.ok(TripView.of(trips.update(user(auth), id, body), user(auth)));
    }
    @DeleteMapping("/{id}") public ApiResponse<Void> delete(Authentication auth, @PathVariable Long id) {
        trips.delete(user(auth), id);
        return ApiResponse.ok(null);
    }
}
