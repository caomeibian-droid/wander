package com.wander.service;

import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

public final class CommunityImages {
    public static final int MAX_IMAGES = 3;
    public static final int MAX_BYTES = 512 * 1024;
    private static final int MAX_EDGE = 1600;

    private CommunityImages() {}

    public record Image(byte[] bytes, int width, int height) {}

    static List<Image> read(List<MultipartFile> files) {
        if (files.size() > MAX_IMAGES) throw new ApiException(HttpStatus.BAD_REQUEST, "每篇最多 3 张图片。");
        var images = new ArrayList<Image>();
        for (MultipartFile file : files) images.add(read(file));
        return images;
    }

    private static Image read(MultipartFile file) {
        if (!"image/jpeg".equalsIgnoreCase(file.getContentType())) throw invalid();
        if (file.getSize() > MAX_BYTES) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "压缩后单张图片最多 512 KiB。");
        try {
            byte[] bytes = file.getBytes();
            try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw invalid();
                ImageReader reader = readers.next();
                try {
                    if (!"JPEG".equalsIgnoreCase(reader.getFormatName())) throw invalid();
                    reader.setInput(input, true, true);
                    int width = reader.getWidth(0), height = reader.getHeight(0);
                    if (width < 1 || width > MAX_EDGE || height < 1 || height > MAX_EDGE || reader.read(0) == null) {
                        throw invalid();
                    }
                    return new Image(bytes, width, height);
                } finally { reader.dispose(); }
            }
        } catch (IOException | IllegalArgumentException unreadable) {
            throw invalid();
        }
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "仅支持有效的 JPEG 图片，最长边不超过 1600 像素。");
    }
}
