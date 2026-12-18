package com.wander.service;

import com.wander.dto.MemoryData.Input;
import com.wander.exception.ApiException;
import com.wander.mapper.MemoryMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TripMemoryService {
    private final TripAccessService access;
    private final MemoryService memories;
    private final MemoryMapper mapper;

    public TripMemoryService(TripAccessService access, MemoryService memories, MemoryMapper mapper) {
        this.access = access;
        this.memories = memories;
        this.mapper = mapper;
    }

    public String find(Long userId, Long tripId) {
        if (!access.read(userId, tripId).getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Trip not found");
        }
        return mapper.findTripMemory(userId, tripId);
    }

    @Transactional
    public String generate(Long userId, Long tripId) {
        var trip = access.requireOwner(userId, tripId);
        String existing = mapper.findTripMemory(userId, tripId);
        if (existing != null) return existing;
        if (!"COMPLETED".equals(trip.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "旅行完成后才能生成回忆。");
        }
        var input = new Input(trip.getTitle(), trip.getDestination(), trip.getCountry(),
            trip.getStartDate(), trip.getEndDate(), null, 0, "", "", false, null, "");
        var memory = memories.create(userId, input);
        mapper.recordTripSource(userId, memory.id(), tripId);
        return memory.id();
    }
}
