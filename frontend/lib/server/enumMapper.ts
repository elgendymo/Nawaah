/**
 * Enum mapper utility for normalizing client enum values to database enum values.
 * Handles the mismatch between frontend lowercase values and database uppercase constraints.
 */

export type ClientEnumValue = string;
export type DatabaseEnumValue = string;

interface EnumMapping {
  [clientValue: string]: DatabaseEnumValue;
}

const GENDER_MAPPING: EnumMapping = {
  'male': 'MALE',
  'female': 'FEMALE',
};

const RELOCATION_MAPPING: EnumMapping = {
  'yes': 'YES',
  'no': 'NO',
  'maybe': 'MAYBE',
  'within_country': 'MAYBE', // Special mapping as specified
};

const PRAYER_MAPPING: EnumMapping = {
  '5_times': '5_TIMES',
  'five_times_daily': '5_TIMES', // Alternative mapping as specified
  '4_times': '4_TIMES', 
  '3_times': '3_TIMES',
  '2_times': '2_TIMES',
  '1_time': '1_TIME',
  'irregular': 'IRREGULAR',
  'sometimes': 'IRREGULAR', // Alternative mapping as specified
};

const HIJAB_MAPPING: EnumMapping = {
  'required': 'REQUIRED',
  'obligatory': 'REQUIRED', // Alternative mapping as specified
  'preferred': 'PREFERRED',
  'optional': 'OPTIONAL',
  'personal_choice': 'OPTIONAL', // Alternative mapping as specified
  'not_required': 'NOT_REQUIRED',
  'unimportant': 'NOT_REQUIRED', // Alternative mapping as specified
};

const EDUCATION_MAPPING: EnumMapping = {
  'high_school': 'HIGH_SCHOOL',
  'some_college': 'SOME_COLLEGE',
  'bachelors': 'BACHELORS',
  'masters': 'MASTERS',
  'phd': 'PHD',
  'trade_school': 'TRADE_SCHOOL',
};

const SMOKING_MAPPING: EnumMapping = {
  'never': 'NEVER',
  'rarely': 'RARELY',
  'socially': 'SOCIALLY', 
  'regularly': 'REGULARLY',
  'no_preference': 'NEVER', // Fallback mapping as specified
};

export interface ProfilePhase1Payload {
  firstName: string;
  lastName: string;
  age: number;
  city: string;
  gender: ClientEnumValue;
  bio?: string;
  willingToRelocate: ClientEnumValue;
  prayerFrequency: ClientEnumValue;
  hijabView: ClientEnumValue;
  educationLevel: ClientEnumValue;
  smokingView: ClientEnumValue;
  hasChildren: boolean;
  wantsChildren: boolean;
}

export interface MappedProfilePhase1Payload {
  firstName: string;
  lastName: string;
  age: number;
  city: string;
  gender: DatabaseEnumValue;
  bio?: string;
  willingToRelocate: DatabaseEnumValue;
  prayerFrequency: DatabaseEnumValue;
  hijabView: DatabaseEnumValue;
  educationLevel: DatabaseEnumValue;
  smokingView: DatabaseEnumValue;
  hasChildren: boolean;
  wantsChildren: boolean;
}

/**
 * Maps a client enum value to its database equivalent
 */
function mapEnumValue(
  clientValue: ClientEnumValue, 
  mapping: EnumMapping, 
  fieldName: string
): DatabaseEnumValue {
  if (!clientValue || typeof clientValue !== 'string') {
    throw new Error(`Invalid ${fieldName} value: ${clientValue}`);
  }

  const normalizedValue = clientValue.toLowerCase().trim();
  const mappedValue = mapping[normalizedValue];
  
  if (!mappedValue) {
    throw new Error(
      `Unsupported ${fieldName} value: "${clientValue}". ` +
      `Supported values: ${Object.keys(mapping).join(', ')}`
    );
  }
  
  return mappedValue;
}

/**
 * Maps client enum values to database enum values for Phase 1 profile data
 */
export function mapProfilePhase1Enums(payload: ProfilePhase1Payload): MappedProfilePhase1Payload {
  try {
    return {
      firstName: payload.firstName,
      lastName: payload.lastName,
      age: payload.age,
      city: payload.city,
      bio: payload.bio,
      hasChildren: payload.hasChildren,
      wantsChildren: payload.wantsChildren,
      gender: mapEnumValue(payload.gender, GENDER_MAPPING, 'gender'),
      willingToRelocate: mapEnumValue(payload.willingToRelocate, RELOCATION_MAPPING, 'willingToRelocate'),
      prayerFrequency: mapEnumValue(payload.prayerFrequency, PRAYER_MAPPING, 'prayerFrequency'),
      hijabView: mapEnumValue(payload.hijabView, HIJAB_MAPPING, 'hijabView'),
      educationLevel: mapEnumValue(payload.educationLevel, EDUCATION_MAPPING, 'educationLevel'),
      smokingView: mapEnumValue(payload.smokingView, SMOKING_MAPPING, 'smokingView'),
    };
  } catch (error) {
    throw new Error(`Enum mapping failed: ${(error as Error).message}`);
  }
}

/**
 * Validation helper to check if all required enum mappings are valid
 */
export function validateEnumMappings(payload: ProfilePhase1Payload): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  try {
    mapEnumValue(payload.gender, GENDER_MAPPING, 'gender');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  try {
    mapEnumValue(payload.willingToRelocate, RELOCATION_MAPPING, 'willingToRelocate');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  try {
    mapEnumValue(payload.prayerFrequency, PRAYER_MAPPING, 'prayerFrequency');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  try {
    mapEnumValue(payload.hijabView, HIJAB_MAPPING, 'hijabView');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  try {
    mapEnumValue(payload.educationLevel, EDUCATION_MAPPING, 'educationLevel');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  try {
    mapEnumValue(payload.smokingView, SMOKING_MAPPING, 'smokingView');
  } catch (e) {
    errors.push((e as Error).message);
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}