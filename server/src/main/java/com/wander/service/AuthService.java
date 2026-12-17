package com.wander.service;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.wander.dto.AuthRequests;
import com.wander.entity.User;
import com.wander.exception.ApiException;
import com.wander.mapper.UserMapper;
import com.wander.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserMapper users; private final PasswordEncoder passwords; private final JwtService jwt;
    public AuthService(UserMapper users,PasswordEncoder passwords,JwtService jwt){this.users=users;this.passwords=passwords;this.jwt=jwt;}
    @Transactional
    public AuthRequests.AuthResult register(AuthRequests.Register input){
        String email=input.email().trim().toLowerCase(java.util.Locale.ROOT);
        if(input.nickname().contains("@")) throw new ApiException(HttpStatus.BAD_REQUEST,"请填写昵称，不要使用邮箱。");
        if(find(email)!=null) throw new ApiException(HttpStatus.CONFLICT,"Email already registered");
        User user=new User();user.setEmail(email);user.setNickname(input.nickname().trim());user.setPasswordHash(passwords.encode(input.password()));users.insert(user);
        return result(user);
    }
    public AuthRequests.AuthResult login(AuthRequests.Login input){
        User user=find(input.email().trim().toLowerCase());
        if(user==null||!passwords.matches(input.password(),user.getPasswordHash())) throw new ApiException(HttpStatus.UNAUTHORIZED,"Invalid credentials");
        return result(user);
    }
    private User find(String email){return users.selectOne(new LambdaQueryWrapper<User>().eq(User::getEmail,email));}
    AuthRequests.AuthResult result(User u){return new AuthRequests.AuthResult(jwt.issue(u.getId()),new AuthRequests.UserView(u.getId(),u.getEmail(),u.getNickname(),u.getAvatarUrl()));}
}
