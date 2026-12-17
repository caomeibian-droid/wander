package com.wander.dto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthRequests {
    private AuthRequests(){}
    public record Register(@Email @NotBlank String email, @Size(min=8,max=72) String password, @NotBlank @Size(max=40) String nickname) {}
    public record Login(@Email @NotBlank String email, @NotBlank String password) {}
    public record AuthResult(String token, UserView user) {}
    public record UserView(Long id,String email,String nickname,String avatarUrl) {}
}
