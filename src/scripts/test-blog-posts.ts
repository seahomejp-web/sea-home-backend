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

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    // Test 1: Count existing blog posts
    const postCount = await BlogPost.countDocuments();

    // Test 2: List all collections
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not available');
    }
    const collections = await db.listCollections().toArray();
    const blogCollection = collections.find(col => col.name === 'blogposts');
    
    if (blogCollection) {
    } else {
    }

    // Test 3: Get sample posts
    const samplePosts = await BlogPost.find().limit(3).lean();
    samplePosts.forEach((post, index) => {
    });

    // Test 4: Check indexes
    const indexes = await BlogPost.collection.getIndexes();
    Object.keys(indexes).forEach(indexName => {
    });
    const startTime = Date.now();
    await BlogPost.find({ status: 'published' }).limit(10).lean();
    const queryTime = Date.now() - startTime;

    await mongoose.connection.close();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error testing blog posts:', error);
    process.exit(1);
  }
};

testBlogPosts();

