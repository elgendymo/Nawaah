# Nawaah Matching System - Business Logic Guide

## Overview

The Nawaah matching system is the core engine that connects compatible users based on Islamic values, personal preferences, and lifestyle compatibility. This document explains how the system works from a business perspective, including the user journey, matching logic, and technical implementation.

## User Journey & Pre-Matching Flow

### 1. **User Registration & Access**
- Users join through **exclusive access codes** tied to specific community pools
- Each community pool represents a trusted network (mosque, Islamic center, etc.)
- This ensures users are pre-vetted by their local Islamic communities

### 2. **Profile Creation (Two-Phase Process)**

#### **Phase 1: Basic Information**
Users provide essential personal details:
- **Personal Info**: Name, age, city, gender
- **Religious Practice**: Prayer frequency, hijab views
- **Lifestyle**: Education level, smoking views, children status
- **Flexibility**: Willingness to relocate for marriage

#### **Phase 2: Compatibility Priorities**
Users rank what matters most to them (1-5 scale):
- **Deen (Faith)**: Religious compatibility importance
- **Family**: Family-related factors importance  
- **Career**: Professional/educational compatibility
- **Financial Stability**: Economic factors importance
- **Lifestyle**: Daily life compatibility importance

### 3. **Partner Preferences**
Users specify their preferences for a potential spouse:
- **Deal-breakers**: Non-negotiable requirements (smoking, children, etc.)
- **Acceptable ranges**: Age preferences, education levels
- **Geographic preferences**: Cities, relocation flexibility
- **Importance overrides**: Can emphasize specific traits as CRITICAL or downgrade others

## The Matching Algorithm (Business Logic)

### **Core Principle: Multi-Factor Compatibility Assessment**

The system evaluates compatibility across **6 key dimensions**:

1. **🕌 Religious Compatibility (Prayer Frequency)**
   - Perfect match: Same prayer frequency
   - Good match: Similar commitment levels (5x daily ↔ regularly)
   - Poor match: Very different levels (5x daily ↔ rarely)

2. **👶 Children & Family Planning**
   - Current children status compatibility
   - Future children desires alignment
   - Critical for long-term relationship success

3. **🚭 Lifestyle Choices (Smoking)**
   - Zero tolerance for mismatches when either party cares highly
   - Recognizes this as a major lifestyle incompatibility

4. **🎓 Educational Background**
   - Similar education levels preferred
   - Accounts for different paths (vocational vs. academic)

5. **🏠 Geographic Compatibility**
   - Same city = perfect match
   - Different cities + relocation flexibility = good match
   - No flexibility = potential barrier

6. **📅 Age Compatibility**
   - Small age gaps preferred
   - Large gaps (15+ years) significantly reduce compatibility

### **Smart Weighting System**

The system uses **two-sided importance weighting**:
- Both users' priorities are considered
- The person who cares LESS about a factor determines its weight
- This ensures balanced relationships where both are satisfied

**Example**: If Sarah ranks career as very important (5/5) but Ahmed ranks it low (2/5), career compatibility gets moderate weight (2/5) in their match score.

### **Deal-Breaker Penalties**

When core incompatibilities exist AND either person cares highly:
- **Smoking mismatch**: 60% score reduction
- **Children incompatibility**: 70% score reduction  
- **Prayer frequency mismatch**: 50% score reduction

These penalties reflect real relationship challenges in Islamic marriages.

## Match Quality Categories

The system produces matches in clear categories:

### **🌟 Exceptional Matches (90-100%)**
- Near-perfect compatibility across all dimensions
- Minimal areas of concern
- Strong foundation for marriage

### **✨ Great Matches (75-89%)**  
- High compatibility with minor differences
- Differences in low-priority areas
- Very promising candidates

### **👍 Good Matches (70-74%)**
- Solid compatibility foundation
- Some areas need discussion
- Worth serious consideration

### **❌ Below Threshold (<70%)**
- Significant incompatibilities present  
- Major lifestyle or value differences
- Not recommended for introduction

## Diversity & Selection Logic

To provide variety and prevent showing similar profiles repeatedly:

### **MMR (Maximal Marginal Relevance) Selection**
- Selects the highest-scoring match first
- Subsequent selections balance quality with diversity
- Prevents showing 4 nearly-identical profiles
- Considers age, city, education, and prayer differences

### **Match Rounds**
- Users receive fresh matches periodically
- System tracks previous matches to avoid repetition
- Expands candidate pool over time if needed

## Business Scenarios & Edge Cases

### **High-Demand Scenarios**
- **Limited candidate pool**: System expands search criteria gradually
- **Popular profiles**: Fair distribution across multiple seekers
- **New community pools**: Gradual integration with existing pools

### **Cultural Considerations**
- **Conservative communities**: Higher weight on religious compatibility
- **Professional communities**: Emphasis on education/career alignment  
- **Family-focused communities**: Children compatibility prioritized

### **Edge Cases Handled**
- **Incomplete profiles**: Cannot participate in matching
- **Unrealistic preferences**: System provides feedback on restrictive criteria
- **Geographic constraints**: Balances local preference with relocation flexibility
- **Age preferences**: Validates realistic age ranges

## Success Metrics & Monitoring

### **Quality Indicators**
- **Match acceptance rate**: How often users express interest
- **Conversation conversion**: Matches leading to meaningful dialogue
- **Meeting progression**: Successful in-person introductions
- **Engagement quality**: Marriage announcements from the platform

### **System Health**
- **Pool diversity**: Ensuring variety in each community
- **Algorithm fairness**: Equal opportunity for all user types
- **Performance metrics**: Fast, efficient matching process

---

# Technical Implementation

## Architecture Overview

The matching system consists of four main components working together:

### **1. Database Layer (`/lib/server/database/`)**
- **Production**: Supabase (PostgreSQL) with Row Level Security
- **Development**: SQLite with identical schema
- **Abstraction**: Unified interface for both environments
- **Tables**: profiles, partner_preferences, matches, match_explanations

### **2. Constraint Satisfaction Problem (CSP) Engine (`/lib/matching/csp.ts`)**
```typescript
// Handles hard constraints and deal-breakers
function passesConstraints(candidate: UserProfile, preferences: PartnerPreferences): boolean {
  // Check age range, smoking preferences, children requirements, etc.
  // Returns false immediately if any deal-breaker is violated
}
```

**Purpose**: Eliminates incompatible candidates before expensive scoring
- SQL query generation with parameterized queries (prevents injection)
- Deal-breaker validation (smoking, children, age ranges)
- Geographic constraint checking

### **3. Compatibility Scoring Engine (`/lib/matching/engine.ts`)**

#### **Similarity Functions**
```typescript
// Different similarity calculations for different data types
function simAge(a: number, b: number): number {
  return Math.max(0, 1 - Math.abs(a - b) / 20); // Age similarity with 20-year range
}

function simPrayerFrequency(a: string, b: string): number {
  // Ordered similarity: FIVE_TIMES_DAILY > REGULARLY > SOMETIMES > RARELY
  const prayerOrder = { 'FIVE_TIMES_DAILY': 1.0, 'REGULARLY': 0.75, /* ... */ };
  return 1 - Math.abs(prayerOrder[a] - prayerOrder[b]);
}
```

#### **Weighted Scoring Algorithm**
```typescript
function scorePair(seeker: UserProfile, seekerPrefs: PartnerPreferences, 
                   candidate: UserProfile, candidatePrefs: PartnerPreferences): MatchResult {
  
  // 1. Calculate individual feature similarities (0-1 scale)
  const similarities = { age: simAge(...), prayer: simPrayer(...), /* ... */ };
  
  // 2. Determine importance weights (two-sided: minimum of both users' weights)
  const weights = { age: Math.min(seekerWeight, candidateWeight), /* ... */ };
  
  // 3. Calculate weighted score
  const score = Σ(similarity[i] * weight[i]) / Σ(weight[i]);
  
  // 4. Apply penalty factors for critical mismatches
  let penaltyFactor = 1.0;
  if (similarities.smoking === 0 && (seekerSmokingWeight >= 0.8 || candidateSmokingWeight >= 0.8)) {
    penaltyFactor *= 0.4; // 60% penalty
  }
  
  return { pct: Math.round(score * penaltyFactor * 100), reasons: [...] };
}
```

#### **Reason Generation**
```typescript
function generateReasonNote(feature: Feature, seeker: UserProfile, candidate: UserProfile, similarity: number): string {
  switch (feature) {
    case 'prayerFrequency':
      if (similarity >= 0.9) return `Both have ${seeker.prayerFrequency.toLowerCase()} prayer frequency`;
      if (similarity >= 0.7) return `Similar prayer commitment levels`;
      return `Different prayer frequencies`;
    // ... other cases
  }
}
```

### **4. Diversity Selection (MMR) (`/lib/matching/engine.ts`)**
```typescript
function selectTopWithMMR(candidates: ScoredCandidate[]): MatchCandidate[] {
  const selected = [];
  const lambda = 0.7; // Balance factor between quality and diversity
  
  // First selection: highest score
  selected.push(candidates[0]);
  
  // Subsequent selections: balance score and diversity
  for (let i = 1; i < maxSelections; i++) {
    const scores = candidates.map(c => 
      lambda * c.score + (1 - lambda) * (1 - maxSimilarityToSelected(c, selected))
    );
    selected.push(candidates[argMax(scores)]);
  }
  
  return selected;
}
```

## Performance Optimizations

### **Database Optimization**
- **Indexed queries**: Community pool, completion status, activity status
- **Parameterized queries**: Prevent SQL injection, enable query caching
- **Batch operations**: Process multiple candidates efficiently

### **Algorithm Efficiency**  
- **Early termination**: CSP eliminates incompatible candidates first
- **Cached calculations**: Reuse similarity computations where possible
- **Memory management**: Process candidates in batches for large pools

### **Scalability Considerations**
- **Async processing**: Non-blocking match generation
- **Background jobs**: Batch processing for multiple users
- **Rate limiting**: Prevent system overload
- **Monitoring**: Track performance metrics and bottlenecks

## Testing Strategy

### **Unit Tests**
- **CSP Logic**: All constraint types and edge cases
- **Scoring Engine**: All similarity functions and weighting scenarios  
- **MMR Selection**: Diversity algorithm correctness
- **Database**: CRUD operations and data integrity

### **Integration Tests**
- **End-to-end matching**: Complete workflow with realistic data
- **Performance**: Large dataset handling and response times
- **Error handling**: Database failures, network issues, invalid data

### **Edge Case Testing**
- **Empty candidate pools**: Graceful handling of no matches
- **Extreme preferences**: Unrealistic or conflicting requirements  
- **Data quality**: Missing fields, invalid values, type mismatches
- **Concurrent access**: Multiple users, simultaneous operations

## Security & Privacy

### **Data Protection**
- **Row Level Security**: Users can only see their own data
- **Encrypted connections**: All database communications secured
- **Audit logging**: Track access patterns and system usage

### **Algorithm Fairness**
- **No demographic bias**: Scoring based only on stated preferences
- **Equal opportunity**: All profiles get fair consideration
- **Transparency**: Users understand why matches were suggested

### **Community Isolation**
- **Pool boundaries**: Users only see matches from their community
- **Access control**: Community administrators manage membership
- **Privacy by design**: Minimal data exposure between users

## Monitoring & Analytics

### **System Metrics**
- **Match generation speed**: Average time per candidate evaluation
- **Success rates**: Percentage of matches leading to interest/meetings
- **Algorithm performance**: Distribution of match scores, diversity metrics

### **Business Intelligence**
- **Community health**: Active users, engagement levels per pool
- **Feature usage**: Which preferences matter most to users
- **Quality indicators**: User feedback, relationship outcomes

This technical implementation ensures the business logic is executed efficiently, fairly, and at scale while maintaining the Islamic values and community trust that are central to Nawaah's mission.