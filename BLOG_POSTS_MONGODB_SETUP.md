# Blog Posts MongoDB Setup - Complete ✅

## Overview
The MongoDB section for blog posts is **fully configured and ready to use**. All necessary components are in place.

## What's Already Set Up

### 1. MongoDB Model
**Location:** `src/models/blog-post.model.ts`

**Collection Name:** `blogposts` (automatically pluralized by Mongoose)

**Schema Fields:**
- `title` (required)
- `excerpt`
- `content` (required)
- `author` (object with id, name, avatar, role)
- `category`
- `tags` (array)
- `status` (enum: 'draft', 'published', 'scheduled', 'archived')
- `publishDate`
- `scheduledDate`
- `featured` (boolean)
- `seo` (object with metaTitle, metaDescription, keywords, slug)
- `media` (object with featuredImage, images)
- `analytics` (object with views, likes, comments, shares)
- `language`
- `template`
- `relatedPosts` (array of ObjectIds)
- `createdAt` (auto-generated)
- `updatedAt` (auto-generated)

**Indexes:**
- `{ status: 1, publishDate: -1 }` - For querying published posts
- `{ slug: 1 }` - For unique slug lookups
- `{ language: 1, status: 1 }` - For language-based queries
- `{ featured: 1, status: 1 }` - For featured posts queries

### 2. API Endpoints
**Base Route:** `/api/blog-posts`

**Public Endpoints (No Auth Required):**
- `GET /api/blog-posts` - Get all published posts (with optional filters)
- `GET /api/blog-posts/:id` - Get post by ID or slug
- `GET /api/blog-posts/search?q=query` - Search posts
- `GET /api/blog-posts/categories` - Get all categories
- `GET /api/blog-posts/featured` - Get featured posts

**Protected Endpoints (Admin Only):**
- `POST /api/blog-posts` - Create new post
- `PUT /api/blog-posts/:id` - Update post
- `DELETE /api/blog-posts/:id` - Delete post

### 3. Database Connection
**Location:** `src/config/db.config.ts`

**Supported Databases:**
- ✅ Local MongoDB (`mongodb://localhost:27017/sea-home-net`)
- ✅ Azure Cosmos DB (via connection string)
- ✅ Custom MongoDB URI (via environment variable)

## How to Verify It's Working

### Option 1: Run the Test Script
```bash
cd seahome-net-backend
npx ts-node src/scripts/test-blog-posts.ts
```

This will:
- Connect to MongoDB
- Count existing blog posts
- Verify the collection exists
- Show sample posts
- Display indexes
- Test query performance

### Option 2: Test via API
1. Start the backend server:
   ```bash
   cd seahome-net-backend
   npm run dev
   ```

2. Test the public endpoint:
   ```bash
   curl http://localhost:5000/api/blog-posts
   ```

3. Create a test post (requires admin auth):
   ```bash
   curl -X POST http://localhost:5000/api/blog-posts \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
     -d '{
       "title": "Test Post",
       "excerpt": "This is a test",
       "content": "Full content here",
       "status": "published"
     }'
   ```

### Option 3: Check MongoDB Directly
If you have MongoDB Compass or mongo shell:

```bash
# Connect to MongoDB
mongosh mongodb://localhost:27017/sea-home-net

# Switch to database
use sea-home-net

# Check if collection exists
show collections

# Count documents
db.blogposts.countDocuments()

# View sample documents
db.blogposts.find().limit(5).pretty()
```

## Environment Variables

Make sure these are set in your `.env` file:

```env
# For local MongoDB
MONGO_URI=mongodb://localhost:27017/sea-home-net
DB_NAME=sea-home-net

# OR for Azure Cosmos DB
AZURE_COSMOS_DB_CONNECTION_STRING=your_connection_string_here
```

## Frontend Integration

The frontend is already configured to use these endpoints via:
- **Service:** `seahome-net-frontend/src/services/blogService.ts`
- **Admin Dashboard:** `seahome-net-frontend/src/pages/NewsBlogDashboard.tsx`
- **Public Pages:** 
  - `seahome-net-frontend/src/pages/HomePage.tsx` (shows blog section)
  - `seahome-net-frontend/src/pages/BlogPage.tsx` (blog listing)
  - `seahome-net-frontend/src/pages/BlogArticlePage.tsx` (individual post)

## Next Steps

1. ✅ **Model Created** - Already done
2. ✅ **Routes Configured** - Already done
3. ✅ **Controller Implemented** - Already done
4. ✅ **Frontend Integration** - Already done
5. 🎯 **Ready to Use** - You can start creating blog posts!

## Troubleshooting

### Collection Not Found
If the collection doesn't exist, it will be automatically created when you save the first blog post. This is normal MongoDB behavior.

### Connection Issues
- Check if MongoDB is running: `mongosh --eval "db.version()"`
- Verify connection string in `.env`
- Check database name matches in `db.config.ts`

### Index Creation
Indexes are created automatically when the model is first loaded. If you need to recreate them:
```javascript
// In MongoDB shell
db.blogposts.dropIndexes()
// Then restart server to recreate
```

## Summary

✅ **MongoDB section for blog posts is fully set up and ready to use!**

The collection will be automatically created when you save your first blog post through the admin dashboard or API.









