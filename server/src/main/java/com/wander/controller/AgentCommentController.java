package com.wander.controller;
import com.wander.common.ApiResponse;
import com.wander.dto.CommentData.*;
import com.wander.service.CommentService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/internal/trips/{trip}/comments")
public class AgentCommentController {
  private final CommentService service;
  public AgentCommentController(CommentService service){this.service=service;}
  @PostMapping public ApiResponse<Comment> create(@RequestHeader(value="X-Wander-Agent-Key",required=false) String key,
    @PathVariable Long trip,@Valid @RequestBody Ai body){return ApiResponse.ok(service.createAi(key,trip,body));}
}
