package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.AuthRequests.UserView;
import com.wander.service.ProfileService;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.UUID;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final ProfileService profiles;

    public ProfileController(ProfileService profiles) { this.profiles = profiles; }

    @GetMapping public ResponseEntity<ApiResponse<UserView>> get(Authentication auth) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(profiles.get((Long) auth.getPrincipal())));
    }

    @PatchMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<UserView>> update(Authentication auth, @RequestParam String nickname,
            @RequestPart(required = false) MultipartFile avatar) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.ok(profiles.update((Long) auth.getPrincipal(), nickname, avatar)));
    }

    @GetMapping(value = "/avatars/{id}", produces = MediaType.IMAGE_JPEG_VALUE)
    public ResponseEntity<byte[]> avatar(@PathVariable UUID id) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noCache()).body(profiles.avatar(id));
    }
}
