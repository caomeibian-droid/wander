package com.wander.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.IdType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@TableName("trips")
public class Trip {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    public enum Mode { FRIEND, AI }
    private Mode mode;
    public Mode getMode() { return mode; }
    public void setMode(Mode mode) { this.mode = mode; }
    private String title;
    private String destination;
    private String country;
    public String getCountry(){return country;} public void setCountry(String v){country=v;}
    private String coverImageUrl;
    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal budget;
    private String status;
    private Integer expectationRating;
    private Integer preparationProgress;
    private String notes;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    public Long getId(){return id;} public void setId(Long v){id=v;}
    public Long getUserId(){return userId;} public void setUserId(Long v){userId=v;}
    public String getTitle(){return title;} public void setTitle(String v){title=v;}
    public String getDestination(){return destination;} public void setDestination(String v){destination=v;}
    public String getCoverImageUrl(){return coverImageUrl;} public void setCoverImageUrl(String v){coverImageUrl=v;}
    public LocalDate getStartDate(){return startDate;} public void setStartDate(LocalDate v){startDate=v;}
    public LocalDate getEndDate(){return endDate;} public void setEndDate(LocalDate v){endDate=v;}
    public BigDecimal getBudget(){return budget;} public void setBudget(BigDecimal v){budget=v;}
    public String getStatus(){return status;} public void setStatus(String v){status=v;}
    public Integer getExpectationRating(){return expectationRating;} public void setExpectationRating(Integer v){expectationRating=v;}
    public Integer getPreparationProgress(){return preparationProgress;} public void setPreparationProgress(Integer v){preparationProgress=v;}
    public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
    public LocalDateTime getCreatedAt(){return createdAt;} public void setCreatedAt(LocalDateTime v){createdAt=v;}
    public LocalDateTime getUpdatedAt(){return updatedAt;} public void setUpdatedAt(LocalDateTime v){updatedAt=v;}
}
