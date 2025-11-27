'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/utils/supabase';
import { useRouter } from 'next/navigation';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import DiaryForm from '@/components/DiaryForm';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showDiaryForm, setShowDiaryForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [diaryEntries, setDiaryEntries] = useState<any[]>([]); // 일기 항목 상태 추가
  const [selectedDayEntries, setSelectedDayEntries] = useState<any[]>([]); // 선택된 날짜의 일기 항목
  const [editingEntry, setEditingEntry] = useState<any | null>(null); // 편집 중인 일기 항목

  const fetchDiaryEntries = useCallback(async (year: number, month: number, userId: string) => {
    const startOfMonth = new Date(year, month, 1).toISOString();
    const endOfMonth = new Date(year, month + 1, 0).toISOString();

    const { data, error } = await supabase
      .from('diary_entries')
      .select('id, date, title, content, photos, latitude, longitude, address, created_at') // address 필드 추가
      .eq('user_id', userId)
      .gte('date', startOfMonth)
      .lte('date', endOfMonth);

    if (error) {
      console.error('일기 불러오기 오류:', error);
      return [];
    }
    console.log('불러온 일기 항목:', data); // 디버깅용 로그 추가
    setDiaryEntries(data);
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
        // 사용자 정보를 가져온 후 일기 항목을 불러옵니다.
        fetchDiaryEntries(currentDate.getFullYear(), currentDate.getMonth(), user.id);
      }
    };
    checkUserAndFetchEntries();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        router.push('/login');
      } else if (session) {
        setUser(session.user);
        if (session.user) {
          fetchDiaryEntries(currentDate.getFullYear(), currentDate.getMonth(), session.user.id);
        }
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, [router, currentDate, fetchDiaryEntries]); // `currentDate`와 `fetchDiaryEntries`를 의존성 배열에 추가

  const handleDiarySaveSuccess = () => {
    // 일기 저장 성공 시 현재 월의 일기 데이터를 다시 불러옵니다.
    if (user) {
      fetchDiaryEntries(currentDate.getFullYear(), currentDate.getMonth(), user.id);
    }
    handleCloseDiaryForm(); // 저장 성공 후 폼 닫기
  };

  const handleLogout = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('로그아웃 오류:', error.message);
      setLoading(false);
    } else {
      router.push('/login');
    }
  };

  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay(); // 0 for Sunday, 1 for Monday...
  };

  const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
  const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const emptyDays = Array.from({ length: firstDay }, (_, i) => i);

  const goToPreviousMonth = () => {
    setCurrentDate((prevDate) => {
      const newDate = new Date(prevDate.getFullYear(), prevDate.getMonth() - 1, 1);
      return newDate;
    });
  };

  const goToNextMonth = () => {
    setCurrentDate((prevDate) => {
      const newDate = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 1);
      return newDate;
    });
  };

  const handleDayClick = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(date);
    const dayString = date.toISOString().split('T')[0];
    const entriesForDay = diaryEntries.filter(entry => entry.date === dayString);
    setSelectedDayEntries(entriesForDay);
    
    // 해당 날짜에 일기가 있으면 초기에는 목록 보기, 없으면 새 일기 작성 폼 보기
    if (entriesForDay.length > 0) {
      setEditingEntry(null); // 새 일기 작성으로 시작할 수 있도록 초기화
    } else {
      setEditingEntry(null); // 새 일기 작성을 위해 초기화
    }
    setShowDiaryForm(true);
  };

  const handleCloseDiaryForm = () => {
    setShowDiaryForm(false);
    setSelectedDate(null);
    setSelectedDayEntries([]);
    setEditingEntry(null);
  };

  const handleEditEntryClick = (entry: any) => {
    setSelectedDate(new Date(entry.date));
    setEditingEntry(entry);
    console.log('편집할 일기 항목:', entry); // 디버깅용 로그 추가
    setShowDiaryForm(true);
  };

  const handleDiaryDeleteSuccess = () => {
    if (user) {
      fetchDiaryEntries(currentDate.getFullYear(), currentDate.getMonth(), user.id);
    }
    handleCloseDiaryForm();
  };

  const getDayHasEntry = (day: number) => {
    const dayString = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
      .toISOString()
      .split('T')[0];
    return diaryEntries.some((entry) => entry.date === dayString);
  };

  if (loading) {
    return <div className="flex justify-center items-center min-h-screen text-lg text-stone-700">로딩 중...</div>;
  }

  if (!user) {
    return null; // 리디렉션 중이므로 아무것도 렌더링하지 않음
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-4xl bg-white p-6 sm:p-8 rounded-xl shadow-lg">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-700 mb-2 text-center">Ken-Diary 대시보드</h1>
        <p className="text-stone-600 mb-6 text-center text-base sm:text-lg">환영합니다, {user.email}님!</p>

        <div className="mb-8 flex justify-center space-x-4 md:space-x-6">
          <a href="/map" className="text-indigo-600 hover:text-indigo-800 font-semibold text-base sm:text-lg transition-colors duration-200">지도 보기</a>
          <a href="/list" className="text-indigo-600 hover:text-indigo-800 font-semibold text-base sm:text-lg transition-colors duration-200">목록 보기</a>
        </div>

        <div className="flex justify-between items-center mb-6">
          <button onClick={goToPreviousMonth} className="p-2 sm:p-3 rounded-full hover:bg-stone-200 transition-colors duration-200">
            <FiChevronLeft size={24} className="text-stone-600" />
          </button>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-700">
            {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
          </h2>
          <button onClick={goToNextMonth} className="p-2 sm:p-3 rounded-full hover:bg-stone-200 transition-colors duration-200">
            <FiChevronRight size={24} className="text-stone-600" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center font-bold text-stone-700 mb-4 text-base sm:text-lg">
          <div>일</div>
          <div>월</div>
          <div>화</div>
          <div>수</div>
          <div>목</div>
          <div>금</div>
          <div>토</div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {emptyDays.map((_, index) => (
            <div key={`empty-${index}`} className="p-2 sm:p-4"></div>
          ))}
          {days.map((day) => (
            <div
              key={day}
              className={`p-2 sm:p-4 h-16 sm:h-20 md:h-24 flex flex-col justify-center items-center border border-stone-300 rounded-lg cursor-pointer transition-all duration-200 
                ${getDayHasEntry(day) 
                  ? 'bg-indigo-300 hover:bg-indigo-400 text-white font-bold shadow-md' 
                  : 'hover:bg-stone-200 text-stone-700'
                }`}
              onClick={() => handleDayClick(day)}
            >
              <span className="text-xl sm:text-2xl">{day}</span>
            </div>
          ))}
        </div>

        <button
          onClick={handleLogout}
          className="mt-8 sm:mt-10 px-4 sm:px-6 py-2 sm:py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-300 transition-all duration-200 block mx-auto text-base sm:text-lg"
        >
          로그아웃
        </button>
      </div>

      {showDiaryForm && user && (
        <DiaryForm
          selectedDate={selectedDate}
          onClose={handleCloseDiaryForm}
          userId={user.id}
          onSaveSuccess={handleDiarySaveSuccess}
          initialEntries={selectedDayEntries}
          editingEntry={editingEntry}
          onEditEntryClick={handleEditEntryClick}
          onDeleteSuccess={handleDiaryDeleteSuccess}
        />
      )}
    </div>
  );
}
