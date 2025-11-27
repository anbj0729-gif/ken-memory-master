'use client';

import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { supabase } from '@/utils/supabase';
import { v4 as uuidv4 } from 'uuid';

interface DiaryFormProps {
  selectedDate: Date | null;
  onClose: () => void;
  userId: string;
  onSaveSuccess: () => void;
  initialEntries?: any[];
  editingEntry?: any | null;
  onEditEntryClick?: (entry: any) => void;
  onDeleteSuccess?: () => void;
}

export default function DiaryForm({
  selectedDate,
  onClose,
  userId,
  onSaveSuccess,
  initialEntries = [],
  editingEntry: propEditingEntry,
  onEditEntryClick,
  onDeleteSuccess,
}: DiaryFormProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  const [address, setAddress] = useState('');
  const [emotion, setEmotion] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentView, setCurrentView] = useState<'list' | 'form'>(initialEntries.length > 0 && !propEditingEntry ? 'list' : 'form');
  const [currentEditingEntry, setCurrentEditingEntry] = useState<any | null>(propEditingEntry);
  const [viewMode, setViewMode] = useState<'view' | 'edit'>(propEditingEntry ? 'view' : 'edit'); // 'view' 또는 'edit' 모드

  useEffect(() => {
    if (currentEditingEntry) {
      setTitle(currentEditingEntry.title || '');
      setContent(currentEditingEntry.content || '');
      setAddress(currentEditingEntry.address || '');
      setEmotion(currentEditingEntry.emotion || '');
      setLatitude(currentEditingEntry.latitude || null);
      setLongitude(currentEditingEntry.longitude || null);
      setExistingPhotos(currentEditingEntry.photos || []);
      setFiles([]);
      setViewMode('view'); // 기존 일기를 열면 보기 모드
    } else if (selectedDate && currentView === 'form') {
      setTitle('');
      setContent('');
      setAddress('');
      setEmotion('');
      setLatitude(null);
      setLongitude(null);
      setExistingPhotos([]);
      setFiles([]);
      setViewMode('edit'); // 새 일기 작성은 편집 모드
    }
  }, [currentEditingEntry, selectedDate, currentView]);

  const geocodeAddress = useCallback(async (addr: string) => {
    console.log('Geocoding address:', addr);
    if (!addr) return { lat: null, lng: null };
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      console.error('Google Maps API Key is not set.');
      return { lat: null, lng: null };
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(addr)}&region=kr&components=country:KR&key=${apiKey}`
      );
      const data = await response.json();

      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        console.log('Geocoding successful:', location);
        return { lat: location.lat, lng: location.lng };
      } else {
        console.warn('Geocoding failed:', data.status, data.error_message, data);
        return { lat: null, lng: null };
      }
    } catch (error) {
      console.error('Error during geocoding:', error);
      return { lat: null, lng: null };
    }
  }, []);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setFiles((prevFiles) => [...prevFiles, ...acceptedFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    multiple: true,
  });

  const removeFile = (file: File) => {
    setFiles((prevFiles) => prevFiles.filter((f) => f !== file));
  };

  const removeExistingPhoto = (urlToRemove: string) => {
    setExistingPhotos((prevPhotos) => prevPhotos.filter((url) => url !== urlToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    let photoUrls: string[] = [...existingPhotos];

    if (files.length > 0) {
      for (const file of files) {
        const filePath = `${userId}/${uuidv4()}-${file.name}`;
        const { data, error } = await supabase.storage
          .from('diary_photos')
          .upload(filePath, file);

        if (error) {
          console.error('사진 업로드 오류:', error);
          setLoading(false);
          alert('사진 업로드에 실패했습니다.');
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from('diary_photos')
          .getPublicUrl(filePath);

        if (publicUrlData) {
          photoUrls.push(publicUrlData.publicUrl);
        }
      }
    }

    let finalLatitude = latitude;
    let finalLongitude = longitude;
    if (address && (!currentEditingEntry || address !== currentEditingEntry.address)) {
      const { lat, lng } = await geocodeAddress(address);
      finalLatitude = lat;
      finalLongitude = lng;
      if (!lat || !lng) {
        alert('주소를 위도/경도로 변환하는 데 실패했습니다. 위치 정보 없이 저장합니다.');
      }
    }

    const diaryData = {
      user_id: userId,
      date: selectedDate?.toISOString().split('T')[0],
      title,
      content,
      photos: photoUrls,
      address,
      emotion,
      latitude: finalLatitude,
      longitude: finalLongitude,
    };

    let dbError = null;
    if (currentEditingEntry) {
      const { error } = await supabase
        .from('diary_entries')
        .update(diaryData)
        .eq('id', currentEditingEntry.id);
      dbError = error;
    } else {
      const { error } = await supabase
        .from('diary_entries')
        .insert(diaryData);
      dbError = error;
    }

    if (dbError) {
      console.error('일기 저장/업데이트 오류:', dbError);
      alert('일기 저장/업데이트에 실패했습니다.');
    } else {
      alert('일기가 성공적으로 저장되었습니다!');
      onSaveSuccess();
    }

    setLoading(false);
  };

  const handleDelete = async () => {
    if (!currentEditingEntry || !confirm('정말로 이 일기를 삭제하시겠습니까?')) return;

    setLoading(true);
    const { error } = await supabase
      .from('diary_entries')
      .delete()
      .eq('id', currentEditingEntry.id);

    if (error) {
      console.error('일기 삭제 오류:', error);
      alert('일기 삭제에 실패했습니다.');
    } else {
      alert('일기가 성공적으로 삭제되었습니다!');
      if (onDeleteSuccess) onDeleteSuccess();
    }
    setLoading(false);
  };

  if (!selectedDate) return null;

  return (
    <div className="fixed inset-0 bg-stone-900 bg-opacity-70 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-2xl transform scale-100 transition-transform duration-300">
        <h2 className="text-3xl font-extrabold text-stone-700 mb-6 text-center">
          {selectedDate.toLocaleDateString()} {' '}
          {currentView === 'list' ? '일기 목록' : (currentEditingEntry ? (viewMode === 'view' ? '일기 보기' : '일기 편집') : '새 일기 작성')}
        </h2>

        {currentView === 'list' && initialEntries.length > 0 ? (
          <div>
            <ul className="space-y-3 mb-6">
              {initialEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="p-4 border border-stone-200 rounded-lg cursor-pointer hover:bg-stone-100 flex justify-between items-center transition-colors duration-200"
                  onClick={() => {
                    setCurrentEditingEntry(entry);
                    setCurrentView('form');
                    // onEditEntryClick 호출은 그대로 유지 (부모 컴포넌트에서 추가 로직이 있을 수 있음)
                    if (onEditEntryClick) onEditEntryClick(entry);
                    setViewMode('view'); // 일기 목록에서 항목 클릭 시 보기 모드
                  }}
                >
                  <span className="font-medium text-stone-700">{entry.title || '제목 없음'}</span>
                  <span className="text-sm text-stone-500">{new Date(entry.created_at).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex justify-end space-x-4">
              <button
                type="button"
                onClick={() => {
                  setCurrentEditingEntry(null);
                  setCurrentView('form');
                  setViewMode('edit'); // 새 일기 작성 버튼 클릭 시 편집 모드
                }}
                className="px-5 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200"
              >
                새 일기 작성
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100 focus:outline-none focus:ring-4 focus:ring-stone-200 transition-colors duration-200"
              >
                닫기
              </button>
            </div>
          </div>
        ) : (
          viewMode === 'view' ? (
            <div className="space-y-6 text-stone-700">
              <h3 className="text-2xl font-bold mb-4">{currentEditingEntry?.title || '제목 없음'}</h3>
              <p className="text-sm text-stone-600 mb-2">
                날짜: {currentEditingEntry?.date ? new Date(currentEditingEntry.date).toLocaleDateString() : 'N/A'}
              </p>
              {currentEditingEntry?.emotion && (
                <p className="text-sm text-stone-600 mb-2">감정: {currentEditingEntry.emotion}</p>
              )}
              {currentEditingEntry?.address && (
                <p className="text-sm text-stone-600 mb-2">위치: {currentEditingEntry.address}</p>
              )}
              <div className="prose max-w-none text-base leading-relaxed">
                <p>{currentEditingEntry?.content || '내용 없음'}</p>
              </div>
              {(currentEditingEntry?.photos && currentEditingEntry.photos.length > 0) && (
                <div className="flex flex-wrap gap-3 mt-4">
                  {currentEditingEntry.photos.map((photoUrl: string, index: number) => (
                    <img key={index} src={photoUrl} alt="일기 사진" className="w-32 h-32 object-cover rounded-lg shadow-sm" />
                  ))}
                </div>
              )}
              <div className="flex justify-end space-x-4 mt-8">
                <button
                  type="button"
                  onClick={() => setViewMode('edit')}
                  className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 text-lg"
                >
                  편집
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100 focus:outline-none focus:ring-4 focus:ring-stone-200 transition-colors duration-200 text-lg"
                >
                  닫기
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="title" className="block text-base font-semibold text-stone-700 mb-2">제목</label>
                <input
                  type="text"
                  id="title"
                  className="mt-1 block w-full border border-stone-300 rounded-lg shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="content" className="block text-base font-semibold text-stone-700 mb-2">내용</label>
                <textarea
                  id="content"
                  rows={6}
                  className="mt-1 block w-full border border-stone-300 rounded-lg shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                ></textarea>
              </div>

              <div>
                <label className="block text-base font-semibold text-stone-700 mb-2">사진 첨부</label>
                <div
                  {...getRootProps()}
                  className="border-2 border-dashed border-stone-300 rounded-lg p-8 text-center cursor-pointer hover:border-stone-400 transition-colors duration-200"
                >
                  <input {...getInputProps()} />
                  {isDragActive ? (
                    <p className="text-lg text-indigo-600">여기에 파일을 놓으세요...</p>
                  ) : (
                    <p className="text-lg text-stone-500">여기를 클릭하거나 파일을 끌어다 놓으세요</p>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  {files.map((file, index) => (
                    <div key={index} className="relative flex items-center bg-stone-100 p-3 rounded-lg shadow-sm">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="h-20 w-20 object-cover rounded-lg mr-3 shadow-sm"
                      />
                      <span className="text-sm text-stone-700 mr-3">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(file)}
                        className="text-red-500 hover:text-red-700 focus:outline-none"
                      >
                        X
                      </button>
                    </div>
                  ))}
                  {existingPhotos.map((url: string, index: number) => (
                    <div key={`existing-${index}`} className="relative flex items-center bg-stone-100 p-3 rounded-lg shadow-sm">
                      <img
                        src={url}
                        alt="기존 사진"
                        className="h-20 w-20 object-cover rounded-lg mr-3 shadow-sm"
                      />
                      <span className="text-sm text-stone-700 mr-3">기존 사진</span>
                      <button
                        type="button"
                        onClick={() => removeExistingPhoto(url)}
                        className="text-red-500 hover:text-red-700 focus:outline-none"
                      >
                        X
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="address" className="block text-base font-semibold text-stone-700 mb-2">위치 (주소, 선택 사항)</label>
                <input
                  type="text"
                  id="address"
                  className="mt-1 block w-full border border-stone-300 rounded-lg shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="예: 서울시 강남구 테헤란로 123"
                />
              </div>

              <div>
                <label htmlFor="emotion" className="block text-base font-semibold text-stone-700 mb-2">감정 (선택 사항)</label>
                <select
                  id="emotion"
                  className="mt-1 block w-full border border-stone-300 rounded-lg shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value)}
                >
                  <option value="">선택하세요</option>
                  <option value="Happy">행복</option>
                  <option value="Sad">슬픔</option>
                  <option value="Tired">피곤</option>
                  <option value="Excited">신남</option>
                  <option value="Calm">평온</option>
                  <option value="Anxious">불안</option>
                  <option value="Angry">분노</option>
                  <option value="Neutral">보통</option>
                </select>
              </div>

              <div className="flex justify-end space-x-4 mt-6">
                {currentEditingEntry && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={loading}
                    className="px-6 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-300 transition-all duration-200 text-lg disabled:opacity-50"
                  >
                    삭제
                  </button>
                )}
                {currentEditingEntry && (
                  <button
                    type="button"
                    onClick={() => setViewMode('view')}
                    className="px-6 py-3 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100 focus:outline-none focus:ring-4 focus:ring-stone-200 transition-colors duration-200 text-lg"
                  >
                    보기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (initialEntries.length > 0 && !currentEditingEntry) {
                      setCurrentView('list');
                    } else {
                      onClose();
                    }
                  }}
                  className="px-6 py-3 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100 focus:outline-none focus:ring-4 focus:ring-stone-200 transition-colors duration-200 text-lg"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 text-lg disabled:opacity-50"
                >
                  {loading ? '저장 중...' : (currentEditingEntry ? '업데이트' : '저장')}
                </button>
              </div>
            </form>
          )
        )}
      </div>
    </div>
  );
}
