'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../services/apiClient';

interface MathCaptchaProps {
  onVerify: (token: string | null) => void;
}

export function MathCaptcha({ onVerify }: MathCaptchaProps) {
  const [challenge, setChallenge] = useState<{ token: string; image1: string; operator: string; image2: string } | null>(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);

  const loadChallenge = useCallback(async () => {
    setAnswer('');
    setError('');
    setVerified(false);
    onVerify(null);
    try {
      // Call CAPTCHA service directly (GET /captcha is public, no auth needed)
      const captchaUrl = process.env.NEXT_PUBLIC_CAPTCHA_API_URL;
      let data: any;
      if (captchaUrl) {
        const res = await fetch(`${captchaUrl}/captcha`);
        data = await res.json();
      } else {
        // Fallback to backend proxy
        data = await apiClient.get<any>('/captcha');
      }
      setChallenge(data);
    } catch {
      setError('Failed to load CAPTCHA');
    }
  }, [onVerify]);

  useEffect(() => { loadChallenge(); }, [loadChallenge]);

  const handleVerify = async () => {
    if (!challenge || !answer.trim()) return;
    setLoading(true);
    setError('');
    try {
      const captchaUrl = process.env.NEXT_PUBLIC_CAPTCHA_API_URL;
      let result: { valid: boolean; reason?: string };
      if (captchaUrl) {
        const res = await fetch(`${captchaUrl}/captcha/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: challenge.token, answer: parseInt(answer, 10) }),
        });
        result = await res.json();
      } else {
        result = await apiClient.post<{ valid: boolean; reason?: string }>('/captcha/verify', {
          token: challenge.token,
          answer: parseInt(answer, 10),
        });
      }
      if (result.valid) {
        setVerified(true);
        onVerify(challenge.token + ':' + answer);
      } else {
        setError(result.reason || 'Incorrect answer');
        loadChallenge();
      }
    } catch {
      setError('Verification failed');
    } finally {
      setLoading(false);
    }
  };

  if (!challenge) return <div className="text-sm text-gray-400">Loading CAPTCHA...</div>;

  if (verified) {
    return (
      <div className="flex items-center text-green-600 text-sm">
        <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
        CAPTCHA verified
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">Solve to continue</label>
      <div className="flex items-center space-x-2">
        <img src={challenge.image1} alt="number" className="h-10 border border-gray-200 rounded" />
        <span className="text-xl font-bold text-gray-700">{challenge.operator}</span>
        <img src={challenge.image2} alt="number" className="h-10 border border-gray-200 rounded" />
        <span className="text-xl font-bold text-gray-700">=</span>
        <input
          type="number"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
          placeholder="?"
          className="w-20 border border-gray-300 rounded px-2 py-1 text-center text-lg focus:ring-2 focus:ring-blue-500"
          disabled={loading}
        />
        <button
          type="button"
          onClick={handleVerify}
          disabled={!answer || loading}
          className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? '...' : 'Check'}
        </button>
        <button type="button" onClick={loadChallenge} className="text-gray-400 hover:text-gray-600" title="Refresh">
          ↻
        </button>
      </div>
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
