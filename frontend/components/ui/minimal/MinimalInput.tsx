'use client';

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  error?: string;
  helperText?: string;
}

/**
 * MinimalInput - A clean, minimal input component
 * Uses the standard input-field class from globals.css
 * Maintains the original aesthetic from Aug 28, 2025
 */
export const MinimalInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className, id, ...props }, ref) => {
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
    
    return (
      <div>
        {label && (
          <label 
            htmlFor={inputId} 
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'input-field',
            error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : '',
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1 text-sm text-red-600">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  }
);

MinimalInput.displayName = 'MinimalInput';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  error?: string;
  helperText?: string;
}

/**
 * MinimalTextarea - A clean, minimal textarea component
 */
export const MinimalTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className, id, rows = 3, ...props }, ref) => {
    const textareaId = id || `textarea-${Math.random().toString(36).substr(2, 9)}`;
    
    return (
      <div>
        {label && (
          <label 
            htmlFor={textareaId} 
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          className={cn(
            'input-field resize-none',
            error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : '',
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1 text-sm text-red-600">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  }
);

MinimalTextarea.displayName = 'MinimalTextarea';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode;
  error?: string;
  helperText?: string;
  options: [string, string][];
  placeholder?: string;
}

/**
 * MinimalSelect - A clean, minimal select component
 */
export const MinimalSelect = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, options, placeholder, className, id, ...props }, ref) => {
    const selectId = id || `select-${Math.random().toString(36).substr(2, 9)}`;
    
    return (
      <div>
        {label && (
          <label 
            htmlFor={selectId} 
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'input-field',
            error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : '',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        {error && (
          <p className="mt-1 text-sm text-red-600">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  }
);

MinimalSelect.displayName = 'MinimalSelect';

interface FormGroupProps {
  children: ReactNode;
  className?: string;
}

/**
 * FormGroup - Groups form inputs with consistent spacing
 */
export const FormGroup: React.FC<FormGroupProps> = ({ children, className }) => {
  return (
    <div className={cn('space-y-6', className)}>
      {children}
    </div>
  );
};

interface FormSectionProps {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * FormSection - A card wrapper for grouped form fields
 */
export const FormSection: React.FC<FormSectionProps> = ({ 
  title, 
  icon, 
  children, 
  className 
}) => {
  return (
    <div className={cn('card', className)}>
      <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
        {icon && <span className="mr-2 text-emerald-600">{icon}</span>}
        {title}
      </h2>
      <FormGroup>
        {children}
      </FormGroup>
    </div>
  );
};