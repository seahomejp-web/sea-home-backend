/**
 * Initialize Blog Posts Collection in MongoDB
 * This script creates the blogposts collection and sets up indexes
 * Run with: npx ts-node src/scripts/init-blog-posts-collection.ts
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import BlogPost from '../models/blog-post.model';
import config from '../config/environment.config';

dotenv.config();

const initBlogPostsCollection = async () => {
  try {
    // Connect to database
    const mongoURI = config.MONGO_URI || 'mongodb://127.0.0.1:27017';
    console.log('🔧 Connecting to MongoDB...');

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    console.log('✅ Connected to MongoDB\n');

    // Check if collection exists
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    
    const collections = await db.listCollections().toArray();
    const blogCollection = collections.find(col => col.name === 'blogposts');
    
    if (blogCollection) {
      console.log('📦 Collection "blogposts" already exists');
    } else {
      console.log('📦 Creating "blogposts" collection...');
      
      // Create collection by creating and immediately deleting a dummy document
      // This ensures the collection is created with proper schema validation
      const dummyPost = new BlogPost({
        title: 'Initialization Post - Will be deleted',
        excerpt: 'This is a temporary post to initialize the collection',
        content: 'This post will be deleted immediately',
        author: {
          id: new mongoose.Types.ObjectId('000000000000000000000000') as any,
          name: 'System',
          avatar: '',
          role: 'admin'
        },
        category: 'System',
        tags: ['initialization'],
        status: 'draft',
        seo: {
          metaTitle: 'Initialization',
          metaDescription: 'Temporary',
          keywords: [],
          slug: `init-${Date.now()}`
        },
        media: {
          featuredImage: '',
          images: []
        },
        analytics: {
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0
        },
        language: 'en',
        template: 'default',
        relatedPosts: []
      });

      // Save to create collection
      await dummyPost.save();
      console.log('✅ Collection created');

      // Delete the dummy post
      await BlogPost.findByIdAndDelete(dummyPost._id);
      console.log('✅ Dummy post removed\n');
    }

    // Ensure indexes are created
    console.log('📑 Creating indexes...');
    await BlogPost.createIndexes();
    console.log('✅ Indexes created');

    // Verify collection exists
    const updatedCollections = await db.listCollections().toArray();
    const verifiedCollection = updatedCollections.find(col => col.name === 'blogposts');
    
    if (verifiedCollection) {
      console.log('\n✅ SUCCESS: "blogposts" collection is now visible in MongoDB!');
      console.log(`   Collection name: ${verifiedCollection.name}`);
      
      // Show collection stats
      try {
        const collection = db.collection('blogposts');
        const count = await collection.countDocuments();
        console.log(`   Document count: ${count}`);
      } catch (err) {
        console.log('   (Could not get stats)');
      }
    } else {
      console.log('\n⚠️  Collection was created but not found in list');
    }

    // List all indexes
    try {
      const indexes = await BlogPost.collection.getIndexes();
      console.log('\n📋 Indexes on blogposts collection:');
      Object.keys(indexes).forEach(indexName => {
        const index = indexes[indexName];
        console.log(`   - ${indexName}`);
      });
    } catch (err) {
      console.log('\n📋 Indexes will be created automatically');
    }

    console.log('\n🎉 Blog posts collection initialization complete!');
    console.log('   You can now see "blogposts" in your MongoDB client.\n');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error initializing blog posts collection:', error);
    console.error('   Details:', error.message);
    process.exit(1);
  }
};

initBlogPostsCollection();

