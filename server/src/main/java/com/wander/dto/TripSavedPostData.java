package com.wander.dto;

import com.wander.dto.CommunityData.PostSummary;
import com.wander.dto.TripView.Role;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class TripSavedPostData {
    private TripSavedPostData() {}

    public record Option(long id, String title, String destination, LocalDate startDate, boolean added, Role myRole) {}
    public record Item(Instant addedAt, PostSummary post) {}
    public record SavedPosts(boolean canManage, List<Item> items) {}
    public record Change(long tripId, String postId, boolean added) {}
}
