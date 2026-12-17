package com.wander.mapper;

import org.apache.ibatis.annotations.*;

public interface MemoryContentMapper {
    record Content(String collageJson, String keepsakesJson, long version, long keepsakesVersion) {}

    @Select("SELECT collage_json, keepsakes_json, version, keepsakes_version FROM memory_contents WHERE memory_id=#{id}")
    Content get(String id);

    @Select("SELECT id FROM travel_memories WHERE id=#{id} AND user_id=#{user} FOR UPDATE")
    String lockOwnedMemory(@Param("user") Long user, @Param("id") String id);

    @Insert("INSERT INTO memory_contents(memory_id, collage_json, version) VALUES (#{id}, #{json}, 1) "
        + "ON DUPLICATE KEY UPDATE collage_json=#{json}, version=version+1")
    void saveCollage(@Param("id") String id, @Param("json") String json);

    @Insert("INSERT INTO memory_contents(memory_id, keepsakes_json, keepsakes_version) VALUES (#{id}, #{json}, 1) "
        + "ON DUPLICATE KEY UPDATE keepsakes_json=#{json}, keepsakes_version=keepsakes_version+1")
    void saveKeepsakes(@Param("id") String id, @Param("json") String json);
}
