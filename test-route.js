// Quick test script to verify the route is accessible
const axios = require('axios');

async function testRoute() {
  try {
    console.log('🧪 Testing POST /api/chatspot/messages route...');
    
    // Test with a dummy request
    const response = await axios.post('http://localhost:5000/api/chatspot/messages', {
      receiverId: 'test',
      content: 'test'
    }, {
      headers: {
        'Authorization': 'Bearer test-token'
      },
      validateStatus: () => true // Don't throw on any status
    });
    
    console.log('Response status:', response.status);
    console.log('Response data:', response.data);
    
    if (response.status === 404) {
      console.log('❌ Route not found - server needs restart!');
    } else if (response.status === 401) {
      console.log('✅ Route exists! (401 is expected without valid token)');
    } else {
      console.log('✅ Route is working!');
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Server is not running on port 5000');
    } else {
      console.log('Error:', error.message);
    }
  }
}

testRoute();



