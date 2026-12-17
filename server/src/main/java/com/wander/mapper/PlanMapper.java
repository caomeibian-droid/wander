package com.wander.mapper;

import org.apache.ibatis.annotations.*;

public interface PlanMapper {
    record Stored(String content, long version) {}

    @Select("SELECT content FROM trip_plans WHERE trip_id=#{id}") String read(Long id);
    @Select("SELECT content,version FROM trip_plans WHERE trip_id=#{id} FOR UPDATE") Stored lockedRead(Long id);
    @Insert("INSERT INTO trip_plans(trip_id,content) VALUES(#{id},#{content})")
    void initialize(@Param("id") Long id, @Param("content") String content);
    @Update("UPDATE trip_plans SET content=#{content} WHERE trip_id=#{id}")
    void normalize(@Param("id") Long id, @Param("content") String content);
    @Update("UPDATE trip_plans SET content=#{content},version=version+1 WHERE trip_id=#{id} AND version=#{version}")
    int save(@Param("id") Long id, @Param("content") String content, @Param("version") long version);
}
