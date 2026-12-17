package com.wander.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.wander.entity.Trip;
import org.apache.ibatis.annotations.Select;
import java.util.List;

public interface TripMapper extends BaseMapper<Trip> {
    @Select("""
        SELECT t.* FROM trips t
        WHERE t.user_id=#{user} OR (t.mode='FRIEND' AND EXISTS (
            SELECT 1 FROM trip_members m WHERE m.trip_id=t.id AND m.user_id=#{user}
        ))
        ORDER BY t.updated_at DESC, t.id DESC
        """)
    List<Trip> listVisible(Long user);

    @Select("SELECT * FROM trips WHERE id=#{id} FOR UPDATE")
    Trip lock(Long id);
}
