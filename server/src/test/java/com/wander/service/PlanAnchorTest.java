package com.wander.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.dto.PlanRequest;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.PlanMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PlanAnchorTest {
    @Test void legacyDaysReceiveStableIdsAndStaleWritesDoNotReplaceThem() throws Exception {
        PlanMapper mapper = mock(PlanMapper.class);
        var stored = new AtomicReference<>(new PlanMapper.Stored("""
            {"days":[{"number":1,"title":"原有行程","notes":"第二项","messages":[]},
            {"number":2,"title":"","notes":"","messages":[]}],"checklist":[],"budget":[]}
            """, 0));
        when(mapper.lockedRead(4L)).thenAnswer(i -> stored.get());
        doAnswer(i -> { stored.set(new PlanMapper.Stored(i.getArgument(1), 0)); return null; })
            .when(mapper).normalize(eq(4L), anyString());
        when(mapper.save(eq(4L), anyString(), anyLong())).thenAnswer(i -> {
            long version = i.getArgument(2);
            if (stored.get().version() != version) return 0;
            stored.set(new PlanMapper.Stored(i.getArgument(1), version + 1));
            return 1;
        });
        var service = new PlanService(mock(TripAccessService.class), mapper, new ObjectMapper());
        var first = service.get(1L, 4L);
        var again = service.get(2L, 4L);
        assertEquals(first, again);
        assertEquals("原有行程", first.plan().days().get(0).items().get(0).text());
        var remaining = first.plan().days().get(1);
        var renumbered = new PlanRequest.Day(1, remaining.title(), remaining.notes(), remaining.messages(), remaining.items(), remaining.id());
        var saved = service.save(1L, 4L, first.version(), new PlanRequest(List.of(renumbered), List.of(), List.of()));
        assertEquals(1, saved.version());
        assertEquals(remaining.id(), saved.plan().days().get(0).id());
        var error = assertThrows(ApiException.class, () -> service.save(2L, 4L, again.version(), again.plan()));
        assertEquals(HttpStatus.CONFLICT, error.status());
        assertEquals(saved, service.get(2L, 4L));
    }

    @Test void initialPlanIsPersistedOnceAndSharedWithTheSecondReader() throws Exception {
        var mapper = mock(PlanMapper.class);
        var access = mock(TripAccessService.class);
        var trip = new Trip();
        trip.setStartDate(LocalDate.of(2026, 12, 17));
        trip.setEndDate(LocalDate.of(2026, 12, 18));
        when(access.readLocked(anyLong(), eq(4L))).thenReturn(trip);
        var stored = new AtomicReference<PlanMapper.Stored>();
        when(mapper.lockedRead(4L)).thenAnswer(i -> stored.get());
        doAnswer(i -> { stored.set(new PlanMapper.Stored(i.getArgument(1), 0)); return null; })
            .when(mapper).initialize(eq(4L), anyString());
        var service = new PlanService(access, mapper, new ObjectMapper());
        var first = service.get(1L, 4L);
        assertEquals(first, service.get(2L, 4L));
        assertEquals(List.of("day-1", "day-2"), first.plan().days().stream().map(PlanRequest.Day::id).toList());
        verify(mapper, times(1)).initialize(eq(4L), anyString());
    }
}
