package com.wander.service;

import com.wander.dto.AuthRequests;
import com.wander.entity.User;
import com.wander.mapper.UserMapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;

@Service
public class SocialAccounts {
    private final JdbcTemplate database;
    private final TransactionTemplate transactions;
    private final UserMapper users;
    private final AuthService auth;

    public SocialAccounts(JdbcTemplate database, TransactionTemplate transactions, UserMapper users, AuthService auth) {
        this.database = database;
        this.transactions = transactions;
        this.users = users;
        this.auth = auth;
    }

    public AuthRequests.AuthResult signIn(String provider, String subject, String name) {
        byte[] key = subject.getBytes(StandardCharsets.UTF_8);
        if (key.length == 0 || key.length > 255) throw new IllegalArgumentException("Invalid provider identity");
        Long id;
        try {
            id = transactions.execute(status -> {
                Long existing = find(provider, key);
                if (existing != null) return existing;
                User user = new User();
                String nickname = name.strip();
                if (nickname.isBlank() || nickname.contains("@")) nickname = "旅行者";
                user.setNickname(nickname.codePoints().limit(40)
                    .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString());
                users.insert(user);
                database.update("INSERT INTO oauth_identities(provider, subject, user_id) VALUES (?, ?, ?)",
                    provider, key, user.getId());
                return user.getId();
            });
        } catch (DuplicateKeyException concurrentSignIn) {
            id = find(provider, key);
            if (id == null) throw concurrentSignIn;
        }
        return auth.result(users.selectById(id));
    }

    private Long find(String provider, byte[] subject) {
        return database.query("SELECT user_id FROM oauth_identities WHERE provider = ? AND subject = ?",
            (rows, index) -> rows.getLong("user_id"), provider, subject).stream().findFirst().orElse(null);
    }
}
