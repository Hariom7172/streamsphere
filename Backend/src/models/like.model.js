import mongoose, { Schema } from 'mongoose';
import mongooseAggregatePaginate from 'mongoose-aggregate-paginate-v2';

const likeSchema = new Schema({
    likedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    videoId: {
        type: Schema.Types.ObjectId,
        ref: 'Video',
    },
    commentId: {
        type: Schema.Types.ObjectId,
        ref: 'Comment',
    },
    tweetId: {
        type: Schema.Types.ObjectId,
        ref: 'Tweet',
    },
}, { timestamps: true });

// A like must point to exactly ONE target
likeSchema.pre('validate', async function () {
    const targets = [this.videoId, this.commentId, this.tweetId].filter(Boolean);
    if (targets.length !== 1) {
        throw new Error('A like needs exactly one of videoId, commentId or tweetId');
    }
});

// One like per user per target (partial indexes ignore the unused fields)
likeSchema.index(
    { likedBy: 1, createdAt: -1, _id: -1 },
    { partialFilterExpression: { videoId: { $type: 'objectId' } } }
);
likeSchema.index(
    { likedBy: 1, videoId: 1 },
    { unique: true, partialFilterExpression: { videoId: { $type: 'objectId' } } }
);
likeSchema.index(
    { likedBy: 1, commentId: 1 },
    { unique: true, partialFilterExpression: { commentId: { $type: 'objectId' } } }
);
likeSchema.index(
    { likedBy: 1, tweetId: 1 },
    { unique: true, partialFilterExpression: { tweetId: { $type: 'objectId' } } }
);

for (const field of ["videoId", "commentId", "tweetId"]) likeSchema.index({ [field]: 1 }, { sparse: true });

likeSchema.plugin(mongooseAggregatePaginate);

export const Like = mongoose.model('Like', likeSchema);
