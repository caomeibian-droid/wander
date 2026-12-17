package com.wander.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.Instant;
import java.util.List;

public final class CommunityData {
    private CommunityData() {}
    public enum Category { GUIDE, JOURNAL, QUESTION, COMPANION }
    public record Author(String id, String nickname, String avatarUrl) {}
    public record Media(String id, String url, int width, int height) {}
    public record PostSummary(String id, String title, Category category, String destination, Author author, Media cover,
                              long likeCount, long commentCount, boolean hasPoll, boolean likedByMe, boolean bookmarkedByMe,
                              boolean canEdit, Instant createdAt, Instant updatedAt) {}
    public record PostDetail(@JsonUnwrapped PostSummary summary, String body, long version, List<Media> media, Poll poll) {}
    public record Poll(String title, List<Option> options, long voteCount, String myOptionId) {}
    public record Option(String id, String label, long voteCount) {}
    public record Comment(String id, Author author, String body, Instant createdAt, long likeCount,
                          boolean likedByMe, boolean canDelete) {}
    public record Page<T>(List<T> items, int page, int pageSize, long total) {}
    public record Like(long likeCount, boolean likedByMe) {}
    public record Bookmark(boolean bookmarkedByMe) {}
    public record CommentCount(long commentCount) {}
    public record PostedComment(Comment comment, long commentCount) {}
    public record PostInput(String title, String body, Category category, String destination, Long version,
                            List<MediaInput> media, PollInput poll) {}
    public record MediaInput(String existingId, Integer uploadIndex) {}
    public record PollInput(String title, List<OptionInput> options) {}
    public record OptionInput(String id, String label) {}
    public record CommentInput(String body) {}
    public record VoteInput(String optionId) {}
}
