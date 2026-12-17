package com.wander.security;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey key;
    public JwtService(@Value("${wander.jwt-secret}") String secret){if(secret.length()<32)throw new IllegalArgumentException("JWT_SECRET must have at least 32 characters");key=Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));}
    public String issue(Long id){return Jwts.builder().subject(id.toString()).issuedAt(new Date()).expiration(Date.from(Instant.now().plusSeconds(604800))).signWith(key).compact();}
    public Long verify(String token){return Long.valueOf(Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getSubject());}
}
