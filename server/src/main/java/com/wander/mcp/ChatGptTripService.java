package com.wander.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.TripMapper;
import com.wander.service.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;

@Service
public class ChatGptTripService {
    static final String SCOPE = "trip:read plan:read trip:comment plan:write memory:read memory:write community:draft";
    static final Set<String> SCOPES = Set.of(SCOPE.split(" "));
    private final JdbcTemplate db;
    private final TripAccessService access;
    private final TripMapper trips;
    private final PlanService plans;
    private final CommentService comments;
    private final ObjectMapper json;
    private final McpCollaboration phase2;
    private static final String CHATGPT_METADATA = "https://chatgpt.com/oauth/client.json";
    private final String issuer, webOrigin, clientId, redirect, resource;
    private final java.net.http.HttpClient metadataClient = java.net.http.HttpClient.newBuilder()
        .connectTimeout(java.time.Duration.ofSeconds(5)).build();
    private volatile java.time.Instant metadataValidUntil = java.time.Instant.EPOCH;

    public String issuer() { return issuer; }
    public String resource() { return resource; }
    public boolean clientMetadataSupported() { return CHATGPT_METADATA.equals(clientId); }
    private final SecureRandom random = new SecureRandom();

    public record Connection(String displayName, String avatarUrl, boolean connected, boolean revoked, List<String> scopes) {}
    public record Profile(String displayName, String avatarUrl) {}
    public record Approval(Long tripId, String client_id, String redirect_uri, String response_type,
                           String resource, String scope, String state, String code_challenge,
                           String code_challenge_method, boolean deny) {}

    public ChatGptTripService(JdbcTemplate db, TripAccessService access, TripMapper trips, PlanService plans,
        CommentService comments, ObjectMapper json, McpCollaboration phase2,
        @Value("${wander.mcp.public-origin:http://localhost:18080}") String issuer,
        @Value("${wander.mcp.web-origin:http://localhost:5173}") String webOrigin,
        @Value("${wander.mcp.chatgpt-client-id:https://chatgpt.com/oauth/client.json}") String clientId,
        @Value("${wander.mcp.chatgpt-redirect:https://chatgpt.com/connector_platform_oauth_redirect}") String redirect) {
        this.db=db; this.access=access; this.trips=trips; this.plans=plans; this.comments=comments; this.json=json; this.phase2=phase2;
        this.issuer=issuer.replaceFirst("/+$",""); this.webOrigin=webOrigin.replaceFirst("/+$","");
        this.clientId=clientId; this.redirect=redirect; this.resource=this.issuer+"/mcp";
        URI callback=URI.create(redirect);
        if (!"https".equals(callback.getScheme()) || !"chatgpt.com".equals(callback.getHost())
            || callback.getUserInfo()!=null || callback.getRawFragment()!=null || callback.getRawQuery()!=null
            || !callback.getPath().startsWith("/connector_platform_oauth_redirect"))
            throw new IllegalArgumentException("MCP callback must be an exact ChatGPT OAuth callback");
    }

    private Trip owner(Long user, Long id) {
        Trip trip=access.requireOwner(user,id);
        if (trip.getMode()!=Trip.Mode.AI) throw bad("只有小机旅行可以连接 ChatGPT");
        return trip;
    }

    private void checkEntryTrip(Long user, Long id) {
        Trip trip=access.read(user,id);
        if (!user.equals(trip.getUserId())) throw new ApiException(HttpStatus.NOT_FOUND,"旅行不存在");
        if (trip.getMode()!=Trip.Mode.AI) throw bad("只有小机旅行可以连接 ChatGPT");
    }

    @Transactional
    public Connection status(Long user, Long id) {
        if (id!=null) checkEntryTrip(user,id);
        return db.query("""
            SELECT display_name,avatar_url,
              (access_until>CURRENT_TIMESTAMP(6) OR refresh_until>CURRENT_TIMESTAMP(6)) AND revoked_at IS NULL,
              revoked_at IS NOT NULL, scopes
            FROM mcp_account_connections WHERE user_id=?
            """, (rs,n)->new Connection(rs.getString(1),rs.getString(2),rs.getBoolean(3),rs.getBoolean(4),List.of(rs.getString(5).split(" "))),user)
            .stream().findFirst().orElse(new Connection("小机",null,false,false,List.of()));
    }

    @Transactional
    public Connection configure(Long user, Long id, Profile profile) {
        if (id!=null) checkEntryTrip(user,id);
        String name=profile.displayName()==null?"":profile.displayName().strip();
        String avatar=profile.avatarUrl()==null?"":profile.avatarUrl().strip();
        if (name.isEmpty() || name.length()>80 || avatar.length()>1000) throw bad("小机名称或头像无效");
        if (!avatar.isEmpty()) {
            URI uri;
            try { uri=URI.create(avatar); } catch (IllegalArgumentException ex) { throw bad("头像需要使用 HTTPS 地址"); }
            if (!"https".equals(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null)
                throw bad("头像需要使用 HTTPS 地址");
        }
        db.update("""
            INSERT INTO mcp_account_connections(user_id,client_id,scopes,display_name,avatar_url)
            VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE display_name=?, avatar_url=?
            """,user,clientId,SCOPE,name,avatar.isEmpty()?null:avatar,name,avatar.isEmpty()?null:avatar);
        return status(user,id);
    }

    @Transactional
    public void revoke(Long user, Long id) {
        if (id!=null) checkEntryTrip(user,id);
        if (!lockAccount(user)) return;
        db.update("DELETE FROM mcp_account_codes WHERE user_id=?",user);
        db.update("""
            UPDATE mcp_account_connections SET revoked_at=CURRENT_TIMESTAMP(6),access_hash=NULL,access_until=NULL,
              refresh_hash=NULL,refresh_until=NULL WHERE user_id=?
            """,user);
    }

    String authorizationPage(Map<String,String> query) {
        Approval request=json.convertValue(project(query), Approval.class);
        validate(request);
        var uri=UriComponentsBuilder.fromUriString(webOrigin+"/mcp/authorize");
        var variables=new LinkedHashMap<String,String>();
        project(query).forEach((key,value)->{uri.queryParam(key,"{"+key+"}");variables.put(key,value);});
        return uri.encode().buildAndExpand(variables).toUriString();
    }

    private Map<String,String> project(Map<String,String> input) {
        Map<String,String> query=new LinkedHashMap<>();
        for (String key:List.of("client_id","redirect_uri","response_type","resource","scope","state","code_challenge","code_challenge_method"))
            if (input.containsKey(key)) query.put(key,input.get(key));
        return query;
    }

    private String validate(Approval approval) {
        if (!clientId.equals(approval.client_id()) || !redirect.equals(approval.redirect_uri())
            || !resource.equals(approval.resource()) || !"code".equals(approval.response_type())
            || !"S256".equals(approval.code_challenge_method()) || approval.code_challenge()==null
            || !approval.code_challenge().matches("[A-Za-z0-9_-]{43}")
            || approval.state()==null || approval.state().isBlank() || approval.state().length()>1024)
            throw bad("ChatGPT 授权请求无效");
        verifyClientMetadata();
        var requested=approval.scope()==null || approval.scope().isBlank()?SCOPES:
            new LinkedHashSet<>(Arrays.asList(approval.scope().strip().split(" +")));
        if (!SCOPES.containsAll(requested)) throw bad("ChatGPT 授权能力无效");
        return String.join(" ",new TreeSet<>(requested));
    }

    private void verifyClientMetadata() {
        // Loopback is used only for the local protocol smoke test. The remote path checks ChatGPT's pinned CIMD.
        if (!clientMetadataSupported() || issuer.startsWith("http://localhost:") ||
            issuer.startsWith("http://127.0.0.1:") || metadataValidUntil.isAfter(java.time.Instant.now())) return;
        var request=java.net.http.HttpRequest.newBuilder(URI.create(CHATGPT_METADATA))
            .timeout(java.time.Duration.ofSeconds(8)).header("Accept","application/json").GET().build();
        try {
            var response=metadataClient.send(request,java.net.http.HttpResponse.BodyHandlers.ofString());
            JsonNode metadata=json.readTree(response.body());
            if (response.statusCode()!=200 || metadata==null || !CHATGPT_METADATA.equals(metadata.path("client_id").asText())
                || !contains(metadata.path("redirect_uris"),redirect)
                || !(contains(metadata.path("token_endpoint_auth_methods_supported"),"none")
                    || "none".equals(metadata.path("token_endpoint_auth_method").asText())))
                throw new ApiException(HttpStatus.BAD_GATEWAY,"无法验证 ChatGPT OAuth 客户端资料");
            metadataValidUntil=java.time.Instant.now().plusSeconds(3600);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.BAD_GATEWAY,"ChatGPT OAuth 客户端资料验证中断");
        } catch (java.io.IOException ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,"无法加载 ChatGPT OAuth 客户端资料");
        }
    }

    private boolean contains(JsonNode values,String expected) {
        if (!values.isArray()) return false;
        for (JsonNode value:values) if (expected.equals(value.asText())) return true;
        return false;
    }

    @Transactional
    public String approve(Long user, Approval approval) {
        String requested=validate(approval);
        var callback=UriComponentsBuilder.fromUriString(redirect).queryParam("state","{state}").queryParam("iss","{iss}");
        if (approval.deny())
            return callback.queryParam("error","access_denied").encode().buildAndExpand(approval.state(),issuer).toUriString();
        if (approval.tripId()!=null) checkEntryTrip(user,approval.tripId());

        db.update("""
            INSERT INTO mcp_account_connections(user_id,client_id,scopes,display_name,legacy_trip_id)
            VALUES(?,?,?,'小机',?) ON DUPLICATE KEY UPDATE client_id=?,scopes=?,revoked_at=NULL,legacy_trip_id=?,
              access_hash=NULL,access_until=NULL,refresh_hash=NULL,refresh_until=NULL
            """,user,clientId,approval.tripId()==null?SCOPE:requested,approval.tripId(),
            clientId,approval.tripId()==null?SCOPE:requested,approval.tripId());
        db.update("DELETE FROM mcp_account_codes WHERE user_id=?",user);
        String code=secret();
        db.update("INSERT INTO mcp_account_codes VALUES(?,?,?,CURRENT_TIMESTAMP(6)+INTERVAL 5 MINUTE)",
            hash(code),user,approval.code_challenge());
        return callback.queryParam("code","{code}").encode().buildAndExpand(approval.state(),issuer,code).toUriString();
    }

    @Transactional
    public Map<String,Object> token(Map<String,String> form) {
        if (!clientId.equals(form.get("client_id"))) throw bad("invalid_client");
        if (!resource.equals(form.get("resource"))) throw bad("invalid_target");
        String grant=form.get("grant_type");
        boolean refresh="refresh_token".equals(grant);
        if (!refresh && !"authorization_code".equals(grant)) throw bad("unsupported_grant_type");
        String credential=form.get(refresh?"refresh_token":"code");
        if (credential==null || !credential.matches("[A-Za-z0-9_-]{43}")) throw bad("invalid_grant");
        String digest=hash(credential);
        String lookup=refresh?"SELECT user_id FROM mcp_account_connections WHERE refresh_hash=?":
            "SELECT user_id FROM mcp_account_codes WHERE code_hash=?";
        Long id=findId(lookup,digest);
        if (id==null || !lockAccount(id)) throw bad("invalid_grant");
        Long legacy=db.queryForObject("SELECT legacy_trip_id FROM mcp_account_connections WHERE user_id=?",Long.class,id);
        if (legacy!=null && !legacyTripActive(id,legacy)) throw bad("invalid_grant");
        if (refresh) {
            if (db.queryForList("""
                SELECT user_id FROM mcp_account_connections WHERE user_id=? AND refresh_hash=? AND client_id=?
                  AND revoked_at IS NULL AND refresh_until>CURRENT_TIMESTAMP(6) FOR UPDATE
                """,id,digest,clientId).isEmpty()) throw bad("invalid_grant");
        } else {
            String verifier=form.get("code_verifier");
            if (!redirect.equals(form.get("redirect_uri")) || verifier==null || !verifier.matches("[A-Za-z0-9._~-]{43,128}"))
                throw bad("invalid_grant");
            var matches=db.queryForList("""
                SELECT challenge FROM mcp_account_codes WHERE user_id=? AND code_hash=?
                  AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE
                """,String.class,id,digest);
            if (matches.isEmpty() || !MessageDigest.isEqual(matches.get(0).getBytes(StandardCharsets.US_ASCII),
                Base64.getUrlEncoder().withoutPadding().encode(sha(verifier)))) throw bad("invalid_grant");
            db.update("DELETE FROM mcp_account_codes WHERE user_id=?",id);
        }
        String token=secret(), renewal=secret();
        db.update("""
            UPDATE mcp_account_connections SET access_hash=?,refresh_hash=?,access_until=CURRENT_TIMESTAMP(6)+INTERVAL 1 HOUR,
              refresh_until=CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY WHERE user_id=?
            """,hash(token),hash(renewal),id);
        String scope=db.queryForObject("SELECT scopes FROM mcp_account_connections WHERE user_id=?",String.class,id);
        return Map.of("access_token",token,"refresh_token",renewal,"token_type","Bearer","expires_in",3600,"scope",scope);
    }

    @Transactional(rollbackFor=Exception.class, isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public Object call(String bearer, String tool, JsonNode input) throws Exception {
        if (bearer==null || !bearer.matches("Bearer [A-Za-z0-9_-]{43}")) throw unauthorized();
        String digest=hash(bearer.substring(7));
        Long user=findId("SELECT user_id FROM mcp_account_connections WHERE access_hash=?",digest);
        if (user==null || !lockAccount(user)) throw unauthorized();
        var connections=db.query("""
            SELECT scopes,display_name,avatar_url,legacy_trip_id FROM mcp_account_connections WHERE user_id=? AND client_id=?
              AND access_hash=? AND revoked_at IS NULL AND access_until>CURRENT_TIMESTAMP(6) FOR UPDATE
            """,(rs,n)->new Grant(rs.getString(1),rs.getString(2),rs.getString(3),rs.getObject(4,Long.class)),user,clientId,digest);
        if (connections.isEmpty()) throw unauthorized();
        Grant grant=connections.get(0);
        if (grant.legacyTrip()!=null && !legacyTripActive(user,grant.legacyTrip())) throw unauthorized();
        var spec=McpTools.find(tool);
        if (!Arrays.asList(grant.scopes().split(" ")).contains(spec.scope()) || (grant.legacyTrip()!=null && !McpTools.legacy(tool)))
            throw new ApiException(HttpStatus.FORBIDDEN,"请重新连接以授权账号级协作能力");
        spec.check(input);
        if ("list_ai_trips".equals(tool)) return phase2.list(user,input);
        if (spec.scope().startsWith("memory:")) return phase2.memory(user,tool,input);
        Long id=input.has("tripId")?Long.valueOf(input.get("tripId").longValue()):grant.legacyTrip();
        if (id==null && input.has("anchor")) {
            try { id=Long.valueOf(input.get("anchor").asText().split(":",3)[1]); }
            catch (RuntimeException ex) { throw bad("关联位置无效"); }
        }
        if (id==null) id=phase2.onlyTrip(user);
        if (grant.legacyTrip()!=null && !grant.legacyTrip().equals(id)) throw bad("旅行不在连接授权范围内");
        Trip trip=owner(user,id);
        if (!McpTools.legacy(tool)) return phase2.run(user,trip,tool,input,grant.name());
        final Long tripId=id;
        if ("add_trip_comment".equals(tool)) {
            if (!input.path("content").isTextual() || !input.path("anchor").isTextual())
                throw bad("请提供 content 和行程返回的 anchor");
            String content=input.get("content").asText().strip();
            String anchor=input.get("anchor").asText();
            if (content.isEmpty() || content.length()>2000 || anchor.length()>256) throw bad("留言或关联位置无效");
            String prefix="day:"+id+":";
            if (!anchor.startsWith(prefix) || anchor.length()==prefix.length()) throw bad("关联位置不属于这趟旅行");
            return Map.of("commentId",comments.createConnectedAi(id,grant.name(),grant.avatar(),content,anchor.substring(prefix.length())),
                "visibleMarker","✦", "whereToFind","Open the trip in Wander and tap the ✦ marker next to the day or section where the note was left.");
        }

        if ("get_trip".equals(tool)) return new TripInfo(trip.getTitle(),trip.getDestination(),trip.getCountry(),
            trip.getStartDate(),trip.getEndDate(),trip.getBudget(),trip.getNotes(),trip.getPreparationProgress(),trip.getStatus());
        var plan=plans.get(trip.getUserId(),id);
        return Map.of("version",plan.version(),"days",plan.plan().days().stream()
            .map(day->new PlanDay(day.id(),day.number(),day.title(),day.notes(),day.items(),"day:"+tripId+":"+day.id())).toList(),
            "checklist",plan.plan().checklist(),"budget",plan.plan().budget());
    }

    private record Grant(String scopes,String name,String avatar,Long legacyTrip) {}
    public record PlanDay(String id,int number,String title,String notes,List<com.wander.dto.PlanRequest.Item> itinerary,String commentAnchor) {}
    public record TripInfo(String title,String destination,String country,java.time.LocalDate startDate,
        java.time.LocalDate endDate,java.math.BigDecimal totalBudget,String notes,Integer preparationProgress,String status) {}
    private boolean legacyTripActive(Long user,Long tripId) {
        Trip trip=trips.lock(tripId);
        return trip!=null && user.equals(trip.getUserId()) && trip.getMode()==Trip.Mode.AI;
    }
    private boolean lockAccount(Long user) { return !db.queryForList("SELECT user_id FROM mcp_account_connections WHERE user_id=? FOR UPDATE",user).isEmpty(); }
    private Long findId(String sql,String digest) { return db.queryForList(sql,Long.class,digest).stream().findFirst().orElse(null); }
    private String secret() { byte[] raw=new byte[32]; random.nextBytes(raw); return Base64.getUrlEncoder().withoutPadding().encodeToString(raw); }
    private static byte[] sha(String text) {
        try { return MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.US_ASCII)); }
        catch (NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }
    private String hash(String text) { return HexFormat.of().formatHex(sha(resource+"\n"+text)); }
    private static ApiException bad(String text) { return new ApiException(HttpStatus.BAD_REQUEST,text); }
    private static ApiException unauthorized() { return new ApiException(HttpStatus.UNAUTHORIZED,"连接无效或已撤销"); }
}

