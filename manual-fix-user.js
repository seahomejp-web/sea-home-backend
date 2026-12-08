// Manual fix for Kimura Yasushi user
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Try different MongoDB connection strings
    const connectionStrings = [
      process.env.MONGODB_URI,
      'mongodb://localhost:27017/seahome',
      'mongodb://127.0.0.1:27017',
      'mongodb://127.0.0.1:27017'
    ];
    
    for (const uri of connectionStrings) {
      if (uri) {
        try {
          await mongoose.connect(uri);
          console.log('✅ Connected to MongoDB with URI:', uri);
          return;
        } catch (err) {
          console.log('❌ Failed to connect with URI:', uri);
        }
      }
    }
    
    throw new Error('Could not connect to any MongoDB instance');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const fixUser = async () => {
  try {
    await connectDB();
    
    const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
    
    // Find the specific user
    const user = await User.findOne({ email: 'ykimura@seahome.jp' });
    
    if (!user) {
      console.log('❌ User not found');
      return;
    }
    
    console.log('👤 Found user:', {
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified
    });
    
    // Update the user
    await User.findByIdAndUpdate(user._id, {
      isVerified: true,
      otp: null,
      otpExpiry: null
    });
    
    console.log('✅ User updated successfully!');
    
    // Verify the update
    const updatedUser = await User.findById(user._id);
    console.log('🔍 Updated user:', {
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      isVerified: updatedUser.isVerified
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

fixUser();

















