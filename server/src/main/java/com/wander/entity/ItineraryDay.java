package com.wander.entity;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.IdType;
import java.time.LocalDate;
@TableName("itinerary_days")
public class ItineraryDay {
    @TableId(type = IdType.AUTO)
    private Long id; private Long tripId; private Integer dayNumber; private LocalDate date; private String title; private String notes;
    public Long getId(){return id;} public void setId(Long v){id=v;}
    public Long getTripId(){return tripId;} public void setTripId(Long v){tripId=v;}
    public Integer getDayNumber(){return dayNumber;} public void setDayNumber(Integer v){dayNumber=v;}
    public LocalDate getDate(){return date;} public void setDate(LocalDate v){date=v;}
    public String getTitle(){return title;} public void setTitle(String v){title=v;}
    public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
}
