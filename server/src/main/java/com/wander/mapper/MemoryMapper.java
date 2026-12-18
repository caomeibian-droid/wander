package com.wander.mapper;

import com.wander.dto.MemoryData.Entry;
import org.apache.ibatis.annotations.*;
import java.util.List;

public interface MemoryMapper {
 String COLUMNS="id,user_id,title,destination,country,start_date,end_date,cover_image_url,photo_count,reflection,story,is_favorite AS favorite,favorite_image_url,favorite_caption,created_at,updated_at";
 @Select("SELECT "+COLUMNS+" FROM travel_memories WHERE user_id=#{user} ORDER BY start_date DESC,created_at DESC,id")
 List<Entry> list(Long user);
 @Select("SELECT "+COLUMNS+" FROM travel_memories WHERE user_id=#{user} AND id=#{id}")
 Entry get(@Param("user") Long user,@Param("id") String id);
 @Select("SELECT id FROM travel_memories WHERE user_id=#{user} AND trip_id=#{tripId}")
 String findTripMemory(@Param("user") Long user,@Param("tripId") Long tripId);
 @Select("SELECT id FROM users WHERE id=#{user} FOR UPDATE") Long lockOwner(Long user);
 @Update("UPDATE travel_memories SET is_favorite=FALSE WHERE user_id=#{user} AND id<>#{id} AND is_favorite=TRUE")
 void clearOtherFavorites(@Param("user") Long user,@Param("id") String id);
 @Insert("INSERT INTO travel_memories(id,user_id,title,destination,country,start_date,end_date,cover_image_url,photo_count,reflection,story,is_favorite,favorite_image_url,favorite_caption) VALUES(#{id},#{userId},#{title},#{destination},#{country},#{startDate},#{endDate},#{coverImageUrl},#{photoCount},#{reflection},#{story},#{favorite},#{favoriteImageUrl},#{favoriteCaption})")
 void insert(Entry entry);
 @Update("UPDATE travel_memories SET trip_id=#{tripId} WHERE id=#{id} AND user_id=#{user}")
 void recordTripSource(@Param("user") Long user,@Param("id") String id,@Param("tripId") Long tripId);
 @Update("UPDATE travel_memories SET title=#{title},destination=#{destination},country=#{country},start_date=#{startDate},end_date=#{endDate},cover_image_url=#{coverImageUrl},photo_count=#{photoCount},reflection=#{reflection},story=#{story},is_favorite=#{favorite},favorite_image_url=#{favoriteImageUrl},favorite_caption=#{favoriteCaption},updated_at=CURRENT_TIMESTAMP(6) WHERE id=#{id} AND user_id=#{userId}")
 void update(Entry entry);
 @Update("UPDATE travel_memories SET is_favorite=#{favorite},updated_at=CURRENT_TIMESTAMP(6) WHERE user_id=#{user} AND id=#{id}")
 void favorite(@Param("user") Long user,@Param("id") String id,@Param("favorite") boolean favorite);
 @Delete("DELETE FROM travel_memories WHERE user_id=#{user} AND id=#{id}")
 void delete(@Param("user") Long user,@Param("id") String id);
}
