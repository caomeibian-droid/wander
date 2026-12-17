package com.wander.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.exception.ApiException;
import com.wander.mapper.MemoryContentMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class MemoryContentService {
    public record Collage(long version, JsonNode collage) {}
    public record Keepsakes(long version, List<String> items) {}

    private final MemoryService memories;
    private final MemoryContentMapper content;
    private final ObjectMapper json;

    public MemoryContentService(MemoryService memories, MemoryContentMapper content, ObjectMapper json) {
        this.memories = memories;
        this.content = content;
        this.json = json;
    }

    public void checkOwner(Long user, String id) {
        memories.get(user, id);
    }

    public Collage collage(Long user, String id) throws JsonProcessingException {
        memories.get(user, id);
        var row = content.get(id);
        return row == null || row.collageJson() == null ? new Collage(0, null)
            : new Collage(row.version(), json.readTree(row.collageJson()));
    }

    @Transactional
    public Collage saveCollage(Long user, String id, long version, ObjectNode document) {
        lock(user, id);
        var row = content.get(id);
        long current = row == null ? 0 : row.version();
        checkVersion(version, current);
        document.put("id", "wander-memory-" + user + "-" + id);
        document.put("updatedAt", Instant.now().toString());
        content.saveCollage(id, document.toString());
        return new Collage(current + 1, document);
    }

    public Keepsakes keepsakes(Long user, String id) throws JsonProcessingException {
        memories.get(user, id);
        var row = content.get(id);
        return row == null || row.keepsakesJson() == null ? new Keepsakes(0, List.of())
            : new Keepsakes(row.keepsakesVersion(), json.readerForListOf(String.class).readValue(row.keepsakesJson()));
    }

    @Transactional
    public Keepsakes saveKeepsakes(Long user, String id, Long version, List<String> items) throws JsonProcessingException {
        lock(user, id);
        var row = content.get(id);
        long current = row == null ? 0 : row.keepsakesVersion();
        if (version != null) checkVersion(version, current);
        content.saveKeepsakes(id, json.writeValueAsString(items));
        return new Keepsakes(current + 1, items);
    }

    private void lock(Long user, String id) {
        if (content.lockOwnedMemory(user, id) == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "这段旅行回忆不存在");
        }
    }

    private void checkVersion(long version, long current) {
        if (version != current) {
            throw new ApiException(HttpStatus.CONFLICT, "此内容已在别处更新。本次修改未保存，请保留修改并重新载入后再试。");
        }
    }
}
