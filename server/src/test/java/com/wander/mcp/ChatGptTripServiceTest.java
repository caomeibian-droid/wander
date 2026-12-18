package com.wander.mcp;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.TripMapper;
import com.wander.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChatGptTripServiceTest {
    private static final String CLIENT = "https://chatgpt.com/oauth/client.json";
    private static final String CALLBACK = "https://chatgpt.com/connector_platform_oauth_redirect";
    private static final String ISSUER = "http://localhost:18080";
    private final TripAccessService access = mock(TripAccessService.class);
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final ChatGptTripService service = new ChatGptTripService(db,access,mock(TripMapper.class),
        mock(PlanService.class),mock(CommentService.class),new ObjectMapper(),mock(McpCollaboration.class),ISSUER,"http://localhost:5173",CLIENT,CALLBACK);

    @Test void friendOwnerCannotConfigureAnMcpConnection() {
        Trip trip = new Trip();
        trip.setMode(Trip.Mode.FRIEND);
        trip.setUserId(1L);
        when(access.read(1L,2L)).thenReturn(trip);
        var error = assertThrows(ApiException.class,
            () -> service.configure(1L,2L,new ChatGptTripService.Profile("小机",null)));
        assertEquals(HttpStatus.BAD_REQUEST,error.status());
        verifyNoInteractions(db);
    }

    @Test void rejectsWrongClientCallbackAndResourceBeforeRedirecting() {
        var valid = Map.of("client_id",CLIENT,"redirect_uri",CALLBACK,"resource",ISSUER+"/mcp","response_type","code",
            "state","state","code_challenge","A".repeat(43),"code_challenge_method","S256");
        for (String field : new String[]{"client_id","redirect_uri","resource","code_challenge_method"}) {
            var invalid = new java.util.HashMap<>(valid);
            invalid.put(field,"https://example.com/invalid");
            assertThrows(ApiException.class,() -> service.authorizationPage(invalid));
        }
        assertTrue(service.authorizationPage(valid).startsWith("http://localhost:5173/mcp/authorize?"));
        verifyNoInteractions(db);
    }

    @Test void rejectsWanderJwtAtMcpBoundary() {
        var error = assertThrows(ApiException.class,
            () -> service.call("Bearer header.payload.signature","get_trip",new ObjectMapper().createObjectNode()));
        assertEquals(HttpStatus.UNAUTHORIZED,error.status());
        verifyNoInteractions(db);
    }
}
