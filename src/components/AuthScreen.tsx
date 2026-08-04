import { useState } from 'react';
import { Icon } from './Icon';

interface AuthScreenProps {
  onLogin: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  onSignup: (
    fullName: string,
    age: number,
    username: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
}

type Mode = 'login' | 'signup';

export function AuthScreen({ onLogin, onSignup }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetFields = () => {
    setFullName('');
    setAge('');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setError(null);
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    resetFields();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'login'
        ? await onLogin(username, password)
        : await onSignup(fullName, Number(age), username, password);
    setSubmitting(false);

    if (!result.success) {
      setError(result.error ?? 'Terjadi kesalahan, coba lagi.');
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-card__brand">
          <Icon name="activity" />
          <h1>Fit Pump Bot</h1>
        </div>
        <p className="auth-card__subtitle">
          {mode === 'login' ? 'Masuk ke akun kamu' : 'Buat akun baru'}
        </p>

        <div className="auth-card__tabs">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab auth-tab--active' : 'auth-tab'}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={mode === 'signup' ? 'auth-tab auth-tab--active' : 'auth-tab'}
            onClick={() => switchMode('signup')}
          >
            Daftar
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <>
              <label className="auth-field">
                <span>Nama Lengkap</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap kamu"
                  required
                />
              </label>
              <label className="auth-field">
                <span>Umur</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Umur kamu"
                  required
                />
              </label>
            </>
          )}

          <label className="auth-field">
            <span>Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              autoCapitalize="none"
              required
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Minimal 6 karakter' : 'Password'}
              required
            />
          </label>

          {mode === 'signup' && (
            <label className="auth-field">
              <span>Konfirmasi Password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password"
                required
              />
            </label>
          )}

          {error && (
            <p className="auth-card__error">
              <Icon name="exclamation-circle-fill" /> {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar'}
          </button>
        </form>

        <p className="auth-card__note">
          <Icon name="shield-lock" /> Akun disimpan lokal di device ini saja (tidak ada
          cloud/server) — cocok untuk berbagi 1 device antar anggota keluarga/teman.
        </p>
      </div>
    </div>
  );
}
