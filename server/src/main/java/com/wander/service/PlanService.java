package com.wander.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.dto.PlanRequest;
import com.wander.dto.PlanRequest.*;
import com.wander.mapper.PlanMapper;
import com.wander.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.math.BigDecimal;
import java.time.temporal.ChronoUnit;
import java.util.stream.IntStream;
import com.wander.entity.Trip;

@Service
public class PlanService {
 public record Snapshot(long version, PlanRequest plan) {}

 private final TripAccessService access;
 private final PlanMapper plans;
 private final ObjectMapper json;
 public PlanService(TripAccessService access, PlanMapper plans, ObjectMapper json) {
  this.access=access;this.plans=plans;this.json=json;
 }
 @Transactional public Snapshot get(Long user, Long id) throws JsonProcessingException {
  // Initializing a missing row also uses the trip lock, so both readers receive the same starting plan.
  Trip trip=access.readLocked(user,id);
  var stored=plans.lockedRead(id);
  if(stored==null){
   PlanRequest initial=initial(trip);
   plans.initialize(id,json.writeValueAsString(initial));
   return new Snapshot(0,initial);
  }
  PlanRequest normalized=stable(json.readValue(stored.content(),PlanRequest.class));
  String content=json.writeValueAsString(normalized);
  if(!json.readTree(stored.content()).equals(json.readTree(content)))plans.normalize(id,content);
  return new Snapshot(stored.version(),normalized);
 }
 @Transactional public Snapshot save(Long user, Long id, long version, PlanRequest plan) throws JsonProcessingException {
  access.requireCollaborator(user,id);
  PlanRequest saved=stable(plan);
  if(plans.save(id,json.writeValueAsString(saved),version)==0){
   throw new ApiException(HttpStatus.CONFLICT,"行程已被其他协作者更新，你的修改尚未保存。");
  }
  return new Snapshot(version+1,saved);
 }

 private PlanRequest initial(Trip trip){
  int count=(int)Math.min(365,Math.max(1,ChronoUnit.DAYS.between(trip.getStartDate(),trip.getEndDate())+1));
  var days=IntStream.rangeClosed(1,count).mapToObj(n->new Day(n,"","",List.of(),List.of(),"day-"+n)).toList();
  var labels=List.of("护照 / 身份证","机票 / 酒店确认","现金 / 信用卡","保暖衣物","转换插头 / 充电器","相机 / 拍立得");
  var checklist=IntStream.range(0,labels.size()).mapToObj(i->new Check("default-"+i,labels.get(i),false)).toList();
  var budget=List.of("机票","住宿","餐饮","交通","其他").stream().map(label->new Budget(label,BigDecimal.ZERO)).toList();
  return new PlanRequest(days,checklist,budget);
 }
 private PlanRequest stable(PlanRequest plan){
  Set<String> ids=new HashSet<>();List<Day> days=new ArrayList<>();
  for(Day day:plan.days()){
   String id=day.id()==null||day.id().isBlank()?UUID.randomUUID().toString():day.id();
   if(!ids.add(id))throw new ApiException(HttpStatus.BAD_REQUEST,"Day 标识重复");
   List<Item> items=day.items();
   if(items==null){
    List<String> legacy=new ArrayList<>();legacy.add(day.title());legacy.addAll(Arrays.asList(day.notes().split("\\r?\\n")));
    items=legacy.stream().map(String::trim).filter(s->!s.isEmpty()).map(text->new Item(UUID.randomUUID().toString(),text,false)).toList();
   }
   Set<String> itemIds=new HashSet<>();for(Item item:items)if(!itemIds.add(item.id()))throw new ApiException(HttpStatus.BAD_REQUEST,"行程标识重复");
   days.add(new Day(day.number(),day.title(),day.notes(),day.messages(),items,id));
  }
  return new PlanRequest(days,plan.checklist(),plan.budget());
 }
}
