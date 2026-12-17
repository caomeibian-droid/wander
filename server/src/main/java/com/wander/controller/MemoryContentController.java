package com.wander.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.common.ApiResponse;
import com.wander.dto.MemoryContentInput;
import com.wander.exception.ApiException;
import com.wander.service.MemoryContentService;
import com.wander.service.MemoryContentService.Collage;
import com.wander.service.MemoryContentService.Keepsakes;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/memories/{id}")
public class MemoryContentController {
    private static final int COLLAGE_LIMIT = 10 * 1024 * 1024;
    private static final int KEEPSAKES_LIMIT = 16 * 1024;
    private final MemoryContentService content;
    private final ObjectMapper json;

    public MemoryContentController(MemoryContentService content, ObjectMapper json) {
        this.content = content;
        this.json = json;
    }

    @GetMapping("/collage")
    public ApiResponse<Collage> collage(Authentication auth, @PathVariable String id) throws JsonProcessingException {
        return ApiResponse.ok(content.collage((Long) auth.getPrincipal(), id));
    }

    @PutMapping(value = "/collage", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ApiResponse<Collage> saveCollage(Authentication auth, @PathVariable String id,
                                           HttpServletRequest request) throws IOException {
        content.checkOwner((Long) auth.getPrincipal(), id);
        JsonNode input = read(request, COLLAGE_LIMIT);
        var document = MemoryContentInput.collage(input.path("collage"));
        long version = MemoryContentInput.version(input.path("version"));
        return ApiResponse.ok(content.saveCollage((Long) auth.getPrincipal(), id, version, document));
    }

    @GetMapping("/keepsakes")
    public ResponseEntity<ApiResponse<List<String>>> keepsakes(Authentication auth, @PathVariable String id)
            throws JsonProcessingException {
        return keepsakesResponse(content.keepsakes((Long) auth.getPrincipal(), id));
    }

    @PutMapping(value = "/keepsakes", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse<List<String>>> saveKeepsakes(Authentication auth, @PathVariable String id,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
            HttpServletRequest request) throws IOException {
        content.checkOwner((Long) auth.getPrincipal(), id);
        Long version = null;
        if (ifMatch != null) {
            try {
                if (!ifMatch.matches("\"[0-9]+\"")) throw new NumberFormatException();
                version = Long.valueOf(ifMatch.substring(1, ifMatch.length() - 1));
            } catch (NumberFormatException invalid) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "纸条版本无效。");
            }
        }
        return keepsakesResponse(content.saveKeepsakes((Long) auth.getPrincipal(), id, version,
            MemoryContentInput.keepsakes(read(request, KEEPSAKES_LIMIT))));
    }

    private ResponseEntity<ApiResponse<List<String>>> keepsakesResponse(Keepsakes result) {
        return ResponseEntity.ok().eTag("\"" + result.version() + "\"").body(ApiResponse.ok(result.items()));
    }

    private JsonNode read(HttpServletRequest request, int limit) throws IOException {
        if (request.getContentLengthLong() > limit) throw tooLarge();
        byte[] bytes = request.getInputStream().readNBytes(limit + 1);
        if (bytes.length > limit) throw tooLarge();
        try {
            JsonNode value = json.readerFor(JsonNode.class).with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .readValue(bytes);
            if (value != null) return value;
        } catch (JsonProcessingException invalid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "请求 JSON 无效。");
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "请求 JSON 为空。");
    }

    private ApiException tooLarge() {
        return new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "回忆内容超过大小限制。");
    }
}
