package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.CommunityData.Page;
import com.wander.dto.CommunityData.PostSummary;
import com.wander.service.CommunityService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/community/me")
public class CommunityInboxController {
    private final CommunityService community;
    private final JdbcClient db;

    public CommunityInboxController(CommunityService community, JdbcClient db) {
        this.community = community;
        this.db = db;
    }

    public record Notice(String id, String postId, String title, String author, String body, boolean read) {}
    public record Inbox(long unread, List<Notice> items) {}

    @GetMapping("/posts")
    public ApiResponse<Page<PostSummary>> posts(Authentication auth, @RequestParam(required=false) String keyword,
            @RequestParam(defaultValue="1") int page, @RequestParam(defaultValue="20") int pageSize) {
        return ApiResponse.ok(community.posts((Long) auth.getPrincipal(), null, keyword, page, pageSize, true));
    }

    private static final String RECEIVED = """
        FROM community_comments c JOIN community_posts p ON p.id=c.post_id
        JOIN users u ON u.id=c.author_id
        WHERE p.author_id=:owner AND c.author_id<>:owner
        """;

    @GetMapping("/notices")
    public ApiResponse<Inbox> notices(Authentication auth) {
        Long owner = (Long) auth.getPrincipal();
        long unread = db.sql("SELECT COUNT(*) " + RECEIVED + " AND c.owner_read=FALSE")
            .param("owner", owner).query(Long.class).single();
        var items = db.sql("SELECT c.id,c.post_id,p.title,u.nickname,c.body,c.owner_read " + RECEIVED
            + " ORDER BY c.owner_read,c.created_at DESC,c.id DESC LIMIT 30")
            .param("owner", owner).query((rs,i) -> new Notice(rs.getString(1),rs.getString(2),rs.getString(3),
                rs.getString(4),rs.getString(5),rs.getBoolean(6))).list();
        return ApiResponse.ok(new Inbox(unread, items));
    }

    @PutMapping("/notices/{id}/read")
    public ApiResponse<Void> read(Authentication auth, @PathVariable long id) {
        db.sql("""
            UPDATE community_comments c JOIN community_posts p ON p.id=c.post_id
            SET c.owner_read=TRUE WHERE c.id=:id AND p.author_id=:owner AND c.author_id<>:owner
            """).param("id", id).param("owner", (Long) auth.getPrincipal()).update();
        return ApiResponse.ok(null);
    }
}
