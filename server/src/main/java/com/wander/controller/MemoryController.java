package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.MemoryData.*;
import com.wander.service.MemoryService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequestMapping("/api/memories")
public class MemoryController {
 private final MemoryService memories;
 public MemoryController(MemoryService memories){this.memories=memories;}
 @GetMapping public ApiResponse<List<Entry>> list(Authentication auth){return ApiResponse.ok(memories.list((Long)auth.getPrincipal()));}
 @GetMapping("/{id}") public ApiResponse<Entry> get(Authentication auth,@PathVariable String id){return ApiResponse.ok(memories.get((Long)auth.getPrincipal(),id));}
 @PostMapping public ApiResponse<Entry> create(Authentication auth,@Valid @RequestBody Input input){return ApiResponse.ok(memories.create((Long)auth.getPrincipal(),input));}
 @PatchMapping("/{id}") public ApiResponse<Entry> update(Authentication auth,@PathVariable String id,@Valid @RequestBody Input input){return ApiResponse.ok(memories.update((Long)auth.getPrincipal(),id,input));}
 @PatchMapping("/{id}/favorite") public ApiResponse<Entry> favorite(Authentication auth,@PathVariable String id,@Valid @RequestBody Favorite input){return ApiResponse.ok(memories.favorite((Long)auth.getPrincipal(),id,input.favorite()));}
 @DeleteMapping("/{id}") public ApiResponse<Void> delete(Authentication auth,@PathVariable String id){memories.delete((Long)auth.getPrincipal(),id);return ApiResponse.ok(null);}
}
