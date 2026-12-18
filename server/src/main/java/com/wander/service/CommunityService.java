package com.wander.service;

import com.wander.dto.CommunityData.*;
import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;

@Service
public class CommunityService {
    private static final String POSTS = """
        SELECT p.*, u.nickname, u.avatar_url, m.id AS cover_id, m.width_px, m.height_px,
          (SELECT COUNT(*) FROM community_post_likes l WHERE l.post_id=p.id) AS likes,
          (SELECT COUNT(*) FROM community_comments c WHERE c.post_id=p.id) AS comments,
          EXISTS(SELECT 1 FROM community_poll_options o WHERE o.post_id=p.id) AS has_poll,
          EXISTS(SELECT 1 FROM community_post_likes l WHERE l.post_id=p.id AND l.user_id=:viewer) AS liked,
          EXISTS(SELECT 1 FROM community_bookmarks b WHERE b.post_id=p.id AND b.user_id=:viewer) AS bookmarked
        FROM community_posts p JOIN users u ON u.id=p.author_id
        LEFT JOIN community_post_media m ON m.id=(
          SELECT cm.id FROM community_post_media cm WHERE cm.post_id=p.id ORDER BY cm.sort_order LIMIT 1)
        """;
    private static final String COMMENTS = """
        SELECT c.*, u.nickname, u.avatar_url,
          (SELECT COUNT(*) FROM community_comment_likes l WHERE l.comment_id=c.id) AS likes,
          EXISTS(SELECT 1 FROM community_comment_likes l WHERE l.comment_id=c.id AND l.user_id=:viewer) AS liked
        FROM community_comments c JOIN users u ON u.id=c.author_id
        """;

    private final JdbcClient db;

    public CommunityService(JdbcClient db) { this.db = db; }

    @Transactional(readOnly = true)
    public Page<PostSummary> posts(long viewer, Category category, String keyword, int page, int size) {
        return posts(viewer, category, keyword, page, size, false);
    }

    @Transactional(readOnly = true)
    public Page<PostSummary> posts(long viewer, Category category, String keyword, int page, int size, boolean mine) {
        long offset = offset(page, size);
        var params = new HashMap<String, Object>();
        String where = mine ? " WHERE p.author_id=:owner" : " WHERE 1=1";
        if (mine) params.put("owner", viewer);
        if (category != null) {
            where += " AND p.category=:category";
            params.put("category", category.name());
        }
        String search = text(keyword, 80, false);
        if (search != null) {
            where += " AND (p.title LIKE :search ESCAPE '!' OR p.destination LIKE :search ESCAPE '!' OR p.body LIKE :search ESCAPE '!')";
            params.put("search", "%" + search.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
        }
        long total = db.sql("SELECT COUNT(*) FROM community_posts p" + where).params(params).query(Long.class).single();
        params.put("viewer", viewer);
        params.put("size", size);
        params.put("offset", offset);
        var posts = db.sql(POSTS + where + " ORDER BY p.created_at DESC, p.id DESC LIMIT :size OFFSET :offset")
            .params(params).query((row, index) -> summary(row, viewer)).list();
        return new Page<>(posts, page, size, total);
    }

    @Transactional(readOnly = true)
    public Page<PostSummary> bookmarks(long viewer, int page, int size) {
        long offset = offset(page, size);
        long total = db.sql("SELECT COUNT(*) FROM community_bookmarks WHERE user_id=?").param(viewer)
            .query(Long.class).single();
        var items = db.sql(POSTS + """
            JOIN community_bookmarks saved ON saved.post_id=p.id AND saved.user_id=:viewer
            ORDER BY saved.created_at DESC,saved.post_id DESC LIMIT :size OFFSET :offset
            """).param("viewer", viewer).param("size", size).param("offset", offset)
            .query((row, index) -> summary(row, viewer)).list();
        return new Page<>(items, page, size, total);
    }

    @Transactional(readOnly = true)
    public PostDetail post(long viewer, long id) {
        var row = db.sql(POSTS + " WHERE p.id=:id").param("id", id).param("viewer", viewer)
            .query((rs, index) -> new PostDetail(summary(rs, viewer), rs.getString("body"), rs.getLong("version"), null, null))
            .optional().orElseThrow(CommunityService::missing);
        var media = db.sql("SELECT id,width_px,height_px FROM community_post_media WHERE post_id=? ORDER BY sort_order")
            .param(id).query((rs, i) -> media(id, rs.getLong("id"), rs.getInt("width_px"), rs.getInt("height_px"))).list();
        return new PostDetail(row.summary(), row.body(), row.version(), media,
            row.summary().hasPoll() ? poll(viewer, id) : null);
    }

    public List<com.wander.dto.TripSavedPostData.Item> savedPostSummaries(long viewer, long trip) {
        return db.sql(POSTS.replace("SELECT p.*", "SELECT s.created_at AS added_at,p.*")
                + " JOIN trip_saved_posts s ON s.post_id=p.id WHERE s.trip_id=:trip ORDER BY s.created_at DESC,s.post_id DESC")
            .param("viewer", viewer).param("trip", trip)
            .query((row, i) -> new com.wander.dto.TripSavedPostData.Item(row.getTimestamp("added_at").toInstant(), summary(row, viewer))).list();
    }

    public byte[] image(long postId, long mediaId) {
        return db.sql("SELECT content FROM community_post_media WHERE post_id=? AND id=?").params(postId, mediaId)
            .query((row, index) -> row.getBytes(1)).optional().orElseThrow(CommunityService::missing);
    }

    @Transactional
    public PostDetail create(long user, PostInput input, List<MultipartFile> files) {
        PreparedPost data = prepare(input, files);
        var key = new GeneratedKeyHolder();
        db.sql("INSERT INTO community_posts(author_id,title,body,category,destination,poll_title) VALUES (?,?,?,?,?,?)")
            .params(user, data.title(), data.body(), data.category(), data.destination(), data.pollTitle()).update(key, "id");
        long id = Objects.requireNonNull(key.getKey()).longValue();
        saveMedia(id, data.media(), data.images());
        saveOptions(id, data.options());
        return post(user, id);
    }

    @Transactional
    public PostDetail update(long user, long id, PostInput input, List<MultipartFile> files) {
        PreparedPost data = prepare(input, files);
        var state = owned(user, id);
        if (input.version() == null || input.version() != state.version()) throw conflict("帖子已有新版本，请重新打开后再编辑。");
        saveOptions(id, data.options());
        saveMedia(id, data.media(), data.images());
        db.sql("""
            UPDATE community_posts SET title=?,body=?,category=?,destination=?,poll_title=?,version=version+1
            WHERE id=?
            """).params(data.title(), data.body(), data.category(), data.destination(), data.pollTitle(), id).update();
        return post(user, id);
    }

    @Transactional
    public void delete(long user, long id) {
        owned(user, id);
        db.sql("DELETE FROM community_posts WHERE id=?").param(id).update();
    }

    @Transactional
    public Like like(long user, long id, boolean active) {
        lock(id);
        relation(Relation.POST_LIKE, user, id, active);
        return new Like(count(Relation.POST_LIKE, id), active);
    }

    @Transactional
    public Bookmark bookmark(long user, long id, boolean active) {
        lock(id);
        relation(Relation.BOOKMARK, user, id, active);
        return new Bookmark(active);
    }

    @Transactional(readOnly = true)
    public Page<Comment> comments(long viewer, long id, int page, int size) {
        long offset = offset(page, size);
        exists(id);
        long total = commentCount(id);
        var items = db.sql(COMMENTS + " WHERE c.post_id=:post ORDER BY c.created_at,c.id LIMIT :size OFFSET :offset")
            .param("post", id).param("viewer", viewer).param("size", size).param("offset", offset)
            .query((rs, index) -> comment(rs, viewer)).list();
        return new Page<>(items, page, size, total);
    }

    @Transactional
    public PostedComment comment(long user, long id, CommentInput input) {
        String body = text(input.body(), 500, true);
        lock(id);
        var key = new GeneratedKeyHolder();
        db.sql("INSERT INTO community_comments(post_id,author_id,body) VALUES (?,?,?)").params(id, user, body).update(key, "id");
        long commentId = Objects.requireNonNull(key.getKey()).longValue();
        Comment comment = db.sql(COMMENTS + " WHERE c.id=:id").param("id", commentId).param("viewer", user)
            .query((rs, index) -> comment(rs, user)).single();
        return new PostedComment(comment, commentCount(id));
    }

    @Transactional
    public CommentCount deleteComment(long user, long post, long comment) {
        lock(post);
        if (commentOwner(post, comment) != user) throw forbidden();
        db.sql("DELETE FROM community_comments WHERE id=?").param(comment).update();
        return new CommentCount(commentCount(post));
    }

    @Transactional
    public Like commentLike(long user, long post, long comment, boolean active) {
        lock(post);
        commentOwner(post, comment);
        relation(Relation.COMMENT_LIKE, user, comment, active);
        return new Like(count(Relation.COMMENT_LIKE, comment), active);
    }

    @Transactional
    public Poll vote(long user, long id, VoteInput input) {
        lock(id);
        if (input == null) {
            if (poll(user, id) == null) throw missing();
            db.sql("DELETE FROM community_votes WHERE post_id=? AND user_id=?").params(id, user).update();
        } else {
            long choice = identifier(input.optionId());
            boolean exists = db.sql("SELECT id FROM community_poll_options WHERE post_id=? AND id=?")
                .params(id, choice).query(Long.class).optional().isPresent();
            if (!exists) throw invalid("投票选项无效。");
            db.sql("""
                INSERT INTO community_votes(post_id,user_id,option_id) VALUES (?,?,?)
                ON DUPLICATE KEY UPDATE option_id=?
                """).params(id, user, choice, choice).update();
        }
        return poll(user, id);
    }

    private Poll poll(long viewer, long post) {
        var options = db.sql("""
            SELECT o.id,o.label,(SELECT COUNT(*) FROM community_votes v WHERE v.post_id=o.post_id AND v.option_id=o.id) AS votes
            FROM community_poll_options o WHERE o.post_id=? ORDER BY o.sort_order
            """).param(post).query((rs, i) -> new Option(rs.getString("id"), rs.getString("label"), rs.getLong("votes"))).list();
        if (options.isEmpty()) return null;
        String title = db.sql("SELECT poll_title FROM community_posts WHERE id=?").param(post)
            .query((rs, i) -> Optional.ofNullable(rs.getString(1))).single().orElse(null);
        String choice = db.sql("SELECT option_id FROM community_votes WHERE post_id=? AND user_id=?")
            .params(post, viewer).query(String.class).optional().orElse(null);
        return new Poll(title, options, options.stream().mapToLong(Option::voteCount).sum(), choice);
    }

    private record State(long author, long version) {}
    private record PreparedPost(String title, String body, String category, String destination, String pollTitle,
                                List<OptionInput> options, List<MediaInput> media, List<CommunityImages.Image> images) {}
    private record StoredOption(String id, String label) {}

    public void validateDraft(PostInput input) { prepare(input,List.of()); }

    private PreparedPost prepare(PostInput input, List<MultipartFile> files) {
        if (input.category() == null) throw invalid("请选择分类。");
        String title = text(input.title(), 100, true);
        String body = text(input.body(), 2000, true);
        String destination = text(input.destination(), 80, false);
        String pollTitle = null;
        List<OptionInput> options = List.of();
        if (input.poll() != null) {
            var poll = input.poll();
            pollTitle = text(poll.title(), 100, false);
            if (poll.options() == null || poll.options().size() < 2 || poll.options().size() > 4) {
                throw invalid("投票需要 2 到 4 个选项。");
            }
            var labels = new HashSet<String>();
            var normalized = new ArrayList<OptionInput>();
            for (OptionInput option : poll.options()) {
                if (option == null) throw invalid("投票选项无效。");
                String label = text(option.label(), 100, true);
                if (!labels.add(label)) throw invalid("投票选项不能重复。");
                normalized.add(new OptionInput(option.id(), label));
            }
            options = normalized;
        }
        var media = input.media() == null ? List.<MediaInput>of() : input.media();
        if (media.size() > CommunityImages.MAX_IMAGES) throw invalid("每篇最多 3 张图片。");
        return new PreparedPost(title, body, input.category().name(), destination, pollTitle, options, media, CommunityImages.read(files));
    }

    private void saveOptions(long post, List<OptionInput> next) {
        var existing = db.sql("SELECT id,label FROM community_poll_options WHERE post_id=? ORDER BY sort_order")
            .param(post).query((row, i) -> new StoredOption(row.getString(1), row.getString(2))).list();
        var desired = next.stream().map(option -> new StoredOption(option.id(), option.label())).toList();
        if (existing.equals(desired)) return;
        long votes = db.sql("SELECT COUNT(*) FROM community_votes WHERE post_id=?").param(post).query(Long.class).single();
        if (votes != 0) throw conflict("已有有效选票，不能修改、重排或删除投票选项。");
        var known = new HashSet<String>();
        for (StoredOption option : existing) known.add(option.id());
        for (OptionInput option : next) {
            if (option.id() != null && !known.remove(option.id())) throw invalid("投票选项标识无效。");
        }
        // There are no votes. Reinserting retained IDs preserves their public identity and allows reordering.
        db.sql("DELETE FROM community_poll_options WHERE post_id=?").param(post).update();
        for (int i = 0; i < next.size(); i++) {
            var option = next.get(i);
            Long id = option.id() == null ? null : identifier(option.id());
            db.sql("INSERT INTO community_poll_options(id,post_id,label,sort_order) VALUES (?,?,?,?)")
                .params(id, post, option.label(), i).update();
        }
    }

    private void saveMedia(long post, List<MediaInput> next, List<CommunityImages.Image> images) {
        var existing = db.sql("SELECT id FROM community_post_media WHERE post_id=?").param(post).query(Long.class).list();
        var remove = new HashSet<>(existing);
        var uploads = new HashSet<Integer>();
        for (MediaInput item : next) {
            if (item == null || (item.existingId() == null) == (item.uploadIndex() == null)) throw invalid("媒体引用无效。");
            if (item.existingId() != null) {
                if (!remove.remove(identifier(item.existingId()))) throw invalid("图片不属于此帖或被重复引用。");
            } else if (item.uploadIndex() < 0 || item.uploadIndex() >= images.size() || !uploads.add(item.uploadIndex())) {
                throw invalid("上传图片引用无效。");
            }
        }
        if (uploads.size() != images.size()) throw invalid("上传图片未被完整引用。");
        for (long id : remove) db.sql("DELETE FROM community_post_media WHERE id=?").param(id).update();
        db.sql("UPDATE community_post_media SET sort_order=sort_order+10 WHERE post_id=?").param(post).update();
        for (int i = 0; i < next.size(); i++) {
            var item = next.get(i);
            if (item.existingId() != null) {
                db.sql("UPDATE community_post_media SET sort_order=? WHERE post_id=? AND id=?")
                    .params(i, post, identifier(item.existingId())).update();
            } else {
                var image = images.get(item.uploadIndex());
                db.sql("""
                    INSERT INTO community_post_media(post_id,sort_order,mime_type,byte_size,width_px,height_px,content)
                    VALUES (?,?,'image/jpeg',?,?,?,?)
                    """).params(post, i, image.bytes().length, image.width(), image.height(), image.bytes()).update();
            }
        }
    }

    private enum Relation {
        POST_LIKE("community_post_likes", "post_id"), BOOKMARK("community_bookmarks", "post_id"),
        COMMENT_LIKE("community_comment_likes", "comment_id");

        final String table, resource;
        Relation(String table, String resource) { this.table = table; this.resource = resource; }
    }

    private void relation(Relation relation, long user, long id, boolean active) {
        String sql = active
            ? "INSERT INTO " + relation.table + "(user_id," + relation.resource + ") VALUES (?,?) ON DUPLICATE KEY UPDATE user_id=user_id"
            : "DELETE FROM " + relation.table + " WHERE user_id=? AND " + relation.resource + "=?";
        db.sql(sql).params(user, id).update();
    }

    private long count(Relation relation, long id) {
        return db.sql("SELECT COUNT(*) FROM " + relation.table + " WHERE " + relation.resource + "=?")
            .param(id).query(Long.class).single();
    }

    private long commentCount(long post) {
        return db.sql("SELECT COUNT(*) FROM community_comments WHERE post_id=?").param(post).query(Long.class).single();
    }

    private long commentOwner(long post, long comment) {
        return db.sql("SELECT author_id FROM community_comments WHERE post_id=? AND id=?")
            .params(post, comment).query(Long.class).optional().orElseThrow(CommunityService::missing);
    }

    private State lock(long post) {
        return db.sql("SELECT author_id,version FROM community_posts WHERE id=? FOR UPDATE").param(post)
            .query((row, i) -> new State(row.getLong(1), row.getLong(2))).optional().orElseThrow(CommunityService::missing);
    }

    private State owned(long user, long post) {
        State state = lock(post);
        if (state.author() != user) throw forbidden();
        return state;
    }

    private void exists(long post) {
        db.sql("SELECT id FROM community_posts WHERE id=?").param(post).query(Long.class).optional().orElseThrow(CommunityService::missing);
    }

    private static PostSummary summary(ResultSet row, long viewer) throws SQLException {
        long id = row.getLong("id"), cover = row.getLong("cover_id");
        return new PostSummary(Long.toString(id), row.getString("title"), Category.valueOf(row.getString("category")),
            row.getString("destination"), author(row), cover == 0 ? null : media(id, cover, row.getInt("width_px"), row.getInt("height_px")),
            row.getLong("likes"), row.getLong("comments"), row.getBoolean("has_poll"), row.getBoolean("liked"), row.getBoolean("bookmarked"),
            row.getLong("author_id") == viewer, row.getTimestamp("created_at").toInstant(), row.getTimestamp("updated_at").toInstant());
    }

    private static Author author(ResultSet row) throws SQLException {
        String nickname = row.getString("nickname");
        return new Author(row.getString("author_id"), nickname == null || nickname.isBlank() || nickname.contains("@") ? "旅行者" : nickname,
            row.getString("avatar_url"));
    }

    private static Comment comment(ResultSet row, long viewer) throws SQLException {
        return new Comment(row.getString("id"), author(row), row.getString("body"), row.getTimestamp("created_at").toInstant(),
            row.getLong("likes"), row.getBoolean("liked"), row.getLong("author_id") == viewer);
    }

    private static Media media(long post, long id, int width, int height) {
        return new Media(Long.toString(id), "/community/posts/" + post + "/media/" + id, width, height);
    }

    private static long offset(int page, int size) {
        if (page < 1 || size < 1 || size > 50) throw invalid("分页参数无效。");
        return (long) (page - 1) * size;
    }

    private static String text(String value, int max, boolean required) {
        if (value != null) value = value.strip();
        if (value == null || value.isEmpty()) {
            if (required) throw invalid("请填写必填内容。");
            return null;
        }
        if (value.codePointCount(0, value.length()) > max) throw invalid("文字超过 " + max + " 字符。");
        return value;
    }

    private static long identifier(String value) {
        try {
            long id = Long.parseLong(value);
            if (id > 0) return id;
        } catch (NumberFormatException ignored) {}
        throw invalid("资源标识无效。");
    }

    private static ApiException missing() { return new ApiException(HttpStatus.NOT_FOUND, "这条社区内容不存在。"); }
    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "只能管理自己的内容。"); }
    private static ApiException invalid(String message) { return new ApiException(HttpStatus.BAD_REQUEST, message); }
    private static ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT, message); }
}
