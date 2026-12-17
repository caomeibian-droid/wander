package com.wander.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.exception.ApiException;
import com.wander.mapper.TripMapper;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class TripServiceTest {
    @Test void deletionRequiresOwnerBeforeWriting() {
        TripMapper mapper = mock(TripMapper.class);
        TripAccessService access = mock(TripAccessService.class);
        TripService service = new TripService(mapper, access, new ObjectMapper(), mock(Validator.class));
        when(access.requireOwner(12L, 99L)).thenThrow(new ApiException(HttpStatus.NOT_FOUND, "Trip not found"));
        assertThrows(ApiException.class, () -> service.delete(12L, 99L));
        verifyNoInteractions(mapper);
    }
}
