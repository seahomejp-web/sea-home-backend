import mongoose, { Schema, Document } from 'mongoose';

export interface IBlogPost extends Document {
  title: string;
  excerpt: string;
  content: string;
  author: {
    id: mongoose.Types.ObjectId;
    name: string;
    avatar: string;
    role: string;
  };
  category: string;
  tags: string[];
  status: 'draft' | 'published' | 'scheduled' | 'archived';
  publishDate?: Date;
  scheduledDate?: Date;
  featured: boolean;
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string[];
    slug: string;
  };
  media: {
    featuredImage: string;
    images: string[];
  };
  analytics: {
    views: number;
    likes: number;
    comments: number;
    shares: number;
  };
  language: string;
  template: string;
  relatedPosts: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const BlogPostSchema = new Schema<IBlogPost>({
  title: { type: String, required: true },
  excerpt: { type: String, default: '' },
  content: { type: String, required: true },
  author: {
    id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    avatar: { type: String, default: '' },
    role: { type: String, default: 'admin' }
  },
  category: { type: String, default: 'Uncategorized' },
  tags: [{ type: String }],
  status: { 
    type: String, 
    enum: ['draft', 'published', 'scheduled', 'archived'], 
    default: 'draft' 
  },
  publishDate: { type: Date },
  scheduledDate: { type: Date },
  featured: { type: Boolean, default: false },
  seo: {
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    keywords: [{ type: String }],
    slug: { type: String, required: true, unique: true }
  },
  media: {
    featuredImage: { type: String, default: '' },
    images: [{ type: String }]
  },
  analytics: {
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    shares: { type: Number, default: 0 }
  },
  language: { type: String, default: 'en' },
  template: { type: String, default: 'default' },
  relatedPosts: [{ type: Schema.Types.ObjectId, ref: 'BlogPost' }]
}, {
  timestamps: true
});

// Index for faster queries
BlogPostSchema.index({ status: 1, publishDate: -1 });
BlogPostSchema.index({ slug: 1 });
BlogPostSchema.index({ language: 1, status: 1 });
BlogPostSchema.index({ featured: 1, status: 1 });
// Index for createdAt sorting (single field, works with Cosmos DB)
BlogPostSchema.index({ createdAt: -1 });

const BlogPost = mongoose.model<IBlogPost>('BlogPost', BlogPostSchema);

export default BlogPost;


