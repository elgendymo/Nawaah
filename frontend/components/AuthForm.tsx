'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { apiClient } from '@/lib/api';
import { Eye, EyeOff, Key, Mail, CheckCircle } from 'lucide-react';
import { useErrorHandler, getErrorMessage } from '@/lib/error-handler';

interface AuthFormData {
  accessCode: string;
  email: string;
}

export function AuthForm() {
  const [step, setStep] = useState<'code' | 'email' | 'login'>('code');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [communityPool, setCommunityPool] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [verifiedAccessCode, setVerifiedAccessCode] = useState(''); // Store verified access code

  const router = useRouter();
  const { handleError } = useErrorHandler();

  const { register, handleSubmit, formState: { errors }, getValues, reset } = useForm<AuthFormData>();

  const handleVerifyCode = async (data: { accessCode: string }) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await apiClient.verifyAccessCode(data.accessCode);
      if (response.valid) {
        const poolName = (response.communityPool as { name?: string } | undefined)?.name;
        setCommunityPool(poolName || 'Community Pool');
        setVerifiedAccessCode(data.accessCode); // Store the verified access code
        setStep('email');
        // Don't reset the form completely - just clear any errors
        reset({ accessCode: data.accessCode, email: '' }); // Keep the access code
      } else if ((response as any).code === 'code_already_used_complete') {
        setError('This code was already used. Please sign in with your email.');
      } else {
        setError("That code isn’t recognized. Check with your organizer.");
      }
    } catch (err: unknown) {
      console.error('Access code verification error:', err);
      const error = handleError(err, 'Invalid access code. Please check and try again.');
      if (error.message === 'invalid_code') {
        setError("That code isn’t recognized. Check with your organizer.");
      } else if (error.message === 'code_already_used_complete') {
        setError('This code was already used. Please sign in with your email.');
      } else {
        setError(error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (data: AuthFormData) => {
    setIsLoading(true);
    setError('');

    try {
      // Use the verified access code - it should always be available at this point
      if (!verifiedAccessCode) {
        setError('Access code verification required. Please go back and verify your code.');
        setIsLoading(false);
        return;
      }
      await apiClient.register(verifiedAccessCode, data.email);
      reset();
      router.push('/profile/setup');
    } catch (err: unknown) {
      const error = handleError(err, 'Registration failed');
      if (error.message.includes('already registered')) {
        reset({ accessCode: '', email: data.email });
        setStep('login');
      } else {
        setError(error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (data: { email: string }) => {
    setIsLoading(true);
    setError('');

    try {
      await apiClient.login(data.email);
      // Check profile status and redirect accordingly
      const profileStatus = await apiClient.getProfileStatus();

      if (!profileStatus.hasProfile) {
        router.push('/profile/setup');
      } else if (!profileStatus.isComplete) {
        router.push('/profile/complete');
      } else {
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(err, "We couldn't log you in. Please try again.");
      setError(errorMessage);
    } finally {
      setIsLoading(false);
      reset();
    }
  };

  if (step === 'code') {
    return (
      <section className="max-w-md mx-auto">
        <div className="card">
          <div className="text-center mb-6">
            <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <Key className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Enter Access Code</h2>
            <p className="text-gray-600 mt-2">
              Use an access code to join your community the first time. After that, sign in with your email.
            </p>
          </div>

          <form onSubmit={handleSubmit(handleVerifyCode)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Access Code
              </label>
              <div className="relative">
                <input
                  type={showCode ? 'text' : 'password'}
                  {...register('accessCode', { required: 'Access code is required' })}
                  className="input-field pr-12"
                  placeholder="Enter your access code"
                />
                <button
                  type="button"
                  onClick={() => setShowCode(!showCode)}
                  aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showCode ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.accessCode && (
                <p className="text-red-500 text-sm mt-1">{errors.accessCode.message}</p>
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {isLoading ? 'Verifying...' : 'Verify Code'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (step === 'email') {
    return (
      <section className="max-w-md mx-auto">
        <div className="card">
          <div className="text-center mb-6">
            <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <CheckCircle className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Welcome to</h2>
            <p className="text-emerald-600 font-semibold text-lg">{communityPool}</p>
            <p className="text-gray-600 mt-2">
              Enter your email to create your account
            </p>
          </div>

          <form onSubmit={handleSubmit(handleRegister)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Invalid email address'
                    }
                  })}
                  className="input-field pl-12"
                  placeholder="your.email@example.com"
                />
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              </div>
              {errors.email && (
                <p className="text-red-500 text-sm mt-1">{errors.email.message}</p>
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {isLoading ? 'Creating Account...' : 'Create Account'}
            </button>

            <button
              type="button"
              onClick={() => {
                reset({ accessCode: '', email: '' });
                setVerifiedAccessCode('');
                setStep('code');
              }}
              className="btn-outline w-full"
            >
              Back to Access Code
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (step === 'login') {
    return (
      <section className="max-w-md mx-auto">
        <div className="card">
          <div className="text-center mb-6">
            <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <Mail className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Welcome Back</h2>
            <p className="text-gray-600 mt-2">
              This email is already registered. Please login to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit(handleLogin)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={getValues('email')}
                  readOnly
                  className="input-field pl-12 bg-gray-50"
                />
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {isLoading ? 'Logging In...' : 'Login'}
            </button>

            <button
              type="button"
              onClick={() => {
                reset({ accessCode: '', email: '' });
                setStep('email');
              }}
              className="btn-outline w-full"
            >
              Use Different Email
            </button>
          </form>
        </div>
      </section>
    );
  }

  return null;
}
