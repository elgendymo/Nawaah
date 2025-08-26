#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Production Supabase credentials
const supabaseUrl = 'https://nkeemueclpczpbspioib.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5rZWVtdWVjbHBjenBic3Bpb2liIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1Mzk3ODYzMiwiZXhwIjoyMDY5NTU0NjMyfQ.UsjxczzZKoUQBjjGEAfd_ekUUCl_iaM2yC2L1tuvdoE';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function fixSchema() {
  console.log('🔧 Fixing database schema to establish proper relationships...\n');

  try {
    // Read the schema fix SQL
    const schemaFixSql = fs.readFileSync('/Users/moel-gendy/IdeaProjects/Nawaah/fix-matches-schema.sql', 'utf8');

    console.log('📊 Applying schema fixes...');

    // Execute the schema fix
    const {error } = await supabase.rpc('exec_sql', { sql: schemaFixSql });

    if (error) {
      console.error('❌ Schema fix failed:', error.message);

      // Try alternative approach - execute parts separately
      console.log('🔄 Trying alternative approach...');

      // Just try to add the foreign key constraints
      const constraintSql = `
        -- Add foreign key constraints if they don't exist
        DO $$
        BEGIN
          -- Add seeker foreign key
          IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                         WHERE constraint_name = 'fk_matches_seeker' AND table_name = 'matches') THEN
            ALTER TABLE matches 
              ADD CONSTRAINT fk_matches_seeker 
              FOREIGN KEY (seeker_id) REFERENCES public.profiles(userId) ON DELETE CASCADE;
          END IF;
          
          -- Add candidate foreign key  
          IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                         WHERE constraint_name = 'fk_matches_candidate' AND table_name = 'matches') THEN
            ALTER TABLE matches 
              ADD CONSTRAINT fk_matches_candidate 
              FOREIGN KEY (candidate_id) REFERENCES public.profiles(userId) ON DELETE CASCADE;
          END IF;
        END$$;
      `;

      const { error: constraintError } = await supabase.rpc('exec_sql', { sql: constraintSql });

      if (constraintError) {
        console.error('❌ Constraint addition failed:', constraintError.message);
      } else {
        console.log('✅ Foreign key constraints added successfully');
      }
    } else {
      console.log('✅ Schema fix applied successfully');
    }

    // Verify the relationships exist
    console.log('\n🔍 Verifying relationships...');

    const { data: constraints, error: constraintError } = await supabase
      .from('information_schema.table_constraints')
      .select('*')
      .eq('table_name', 'matches')
      .eq('constraint_type', 'FOREIGN KEY');

    if (constraintError) {
      console.log('⚠️  Could not verify constraints:', constraintError.message);
    } else {
      console.log('📋 Found foreign key constraints:', constraints?.length || 0);
    }

  } catch (error) {
    console.error('❌ Error fixing schema:', error.message);
  }
}

async function insertTestMatch() {
  console.log('\n🎯 Inserting test match...');

  try {
    // Insert a test match using the correct column names
    const { data, error } = await supabase
      .from('matches')
      .insert({
        seeker_id: '1737d99a-b654-4a3e-941f-0d5f2844b9f0', // Israa
        candidate_id: 'c94073cf-c4de-46fb-8f1e-a78a7a746782', // Beso
        score: 85,
        match_round: Math.floor(Date.now() / 1000),
        triggered_by: 'manual_test',
        status: 'PENDING_REVIEW'
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') { // Unique violation
        console.log('✅ Test match already exists');

        // Update existing match
        const { data: updateData, error: updateError } = await supabase
          .from('matches')
          .update({
            score: 85,
            triggered_by: 'manual_test_update',
            updated_at: new Date().toISOString()
          })
          .eq('seeker_id', '1737d99a-b654-4a3e-941f-0d5f2844b9f0')
          .eq('candidate_id', 'c94073cf-c4de-46fb-8f1e-a78a7a746782')
          .select()
          .single();

        if (updateError) {
          console.error('❌ Error updating match:', updateError.message);
        } else {
          console.log('✅ Test match updated successfully:', updateData.id);
        }
      } else {
        console.error('❌ Error inserting test match:', error.message);
        console.error('Error details:', error);
      }
    } else {
      console.log('✅ Test match inserted successfully:', data.id);
    }

  } catch (error) {
    console.error('❌ Error in insertTestMatch:', error.message);
  }
}

async function verifyMatches() {
  console.log('\n🔍 Verifying matches in database...');

  try {
    // Get matches with profile information
    const { data: matches, error } = await supabase
      .from('matches')
      .select(`
        id,
        score,
        seeker_id,
        candidate_id,
        created_at,
        seeker:profiles!matches_seeker_id_fkey(firstName, lastName, gender),
        candidate:profiles!matches_candidate_id_fkey(firstName, lastName, gender)
      `)
      .limit(10);

    if (error) {
      console.error('❌ Error getting matches:', error.message);
      console.error('This suggests the foreign key relationships are not properly established');

      // Try a simpler query
      const { data: simpleMatches, error: simpleError } = await supabase
        .from('matches')
        .select('id, seeker_id, candidate_id, score, created_at')
        .limit(5);

      if (simpleError) {
        console.error('❌ Even simple match query failed:', simpleError.message);
      } else {
        console.log('📊 Found matches (without joins):', simpleMatches?.length || 0);
        if (simpleMatches && simpleMatches.length > 0) {
          simpleMatches.forEach((match, index) => {
            console.log(`  ${index + 1}. Match ${match.id}: ${match.seeker_id} -> ${match.candidate_id} (${match.score}%)`);
          });
        }
      }
    } else {
      console.log('✅ Matches with relationships found:', matches?.length || 0);
      if (matches && matches.length > 0) {
        matches.forEach((match, index) => {
          const seekerName = match.seeker ? `${match.seeker.firstName} ${match.seeker.lastName}` : 'Unknown';
          const candidateName = match.candidate ? `${match.candidate.firstName} ${match.candidate.lastName}` : 'Unknown';
          console.log(`  ${index + 1}. ${seekerName} -> ${candidateName} (${match.score}%)`);
        });
      }
    }

  } catch (error) {
    console.error('❌ Error verifying matches:', error.message);
  }
}

async function runBackfillAfterFix() {
  console.log('\n🚀 Running backfill after schema fix...');

  const https = require('https');

  return new Promise((resolve, reject) => {
    const config = {
      hostname: 'nawaah.vercel.app',
      port: 443,
      path: '/api/admin/backfill-matches',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': 'dev-admin-key-not-secure'
      }
    };

    const payload = {
      communityPoolId: "9dffdf5d-dd81-4cf1-acb9-18efcbbaac8e",
      seekerIds: [
        "1737d99a-b654-4a3e-941f-0d5f2844b9f0", // Israa (female)
        "c94073cf-c4de-46fb-8f1e-a78a7a746782", // Beso (male)
        "d19b9ddf-5212-459c-9ec2-fb16e236c7d2", // Ahmed (male)
        "4ec9900c-faa0-41dd-ae50-a4c3ec1e801e", // Samy (male)
        "283f37a4-4287-4a83-b509-6951fb89c414"  // Mohamed (male)
      ],
      dryRun: false,
      matchRound: Math.floor(Date.now() / 1000)
    };

    const requestBody = JSON.stringify(payload);
    config.headers['Content-Length'] = Buffer.byteLength(requestBody);

    const req = https.request(config, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log(`Backfill status: ${res.statusCode}`);
        try {
          const response = JSON.parse(data);
          console.log('Backfill response:', JSON.stringify(response, null, 2));
          resolve(response);
        } catch (error) {
          console.log('Raw response:', data);
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.error('Backfill request failed:', error.message);
      reject(error);
    });

    req.write(requestBody);
    req.end();
  });
}

async function main() {
  try {
    console.log('🎯 Starting comprehensive schema fix and backfill...\n');

    // Step 1: Fix schema
    await fixSchema();

    // Step 2: Insert test match
    await insertTestMatch();

    // Step 3: Verify matches work
    await verifyMatches();

    // Step 4: Run backfill
    await runBackfillAfterFix();

    // Step 5: Final verification
    await verifyMatches();

    console.log('\n🎉 Schema fix and backfill completed!');
    console.log('💡 You should now be able to see matches in the UI');

  } catch (error) {
    console.error('❌ Process failed:', error.message);
    process.exit(1);
  }
}

main();
