const fetch = require('node-fetch');

// Test configuration
const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'testpassword123';

let authToken = '';
let userId = '';

// Helper function to make API requests
async function apiRequest(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  const data = await response.json();
  
  console.log(`${options.method || 'GET'} ${endpoint} - ${response.status}`);
  if (!response.ok) {
    console.error('Error:', data);
  }
  
  return { response, data };
}

// Test functions
async function testLogin() {
  console.log('\n🔐 Testing Login...');
  
  const { data } = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: TEST_EMAIL,
      password: TEST_PASSWORD
    })
  });

  if (data.token) {
    authToken = data.token;
    userId = data.user?.id;
    console.log('✅ Login successful');
    console.log('User ID:', userId);
  } else {
    console.log('❌ Login failed');
    throw new Error('Login failed');
  }
}

async function testGetProfile() {
  console.log('\n📋 Testing Get Profile...');
  
  const { data } = await apiRequest('/api/profile');
  
  if (data.id) {
    console.log('✅ Get profile successful');
    console.log('Profile data:', JSON.stringify(data, null, 2));
  } else {
    console.log('❌ Get profile failed');
  }
}

async function testUpdateProfile() {
  console.log('\n✏️ Testing Update Profile...');
  
  const profileData = {
    firstName: 'John',
    lastName: 'Doe',
    bio: 'Test bio for profile update',
    location: 'New York, NY',
    timezone: 'America/New_York',
    availability: 'available',
    jobTitle: 'Software Developer',
    company: 'Test Company',
    industry: 'Technology',
    experienceYears: 5,
    interests: ['Technology', 'Business', 'Testing'],
    skills: ['JavaScript', 'Node.js', 'Testing'],
    socialMedia: {
      twitter: 'https://twitter.com/testuser',
      linkedin: 'https://linkedin.com/in/testuser',
      github: 'https://github.com/testuser'
    },
    profileVisibility: 'public',
    emailNotifications: true,
    smsNotifications: false,
    marketingEmails: true
  };

  const { data } = await apiRequest('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  });

  if (data.message === 'Profile updated successfully') {
    console.log('✅ Update profile successful');
    console.log('Updated profile:', JSON.stringify(data.profile, null, 2));
  } else {
    console.log('❌ Update profile failed');
  }
}

async function testUpdateSocialMedia() {
  console.log('\n📱 Testing Update Social Media...');
  
  const socialData = {
    twitter: 'https://twitter.com/updateduser',
    instagram: 'https://instagram.com/updateduser',
    linkedin: 'https://linkedin.com/in/updateduser',
    github: 'https://github.com/updateduser',
    website: 'https://updateduser.com'
  };

  const { data } = await apiRequest('/api/profile/social', {
    method: 'PATCH',
    body: JSON.stringify(socialData)
  });

  if (data.message === 'Social media updated successfully') {
    console.log('✅ Update social media successful');
    console.log('Social media:', JSON.stringify(data.socialMedia, null, 2));
  } else {
    console.log('❌ Update social media failed');
  }
}

async function testUpdateInterests() {
  console.log('\n🎯 Testing Update Interests...');
  
  const interestsData = {
    interests: ['Technology', 'AI', 'Machine Learning', 'NFC', 'Analytics']
  };

  const { data } = await apiRequest('/api/profile/interests', {
    method: 'PATCH',
    body: JSON.stringify(interestsData)
  });

  if (data.message === 'Interests updated successfully') {
    console.log('✅ Update interests successful');
    console.log('Interests:', JSON.stringify(data.interests, null, 2));
  } else {
    console.log('❌ Update interests failed');
  }
}

async function testUpdateSkills() {
  console.log('\n🛠️ Testing Update Skills...');
  
  const skillsData = {
    skills: ['JavaScript', 'React', 'Node.js', 'PostgreSQL', 'AWS', 'Docker']
  };

  const { data } = await apiRequest('/api/profile/skills', {
    method: 'PATCH',
    body: JSON.stringify(skillsData)
  });

  if (data.message === 'Skills updated successfully') {
    console.log('✅ Update skills successful');
    console.log('Skills:', JSON.stringify(data.skills, null, 2));
  } else {
    console.log('❌ Update skills failed');
  }
}

async function testUpdateSettings() {
  console.log('\n⚙️ Testing Update Settings...');
  
  const settingsData = {
    profileVisibility: 'private',
    emailNotifications: false,
    smsNotifications: true,
    marketingEmails: false
  };

  const { data } = await apiRequest('/api/profile/settings', {
    method: 'PATCH',
    body: JSON.stringify(settingsData)
  });

  if (data.message === 'Settings updated successfully') {
    console.log('✅ Update settings successful');
    console.log('Settings:', JSON.stringify(data.settings, null, 2));
  } else {
    console.log('❌ Update settings failed');
  }
}

// Note: Public profile test removed - users can only access their own profile

async function testValidationErrors() {
  console.log('\n🚨 Testing Validation Errors...');
  
  // Test invalid data
  const invalidData = {
    firstName: '', // Empty string should fail
    lastName: 'A'.repeat(100), // Too long
    phone: 'invalid-phone', // Invalid format
    bio: 'A'.repeat(600), // Too long
    interests: Array(25).fill('test'), // Too many interests
    skills: Array(35).fill('test'), // Too many skills
    availability: 'invalid-status', // Invalid enum
    profileVisibility: 'invalid-visibility' // Invalid enum
  };

  const { data } = await apiRequest('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(invalidData)
  });

  if (data.error === 'Validation failed') {
    console.log('✅ Validation errors caught successfully');
    console.log('Validation errors:', JSON.stringify(data.details, null, 2));
  } else {
    console.log('❌ Validation should have failed');
  }
}

async function testUnauthorizedAccess() {
  console.log('\n🔒 Testing Unauthorized Access...');
  
  // Test without token
  const { data } = await apiRequest('/api/profile', {
    headers: {} // No Authorization header
  });

  if (data.error === 'User not authenticated') {
    console.log('✅ Unauthorized access properly blocked');
  } else {
    console.log('❌ Unauthorized access should have been blocked');
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Profile API Tests...');
  console.log('Base URL:', BASE_URL);
  console.log('Test Email:', TEST_EMAIL);

  try {
    await testLogin();
    await testGetProfile();
    await testUpdateProfile();
    await testUpdateSocialMedia();
    await testUpdateInterests();
    await testUpdateSkills();
    await testUpdateSettings();
    await testValidationErrors();
    await testUnauthorizedAccess();
    
    console.log('\n🎉 All tests completed!');
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests();
}

module.exports = {
  runTests,
  testLogin,
  testGetProfile,
  testUpdateProfile,
  testUpdateSocialMedia,
  testUpdateInterests,
  testUpdateSkills,
  testUpdateSettings,
  testValidationErrors,
  testUnauthorizedAccess
};
