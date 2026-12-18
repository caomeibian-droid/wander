package com.wander.service;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.wander.dto.AuthRequests.UserView;
import com.wander.entity.User;
import com.wander.exception.ApiException;
import com.wander.mapper.UserMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import org.springframework.jdbc.core.simple.JdbcClient;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

@Service
public class ProfileService {
    private static final String PREFIX = "/profile/avatars/";
    private static final int MAX_BYTES = 256 * 1024;
    private static final int MAX_EDGE = 256;
    private final UserMapper users;
    private final Path root;
    private final JdbcClient db;

    public ProfileService(UserMapper users, JdbcClient db, @Value("${wander.avatar-directory:data/avatars}") String directory) {
        this.users = users;
        this.db = db;
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }

    public UserView get(Long id) { return view(required(users.selectById(id))); }

    @Transactional
    public UserView update(Long id, String nickname, MultipartFile avatar) {
        String name = nickname.strip();
        if (name.isBlank() || name.contains("@") || name.codePointCount(0, name.length()) > 40) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "请填写 1–40 字的昵称，勿使用邮箱。");
        }
        User current = required(users.lockProfile(id));
        String avatarUrl = avatar == null ? current.getAvatarUrl() : saveAvatar(id, avatar);
        users.update(null, new LambdaUpdateWrapper<User>().eq(User::getId, id)
            .set(User::getNickname, name).set(avatar != null, User::getAvatarUrl, avatarUrl));
        return new UserView(id, current.getEmail(), name, avatarUrl);
    }

    public byte[] avatar(UUID id) {
        var stored = db.sql("SELECT jpeg FROM profile_avatars WHERE id=?").param(id.toString()).query(byte[].class).optional();
        if (stored.isPresent()) return stored.get();
        try { return Files.readAllBytes(path(id)); }
        catch (java.nio.file.NoSuchFileException missing) {
            throw new ApiException(HttpStatus.NOT_FOUND, "找不到头像。");
        } catch (IOException failed) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "无法读取头像，请稍后重试。");
        }
    }

    private String saveAvatar(Long userId, MultipartFile input) {
        var image = decode(input);
        var output = new ByteArrayOutputStream();
        try {
            if (!ImageIO.write(image, "jpeg", output)) throw new IOException("JPEG encoder unavailable");
        } catch (IOException failed) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "无法保存头像，请稍后重试。");
        }
        String key = UUID.randomUUID().toString();
        db.sql("DELETE FROM profile_avatars WHERE user_id=?").param(userId).update();
        db.sql("INSERT INTO profile_avatars(id,user_id,jpeg) VALUES (?,?,?)")
            .param(key).param(userId).param(output.toByteArray()).update();
        return PREFIX + key;
    }

    private static java.awt.image.BufferedImage decode(MultipartFile input) {
        if (!"image/jpeg".equalsIgnoreCase(input.getContentType())) throw invalidImage();
        if (input.getSize() > MAX_BYTES) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "头像超过 256 KiB。");
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(input.getBytes()))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw invalidImage();
            var reader = readers.next();
            try {
                if (!"JPEG".equalsIgnoreCase(reader.getFormatName())) throw invalidImage();
                reader.setInput(stream, true, true);
                if (reader.getWidth(0) > MAX_EDGE || reader.getHeight(0) > MAX_EDGE) throw invalidImage();
                var image = reader.read(0);
                if (image == null) throw invalidImage();
                return image;
            } finally { reader.dispose(); }
        } catch (IOException | IllegalArgumentException e) {
            throw invalidImage();
        }
    }

    private Path path(UUID id) { return root.resolve(id + ".jpg"); }

    private static User required(User user) {
        if (user == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "请重新登录。");
        return user;
    }

    private static UserView view(User user) {
        return new UserView(user.getId(), user.getEmail(), user.getNickname(), user.getAvatarUrl());
    }

    private static ApiException invalidImage() {
        return new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "请选择有效的 JPEG 头像，最长边不超过 256 像素。");
    }
}
