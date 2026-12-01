/**
 * Common validation utilities
 */

/** @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0. */
export const DATE_FORMAT = "YYYY-MM-DD";

/**
 * Check if a string matches the required date format (YYYY-MM-DD)
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validDateFormat(value: string | undefined): boolean {
  if (!value || value.trim() === '') return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

/**
 * Validate a date string and return an error message if invalid
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validateDate(value: string | undefined): string | undefined {
  if (!value || value.trim() === '') return undefined;
  if (!validDateFormat(value)) {
    return `Incorrect date format, please use ${DATE_FORMAT}`;
  }
  return undefined;
}

/**
 * Check if the first date is before the second date
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function before(from: string, to: string): boolean {
  if (!validDateFormat(from) || !validDateFormat(to)) return false;
  return new Date(from) < new Date(to);
}

/**
 * Check if two dates form a valid range (both valid and first before second)
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validRange(from: string | undefined, to: string | undefined): boolean {
  if (!from || !to || !validDateFormat(from) || !validDateFormat(to)) return false;
  return before(from, to);
}

/**
 * Email validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validEmail(email: string | undefined): boolean {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Password strength validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validatePassword(password: string | undefined): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!password) {
    errors.push('Password is required');
    return { isValid: false, errors };
  }

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * URL validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Phone number validation (simple)
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function validPhone(phone: string | undefined): boolean {
  if (!phone) return false;
  const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
  return phoneRegex.test(phone);
}

/**
 * Required field validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function required(value: any): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/**
 * Min/max length validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function minLength(value: string | undefined, min: number): boolean {
  return (value?.length || 0) >= min;
}

/** @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0. */
export function maxLength(value: string | undefined, max: number): boolean {
  return (value?.length || 0) <= max;
}

/**
 * Numeric validation
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function isNumeric(value: string | undefined): boolean {
  if (!value) return false;
  return !isNaN(Number(value));
}

/** @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0. */
export function minValue(value: string | number | undefined, min: number): boolean {
  const num = typeof value === 'string' ? Number(value) : value;
  return num !== undefined && num >= min;
}

/** @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0. */
export function maxValue(value: string | number | undefined, max: number): boolean {
  const num = typeof value === 'string' ? Number(value) : value;
  return num !== undefined && num <= max;
}

/**
 * Generic validator function type
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export type Validator<T = any> = (value: T) => boolean | string | { isValid: boolean; errors: string[] };

/**
 * Combine multiple validators
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export function combineValidators<T>(...validators: Validator<T>[]): Validator<T> {
  return (value: T) => {
    const errors: string[] = [];

    for (const validator of validators) {
      const result = validator(value);

      if (result === false) {
        errors.push('Validation failed');
      } else if (typeof result === 'string') {
        errors.push(result);
      } else if (typeof result === 'object' && !result.isValid) {
        errors.push(...result.errors);
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  };
}

/**
 * Common validator presets
 * @beta Experimental. The form validators may move to a separate forms package, or go, in the review before 1.0.
 */
export const validators = {
  required: (message = 'This field is required') => (value: any) =>
    required(value) || message,

  email: (message = 'Please enter a valid email address') => (value: string) =>
    !value || validEmail(value) || message,

  minLength: (min: number, message?: string) => (value: string) =>
    minLength(value, min) || message || `Must be at least ${min} characters`,

  maxLength: (max: number, message?: string) => (value: string) =>
    maxLength(value, max) || message || `Must be no more than ${max} characters`,

  numeric: (message = 'Must be a number') => (value: string) =>
    !value || isNumeric(value) || message,

  url: (message = 'Please enter a valid URL') => (value: string) =>
    !value || validUrl(value) || message,

  phone: (message = 'Please enter a valid phone number') => (value: string) =>
    !value || validPhone(value) || message,

  date: (message = `Please enter a date in ${DATE_FORMAT} format`) => (value: string) =>
    !value || validDateFormat(value) || message
};
