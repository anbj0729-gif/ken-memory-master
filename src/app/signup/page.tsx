'use client';

import { useState } from 'react';
import { supabase } from '@/utils/supabase';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const { error } = await supabase.auth.signUp({ email, password });

    if (error) {
      if (error.message.includes('User already registered')) {
        setMessage('이미 가입된 이메일입니다. 로그인해주세요.');
      } else {
        setMessage(error.message);
      }
    } else {
      setMessage('회원가입 성공! 이메일을 확인하여 계정을 활성화해주세요.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-lg">
        <h2 className="text-4xl font-extrabold text-stone-700 mb-8 text-center">
          회원가입
        </h2>

        <form className="space-y-6" onSubmit={handleSignup}>
          <div>
            <label htmlFor="email" className="block text-base font-semibold text-stone-700 mb-2">
              이메일 주소
            </label>
            <div className="mt-1">
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-lg border border-stone-300 shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-base font-semibold text-stone-700 mb-2">
                비밀번호
              </label>
            </div>
            <div className="mt-1">
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded-lg border border-stone-300 shadow-sm p-3 text-base text-stone-700 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="w-full px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 transition-all duration-200 text-lg"
            >
              {loading ? '회원가입 중...' : '회원가입'}
            </button>
          </div>
        </form>

        {message && <p className="mt-6 text-center text-base text-red-600">{message}</p>}

        <p className="mt-10 text-center text-base text-stone-600">
          이미 회원이신가요?{' '}
          <a href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 transition-colors duration-200">
            로그인
          </a>
        </p>
      </div>
    </div>
  );
}
