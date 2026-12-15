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

    await mongoose.connect(mongoURI, {
      dbName: config.DB_NAME,
    });

    // Check if collection exists
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection not established');
    }
    
    const collections = await db.listCollections().toArray();
    const blogCollection = collections.find(col => col.name === 'blogposts');
    
    if (blogCollection) {
    } else {
      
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

      // Delete the dummy post
      await BlogPost.findByIdAndDelete(dummyPost._id);
    }
    await BlogPost.createIndexes();

    // Verify collection exists
    const updatedCollections = await db.listCollections().toArray();
    const verifiedCollection = updatedCollections.find(col => col.name === 'blogposts');
    
    if (verifiedCollection) {
      
      // Show collection stats
      try {
        const collection = db.collection('blogposts');
        const count = await collection.countDocuments();
      } catch (err) {
      }
    } else {
    }

    // List all indexes
    try {
      const indexes = await BlogPost.collection.getIndexes();
      Object.keys(indexes).forEach(indexName => {
        const index = indexes[indexName];
      });
    } catch (err) {
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error initializing blog posts collection:', error);
    console.error('   Details:', error.message);
    process.exit(1);
  }
};

initBlogPostsCollection();

