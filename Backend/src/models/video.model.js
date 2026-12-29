import mongoose, { Schema } from 'mongoose';
import mongooseAggregatePaginate from 'mongoose-aggregate-paginate-v2';

// Field validators (must be normal functions, not arrow functions, to use `this`)
const isUpload = function () {
    return this.source === 'upload';
};
const isYoutube = function () {
    return this.source === 'youtube';
};

const videoSchema = new Schema({
    // 'upload'  = file hosted by us on Cloudinary
    // 'youtube' = only metadata cached here; playback is the YouTube embed
    source: {
        type: String,
        enum: ['upload', 'youtube'],
        default: 'upload',
    },
    youtubeVideoId: {
        type: String,
        trim: true,
        required: isYoutube,
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
        default: '',
    },
    thumbnail: {
        type: String, // cloudinary URL or YouTube thumbnail URL
        required: true,
    },
    thumbnailPublicId: {
        type: String,
        default: '',
    },
    guardedMedia: { type: Boolean, default: false },
    videoFormat: String,
    posterFormat: String,
    videoFile: {
        type: String, // cloudinary URL (upload videos only)
        required: isUpload,
    },
    videoFilePublicId: {
        type: String,
        default: '',
    },
    duration: {
        type: Number, // seconds
        default: 0,
        min: 0,
    },
    owner: {
        type: Schema.Types.ObjectId, // StreamSphere creator (upload videos only)
        ref: 'User',
        required: isUpload,
    },
    channelTitle: {
        type: String, // YouTube channel name (youtube videos only)
        trim: true,
        default: '',
    },
    youtubeChannelId: {
        type: String,
        trim: true,
        default: '',
    },
    metadataFetchedAt: {
        type: Date, // when we last refreshed YouTube metadata
    },
    category: {
        type: String,
        trim: true,
        default: 'General',
    },
    tags: [{
        type: String,
        trim: true,
    }],
    isPublished: {
        type: Boolean,
        default: true,
    },
    moderationReport: { type: Schema.Types.ObjectId, default: null },
    takenDown: { type: Boolean, default: false },
    playIds: { type: [String], select: false, default: undefined },
    captions: { type: String, select: false },
    views: {
        type: Number, // StreamSphere views only (not YouTube's view count)
        default: 0,
        min: 0,
    },
}, { timestamps: true });

// A YouTube video is cached only once. Upload videos have no youtubeVideoId, so they are skipped.
videoSchema.index(
    { youtubeVideoId: 1 },
    { unique: true, partialFilterExpression: { youtubeVideoId: { $type: 'string' } } }
);
videoSchema.index({ isPublished: 1, createdAt: -1, _id: -1 });
videoSchema.index({ isPublished: 1, views: -1, _id: -1 });
videoSchema.index({ createdAt: -1 });
videoSchema.index({ owner: 1, createdAt: -1 });
videoSchema.index({ category: 1, createdAt: -1 });
videoSchema.index(
    { title: 'text', description: 'text', tags: 'text' },
    { name: 'video_text_search' }
);

videoSchema.plugin(mongooseAggregatePaginate);

export const Video = mongoose.model('Video', videoSchema);
