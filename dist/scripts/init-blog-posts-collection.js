"use strict";
/**
 * Initialize Blog Posts Collection in MongoDB
 * This script creates the blogposts collection and sets up indexes
 * Run with: npx ts-node src/scripts/init-blog-posts-collection.ts
 */
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const blog_post_model_1 = __importDefault(require("../models/blog-post.model"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
dotenv_1.default.config();
const initBlogPostsCollection = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        yield mongoose_1.default.connect(mongoURI, {
            dbName: environment_config_1.default.DB_NAME,
        });
        console.log('✅ Connected to MongoDB\n');
        // Check if collection exists
        const db = mongoose_1.default.connection.db;
        if (!db) {
            throw new Error('Database connection not established');
        }
        const collections = yield db.listCollections().toArray();
        const blogCollection = collections.find(col => col.name === 'blogposts');
        if (blogCollection) {
            console.log('📦 Collection "blogposts" already exists');
        }
        else {
            console.log('📦 Creating "blogposts" collection...');
            // Create collection by creating and immediately deleting a dummy document
            // This ensures the collection is created with proper schema validation
            const dummyPost = new blog_post_model_1.default({
                title: 'Initialization Post - Will be deleted',
                excerpt: 'This is a temporary post to initialize the collection',
                content: 'This post will be deleted immediately',
                author: {
                    id: new mongoose_1.default.Types.ObjectId('000000000000000000000000'),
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
            yield dummyPost.save();
            console.log('✅ Collection created');
            // Delete the dummy post
            yield blog_post_model_1.default.findByIdAndDelete(dummyPost._id);
            console.log('✅ Dummy post removed\n');
        }
        // Ensure indexes are created
        console.log('📑 Creating indexes...');
        yield blog_post_model_1.default.createIndexes();
        console.log('✅ Indexes created');
        // Verify collection exists
        const updatedCollections = yield db.listCollections().toArray();
        const verifiedCollection = updatedCollections.find(col => col.name === 'blogposts');
        if (verifiedCollection) {
            console.log('\n✅ SUCCESS: "blogposts" collection is now visible in MongoDB!');
            console.log(`   Collection name: ${verifiedCollection.name}`);
            // Show collection stats
            try {
                const collection = db.collection('blogposts');
                const count = yield collection.countDocuments();
                console.log(`   Document count: ${count}`);
            }
            catch (err) {
                console.log('   (Could not get stats)');
            }
        }
        else {
            console.log('\n⚠️  Collection was created but not found in list');
        }
        // List all indexes
        try {
            const indexes = yield blog_post_model_1.default.collection.getIndexes();
            console.log('\n📋 Indexes on blogposts collection:');
            Object.keys(indexes).forEach(indexName => {
                const index = indexes[indexName];
                console.log(`   - ${indexName}`);
            });
        }
        catch (err) {
            console.log('\n📋 Indexes will be created automatically');
        }
        console.log('\n🎉 Blog posts collection initialization complete!');
        console.log('   You can now see "blogposts" in your MongoDB client.\n');
        yield mongoose_1.default.connection.close();
        process.exit(0);
    }
    catch (error) {
        console.error('❌ Error initializing blog posts collection:', error);
        console.error('   Details:', error.message);
        process.exit(1);
    }
});
initBlogPostsCollection();
