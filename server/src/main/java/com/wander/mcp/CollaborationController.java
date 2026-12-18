package com.wander.mcp;

import com.wander.common.ApiResponse;
import com.wander.dto.CommunityData.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
public class CollaborationController {
    private final ChatGptTripService connections;
    private final McpCollaboration collaboration;

    public CollaborationController(ChatGptTripService connections,McpCollaboration collaboration) {
        this.connections=connections;
        this.collaboration=collaboration;
    }
    private Long user(Authentication auth) { return (Long) auth.getPrincipal(); }

    @GetMapping("/api/mcp/connection")
    ApiResponse<ChatGptTripService.Connection> connection(Authentication auth) {
        return ApiResponse.ok(connections.status(user(auth),null));
    }
    @PutMapping("/api/mcp/connection")
    ApiResponse<ChatGptTripService.Connection> configure(Authentication auth,@RequestBody ChatGptTripService.Profile input) {
        return ApiResponse.ok(connections.configure(user(auth),null,input));
    }
    @DeleteMapping("/api/mcp/connection")
    ApiResponse<Void> revoke(Authentication auth) {
        connections.revoke(user(auth),null);
        return ApiResponse.ok(null);
    }
    @GetMapping("/api/trips/{id}/linked-memory")
    ApiResponse<McpCollaboration.MemoryLink> memory(Authentication auth,@PathVariable Long id) {
        return ApiResponse.ok(collaboration.linked(user(auth),id));
    }
    @PutMapping("/api/trips/{id}/linked-memory")
    ApiResponse<McpCollaboration.MemoryLink> link(Authentication auth,@PathVariable Long id,@RequestBody McpCollaboration.LinkInput input) {
        return ApiResponse.ok(collaboration.link(user(auth),id,input));
    }
    @GetMapping("/api/community/drafts")
    ApiResponse<List<McpCollaboration.Draft>> drafts(Authentication auth) {
        return ApiResponse.ok(collaboration.drafts(user(auth)));
    }
    @PostMapping("/api/community/drafts/{id}/publish")
    ApiResponse<PostDetail> publish(Authentication auth,@PathVariable String id,@RequestBody PostInput input) {
        return ApiResponse.ok(collaboration.publishDraft(user(auth),id,input));
    }
}
