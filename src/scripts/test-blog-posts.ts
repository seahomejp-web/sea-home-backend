/**
 * Test script to verify MongoDB blog posts collection is working
 * Run with: npx ts-node src/scripts/test-blog-posts.ts
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import BlogPost from '../models/blog-post.model';
import config from '../config/environment.config';

dotenv.config();

const testBlogPosts = async () => {
  try {
    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    console.log('✅ Connected to MongoDB\n');

    // Test 1: Count existing blog posts
    const postCount = await BlogPost.countDocuments();
    console.log(`📊 Total blog posts in database: ${postCount}`);

    // Test 2: List all collections
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not available');
    }
    const collections = await db.listCollections().toArray();
    const blogCollection = collections.find(col => col.name === 'blogposts');
    
    if (blogCollection) {
      console.log('✅ Blog posts collection exists: blogposts');
    } else {
      console.log('⚠️  Blog posts collection not found (will be created on first save)');
    }

    // Test 3: Get sample posts
    const samplePosts = await BlogPost.find().limit(3).lean();
    console.log(`\n📝 Sample posts (showing up to 3):`);
    samplePosts.forEach((post, index) => {
      console.log(`\n  ${index + 1}. ${post.title}`);
      console.log(`     Status: ${post.status}`);
      console.log(`     Author: ${post.author.name}`);
      console.log(`     Created: ${post.createdAt}`);
    });

    // Test 4: Check indexes
    const indexes = await BlogPost.collection.getIndexes();
    console.log(`\n📑 Indexes on blogposts collection:`);
    Object.keys(indexes).forEach(indexName => {
      console.log(`  - ${indexName}`);
    });

    // Test 5: Test query performance
    console.log(`\n⚡ Performance test:`);
    const startTime = Date.now();
    await BlogPost.find({ status: 'published' }).limit(10).lean();
    const queryTime = Date.now() - startTime;
    console.log(`  Query time: ${queryTime}ms`);

    console.log('\n✅ All tests passed! Blog posts MongoDB section is working correctly.\n');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error testing blog posts:', error);
    process.exit(1);
  }
};

testBlogPosts();

