package com.wander.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wander.dto.*;
import com.wander.dto.CommunityData.*;
import com.wander.dto.PlanRequest.*;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.service.*;
import jakarta.validation.Validator;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
public class McpCollaboration {
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final PlanService plans;
    private final MemoryService memories;
    private final MemoryContentService content;
    private final CommunityService community;
    private final TripAccessService trips;
    private final Validator validator;

    public McpCollaboration(JdbcTemplate db,ObjectMapper json,PlanService plans,MemoryService memories,
        MemoryContentService content,CommunityService community,TripAccessService trips,Validator validator) {
        this.db=db; this.json=json; this.plans=plans; this.memories=memories; this.content=content;
        this.community=community; this.trips=trips; this.validator=validator;
    }

    Object list(Long user,JsonNode input) {
        int limit=(int)Math.min(50,input.path("limit").asLong(20));
        long offset=input.path("offset").asLong(0);
        var items=db.query("""
            SELECT id,title,destination,start_date,end_date FROM trips WHERE user_id=? AND mode='AI'
            ORDER BY id DESC LIMIT ? OFFSET ?
            """,(rs,n)->new TripSummary(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getString(4),rs.getString(5)),
            user,limit+1,offset);
        var output=new LinkedHashMap<String,Object>();
        output.put("trips",items.subList(0,Math.min(items.size(),limit)));
        if (items.size()>limit) output.put("nextOffset",offset+limit);
        return output;
    }
    private record TripSummary(long tripId,String title,String destination,String startDate,String endDate) {}

    Long onlyTrip(Long user) {
        var ids=db.queryForList("SELECT id FROM trips WHERE user_id=? AND mode='AI' LIMIT 2",Long.class,user);
        if (ids.size()!=1) throw bad("请选择旅行：先调用 list_ai_trips，再传入 tripId。");
        return ids.get(0);
    }

    Long noteTrip(Long user,JsonNode input) {
        String request=input.path("requestId").asText();
        int split=request.indexOf(':');
        if (split>0) {
            try { return Long.valueOf(request.substring(0,split)); }
            catch (NumberFormatException invalid) { throw bad("请使用 get_trip_memory 返回的便签请求前缀。"); }
        }
        var ids=db.queryForList("""
            SELECT m.trip_id FROM travel_memories m JOIN trips t ON t.id=m.trip_id
            WHERE m.user_id=? AND t.user_id=? AND t.mode='AI' LIMIT 2
            """,Long.class,user,user);
        if (ids.size()!=1) throw bad("请使用 get_trip_memory 返回的便签请求前缀。");
        return ids.get(0);
    }

    Object run(Long user,Trip trip,String tool,JsonNode input,String name) throws Exception {
        return switch(tool) {
            case "get_trip_memory" -> readMemory(user,trip.getId());
            case "add_memory_note" -> addNote(user,trip.getId(),input);
            case "add_memory_keepsake" -> addKeepsake(user,trip.getId(),input);
            case "create_community_post_draft" -> draft(user,trip,input,name);
            default -> editPlan(user,trip.getId(),tool,input);
        };
    }

    private Object editPlan(Long user,long trip,String tool,JsonNode input) throws Exception {
        var snapshot=plans.get(user,trip);
        long expected=input.get("expectedVersion").longValue();
        if (expected!=snapshot.version()) throw new ApiException(HttpStatus.CONFLICT,
            "行程已更新，当前 version 为 "+snapshot.version()+"。请重新读取后再试。");
        var days=new ArrayList<>(snapshot.plan().days());
        var checks=new ArrayList<>(snapshot.plan().checklist());
        var budget=new ArrayList<>(snapshot.plan().budget());
        String created=null;
        if (tool.equals("add_trip_day")) {
            int next=days.stream().mapToInt(Day::number).max().orElse(0)+1;
            created=UUID.randomUUID().toString();
            days.add(new Day(next,optional(input,"title",""),optional(input,"notes",""),List.of(),List.of(),created));
        } else if (tool.equals("update_trip_day") || tool.endsWith("itinerary_item")) {
            int index=indexOf(days.stream().map(Day::id).toList(),input.path("dayId").asText());
            Day day=days.get(index);
            if (tool.equals("update_trip_day")) {
                requireAny(input,"title","notes");
                days.set(index,new Day(day.number(),optional(input,"title",day.title()),optional(input,"notes",day.notes()),
                    day.messages(),day.items(),day.id()));
            } else {
                var items=new ArrayList<>(day.items());
                if (tool.equals("add_itinerary_item")) {
                    created=UUID.randomUUID().toString();
                    items.add(new Item(created,input.get("text").asText(),false));
                } else {
                    int itemIndex=indexOf(items.stream().map(Item::id).toList(),input.path("itemId").asText());
                    if (tool.equals("delete_itinerary_item")) items.remove(itemIndex);
                    else {
                        requireAny(input,"text","done");
                        Item item=items.get(itemIndex);
                        items.set(itemIndex,new Item(item.id(),optional(input,"text",item.text()),input.path("done").asBoolean(item.done())));
                    }
                }
                days.set(index,new Day(day.number(),day.title(),day.notes(),day.messages(),items,day.id()));
            }
        } else if (tool.endsWith("checklist_item")) {
            if (tool.equals("add_checklist_item")) {
                created=UUID.randomUUID().toString();
                checks.add(new Check(created,input.get("title").asText(),false));
            } else {
                int index=indexOf(checks.stream().map(Check::id).toList(),input.path("itemId").asText());
                if (tool.equals("delete_checklist_item")) checks.remove(index);
                else {
                    requireAny(input,"title","done");
                    Check item=checks.get(index);
                    checks.set(index,new Check(item.id(),optional(input,"title",item.title()),input.path("done").asBoolean(item.done())));
                }
            }
        } else if (tool.equals("update_trip_budget")) {
            String category=input.get("category").asText();
            int index=indexOf(budget.stream().map(Budget::category).toList(),category);
            budget.set(index,new Budget(category,input.get("amount").decimalValue()));
        } else throw bad("未知行程操作。");
        var plan=new PlanRequest(days,checks,budget);
        var errors=validator.validate(plan);
        if (!errors.isEmpty()) throw bad("行程内容无效："+errors.iterator().next().getMessage());
        long version=plans.save(user,trip,expected,plan).version();
        return created==null?Map.of("version",version):Map.of("version",version,tool.equals("add_trip_day")?"dayId":"itemId",created);
    }

    public record MemoryLink(String memoryId,String title) {}
    public record LinkInput(String memoryId) {}
    public MemoryLink linked(Long user,long trip) {
        var current=trips.read(user,trip);
        if (current.getMode()!=Trip.Mode.AI || !user.equals(current.getUserId())) throw missing();
        return linkRow(user,trip);
    }
    private MemoryLink linkRow(Long user,long trip) {
        return db.query("SELECT id,title FROM travel_memories WHERE user_id=? AND trip_id=?",
            (rs,n)->new MemoryLink(rs.getString(1),rs.getString(2)),user,trip).stream().findFirst().orElse(null);
    }
    @Transactional
    public MemoryLink link(Long user,long trip,LinkInput input) {
        if (trips.requireOwner(user,trip).getMode()!=Trip.Mode.AI) throw missing();
        if (input.memoryId()!=null) {
            var linked=db.query("SELECT trip_id FROM travel_memories WHERE id=? AND user_id=? FOR UPDATE",
                (rs,n)->Optional.ofNullable(rs.getObject(1,Long.class)),input.memoryId(),user);
            if (linked.isEmpty()) throw missing();
            if (linked.get(0).filter(id->id!=trip).isPresent()) throw new ApiException(HttpStatus.CONFLICT,"该回忆已关联另一趟旅行。");
        }
        db.update("UPDATE travel_memories SET trip_id=NULL WHERE user_id=? AND trip_id=?",user,trip);
        if (input.memoryId()!=null) {
            try { db.update("UPDATE travel_memories SET trip_id=? WHERE id=? AND user_id=?",trip,input.memoryId(),user); }
            catch (DuplicateKeyException ex) { throw new ApiException(HttpStatus.CONFLICT,"关联已更新，请重试。"); }
        }
        return linkRow(user,trip);
    }

    private String memoryId(Long user,long trip) {
        var linked=linkRow(user,trip);
        if (linked==null) throw missing();
        return linked.memoryId();
    }
    private Object readMemory(Long user,long trip) throws Exception {
        String id=memoryId(user,trip);
        var entry=memories.get(user,id);
        var box=content.keepsakes(user,id);
        var collage=content.collage(user,id);
        var notes=new ArrayList<Map<String,String>>();
        if (collage.collage()!=null) for (JsonNode element:collage.collage().path("elements")) {
            String kind=element.path("type").asText();
            if (Set.of("note","handwrittenText","photo").contains(kind))
                notes.add(Map.of("type",kind,"text",element.path("text").asText()));
        }
        return Map.ofEntries(Map.entry("title",entry.title()),Map.entry("destination",entry.destination()),
            Map.entry("story",entry.story()),Map.entry("reflection",entry.reflection()),
            Map.entry("favoriteCaption",entry.favoriteCaption()),Map.entry("keepsakes",box.items()),
            Map.entry("keepsakesVersion",box.version()),Map.entry("collageText",notes),Map.entry("noteRequestPrefix",trip+":"));
    }
    private Object addKeepsake(Long user,long trip,JsonNode input) throws Exception {
        String id=memoryId(user,trip);
        var current=content.keepsakes(user,id);
        var items=new ArrayList<>(current.items());
        items.add(input.get("text").asText());
        return content.saveKeepsakes(user,id,input.get("expectedVersion").longValue(),
            MemoryContentInput.keepsakes(json.valueToTree(items)));
    }
    private record NoteResult(String noteId,long version) {}
    private Object addNote(Long user,long trip,JsonNode input) throws Exception {
        String id=memoryId(user,trip);
        String request=input.get("requestId").asText();
        String text=input.get("text").asText().strip();
        if (!request.matches("[A-Za-z0-9:_-]{1,160}") || text.isEmpty()) throw bad("便签文字或请求编号无效。");
        var saved=db.query("SELECT note_id,saved_version,note_text FROM mcp_memory_note_requests WHERE memory_id=? AND request_id=?",
            (rs,n)->new StoredNote(new NoteResult(rs.getString(1),rs.getLong(2)),rs.getString(3)),id,request);
        if (!saved.isEmpty()) {
            if (!saved.get(0).text().equals(text)) throw new ApiException(HttpStatus.CONFLICT,"请求编号已用于另一条便签。");
            return saved.get(0).result();
        }
        var current=content.collage(user,id);
        ObjectNode document=current.collage()==null?json.createObjectNode().put("schemaVersion",1)
            .putNull("backgroundImage").put("backgroundScale",1).put("backgroundX",.5).put("backgroundY",.5)
            .put("backgroundAspect",1).put("backgroundIntensity",.25):current.collage().deepCopy();
        var elements=document.withArray("elements");
        int max=0;
        for (JsonNode element:elements) max=Math.max(max,element.path("zIndex").asInt());
        String note=UUID.randomUUID().toString();
        elements.addObject().put("id",note).put("type","note").put("text",text).putNull("image").put("tape",false)
            .put("x",.18+.1*(elements.size()-1)% .45).put("y",.22+.12*(elements.size()-1)% .48)
            .put("width",.34).put("height",.18).put("rotation",-3).put("zIndex",max==Integer.MAX_VALUE?max:max+1);
        long version=content.saveCollage(user,id,current.version(),MemoryContentInput.collage(document)).version();
        db.update("INSERT INTO mcp_memory_note_requests(memory_id,request_id,note_id,note_text,saved_version) VALUES(?,?,?,?,?)",
            id,request,note,text,version);
        return new NoteResult(note,version);
    }
    private record StoredNote(NoteResult result,String text) {}

    private Object draft(Long user,Trip trip,JsonNode input,String name) throws Exception {
        PollInput poll=null;
        if (input.has("poll")) {
            JsonNode value=input.get("poll");
            if (value.size()>2 || (value.has("title") && !value.get("title").isTextual()) ||
                !value.path("options").isArray() || (value.size()==2 && !value.has("title"))) throw bad("投票参数无效。");
            var options=new ArrayList<OptionInput>();
            for (JsonNode option:value.get("options")) {
                if (!option.isTextual()) throw bad("投票选项必须为文字。");
                options.add(new OptionInput(null,option.asText()));
            }
            poll=new PollInput(value.path("title").asText(null),options);
        }
        var draft=new PostInput(input.get("title").asText(),input.get("body").asText(),Category.JOURNAL,
            optional(input,"destination",trip.getDestination()),null,List.of(),poll);
        community.validateDraft(draft);
        String id=UUID.randomUUID().toString();
        db.update("INSERT INTO community_drafts(id,user_id,ai_name,document) VALUES(?,?,?,?)",id,user,name,json.writeValueAsString(draft));
        return Map.of("draftId",id,"status","DRAFT");
    }
    public record Draft(String id,String aiName,JsonNode document) {}
    public List<Draft> drafts(Long user) {
        return db.query("SELECT id,ai_name,document FROM community_drafts WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 100",
            (rs,n)->new Draft(rs.getString(1),rs.getString(2),readDocument(rs.getString(3))),user);
    }
    @Transactional
    public PostDetail publishDraft(Long user,String id,PostInput edited) {
        if (db.queryForList("SELECT id FROM community_drafts WHERE id=? AND user_id=? FOR UPDATE",id,user).isEmpty()) throw missing();
        var post=community.create(user,edited,List.of());
        db.update("UPDATE community_posts SET ai_assisted=TRUE WHERE id=?",post.summary().id());
        db.update("DELETE FROM community_drafts WHERE id=? AND user_id=?",id,user);
        return post;
    }
    private JsonNode readDocument(String document) {
        try { return json.readTree(document); }
        catch (Exception ex) { throw new IllegalStateException("Stored draft is invalid",ex); }
    }
    private static String optional(JsonNode input,String key,String fallback) { return input.path(key).asText(fallback); }
    private static int indexOf(List<String> ids,String id) {
        int index=ids.indexOf(id);
        if (index<0) throw bad("此项目不在当前行程中。");
        return index;
    }
    private static void requireAny(JsonNode input,String a,String b) {
        if (!input.has(a) && !input.has(b)) throw bad("请至少提供一个要修改的字段。");
    }
    private static ApiException bad(String message) { return new ApiException(HttpStatus.BAD_REQUEST,message); }
    private static ApiException missing() { return new ApiException(HttpStatus.NOT_FOUND,"对应的旅行、回忆或草稿不存在。"); }
}
