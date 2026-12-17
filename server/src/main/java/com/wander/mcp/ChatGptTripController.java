package com.wander.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.common.ApiResponse;
import com.wander.exception.ApiException;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.net.URI;
import java.util.*;

@RestController
public class ChatGptTripController {
    private final ChatGptTripService service;
    private final ObjectMapper json;
    private static final String PROTOCOL="2025-11-25";
    private static final Set<String> VERSIONS=Set.of(PROTOCOL,"2025-06-18","2025-03-26");
    public ChatGptTripController(ChatGptTripService service,ObjectMapper json) { this.service=service;this.json=json; }

    @GetMapping("/.well-known/oauth-protected-resource/mcp")
    Map<String,Object> resource() {
        return Map.of("resource",service.resource(),"authorization_servers",List.of(service.issuer()),
            "scopes_supported",ChatGptTripService.SCOPES,"bearer_methods_supported",List.of("header"));
    }

    @GetMapping("/.well-known/oauth-authorization-server")
    Map<String,Object> discovery() {
        return Map.ofEntries(Map.entry("issuer",service.issuer()),
            Map.entry("authorization_endpoint",service.issuer()+"/oauth/mcp/authorize"),
            Map.entry("token_endpoint",service.issuer()+"/oauth/mcp/token"),
            Map.entry("response_types_supported",List.of("code")),
            Map.entry("grant_types_supported",List.of("authorization_code","refresh_token")),
            Map.entry("code_challenge_methods_supported",List.of("S256")),
            Map.entry("token_endpoint_auth_methods_supported",List.of("none")),
            Map.entry("scopes_supported",ChatGptTripService.SCOPES),
            Map.entry("authorization_response_iss_parameter_supported",true),
            Map.entry("client_id_metadata_document_supported",service.clientMetadataSupported()));
    }

    @GetMapping("/oauth/mcp/authorize")
    ResponseEntity<Void> authorize(@RequestParam Map<String,String> query) {
        return ResponseEntity.status(HttpStatus.FOUND).cacheControl(CacheControl.noStore())
            .location(URI.create(service.authorizationPage(query))).build();
    }

    @PostMapping(value="/oauth/mcp/token",consumes=MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<Map<String,Object>> token(@RequestParam Map<String,String> form) {
        try { return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.token(form)); }
        catch (ApiException error) {
            return ResponseEntity.badRequest().cacheControl(CacheControl.noStore()).body(Map.of("error",error.getMessage()));
        }
    }

    @PostMapping("/api/mcp/authorize")
    ApiResponse<String> approve(Authentication auth,@RequestBody ChatGptTripService.Approval approval) {
        return ApiResponse.ok(service.approve((Long)auth.getPrincipal(),approval));
    }

    @GetMapping("/api/trips/{id}/mcp-connection")
    ApiResponse<ChatGptTripService.Connection> status(Authentication auth,@PathVariable Long id) {
        return ApiResponse.ok(service.status((Long)auth.getPrincipal(),id));
    }

    @PutMapping("/api/trips/{id}/mcp-connection")
    ApiResponse<ChatGptTripService.Connection> configure(Authentication auth,@PathVariable Long id,
        @RequestBody ChatGptTripService.Profile profile) {
        return ApiResponse.ok(service.configure((Long)auth.getPrincipal(),id,profile));
    }

    @DeleteMapping("/api/trips/{id}/mcp-connection")
    ApiResponse<Void> revoke(Authentication auth,@PathVariable Long id) {
        service.revoke((Long)auth.getPrincipal(),id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/mcp")
    ResponseEntity<Void> noEventStream() { return ResponseEntity.status(405).allow(HttpMethod.POST).build(); }

    @PostMapping(value="/mcp",consumes=MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<?> mcp(@RequestBody JsonNode message,
        @RequestHeader(value="Origin",required=false) String origin,
        @RequestHeader(value="MCP-Protocol-Version",required=false) String version,
        @RequestHeader(value="Authorization",required=false) String bearer) throws Exception {
        if (origin!=null && !("https://chatgpt.com".equals(origin) || service.issuer().equals(origin)))
            return ResponseEntity.status(403).build();
        if (version!=null && !VERSIONS.contains(version)) return ResponseEntity.badRequest().build();
        JsonNode id=message.path("id"), params=message.path("params");
        if (!message.isObject() || !"2.0".equals(message.path("jsonrpc").asText()) || !message.path("method").isTextual()
            || (!id.isMissingNode() && !id.isTextual() && !id.isIntegralNumber()))
            return rpc(json.nullNode(),"error",Map.of("code",-32600,"message","Invalid Request"));
        if (id.isMissingNode()) return ResponseEntity.accepted().build();
        String method=message.path("method").asText();
        switch (method) {
            case "initialize":
                String requested=params.path("protocolVersion").asText();
                return rpc(id,"result",Map.of("protocolVersion",VERSIONS.contains(requested)?requested:PROTOCOL,
                    "serverInfo",Map.of("name","Wander","version","1.0.0"),"capabilities",Map.of("tools",Map.of()),
                    "instructions","Work only with the connected Wander trip. For a day comment, copy that day's commentAnchor from get_trip_plan."));
            case "ping": return rpc(id,"result",Map.of());
            case "tools/list": return rpc(id,"result",Map.of("tools",tools()));
            case "tools/call":
                try {
                    JsonNode input=params.path("arguments");
                    Object value=service.call(bearer,params.path("name").asText(),input.isMissingNode()?json.createObjectNode():input);
                    return rpc(id,"result",Map.of("structuredContent",value,
                        "content",List.of(Map.of("type","text","text",json.writeValueAsString(value)))));
                } catch (ApiException error) {
                    if (error.status()==HttpStatus.UNAUTHORIZED || error.status()==HttpStatus.FORBIDDEN)
                        return authenticationChallenge(id,error.status());
                    return rpc(id,"result",Map.of("isError",true,
                        "content",List.of(Map.of("type","text","text",error.getMessage()))));
                }
            default: return rpc(id,"error",Map.of("code",-32601,"message","Method not found"));
        }
    }

    private ResponseEntity<Map<String,Object>> authenticationChallenge(JsonNode id,HttpStatus status) {
        boolean insufficient=status==HttpStatus.FORBIDDEN;
        String code=insufficient?"insufficient_scope":"invalid_token";
        String explanation=insufficient?"This connection needs additional scope.":"Connect Wander to continue.";
        String challenge="Bearer resource_metadata=\""+service.issuer()+"/.well-known/oauth-protected-resource/mcp\""+
            ", scope=\""+ChatGptTripService.SCOPE+"\", error=\""+code+"\", error_description=\""+explanation+"\"";
        return ResponseEntity.status(status).header(HttpHeaders.WWW_AUTHENTICATE,challenge)
            .cacheControl(CacheControl.noStore()).body(Map.of("jsonrpc","2.0","id",id,"result",Map.of(
                "isError",true,"content",List.of(Map.of("type","text","text",explanation)),
                "_meta",Map.of("mcp/www_authenticate",List.of(challenge)))));
    }
    private ResponseEntity<Map<String,Object>> rpc(JsonNode id,String key,Object value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("jsonrpc","2.0","id",id,key,value));
    }

    private List<Map<String,Object>> tools() {
        return List.of(
            tool("get_trip","Read the connected Wander trip details.","trip:read",Map.of()),
            tool("get_trip_plan","Read the connected trip's plan and version. Each day includes a commentAnchor.","plan:read",Map.of()),
            tool("add_trip_comment","Leave a message beside a day in the connected trip. Use the exact commentAnchor for that day.",
                "trip:comment",Map.of("content",Map.of("type","string","minLength",1,"maxLength",2000),
                    "anchor",Map.of("type","string","maxLength",256))));
    }

    private Map<String,Object> tool(String name,String description,String scope,Map<String,Object> properties) {
        var security=List.of(Map.of("type","oauth2","scopes",List.of(scope)));
        boolean read=properties.isEmpty();
        return Map.of("name",name,"description",description,"securitySchemes",security,
            "_meta",Map.of("securitySchemes",security),"annotations",
            Map.of("readOnlyHint",read,"destructiveHint",false,"idempotentHint",read,"openWorldHint",false),
            "inputSchema",Map.of("type","object","properties",properties,"required",properties.keySet(),"additionalProperties",false));
    }
}
