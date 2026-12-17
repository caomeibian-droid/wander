package com.wander.service;

import com.wander.dto.MemoryData.*;
import com.wander.exception.ApiException;
import com.wander.mapper.MemoryMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import java.time.LocalDate;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MemoryServiceTest {
 private final MemoryMapper mapper=mock(MemoryMapper.class);
 private final MemoryService service=new MemoryService(mapper);
 private final AtomicReference<Entry> created=new AtomicReference<>();
 private final Entry entry=new Entry("memory",1L,"回忆","城市","地区",LocalDate.of(2024,12,30),LocalDate.of(2025,1,2),null,3,"感想","故事",false,null,"",null,null);
 @BeforeEach void setup(){when(mapper.lockOwner(1L)).thenReturn(1L);when(mapper.get(eq(1L),anyString())).thenAnswer(i->"memory".equals(i.getArgument(1))?entry:created.get()!=null&&created.get().id().equals(i.getArgument(1))?created.get():null);doAnswer(i->{created.set(i.getArgument(0));return null;}).when(mapper).insert(any());}
 private Input input(boolean favorite,String cover){return new Input("  回忆  "," 城市 "," 地区 ",entry.startDate(),entry.endDate(),cover,3," 感想 "," 故事\n第二行 ",favorite,null,"");}
 @Test void readsOnlyAuthenticatedUsersRecords(){service.list(1L);verify(mapper).list(1L);assertSame(entry,service.get(1L,"memory"));assertEquals(HttpStatus.NOT_FOUND,assertThrows(ApiException.class,()->service.get(2L,"memory")).status());}
 @Test void createUsesServerIdentityAndTrimmedRealData(){service.create(1L,input(false,null));verify(mapper).insert(argThat(m->m.userId()==1L&&m.id()!=null&&m.title().equals("回忆")&&m.destination().equals("城市")&&m.country().equals("地区")&&m.story().equals("故事\n第二行")&&m.photoCount()==3));}
 @Test void datesMustBeOrdered(){Input reversed=new Input("回忆","城市",null,entry.endDate(),entry.startDate(),null,0,"","",false,null,"");assertEquals(HttpStatus.BAD_REQUEST,assertThrows(ApiException.class,()->service.create(1L,reversed)).status());verify(mapper,never()).insert(any());}
 @Test void cannotUpdateOrDeleteAnotherUsersMemory(){assertThrows(ApiException.class,()->service.update(2L,"memory",input(false,null)));assertThrows(ApiException.class,()->service.delete(2L,"memory"));verify(mapper,never()).update(any());verify(mapper,never()).delete(anyLong(),anyString());}
 @Test void favoriteChangesAreSerializedAndScopedToOwner(){service.favorite(1L,"memory",true);var order=inOrder(mapper);order.verify(mapper).get(1L,"memory");order.verify(mapper).lockOwner(1L);order.verify(mapper).clearOtherFavorites(1L,"memory");order.verify(mapper).favorite(1L,"memory",true);}
 @Test void selectingFavoriteOnCreateOrUpdateClearsOnlyOthers(){service.create(1L,input(true,null));verify(mapper).clearOtherFavorites(eq(1L),anyString());reset(mapper);when(mapper.get(1L,"memory")).thenReturn(entry);when(mapper.lockOwner(1L)).thenReturn(1L);service.update(1L,"memory",input(true,null));verify(mapper).clearOtherFavorites(1L,"memory");verify(mapper).update(argThat(Entry::favorite));}
 @Test void rejectsUnsafeOrOversizeImages(){assertThrows(ApiException.class,()->service.create(1L,input(false,"javascript:alert(1)")));assertThrows(ApiException.class,()->service.create(1L,input(false,"data:image/svg+xml;base64,AAAA")));String tooLarge="data:image/png;base64,"+Base64.getEncoder().encodeToString(new byte[1024*1024+1]);assertThrows(ApiException.class,()->service.create(1L,input(false,tooLarge)));verify(mapper,never()).insert(any());}
 @Test void imageAndCountryMayBeEmptyWithoutInventingData(){Input input=new Input("回忆","城市"," ",entry.startDate(),entry.endDate(),"",0,"","",false,"","");service.create(1L,input);verify(mapper).insert(argThat(m->m.country()==null&&m.coverImageUrl()==null&&m.favoriteImageUrl()==null&&m.reflection().isEmpty()&&m.photoCount()==0));}
}
