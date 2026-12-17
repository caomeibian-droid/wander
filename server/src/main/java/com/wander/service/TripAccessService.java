package com.wander.service;

import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.CommentMapper;
import com.wander.mapper.TripMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class TripAccessService {
    private final TripMapper trips;
    private final CommentMapper comments;

    public TripAccessService(TripMapper trips, CommentMapper comments) {
        this.trips = trips;
        this.comments = comments;
    }

    public Trip read(Long user, Long id) {
        return visible(user, trips.selectById(id));
    }

    // Call inside a transaction. Administrative changes take the same lock as collaborative writes.
    public Trip requireCollaborator(Long user, Long id) {
        return readLocked(user, id);
    }

    public Trip readLocked(Long user, Long id) {
        return visible(user, trips.lock(id));
    }

    public Trip requireOwner(Long user, Long id) {
        Trip trip = trips.lock(id);
        if (trip == null || !trip.getUserId().equals(user)) throw missing();
        return trip;
    }

    private Trip visible(Long user, Trip trip) {
        if (trip == null || (!trip.getUserId().equals(user) && (trip.getMode() == Trip.Mode.AI || comments.member(trip.getId(), user) == 0))) {
            throw missing();
        }
        return trip;
    }

    private ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "Trip not found");
    }
}
