import mongoose, { Schema } from 'mongoose';
import mongooseAggregatePaginate from 'mongoose-aggregate-paginate-v2';

const commentSchema = new Schema({
    moderationReport: { type: Schema.Types.ObjectId, default: null },
    takenDown: { type: Boolean, default: false },
    content: {
        type: String,
        required: true,
        trim: true,
    },
    videoId: {
        type: Schema.Types.ObjectId, // _id of a Video document (upload or cached YouTube)
        ref: 'Video',
        required: true,
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
}, { timestamps: true });

commentSchema.index({ videoId: 1, createdAt: -1 });

commentSchema.plugin(mongooseAggregatePaginate);

export const Comment = mongoose.model('Comment', commentSchema);
