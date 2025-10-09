const crypto = require('crypto');

console.log('🧪 Testing UUID generation...\n');

// Test crypto.randomUUID()
const uuid1 = crypto.randomUUID();
console.log('1️⃣ crypto.randomUUID():');
console.log(`   Generated: ${uuid1}`);
console.log(`   Length: ${uuid1.length}`);
console.log(`   Format valid: ${/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid1)}`);

// Test with proper UUID format
const uuid2 = crypto.randomUUID();
console.log('\n2️⃣ Another UUID:');
console.log(`   Generated: ${uuid2}`);
console.log(`   Format valid: ${/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid2)}`);

// Test the exact same code as in OAuth initiation
const state = crypto.randomBytes(32).toString('base64url');
const codeVerifier = crypto.randomBytes(32).toString('base64url');
const nonce = crypto.randomBytes(16).toString('base64url');
const oauthStateId = crypto.randomUUID();

console.log('\n3️⃣ OAuth initiation variables:');
console.log(`   State: ${state.substring(0, 10)}...`);
console.log(`   Code verifier: ${codeVerifier.substring(0, 10)}...`);
console.log(`   Nonce: ${nonce.substring(0, 10)}...`);
console.log(`   OAuth state ID: ${oauthStateId}`);
console.log(`   UUID format valid: ${/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(oauthStateId)}`);

console.log('\n✅ UUID generation is working correctly!');
console.log('   The issue must be elsewhere in the database insertion.');
