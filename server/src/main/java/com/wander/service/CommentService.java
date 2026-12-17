package com.wander.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.dto.CommentData.*;
import com.wander.dto.CommentData.Thread;
import com.wander.entity.User;
import com.wander.exception.ApiException;
import com.wander.mapper.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
public class CommentService {
  private final CommentMapper comments; private final TripAccessService access;
  private final TripService trips; private final UserMapper users; private final PlanMapper plans;
  private final ObjectMapper json; private final String agentKey;
  private static final Set<String> SECTIONS=Set.of("LEFT_PAGE","ITINERARY","CHECKLIST","BUDGET","GUIDES");
  public CommentService(CommentMapper comments,TripAccessService access,TripService trips,UserMapper users,
    PlanMapper plans,ObjectMapper json,@Value("${wander.agent-key:}") String agentKey){
    this.comments=comments;this.access=access;this.trips=trips;this.users=users;this.plans=plans;this.json=json;this.agentKey=agentKey;
  }
  public Thread list(Long user,Long trip){boolean owner=access.read(user,trip).getUserId().equals(user);
    return new Thread(owner,comments.list(trip),owner?comments.members(trip):List.of());}
  @Transactional public Comment create(Long user,Long trip,Position input){
    access.requireCollaborator(user,trip);
    if(!SECTIONS.contains(input.section()) || input.xRatio()==null || input.yRatio()==null
      || !Double.isFinite(input.xRatio()) || !Double.isFinite(input.yRatio())
      || input.xRatio()<0 || input.xRatio()>1 || input.yRatio()<0 || input.yRatio()>1)
      throw new ApiException(HttpStatus.BAD_REQUEST,"留言位置无效");
    User author=users.selectById(user);
    if(author==null)throw new ApiException(HttpStatus.UNAUTHORIZED,"请重新登录");
    String id=UUID.randomUUID().toString();
    comments.insert(new Comment(id,trip,user,"USER",author.getNickname(),null,input.content().trim(),"POSITION",
      input.section(),input.xRatio(),input.yRatio(),null,null,null,null));
    return comments.get(trip,id);
  }
  private Comment own(Long user,Long trip,String id){
    access.requireCollaborator(user,trip);Comment comment=comments.get(trip,id);
    if(comment==null)throw new ApiException(HttpStatus.NOT_FOUND,"留言不存在");
    if(!"USER".equals(comment.authorType()) || !Objects.equals(user,comment.authorId()))
      throw new ApiException(HttpStatus.FORBIDDEN,"只能修改自己的留言");
    return comment;
  }
  @Transactional public Comment edit(Long user,Long trip,String id,Edit input){own(user,trip,id);comments.edit(trip,id,input.content().trim());return comments.get(trip,id);}
  @Transactional public void delete(Long user,Long trip,String id){own(user,trip,id);comments.delete(trip,id);}
  @Transactional public List<Member> invite(Long user,Long trip,Invite input){
    if (access.requireOwner(user,trip).getMode() == com.wander.entity.Trip.Mode.AI)
      throw new ApiException(HttpStatus.BAD_REQUEST,"小机旅行不能邀请好友");
    User friend=users.selectOne(new LambdaQueryWrapper<User>().eq(User::getEmail,input.email().trim().toLowerCase(Locale.ROOT)));
    if(friend==null)throw new ApiException(HttpStatus.BAD_REQUEST,"请朋友先注册 Wander，再使用其注册邮箱邀请");
    if(friend.getId().equals(user))throw new ApiException(HttpStatus.BAD_REQUEST,"你已经是这趟旅行的创建者");
    comments.invite(trip,friend.getId(),user);return comments.members(trip);
  }
  @Transactional public void revoke(Long user,Long trip,Long friend){access.requireOwner(user,trip);comments.revoke(trip,friend);}
  @Transactional public Comment createAi(String key,Long trip,Ai input){
    if(agentKey.isBlank())throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"系统留言接口尚未配置");
    if(key==null || !MessageDigest.isEqual(agentKey.getBytes(StandardCharsets.UTF_8),key.getBytes(StandardCharsets.UTF_8)))
      throw new ApiException(HttpStatus.UNAUTHORIZED,"Invalid agent key");
    validateTarget(trip,input.targetType(),input.targetId());
    String id=UUID.randomUUID().toString();String name=input.authorName()==null||input.authorName().isBlank()?"小机":input.authorName().trim();
    comments.insert(new Comment(id,trip,null,"AI",name,null,input.content().trim(),"TARGET",null,null,null,input.targetType(),input.targetId(),null,null));
    return comments.get(trip,id);
  }
  @Transactional
  public String createConnectedAi(Long trip, String name, String avatar, String content, String day) {
    var plan=plans.lockedRead(trip);
    validatePlanTarget(plan==null?null:plan.content(),"DAY",day);
    String id=UUID.randomUUID().toString();
    comments.insertConnectedAi(id,trip,name,avatar,content,day);
    return id;
  }
  private void validateTarget(Long trip,String type,String id){
    // Existence is checked even for trip-level anchors.
    if(!trips.exists(trip))throw new ApiException(HttpStatus.NOT_FOUND,"Trip not found");
    validatePlanTarget(plans.read(trip),type,id);
  }
  private void validatePlanTarget(String raw,String type,String id){
    if(Set.of("COUNTDOWN","PROGRESS").contains(type)){
      if(id.equals(type.equals("COUNTDOWN")?"countdown":"preparation"))return;
    }
    if(raw!=null)try{
      JsonNode plan=json.readTree(raw);
      if(type.equals("DAY"))for(JsonNode day:plan.path("days"))if(id.equals(day.path("id").asText()))return;
      if(type.equals("ITEM"))for(JsonNode day:plan.path("days"))for(JsonNode item:day.path("items"))
        if(id.equals(day.path("id").asText()+":"+item.path("id").asText()))return;
      if(type.equals("CHECKLIST"))for(JsonNode item:plan.path("checklist"))if(id.equals(item.path("id").asText()))return;
      if(type.equals("BUDGET"))for(JsonNode item:plan.path("budget"))if(id.equals(item.path("category").asText()))return;
    }catch(java.io.IOException e){throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,"无法读取旅行计划");}
    throw new ApiException(HttpStatus.BAD_REQUEST,"关联内容不存在或尚未保存");
  }
}
