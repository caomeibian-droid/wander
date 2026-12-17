package com.wander.service;

import com.wander.dto.TripSavedPostData.*;
import com.wander.dto.TripView.Role;
import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
public class TripSavedPostService {
    private final JdbcClient db;
    private final TripAccessService access;
    private final CommunityService community;

    public TripSavedPostService(JdbcClient db, TripAccessService access, CommunityService community) {
        this.db = db;
        this.access = access;
        this.community = community;
    }

    @Transactional(readOnly = true)
    public SavedPosts list(long user, long trip) {
        access.read(user, trip);
        return new SavedPosts(true, community.savedPostSummaries(user, trip));
    }

    @Transactional(readOnly = true)
    public List<Option> options(long user, long post) {
        db.sql("SELECT id FROM community_posts WHERE id=?").param(post).query(Long.class).optional()
            .orElseThrow(TripSavedPostService::missingPost);
        return db.sql("""
            SELECT t.id,t.title,t.destination,t.start_date,t.user_id,
              EXISTS(SELECT 1 FROM trip_saved_posts s WHERE s.trip_id=t.id AND s.post_id=:post) AS added
            FROM trips t WHERE t.user_id=:user OR EXISTS (
              SELECT 1 FROM trip_members m WHERE m.trip_id=t.id AND m.user_id=:user
            )
            ORDER BY t.updated_at DESC,t.id DESC
            """).param("post", post).param("user", user).query((row, i) ->
                new Option(row.getLong("id"), row.getString("title"), row.getString("destination"),
                    row.getDate("start_date").toLocalDate(), row.getBoolean("added"),
                    row.getLong("user_id") == user ? Role.OWNER : Role.MEMBER)).list();
    }

    @Transactional
    public Change set(long user, long trip, long post, boolean added) {
        access.requireCollaborator(user, trip);
        if (added) {
            db.sql("SELECT id FROM community_posts WHERE id=? FOR SHARE").param(post).query(Long.class).optional()
                .orElseThrow(TripSavedPostService::missingPost);
            db.sql("""
                INSERT INTO trip_saved_posts(trip_id,post_id) VALUES (?,?)
                ON DUPLICATE KEY UPDATE created_at=created_at
                """).params(trip, post).update();
        } else {
            db.sql("DELETE FROM trip_saved_posts WHERE trip_id=? AND post_id=?").params(trip, post).update();
        }
        return new Change(trip, Long.toString(post), added);
    }

    private static ApiException missingPost() {
        return new ApiException(HttpStatus.NOT_FOUND, "这篇社区笔记已不存在。");
    }
}
