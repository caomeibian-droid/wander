package com.wander.controller;

import com.wander.common.ApiResponse;
import com.wander.dto.CommunityData.*;
import com.wander.service.CommunityService;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/community/posts")
public class CommunityController {
    private final CommunityService community;

    public CommunityController(CommunityService community) { this.community = community; }

    @GetMapping
    public ApiResponse<Page<PostSummary>> list(Authentication auth, @RequestParam(required = false) Category category,
            @RequestParam(required = false) String keyword, @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(community.posts(viewer(auth), category, keyword, page, pageSize));
    }

    @GetMapping("/{post}")
    public ApiResponse<PostDetail> detail(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.post(viewer(auth), post));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<PostDetail> create(Authentication auth, @RequestPart("post") PostInput input,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {
        return ApiResponse.ok(community.create(viewer(auth), input, files == null ? List.of() : files));
    }

    @PatchMapping(value = "/{post}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<PostDetail> update(Authentication auth, @PathVariable long post, @RequestPart("post") PostInput input,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {
        return ApiResponse.ok(community.update(viewer(auth), post, input, files == null ? List.of() : files));
    }

    @DeleteMapping("/{post}")
    public ApiResponse<Void> delete(Authentication auth, @PathVariable long post) {
        community.delete(viewer(auth), post);
        return ApiResponse.ok(null);
    }

    @GetMapping(value = "/{post}/media/{media}", produces = MediaType.IMAGE_JPEG_VALUE)
    public ResponseEntity<byte[]> image(@PathVariable long post, @PathVariable long media) {
        byte[] bytes = community.image(post, media);
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noCache()).body(bytes);
    }

    @PutMapping("/{post}/like")
    public ApiResponse<Like> like(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.like(viewer(auth), post, true));
    }

    @DeleteMapping("/{post}/like")
    public ApiResponse<Like> unlike(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.like(viewer(auth), post, false));
    }

    @PutMapping("/{post}/bookmark")
    public ApiResponse<Bookmark> bookmark(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.bookmark(viewer(auth), post, true));
    }

    @DeleteMapping("/{post}/bookmark")
    public ApiResponse<Bookmark> unbookmark(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.bookmark(viewer(auth), post, false));
    }

    @GetMapping("/{post}/comments")
    public ApiResponse<Page<Comment>> comments(Authentication auth, @PathVariable long post,
            @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(community.comments(viewer(auth), post, page, pageSize));
    }

    @PostMapping("/{post}/comments")
    public ApiResponse<PostedComment> comment(Authentication auth, @PathVariable long post, @RequestBody CommentInput input) {
        return ApiResponse.ok(community.comment(viewer(auth), post, input));
    }

    @DeleteMapping("/{post}/comments/{comment}")
    public ApiResponse<CommentCount> deleteComment(Authentication auth, @PathVariable long post, @PathVariable long comment) {
        return ApiResponse.ok(community.deleteComment(viewer(auth), post, comment));
    }

    @PutMapping("/{post}/comments/{comment}/like")
    public ApiResponse<Like> likeComment(Authentication auth, @PathVariable long post, @PathVariable long comment) {
        return ApiResponse.ok(community.commentLike(viewer(auth), post, comment, true));
    }

    @DeleteMapping("/{post}/comments/{comment}/like")
    public ApiResponse<Like> unlikeComment(Authentication auth, @PathVariable long post, @PathVariable long comment) {
        return ApiResponse.ok(community.commentLike(viewer(auth), post, comment, false));
    }

    @PutMapping("/{post}/vote")
    public ApiResponse<Poll> vote(Authentication auth, @PathVariable long post, @RequestBody VoteInput input) {
        return ApiResponse.ok(community.vote(viewer(auth), post, input));
    }

    @DeleteMapping("/{post}/vote")
    public ApiResponse<Poll> withdraw(Authentication auth, @PathVariable long post) {
        return ApiResponse.ok(community.vote(viewer(auth), post, null));
    }

    private static long viewer(Authentication auth) {
        return auth != null && auth.getPrincipal() instanceof Long id ? id : 0;
    }
}
