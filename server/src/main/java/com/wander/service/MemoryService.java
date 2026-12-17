package com.wander.service;

import com.wander.dto.MemoryData.*;
import com.wander.exception.ApiException;
import com.wander.mapper.MemoryMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.net.URI;
import java.util.*;

@Service
public class MemoryService {
 private final MemoryMapper memories;
 public MemoryService(MemoryMapper memories){this.memories=memories;}
 public List<Entry> list(Long user){return memories.list(user);}
 public Entry get(Long user,String id){Entry entry=memories.get(user,id);if(entry==null)throw new ApiException(HttpStatus.NOT_FOUND,"这段旅行回忆不存在");return entry;}
 @Transactional public Entry create(Long user,Input input){
  Entry entry=entry(user,UUID.randomUUID().toString(),input);lock(user);if(entry.favorite())memories.clearOtherFavorites(user,entry.id());memories.insert(entry);return get(user,entry.id());
 }
 @Transactional public Entry update(Long user,String id,Input input){
  get(user,id);Entry entry=entry(user,id,input);lock(user);if(entry.favorite())memories.clearOtherFavorites(user,id);memories.update(entry);return get(user,id);
 }
 @Transactional public Entry favorite(Long user,String id,boolean value){
  get(user,id);lock(user);if(value)memories.clearOtherFavorites(user,id);memories.favorite(user,id,value);return get(user,id);
 }
 @Transactional public void delete(Long user,String id){get(user,id);memories.delete(user,id);}
 private void lock(Long user){if(memories.lockOwner(user)==null)throw new ApiException(HttpStatus.UNAUTHORIZED,"请重新登录");}
 private Entry entry(Long user,String id,Input input){
  if(input.endDate().isBefore(input.startDate()))throw new ApiException(HttpStatus.BAD_REQUEST,"返程日期不能早于出发日期");
  return new Entry(id,user,input.title().trim(),input.destination().trim(),blank(input.country()),input.startDate(),input.endDate(),image(input.coverImageUrl()),input.photoCount(),input.reflection().trim(),input.story().trim(),input.favorite(),image(input.favoriteImageUrl()),input.favoriteCaption().trim(),null,null);
 }
 private String blank(String value){return value==null||value.isBlank()?null:value.trim();}
 private String image(String value){
  value=blank(value);if(value==null)return null;
  if(value.matches("(?s)^data:image/(png|jpeg|webp);base64,.*")){
   try{byte[] bytes=Base64.getDecoder().decode(value.substring(value.indexOf(',')+1));if(bytes.length==0||bytes.length>1024*1024)throw new IllegalArgumentException();return value;}
   catch(IllegalArgumentException e){throw new ApiException(HttpStatus.BAD_REQUEST,"图片必须是 1MB 以内的 JPG、PNG 或 WebP");}
  }
  try{URI uri=URI.create(value);if(("https".equalsIgnoreCase(uri.getScheme())||"http".equalsIgnoreCase(uri.getScheme()))&&uri.getHost()!=null&&value.length()<=2000)return value;}catch(IllegalArgumentException ignored){}
  throw new ApiException(HttpStatus.BAD_REQUEST,"封面图片地址无效");
 }
}
