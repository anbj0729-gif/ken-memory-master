'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/utils/supabase';
import { useRouter } from 'next/navigation';
import DiaryForm from '@/components/DiaryForm'; // DiaryForm import 추가

const EMOTION_OPTIONS = ['Happy', 'Sad', 'Tired', 'Excited', 'Calm', 'Anxious', 'Angry', 'Neutral'];

// 현재 연도를 기준으로 지난 5년간의 연도 목록 생성
const currentYear = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => currentYear - i);
// 월 옵션
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function ListViewPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [diaryEntries, setDiaryEntries] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmotion, setSelectedEmotion] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | ''>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | ''>(new Date().getMonth() + 1);
  const [showDiaryForm, setShowDiaryForm] = useState(false); // DiaryForm 모달 표시 상태
  const [selectedDiaryForForm, setSelectedDiaryForForm] = useState<any | null>(null); // DiaryForm에 전달할 일기 데이터

  const fetchUserAndEntries = useCallback(async (userId: string) => {
    setLoading(true);

    let query = supabase
      .from('diary_entries')
      .select('id, date, title, content, photos, emotion, address, created_at')
      .eq('user_id', userId);

    // 감정 필터
    if (selectedEmotion) {
      query = query.eq('emotion', selectedEmotion);
    }

    // 날짜 범위 필터
    if (startDate) {
      query = query.gte('date', startDate);
    }
    if (endDate) {
      query = query.lte('date', endDate);
    }

    // 연도 및 월 필터 (날짜 범위 필터와 별도로 적용)
    if (selectedYear) {
      const yearStart = `${selectedYear}-01-01`;
      const yearEnd = `${selectedYear}-12-31`;
      query = query.gte('date', yearStart).lte('date', yearEnd);
    }
    if (selectedMonth) {
      if (selectedYear) {
        const monthStart = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
        const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
        const monthEnd = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;
        query = query.gte('date', monthStart).lte('date', monthEnd);
      } else {
        console.warn("월 필터는 연도와 함께 선택될 때 가장 효과적입니다.");
      }
    }

    // 키워드 검색
    if (searchTerm) {
      query = query.or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%`);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('일기 목록 불러오기 오류:', error);
      setLoading(false);
      return;
    }
    setDiaryEntries(data);
    setLoading(false);
  }, [selectedEmotion, startDate, endDate, searchTerm, selectedYear, selectedMonth]);

  useEffect(() => {
    const initializeData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUser(user);
      fetchUserAndEntries(user.id);
    };

    initializeData();
  }, [router, fetchUserAndEntries]); // fetchUserAndEntries를 의존성 배열에 추가

  const handleSearchButtonClick = () => {
    if (user) {
      fetchUserAndEntries(user.id);
    }
  };

  const handleCloseDiaryForm = () => {
    setShowDiaryForm(false);
    setSelectedDiaryForForm(null);
    // 일기 저장/삭제 후 목록 데이터를 다시 불러와 업데이트
    if (user) {
      fetchUserAndEntries(user.id);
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
      <div className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-4xl bg-white p-6 sm:p-8 rounded-xl shadow-lg">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-700 mb-6 text-center">내 일기 목록</h1>
        <button
          onClick={router.back}
          className="mb-8 px-4 sm:px-6 py-2 sm:py-3 bg-stone-300 text-stone-800 font-semibold rounded-lg hover:bg-stone-400 focus:outline-none focus:ring-4 focus:ring-stone-300 transition-all duration-200 block mx-auto text-base sm:text-lg"
        >
          뒤로 가기
        </button>

        {/* 검색 및 필터링 UI */}
        <div className="mb-8 p-4 sm:p-6 border border-stone-200 rounded-xl bg-stone-50 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
            <div>
              <label htmlFor="search" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">키워드 검색</label>
              <input
                type="text"
                id="search"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="제목 또는 내용으로 검색"
              />
            </div>
            <div>
              <label htmlFor="emotionFilter" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">감정 필터</label>
              <select
                id="emotionFilter"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={selectedEmotion}
                onChange={(e) => setSelectedEmotion(e.target.value)}
              >
                <option value="">모든 감정</option>
                {EMOTION_OPTIONS.map((emotion) => (
                  <option key={emotion} value={emotion}>
                    {emotion}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="selectedYear" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">연도</label>
              <select
                id="selectedYear"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value) || '')}
              >
                <option value="">모든 연도</option>
                {YEAR_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year}년
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="selectedMonth" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">월</label>
              <select
                id="selectedMonth"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value) || '')}
              >
                <option value="">모든 월</option>
                {MONTH_OPTIONS.map((month) => (
                  <option key={month} value={month}>
                    {month}월
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="startDate" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">특정 날짜 범위 시작</label>
              <input
                type="date"
                id="startDate"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="endDate" className="block text-sm sm:text-base font-semibold text-stone-700 mb-2">특정 날짜 범위 종료</label>
              <input
                type="date"
                id="endDate"
                className="mt-1 block w-full border border-stone-300 rounded-md shadow-sm p-2 sm:p-3 text-sm sm:text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <button
            onClick={handleSearchButtonClick}
            className="w-full px-4 sm:px-6 py-2 sm:py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 text-base sm:text-lg"
          >
            검색 및 필터링
          </button>
        </div>

        {diaryEntries.length === 0 ? (
          <p className="text-base sm:text-lg text-stone-600 text-center py-8 sm:py-10">아직 작성된 일기가 없습니다.</p>
        ) : (
          <ul className="space-y-4 sm:space-y-6">
            {diaryEntries.map((entry) => (
              <li
                key={entry.id}
                className="p-4 sm:p-6 border border-stone-200 rounded-xl shadow-md bg-white hover:bg-stone-50 cursor-pointer transition-all duration-200"
                onClick={() => {
                  setSelectedDiaryForForm(entry);
                  setShowDiaryForm(true);
                }}
              >
                <h2 className="text-xl sm:text-2xl font-bold text-stone-800 mb-2 sm:mb-3">{entry.title || '제목 없음'}</h2>
                <p className="text-xs sm:text-sm text-stone-600 mb-1">날짜: {new Date(entry.date).toLocaleDateString()}</p>
                {entry.emotion && <p className="text-xs sm:text-sm text-stone-600 mb-1">감정: {entry.emotion}</p>}
                {entry.address && <p className="text-xs sm:text-sm text-stone-600 mb-2 sm:mb-3">위치: {entry.address}</p>}
                <p className="text-sm sm:text-base text-stone-700 line-clamp-2 mt-2 sm:mt-3">{entry.content}</p>
                {entry.photos && entry.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2 sm:gap-3 mt-3 sm:mt-4">
                    {entry.photos.map((photoUrl: string, index: number) => (
                      <img key={index} src={photoUrl} alt="일기 사진" className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-lg shadow-sm" />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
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
