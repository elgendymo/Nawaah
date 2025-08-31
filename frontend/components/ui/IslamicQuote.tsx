'use client';

import React, { useState, useEffect } from 'react';
import { IslamicCard } from './IslamicCard';
import { cn } from '@/lib/utils';
import { islamicQuotes } from '@/lib/design/islamic-theme';

interface IslamicQuoteProps {
  className?: string;
  autoRotate?: boolean;
  rotateInterval?: number;
  showSource?: boolean;
  variant?: 'default' | 'minimal' | 'ornate';
}

export const IslamicQuote: React.FC<IslamicQuoteProps> = ({
  className,
  autoRotate = true,
  rotateInterval = 10000, // 10 seconds
  showSource = true,
  variant = 'default',
}) => {
  const [currentQuoteIndex, setCurrentQuoteIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (!autoRotate) return;

    const interval = setInterval(() => {
      setIsVisible(false);
      
      setTimeout(() => {
        setCurrentQuoteIndex((prev) => (prev + 1) % islamicQuotes.length);
        setIsVisible(true);
      }, 300);
    }, rotateInterval);

    return () => clearInterval(interval);
  }, [autoRotate, rotateInterval]);

  const currentQuote = islamicQuotes[currentQuoteIndex];

  const variants = {
    default: 'text-center space-y-4 p-6',
    minimal: 'text-left space-y-2 p-4',
    ornate: 'text-center space-y-6 p-8',
  };

  if (!currentQuote) {
    return null;
  }

  return (
    <IslamicCard
      variant="gradient"
      pattern="arabesque"
      className={cn(
        'transition-all duration-500',
        !isVisible && 'opacity-0 scale-95',
        className
      )}
    >
      <div className={variants[variant]}>
        {/* Arabic Quote */}
        <div
          className={cn(
            'font-arabic text-emerald-800 leading-relaxed arabic-text',
            variant === 'ornate' ? 'text-3xl' : variant === 'minimal' ? 'text-xl' : 'text-2xl'
          )}
          dir="rtl"
        >
          {currentQuote.arabic}
        </div>

        {/* Decorative divider */}
        {variant === 'ornate' && (
          <div className="flex items-center justify-center space-x-2">
            <div className="w-8 h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent" />
            <div className="text-emerald-400 text-sm">❦</div>
            <div className="w-8 h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent" />
          </div>
        )}

        {variant !== 'ornate' && (
          <div className="w-16 h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent mx-auto" />
        )}

        {/* English Translation */}
        <p
          className={cn(
            'text-gray-700 italic leading-relaxed',
            variant === 'ornate' ? 'text-lg' : 'text-base'
          )}
        >
          "{currentQuote.english}"
        </p>

        {/* Source */}
        {showSource && (
          <p
            className={cn(
              'text-emerald-600 font-medium',
              variant === 'minimal' ? 'text-xs' : 'text-sm'
            )}
          >
            — {currentQuote.source}
          </p>
        )}

        {/* Quote indicators for manual navigation */}
        {islamicQuotes.length > 1 && (
          <div className="flex justify-center space-x-2 mt-4">
            {islamicQuotes.map((_, index) => (
              <button
                key={index}
                onClick={() => {
                  setCurrentQuoteIndex(index);
                  setIsVisible(true);
                }}
                className={cn(
                  'w-2 h-2 rounded-full transition-all duration-200',
                  index === currentQuoteIndex
                    ? 'bg-emerald-500 w-6'
                    : 'bg-emerald-200 hover:bg-emerald-300'
                )}
                aria-label={`Go to quote ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </IslamicCard>
  );
};

// Prayer time component
interface PrayerTimesProps {
  className?: string;
  compact?: boolean;
}

export const PrayerTimes: React.FC<PrayerTimesProps> = ({
  className,
  compact = false,
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [nextPrayer, setNextPrayer] = useState<{
    name: string;
    time: string;
    remaining: string;
  } | null>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now);

      // Calculate next prayer (simplified)
      const prayers = [
        { name: 'Fajr', hour: 5, minute: 30 },
        { name: 'Dhuhr', hour: 12, minute: 30 },
        { name: 'Asr', hour: 15, minute: 45 },
        { name: 'Maghrib', hour: 18, minute: 15 },
        { name: 'Isha', hour: 20, minute: 0 },
      ];

      for (const prayer of prayers) {
        const prayerTime = new Date(now);
        prayerTime.setHours(prayer.hour, prayer.minute, 0, 0);

        if (prayerTime > now) {
          const diff = prayerTime.getTime() - now.getTime();
          const hours = Math.floor(diff / (1000 * 60 * 60));
          const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

          setNextPrayer({
            name: prayer.name,
            time: `${prayer.hour.toString().padStart(2, '0')}:${prayer.minute.toString().padStart(2, '0')}`,
            remaining: hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`,
          });
          return;
        }
      }

      // All prayers passed, next is Fajr
      setNextPrayer({
        name: 'Fajr',
        time: '05:30',
        remaining: 'Tomorrow',
      });
    };

    updateTime();
    const interval = setInterval(updateTime, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  if (compact) {
    return (
      <div className={cn('flex items-center gap-2 text-sm', className)}>
        <div className="prayer-indicator">
          <span className="font-medium text-emerald-600">
            {nextPrayer?.name}
          </span>
          <span className="text-gray-600">
            in {nextPrayer?.remaining}
          </span>
        </div>
      </div>
    );
  }

  return (
    <IslamicCard
      variant="bordered"
      pattern="geometric"
      className={cn('p-4', className)}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-emerald-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="font-semibold text-gray-900">Prayer Times</h3>
        </div>

        {nextPrayer && (
          <div className="bg-emerald-50 rounded-lg p-3">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium text-emerald-800">
                  Next: {nextPrayer.name}
                </p>
                <p className="text-sm text-emerald-600">
                  {nextPrayer.time}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-emerald-600">in</p>
                <p className="font-semibold text-emerald-800">
                  {nextPrayer.remaining}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="text-center text-xs text-gray-500 mt-3">
          {currentTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          })}
        </div>
      </div>
    </IslamicCard>
  );
};

// Islamic greeting component
interface IslamicGreetingProps {
  username?: string;
  className?: string;
}

export const IslamicGreeting: React.FC<IslamicGreetingProps> = ({
  username,
  className,
}) => {
  const [greeting, setGreeting] = useState('');

  useEffect(() => {
    const getTimeBasedGreeting = () => {
      const hour = new Date().getHours();

      if (hour < 5) return 'May your night be peaceful';
      if (hour < 12) return 'Good morning, may your day be blessed';
      if (hour < 15) return 'Good afternoon, may Allah grant you success';
      if (hour < 18) return 'Good afternoon, may your evening be serene';
      if (hour < 21) return 'Good evening, may you find tranquility';
      return 'May your night be peaceful';
    };

    setGreeting(getTimeBasedGreeting());
  }, []);

  return (
    <div className={cn('space-y-1', className)}>
      <h2 className="text-2xl font-heading text-gradient-islamic">
        Assalamu Alaikum{username ? `, ${username}` : ''}
      </h2>
      <p className="text-gray-600 text-sm">{greeting}</p>
    </div>
  );
};