package com.wander.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;
import java.util.*;

final class McpTools {
    private McpTools() {}
    private static final Map<String,Object> TEXT = Map.of("type","string");
    private static final Map<String,Object> ID = Map.of("type","integer","minimum",1);
    private static final Map<String,Object> VERSION = Map.of("type","integer","minimum",0);
    private static final Map<String,Object> BOOL = Map.of("type","boolean");
    private static final Map<String,Object> AMOUNT = Map.of("type","number","minimum",0,"maximum",999999999);
    private static final Map<String,Object> POLL = Map.of("type","object","properties",Map.of(
        "title",TEXT,"options",Map.of("type","array","items",TEXT,"minItems",2,"maxItems",4)),
        "required",List.of("options"),"additionalProperties",false);

    record Spec(String name,String description,String scope,Map<String,Object> properties,List<String> required,boolean read,boolean destructive) {
        Map<String,Object> descriptor() {
            var security=List.of(Map.of("type","oauth2","scopes",List.of(scope)));
            return Map.of("name",name,"description",description,"securitySchemes",security,
                "_meta",Map.of("securitySchemes",security),"annotations",Map.of("readOnlyHint",read,
                    "destructiveHint",destructive,"idempotentHint",read || name.equals("add_memory_note"),"openWorldHint",false),
                "inputSchema",Map.of("type","object","properties",properties,"required",required,"additionalProperties",false));
        }
        void check(JsonNode input) {
            if (!input.isObject()) throw invalid();
            for (String field:required) if (!input.has(field)) throw invalid();
            input.fields().forEachRemaining(entry->{
                if (!(properties.get(entry.getKey()) instanceof Map<?,?> schema)) throw invalid();
                JsonNode value=entry.getValue();
                boolean valid=switch((String)schema.get("type")) {
                    case "integer" -> value.isIntegralNumber() && value.canConvertToLong()
                        && value.longValue()>=((Number)schema.get("minimum")).longValue();
                    case "number" -> value.isNumber() && Double.isFinite(value.doubleValue())
                        && value.doubleValue()>=0 && value.doubleValue()<=999999999;
                    case "string" -> value.isTextual() && value.textValue().length()<=40000;
                    case "boolean" -> value.isBoolean();
                    case "object" -> value.isObject();
                    default -> false;
                };
                if (!valid) throw invalid();
            });
        }
    }

    private static Spec spec(String name,String description,String scope,boolean read,Map<String,Object> fields,String... required) {
        return new Spec(name,description,scope,fields,List.of(required),read,name.startsWith("delete_"));
    }
    private static Spec plan(String name,String description,Map<String,Object> fields,String... required) {
        var props=new LinkedHashMap<>(fields);
        props.put("tripId",ID); props.put("expectedVersion",VERSION);
        var keys=new ArrayList<>(List.of(required));
        keys.add("tripId"); keys.add("expectedVersion");
        return new Spec(name,description,"plan:write",props,keys,false,name.startsWith("delete_"));
    }
    static final List<Spec> ALL=List.of(
        spec("list_ai_trips","List owned AI trips with their trip IDs. Use offset and limit to page.","trip:read",true,
            Map.of("offset",VERSION,"limit",ID)),
        spec("get_trip","Read an AI trip. Specify tripId when there are multiple trips.","trip:read",true,Map.of("tripId",ID)),
        spec("get_trip_plan","Read an AI trip plan, stable day and item IDs, and expected version for edits.","plan:read",true,Map.of("tripId",ID)),
        spec("add_trip_comment","Leave a comment at an exact commentAnchor returned by get_trip_plan. After saving, tell the user which day or section to open in Wander and to tap the ✦ marker to read it.","trip:comment",false,
            Map.of("tripId",ID,"content",TEXT,"anchor",TEXT),"content","anchor"),
        plan("add_trip_day","Append a day to the authorized trip at the current plan version.",Map.of("title",TEXT,"notes",TEXT)),
        plan("update_trip_day","Update a day title or notes. Read the current version before editing.",
            Map.of("dayId",TEXT,"title",TEXT,"notes",TEXT),"dayId"),
        plan("delete_trip_day","Delete the specified day and its itinerary items. At least one day must remain.",
            Map.of("dayId",TEXT),"dayId"),
        spec("update_trip_details","Edit the title, destination, country or travel dates of an owned AI trip. Dates use YYYY-MM-DD.",
            "plan:write",false,Map.of("tripId",ID,"title",TEXT,"destination",TEXT,"country",TEXT,"startDate",TEXT,"endDate",TEXT),"tripId"),
        plan("add_itinerary_item","Append one item to the specified day.",Map.of("dayId",TEXT,"text",TEXT),"dayId","text"),
        plan("update_itinerary_item","Update an item text or completion state.",
            Map.of("dayId",TEXT,"itemId",TEXT,"text",TEXT,"done",BOOL),"dayId","itemId"),
        plan("delete_itinerary_item","Delete only the specified itinerary item.",Map.of("dayId",TEXT,"itemId",TEXT),"dayId","itemId"),
        plan("add_checklist_item","Append one checklist item.",Map.of("title",TEXT),"title"),
        plan("update_checklist_item","Update a checklist item's text or completion state.",
            Map.of("itemId",TEXT,"title",TEXT,"done",BOOL),"itemId"),
        plan("delete_checklist_item","Delete the specified checklist item.",Map.of("itemId",TEXT),"itemId"),
        plan("update_trip_budget","Set the amount for an existing budget category.",Map.of("category",TEXT,"amount",AMOUNT),"category","amount"),
        spec("list_memories","List memories owned by the connected account. Use offset and limit to page.",
            "memory:read",true,Map.of("offset",VERSION,"limit",ID)),
        spec("get_memory","Read an owned memory as text. Find its memoryId with list_memories.",
            "memory:read",true,Map.of("memoryId",TEXT),"memoryId"),
        spec("add_memory_keepsake","Append a keepsake to an owned memory using its current keepsakesVersion.","memory:write",false,
            Map.of("memoryId",TEXT,"text",TEXT,"expectedVersion",VERSION),"memoryId","text","expectedVersion"),
        spec("add_memory_note","Add one text note to an owned memory. Reuse requestId only when retrying the same note.",
            "memory:write",false,Map.of("memoryId",TEXT,"text",TEXT,"requestId",TEXT),"memoryId","text","requestId"),
        spec("create_community_post_draft","Create a private travel draft for user review. This never publishes.","community:draft",false,
            Map.of("tripId",ID,"title",TEXT,"body",TEXT,"destination",TEXT,"poll",POLL),"tripId","title","body")
    );

    static Spec find(String name) {
        return ALL.stream().filter(tool->tool.name.equals(name)).findFirst().orElseThrow(McpTools::invalid);
    }
    static boolean legacy(String name) { return Set.of("get_trip","get_trip_plan","add_trip_comment").contains(name); }
    private static ApiException invalid() { return new ApiException(HttpStatus.BAD_REQUEST,"工具名称或参数无效。"); }
}
