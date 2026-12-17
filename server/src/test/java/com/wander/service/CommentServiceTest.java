package com.wander.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wander.dto.CommentData.*;
import com.wander.entity.*;
import com.wander.exception.ApiException;
import com.wander.mapper.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CommentServiceTest {
  CommentMapper comments=mock(CommentMapper.class);TripAccessService access=mock(TripAccessService.class);
  TripService trips=mock(TripService.class);UserMapper users=mock(UserMapper.class);PlanMapper plans=mock(PlanMapper.class);
  CommentService service=new CommentService(comments,access,trips,users,plans,new ObjectMapper(),"test-agent-secret");
  @BeforeEach void setup(){Trip trip=new Trip();trip.setId(9L);trip.setUserId(1L);when(access.read(anyLong(),eq(9L))).thenReturn(trip);when(trips.exists(9L)).thenReturn(true);}
  @Test void rejectsOutOfRangeAndNonFinitePosition(){
    for(double ratio:new double[]{-.1,1.1,Double.NaN,Double.POSITIVE_INFINITY})
      assertEquals(HttpStatus.BAD_REQUEST,assertThrows(ApiException.class,()->service.create(2L,9L,new Position("内容","LEFT_PAGE",ratio,.5))).status());
    verify(comments,never()).insert(any());
  }
  @Test void userCreationDerivesIdentityAndCannotCreateAiAnchor(){
    User user=new User();user.setId(2L);user.setNickname("朋友");when(users.selectById(2L)).thenReturn(user);
    service.create(2L,9L,new Position(" 内容 ","CHECKLIST",.4,.6));
    verify(comments).insert(argThat(c->c.authorType().equals("USER")&&c.authorId()==2L&&c.anchorType().equals("POSITION")&&c.targetId()==null&&c.content().equals("内容")));
  }
  @Test void ownerCannotEditAnotherPersonsComment(){
    when(comments.get(9L,"note")).thenReturn(new Comment("note",9L,2L,"USER","朋友",null,"内容","POSITION","LEFT_PAGE",.5,.5,null,null,null,null));
    assertEquals(HttpStatus.FORBIDDEN,assertThrows(ApiException.class,()->service.edit(1L,9L,"note",new Edit("改写"))).status());
    verify(comments,never()).edit(anyLong(),anyString(),anyString());
  }
  @Test void ownCommentCanBeDeletedButAiCannot(){
    when(comments.get(9L,"own")).thenReturn(new Comment("own",9L,2L,"USER","朋友",null,"内容","POSITION","LEFT_PAGE",.5,.5,null,null,null,null));
    service.delete(2L,9L,"own");verify(comments).delete(9L,"own");
    when(comments.get(9L,"ai")).thenReturn(new Comment("ai",9L,null,"AI","小机",null,"内容","TARGET",null,null,null,"DAY","stable",null,null));
    assertEquals(HttpStatus.FORBIDDEN,assertThrows(ApiException.class,()->service.delete(1L,9L,"ai")).status());
  }
  @Test void aiRequiresSystemCredential(){
    assertEquals(HttpStatus.UNAUTHORIZED,assertThrows(ApiException.class,()->service.createAi("wrong",9L,new Ai("内容","PROGRESS","preparation",null))).status());
    verifyNoInteractions(plans);verify(comments,never()).insert(any());
  }
  @Test void aiTargetMustExistInThisTrip(){
    when(plans.read(9L)).thenReturn("{\"days\":[{\"id\":\"stable-day\",\"items\":[{\"id\":\"item-a\"}]}]}");
    assertEquals(HttpStatus.BAD_REQUEST,assertThrows(ApiException.class,()->service.createAi("test-agent-secret",9L,new Ai("内容","ITEM","other-trip:item-a",null))).status());
    service.createAi("test-agent-secret",9L,new Ai("内容","ITEM","stable-day:item-a",null));
    verify(comments).insert(argThat(c->c.authorType().equals("AI")&&c.authorId()==null&&c.anchorType().equals("TARGET")&&c.xRatio()==null&&c.targetId().equals("stable-day:item-a")));
  }
  @Test void nonOwnerCannotInvite(){
    when(access.requireOwner(2L,9L)).thenThrow(new ApiException(HttpStatus.NOT_FOUND,"Trip not found"));
    assertThrows(ApiException.class,()->service.invite(2L,9L,new Invite("friend@example.test")));
    verify(comments,never()).invite(anyLong(),anyLong(),anyLong());
  }
}
