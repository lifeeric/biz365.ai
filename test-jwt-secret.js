const jwt = require('jsonwebtoken');

console.log('🔍 Testing JWT Secret...');
console.log('JWT_SECRET from env:', process.env.JWT_SECRET ? 'SET' : 'NOT SET');
console.log('JWT_SECRET length:', process.env.JWT_SECRET ? process.env.JWT_SECRET.length : 0);

try {
  const testPayload = { userId: 'test', email: 'test@test.com', firstName: 'Test', orgId: 'test', role: 'user' };
  const token = jwt.sign(testPayload, process.env.JWT_SECRET || 'fallback-secret', { expiresIn: '1h' });
  console.log('✅ JWT generation successful');
  console.log('Token length:', token.length);
} catch (error) {
  console.error('❌ JWT generation failed:', error.message);
}
