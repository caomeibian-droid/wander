package com.wander.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;

public final class MemoryContentInput {
    private static final String JPEG = "data:image/jpeg;base64,";
    private static final int MAX_IMAGE = 1024 * 1024;

    private MemoryContentInput() {}

    public static long version(JsonNode value) {
        require(value.isIntegralNumber() && value.canConvertToLong() && value.longValue() >= 0, "拼贴版本无效。");
        return value.longValue();
    }

    public static ObjectNode collage(JsonNode document) {
        JsonNode schema = document.path("schemaVersion");
        require(document.isObject() && schema.isIntegralNumber() && schema.canConvertToInt() && schema.intValue() == 1,
            "仅支持 schemaVersion 1 的拼贴。");
        JsonNode elements = document.path("elements");
        require(elements.isArray(), "拼贴元素必须是数组。");
        image(document.path("backgroundImage"), true);
        number(document, "backgroundScale", .25, 4);
        number(document, "backgroundX", -1, 2);
        number(document, "backgroundY", -1, 2);
        number(document, "backgroundAspect", Double.MIN_VALUE, Double.MAX_VALUE);
        number(document, "backgroundIntensity", 0, 1);
        int photos = 0;
        int notes = 0;
        var ids = new HashSet<String>();
        for (JsonNode element : elements) {
            require(element.isObject(), "拼贴元素无效。");
            String id = text(element.path("id"), 100);
            require(!id.isBlank() && ids.add(id), "拼贴元素标识为空或重复。");
            number(element, "x", -1, 2);
            number(element, "y", -1, 2);
            number(element, "width", Double.MIN_VALUE, 1);
            number(element, "height", Double.MIN_VALUE, 1);
            number(element, "zIndex", 0, Integer.MAX_VALUE);
            switch (element.path("type").asText()) {
                case "photo" -> {
                    require(++photos <= 5, "每页最多 5 张照片。");
                    image(element.path("image"), false);
                    text(element.path("text"), 80);
                    require(element.path("tape").isBoolean(), "照片胶带设置无效。");
                    number(element, "rotation", -10, 10);
                }
                case "note" -> {
                    require(++notes <= 3, "每页最多 3 张便签。");
                    require(element.path("image").isNull() && element.path("tape").isBoolean(), "便签字段无效。");
                    text(element.path("text"), 80);
                    number(element, "rotation", -30, 30);
                }
                case "handwrittenText" -> {
                    text(element.path("text"), 160);
                    number(element, "rotation", -8, 8);
                    // The editor may reduce a fitted text size below 6 to keep it on the page.
                    number(element, "fontSize", Double.MIN_VALUE, 120);
                    if (element.has("wrapWidth")) number(element, "wrapWidth", Double.MIN_VALUE, 5600);
                    String font = element.path("fontFamily").asText();
                    require(font.equals("default") || font.equals("chenyuluoyan"), "手写字体无效。");
                }
                default -> throw new ApiException(HttpStatus.BAD_REQUEST, "未知的拼贴元素类型。");
            }
        }
        return (ObjectNode) document;
    }

    public static List<String> keepsakes(JsonNode value) {
        require(value.isArray() && value.size() <= 5, "收藏的小事必须为数组，最多 5 条。");
        List<String> items = new ArrayList<>();
        for (JsonNode item : value) {
            require(item.isTextual(), "每件小事都必须是文字。");
            String normalized = item.textValue().replaceAll("^[\\s\\p{Z}\\uFEFF]+|[\\s\\p{Z}\\uFEFF]+$", "");
            require(!normalized.isEmpty() && normalized.codePointCount(0, normalized.length()) <= 160,
                "每件小事需填写 1 到 160 个字符。");
            items.add(normalized);
        }
        return items;
    }

    private static String text(JsonNode value, int max) {
        require(value.isTextual(), "拼贴文字字段无效。");
        String text = value.textValue();
        require(text.codePointCount(0, text.length()) <= max, "拼贴文字过长。");
        return text;
    }

    private static void number(JsonNode node, String field, double min, double max) {
        JsonNode value = node.path(field);
        double number = value.asDouble();
        require(value.isNumber() && Double.isFinite(number) && number >= min && number <= max, field + " 数值无效。");
    }

    private static void image(JsonNode node, boolean nullable) {
        if (nullable && node.isNull()) return;
        String value = node.asText("");
        require(node.isTextual() && value.startsWith(JPEG) && value.length() <= JPEG.length() + ((MAX_IMAGE + 2) / 3) * 4,
            "图片必须为 1 MiB 以内的 JPEG Data URL。");
        try {
            byte[] bytes = Base64.getDecoder().decode(value.substring(JPEG.length()));
            require(bytes.length >= 4 && bytes.length <= MAX_IMAGE && bytes[0] == (byte) 0xff
                && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff, "JPEG 图片无效或过大。");
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "图片 Base64 无效。");
        }
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new ApiException(HttpStatus.BAD_REQUEST, message);
    }
}
