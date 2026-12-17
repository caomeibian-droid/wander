package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.TripSavedPostData.*;
import com.wander.service.TripSavedPostService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
public class TripSavedPostController {
    private final TripSavedPostService saved;

    public TripSavedPostController(TripSavedPostService saved) { this.saved = saved; }

    @GetMapping("/api/community/posts/{postId}/trip-options")
    public ApiResponse<List<Option>> options(Authentication auth, @PathVariable long postId) {
        return ApiResponse.ok(saved.options(user(auth), postId));
    }

    @GetMapping("/api/trips/{tripId}/saved-posts")
    public ApiResponse<SavedPosts> list(Authentication auth, @PathVariable long tripId) {
        return ApiResponse.ok(saved.list(user(auth), tripId));
    }

    @PutMapping("/api/trips/{tripId}/saved-posts/{postId}")
    public ApiResponse<Change> add(Authentication auth, @PathVariable long tripId, @PathVariable long postId) {
        return ApiResponse.ok(saved.set(user(auth), tripId, postId, true));
    }

    @DeleteMapping("/api/trips/{tripId}/saved-posts/{postId}")
    public ApiResponse<Change> remove(Authentication auth, @PathVariable long tripId, @PathVariable long postId) {
        return ApiResponse.ok(saved.set(user(auth), tripId, postId, false));
    }

    private long user(Authentication auth) { return (Long) auth.getPrincipal(); }
}
