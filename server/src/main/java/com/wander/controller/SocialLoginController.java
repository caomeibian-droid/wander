package com.wander.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.service.SocialAccounts;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth/oauth")
public class SocialLoginController {
    private static final String PENDING = "wander.oauth.pending";
    private final Environment environment;
    private final ObjectMapper json;
    private final SocialAccounts accounts;
    private final String frontend;
    private final String callbacks;
    private final RestClient http;

    private record Attempt(String provider, String state, Instant expires) {}
    private record Provider(String id, String secret, String callback) {}

    public SocialLoginController(Environment environment, ObjectMapper json, SocialAccounts accounts,
            @Value("${wander.cors-origin}") String frontend,
            @Value("${OAUTH_CALLBACK_BASE:http://localhost:18080/api/auth/oauth}") String callbacks) {
        this.environment = environment;
        this.json = json;
        this.accounts = accounts;
        this.frontend = frontend;
        this.callbacks = callbacks;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(6000);
        factory.setReadTimeout(8000);
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    @GetMapping("/{provider}/start")
    public ResponseEntity<String> start(@PathVariable String provider, HttpServletRequest request) throws Exception {
        Provider config = configured(provider);
        if (config == null) return finish(Map.of("error", "此登录方式尚未配置，请先使用邮箱登录。"));
        String state = UUID.randomUUID().toString();
        request.getSession().setAttribute(PENDING, new Attempt(provider, state, Instant.now().plusSeconds(600)));
        String url = switch (provider) {
            case "github" -> "https://github.com/login/oauth/authorize";
            case "google" -> "https://accounts.google.com/o/oauth2/v2/auth";
            case "wechat" -> "https://open.weixin.qq.com/connect/qrconnect";
            default -> throw new IllegalArgumentException();
        };
        boolean wechat = provider.equals("wechat");
        var authorization = UriComponentsBuilder.fromUriString(url)
            .queryParam(wechat ? "appid" : "client_id", config.id())
            .queryParam("redirect_uri", "{callback}")
            .queryParam("response_type", "code")
            .queryParam("state", state)
            .queryParam("scope", wechat ? "snsapi_login" : provider.equals("google") ? "{scope}" : "read:user");
        if (wechat) authorization.fragment("wechat_redirect");
        URI target = authorization.encode().buildAndExpand(Map.of("callback", config.callback(), "scope", "openid profile")).toUri();
        return ResponseEntity.status(HttpStatus.FOUND).location(target).cacheControl(CacheControl.noStore()).build();
    }

    @GetMapping("/{provider}/callback")
    public ResponseEntity<String> callback(@PathVariable String provider,
            @RequestParam(defaultValue = "") String state, @RequestParam(defaultValue = "") String code,
            HttpServletRequest request) throws Exception {
        HttpSession session = request.getSession(false);
        Provider config = configured(provider);
        if (session == null || config == null) return expired();
        synchronized (session) {
            if (!(session.getAttribute(PENDING) instanceof Attempt attempt)
                || !attempt.provider().equals(provider) || !attempt.state().equals(state)
                || !Instant.now().isBefore(attempt.expires())) return expired();
            session.removeAttribute(PENDING);
        }
        if (code.isBlank()) return finish(Map.of("error", "已取消授权。"));
        try {
            JsonNode profile = profile(provider, config, code);
            String subjectField = switch (provider) {
                case "github" -> "id";
                case "google" -> "sub";
                default -> "openid";
            };
            String nickname = provider.equals("wechat") ? profile.path("nickname").asText()
                : profile.path("name").asText("");
            if (nickname.isBlank() && provider.equals("github")) nickname = profile.path("login").asText("");
            return finish(Map.of("result", accounts.signIn(provider, required(profile, subjectField), nickname)));
        } catch (Exception failed) {
            return finish(Map.of("error", "第三方授权未能完成，请重试。"));
        }
    }

    private Provider configured(String provider) {
        String prefix = switch (provider) {
            case "github" -> "GITHUB";
            case "google" -> "GOOGLE";
            case "wechat" -> "WECHAT";
            default -> "";
        };
        if (prefix.isEmpty()) return null;
        String id = environment.getProperty(prefix + "_CLIENT_ID", "").strip();
        String secret = environment.getProperty(prefix + "_CLIENT_SECRET", "").strip();
        return id.isEmpty() || secret.isEmpty() ? null : new Provider(id, secret, callbacks + "/" + provider + "/callback");
    }

    private JsonNode profile(String provider, Provider config, String code) throws Exception {
        if (provider.equals("wechat")) {
            URI tokenUrl = UriComponentsBuilder.fromUriString("https://api.weixin.qq.com/sns/oauth2/access_token")
                .queryParam("appid", "{id}").queryParam("secret", "{secret}").queryParam("code", "{code}")
                .queryParam("grant_type", "authorization_code").encode()
                .buildAndExpand(config.id(), config.secret(), code).toUri();
            JsonNode token = json.readTree(http.get().uri(tokenUrl).retrieve().body(String.class));
            String openid = required(token, "openid");
            URI profileUrl = UriComponentsBuilder.fromUriString("https://api.weixin.qq.com/sns/userinfo")
                .queryParam("access_token", "{token}").queryParam("openid", "{openid}").queryParam("lang", "zh_CN")
                .encode().buildAndExpand(required(token, "access_token"), openid).toUri();
            JsonNode profile = json.readTree(http.get().uri(profileUrl).retrieve().body(String.class));
            if (!openid.equals(required(profile, "openid"))) throw new IllegalArgumentException("Identity mismatch");
            return profile;
        }
        boolean github = provider.equals("github");
        var form = new LinkedMultiValueMap<String, String>();
        form.add("client_id", config.id());
        form.add("client_secret", config.secret());
        form.add("code", code);
        form.add("grant_type", "authorization_code");
        form.add("redirect_uri", config.callback());
        JsonNode token = http.post().uri(github ? "https://github.com/login/oauth/access_token" : "https://oauth2.googleapis.com/token")
            .contentType(MediaType.APPLICATION_FORM_URLENCODED).accept(MediaType.APPLICATION_JSON)
            .body(form).retrieve().body(JsonNode.class);
        return http.get().uri(github ? "https://api.github.com/user" : "https://openidconnect.googleapis.com/v1/userinfo")
            .headers(headers -> headers.setBearerAuth(required(token, "access_token")))
            .accept(MediaType.APPLICATION_JSON).retrieve().body(JsonNode.class);
    }

    private static String required(JsonNode node, String field) {
        String value = node.path(field).asText("");
        if (value.isBlank()) throw new IllegalArgumentException("Missing provider field");
        return value;
    }

    private ResponseEntity<String> expired() throws Exception {
        return finish(Map.of("error", "授权已过期，请重新点击登录。"));
    }

    private ResponseEntity<String> finish(Map<String, ?> message) throws Exception {
        String payload = json.writeValueAsString(message).replace("<", "\\u003c");
        String origin = json.writeValueAsString(frontend).replace("<", "\\u003c");
        String nonce = UUID.randomUUID().toString();
        String html = "<!doctype html><meta charset=utf-8><title>Wander</title><p>授权流程已结束，请返回 Wander。</p>"
            + "<script nonce='" + nonce + "'>if(window.opener){window.opener.postMessage(" + payload + "," + origin
            + ");}</script>";
        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).cacheControl(CacheControl.noStore())
            .header("Content-Security-Policy", "default-src 'none'; script-src 'nonce-" + nonce + "'; frame-ancestors 'none'")
            .header("Referrer-Policy", "no-referrer").body(html);
    }
}
