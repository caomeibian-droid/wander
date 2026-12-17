package com.wander.service;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.dto.TripRequest;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.TripMapper;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Service
public class TripService {
    private static final Set<String> STATUSES = Set.of("WISHLIST", "PLANNING", "COMPLETED");
    private static final Set<String> EDITABLE = Set.of("title", "destination", "country", "coverImageUrl",
        "startDate", "endDate", "budget", "status", "expectationRating", "preparationProgress", "notes");
    private final TripMapper trips;
    private final TripAccessService access;
    private final ObjectMapper json;
    private final Validator validator;

    public TripService(TripMapper trips, TripAccessService access, ObjectMapper json, Validator validator) {
        this.trips = trips;
        this.access = access;
        this.json = json;
        this.validator = validator;
    }

    public boolean exists(Long id) { return trips.selectById(id) != null; }
    public List<Trip> list(Long userId) { return trips.listVisible(userId); }

    @Transactional
    public Trip create(Long userId, TripRequest input) {
        Trip trip = new Trip();
        trip.setUserId(userId);
        trip.setMode(input.mode() == null ? Trip.Mode.FRIEND : input.mode());
        verify(input);
        trip.setTitle(input.title().trim());
        trip.setDestination(input.destination().trim());
        trip.setCountry(input.country());
        trip.setCoverImageUrl(input.coverImageUrl());
        trip.setStartDate(input.startDate());
        trip.setEndDate(input.endDate());
        trip.setBudget(input.budget());
        trip.setStatus(input.status());
        trip.setExpectationRating(input.expectationRating() == null ? 3 : input.expectationRating());
        trip.setPreparationProgress(input.preparationProgress() == null ? 0 : input.preparationProgress());
        trip.setNotes(input.notes());
        trips.insert(trip);
        return trips.selectById(trip.getId());
    }

    @Transactional
    public Trip update(Long userId, Long id, ObjectNode patch) {
        Trip trip = access.requireCollaborator(userId, id);
        if (patch.isEmpty()) return trip;
        var fields = patch.fieldNames();
        while (fields.hasNext()) {
            if (!EDITABLE.contains(fields.next())) throw invalid("旅行包含不可编辑的字段。");
        }
        var current = new TripRequest(trip.getTitle(), trip.getDestination(), trip.getCoverImageUrl(),
            trip.getStartDate(), trip.getEndDate(), trip.getBudget(), trip.getStatus(), trip.getExpectationRating(),
            trip.getPreparationProgress(), trip.getNotes(), trip.getCountry(), trip.getMode());
        ObjectNode merged = json.valueToTree(current);
        merged.setAll(patch);
        TripRequest input;
        try { input = json.treeToValue(merged, TripRequest.class); }
        catch (JsonProcessingException | IllegalArgumentException e) { throw invalid("旅行字段格式无效。"); }
        verify(input);
        if ((patch.has("expectationRating") && input.expectationRating() == null)
            || (patch.has("preparationProgress") && input.preparationProgress() == null)) {
            throw invalid("期待值和准备进度不能为空。");
        }
        trips.update(null, new LambdaUpdateWrapper<Trip>().eq(Trip::getId, id)
            .set(patch.has("title"), Trip::getTitle, input.title().trim())
            .set(patch.has("destination"), Trip::getDestination, input.destination().trim())
            .set(patch.has("country"), Trip::getCountry, input.country())
            .set(patch.has("coverImageUrl"), Trip::getCoverImageUrl, input.coverImageUrl())
            .set(patch.has("startDate"), Trip::getStartDate, input.startDate())
            .set(patch.has("endDate"), Trip::getEndDate, input.endDate())
            .set(patch.has("budget"), Trip::getBudget, input.budget())
            .set(patch.has("status"), Trip::getStatus, input.status())
            .set(patch.has("expectationRating"), Trip::getExpectationRating, input.expectationRating())
            .set(patch.has("preparationProgress"), Trip::getPreparationProgress, input.preparationProgress())
            .set(patch.has("notes"), Trip::getNotes, input.notes()));
        return trips.selectById(id);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        access.requireOwner(userId, id);
        trips.deleteById(id);
    }

    private void verify(TripRequest input) {
        var violations = validator.validate(input);
        if (!violations.isEmpty()) throw invalid(violations.iterator().next().getMessage());
        if (input.endDate().isBefore(input.startDate())) throw invalid("返程日期不能早于出发日期。");
        if (!STATUSES.contains(input.status())) throw invalid("旅行状态无效。");
    }

    private ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }
}
