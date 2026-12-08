const mongoose = require('mongoose');

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/seahome', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

// Fix furniture vendor verification
const fixFurnitureVendor = async () => {
  try {
    await connectDB();
    
    const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
    
    // Find all furniture vendors
    const furnitureVendors = await User.find({ role: 'furniture_vendor' });
    console.log(`🔍 Found ${furnitureVendors.length} furniture vendors`);
    
    for (const user of furnitureVendors) {
      console.log(`👤 Processing: ${user.name} (${user.email})`);
      console.log(`   Current isVerified: ${user.isVerified}`);
      
      // Update verification status
      await User.findByIdAndUpdate(user._id, {
        isVerified: true,
        otp: null,
        otpExpiry: null
      });
      
      console.log(`✅ Updated ${user.name} - isVerified: true`);
    }
    
    console.log('🎉 All furniture vendors have been verified!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error fixing furniture vendors:', error);
    process.exit(1);
  }
};

fixFurnitureVendor();

















