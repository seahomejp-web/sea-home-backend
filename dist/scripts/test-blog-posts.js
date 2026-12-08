"use strict";
/**
 * Test script to verify MongoDB blog posts collection is working
 * Run with: npx ts-node src/scripts/test-blog-posts.ts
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
const testBlogPosts = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Connect to database
        const mongoURI = environment_config_1.default.MONGO_URI || 'mongodb://127.0.0.1:27017';
        console.log('🔧 Connecting to MongoDB...');
        yield mongoose_1.default.connect(mongoURI, {
            dbName: environment_config_1.default.DB_NAME,
        });
        console.log('✅ Connected to MongoDB\n');
        // Test 1: Count existing blog posts
        const postCount = yield blog_post_model_1.default.countDocuments();
        console.log(`📊 Total blog posts in database: ${postCount}`);
        // Test 2: List all collections
        const db = mongoose_1.default.connection.db;
        if (!db) {
            throw new Error('Database connection not available');
        }
        const collections = yield db.listCollections().toArray();
        const blogCollection = collections.find(col => col.name === 'blogposts');
        if (blogCollection) {
            console.log('✅ Blog posts collection exists: blogposts');
        }
        else {
            console.log('⚠️  Blog posts collection not found (will be created on first save)');
        }
        // Test 3: Get sample posts
        const samplePosts = yield blog_post_model_1.default.find().limit(3).lean();
        console.log(`\n📝 Sample posts (showing up to 3):`);
        samplePosts.forEach((post, index) => {
            console.log(`\n  ${index + 1}. ${post.title}`);
            console.log(`     Status: ${post.status}`);
            console.log(`     Author: ${post.author.name}`);
            console.log(`     Created: ${post.createdAt}`);
        });
        // Test 4: Check indexes
        const indexes = yield blog_post_model_1.default.collection.getIndexes();
        console.log(`\n📑 Indexes on blogposts collection:`);
        Object.keys(indexes).forEach(indexName => {
            console.log(`  - ${indexName}`);
        });
        // Test 5: Test query performance
        console.log(`\n⚡ Performance test:`);
        const startTime = Date.now();
        yield blog_post_model_1.default.find({ status: 'published' }).limit(10).lean();
        const queryTime = Date.now() - startTime;
        console.log(`  Query time: ${queryTime}ms`);
        console.log('\n✅ All tests passed! Blog posts MongoDB section is working correctly.\n');
        yield mongoose_1.default.connection.close();
        process.exit(0);
    }
    catch (error) {
        console.error('❌ Error testing blog posts:', error);
        process.exit(1);
    }
});
testBlogPosts();
