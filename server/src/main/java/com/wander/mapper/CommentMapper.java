package com.wander.mapper;

import com.wander.dto.CommentData.*;
import org.apache.ibatis.annotations.*;
import java.util.List;

public interface CommentMapper {
  String COLUMNS="c.id,c.trip_id,c.author_id,c.author_type,COALESCE(u.nickname,mcp.display_name,c.author_name) AS author_name,u.avatar_url AS avatar_url,c.content,c.anchor_type,c.section,c.x_ratio,c.y_ratio,c.target_type,c.target_id,c.created_at,c.updated_at";
  String JOINS=" FROM trip_comments c JOIN trips t ON t.id=c.trip_id LEFT JOIN users u ON u.id=c.author_id LEFT JOIN mcp_account_connections mcp ON mcp.user_id=t.user_id AND t.mode='AI' AND c.author_type='AI'";
  @Select("SELECT "+COLUMNS+JOINS+" WHERE c.trip_id=#{trip} ORDER BY c.created_at DESC,c.id")
  List<Comment> list(Long trip);
  @Select("SELECT "+COLUMNS+JOINS+" WHERE c.trip_id=#{trip} AND c.id=#{id}")
  Comment get(@Param("trip") Long trip,@Param("id") String id);
  @Insert("INSERT INTO trip_comments(id,trip_id,author_id,author_type,author_name,content,anchor_type,section,x_ratio,y_ratio,target_type,target_id) VALUES(#{id},#{tripId},#{authorId},#{authorType},#{authorName},#{content},#{anchorType},#{section},#{xRatio},#{yRatio},#{targetType},#{targetId})")
  void insert(Comment comment);
  @Insert("INSERT INTO trip_comments(id,trip_id,author_type,author_name,ai_avatar_url,content,anchor_type,target_type,target_id) VALUES(#{id},#{trip},'AI',#{name},#{avatar},#{content},'TARGET','DAY',#{day})")
  void insertConnectedAi(@Param("id") String id,@Param("trip") Long trip,@Param("name") String name,
    @Param("avatar") String avatar,@Param("content") String content,@Param("day") String day);
  @Update("UPDATE trip_comments SET content=#{content},updated_at=CURRENT_TIMESTAMP(6) WHERE trip_id=#{trip} AND id=#{id}")
  void edit(@Param("trip") Long trip,@Param("id") String id,@Param("content") String content);
  @Delete("DELETE FROM trip_comments WHERE trip_id=#{trip} AND id=#{id}")
  void delete(@Param("trip") Long trip,@Param("id") String id);
  @Select("SELECT COUNT(*) FROM trip_members WHERE trip_id=#{trip} AND user_id=#{user}")
  int member(@Param("trip") Long trip,@Param("user") Long user);
  @Select("SELECT u.id AS user_id,u.nickname,u.email FROM trip_members m JOIN users u ON u.id=m.user_id WHERE m.trip_id=#{trip} ORDER BY m.created_at")
  List<Member> members(Long trip);
  @Insert("INSERT IGNORE INTO trip_members(trip_id,user_id,invited_by) VALUES(#{trip},#{user},#{owner})")
  void invite(@Param("trip") Long trip,@Param("user") Long user,@Param("owner") Long owner);
  @Delete("DELETE FROM trip_members WHERE trip_id=#{trip} AND user_id=#{user}")
  void revoke(@Param("trip") Long trip,@Param("user") Long user);
}
