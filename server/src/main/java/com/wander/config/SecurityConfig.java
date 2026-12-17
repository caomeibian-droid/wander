package com.wander.config;
import com.wander.security.JwtFilter;
import com.wander.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import java.util.List;

@Configuration
public class SecurityConfig {
    @Bean PasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder();}
    @Bean SecurityFilterChain security(HttpSecurity http,JwtService jwt,@Value("${wander.cors-origin}") String origin,
        @Value("${wander.mcp.public-origin}") String mcpOrigin)throws Exception{
        return http.csrf(c->c.disable()).sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
          .cors(c->c.configurationSource(request->{
              CorsConfiguration cfg=new CorsConfiguration();
              if ("/mcp".equals(request.getServletPath())) {
                  cfg.setAllowedOrigins(List.of("https://chatgpt.com", mcpOrigin));
                  cfg.setAllowedMethods(List.of("GET","POST","OPTIONS"));
                  cfg.setAllowedHeaders(List.of("Authorization","Content-Type","MCP-Protocol-Version"));
                  cfg.setExposedHeaders(List.of("WWW-Authenticate"));
              } else {
                  cfg.setAllowedOrigins(List.of(origin));
                  cfg.setAllowedMethods(List.of("GET","POST","PATCH","PUT","DELETE","OPTIONS"));
                  cfg.setAllowedHeaders(List.of("Authorization","Content-Type","If-Match"));
                  cfg.setExposedHeaders(List.of("ETag"));
              }
              return cfg;
          }))
          .authorizeHttpRequests(a->a.requestMatchers("/mcp","/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-authorization-server","/oauth/mcp/authorize","/oauth/mcp/token").permitAll().requestMatchers(HttpMethod.POST,"/api/auth/register","/api/auth/login").permitAll().requestMatchers(HttpMethod.GET,"/api/auth/oauth/*/start","/api/auth/oauth/*/callback").permitAll().requestMatchers(HttpMethod.POST,"/api/internal/trips/*/comments").permitAll().requestMatchers(HttpMethod.GET, "/api/community/posts", "/api/community/posts/*",
              "/api/community/posts/*/comments", "/api/community/posts/*/media/*", "/api/profile/avatars/*").permitAll()
          .anyRequest().authenticated())
          .exceptionHandling(e->e.authenticationEntryPoint((req,res,ex)->{res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);res.setContentType("application/json");res.getWriter().write("{\"success\":false,\"data\":null,\"error\":\"Unauthorized\"}");}))
          .addFilterBefore(new JwtFilter(jwt),UsernamePasswordAuthenticationFilter.class).build();
    }
}
