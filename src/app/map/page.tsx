'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import { supabase } from '@/utils/supabase';
import { useRouter } from 'next/navigation';
import DiaryForm from '@/components/DiaryForm'; // DiaryForm import 추가

const containerStyle = {
  width: '100%',
  height: '60vh',
};

const center = {
  lat: 37.5665,
  lng: 126.9780,
};

export default function MapPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [diaryEntriesWithLocation, setDiaryEntriesWithLocation] = useState<any[]>([]);
  const [groupedEntriesByLocation, setGroupedEntriesByLocation] = useState<Record<string, any[]>>({});
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedLocationCoords, setSelectedLocationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedDiaryForSummary, setSelectedDiaryForSummary] = useState<any | null>(null);
  const [showDiaryForm, setShowDiaryForm] = useState(false); // DiaryForm 모달 표시 상태
  const [selectedDiaryForForm, setSelectedDiaryForForm] = useState<any | null>(null); // DiaryForm에 전달할 일기 데이터

  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
  });

  const fetchDiaryEntriesWithLocation = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('diary_entries')
      .select('id, title, latitude, longitude, address, date, content, photos, emotion') // emotion 필드 추가
      .eq('user_id', userId)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null);

    if (error) {
      console.error('위치 정보가 있는 일기 불러오기 오류:', error);
      return [];
    }
    setDiaryEntriesWithLocation(data);

    const newGroupedEntries: Record<string, any[]> = {};
    data.forEach(entry => {
      if (entry.latitude != null && entry.longitude != null) {
        const key = `${entry.latitude},${entry.longitude}`;
        if (!newGroupedEntries[key]) {
          newGroupedEntries[key] = [];
        }
        newGroupedEntries[key].push(entry);
      }
    });
    setGroupedEntriesByLocation(newGroupedEntries);

    return data;
  }, []);

  useEffect(() => {
    const checkUserAndFetchEntries = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
      } else {
        setUser(user);
        setLoading(false);
        fetchDiaryEntriesWithLocation(user.id);
      }
    };
    checkUserAndFetchEntries();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        router.push('/login');
      } else if (session) {
        setUser(session.user);
        if (session.user) {
          fetchDiaryEntriesWithLocation(session.user.id);
        }
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, [router, fetchDiaryEntriesWithLocation]);

  const onLoad = useCallback(function callback(map: google.maps.Map) {
    setMap(map);

    if (diaryEntriesWithLocation.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      diaryEntriesWithLocation.forEach((entry) => {
        if (entry.latitude && entry.longitude) {
          bounds.extend({ lat: entry.latitude, lng: entry.longitude });
        }
      });
      map.fitBounds(bounds);
    }
  }, [diaryEntriesWithLocation]);

  const onUnmount = useCallback(function callback(map: google.maps.Map) {
    setMap(null);
  }, []);

  const handleCloseDiaryForm = () => {
    setShowDiaryForm(false);
    setSelectedDiaryForForm(null);
    // 일기 저장/삭제 후 지도 데이터를 다시 불러와 마커를 업데이트
    if (user) {
      fetchDiaryEntriesWithLocation(user.id);
    }
  };

  const handleSaveOrDeleteSuccess = () => {
    handleCloseDiaryForm();
  }

  if (loading) {
    return <div className="flex justify-center items-center min-h-screen text-lg text-stone-700">로딩 중...</div>;
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col items-center p-4">
      <div className="w-full sm:max-w-xl md:max-w-4xl lg:max-w-6xl bg-white p-6 sm:p-8 rounded-xl shadow-lg">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-700 mb-6 text-center">지도 보기</h1>
        <button
          onClick={router.back}
          className="mb-6 px-4 sm:px-6 py-2 sm:py-3 bg-stone-300 text-stone-800 font-semibold rounded-lg hover:bg-stone-400 focus:outline-none focus:ring-4 focus:ring-stone-300 transition-all duration-200 text-base sm:text-lg"
        >
          뒤로 가기
        </button>
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{ ...containerStyle, height: window.innerWidth < 768 ? '60vh' : '70vh' }}
            center={center}
            zoom={10}
            onLoad={onLoad}
            onUnmount={onUnmount}
          >
            {Object.entries(groupedEntriesByLocation).map(([key, entries]) => {
              const [latStr, lngStr] = key.split(',');
              const lat = parseFloat(latStr);
              const lng = parseFloat(lngStr);

              return (
                <Marker
                  key={key}
                  position={{ lat, lng }}
                  title={entries[0]?.address || entries[0]?.title || '위치 마커'}
                  onClick={() => {
                    setSelectedLocationCoords({ lat, lng });
                    setSelectedDiaryForSummary(null);
                  }}
                />
              );
            })}

            {selectedLocationCoords && !selectedDiaryForSummary && (
              <InfoWindow
                position={selectedLocationCoords}
                onCloseClick={() => {
                  setSelectedLocationCoords(null);
                  setSelectedDiaryForSummary(null);
                }}
              >
                <div className="p-3 sm:p-4 w-60 sm:w-64 max-h-72 sm:max-h-80 overflow-y-auto font-geist-sans">
                  <h3 className="text-lg sm:text-xl font-bold text-stone-700 mb-3 sm:mb-4">일기 목록 ({groupedEntriesByLocation[`${selectedLocationCoords.lat},${selectedLocationCoords.lng}`]?.length}개)</h3>
                  <ul className="space-y-2 sm:space-y-3">
                    {groupedEntriesByLocation[`${selectedLocationCoords.lat},${selectedLocationCoords.lng}`]?.map(entry => (
                      <li
                        key={entry.id}
                        className="p-2 sm:p-3 border border-stone-200 rounded-lg cursor-pointer hover:bg-stone-100 flex justify-between items-center transition-colors duration-200"
                        onClick={() => setSelectedDiaryForSummary(entry)}
                      >
                        <span className="font-medium text-stone-700 text-sm sm:text-base">{entry.title || '제목 없음'}</span>
                        <span className="text-xs sm:text-sm text-stone-500">{new Date(entry.created_at).toLocaleDateString()}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 sm:mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLocationCoords(null);
                        setSelectedDiaryForSummary(null);
                      }}
                      className="px-3 sm:px-4 py-1 sm:py-2 bg-stone-200 text-stone-700 rounded-md hover:bg-stone-300 transition-colors duration-200 text-sm sm:text-base"
                    >
                      닫기
                    </button>
                  </div>
                </div>
              </InfoWindow>
            )}

            {selectedDiaryForSummary && (
              <InfoWindow
                position={{
                  lat: selectedDiaryForSummary.latitude,
                  lng: selectedDiaryForSummary.longitude,
                }}
                onCloseClick={() => setSelectedDiaryForSummary(null)}
              >
                <div className="p-3 sm:p-4 w-60 sm:w-64 max-h-72 sm:max-h-80 overflow-y-auto font-geist-sans">
                  {selectedDiaryForSummary.photos && selectedDiaryForSummary.photos.length > 0 && (
                    <div className="flex flex-wrap gap-1 sm:gap-2 mb-3 sm:mb-4 justify-center">
                      {selectedDiaryForSummary.photos.map((photoUrl: string, index: number) => (
                        <img key={index} src={photoUrl} alt="일기 사진" className="w-24 h-24 sm:w-32 sm:h-32 object-cover rounded-lg shadow-md" />
                      ))}
                    </div>
                  )}
                  <h3
                    className="text-lg sm:text-xl font-bold mb-2 cursor-pointer text-indigo-600 hover:underline"
                    onClick={() => {
                      setSelectedDiaryForForm(selectedDiaryForSummary);
                      setShowDiaryForm(true);
                      setSelectedDiaryForSummary(null);
                      setSelectedLocationCoords(null); // 모든 InfoWindow 닫기
                    }}
                  >
                    {selectedDiaryForSummary.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 mb-1">날짜: {new Date(selectedDiaryForSummary.date).toLocaleDateString()}</p>
                  {selectedDiaryForSummary.address && <p className="text-xs sm:text-sm text-stone-600 mb-3 sm:mb-4">위치: {selectedDiaryForSummary.address}</p>}
                  <p className="text-sm sm:text-base text-stone-700 mb-3 sm:mb-4 max-h-20 sm:max-h-24 overflow-hidden text-ellipsis">{selectedDiaryForSummary.content}</p>
                  <div className="mt-4 sm:mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedDiaryForSummary(null)}
                      className="px-3 sm:px-4 py-1 sm:py-2 bg-stone-200 text-stone-700 rounded-md hover:bg-stone-300 transition-colors duration-200 text-sm sm:text-base"
                    >
                      닫기
                    </button>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        ) : (
          <div className="text-lg text-stone-700">지도 로딩 중...</div>
        )}
      </div>
      {showDiaryForm && selectedDiaryForForm && user && (
        <DiaryForm
          selectedDate={new Date(selectedDiaryForForm.date)}
          onClose={handleCloseDiaryForm}
          userId={user.id}
          onSaveSuccess={handleSaveOrDeleteSuccess}
          editingEntry={selectedDiaryForForm}
          onDeleteSuccess={handleSaveOrDeleteSuccess}
        />
      )}
    </div>
  );
}
