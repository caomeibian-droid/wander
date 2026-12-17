package com.wander.service;
import com.wander.entity.Trip;
import com.wander.exception.ApiException;
import com.wander.mapper.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TripAccessServiceTest {
 @Test void onlyOwnerOrInvitedMemberCanRead(){
  TripMapper trips=mock(TripMapper.class);CommentMapper comments=mock(CommentMapper.class);
  Trip trip=new Trip();trip.setId(7L);trip.setUserId(1L);when(trips.selectById(7L)).thenReturn(trip);when(trips.lock(7L)).thenReturn(trip);when(comments.member(7L,2L)).thenReturn(1);
  TripAccessService access=new TripAccessService(trips,comments);
  assertSame(trip,access.read(1L,7L));assertSame(trip,access.read(2L,7L));assertThrows(ApiException.class,()->access.read(3L,7L));
  assertSame(trip,access.requireCollaborator(2L,7L));
  assertThrows(ApiException.class,()->access.requireOwner(2L,7L));
  assertSame(trip,access.requireOwner(1L,7L));
  when(comments.member(7L,2L)).thenReturn(0);
  assertThrows(ApiException.class,()->access.read(2L,7L));
  assertThrows(ApiException.class,()->access.requireCollaborator(2L,7L));
 }
}
