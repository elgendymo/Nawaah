import { mapProfilePhase1Enums, validateEnumMappings } from '../lib/server/enumMapper';

describe('Enum Mapper', () => {
  describe('mapProfilePhase1Enums', () => {
    it('should map all client enum values to database enum values', () => {
      const clientPayload = {
        firstName: 'John',
        lastName: 'Doe',
        age: 25,
        city: 'New York',
        gender: 'male',
        bio: 'Test bio',
        willingToRelocate: 'yes',
        prayerFrequency: '5_times',
        hijabView: 'required',
        educationLevel: 'bachelors',
        smokingView: 'never',
        hasChildren: false,
        wantsChildren: true,
      };

      const result = mapProfilePhase1Enums(clientPayload);

      expect(result.gender).toBe('MALE');
      expect(result.willingToRelocate).toBe('YES');
      expect(result.prayerFrequency).toBe('5_TIMES');
      expect(result.hijabView).toBe('REQUIRED');
      expect(result.educationLevel).toBe('BACHELORS');
      expect(result.smokingView).toBe('NEVER');
      
      // Non-enum fields should remain unchanged
      expect(result.firstName).toBe('John');
      expect(result.lastName).toBe('Doe');
      expect(result.age).toBe(25);
      expect(result.city).toBe('New York');
      expect(result.bio).toBe('Test bio');
      expect(result.hasChildren).toBe(false);
      expect(result.wantsChildren).toBe(true);
    });

    it('should handle alternative enum mappings', () => {
      const clientPayload = {
        firstName: 'Jane',
        lastName: 'Smith',
        age: 30,
        city: 'Los Angeles',
        gender: 'female',
        willingToRelocate: 'within_country',
        prayerFrequency: 'five_times_daily',
        hijabView: 'obligatory',
        educationLevel: 'masters',
        smokingView: 'no_preference',
        hasChildren: true,
        wantsChildren: false,
      };

      const result = mapProfilePhase1Enums(clientPayload);

      expect(result.gender).toBe('FEMALE');
      expect(result.willingToRelocate).toBe('MAYBE'); // within_country maps to MAYBE
      expect(result.prayerFrequency).toBe('5_TIMES'); // five_times_daily maps to 5_TIMES
      expect(result.hijabView).toBe('REQUIRED'); // obligatory maps to REQUIRED
      expect(result.educationLevel).toBe('MASTERS');
      expect(result.smokingView).toBe('NEVER'); // no_preference fallback to NEVER
    });

    it('should throw error for invalid enum values', () => {
      const invalidPayload = {
        firstName: 'Test',
        lastName: 'User',
        age: 25,
        city: 'Test City',
        gender: 'invalid_gender',
        willingToRelocate: 'yes',
        prayerFrequency: '5_times',
        hijabView: 'required',
        educationLevel: 'bachelors',
        smokingView: 'never',
        hasChildren: false,
        wantsChildren: true,
      };

      expect(() => mapProfilePhase1Enums(invalidPayload)).toThrow('Unsupported gender value');
    });
  });

  describe('validateEnumMappings', () => {
    it('should return valid for correct enum values', () => {
      const validPayload = {
        firstName: 'John',
        lastName: 'Doe',
        age: 25,
        city: 'New York',
        gender: 'male',
        willingToRelocate: 'yes',
        prayerFrequency: '5_times',
        hijabView: 'required',
        educationLevel: 'bachelors',
        smokingView: 'never',
        hasChildren: false,
        wantsChildren: true,
      };

      const result = validateEnumMappings(validPayload);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should return invalid with errors for incorrect enum values', () => {
      const invalidPayload = {
        firstName: 'John',
        lastName: 'Doe',
        age: 25,
        city: 'New York',
        gender: 'invalid_gender',
        willingToRelocate: 'invalid_relocation',
        prayerFrequency: '5_times',
        hijabView: 'required',
        educationLevel: 'bachelors',
        smokingView: 'never',
        hasChildren: false,
        wantsChildren: true,
      };

      const result = validateEnumMappings(invalidPayload);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('gender');
      expect(result.errors[1]).toContain('willingToRelocate');
    });
  });
});