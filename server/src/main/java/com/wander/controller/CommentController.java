package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.CommentData.*;
import com.wander.dto.CommentData.Thread;
import com.wander.service.CommentService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequestMapping("/api/trips/{trip}/comments")
public class CommentController {
  private final CommentService service;
  public CommentController(CommentService service){this.service=service;}
  @GetMapping public ApiResponse<Thread> list(Authentication auth,@PathVariable Long trip){return ApiResponse.ok(service.list((Long)auth.getPrincipal(),trip));}
  @PostMapping public ApiResponse<Comment> create(Authentication auth,@PathVariable Long trip,@Valid @RequestBody Position body){return ApiResponse.ok(service.create((Long)auth.getPrincipal(),trip,body));}
  @PatchMapping("/{id}") public ApiResponse<Comment> edit(Authentication auth,@PathVariable Long trip,@PathVariable String id,@Valid @RequestBody Edit body){return ApiResponse.ok(service.edit((Long)auth.getPrincipal(),trip,id,body));}
  @DeleteMapping("/{id}") public ApiResponse<Void> delete(Authentication auth,@PathVariable Long trip,@PathVariable String id){service.delete((Long)auth.getPrincipal(),trip,id);return ApiResponse.ok(null);}
  @PostMapping("/members") public ApiResponse<List<Member>> invite(Authentication auth,@PathVariable Long trip,@Valid @RequestBody Invite body){return ApiResponse.ok(service.invite((Long)auth.getPrincipal(),trip,body));}
  @DeleteMapping("/members/{user}") public ApiResponse<Void> revoke(Authentication auth,@PathVariable Long trip,@PathVariable Long user){service.revoke((Long)auth.getPrincipal(),trip,user);return ApiResponse.ok(null);}
}
