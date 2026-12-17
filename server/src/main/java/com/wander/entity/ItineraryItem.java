package com.wander.entity;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.IdType;
import java.time.LocalTime;
@TableName("itinerary_items")
public class ItineraryItem {
    @TableId(type = IdType.AUTO)
    private Long id; private Long itineraryDayId; private LocalTime startTime; private LocalTime endTime; private String title; private String location; private String notes; private Integer sortOrder;
    public Long getId(){return id;} public void setId(Long v){id=v;}
    public Long getItineraryDayId(){return itineraryDayId;} public void setItineraryDayId(Long v){itineraryDayId=v;}
    public LocalTime getStartTime(){return startTime;} public void setStartTime(LocalTime v){startTime=v;}
    public LocalTime getEndTime(){return endTime;} public void setEndTime(LocalTime v){endTime=v;}
    public String getTitle(){return title;} public void setTitle(String v){title=v;}
    public String getLocation(){return location;} public void setLocation(String v){location=v;}
    public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
    public Integer getSortOrder(){return sortOrder;} public void setSortOrder(Integer v){sortOrder=v;}
}
