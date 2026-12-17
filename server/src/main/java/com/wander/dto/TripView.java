package com.wander.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.wander.entity.Trip;

public record TripView(@JsonUnwrapped Trip trip, Role myRole) {
    public enum Role { OWNER, MEMBER }

    public static Role role(Trip trip, Long user) {
        return trip.getUserId().equals(user) ? Role.OWNER : Role.MEMBER;
    }

    public static TripView of(Trip trip, Long user) {
        return new TripView(trip, role(trip, user));
    }
}
