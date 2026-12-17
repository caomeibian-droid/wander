package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.CommunityData.Page;
import com.wander.dto.CommunityData.PostSummary;
import com.wander.service.CommunityService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/community/bookmarks")
public class CommunityBookmarkController {
    private final CommunityService community;

    public CommunityBookmarkController(CommunityService community) { this.community = community; }

    @GetMapping
    public ResponseEntity<ApiResponse<Page<PostSummary>>> list(Authentication auth, @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.ok(community.bookmarks((Long) auth.getPrincipal(), page, pageSize)));
    }
}
