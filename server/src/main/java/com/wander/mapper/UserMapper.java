package com.wander.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.wander.entity.User;
public interface UserMapper extends BaseMapper<User> {
    @org.apache.ibatis.annotations.Select("SELECT id,email,nickname,avatar_url FROM users WHERE id=#{id} FOR UPDATE")
    User lockProfile(Long id);
}
