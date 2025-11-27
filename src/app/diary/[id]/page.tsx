'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import DiaryForm from '@/components/DiaryForm';

export default function DiaryDetailPage() {
  const router = useRouter();
  const params = useParams();
  const diaryId = params.id as string;
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [diaryEntry, setDiaryEntry] = useState<any | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const fetchUserAndDiary = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUser(user);

      if (diaryId) {
        const { data, error } = await supabase
          .from('diary_entries')
          .select('*, user_id')
          .eq('id', diaryId)
          .single();

        if (error) {
          console.error('일기 불러오기 오류:', error);
          router.push('/dashboard');
          return;
        }

        setDiaryEntry(data);
        setShowForm(true);
      } else {
        router.push('/dashboard');
      }
      setLoading(false);
    };

    fetchUserAndDiary();
  }, [diaryId, router]);

  const handleSaveSuccess = () => {
    router.push('/dashboard');
  };

  const handleDeleteSuccess = () => {
    router.push('/dashboard');
  };

  const handleCloseForm = () => {
    router.push('/dashboard');
  };

  if (loading) {
    return <div className="flex justify-center items-center min-h-screen text-lg text-stone-700">로딩 중...</div>;
  }

  if (!user || !diaryEntry) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-4xl bg-white p-6 sm:p-8 rounded-xl shadow-lg">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-700 mb-8 text-center">일기 상세 보기 및 편집</h1>
        {showForm && diaryEntry && user && (
          <DiaryForm
            selectedDate={new Date(diaryEntry.date)}
            onClose={handleCloseForm}
            userId={user.id}
            onSaveSuccess={handleSaveSuccess}
            editingEntry={diaryEntry}
            onDeleteSuccess={handleDeleteSuccess}
            initialEntries={[]} // 단일 일기 조회 시에는 사용되지 않으므로 빈 배열 전달
            onEditEntryClick={() => {}} // 단일 일기 조회 시에는 사용되지 않으므로 빈 함수 전달
          />
        )}
      </div>
    </div>
  );
}
