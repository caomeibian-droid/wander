package com.wander.service;

import com.wander.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CommunityImagesTest {
    @Test
    void acceptsThreeRealJpegsAndRejectsAFourth() throws IOException {
        var jpeg = jpeg(1600, 1);
        var images = CommunityImages.read(List.of(jpeg, jpeg, jpeg));
        assertEquals(3, images.size());
        assertEquals(1600, images.get(0).width());
        assertStatus(HttpStatus.BAD_REQUEST, List.of(jpeg, jpeg, jpeg, jpeg));
    }

    @Test
    void validatesSizeTypeAndDecodedDimensions() throws IOException {
        assertStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE, List.of(jpeg(1601, 1)));
        assertStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE, List.of(part("video/mp4", new byte[1])));
        assertStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE, List.of(part("image/jpeg", new byte[1])));
        assertStatus(HttpStatus.PAYLOAD_TOO_LARGE, List.of(part("image/jpeg", new byte[CommunityImages.MAX_BYTES + 1])));
    }

    private static void assertStatus(HttpStatus status, List<MockMultipartFile> files) {
        assertEquals(status, assertThrows(ApiException.class, () -> CommunityImages.read(List.copyOf(files))).status());
    }

    private static MockMultipartFile jpeg(int width, int height) throws IOException {
        var buffer = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), "jpeg", buffer);
        return part("image/jpeg", buffer.toByteArray());
    }

    private static MockMultipartFile part(String type, byte[] bytes) {
        return new MockMultipartFile("files", "sample", type, bytes);
    }
}
