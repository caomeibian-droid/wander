package com.wander.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.dto.MemoryContentInput;
import com.wander.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class MemoryContentInputTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void rejectsUnsupportedSchemaAndTooManyPhotos() throws Exception {
        ObjectNode page = (ObjectNode) json.readTree("""
            {"schemaVersion":1,"backgroundImage":null,"backgroundScale":1,"backgroundX":0.5,
             "backgroundY":0.5,"backgroundAspect":1,"backgroundIntensity":0.25,"elements":[]}
            """);
        page.put("schemaVersion", 2);
        assertThrows(ApiException.class, () -> MemoryContentInput.collage(page));

        page.put("schemaVersion", 1);
        for (int index = 0; index < 6; index++) {
            page.withArray("elements").addObject()
                .put("type", "photo").put("id", "image-" + index)
                .put("x", .1).put("y", .1).put("width", .4).put("height", .2)
                .put("rotation", 0).put("zIndex", index)
                .put("image", "data:image/jpeg;base64,/9j/2Q==").put("text", "").put("tape", true);
        }
        ApiException error = assertThrows(ApiException.class, () -> MemoryContentInput.collage(page));
        assertEquals("每页最多 5 张照片。", error.getMessage());
    }

    @Test
    void validatesArrayOrderAndUnicodeCodePoints() {
        String text = "❄️".repeat(80);
        assertEquals(List.of("先看雪", text),
            MemoryContentInput.keepsakes(json.createArrayNode().add(" 先看雪 ").add(text)));
        assertThrows(ApiException.class, () -> MemoryContentInput.keepsakes(json.createArrayNode().add(text + "♡")));
        assertThrows(ApiException.class, () -> MemoryContentInput.keepsakes(json.createArrayNode().add(1)));
        assertThrows(ApiException.class, () -> MemoryContentInput.keepsakes(json.createArrayNode().add("  ")));
        assertThrows(ApiException.class, () -> MemoryContentInput.keepsakes(
            json.createArrayNode().add("1").add("2").add("3").add("4").add("5").add("6")));
    }
}
