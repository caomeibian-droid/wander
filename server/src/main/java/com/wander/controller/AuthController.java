package com.wander.controller;
import com.wander.common.ApiResponse;
import com.wander.dto.AuthRequests;
import com.wander.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth){this.auth=auth;}
    @PostMapping("/register") public ApiResponse<AuthRequests.AuthResult> register(@Valid @RequestBody AuthRequests.Register body){return ApiResponse.ok(auth.register(body));}
    @PostMapping("/login") public ApiResponse<AuthRequests.AuthResult> login(@Valid @RequestBody AuthRequests.Login body){return ApiResponse.ok(auth.login(body));}
}
